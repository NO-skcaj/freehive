"""Sanity tests that every worker agent can read and edit files in its workspace."""

from __future__ import annotations

import asyncio
import http.server
import json
import os
import stat
import subprocess
import tempfile
import threading
import unittest
from pathlib import Path
from unittest import mock

from freehive.agents import CliAgentTask
from freehive.service import Service
from freehive.tui import FreebuffTuiTask

ROOT = Path(__file__).resolve().parent.parent
ADAPTER = ROOT / "adapter" / "agent.mjs"
FAKE_OMP = ROOT / "tests" / "fake_omp.py"


def _chat_messages(ws: Path, config_dir: Path, name: str, messages: list[dict]) -> Path:
    chats = (
        config_dir
        / "manicode"
        / "projects"
        / Path(os.path.realpath(str(ws))).name
        / "chats"
        / name
    )
    chats.mkdir(parents=True, exist_ok=True)
    (chats / "chat-messages.json").write_text(
        json.dumps(messages, ensure_ascii=False), encoding="utf-8"
    )
    return chats


def _user(text: str) -> dict:
    return {"id": "u", "variant": "user", "content": text}


def _assistant(text: str, complete: bool = True, tools: list[dict] | None = None) -> dict:
    blocks = [{"type": "text", "textType": "text", "content": text}]
    for tool in tools or []:
        blocks.append({"type": "tool", **tool})
    return {"id": "a", "variant": "ai", "isComplete": complete, "blocks": blocks}


class TuiChatIsolationTests(unittest.TestCase):
    def test_parallel_tasks_with_shared_role_prefix_use_only_their_own_chat(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp, "workspace")
            ws.mkdir()
            config = Path(tmp, "config")
            shared = (
                "[Act as a coder subagent. You are a coding subagent. Produce correct, "
                "minimal, runnable code for the task. Follow the existing conventions in "
                "the supplied context, explain how to apply the change, and include checks "
                "the caller should run. You have file tools for the workspace folder. "
                "Edit the files in the workspace directly when the task asks for changes.]\n\n"
                "Project: Demo at /tmp/demo. "
            )
            prompt_a = shared + "Modify only freehive/webui.py. Add the task tree."
            prompt_b = shared + "Update only README.md. Document the plan workflow."
            with mock.patch.dict(os.environ, {"FH_FREEBUFF_CONFIG_DIR": str(config / "manicode")}):
                _chat_messages(ws, config, "001-b", [_user(prompt_b), _assistant("B final answer")])
                task_a = FreebuffTuiTask(manager=None, cwd=str(ws), prompt=prompt_a)  # type: ignore[arg-type]
                data, done = task_a._find_progress()
                self.assertEqual((data, done), (None, None))

                _chat_messages(
                    ws,
                    config,
                    "002-a",
                    [_user(prompt_a), _assistant("Working on A", complete=False)],
                )
                data, done = task_a._find_progress()
                self.assertIsNotNone(data)
                self.assertTrue(str(data["path"]).endswith("002-a"))
                self.assertIsNone(done)

                _chat_messages(
                    ws,
                    config,
                    "002-a",
                    [_user(prompt_a), _assistant("A final answer")],
                )
                data, done = task_a._find_progress()
                self.assertIsNotNone(done)
                self.assertEqual(done["text"], "A final answer")
                task_a._release_chats()

    def test_existing_chat_before_task_start_is_ignored(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp, "workspace")
            ws.mkdir()
            config = Path(tmp, "config")
            prompt = "Create sanity.txt"
            with mock.patch.dict(os.environ, {"FH_FREEBUFF_CONFIG_DIR": str(config / "manicode")}):
                chat_dir = _chat_messages(
                    ws, config, "001-old", [_user(prompt), _assistant("old answer")]
                )
                task = FreebuffTuiTask(manager=None, cwd=str(ws), prompt=prompt)  # type: ignore[arg-type]
                task._baseline[chat_dir.name] = 2
                self.assertEqual(task._find_progress(), (None, None))

    def test_opaque_fallback_never_takes_another_tasks_prompt(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp, "workspace")
            ws.mkdir()
            config = Path(tmp, "config")
            with mock.patch.dict(os.environ, {"FH_FREEBUFF_CONFIG_DIR": str(config / "manicode")}):
                _chat_messages(
                    ws,
                    config,
                    "001-other",
                    [_user("Some other task prompt"), _assistant("other answer")],
                )
                task = FreebuffTuiTask(manager=None, cwd=str(ws), prompt="my opaque prompt")  # type: ignore[arg-type]
                self.assertEqual(task._find_progress(), (None, None))

                _chat_messages(
                    ws,
                    config,
                    "002-opaque",
                    [{"id": "u", "variant": "user", "content": ""}, _assistant("opaque final")],
                )
                data, done = task._find_progress()
                self.assertIsNotNone(done)
                self.assertEqual(done["text"], "opaque final")
                task._release_chats()

    def test_interrupted_message_is_not_a_final_answer(self) -> None:
        self.assertTrue(
            FreebuffTuiTask._is_failure_text("The README sections are clear.\n\n[response interrupted]")
        )
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp, "workspace")
            ws.mkdir()
            config = Path(tmp, "config")
            prompt = "Update README.md"
            with mock.patch.dict(os.environ, {"FH_FREEBUFF_CONFIG_DIR": str(config / "manicode")}):
                _chat_messages(
                    ws,
                    config,
                    "001",
                    [
                        _user(prompt),
                        _assistant("I will make the edits now.\n\n[response interrupted]"),
                    ],
                )
                task = FreebuffTuiTask(manager=None, cwd=str(ws), prompt=prompt)  # type: ignore[arg-type]
                data, done = task._find_progress()
                self.assertIsNotNone(data)
                self.assertIsNone(done)
                task._release_chats()


class ExternalAgentWiringTests(unittest.IsolatedAsyncioTestCase):
    def _service(self) -> Service:
        svc = Service.__new__(Service)
        svc.cfg = {
            "delegate_timeout": 10.0,
            "delegate_concurrency": 4,
            "swarm_min_agents": 1,
            "swarm_max_agents": 4,
        }
        svc.delegate_stats = {"by_provider": {}}
        svc.delegate_sem = None
        svc.tui = object()
        svc.log = None
        svc.registry = mock.Mock()
        svc.registry.ordered_ids.return_value = []
        svc.registry.get.return_value = None
        return svc

    async def test_tui_delegate_uses_workspace_prompt_and_cwd(self) -> None:
        svc = self._service()
        captured: dict = {}

        class FakeTask:
            def __init__(self, manager, **kwargs):
                captured.update(kwargs)

            async def run(self, timeout=None):
                return {
                    "status": "succeeded",
                    "answer": "done",
                    "changed_files": ["sanity.txt"],
                    "tools": [],
                }

        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch("freehive.service.FreebuffTuiTask", FakeTask):
                res = await svc._tui_delegate(
                    "Create sanity.txt",
                    role_name="coder",
                    total_timeout=10.0,
                    cwd=tmp,
                    extra_system="Project: Demo\nWorkspace directory: " + tmp,
                )
            self.assertEqual(res["status"], "succeeded")
            self.assertEqual(captured["cwd"], os.path.realpath(tmp))
            self.assertIn("Workspace directory: " + tmp, captured["prompt"])
            self.assertIn("Edit the files in the workspace directly", captured["prompt"])
            self.assertNotIn("You cannot edit the caller's files directly", captured["prompt"])

    async def test_project_task_passes_workspace_cwd_for_all_external_routes(self) -> None:
        svc = self._service()
        svc._task_timeout = lambda: 60.0  # type: ignore[method-assign]
        calls: list[dict] = []

        async def fake_delegate(params, conn, **kwargs):
            calls.append(dict(params))
            return {"status": "succeeded", "answer": "ok", "changed_files": []}

        svc.rpc_delegate_run = fake_delegate  # type: ignore[method-assign]
        with tempfile.TemporaryDirectory() as tmp:
            project = {"name": "demo", "directory": tmp, "orchestrator": "freebuff"}
            task = {"id": "task_1", "title": "Do it", "prompt": "Create sanity.txt", "role": "coder"}
            worker_tui = {
                "name": "coder",
                "agent": "freebuff-tui",
                "role": "coder",
                "provider": "freebuff-tui",
            }
            await svc._delegate_project_task(project, worker_tui, task)
            worker_provider = {
                "name": "coder",
                "agent": "freehive",
                "role": "coder",
                "provider": "freebuff-tui",
            }
            await svc._delegate_project_task(project, worker_provider, task)
        self.assertEqual(len(calls), 2)
        for params in calls:
            self.assertEqual(params["cwd"], tmp)
            self.assertIn(tmp, params["system"])
            self.assertIn("Workspace directory", params["system"])
        self.assertEqual(calls[0]["agent"], "freebuff-tui")
        self.assertEqual(calls[1]["provider"], "freebuff-tui")


class AdapterFileSystemTests(unittest.TestCase):
    def test_node_adapter_writes_file_in_workspace(self) -> None:
        responses = [
            '```json\n{"tool": "write_file", "path": "adapter-sanity.txt", "content": "adapter ok"}\n```',
            "Created adapter-sanity.txt.",
        ]
        requests: list[dict] = []
        headers_seen: list[dict[str, str]] = []

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                length = int(self.headers.get("Content-Length") or 0)
                body = json.loads(self.rfile.read(length).decode("utf-8"))
                requests.append(body)
                headers_seen.append({key.lower(): value for key, value in self.headers.items()})
                content = responses[min(len(requests) - 1, len(responses) - 1)]
                payload = json.dumps(
                    {
                        "choices": [
                            {
                                "message": {"role": "assistant", "content": content},
                                "finish_reason": "stop",
                            }
                        ]
                    }
                ).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(payload)))
                self.end_headers()
                self.wfile.write(payload)

        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with tempfile.TemporaryDirectory() as tmp:
                start = {
                    "type": "start",
                    "workspace": tmp,
                    "prompt": "Create adapter-sanity.txt",
                    "targets": [
                        {
                            "provider": "mock",
                            "baseUrl": f"http://127.0.0.1:{server.server_address[1]}",
                            "model": "mock/model",
                            "chat_path": "/chat/completions",
                            "session_header": "X-Session-Id",
                            "extra_headers": {"X-Custom": "yes", "Authorization": "Bearer evil"},
                            "flavor": "openai",
                            "roles": ["general"],
                        }
                    ],
                }
                proc = subprocess.Popen(
                    ["node", str(ADAPTER)],
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    cwd=str(ROOT),
                )
                assert proc.stdin is not None and proc.stdout is not None and proc.stderr is not None
                proc.stdin.write(json.dumps(start) + "\n")
                proc.stdin.flush()
                results = []
                stdout_lines = []
                for line in proc.stdout:
                    stdout_lines.append(line)
                    try:
                        msg = json.loads(line)
                    except Exception:
                        continue
                    if isinstance(msg, dict) and msg.get("type") == "result":
                        results.append(msg)
                        break
                proc.stdin.close()
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    proc.kill()
                    proc.wait(timeout=5)
                stderr = proc.stderr.read()
                proc.stdout.close()
                proc.stderr.close()
                self.assertEqual(proc.returncode, 0, stderr)
                self.assertEqual(len(results), 1, "".join(stdout_lines))
                result = results[0]
                self.assertEqual(result["status"], "succeeded", result)
                self.assertIn("adapter-sanity.txt", result["changed_files"])
                target = Path(tmp, "adapter-sanity.txt")
                self.assertTrue(target.is_file())
                self.assertEqual(target.read_text(encoding="utf-8"), "adapter ok")
                self.assertGreaterEqual(len(requests), 2)
                self.assertIn("TOOL RESULT", json.dumps(requests[-1]))
                for seen in headers_seen:
                    self.assertIn("x-session-id", seen)
                    self.assertTrue(seen["x-session-id"])
                    self.assertEqual(seen.get("x-custom"), "yes")
                    self.assertNotEqual(seen.get("authorization"), "Bearer evil")
        finally:
            server.shutdown()
            server.server_close()


class CliAgentFileSystemTests(unittest.IsolatedAsyncioTestCase):
    async def test_omp_runs_in_workspace_and_writes_file(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            with mock.patch.dict(os.environ, {"FH_OMP_BIN": str(FAKE_OMP)}):
                task = CliAgentTask(
                    "omp",
                    cwd=tmp,
                    prompt="Create the note",
                    env=os.environ.copy(),
                )
                res = await task.run(timeout=15)
            self.assertEqual(res["status"], "succeeded", res)
            self.assertTrue(Path(tmp, "fake_omp_note.txt").is_file())
            self.assertIn("fake_omp_note.txt", res["changed_files"])

    async def test_amp_and_interpreter_run_in_workspace(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp, "fake_agent.py")
            script.write_text(
                "#!/usr/bin/env python3\n"
                "import os, pathlib, sys\n"
                "if '--flag-check' in sys.argv[1:]:\n"
                "    args = sys.argv[1:]\n"
                "    if '--skip-git-repo-check' not in args or 'workspace-write' not in args:\n"
                "        print('missing interpreter workspace flags', file=sys.stderr)\n"
                "        raise SystemExit(2)\n"
                "pathlib.Path(os.getcwd(), os.environ.get('SANITY_FILE', 'sanity.txt')).write_text('ok', encoding='utf-8')\n"
                "print('agent done')\n",
                encoding="utf-8",
            )
            script.chmod(script.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
            for agent, env_name, filename in (
                ("amp", "FH_AMP_BIN", "amp-sanity.txt"),
                ("interpreter", "FH_INTERPRETER_BIN", "interpreter-sanity.txt"),
            ):
                if agent == "interpreter":
                    script.write_text(
                        script.read_text(encoding="utf-8").replace(
                            "if '--flag-check' in sys.argv[1:]:", "if True:"
                        ),
                        encoding="utf-8",
                    )
                ws = Path(tmp, agent)
                ws.mkdir()
                env = os.environ.copy()
                env["SANITY_FILE"] = filename
                with mock.patch.dict(os.environ, {env_name: str(script)}):
                    task = CliAgentTask(agent, cwd=str(ws), prompt="write a file", env=env)
                    res = await task.run(timeout=15)
                self.assertEqual(res["status"], "succeeded", res)
                self.assertTrue((ws / filename).is_file(), agent)


if __name__ == "__main__":
    unittest.main()
