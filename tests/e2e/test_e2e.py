#!/usr/bin/env python3
"""End-to-end tests for FreeHive (fh).

Most tests use the deterministic fake backend (FH_BACKEND=fake). Provider
delegation and the Node adapter are tested against local mock OpenAI-compatible
servers, so they need no external credentials or network access.

Run: python3 -m unittest discover -s tests/e2e -v
"""

from __future__ import annotations

import http.server
import json
import os
import select
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
FH = str(ROOT / "bin" / "fh")
FAKE_TUI = str(ROOT / "tests" / "fake_freebuff_tui.py")
FAKE_OMP = str(ROOT / "tests" / "fake_omp.py")
FAKE_CLI = str(ROOT / "tests" / "fake_cli.py")
BUILTIN_IDS = (
    "kilo",
    "groq",
    "zai",
    "qwen-portal",
    "openrouter",
    "stencil",
    "gemini",
    "cohere",
    "nvidia",
    "cloudflare",
    "sea-lion",
    "typhoon",
    "freeinference",
    "ovhcloud",
    "mixlayer",
    "pollinations",
    "ai-horde",
    "databricks",
    "novai",
    "ollama",
    "freebuff",
)
PROVIDER_ENV_KEYS = (
    "KILO_API_KEY",
    "OPENROUTER_API_KEY",
    "GROQ_API_KEY",
    "ZAI_API_KEY",
    "ZAI_GLM_API_KEY",
    "QWEN_PORTAL_API_KEY",
    "QWEN_API_KEY",
    "STENCIL_API_KEY",
    "GEMINI_API_KEY",
    "GOOGLE_API_KEY",
    "COHERE_API_KEY",
    "NVIDIA_API_KEY",
    "NVIDIA_NIM_API_KEY",
    "CLOUDFLARE_API_TOKEN",
    "SEA_LION_API_KEY",
    "TYPHOON_API_KEY",
    "OPENTYPHOON_API_KEY",
    "FREEINFERENCE_API_KEY",
    "OVHCLOUD_AI_API_KEY",
    "MIXLAYER_API_KEY",
    "POLLINATIONS_API_KEY",
    "AI_HORDE_API_KEY",
    "DATABRICKS_TOKEN",
    "DATABRICKS_API_TOKEN",
    "NOVAI_API_KEY",
    "OLLAMA_API_KEY",
    "FREEBUFF_FREE_API_KEY",
    "AMP_API_KEY",
    "MOCK1_KEY",
    "MOCK2_KEY",
    "MOCK3_KEY",
    "P2_KEY",
    "DYNAMIC_KEY",
)


def fake_config() -> dict:
    """Fake-backend config: only the keyless Kilo provider stays enabled."""
    providers: dict = {pid: {"enabled": False} for pid in BUILTIN_IDS}
    providers["kilo"] = {"enabled": True}
    return {"providers": providers}


def mock_config(
    providers: dict,
    order: list[str] | None = None,
    **extra: object,
) -> dict:
    """Config with all built-ins disabled plus the given custom providers."""
    merged: dict = {pid: {"enabled": False} for pid in BUILTIN_IDS}
    merged.update(providers)
    cfg: dict = {"providers": merged}
    if order:
        cfg["provider_order"] = order
    cfg.update(extra)
    return cfg


def provider_def(
    mock: "MockProvider",
    *,
    keyless: bool = True,
    models: tuple[str, ...] = ("mock/model",),
    default: str | None = "mock/model",
    roles: list[str] | None = None,
    api_key_env: list[str] | None = None,
    quota_path: str | None = None,
) -> dict:
    definition: dict = {
        "label": f"Mock {mock.name}",
        "base_url": f"http://127.0.0.1:{mock.port}/v1",
        "keyless": keyless,
        "models": list(models),
        "roles": roles or ["general", "reviewer", "coder"],
    }
    if default is not None:
        definition["default_model"] = default
    if api_key_env:
        definition["api_key_env"] = api_key_env
    if quota_path:
        definition["quota_path"] = quota_path
    return definition


class Env:
    def __init__(self, backend: str = "fake", config: dict | None = None, **overrides: object) -> None:
        self.tmp = Path(tempfile.mkdtemp(prefix="fh-t-"))
        self.home = self.tmp / "h"
        self.home.mkdir()
        self.data = self.tmp / "d"
        self.config_dir = self.tmp / "c"
        self.workspace = self.tmp / "w"
        self.workspace.mkdir()
        self.config_file = self.tmp / "config.json"
        self.config_file.write_text(
            json.dumps(config if config is not None else fake_config()), encoding="utf-8"
        )
        self.web_port = free_port()
        self.web_token = "web-test-token"
        base = {
            k: v
            for k, v in os.environ.items()
            if not k.startswith(("FH_", "FBC_")) and k not in PROVIDER_ENV_KEYS
        }
        base.update(
            {
                "HOME": str(self.home),
                "XDG_DATA_HOME": str(self.data),
                "XDG_CONFIG_HOME": str(self.config_dir),
                "FH_BACKEND": backend,
                "FH_CONFIG": str(self.config_file),
                "FH_FAKE_DELAY": "0.03",
                "FH_MAX_CONCURRENT": "3",
                "FH_RUN_TIMEOUT": "20",
                "FH_DELEGATE_TIMEOUT": "20",
                "FH_PROVIDER_TIMEOUT": "10",
                "FH_FREEBUFF_BIN": FAKE_TUI,
                "FH_OMP_BIN": FAKE_OMP,
                "FH_FREEBUFF_CONFIG_DIR": str(self.config_dir / "manicode"),
                "FH_WEB_HOST": "127.0.0.1",
                "FH_WEB_PORT": str(self.web_port),
                "FH_WEB_TOKEN": self.web_token,
            }
        )
        base.update({k: str(v) for k, v in overrides.items()})
        self.base_env = base

    @property
    def app_data(self) -> Path:
        return self.data / "freehive"

    @property
    def web_base(self) -> str:
        return f"http://127.0.0.1:{self.web_port}"

    def env(self, extra: dict[str, object] | None = None) -> dict[str, str]:
        e = dict(self.base_env)
        if extra:
            e.update({k: str(v) for k, v in extra.items()})
        return e

    def run(
        self,
        *args: str,
        input: str | None = None,
        env: dict[str, object] | None = None,
        timeout: float = 40.0,
    ) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [FH, *args],
            input=input,
            capture_output=True,
            text=True,
            env=self.env(env),
            timeout=timeout,
        )

    def run_json(self, *args: str, input: str | None = None, env: dict[str, object] | None = None):
        proc = self.run(*args, "--json", input=input, env=env)
        data = _parse_json(proc.stdout)
        if data is None:
            data = _parse_json(proc.stderr)
        return proc.returncode, data, proc.stdout, proc.stderr

    def start(self) -> None:
        proc = self.run("service", "start", "--json")
        if proc.returncode != 0:
            raise AssertionError(f"service start failed: rc={proc.returncode} out={proc.stdout} err={proc.stderr}")

    def close(self) -> None:
        pid_file = self.app_data / "service.pid"
        try:
            pid = int(pid_file.read_text().strip())
        except Exception:
            pid = None
        if pid is not None:
            # Fast test cleanup: ask the daemon to stop and wait for the pid
            # to disappear. Tests that check `fh service stop` still call it.
            try:
                os.kill(pid, signal.SIGTERM)
            except ProcessLookupError:
                pid = None
            except Exception:
                pid = None
            if pid is not None:
                deadline = time.time() + 3.0
                while time.time() < deadline:
                    try:
                        os.kill(pid, 0)
                    except ProcessLookupError:
                        break
                    except Exception:
                        break
                    time.sleep(0.02)
                else:
                    try:
                        os.kill(pid, signal.SIGKILL)
                    except Exception:
                        pass
        else:
            try:
                self.run("service", "stop", "--json", timeout=15.0)
            except Exception:
                pass
        shutil.rmtree(self.tmp, ignore_errors=True)


def _parse_json(text: str):
    if not text.strip():
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return None


def poll(predicate, timeout: float = 10.0, interval: float = 0.02):
    deadline = time.time() + timeout
    last = None
    while time.time() < deadline:
        last = predicate()
        if last:
            return last
        time.sleep(interval)
    raise AssertionError(f"condition not met within {timeout}s (last={last!r})")


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


def http_json(
    method: str,
    url: str,
    *,
    token: str | None = None,
    body: object = None,
    headers: dict[str, str] | None = None,
    timeout: float = 20.0,
):
    """Send one HTTP request; return (status, parsed JSON or raw text)."""
    data: bytes | None = None
    if body is not None:
        data = body.encode("utf-8") if isinstance(body, str) else json.dumps(body).encode("utf-8")
    request = urllib.request.Request(url, data=data, method=method)
    if data is not None:
        request.add_header("Content-Type", "application/json")
    if token is not None:
        request.add_header("X-FH-Token", token)
    for key, value in (headers or {}).items():
        request.add_header(key, value)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8", "replace")
            status = int(response.status)
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", "replace")
        status = int(exc.code)
        exc.close()
    try:
        return status, json.loads(raw)
    except Exception:
        return status, raw


def stop_process(proc: subprocess.Popen) -> None:
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                pass
    for stream in (proc.stdout, proc.stderr):
        try:
            stream.close()
        except Exception:
            pass


def _health_ok(base: str) -> bool:
    try:
        code, data = http_json("GET", base + "/api/health", timeout=2.0)
    except Exception:
        return False
    return code == 200 and isinstance(data, dict) and data.get("ok") is True


def _run_finished(base: str, token: str, run_id: str):
    code, view = http_json("GET", base + f"/api/runs/{run_id}", token=token)
    if code == 200 and view.get("run", {}).get("status") == "succeeded":
        return view
    return None


def _run_waiting(base: str, token: str, run_id: str):
    code, view = http_json("GET", base + f"/api/runs/{run_id}", token=token)
    if code == 200 and view.get("run", {}).get("status") == "waiting_for_input":
        return view
    return None


class E2ETests(unittest.TestCase):
    def setUp(self) -> None:
        self.env = Env()

    def tearDown(self) -> None:
        self.env.close()

    # -- helpers -----------------------------------------------------------

    def make_instance(self, name: str = "demo", extra: tuple[str, ...] = ()) -> Path:
        rc, data, out, err = self.env.run_json(
            "instance", "create", name, "--dir", str(self.env.workspace), *extra
        )
        self.assertEqual(rc, 0, out + err)
        return self.env.workspace

    def run_prompt(self, instance: str, prompt: str, extra: tuple[str, ...] = ()) -> tuple[str, str]:
        rc, data, out, err = self.env.run_json("run", instance, prompt, *extra)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(data["status"], "queued")
        return data["session_id"], data["run_id"]

    def wait_run(self, run_id: str, timeout: float = 12.0) -> tuple[int, dict | None]:
        proc = self.env.run("wait", run_id, "--json", timeout=timeout + 5)
        data = _parse_json(proc.stdout)
        return proc.returncode, data
    def approve_plan_when_ready(
        self, base: str, token: str, project: str, timeout: float = 25.0
    ) -> dict:
        """Wait for planning to finish, then approve the plan so tasks can run.

        Plans stop in awaiting_approval so a person can review them first. If
        planning failed or the plan is already final, leave it alone.
        """
        def waiting():
            code, view = http_json("GET", f"{base}/api/projects/{project}", token=token)
            if code != 200:
                return None
            plan = (view.get("project") or {}).get("plan") or {}
            if plan.get("status") in ("awaiting_approval", "draft", "succeeded", "failed"):
                return plan
            return None

        plan = poll(waiting, timeout=timeout)
        if plan.get("status") in ("awaiting_approval", "draft"):
            code, approved = http_json(
                "POST",
                f"{base}/api/projects/{project}/plan/approve",
                token=token,
                body={"reviewed_shell_tests": True},
            )
            self.assertEqual(code, 200, approved)
        return plan



    def events(self, session_id: str) -> list[dict]:
        proc = self.env.run("logs", session_id, "--json")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        return [json.loads(line) for line in proc.stdout.splitlines() if line.strip()]

    def use_mock_env(self, config: dict, **extra: object) -> None:
        self.env.close()
        self.env = Env(backend="freehive", config=config, **extra)

    # -- fake-backend acceptance criteria ---------------------------------

    def test_01_run_returns_ids_and_result_from_new_client(self) -> None:
        self.make_instance()
        started = time.time()
        rc, data, out, err = self.env.run_json("run", "demo", "hello world")
        self.assertEqual(rc, 0, out + err)
        self.assertLess(time.time() - started, 1.0)
        session_id, run_id = data["session_id"], data["run_id"]
        self.assertTrue(session_id.startswith("ses_"))
        self.assertTrue(run_id.startswith("run_"))
        self.assertEqual(data["provider"], "kilo")
        self.assertEqual(data["model"], "nvidia/nemotron-3.5-lightning:free")
        self.assertEqual(data["provider_requested"], "auto")

        rc, status, out, err = self.env.run_json("status", run_id)
        self.assertEqual(rc, 0, err)
        self.assertIn(status["status"], ("queued", "running"))

        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 0, wait_data)
        self.assertEqual(wait_data["status"], "succeeded")
        self.assertEqual(wait_data["provider"], "kilo")

        rc, res, out, err = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res["status"], "succeeded")
        self.assertEqual(res["answer"], "Fake response #1: hello world")
        self.assertEqual(res["changed_files"], [])
        self.assertEqual(res["provider"], "kilo")
        self.assertEqual(res["provider_requested"], "auto")

        proc = self.env.run("result", run_id)
        self.assertEqual(proc.returncode, 0)
        self.assertIn("Fake response #1: hello world", proc.stdout)
        self.assertIn("Changed files: none", proc.stdout)
        rc, wait_again = self.wait_run(run_id)
        self.assertEqual(rc, 0)

    def test_02_send_continues_session_context(self) -> None:
        self.make_instance()
        session_id, run1 = self.run_prompt("demo", "first task")
        rc, _ = self.wait_run(run1)
        self.assertEqual(rc, 0)
        rc, res1, _, _ = self.env.run_json("result", run1)
        self.assertEqual(res1["answer"], "Fake response #1: first task")

        rc, data, out, err = self.env.run_json("send", session_id, "second task")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(data["session_id"], session_id)
        self.assertEqual(data["status"], "queued")
        run2 = data["run_id"]
        rc, wait2 = self.wait_run(run2)
        self.assertEqual(rc, 0, wait2)
        rc, res2, _, _ = self.env.run_json("result", run2)
        self.assertEqual(rc, 0)
        self.assertEqual(res2["answer"], "Fake response #2: second task")

        events = self.events(session_id)
        run_ids = {ev["run_id"] for ev in events}
        self.assertEqual(run_ids, {run1, run2})
        types = [ev["type"] for ev in events]
        for expected in ("run_queued", "run_started", "run_finished"):
            self.assertIn(expected, types)

        rc, session, _, _ = self.env.run_json("status", session_id)
        self.assertEqual(rc, 0)
        self.assertEqual(session["type"], "session")
        self.assertEqual([r["id"] for r in session["runs"]], [run1, run2])

    def test_03_shell_approval_approve_and_deny(self) -> None:
        self.make_instance()
        session_id, run_id = self.run_prompt("demo", "SHELL: echo approved-test")

        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 6, wait_data)
        self.assertEqual(wait_data["status"], "waiting_for_input")
        approval = wait_data["approval"]
        self.assertIsNotNone(approval)
        req_id = approval["id"]
        self.assertEqual(approval["kind"], "shell")
        self.assertIn("echo approved-test", approval["summary"])

        rc, status, _, _ = self.env.run_json("status", run_id)
        self.assertEqual(rc, 0)
        self.assertEqual(status["status"], "waiting_for_input")
        self.assertEqual(status["pending_approvals"][0]["id"], req_id)

        proc = self.env.run("logs", session_id)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("approval_request", proc.stdout)
        self.assertIn(f"fh approve {req_id}", proc.stdout)

        rc, approved, out, err = self.env.run_json("approve", req_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(approved["status"], "approved")

        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 0, wait_data)
        rc, res, _, _ = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0)
        self.assertIn("shell command approved and ran: echo approved-test", res["answer"])

        rc, data, _, _ = self.env.run_json("deny", req_id)
        self.assertEqual(rc, 1)
        self.assertIn("already", data["error"])

        session2, run2 = self.run_prompt("demo", "SHELL: rm -rf /tmp/nope")
        rc, wait2 = self.wait_run(run2)
        self.assertEqual(rc, 6)
        req2 = wait2["approval"]["id"]
        rc, denied, out, err = self.env.run_json("deny", req2)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(denied["status"], "denied")
        rc, wait2 = self.wait_run(run2)
        self.assertEqual(rc, 0, wait2)
        rc, res2, _, _ = self.env.run_json("result", run2)
        self.assertEqual(rc, 0)
        self.assertIn("shell command denied", res2["answer"])
        self.assertNotIn("rm -rf", " ".join(ev["type"] for ev in self.events(session2)))

    def test_04_queue_order_and_parallel_instances(self) -> None:
        self.env.close()
        self.env = Env(FH_FAKE_DELAY="0.3", FH_MAX_CONCURRENT="3")
        ws_a = self.env.workspace / "a"
        ws_b = self.env.workspace / "b"
        ws_a.mkdir()
        ws_b.mkdir()
        self.assertEqual(self.env.run("instance", "create", "a", "--dir", str(ws_a)).returncode, 0)
        self.assertEqual(self.env.run("instance", "create", "b", "--dir", str(ws_b)).returncode, 0)
        _, a1 = self.run_prompt("a", "a-one")
        _, a2 = self.run_prompt("a", "a-two")
        _, b1 = self.run_prompt("b", "b-one")

        for run_id in (a1, a2, b1):
            rc, data = self.wait_run(run_id, timeout=15)
            self.assertEqual(rc, 0, data)

        rc, st_a1, _, _ = self.env.run_json("status", a1)
        rc2, st_a2, _, _ = self.env.run_json("status", a2)
        rc3, st_b1, _, _ = self.env.run_json("status", b1)
        self.assertEqual((rc, rc2, rc3), (0, 0, 0))
        self.assertGreaterEqual(st_a2["started_epoch"], st_a1["finished_epoch"] - 0.02)
        self.assertLess(st_b1["started_epoch"], st_a1["finished_epoch"])

    def test_05_kill_service_marks_interrupted_and_keeps_history(self) -> None:
        self.env.close()
        self.env = Env(FH_FAKE_DELAY="1.2")
        self.make_instance()
        _, done_run = self.run_prompt("demo", "completed first")
        rc, _ = self.wait_run(done_run, timeout=15)
        self.assertEqual(rc, 0)
        rc, ans_run, _, _ = self.env.run_json("result", done_run)
        self.assertEqual(ans_run["answer"], "Fake response #1: completed first")

        session_id, active_run = self.run_prompt("demo", "second long task")
        poll(lambda: self.env.run_json("status", active_run)[1]["status"] == "running")

        rc, svc, _, _ = self.env.run_json("service", "status")
        self.assertEqual(rc, 0)
        pid = svc["pid"]
        os.kill(pid, signal.SIGKILL)
        poll(
            lambda: not Path(f"/proc/{pid}").exists()
            or "zombie" in Path(f"/proc/{pid}/status").read_text().lower(),
            timeout=5,
        )

        rc, status, out, err = self.env.run_json("status", active_run)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(status["status"], "interrupted")
        self.assertIn("active", status["error"].lower())

        rc, res, _, _ = self.env.run_json("result", active_run)
        self.assertEqual(rc, 5)
        self.assertEqual(res["status"], "interrupted")

        rc, old, _, _ = self.env.run_json("result", done_run)
        self.assertEqual(rc, 0)
        self.assertEqual(old["answer"], "Fake response #1: completed first")

        events = self.events(session_id)
        finished = [ev for ev in events if ev["type"] == "run_finished"]
        self.assertEqual(finished[-1]["data"]["status"], "interrupted")

    # -- lifecycle details -------------------------------------------------

    def test_06_logs_follow_streams_until_run_done(self) -> None:
        self.make_instance()
        session_id, run_id = self.run_prompt("demo", "follow me")
        proc = subprocess.Popen(
            [FH, "logs", session_id, "--follow", "--json"],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            env=self.env.env(),
        )
        out, err = proc.communicate(timeout=15)
        self.assertEqual(proc.returncode, 0, err)
        events = [json.loads(line) for line in out.splitlines() if line.strip()]
        types = [ev["type"] for ev in events]
        self.assertEqual(types[0], "run_queued")
        self.assertIn("text", types)
        self.assertIn("finish", types)
        self.assertEqual(types[-1], "run_finished")
        self.assertTrue(all(ev["run_id"] == run_id for ev in events))
        seqs = [ev["seq"] for ev in events]
        self.assertEqual(seqs, sorted(seqs))
        self.assertEqual(len(set(seqs)), len(seqs))

        proc = self.env.run("logs", session_id)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("run_queued", proc.stdout)
        self.assertIn("Fake agent received: follow me", proc.stdout)

    def test_07_cancel_queued_and_running(self) -> None:
        self.env.close()
        self.env = Env(FH_FAKE_DELAY="0.6")
        self.make_instance()
        session_id, run1 = self.run_prompt("demo", "long one")
        _, run2 = self.run_prompt("demo", "queued one")
        poll(lambda: self.env.run_json("status", run1)[1]["status"] == "running")

        rc, data, out, err = self.env.run_json("cancel", run2)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(data["status"], "cancelled")
        rc, res2, _, _ = self.env.run_json("result", run2)
        self.assertEqual(rc, 5)
        self.assertEqual(res2["status"], "cancelled")

        rc, data, out, err = self.env.run_json("cancel", run1)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(data["status"], "cancelled")
        rc, wait1 = self.wait_run(run1)
        self.assertEqual(rc, 5)
        self.assertEqual(wait1["status"], "cancelled")

        rc, data, _, _ = self.env.run_json("cancel", run1)
        self.assertEqual(rc, 0)
        self.assertEqual(data["status"], "cancelled")
        rc, _, _, _ = self.env.run_json("cancel", "run_missing")
        self.assertEqual(rc, 4)

    def test_08_run_time_limit_cancels_run(self) -> None:
        self.env.close()
        self.env = Env(FH_FAKE_DELAY="0.6", FH_RUN_TIMEOUT="0.7")
        self.make_instance()
        _, run_id = self.run_prompt("demo", "too slow")
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 5, wait_data)
        self.assertEqual(wait_data["status"], "cancelled")
        self.assertIn("time limit", wait_data["error"].lower())
        rc, res, _, _ = self.env.run_json("result", run_id)
        self.assertEqual(rc, 5)

    def test_09_approval_auto_denied_after_timeout(self) -> None:
        self.env.close()
        self.env = Env(FH_FAKE_DELAY="0.05", FH_APPROVAL_TIMEOUT="0.7")
        self.make_instance()
        session_id, run_id = self.run_prompt("demo", "SHELL: echo needs-answer")
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 6, wait_data)
        req_id = wait_data["approval"]["id"]

        poll(lambda: self.env.run_json("status", run_id)[1]["status"] == "succeeded", timeout=8)
        rc, final = self.wait_run(run_id, timeout=10)
        self.assertEqual(rc, 0, final)
        rc, res, _, _ = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0)
        self.assertIn("shell command denied", res["answer"])

        events = self.events(session_id)
        expired = [ev for ev in events if ev["type"] == "approval_expired"]
        self.assertEqual(len(expired), 1)
        resolved = [ev for ev in events if ev["type"] == "approval_resolved"][0]
        self.assertEqual(resolved["data"]["status"], "denied")
        self.assertTrue(resolved["data"]["expired"])
        rc, data, _, _ = self.env.run_json("approve", req_id)
        self.assertEqual(rc, 1)

    def test_10_wait_timeout_exit_7(self) -> None:
        self.env.close()
        self.env = Env(FH_FAKE_DELAY="1.0")
        self.make_instance()
        _, run_id = self.run_prompt("demo", "slow enough")
        proc = self.env.run("wait", run_id, "--timeout", "0.15", "--json")
        self.assertEqual(proc.returncode, 7, proc.stdout + proc.stderr)
        data = json.loads(proc.stdout or proc.stderr)
        self.assertEqual(data["exit_code"], 7)
        self.assertEqual(data["run_id"], run_id)
        rc, _, _, _ = self.env.run_json("cancel", run_id)
        self.assertEqual(rc, 0)

    def test_11_changed_files_reported(self) -> None:
        self.make_instance()
        _, run_id = self.run_prompt("demo", "WRITE: out/hello.txt please")
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 0, wait_data)
        self.assertTrue((self.env.workspace / "out" / "hello.txt").is_file())
        rc, res, out, err = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res["changed_files"], ["out/hello.txt"])
        proc = self.env.run("result", run_id)
        self.assertIn("Changed files:", proc.stdout)
        self.assertIn("- out/hello.txt", proc.stdout)

    def test_12_stdin_prompt_provider_model_and_models(self) -> None:
        self.make_instance()
        proc = self.env.run("run", "demo", "--json", input="prompt from stdin\n")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        data = json.loads(proc.stdout)
        rc, wait_data = self.wait_run(data["run_id"])
        self.assertEqual(rc, 0, wait_data)
        rc, res, _, _ = self.env.run_json("result", data["run_id"])
        self.assertEqual(res["answer"], "Fake response #1: prompt from stdin")

        proc = self.env.run(
            "send", data["session_id"], "-", "--json", input="follow up\n", env={}
        )
        self.assertEqual(proc.returncode, 0, proc.stderr)
        sent = json.loads(proc.stdout)
        rc, wait2 = self.wait_run(sent["run_id"])
        self.assertEqual(rc, 0, wait2)
        rc, res2, _, _ = self.env.run_json("result", sent["run_id"])
        self.assertEqual(res2["answer"], "Fake response #2: follow up")

        # Explicit provider/model route. Kilo's alias is not applied to other ids.
        _, mrun = self.run_prompt("demo", "with model", ("--provider", "kilo", "--model", "kilo-auto/free"))
        rc, st, _, _ = self.env.run_json("status", mrun)
        self.assertEqual(st["model"], "kilo-auto/free")
        self.assertEqual(st["provider"], "kilo")

        rc, models, out, err = self.env.run_json("models")
        self.assertEqual(rc, 0, out + err)
        mine = [m for m in models["models"] if m["provider"] == "kilo"]
        self.assertIn("nvidia/nemotron-3.5-lightning:free", [m["id"] for m in mine])
        self.assertTrue(any(m["default"] for m in mine))
        self.assertEqual(models["default_provider"], "auto")
        proc = self.env.run("models")
        self.assertEqual(proc.returncode, 0)
        self.assertIn("nvidia/nemotron-3.5-lightning:free", proc.stdout)

    def test_13_schedule_add_list_remove(self) -> None:
        self.make_instance()
        rc, sch, out, err = self.env.run_json("schedule", "add", "demo", "later task", "--at", "+0.6s")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(sch["status"], "pending")
        self.assertEqual(sch["provider"], "auto")
        sid = sch["id"]

        rc, lst, _, _ = self.env.run_json("schedule", "list")
        self.assertEqual(rc, 0)
        self.assertEqual([s["id"] for s in lst["schedules"]], [sid])

        rc, rm, _, _ = self.env.run_json("schedule", "remove", sid)
        self.assertEqual(rc, 0)
        rc, _, _, _ = self.env.run_json("schedule", "remove", sid)
        self.assertEqual(rc, 4)

        rc, sch2, out, err = self.env.run_json("schedule", "add", "demo", "scheduled hello", "--at", "+0.4s")
        self.assertEqual(rc, 0, out + err)
        poll(
            lambda: next(
                (
                    s
                    for s in self.env.run_json("schedule", "list")[1]["schedules"]
                    if s["id"] == sch2["id"] and s["status"] == "queued"
                ),
                None,
            ),
            timeout=6,
        )
        lst = self.env.run_json("schedule", "list")[1]["schedules"]
        item = next(s for s in lst if s["id"] == sch2["id"])
        run_id = item["run_id"]
        self.assertTrue(item["session_id"].startswith("ses_"))
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 0, wait_data)
        rc, res, _, _ = self.env.run_json("result", run_id)
        self.assertEqual(res["answer"], "Fake response #1: scheduled hello")
        rc, _, _, _ = self.env.run_json("schedule", "remove", sch2["id"])
        self.assertEqual(rc, 1)

        rc, iso, out, err = self.env.run_json("schedule", "add", "demo", "future", "--at", "2099-01-01T00:00:00Z")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(iso["at"], "2099-01-01T00:00:00Z")
        rc, _, _, _ = self.env.run_json("schedule", "add", "demo", "past", "--at", "2000-01-01T00:00:00Z")
        self.assertEqual(rc, 2)
        rc, _, _, _ = self.env.run_json("schedule", "add", "demo", "bad", "--at", "not-a-time")
        self.assertEqual(rc, 2)
        rc, _, _, _ = self.env.run_json("schedule", "add", "missing", "bad", "--at", "+1h")
        self.assertEqual(rc, 4)

    def test_14_exit_codes_and_validation(self) -> None:
        rc, data, _, _ = self.env.run_json("run", "missing", "hello")
        self.assertEqual(rc, 4)
        rc, data, _, _ = self.env.run_json("result", "run_nope")
        self.assertEqual(rc, 4)
        rc, data, _, _ = self.env.run_json("approve", "req_nope")
        self.assertEqual(rc, 4)
        rc, data, _, _ = self.env.run_json("status", "nothing")
        self.assertEqual(rc, 4)
        rc, data, _, _ = self.env.run_json("send", "ses_nope", "hello")
        self.assertEqual(rc, 4)
        rc, data, _, _ = self.env.run_json("instance", "remove", "nope")
        self.assertEqual(rc, 4)

        rc, data, _, _ = self.env.run_json("bogus")
        self.assertEqual(rc, 2)
        proc = self.env.run("bogus", "--json")
        self.assertEqual(proc.returncode, 2)
        self.assertEqual(json.loads(proc.stdout or proc.stderr)["exit_code"], 2)
        rc, data, _, _ = self.env.run_json("run", "x")
        self.assertEqual(rc, 2)

        rc, data, _, _ = self.env.run_json(
            "instance", "create", "badname", "--dir", str(self.env.tmp / "does-not-exist")
        )
        self.assertEqual(rc, 2)
        rc, data, _, _ = self.env.run_json("instance", "create", "bad name", "--dir", str(self.env.workspace))
        self.assertEqual(rc, 2)
        rc, data, _, _ = self.env.run_json(
            "instance", "create", "badprov", "--dir", str(self.env.workspace), "--provider", "nope"
        )
        self.assertEqual(rc, 2)
        self.assertIn("nope", data["error"])

        self.make_instance()
        rc, data, _, _ = self.env.run_json("instance", "create", "demo", "--dir", str(self.env.workspace))
        self.assertEqual(rc, 1)
        rc, data, _, _ = self.env.run_json("run", "demo", "   ")
        self.assertEqual(rc, 2)
        rc, data, _, _ = self.env.run_json("run", "demo", "hello", "--provider", "nope")
        self.assertEqual(rc, 2)
        rc, data, _, _ = self.env.run_json("run", "demo", "hello", "--model", "no-such-model")
        self.assertEqual(rc, 2)
        self.assertIn("hint", data)

        _, run_id = self.run_prompt("demo", "SHELL: echo hold")
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 6)
        rc, data, _, _ = self.env.run_json("instance", "remove", "demo")
        self.assertEqual(rc, 1)
        req = wait_data["approval"]["id"]
        self.assertEqual(self.env.run_json("deny", req)[0], 0)
        self.assertEqual(self.wait_run(run_id)[0], 0)

        keep = self.env.workspace / "keep.txt"
        keep.write_text("mine")
        rc, data, _, _ = self.env.run_json("instance", "remove", "demo")
        self.assertEqual(rc, 0)
        self.assertTrue(keep.is_file())
        rc, lst, _, _ = self.env.run_json("instance", "list")
        self.assertEqual(lst["instances"], [])

        self.make_instance("second")
        _, run2 = self.run_prompt("second", "SHELL: echo pending")
        self.assertEqual(self.wait_run(run2)[0], 6)
        rc, data, _, _ = self.env.run_json("result", run2)
        self.assertEqual(rc, 1)
        self.assertEqual(data["status"], "waiting_for_input")
        self.assertEqual(self.env.run_json("cancel", run2)[0], 0)

    def test_15_service_commands_and_permissions(self) -> None:
        rc, st, out, err = self.env.run_json("service", "status")
        self.assertEqual(rc, 3)
        self.assertFalse(st["running"])

        rc, started, out, err = self.env.run_json("service", "start")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(started["running"])
        self.assertFalse(started["already_running"])
        rc, again, _, _ = self.env.run_json("service", "start")
        self.assertEqual(rc, 0)
        self.assertTrue(again["already_running"])

        sock = self.env.app_data / "service.sock"
        self.assertTrue(sock.is_socket())
        self.assertEqual(sock.stat().st_mode & 0o777, 0o600)
        self.assertEqual(self.env.app_data.stat().st_mode & 0o777, 0o700)
        self.assertEqual((self.env.app_data / "freehive.db").stat().st_mode & 0o777, 0o600)

        rc, st, _, _ = self.env.run_json("service", "status")
        self.assertEqual(rc, 0)
        self.assertEqual(st["pid"], started["pid"])
        proc = self.env.run("service", "status")
        self.assertEqual(proc.returncode, 0)
        self.assertIn("service: running", proc.stdout)

        rc, stopped, out, err = self.env.run_json("service", "stop")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(stopped["stopped"])
        rc, st, _, _ = self.env.run_json("service", "status")
        self.assertEqual(rc, 3)
        self.assertFalse(st["running"])
        rc, stopped2, _, _ = self.env.run_json("service", "stop")
        self.assertEqual(rc, 0)
        self.assertFalse(stopped2["stopping"])

    def test_16_auth_keystore_and_env_fallback(self) -> None:
        self.env.run("auth", "remove", "--provider", "groq")
        rc, st, out, err = self.env.run_json("auth", "status", "--provider", "groq")
        self.assertEqual(rc, 0, out + err)
        item = st["providers"][0]
        self.assertEqual(item["provider"], "groq")
        self.assertFalse(item["configured"])
        self.assertIsNone(item["source"])

        proc = self.env.run("auth", "set", "--provider", "groq", "--json", input="gsk-test-key-123\n")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertEqual(
            json.loads(proc.stdout),
            {"provider": "groq", "stored": True, "source": "keystore"},
        )
        store = self.env.app_data / "keystore.json"
        self.assertTrue(store.is_file())
        self.assertEqual(store.stat().st_mode & 0o777, 0o600)
        self.assertEqual(json.loads(store.read_text(encoding="utf-8")), {"groq": "gsk-test-key-123"})
        self.assertNotIn("gsk-test-key-123", proc.stdout + proc.stderr)

        rc, st, _, _ = self.env.run_json("auth", "status", "--provider", "groq")
        self.assertTrue(st["providers"][0]["configured"])
        self.assertEqual(st["providers"][0]["source"], "keystore")

        rc, removed, _, _ = self.env.run_json("auth", "remove", "--provider", "groq")
        self.assertEqual(rc, 0)
        self.assertTrue(removed["removed"])
        rc, st, _, _ = self.env.run_json(
            "auth", "status", "--provider", "groq", env={"GROQ_API_KEY": "env-key"}
        )
        self.assertEqual(st["providers"][0]["source"], "environment")
        self.assertTrue(st["providers"][0]["configured"])

        proc = self.env.run("auth", "set", "--provider", "groq", input="")
        self.assertEqual(proc.returncode, 2)
        rc, _, _, _ = self.env.run_json("auth", "set", "--provider", "nope", input="x")
        self.assertEqual(rc, 2)
        rc, _, _, _ = self.env.run_json("auth", "remove", "--provider", "nope")
        self.assertEqual(rc, 2)

    # -- providers, models, subagent discovery ----------------------------

    def test_17_providers_list_models_and_probe(self) -> None:
        mock = MockProvider("p1", models=["m1", "m2", "paid-model"])
        self.addCleanup(mock.close)
        cfg = mock_config(
            {
                "p1": provider_def(mock, models=("m1", "m2"), default="m1"),
                "p2": {
                    "label": "Mock p2",
                    "base_url": "http://127.0.0.1:9/v1",
                    "keyless": False,
                    "models": ["mock/model"],
                    "default_model": "mock/model",
                    "api_key_env": ["P2_KEY"],
                },
                "p3": {
                    "label": "No model mock",
                    "base_url": f"http://127.0.0.1:{mock.port}/v1",
                    "keyless": True,
                    "models": [],
                    "dynamic_models": False,
                    "default_model": "",
                },
            },
            order=["p1", "p2", "p3"],
        )
        self.use_mock_env(cfg)
        rc, lst, out, err = self.env.run_json("providers", "list")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(lst["order"][:2], ["p1", "p2"])
        self.assertIn("p2", lst["order"])
        self.assertEqual(lst["default_provider"], "auto")
        by_id = {p["id"]: p for p in lst["providers"]}
        self.assertEqual(by_id["p1"]["status"], "ready")
        self.assertTrue(by_id["p1"]["ready"])
        self.assertEqual(by_id["p2"]["status"], "needs_key")
        self.assertFalse(by_id["p2"]["configured"])
        self.assertIn("fh auth set --provider p2", by_id["p2"]["hint"])

        rc, models, out, err = self.env.run_json("models")
        self.assertEqual(rc, 0, out + err)
        entries = [m for m in models["models"] if m["provider"] == "p1"]
        self.assertEqual([m["id"] for m in entries], ["m1", "m2"])
        self.assertTrue(entries[0]["default"])
        self.assertTrue(all(m["available"] for m in entries))
        p2entry = next(p for p in models["providers"] if p["id"] == "p2")
        self.assertEqual(p2entry["status"], "needs_key")
        rc, one, out, err = self.env.run_json("models", "--provider", "p1")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual({m["provider"] for m in one["models"]}, {"p1"})
        rc, _, _, _ = self.env.run_json("models", "--provider", "nope")
        self.assertEqual(rc, 2)

        rc, test, out, err = self.env.run_json("providers", "test", "p1")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(test["ok"])
        self.assertEqual(test["results"][0]["model_count"], 2)
        self.assertEqual(test["results"][0]["models"], ["m1", "m2"])
        self.assertEqual(test["results"][0]["accounts"][0]["models"], ["m1", "m2"])
        self.assertNotIn("paid-model", test["results"][0]["models"])
        self.assertEqual(test["mode"], "health")
        self.assertEqual(len(mock.chat_requests), 0)
        self.assertEqual(mock.get_requests[-1]["path"], "/v1/models")
        self.assertIsNone(mock.get_requests[-1]["auth"])

        rc, fail, out, err = self.env.run_json("providers", "test", "p2")
        self.assertEqual(rc, 5, out + err)
        self.assertEqual(fail["results"][0]["status"], "needs_key")

        # A full test sends one prompt to the default model.
        rc, full, out, err = self.env.run_json("providers", "test", "p1", "--mode", "full")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(full["mode"], "full")
        self.assertTrue(full["results"][0]["ok"])
        self.assertEqual(full["results"][0]["tested_model"], "m1")
        self.assertEqual(len(mock.chat_requests), 1)
        chat = mock.chat_requests[-1]
        self.assertEqual(chat["path"], "/v1/chat/completions")
        self.assertEqual(chat["body"]["model"], "m1")
        self.assertEqual(chat["body"]["messages"][-1]["content"], "Reply with OK.")

        # A full test fails when the chat request fails, even if /models works.
        mock.fail_status = 400
        mock.fail_remaining = None
        rc, full_fail, out, err = self.env.run_json("providers", "test", "p1", "--mode", "full")
        self.assertEqual(rc, 5, out + err)
        self.assertEqual(full_fail["results"][0]["status"], "error")
        self.assertEqual(full_fail["results"][0]["error_type"], "http")
        self.assertEqual(full_fail["results"][0]["http_status"], 400)
        self.assertEqual(full_fail["results"][0]["tested_model"], "m1")
        self.assertIn("mock failure 400", full_fail["results"][0]["error"])
        mock.fail_status = None

        # A full test fails with no_model when the provider has no usable model.
        rc, no_model_fail, out, err = self.env.run_json("providers", "test", "p3", "--mode", "full")
        self.assertEqual(rc, 5, out + err)
        self.assertEqual(no_model_fail["results"][0]["error_type"], "no_model")
        self.assertIn("no model to test", no_model_fail["results"][0]["error"])

        rc, _, _, _ = self.env.run_json("providers", "test", "p1", "--mode", "bogus")
        self.assertEqual(rc, 2)

        mock.mode = "unauthorized"
        rc, fail2, out, err = self.env.run_json("providers", "test", "p1")
        self.assertEqual(rc, 5, out + err)
        self.assertEqual(fail2["results"][0]["error_type"], "auth")
        rc, lst2, _, _ = self.env.run_json("providers", "list")
        p1 = next(p for p in lst2["providers"] if p["id"] == "p1")
        self.assertEqual(p1["status"], "cooldown")
        self.assertIsNotNone(p1["cooldown_until"])

        rc, reset, out, err = self.env.run_json("providers", "reset", "p1")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(reset["reset"], ["p1"])
        rc, lst3, _, _ = self.env.run_json("providers", "list")
        p1 = next(p for p in lst3["providers"] if p["id"] == "p1")
        self.assertEqual(p1["status"], "ready")
        rc, _, _, _ = self.env.run_json("providers", "reset", "nope")
        self.assertEqual(rc, 2)

    def test_18_dynamic_models_and_subagents_listing(self) -> None:
        mock = MockProvider("dyn", models=["d1", "d2"])
        self.addCleanup(mock.close)
        cfg = mock_config({"dyn": provider_def(mock, models=(), default=None, roles=["general", "reviewer"])})
        self.use_mock_env(cfg, FH_DELEGATE_TIMEOUT="10")

        rc, sub, out, err = self.env.run_json("subagents")
        self.assertEqual(rc, 0, out + err)
        roles = [r["name"] for r in sub["roles"]]
        self.assertEqual(sub["default_role"], "general")
        self.assertIn("reviewer", roles)
        self.assertIn("coder", roles)
        # Dynamic providers discover their first model from /models.
        self.assertEqual(len(sub["targets"]), 1)
        self.assertEqual(sub["targets"][0]["provider"], "dyn")
        self.assertEqual(sub["targets"][0]["model"], "d1")
        self.assertTrue(sub["targets"][0]["preferred"])
        self.assertEqual(sub["providers_enabled"], 1)
        self.assertEqual(mock.get_requests[-1]["path"], "/v1/models")

        rc, models, out, err = self.env.run_json("models", "--provider", "dyn")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual([m["id"] for m in models["models"]], ["d1", "d2"])
        self.assertEqual(models["providers"][0]["source"], "live")
        self.assertEqual(mock.get_requests[-1]["path"], "/v1/models")

        rc, sub2, out, err = self.env.run_json("subagents")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(len(sub2["targets"]), 1)
        self.assertEqual(sub2["targets"][0]["provider"], "dyn")
        self.assertEqual(sub2["targets"][0]["model"], "d1")

    # -- delegation --------------------------------------------------------

    def test_19_delegate_roles_models_and_errors(self) -> None:
        p1 = MockProvider("p1")
        p2 = MockProvider("p2")
        self.addCleanup(p1.close)
        self.addCleanup(p2.close)
        cfg = mock_config(
            {
                "p1": provider_def(p1, roles=["general"]),
                "p2": provider_def(p2, roles=["reviewer", "general"]),
            },
            order=["p1", "p2"],
        )
        self.use_mock_env(cfg)

        rc, res, out, err = self.env.run_json(
            "delegate", "--role", "reviewer", "-", input="Review this patch.\n"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res["status"], "succeeded")
        self.assertEqual(res["role"], "reviewer")
        # Role preference puts p2 (tagged reviewer) first.
        self.assertEqual(res["provider"], "p2")
        self.assertEqual(res["model"], "mock/model")
        self.assertIn("Review this patch.", res["answer"])
        self.assertEqual(res["attempts"][0]["status"], "succeeded")
        req = p2.chat_requests[-1]
        self.assertEqual(req["path"], "/v1/chat/completions")
        self.assertIsNone(req["auth"])
        self.assertEqual(req["body"]["model"], "mock/model")
        self.assertIn("senior code reviewer", req["body"]["messages"][0]["content"])
        self.assertEqual(req["body"]["messages"][1]["content"], "Review this patch.")

        rc, res2, out, err = self.env.run_json(
            "delegate", "--provider", "p1", "--model", "mock/other", "--system", "Be terse.", "Say hi"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res2["provider"], "p1")
        self.assertEqual(res2["model"], "mock/other")
        req = p1.chat_requests[-1]
        self.assertEqual(req["body"]["model"], "mock/other")
        self.assertIn("Be terse.", req["body"]["messages"][0]["content"])

        rc, usage, out, err = self.env.run_json("usage")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(usage["delegations"]["total"], 2)
        self.assertEqual(usage["delegations"]["succeeded"], 2)
        self.assertEqual(usage["delegations"]["by_provider"]["p1"]["successes"], 1)
        self.assertEqual(usage["delegations"]["by_provider"]["p2"]["successes"], 1)

        rc, badrole, _, _ = self.env.run_json("delegate", "--role", "wizard", "hi")
        self.assertEqual(rc, 2)
        self.assertIn("reviewer", badrole["available"])
        rc, badprov, _, _ = self.env.run_json("delegate", "--provider", "nope", "hi")
        self.assertEqual(rc, 2)
        self.assertIn("available", badprov)
        rc, empty, _, _ = self.env.run_json("delegate", "x", "--timeout", "0")
        self.assertEqual(rc, 2)
        rc, _, _, _ = self.env.run_json("delegate", "   ")
        self.assertEqual(rc, 2)

        rc, badmodel, _, _ = self.env.run_json("delegate", "--model", "nope/model", "hi")
        self.assertEqual(rc, 2)
        self.assertIn("reasons", badmodel)
        self.assertIn("hint", badmodel)

    def test_20_delegate_requires_key_and_auto_fallback(self) -> None:
        p1 = MockProvider("p1")
        p2 = MockProvider("p2")
        p3 = MockProvider("p3")
        self.addCleanup(p1.close)
        self.addCleanup(p2.close)
        self.addCleanup(p3.close)
        cfg = mock_config(
            {
                "p1": provider_def(p1, keyless=False, api_key_env=["MOCK1_KEY"]),
                "p2": provider_def(p2, keyless=False, api_key_env=["MOCK2_KEY"]),
                "p3": provider_def(p3, keyless=False, api_key_env=["P3_KEY"]),
            },
            order=["p1", "p2", "p3"],
        )
        self.use_mock_env(cfg, MOCK1_KEY="secret-one", MOCK2_KEY="secret-two")

        rc, miss, out, err = self.env.run_json("delegate", "--provider", "p3", "hi")
        self.assertEqual(rc, 1, out + err)
        self.assertIn("needs an API key", miss["error"])
        self.assertIn("fh auth set --provider p3", miss["hint"])

        p1.fail_with(500)
        rc, res, out, err = self.env.run_json("delegate", "-", input="Fallback please.\n")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res["status"], "succeeded")
        self.assertEqual(res["provider"], "p2")
        self.assertEqual(len(res["attempts"]), 2)
        self.assertEqual(res["attempts"][0]["provider"], "p1")
        self.assertEqual(res["attempts"][0]["status"], "failed")
        self.assertEqual(res["attempts"][0]["error_type"], "server")
        self.assertEqual(res["attempts"][1]["provider"], "p2")
        self.assertEqual(res["attempts"][1]["status"], "succeeded")
        self.assertEqual(p1.chat_requests[-1]["auth"], "Bearer secret-one")
        self.assertEqual(p2.chat_requests[-1]["auth"], "Bearer secret-two")
        self.assertEqual(len(p1.chat_requests), 1)
        self.assertEqual(len(p2.chat_requests), 1)

        rc, lst, _, _ = self.env.run_json("providers", "list")
        hp1 = next(p for p in lst["providers"] if p["id"] == "p1")
        self.assertEqual(hp1["status"], "cooldown")
        self.assertIsNotNone(hp1["cooldown_until"])
        self.assertIn("500", hp1["last_error"])
        self.assertNotIn("secret-one", json.dumps(lst))

        # p1 is cooling down, so auto skips it. p2 now fails, p3 needs a key.
        p2.fail_with(503)
        rc, fail, out, err = self.env.run_json("delegate", "second try")
        self.assertEqual(rc, 5, out + err)
        self.assertEqual(len(fail["attempts"]), 1)
        self.assertEqual(fail["attempts"][0]["provider"], "p2")
        self.assertEqual(len(p1.chat_requests), 1)  # skipped during cooldown
        self.assertEqual(len(p2.chat_requests), 2)
        rc, reset, _, _ = self.env.run_json("providers", "reset", "p1")
        self.assertEqual(rc, 0)
        self.assertEqual(reset["reset"], ["p1"])

        p1.fail_with(None)
        rc, res3, out, err = self.env.run_json("delegate", "after reset")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res3["provider"], "p1")

        p1.fail_with(429, headers={"Retry-After": "2"})
        p2.fail_with(503)
        rc, fail2, out, err = self.env.run_json("delegate", "rate limited")
        self.assertEqual(rc, 5, out + err)
        first = fail2["attempts"][0]
        self.assertEqual(first["provider"], "p1")
        self.assertEqual(first["error_type"], "rate_limit")
        self.assertIn("Retry after 2s", first["error"])
        rc, lst2, _, _ = self.env.run_json("providers", "list")
        hp1 = next(p for p in lst2["providers"] if p["id"] == "p1")
        self.assertEqual(hp1["status"], "cooldown")
        self.assertNotIn("secret-one", json.dumps(lst2))
        self.assertNotIn("secret-two", json.dumps(lst2))

    def test_21_delegate_timeout(self) -> None:
        slow = MockProvider("slow")
        slow.delay = 1.2
        self.addCleanup(slow.close)
        cfg = mock_config({"slow": provider_def(slow)}, order=["slow"])
        self.use_mock_env(cfg, FH_PROVIDER_TIMEOUT="5")
        started = time.time()
        rc, data, out, err = self.env.run_json(
            "delegate", "--provider", "slow", "--timeout", "0.3", "--json", "hello"
        )
        self.assertEqual(rc, 7, out + err)
        self.assertLess(time.time() - started, 1.1)
        self.assertEqual(data["exit_code"], 7)
        self.assertTrue(data["timed_out"])
        self.assertEqual(data["attempts"][0]["status"], "failed")
        self.assertEqual(data["attempts"][0]["error_type"], "timeout")

    # -- real Node adapter against local mock providers -------------------

    def test_22_coding_run_mock_provider_tools_approvals_and_hygiene(self) -> None:
        mock = MockProvider("coder", responder=coding_reply)
        self.addCleanup(mock.close)
        key = "mock-secret-key-0123456789"
        cfg = mock_config(
            {"coder": provider_def(mock, keyless=False, api_key_env=["MOCK1_KEY"])},
            order=["coder"],
        )
        self.use_mock_env(cfg, MOCK1_KEY=key, FH_FAKE_DELAY="0.01")
        rc, inst, out, err = self.env.run_json(
            "instance", "create", "coder", "--dir", str(self.env.workspace)
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(inst["provider"], "auto")

        rc, run, out, err = self.env.run_json("run", "coder", "FIRST_TASK: make hello.txt")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(run["provider"], "coder")
        self.assertEqual(run["model"], "mock/model")
        run_id, session_id = run["run_id"], run["session_id"]

        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 6, wait_data)
        self.assertEqual(wait_data["approval"]["kind"], "shell")
        self.assertIn("echo shell-ok && pwd", wait_data["approval"]["summary"])
        self.assertEqual(
            (self.env.workspace / "hello.txt").read_text(encoding="utf-8"), "hi from free tier\n"
        )
        self.assertGreaterEqual(len(mock.chat_requests), 2)
        self.assertEqual(mock.chat_requests[0]["auth"], f"Bearer {key}")
        self.assertEqual(mock.chat_requests[0]["body"]["model"], "mock/model")
        main_system = mock.chat_requests[0]["body"]["messages"][0]["content"]
        self.assertIn("FreeHive", main_system)
        self.assertIn('"tool": "subagent"', main_system)

        rc, approved, out, err = self.env.run_json("approve", wait_data["approval"]["id"])
        self.assertEqual(rc, 0, out + err)
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 0, wait_data)
        rc, res, out, err = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res["answer"], "All done: wrote hello.txt and ran the shell command.")
        self.assertIn("hello.txt", res["changed_files"])
        self.assertEqual(res["provider"], "coder")

        shell_seen = False
        for ev in self.events(session_id):
            if ev["type"] == "tool_result" and ev["data"].get("toolName") == "run_terminal_command":
                text = json.dumps(ev["data"])
                self.assertIn("shell-ok", text)
                self.assertIn(str(self.env.workspace), text)
                shell_seen = True
        self.assertTrue(shell_seen)

        rc, run2, out, err = self.env.run_json("send", session_id, "SECOND_TASK: what did we do?")
        self.assertEqual(rc, 0, out + err)
        rc, wait2 = self.wait_run(run2["run_id"])
        self.assertEqual(rc, 0, wait2)
        rc, res2, _, _ = self.env.run_json("result", run2["run_id"])
        self.assertEqual(rc, 0)
        self.assertIn("Follow-up ok", res2["answer"])
        self.assertIn("first_prompt_present=True", res2["answer"])

        rc, run3, out, err = self.env.run_json("run", "coder", "OUTSIDE_TASK: write ../outside.txt")
        self.assertEqual(rc, 0, out + err)
        rc, wait3 = self.wait_run(run3["run_id"])
        self.assertEqual(rc, 6, wait3)
        self.assertEqual(wait3["approval"]["kind"], "file_write")
        self.assertIn("outside workspace", wait3["approval"]["summary"])
        rc, denied, out, err = self.env.run_json("deny", wait3["approval"]["id"])
        self.assertEqual(rc, 0, out + err)
        rc, wait3 = self.wait_run(run3["run_id"])
        self.assertEqual(rc, 0, wait3)
        rc, res3, _, _ = self.env.run_json("result", run3["run_id"])
        self.assertEqual(rc, 0)
        self.assertIn("denied", res3["answer"])
        self.assertFalse((self.env.tmp / "outside.txt").exists())

        # An explicit provider does not fail over, and an auth failure is clear.
        mock.mode = "unauthorized"
        rc, run4, out, err = self.env.run_json("run", "coder", "FAIL_AUTH")
        self.assertEqual(rc, 0, out + err)
        rc, wait4 = self.wait_run(run4["run_id"])
        self.assertEqual(rc, 5, wait4)
        rc, res4, _, _ = self.env.run_json("result", run4["run_id"])
        self.assertEqual(rc, 5)
        self.assertIn("401", res4.get("error") or "")
        self.assertIn("fh auth set --provider coder", res4.get("error") or "")
        self.assertNotIn(key, json.dumps(res4))

        self.env.run("service", "stop")
        log_text = (self.env.app_data / "service.log").read_text(encoding="utf-8", errors="replace")
        self.assertNotIn(key, log_text)
        self.assertNotIn(key.encode(), (self.env.app_data / "freehive.db").read_bytes())
        proc = self.env.run("logs", session_id, "--json")
        self.assertNotIn(key, proc.stdout)
        proc = self.env.run("logs", run4["session_id"], "--json")
        self.assertNotIn(key, proc.stdout)

    def test_23_coding_run_auto_fallback_redacts_all_keys(self) -> None:
        p1 = MockProvider("p1")
        p2 = MockProvider("p2", responder=lambda body: "Answered by the fallback provider.")
        self.addCleanup(p1.close)
        self.addCleanup(p2.close)
        key1 = "fallback-secret-one-0123456789"
        key2 = "fallback-secret-two-0123456789"
        cfg = mock_config(
            {
                "p1": provider_def(p1, keyless=False, api_key_env=["MOCK1_KEY"]),
                "p2": provider_def(p2, keyless=False, api_key_env=["MOCK2_KEY"]),
            },
            order=["p1", "p2"],
        )
        self.use_mock_env(cfg, MOCK1_KEY=key1, MOCK2_KEY=key2)
        rc, _, out, err = self.env.run_json(
            "instance", "create", "fallback", "--dir", str(self.env.workspace)
        )
        self.assertEqual(rc, 0, out + err)
        p1.fail_with(500)
        rc, run, out, err = self.env.run_json("run", "fallback", "please use the fallback")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(run["provider"], "p1")
        self.assertEqual(run["fallbacks"], [{"provider": "p2", "model": "mock/model"}])
        self.assertEqual(run["provider_requested"], "auto")
        rc, wait_data = self.wait_run(run["run_id"])
        self.assertEqual(rc, 0, wait_data)
        self.assertEqual(wait_data["provider"], "p2")
        self.assertEqual(wait_data["model"], "mock/model")

        rc, res, _, _ = self.env.run_json("result", run["run_id"])
        self.assertEqual(rc, 0)
        self.assertEqual(res["answer"], "Answered by the fallback provider.")
        self.assertEqual(res["provider"], "p2")
        self.assertEqual(res["provider_requested"], "auto")
        self.assertEqual(p1.chat_requests[0]["auth"], f"Bearer {key1}")
        self.assertEqual(p2.chat_requests[0]["auth"], f"Bearer {key2}")
        self.assertEqual(len(p2.chat_requests), 1)

        events = self.events(run["session_id"])
        types = [ev["type"] for ev in events]
        self.assertIn("provider_error", types)
        self.assertIn("provider_fallback", types)
        finished = [ev for ev in events if ev["type"] == "run_finished"][-1]
        self.assertEqual(finished["data"]["provider"], "p2")
        self.assertEqual(finished["data"]["model"], "mock/model")
        fallback = next(ev for ev in events if ev["type"] == "provider_fallback")
        self.assertEqual(fallback["data"]["from_provider"], "p1")
        self.assertEqual(fallback["data"]["provider"], "p2")

        rc, lst, _, _ = self.env.run_json("providers", "list")
        hp1 = next(p for p in lst["providers"] if p["id"] == "p1")
        self.assertEqual(hp1["status"], "cooldown")
        self.assertNotIn(key1, json.dumps(lst))
        self.assertNotIn(key2, json.dumps(lst))

        # Explicit provider disables fallback.
        rc, run_exp, out, err = self.env.run_json(
            "run", "fallback", "explicit should fail", "--provider", "p1"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(run_exp["fallbacks"], [])
        rc, wait_exp = self.wait_run(run_exp["run_id"])
        self.assertEqual(rc, 5, wait_exp)
        self.assertEqual(len(p2.chat_requests), 1)  # p2 was not tried

        self.env.run("service", "stop")
        log_text = (self.env.app_data / "service.log").read_text(encoding="utf-8", errors="replace")
        db_bytes = (self.env.app_data / "freehive.db").read_bytes()
        for secret in (key1, key2):
            self.assertNotIn(secret, log_text)
            self.assertNotIn(secret.encode(), db_bytes)

    def test_24_coding_agent_uses_another_free_provider_as_subagent(self) -> None:
        p2 = MockProvider("p2", responder=lambda body: "Reviewer says: foo looks correct.")
        p1 = MockProvider("p1", responder=subagent_main_reply)
        self.addCleanup(p1.close)
        self.addCleanup(p2.close)
        key1 = "nested-secret-main-0123456789"
        key2 = "nested-secret-reviewer-0123456789"
        cfg = mock_config(
            {
                "p1": provider_def(p1, keyless=False, api_key_env=["MOCK1_KEY"]),
                "p2": provider_def(
                    p2, keyless=False, api_key_env=["MOCK2_KEY"], roles=["general", "reviewer"]
                ),
            },
            order=["p1", "p2"],
        )
        self.use_mock_env(cfg, MOCK1_KEY=key1, MOCK2_KEY=key2)
        rc, _, out, err = self.env.run_json(
            "instance", "create", "hive", "--dir", str(self.env.workspace)
        )
        self.assertEqual(rc, 0, out + err)
        rc, run, out, err = self.env.run_json("run", "hive", "TASK: review foo with a subagent")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(run["provider"], "p1")
        self.assertEqual(run["fallbacks"], [{"provider": "p2", "model": "mock/model"}])

        rc, wait_data = self.wait_run(run["run_id"])
        self.assertEqual(rc, 0, wait_data)
        rc, res, out, err = self.env.run_json("result", run["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res["answer"], "Main finished using the reviewer.")
        self.assertEqual(res["provider"], "p1")
        self.assertEqual(res["changed_files"], [])

        # Main model got two calls: initial tool request, then the subagent result.
        self.assertEqual(len(p1.chat_requests), 2)
        main_system = p1.chat_requests[0]["body"]["messages"][0]["content"]
        self.assertIn("p2/mock/model", main_system)
        self.assertIn("reviewer", main_system)
        self.assertIn("subagent", main_system)
        self.assertIn("TOOL RESULT", p1.chat_requests[1]["body"]["messages"][-1]["content"])
        self.assertIn("Reviewer says: foo looks correct.", p1.chat_requests[1]["body"]["messages"][-1]["content"])

        # The second provider received a reviewer-role subagent call with its key.
        self.assertEqual(len(p2.chat_requests), 1)
        child = p2.chat_requests[0]
        self.assertEqual(child["auth"], f"Bearer {key2}")
        self.assertEqual(child["body"]["model"], "mock/model")
        self.assertIn("senior code reviewer", child["body"]["messages"][0]["content"])
        self.assertIn("You are a subagent", child["body"]["messages"][0]["content"])
        self.assertEqual(child["body"]["messages"][1]["content"], "Review foo for bugs.")

        events = self.events(run["session_id"])
        sub_start = [ev for ev in events if ev["type"] == "subagent_start"]
        sub_finish = [ev for ev in events if ev["type"] == "subagent_finish"]
        self.assertEqual(len(sub_start), 1)
        self.assertEqual(sub_start[0]["data"]["role"], "reviewer")
        self.assertEqual(sub_start[0]["data"]["provider"], "p2")
        self.assertEqual(sub_start[0]["data"]["model"], "mock/model")
        self.assertEqual(len(sub_finish), 1)
        self.assertEqual(sub_finish[0]["data"]["status"], "succeeded")
        tool_names = [ev["data"].get("toolName") for ev in events if ev["type"] == "tool_call"]
        self.assertIn("subagent", tool_names)

        # Human logs show the subagent activity.
        proc = self.env.run("logs", run["session_id"])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("subagent_start", proc.stdout)
        self.assertIn("p2", proc.stdout)

        self.env.run("service", "stop")
        log_text = (self.env.app_data / "service.log").read_text(encoding="utf-8", errors="replace")
        db_bytes = (self.env.app_data / "freehive.db").read_bytes()
        events_json = json.dumps(events)
        for secret in (key1, key2):
            self.assertNotIn(secret, log_text)
            self.assertNotIn(secret.encode(), db_bytes)
            self.assertNotIn(secret, events_json)

    def test_25_guide_version_and_rename(self) -> None:
        self.assertFalse((ROOT / "bin" / "fbc").exists())
        self.assertFalse((ROOT / "bin" / "fbcd").exists())
        rc, ver, out, err = self.env.run_json("version")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(ver, {"name": "freehive", "cli": "fh", "version": "0.2.0"})
        rc, guide, out, err = self.env.run_json("guide")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(guide["cli"], "fh")
        self.assertEqual(guide["name"], "FreeHive")
        self.assertIn("delegate", " ".join(c["command"] for c in guide["commands"]))
        self.assertIn("subagent_roles", guide)
        self.assertIn("7", guide["exit_codes"])
        proc = self.env.run("guide")
        self.assertEqual(proc.returncode, 0)
        self.assertIn("FreeHive (fh)", proc.stdout)
        proc = self.env.run("--help")
        self.assertEqual(proc.returncode, 0)
        self.assertIn("FreeHive", proc.stdout)
        self.assertIn("delegate", proc.stdout)

    def test_26_agent_skill_matches_cli(self) -> None:
        skill_dir = ROOT / ".agents" / "skills" / "freehive"
        skill = (skill_dir / "SKILL.md").read_text(encoding="utf-8")
        reference = (skill_dir / "references" / "reference.md").read_text(encoding="utf-8")

        self.assertTrue(skill.startswith("---\n"))
        frontmatter = skill.split("---", 2)[1]
        self.assertIn("name: freehive", frontmatter)
        self.assertIn("description:", frontmatter)
        self.assertIn("fh delegate", frontmatter)
        for stale in ("freebuff-cli", "fbc ", "--tier"):
            self.assertNotIn(stale, skill)
            self.assertNotIn(stale, reference)

        rc, guide, out, err = self.env.run_json("guide")
        self.assertEqual(rc, 0, out + err)
        self.assertIn(guide["cli"], skill)
        self.assertIn(guide["daemon"], reference)
        for role in guide["subagent_roles"]:
            self.assertIn(role["name"], skill)
            self.assertIn(role["name"], reference)
        for command in (
            "providers",
            "models",
            "subagents",
            "delegate",
            "instance",
            "run",
            "send",
            "wait",
            "result",
            "approve",
            "deny",
            "status",
            "logs",
            "cancel",
            "schedule",
            "service",
            "auth",
            "usage",
            "tui",
            "web",
            "guide",
            "version",
        ):
            self.assertIn(f"fh {command}", skill)
            self.assertIn(f"fh {command}", reference)
        self.assertIn('"tool": "subagent"', skill)
        self.assertIn('"tool": "subagent"', reference)

    def test_27_model_limits_and_session_diagnostics(self) -> None:
        mock = MockProvider(
            "lim",
            models=["mock/model"],
            responder=lambda body: "Limits answer.",
        )
        mock.model_details = {
            "mock/model": {
                "context_length": 131072,
                "top_provider": {"max_completion_tokens": 32768},
            }
        }
        mock.response_headers = {
            "x-ratelimit-limit-requests": "30",
            "x-ratelimit-remaining-requests": "29",
            "x-ratelimit-reset-requests": "2m",
            "x-ratelimit-limit-tokens-minute": "6000",
            "x-ratelimit-remaining-tokens-minute": "5900",
            "x-ratelimit-reset-tokens-minute": "8s",
        }
        mock.quota_payload = {
            "data": {
                "limit": 100.0,
                "usage": 12.5,
                "limit_remaining": 87.5,
                "limit_reset": "monthly",
                "is_free_tier": True,
                "rate_limit": {"requests": 20, "interval": "10s"},
            }
        }
        self.addCleanup(mock.close)
        cfg = mock_config(
            {
                "lim": provider_def(
                    mock,
                    models=(),
                    default=None,
                    quota_path="/key",
                )
            },
            order=["lim"],
        )
        self.use_mock_env(cfg)

        rc, limits, out, err = self.env.run_json("limits")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(len(limits["providers"]), 1)
        prov = limits["providers"][0]
        self.assertEqual(prov["id"], "lim")
        self.assertTrue(prov["quota"]["ok"])
        self.assertEqual(prov["quota"]["data"]["limit_remaining"], 87.5)
        self.assertIsNone(prov["rate_limits"]["latest"])
        model = prov["models"][0]
        self.assertEqual(model["id"], "mock/model")
        self.assertEqual(model["context_length"], 131072)
        self.assertEqual(model["max_output_tokens"], 32768)
        self.assertEqual(limits["models"][0]["context_length"], 131072)

        rc, delegated, out, err = self.env.run_json("delegate", "--provider", "lim", "measure limits")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(delegated["rate_limit"]["groups"]["requests"]["limit"], 30)
        self.assertEqual(delegated["rate_limit"]["groups"]["tokens_minute"]["remaining"], 5900)

        rc, limits2, out, err = self.env.run_json("limits", "--provider", "lim", "--refresh")
        self.assertEqual(rc, 0, out + err)
        prov = limits2["providers"][0]
        latest = prov["rate_limits"]["latest"]
        self.assertEqual(latest["source"], "delegate")
        self.assertEqual(latest["status"], 200)
        self.assertEqual(latest["groups"]["requests"]["limit"], 30)
        self.assertEqual(latest["groups"]["requests"]["remaining"], 29)
        self.assertEqual(latest["groups"]["tokens_minute"]["limit"], 6000)
        self.assertAlmostEqual(latest["groups"]["requests"]["reset_seconds"], 120.0)
        model = prov["models"][0]
        self.assertEqual(model["rate_limit"]["groups"]["tokens_minute"]["limit"], 6000)

        proc = self.env.run("limits")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("quota (/key)", proc.stdout)
        self.assertIn("context 131072", proc.stdout)

        rc, _, _, _ = self.env.run_json("limits", "--provider", "nope")
        self.assertEqual(rc, 2)

        rc, _, out, err = self.env.run_json(
            "instance", "create", "diag", "--dir", str(self.env.workspace), "--provider", "lim"
        )
        self.assertEqual(rc, 0, out + err)
        rc, run, out, err = self.env.run_json("run", "diag", "say hello")
        self.assertEqual(rc, 0, out + err)
        session_id, run_id = run["session_id"], run["run_id"]
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 0, wait_data)

        rc, diag, out, err = self.env.run_json("diagnostics", session_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(diag["type"], "session_diagnostics")
        self.assertEqual(diag["session_id"], session_id)
        self.assertEqual(len(diag["runs"]), 1)
        self.assertEqual(diag["runs"][0]["id"], run_id)
        self.assertEqual(diag["status"]["runs_by_status"], {"succeeded": 1})
        calls = diag["usage"]["summary"]["calls"]
        self.assertGreaterEqual(calls, 1)
        self.assertEqual(diag["usage"]["summary"]["failed_calls"], 0)
        self.assertEqual(diag["usage"]["summary"]["total_tokens"], 15 * calls)
        self.assertIn("lim", diag["usage"]["by_provider"])
        self.assertIn("lim/mock/model", diag["usage"]["by_model"])
        self.assertIn("main", diag["usage"]["by_scope"])
        self.assertIn("model_call", diag["events"]["by_type"])
        self.assertEqual(diag["issues"], [])
        self.assertTrue(diag["state"]["has_state"])
        self.assertGreater(diag["state"]["messages"], 0)
        self.assertEqual(diag["errors"], [])

        rc, diag_by_run, out, err = self.env.run_json("diagnostics", run_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(diag_by_run["session_id"], session_id)

        proc = self.env.run("diagnostics", session_id)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("Session:", proc.stdout)
        self.assertIn("Model calls:", proc.stdout)

        mock.mode = "unauthorized"
        rc, fail_run, out, err = self.env.run_json("send", session_id, "fail please")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(fail_run["session_id"], session_id)
        rc, wait_fail = self.wait_run(fail_run["run_id"])
        self.assertEqual(rc, 5, wait_fail)
        rc, diag2, out, err = self.env.run_json("diagnostics", session_id)
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(any(e["source"] in ("provider_error", "run", "model_call") for e in diag2["errors"]))
        self.assertTrue(any(i["code"] == "run_failed" for i in diag2["issues"]))
        self.assertIn("provider_cooldown", [i["code"] for i in diag2["issues"]])
        self.assertEqual(diag2["usage"]["summary"]["failed_calls"], 1)

        rc, _, _, _ = self.env.run_json("diagnostics", "ses_missing")
        self.assertEqual(rc, 4)

    def test_28_web_server_api_and_tui_control(self) -> None:
        self.make_instance("webrun")
        self.env.start()

        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        # Static dashboard and public health endpoint.
        with urllib.request.urlopen(base + "/", timeout=10) as response:
            html = response.read().decode("utf-8")
            self.assertEqual(response.status, 200)
        self.assertIn("FreeHive", html)
        self.assertIn("Freebuff TUI", html)
        self.assertIn("New run", html)
        self.assertIn("notif-panel", html)
        self.assertIn("requestBrowserNotificationPermission", html)
        self.assertIn("/api/notifications", html)
        self.assertNotIn(token, html)
        code, health = http_json("GET", base + "/api/health")
        self.assertEqual(code, 200, health)
        self.assertTrue(health["ok"])

        # Token protection: missing or wrong token is rejected.
        for path in ("/api/overview", "/api/tui", "/api/sessions", "/api/service", "/api/notifications"):
            code, data = http_json("GET", base + path)
            self.assertEqual(code, 401, (path, data))
            code, data = http_json("GET", base + path, token="wrong-token")
            self.assertEqual(code, 401, (path, data))
        code, data = http_json("POST", base + "/api/instances", body={"name": "x", "dir": str(self.env.workspace)})
        self.assertEqual(code, 401, data)

        # Query, header and Bearer token forms all work.
        code, overview = http_json("GET", base + "/api/overview?token=" + token)
        self.assertEqual(code, 200, overview)
        self.assertTrue(overview["service"]["running"])
        self.assertEqual([i["name"] for i in overview["instances"]], ["webrun"])
        for key in ("runs", "providers", "usage", "tui", "agents", "pending_approvals", "schedules"):
            self.assertIn(key, overview)
        code, overview2 = http_json("GET", base + "/api/overview", headers={"Authorization": f"Bearer {token}"})
        self.assertEqual(code, 200, overview2)
        code, svc = http_json("GET", base + "/api/service", token=token)
        self.assertEqual(code, 200, svc)
        self.assertTrue(svc["running"])
        self.assertEqual(svc["backend"], "fake")

        # Instances: create, duplicate, validation error.
        extra_dir = self.env.tmp / "web-extra"
        extra_dir.mkdir()
        code, created = http_json(
            "POST", base + "/api/instances", token=token, body={"name": "webinst", "dir": str(extra_dir)}
        )
        self.assertEqual(code, 200, created)
        self.assertEqual(created["name"], "webinst")
        code, dup = http_json(
            "POST", base + "/api/instances", token=token, body={"name": "webinst", "dir": str(extra_dir)}
        )
        self.assertEqual(code, 409, dup)
        code, invalid = http_json("POST", base + "/api/instances", token=token, body={"name": ""})
        self.assertEqual(code, 400, invalid)
        code, tui_inst = http_json(
            "POST",
            base + "/api/instances",
            token=token,
            body={"name": "webtui", "dir": str(extra_dir), "agent": "freebuff-tui"},
        )
        self.assertEqual(code, 200, tui_inst)
        self.assertEqual(tui_inst["agent"], "freebuff-tui")
        self.assertTrue(tui_inst["tui_available"])
        code, inst_list = http_json("GET", base + "/api/instances", token=token)
        self.assertEqual(code, 200, inst_list)
        self.assertEqual(sorted(i["name"] for i in inst_list["instances"]), ["webinst", "webrun", "webtui"])

        # Runs: create, poll, result, session detail, follow-up.
        code, queued = http_json(
            "POST", base + "/api/runs", token=token, body={"instance": "webinst", "prompt": "run from the web"}
        )
        self.assertEqual(code, 200, queued)
        run_id, session_id = queued["run_id"], queued["session_id"]
        view = poll(lambda: _run_finished(base, token, run_id), timeout=12.0)
        self.assertEqual(view["result"]["answer"], "Fake response #1: run from the web")
        self.assertTrue(any(ev["type"] == "run_finished" for ev in view["events"]))
        code, runs_res = http_json("GET", base + "/api/runs?limit=100", token=token)
        self.assertEqual(code, 200, runs_res)
        self.assertEqual(runs_res["runs"][0]["id"], run_id)

        code, sess = http_json("GET", base + f"/api/sessions/{session_id}", token=token)
        self.assertEqual(code, 200, sess)
        self.assertEqual(sess["status"]["type"], "session")
        self.assertEqual(sess["status"]["runs"][0]["id"], run_id)
        self.assertGreater(len(sess["events"]), 0)
        self.assertEqual(sess["diagnostics"]["type"], "session_diagnostics")
        self.assertIn("freehive", [a["id"] for a in http_json("GET", base + "/api/subagents", token=token)[1]["agents"]])
        code, sessions = http_json("GET", base + "/api/sessions", token=token)
        self.assertEqual(code, 200, sessions)
        self.assertEqual(sessions["sessions"][0]["id"], session_id)

        code, sent = http_json(
            "POST", base + f"/api/sessions/{session_id}/send", token=token, body={"prompt": "second from web"}
        )
        self.assertEqual(code, 200, sent)
        run_id2 = sent["run_id"]
        poll(lambda: _run_finished(base, token, run_id2), timeout=12.0)
        code, res2 = http_json("GET", base + f"/api/runs/{run_id2}?token={token}")
        self.assertEqual(code, 200, res2)
        self.assertEqual(res2["result"]["answer"], "Fake response #2: second from web")
        code, missing_run = http_json("GET", base + "/api/runs/run_missing", token=token)
        self.assertEqual(code, 404, missing_run)
        code, missing_sess = http_json("GET", base + "/api/sessions/ses_missing", token=token)
        self.assertEqual(code, 404, missing_sess)

        # Approvals: a SHELL run waits and is approved through the API.
        code, q2 = http_json(
            "POST", base + "/api/runs", token=token, body={"instance": "webinst", "prompt": "SHELL: echo web-approved"}
        )
        self.assertEqual(code, 200, q2)
        approval_run = q2["run_id"]
        waiting_view = poll(lambda: _run_waiting(base, token, approval_run), timeout=12.0)
        approval_id = waiting_view["run"]["pending_approvals"][0]["id"]
        code, approvals = http_json("GET", base + "/api/approvals", token=token)
        self.assertEqual(code, 200, approvals)
        self.assertIn(approval_id, [a["id"] for a in approvals["approvals"]])
        code, resolved = http_json(
            "POST", base + f"/api/approvals/{approval_id}/approve", token=token, body={}
        )
        self.assertEqual(code, 200, resolved)
        self.assertEqual(resolved["status"], "approved")
        done_view = poll(lambda: _run_finished(base, token, approval_run), timeout=12.0)
        self.assertTrue(done_view["result"]["answer"])
        code, again = http_json("POST", base + f"/api/approvals/{approval_id}/approve", token=token, body={})
        self.assertIn(code, (404, 409), again)

        # Notifications: finished runs and approvals create entries; read/read-all/clear work.
        code, notif_data = http_json("GET", base + "/api/notifications", token=token)
        self.assertEqual(code, 200, notif_data)
        kinds = {(n["kind"], n["ref"]) for n in notif_data["notifications"]}
        self.assertIn(("run_succeeded", run_id), kinds)
        self.assertIn(("run_succeeded", run_id2), kinds)
        self.assertIn(("approval_request", approval_id), kinds)
        self.assertGreaterEqual(notif_data["unread"], 3)
        self.assertIn("pending_approvals", notif_data)
        appr_notif = [n for n in notif_data["notifications"] if n["kind"] == "approval_request"][0]
        code, read_one = http_json(
            "POST", base + f"/api/notifications/{appr_notif['id']}/read", token=token, body={}
        )
        self.assertEqual(code, 200, read_one)
        self.assertTrue(read_one["notification"]["read"])
        self.assertEqual(read_one["unread"], notif_data["unread"] - 1)
        code, read_all = http_json("POST", base + "/api/notifications/read-all", token=token, body={})
        self.assertEqual(code, 200, read_all)
        self.assertEqual(read_all["unread"], 0)
        code, bad_notif = http_json(
            "POST", base + "/api/notifications/req_missing/read", token=token, body={}
        )
        self.assertEqual(code, 404, bad_notif)

        # Schedules: add, list, remove.
        code, sched = http_json(
            "POST",
            base + "/api/schedules",
            token=token,
            body={"instance": "webinst", "prompt": "later from web", "at": "+5m"},
        )
        self.assertEqual(code, 200, sched)
        sched_id = sched["id"]
        code, sl = http_json("GET", base + "/api/schedules", token=token)
        self.assertEqual([s["id"] for s in sl["schedules"]], [sched_id])
        code, removed = http_json("DELETE", base + f"/api/schedules/{sched_id}", token=token)
        self.assertEqual(code, 200, removed)
        code, sl2 = http_json("GET", base + "/api/schedules", token=token)
        self.assertEqual(sl2["schedules"], [])

        # Read-only endpoints.
        for path in ("/api/providers", "/api/usage", "/api/subagents", "/api/tui"):
            code, data = http_json("GET", base + path, token=token)
            self.assertEqual(code, 200, (path, data))
        code, sub = http_json("GET", base + "/api/subagents", token=token)
        tui_agent = [a for a in sub["agents"] if a["id"] == "freebuff-tui"][0]
        self.assertTrue(tui_agent["available"])
        code, usage = http_json("GET", base + "/api/usage", token=token)
        self.assertIn("tokens", usage)
        self.assertIn("agents", usage)
        code, prov = http_json("GET", base + "/api/providers", token=token)
        self.assertGreaterEqual(len(prov["providers"]), 1)
        code, models_data = http_json("GET", base + "/api/limits?provider=kilo", token=token, timeout=30.0)
        self.assertEqual(code, 200, models_data)
        self.assertEqual(models_data["providers"][0]["id"], "kilo")

        # Freebuff TUI through the API: start, view screen, type, key, resize, submit, chat, close.
        code, tui = http_json(
            "POST",
            base + "/api/tui",
            token=token,
            body={"cwd": str(self.env.workspace), "name": "Web TUI", "rows": 30, "cols": 100},
        )
        self.assertEqual(code, 200, tui)
        tui_id = tui["id"]
        self.assertTrue(tui["alive"])
        self.assertEqual(tui["origin"], "web")
        self.assertEqual(tui["name"], "Web TUI")
        self.assertEqual((tui["rows"], tui["cols"]), (30, 100))
        self.assertIn("Enter a coding task or / for commands", tui["screen"]["text"])
        self.assertIn("html", tui["screen"])
        poll(lambda: "Fake Freebuff TUI" in http_json("GET", base + f"/api/tui/{tui_id}", token=token)[1]["screen"]["text"], timeout=8.0)

        code, res = http_json(
            "POST", base + f"/api/tui/{tui_id}/input", token=token, body={"text": "hello from web", "enter": False}
        )
        self.assertEqual(code, 200, res)
        poll(lambda: "buffer: hello from web" in http_json("GET", base + f"/api/tui/{tui_id}", token=token)[1]["screen"]["text"], timeout=8.0)

        code, res = http_json("POST", base + f"/api/tui/{tui_id}/input", token=token, body={"keys": ["esc"]})
        self.assertEqual(code, 200, res)
        poll(lambda: "last key: esc" in http_json("GET", base + f"/api/tui/{tui_id}", token=token)[1]["screen"]["text"], timeout=8.0)

        code, res = http_json("POST", base + f"/api/tui/{tui_id}/resize", token=token, body={"rows": 42, "cols": 130})
        self.assertEqual(code, 200, res)
        snap = http_json("GET", base + f"/api/tui/{tui_id}", token=token)[1]
        self.assertEqual((snap["rows"], snap["cols"]), (42, 130))
        self.assertEqual((snap["screen"]["rows"], snap["screen"]["cols"]), (42, 130))

        code, res = http_json("POST", base + f"/api/tui/{tui_id}/input", token=token, body={"enter": True})
        self.assertEqual(code, 200, res)

        def tui_answered():
            code, snap = http_json("GET", base + f"/api/tui/{tui_id}", token=token)
            if code != 200:
                return None
            messages = (snap.get("chat") or {}).get("messages") or []
            if any(
                m.get("role") == "assistant" and "Freebuff TUI reply: hello from web" in (m.get("text") or "")
                for m in messages
            ):
                return snap
            return None

        snap = poll(tui_answered, timeout=10.0)
        self.assertEqual([m["role"] for m in snap["chat"]["messages"]], ["user", "assistant"])
        self.assertEqual(snap["chat"]["messages"][0]["text"], "hello from web")
        self.assertIn("Freebuff TUI reply: hello from web", snap["screen"]["text"])
        self.assertGreater(snap["revision"], 0)

        code, chat = http_json("GET", base + f"/api/tui/{tui_id}/chat", token=token)
        self.assertEqual(code, 200, chat)
        self.assertEqual(len(chat["messages"]), 2)
        code, tui_list = http_json("GET", base + "/api/tui", token=token)
        self.assertEqual(code, 200, tui_list)
        self.assertIn(tui_id, [s["id"] for s in tui_list["sessions"]])
        self.assertTrue(tui_list["sessions"][0]["alive"])

        code, closed = http_json("DELETE", base + f"/api/tui/{tui_id}", token=token)
        self.assertEqual(code, 200, closed)
        self.assertFalse(closed["session"]["alive"])
        code, snap2 = http_json("GET", base + f"/api/tui/{tui_id}", token=token)
        self.assertEqual(code, 200, snap2)
        self.assertFalse(snap2["alive"])
        self.assertEqual(snap2["state"], "exited")
        self.assertIn("Freebuff TUI reply: hello from web", snap2["screen"]["text"])
        code, missing_tui = http_json("GET", base + "/api/tui/tui_missing", token=token)
        self.assertEqual(code, 404, missing_tui)
        code, tui_bad = http_json("POST", base + "/api/tui", token=token, body={"cwd": str(self.env.tmp / "nope")})
        self.assertEqual(code, 400, tui_bad)
        code, key_bad = http_json("POST", base + f"/api/tui/{tui_id}/input", token=token, body={"keys": ["bogus-key"]})
        self.assertEqual(code, 400, key_bad)

        # An unexpected standalone TUI exit creates a notification; an explicit close does not.
        code, after_close = http_json("GET", base + "/api/notifications", token=token)
        self.assertFalse(
            any(n["kind"] == "tui_exited" and n["ref"] == tui_id for n in after_close["notifications"]),
            after_close,
        )
        code, tui2 = http_json(
            "POST",
            base + "/api/tui",
            token=token,
            body={"cwd": str(self.env.workspace), "name": "Exit TUI", "rows": 24, "cols": 90},
        )
        self.assertEqual(code, 200, tui2)
        tui2_id = tui2["id"]
        code, _ = http_json(
            "POST",
            base + f"/api/tui/{tui2_id}/input",
            token=token,
            body={"text": "/exit", "enter": True},
        )
        self.assertEqual(code, 200)
        poll(lambda: not http_json("GET", base + f"/api/tui/{tui2_id}", token=token)[1]["alive"], timeout=8.0)

        def tui_exit_notification():
            code, data = http_json("GET", base + "/api/notifications", token=token)
            if code != 200:
                return None
            for item in data.get("notifications") or []:
                if item["kind"] == "tui_exited" and item["ref"] == tui2_id:
                    return item
            return None

        exit_notif = poll(tui_exit_notification, timeout=8.0)
        self.assertEqual(exit_notif["level"], "info")
        self.assertIn("Exit TUI", exit_notif["title"])

        # Clear notification history.
        code, cleared_notifs = http_json("DELETE", base + "/api/notifications", token=token)
        self.assertEqual(code, 200, cleared_notifs)
        self.assertGreaterEqual(cleared_notifs["removed"], 3)
        code, notif_empty = http_json("GET", base + "/api/notifications", token=token)
        self.assertEqual(code, 200, notif_empty)
        self.assertEqual(notif_empty["notifications"], [])
        self.assertEqual(notif_empty["unread"], 0)
        self.assertEqual(notif_empty["total"], 0)

        # Unknown route, bad JSON, wrong method.
        code, nope = http_json("GET", base + "/api/nope", token=token)
        self.assertEqual(code, 404, nope)
        code, bad_json = http_json("POST", base + "/api/runs", token=token, body="{not json")
        self.assertEqual(code, 400, bad_json)
        code, wrong_method = http_json("PUT", base + "/api/runs", token=token, body={})
        self.assertEqual(code, 405, wrong_method)

        # The web dashboard stays healthy after the requests.
        code, health2 = http_json("GET", base + "/api/health")
        self.assertEqual(code, 200)

    def test_33_projects_plan_delegate_and_terminal(self) -> None:
        def orch_reply(body: dict) -> str:
            messages = body.get("messages") or []
            user = ""
            for message in reversed(messages):
                if message.get("role") == "user":
                    user = str(message.get("content") or "")
                    break
            if "TASK_TWO" in user:
                return "TASK_TWO finished"
            if "TUI_TASK" in user:
                return "TUI_TASK finished"
            return json.dumps(
                {
                    "summary": "Fake plan: build a small greeting app.",
                    "tasks": [
                        {"title": "Write greeting", "prompt": "TASK_ONE: write a greeting.", "role": "coder"},
                        {"title": "Review greeting", "prompt": "TASK_TWO: review the greeting.", "role": "reviewer"},
                    ],
                    "echo": user[:40],
                }
            )

        orch = MockProvider(
            "freebuff-mock",
            models=["freebuff/terra", "freebuff/mini"],
            responder=orch_reply,
        )
        worker = MockProvider("worker", models=["worker/model"])
        self.addCleanup(orch.close)
        self.addCleanup(worker.close)
        freebuff_def = provider_def(
            orch,
            models=("freebuff/terra", "freebuff/mini"),
            default="freebuff/mini",
        )
        freebuff_def["enabled"] = True
        freebuff_def["flavor"] = "openai"
        freebuff_def["rates"] = {"freebuff/terra": "40x", "freebuff/mini": "2x"}
        cfg = mock_config(
            {"freebuff": freebuff_def, "worker": provider_def(worker, models=("worker/model",))},
            order=["freebuff", "worker"],
        )
        self.use_mock_env(cfg)
        self.env.start()
        docs_path = self.env.home / "Documents"
        existing_dir = docs_path / "existing-docs"
        (existing_dir / "nested").mkdir(parents=True, exist_ok=True)

        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        with urllib.request.urlopen(base + "/", timeout=10) as response:
            html = response.read().decode("utf-8")
        self.assertIn('data-tab="projects"', html)
        self.assertIn('data-tab="settings"', html)
        self.assertIn("renderProjectDetail", html)
        self.assertIn("renderSettings", html)
        self.assertIn("/api/projects", html)
        self.assertIn("/api/settings", html)
        self.assertIn("notif-panel", html)
        self.assertIn("requestBrowserNotificationPermission", html)
        self.assertIn("/api/notifications", html)

        # Project list shows the default orchestrator, projects root and folders.
        docs_dir = os.path.realpath(str(self.env.home / "Documents"))
        code, listed = http_json("GET", base + "/api/projects", token=token)
        self.assertEqual(code, 200, listed)
        self.assertEqual(listed["projects"], [])
        self.assertEqual(listed["default_orchestrator"], "freebuff")
        self.assertEqual(listed["documents_dir"], docs_dir)
        self.assertEqual(listed["projects_root"], docs_dir)
        listed_folders = {f["relative_path"]: f for f in listed["folders"]}
        self.assertIn("existing-docs", listed_folders)
        self.assertIn("existing-docs/nested", listed_folders)
        self.assertEqual(listed_folders["existing-docs"]["name"], "existing-docs")
        code, folder_list = http_json("GET", base + "/api/projects/folders", token=token)
        self.assertEqual(code, 200, folder_list)
        self.assertEqual([f["name"] for f in folder_list["folders"]], ["existing-docs"])
        code, folder_tree = http_json(
            "GET", base + "/api/projects/folders?path=existing-docs", token=token
        )
        self.assertEqual(code, 200, folder_tree)
        self.assertEqual([f["relative_path"] for f in folder_tree["folders"]], ["existing-docs/nested"])
        self.assertEqual(folder_tree["parent"], "")
        code, outside_folders = http_json(
            "GET", base + "/api/projects/folders?path=..", token=token
        )
        self.assertEqual(code, 400, outside_folders)
        options = {o["id"]: o for o in listed["orchestrators"]}
        self.assertIn("freebuff", options)
        self.assertTrue(options["freebuff"]["available"])
        self.assertEqual(options["freebuff"]["kind"], "default")
        self.assertIn("worker", options)

        # Create project: makes a new directory under ~/Documents.
        code, created = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "plan-demo", "description": "Greeting app"},
        )
        self.assertEqual(code, 200, created)
        self.assertEqual(created["name"], "plan-demo")
        self.assertEqual(created["orchestrator"], "freebuff")
        self.assertEqual(created["description"], "Greeting app")
        project_dir = Path(docs_dir) / "plan-demo"
        self.assertEqual(created["directory"], str(project_dir))
        self.assertTrue(project_dir.is_dir())
        self.assertEqual(created["agents"], [])
        self.assertIsNone(created["plan"])
        code, dup = http_json(
            "POST", base + "/api/projects", token=token, body={"name": "plan-demo"}
        )
        self.assertEqual(code, 409, dup)
        code, bad = http_json(
            "POST", base + "/api/projects", token=token, body={"name": "bad name!"}
        )
        self.assertEqual(code, 400, bad)
        code, bad_orch = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "other", "orchestrator": "nope"},
        )
        self.assertEqual(code, 400, bad_orch)
        self.assertFalse((Path(docs_dir) / "other").exists())

        # Create a project from an existing folder inside Documents.
        code, existing = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "existing-demo", "directory": str(existing_dir)},
        )
        self.assertEqual(code, 200, existing)
        self.assertEqual(existing["directory"], os.path.realpath(str(existing_dir)))
        self.assertTrue(existing["exists"])
        self.assertEqual(
            sorted(p.name for p in docs_path.iterdir()), ["existing-docs", "plan-demo"]
        )
        code, outside = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "outside", "directory": str(self.env.workspace)},
        )
        self.assertEqual(code, 400, outside)
        code, missing = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "missing", "directory": "does-not-exist"},
        )
        self.assertEqual(code, 400, missing)
        code, removed_existing = http_json(
            "DELETE", base + "/api/projects/existing-demo", token=token
        )
        self.assertEqual(code, 200, removed_existing)
        self.assertTrue(existing_dir.is_dir())

        # Manage agents by project.
        code, added = http_json(
            "POST",
            base + "/api/projects/plan-demo/agents",
            token=token,
            body={"name": "worker-1", "agent": "freehive", "role": "coder", "provider": "worker"},
        )
        self.assertEqual(code, 200, added)
        self.assertEqual(added["agent"]["name"], "worker-1")
        self.assertEqual(added["agent"]["provider"], "worker")
        code, dup_agent = http_json(
            "POST",
            base + "/api/projects/plan-demo/agents",
            token=token,
            body={"name": "worker-1", "provider": "worker"},
        )
        self.assertEqual(code, 409, dup_agent)
        code, bad_role = http_json(
            "POST",
            base + "/api/projects/plan-demo/agents",
            token=token,
            body={"name": "worker-2", "role": "bogus"},
        )
        self.assertEqual(code, 400, bad_role)
        code, got = http_json("GET", base + "/api/projects/plan-demo", token=token)
        self.assertEqual(code, 200, got)
        self.assertEqual([a["name"] for a in got["project"]["agents"]], ["worker-1"])

        # Plan: default FreeBuff orchestrator (strongest FreeBuff model) plans,
        # then the project worker agent runs each delegated task.
        code, started = http_json(
            "POST",
            base + "/api/projects/plan-demo/plan",
            token=token,
            body={"goal": "Build a small greeting app."},
        )
        self.assertEqual(code, 200, started)
        self.assertTrue(started["started"])
        self.approve_plan_when_ready(base, token, "plan-demo")

        def plan_done():
            code, data = http_json("GET", base + "/api/projects/plan-demo", token=token)
            if code != 200:
                return None
            plan = data["project"]["plan"]
            if plan and plan.get("status") in ("succeeded", "failed"):
                return data["project"]
            return None

        project = poll(plan_done, timeout=20.0)
        plan = project["plan"]
        self.assertEqual(plan["status"], "succeeded", plan)
        self.assertIn("Fake plan", plan["summary"])
        self.assertEqual(plan["orchestrator"]["id"], "freebuff")
        self.assertEqual(plan["orchestrator"]["provider"], "freebuff")
        self.assertEqual(plan["orchestrator"]["model"], "freebuff/terra")
        self.assertEqual(len(orch.chat_requests), 2)
        self.assertEqual(orch.chat_requests[0]["body"]["model"], "freebuff/terra")
        self.assertIn("Build a small greeting app.", json.dumps(orch.chat_requests[0]["body"]))
        self.assertEqual(
            sorted(a["name"] for a in project["agents"]), ["reviewer", "worker-1"]
        )
        reviewer = next(a for a in project["agents"] if a["name"] == "reviewer")
        self.assertEqual(reviewer["role"], "reviewer")
        tasks = plan["tasks"]
        self.assertEqual(len(tasks), 2)
        self.assertEqual([t["status"] for t in tasks], ["succeeded", "succeeded"])
        self.assertEqual([t["agent"] for t in tasks], ["worker-1", "reviewer"])
        self.assertEqual(tasks[0]["provider"], "worker")
        self.assertIn("TASK_ONE", tasks[0]["answer"])
        self.assertIn("TASK_TWO", tasks[1]["answer"])
        self.assertEqual(len(worker.chat_requests), 1)
        code, plan_notifs = http_json("GET", base + "/api/notifications", token=token)
        self.assertEqual(code, 200, plan_notifs)
        self.assertTrue(
            any(
                n["kind"] == "project_plan_finished" and n["ref"] == "plan-demo"
                for n in plan_notifs["notifications"]
            ),
            plan_notifs,
        )
        self.assertIn("TASK_ONE", json.dumps(worker.chat_requests[0]["body"]))
        self.assertIn("TASK_TWO", json.dumps(orch.chat_requests[1]["body"]))

        # FreeBuff TUI as an explicit orchestrator also plans and delegates.
        code, tui_project = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "tui-plan", "orchestrator": "freebuff-tui"},
        )
        self.assertEqual(code, 200, tui_project)
        self.assertEqual(tui_project["orchestrator"], "freebuff-tui")
        code, _ = http_json(
            "POST",
            base + "/api/projects/tui-plan/agents",
            token=token,
            body={"name": "worker-1", "provider": "worker"},
        )
        self.assertEqual(code, 200)
        code, started2 = http_json(
            "POST",
            base + "/api/projects/tui-plan/plan",
            token=token,
            body={"goal": "FAKE_PLAN: build a TUI planned app."},
        )
        self.assertEqual(code, 200, started2)
        self.approve_plan_when_ready(base, token, "tui-plan")

        def tui_plan_done():
            code, data = http_json("GET", base + "/api/projects/tui-plan", token=token)
            if code != 200:
                return None
            plan2 = data["project"]["plan"]
            if plan2 and plan2.get("status") in ("succeeded", "failed"):
                return data["project"]
            return None

        tui_done = poll(tui_plan_done, timeout=20.0)
        plan2 = tui_done["plan"]
        self.assertEqual(plan2["status"], "succeeded", plan2)
        self.assertEqual(plan2["orchestrator"]["provider"], "freebuff-tui")
        self.assertEqual(len(plan2["tasks"]), 1)
        self.assertEqual(plan2["tasks"][0]["status"], "succeeded")
        self.assertEqual(plan2["tasks"][0]["agent"], "coder")
        self.assertIn("coder", [a["name"] for a in tui_done["agents"]])
        self.assertIn("TUI_TASK", plan2["tasks"][0]["answer"])
        self.assertEqual(len(worker.chat_requests), 1)

        # Update orchestrator settings.
        code, updated = http_json(
            "POST",
            base + "/api/projects/plan-demo/update",
            token=token,
            body={"orchestrator": "worker", "model": "worker/model", "description": "Updated"},
        )
        self.assertEqual(code, 200, updated)
        self.assertEqual(updated["orchestrator"], "worker")
        self.assertEqual(updated["model"], "worker/model")
        self.assertEqual(updated["description"], "Updated")

        # Project terminal: shell runs in the project folder.
        code, term = http_json(
            "POST",
            base + "/api/projects/plan-demo/terminal",
            token=token,
            body={"rows": 24, "cols": 90},
        )
        self.assertEqual(code, 200, term)
        self.assertEqual(term["origin"], "project")
        self.assertEqual(term["cwd"], str(project_dir))
        self.assertEqual(term["meta"]["project"], "plan-demo")
        self.assertTrue(term["alive"])
        term_id = term["id"]
        code, _ = http_json(
            "POST",
            base + f"/api/tui/{term_id}/input",
            token=token,
            body={"text": "echo PROJECT_TERM_OK", "enter": True},
        )
        self.assertEqual(code, 200)
        poll(
            lambda: "PROJECT_TERM_OK"
            in http_json("GET", base + f"/api/tui/{term_id}", token=token)[1]["screen"]["text"],
            timeout=10.0,
        )
        code, tui_list = http_json("GET", base + "/api/tui", token=token)
        self.assertIn(term_id, [s["id"] for s in tui_list["sessions"]])
        code, closed = http_json("DELETE", base + f"/api/tui/{term_id}", token=token)
        self.assertEqual(code, 200, closed)
        self.assertFalse(closed["session"]["alive"])

        # Remove agent and project record; the project folder stays.
        code, removed_agent = http_json(
            "DELETE", base + "/api/projects/plan-demo/agents/worker-1", token=token
        )
        self.assertEqual(code, 200, removed_agent)
        self.assertEqual([a["name"] for a in removed_agent["agents"]], ["reviewer"])
        code, removed = http_json("DELETE", base + "/api/projects/plan-demo", token=token)
        self.assertEqual(code, 200, removed)
        self.assertEqual(removed["removed"], "plan-demo")
        self.assertTrue(project_dir.is_dir())
        code, missing = http_json("GET", base + "/api/projects/plan-demo", token=token)
        self.assertEqual(code, 404, missing)
        code, projects_after = http_json("GET", base + "/api/projects", token=token)
        self.assertEqual([p["name"] for p in projects_after["projects"]], ["tui-plan"])

        # Settings: default projects root and global settings.
        code, settings_data = http_json("GET", base + "/api/settings", token=token)
        self.assertEqual(code, 200, settings_data)
        self.assertEqual(settings_data["settings"]["projects_root"], docs_dir)
        self.assertEqual(settings_data["settings"]["default_provider"], "auto")
        self.assertEqual(settings_data["config_file"], str(self.env.config_file))
        self.assertEqual(settings_data["documents_dir"], docs_dir)
        self.assertIn("FH_MAX_CONCURRENT", settings_data["env_overrides"].values())
        custom_root = self.env.home / "Projects root"
        reuse_dir = custom_root / "reuse"
        reuse_dir.mkdir(parents=True)
        code, saved = http_json(
            "POST",
            base + "/api/settings",
            token=token,
            body={
                "projects_root": str(custom_root),
                "max_concurrent": 2,
                "run_timeout": 33.0,
                "approval_timeout": 99.0,
                "default_provider": "worker",
                "provider_order": ["worker", "freebuff"],
                "delegate_timeout": 11.0,
                "delegate_concurrency": 4,
                "provider_timeout": 7.0,
            },
        )
        self.assertEqual(code, 200, saved)
        self.assertTrue(saved["saved"])
        self.assertFalse(saved["needs_restart"])
        settings = saved["settings"]
        self.assertEqual(settings["projects_root"], os.path.realpath(str(custom_root)))
        self.assertEqual(settings["max_concurrent"], 2)
        self.assertEqual(settings["run_timeout"], 33.0)
        self.assertEqual(settings["approval_timeout"], 99.0)
        self.assertEqual(settings["default_provider"], "worker")
        self.assertEqual(settings["provider_order"], ["worker", "freebuff"])
        self.assertEqual(settings["delegate_timeout"], 11.0)
        self.assertEqual(settings["delegate_concurrency"], 4)
        self.assertEqual(settings["provider_timeout"], 7.0)
        cfg_on_disk = json.loads(self.env.config_file.read_text(encoding="utf-8"))
        self.assertEqual(cfg_on_disk["projects_root"], os.path.realpath(str(custom_root)))
        self.assertEqual(cfg_on_disk["max_concurrent"], 2)
        self.assertIn("freebuff", cfg_on_disk["providers"])
        code, service_info = http_json("GET", base + "/api/service", token=token)
        self.assertEqual(service_info["config"]["max_concurrent"], 2)
        self.assertEqual(service_info["config"]["projects_root"], os.path.realpath(str(custom_root)))

        # Invalid settings are rejected without changing the live config.
        bad_file = self.env.home / "not-a-folder.txt"
        bad_file.write_text("x", encoding="utf-8")
        for bad_body in (
            {"projects_root": str(bad_file)},
            {"max_concurrent": 0},
            {"run_timeout": -1},
            {"default_provider": "nope"},
            {"provider_order": ["nope"]},
            {"unknown_setting": 1},
        ):
            code, bad = http_json("POST", base + "/api/settings", token=token, body=bad_body)
            self.assertEqual(code, 400, (bad_body, bad))
        code, after_bad = http_json("GET", base + "/api/settings", token=token)
        self.assertEqual(after_bad["settings"]["max_concurrent"], 2)

        # Projects now use the configured root; existing folders are selectable.
        code, listed_new = http_json("GET", base + "/api/projects", token=token)
        self.assertEqual(code, 200, listed_new)
        self.assertEqual(listed_new["projects_root"], os.path.realpath(str(custom_root)))
        self.assertEqual([f["relative_path"] for f in listed_new["folders"]], ["reuse"])
        code, reused = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "reuse-demo", "directory": "reuse"},
        )
        self.assertEqual(code, 200, reused)
        self.assertEqual(reused["directory"], os.path.realpath(str(reuse_dir)))
        self.assertEqual([p.name for p in reuse_dir.iterdir()], [])
        code, new_root_project = http_json(
            "POST", base + "/api/projects", token=token, body={"name": "new-root-demo"}
        )
        self.assertEqual(code, 200, new_root_project)
        self.assertTrue((custom_root / "new-root-demo").is_dir())
        code, outside_root = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "outside-again", "directory": docs_dir},
        )
        self.assertEqual(code, 400, outside_root)
        code, folders_new = http_json(
            "GET", base + "/api/projects/folders?path=reuse", token=token
        )
        self.assertEqual(code, 200, folders_new)
        self.assertEqual(folders_new["root"], os.path.realpath(str(custom_root)))
        self.assertEqual(folders_new["relative_path"], "reuse")
        self.assertEqual(folders_new["parent"], "")
        code, _ = http_json("DELETE", base + "/api/projects/reuse-demo", token=token)
        self.assertEqual(code, 200)
        code, _ = http_json("DELETE", base + "/api/projects/new-root-demo", token=token)
        self.assertEqual(code, 200)
        code, health = http_json("GET", base + "/api/health")
        self.assertEqual(code, 200)

    def test_29_freebuff_tui_agent_runs_and_delegate(self) -> None:
        self.env.start()
        workspace = self.env.workspace
        rc, inst, out, err = self.env.run_json(
            "instance", "create", "tui-agent", "--dir", str(workspace), "--agent", "freebuff-tui"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(inst["agent"], "freebuff-tui")
        self.assertEqual(inst["provider"], "freebuff-tui")
        self.assertTrue(inst["tui_available"])

        rc, listed, out, err = self.env.run_json("instance", "list")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(listed["instances"][0]["agent"], "freebuff-tui")
        proc = self.env.run("instance", "list")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("freebuff-tui", proc.stdout)

        rc, agents, out, err = self.env.run_json("subagents")
        self.assertEqual(rc, 0, out + err)
        tui_agent = [a for a in agents["agents"] if a["id"] == "freebuff-tui"][0]
        self.assertTrue(tui_agent["available"])
        self.assertIn("freehive", [a["id"] for a in agents["agents"]])
        proc = self.env.run("subagents")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("freebuff-tui", proc.stdout)

        # Provider/model overrides are rejected for TUI instances.
        rc, bad, out, err = self.env.run_json("run", "tui-agent", "hello", "--provider", "kilo")
        self.assertEqual(rc, 2, out + err)
        rc, bad, out, err = self.env.run_json("run", "tui-agent", "hello", "--model", "some-model")
        self.assertEqual(rc, 2, out + err)

        # Freebuff TUI is exposed as a keyless agentic provider.
        rc, plist, out, err = self.env.run_json("providers", "list")
        self.assertEqual(rc, 0, out + err)
        tui_provider = [p for p in plist["providers"] if p["id"] == "freebuff-tui"][0]
        self.assertEqual(tui_provider["kind"], "agentic")
        self.assertTrue(tui_provider["keyless"])
        self.assertTrue(tui_provider["ready"])
        self.assertEqual(tui_provider["status"], "ready")
        self.assertEqual(tui_provider["default_model"], "freebuff-tui")
        self.assertIn("freebuff-tui", plist["order"])
        rc, auth_tui, out, err = self.env.run_json("auth", "status", "--provider", "freebuff-tui")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(auth_tui["providers"][0]["kind"], "agentic")
        self.assertTrue(auth_tui["providers"][0]["keyless"])
        self.assertTrue(auth_tui["providers"][0]["configured"])
        rc, bad_set, out, err = self.env.run_json("auth", "set", "--provider", "freebuff-tui", input="x\n")
        self.assertEqual(rc, 2, out + err)
        rc, test_tui, out, err = self.env.run_json("providers", "test", "freebuff-tui")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(test_tui["ok"])
        rc, tui_models, out, err = self.env.run_json("models", "--provider", "freebuff-tui")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual([m["id"] for m in tui_models["models"]], ["freebuff-tui"])

        # The agentic provider works on a normal freehive instance via --provider.
        rc, base_inst, out, err = self.env.run_json(
            "instance", "create", "provider-tui", "--dir", str(workspace)
        )
        self.assertEqual(rc, 0, out + err)
        rc, via_provider, out, err = self.env.run_json(
            "run", "provider-tui", "hello via agentic provider", "--provider", "freebuff-tui"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(via_provider["provider"], "freebuff-tui")
        self.assertEqual(via_provider["model"], "freebuff-tui")
        rc, via_wait = self.wait_run(via_provider["run_id"], timeout=25.0)
        self.assertEqual(rc, 0, via_wait)
        rc, via_res, out, err = self.env.run_json("result", via_provider["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Freebuff TUI reply: hello via agentic provider", via_res["answer"])
        rc, via_sent, out, err = self.env.run_json(
            "send", via_provider["session_id"], "second via agentic provider"
        )
        self.assertEqual(rc, 0, out + err)
        rc, via_wait2 = self.wait_run(via_sent["run_id"], timeout=25.0)
        self.assertEqual(rc, 0, via_wait2)
        rc, via_res2, out, err = self.env.run_json("result", via_sent["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Freebuff TUI reply: second via agentic provider", via_res2["answer"])

        # Coding run: the fake TUI writes a file through a tool block.
        rc, data, out, err = self.env.run_json("run", "tui-agent", "WRITE_FILE please create the file")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(data["provider"], "freebuff-tui")
        self.assertEqual(data["model"], "freebuff-tui")
        run_id, session_id = data["run_id"], data["session_id"]
        rc, wait_data = self.wait_run(run_id, timeout=25.0)
        self.assertEqual(rc, 0, wait_data)
        self.assertEqual(wait_data["status"], "succeeded")
        self.assertEqual(wait_data["provider"], "freebuff-tui")
        rc, res, out, err = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Created tui-created.txt", res["answer"])
        self.assertEqual(res["changed_files"], ["tui-created.txt"])
        created = workspace / "tui-created.txt"
        self.assertTrue(created.is_file())
        self.assertTrue(created.read_text(encoding="utf-8").startswith("hello from freebuff tui for WRITE_FILE"))
        proc = self.env.run("result", run_id)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("tui-created.txt", proc.stdout)

        events = self.events(session_id)
        types = [ev["type"] for ev in events]
        for expected in ("run_queued", "tui_session", "tool_call", "tool_result", "model_call", "text", "run_finished"):
            self.assertIn(expected, types)
        tui_event = [ev for ev in events if ev["type"] == "tui_session"][0]
        tui_id = tui_event["data"]["tui_id"]
        self.assertTrue(tui_id.startswith("tui_"))
        tool_call = [ev for ev in events if ev["type"] == "tool_call"][0]
        self.assertEqual(tool_call["data"]["toolName"], "write_file")
        self.assertEqual(tool_call["data"]["input"]["path"], "tui-created.txt")
        model_call = [ev for ev in events if ev["type"] == "model_call"][0]
        self.assertEqual(model_call["data"]["provider"], "freebuff-tui")

        rc, diag, out, err = self.env.run_json("diagnostics", session_id)
        self.assertEqual(rc, 0, out + err)
        self.assertIn("freebuff-tui", diag["usage"]["by_provider"])
        self.assertEqual(diag["tools"]["by_name"]["write_file"]["calls"], 1)
        self.assertTrue(diag["state"]["has_state"])
        self.assertGreater(diag["state"]["messages"], 0)

        rc, tui_list, out, err = self.env.run_json("tui", "list")
        self.assertEqual(rc, 0, out + err)
        sess_view = [s for s in tui_list["sessions"] if s["id"] == tui_id][0]
        self.assertEqual(sess_view["run_id"], run_id)
        self.assertEqual(sess_view["session_id"], session_id)
        self.assertEqual(sess_view["instance"], "tui-agent")
        self.assertEqual(sess_view["origin"], "run")
        self.assertEqual(sess_view["state"], "exited")
        rc, viewed, out, err = self.env.run_json("tui", "view", tui_id)
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Created tui-created.txt", viewed["screen"]["text"])
        proc = self.env.run("tui", "view", tui_id)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("TUI session:", proc.stdout)
        self.assertIn("Created tui-created.txt", proc.stdout)
        rc, chat, out, err = self.env.run_json("tui", "chat", tui_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual([m["role"] for m in chat["messages"]], ["user", "assistant"])
        self.assertEqual(chat["messages"][1]["tools"][0]["name"], "write_file")

        # Follow-up turn in the same FreeHive session carries earlier context.
        rc, sent, out, err = self.env.run_json("send", session_id, "second turn no tool")
        self.assertEqual(rc, 0, out + err)
        rc, wait2 = self.wait_run(sent["run_id"], timeout=25.0)
        self.assertEqual(rc, 0, wait2)
        rc, res2, out, err = self.env.run_json("result", sent["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Freebuff TUI reply: second turn no tool", res2["answer"])
        events2 = self.events(session_id)
        tui_id2 = [
            ev for ev in events2 if ev["type"] == "tui_session" and ev.get("run_id") == sent["run_id"]
        ][0]["data"]["tui_id"]
        rc, chat2, out, err = self.env.run_json("tui", "chat", tui_id2)
        self.assertEqual(rc, 0, out + err)
        user_msgs = [m for m in chat2["messages"] if m["role"] == "user"]
        self.assertIn("Context from earlier turns", user_msgs[0]["text"])
        self.assertIn("Created tui-created.txt", user_msgs[0]["text"])
        self.assertIn("second turn no tool", user_msgs[0]["text"])

        # Delegation with the TUI as a one-shot subagent.
        rc, deleg, out, err = self.env.run_json("delegate", "--agent", "freebuff-tui", "say hello from delegate")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(deleg["provider"], "freebuff-tui")
        self.assertEqual(deleg["model"], "freebuff-tui")
        self.assertEqual(deleg["role"], "general")
        self.assertIn("Freebuff TUI reply: say hello from delegate", deleg["answer"])
        self.assertTrue(deleg["tui_session_id"])
        self.assertEqual(deleg["attempts"][0]["provider"], "freebuff-tui")

        delegate_dir = self.env.tmp / "delegate-work"
        delegate_dir.mkdir()
        rc, deleg2, out, err = self.env.run_json(
            "delegate",
            "--agent",
            "freebuff-tui",
            "--cwd",
            str(delegate_dir),
            "--role",
            "reviewer",
            "WRITE_FILE delegate file",
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(deleg2["role"], "reviewer")
        self.assertIn("Created tui-created.txt", deleg2["answer"])
        self.assertEqual(deleg2["changed_files"], ["tui-created.txt"])
        self.assertTrue((delegate_dir / "tui-created.txt").is_file())
        rc, deleg3, out, err = self.env.run_json("delegate", "--provider", "freebuff-tui", "alias provider path")
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Freebuff TUI reply: alias provider path", deleg3["answer"])

        rc, bad, out, err = self.env.run_json("delegate", "--agent", "freebuff-tui", "--model", "x", "nope")
        self.assertEqual(rc, 2, out + err)
        rc, bad, out, err = self.env.run_json("delegate", "--agent", "freebuff-tui", "--cwd", str(self.env.tmp / "nope"), "x")
        self.assertEqual(rc, 2, out + err)
        rc, bad, out, err = self.env.run_json("delegate", "--agent", "nonsense", "x")
        self.assertEqual(rc, 2, out + err)
        proc = self.env.run("tui", "list")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        rc, usage, out, err = self.env.run_json("usage")
        self.assertEqual(rc, 0, out + err)
        self.assertGreaterEqual(usage["delegations"]["by_provider"]["freebuff-tui"]["successes"], 3)
        self.assertGreaterEqual(usage["agents"]["tui_sessions"], 4)
        proc = self.env.run("usage")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("freebuff-tui", proc.stdout)

        # A run on a TUI instance can be cancelled (closes the TUI process).
        rc, data, out, err = self.env.run_json("run", "tui-agent", "EXIT_TUI please crash")
        self.assertEqual(rc, 0, out + err)
        rc, wait_crash = self.wait_run(data["run_id"], timeout=25.0)
        self.assertEqual(rc, 5, wait_crash)
        self.assertEqual(wait_crash["status"], "failed")

    def test_31_agent_cli_integrations_and_web_key_management(self) -> None:
        ks_dir = Path(tempfile.mkdtemp(prefix="fh-ks-"))
        self.addCleanup(lambda: shutil.rmtree(ks_dir, ignore_errors=True))
        keystore = ks_dir / "keys.json"
        cfg = fake_config()
        cfg["providers"]["stencil"] = {"enabled": True}
        self.env.close()
        self.env = Env(
            config=cfg,
            FH_OMP_BIN=FAKE_OMP,
            FH_AMP_BIN=FAKE_CLI,
            FH_INTERPRETER_BIN=FAKE_CLI,
            FH_KEYSTORE_FILE=str(keystore),
        )
        self.make_instance("base")
        self.env.start()

        # Agent discovery lists the adapter, TUI and CLI agents.
        rc, sub, out, err = self.env.run_json("subagents")
        self.assertEqual(rc, 0, out + err)
        agents = {a["id"]: a for a in sub["agents"]}
        for aid in ("freehive", "freebuff-tui", "omp", "amp", "interpreter"):
            self.assertIn(aid, agents)
        self.assertTrue(agents["omp"]["available"])
        self.assertEqual(agents["omp"]["binary"], FAKE_OMP)
        self.assertTrue(agents["amp"]["available"])
        self.assertEqual(agents["amp"]["credential_env_vars"], ["AMP_API_KEY"])
        self.assertTrue(agents["interpreter"]["available"])
        proc = self.env.run("subagents")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("omp", proc.stdout)

        # Built-in provider definitions for the new free tiers.
        rc, plist, out, err = self.env.run_json("providers", "list")
        self.assertEqual(rc, 0, out + err)
        by_id = {p["id"]: p for p in plist["providers"]}
        for pid in BUILTIN_IDS:
            self.assertIn(pid, by_id)
        self.assertEqual(by_id["zai"]["base_url"], "https://api.z.ai/api/paas/v4")
        self.assertEqual(by_id["zai"]["key_url"], "https://z.ai/manage-apikey/apikey-list")
        self.assertNotIn("commandcode", by_id)
        self.assertNotIn("venice", by_id)
        self.assertEqual(by_id["qwen-portal"]["base_url"], "https://portal.qwen.ai/v1")
        self.assertNotIn("cerebras", by_id)
        self.assertNotIn("qwencloud", by_id)
        self.assertEqual(by_id["stencil"]["base_url"], "https://cloud.stencil.so/v1")
        self.assertEqual(by_id["gemini"]["base_url"], "https://generativelanguage.googleapis.com/v1beta/openai")
        self.assertEqual(by_id["cohere"]["base_url"], "https://api.cohere.ai/compatibility/v1")
        self.assertEqual(by_id["nvidia"]["base_url"], "https://integrate.api.nvidia.com/v1")
        self.assertEqual(by_id["ovhcloud"]["base_url"], "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1")
        self.assertEqual(by_id["pollinations"]["base_url"], "https://text.pollinations.ai")
        self.assertEqual(by_id["ai-horde"]["base_url"], "https://oai.aihorde.net/v1")

        # omp headless delegation, model selection, tool events and usage.
        rc, deleg, out, err = self.env.run_json(
            "delegate",
            "--agent",
            "omp",
            "--model",
            "stencil/meta/muse-glimmer-1.5",
            "first omp delegate",
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(deleg["provider"], "omp")
        self.assertEqual(deleg["model"], "stencil/meta/muse-glimmer-1.5")
        self.assertIn("OMP reply", deleg["answer"])
        self.assertIn("model=stencil/meta/muse-glimmer-1.5", deleg["answer"])
        self.assertIn("key_present=no", deleg["answer"])
        self.assertEqual(deleg["usage"], {"prompt_tokens": 14, "completion_tokens": 5, "total_tokens": 19})
        self.assertIn("fake_omp_note.txt", deleg["changed_files"])
        self.assertEqual(deleg["attempts"][0]["provider"], "omp")
        self.assertEqual(deleg["attempts"][0]["status"], "succeeded")

        rc, alias, out, err = self.env.run_json("delegate", "--provider", "omp", "alias omp path")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(alias["provider"], "omp")
        rc, bad, out, err = self.env.run_json("delegate", "--agent", "amp", "--model", "x", "nope")
        self.assertEqual(rc, 2, out + err)
        rc, bad, out, err = self.env.run_json("delegate", "--agent", "amp", "--provider", "groq", "nope")
        self.assertEqual(rc, 2, out + err)

        # Amp and Open Interpreter delegates via fake CLI binaries.
        rc, delega, out, err = self.env.run_json("delegate", "--agent", "amp", "amp delegate")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(delega["provider"], "amp")
        self.assertIn("AMP reply", delega["answer"])
        self.assertIn("key_present=no", delega["answer"])
        rc, delegi, out, err = self.env.run_json("delegate", "--agent", "interpreter", "run python")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(delegi["provider"], "interpreter")
        self.assertIn("Interpreter reply", delegi["answer"])

        # omp workspace instance: create, run, follow-up history, result, schedule.
        rc, omp_inst, out, err = self.env.run_json(
            "instance",
            "create",
            "ompproj",
            "--dir",
            str(self.env.workspace),
            "--agent",
            "omp",
            "--model",
            "stencil/meta/muse-glimmer-1.5",
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(omp_inst["agent"], "omp")
        self.assertEqual(omp_inst["provider"], "omp")
        self.assertEqual(omp_inst["model"], "stencil/meta/muse-glimmer-1.5")
        self.assertTrue(omp_inst["agent_available"])
        self.assertEqual(omp_inst["agent_binary"], FAKE_OMP)
        rc, queued, out, err = self.env.run_json("run", "ompproj", "first omp run")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(queued["provider"], "omp")
        self.assertEqual(queued["model"], "stencil/meta/muse-glimmer-1.5")
        rc, waited = self.wait_run(queued["run_id"], timeout=20.0)
        self.assertEqual(rc, 0, waited)
        self.assertEqual(waited["status"], "succeeded")
        self.assertEqual(waited["provider"], "omp")
        self.assertEqual(waited["model"], "stencil/meta/muse-glimmer-1.5")
        rc, res, out, err = self.env.run_json("result", queued["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertIn("OMP reply", res["answer"])
        self.assertIn("fake_omp_note.txt", res["changed_files"])
        self.assertTrue((self.env.workspace / "fake_omp_note.txt").is_file())
        rc, sent, out, err = self.env.run_json("send", queued["session_id"], "second omp run")
        self.assertEqual(rc, 0, out + err)
        rc, waited2 = self.wait_run(sent["run_id"], timeout=20.0)
        self.assertEqual(rc, 0, waited2)
        self.assertEqual(waited2["status"], "succeeded")
        rc, res2, out, err = self.env.run_json("result", sent["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertIn("second omp run", res2["answer"])
        self.assertIn("history=yes", res2["answer"])
        rc, sch, out, err = self.env.run_json("schedule", "add", "ompproj", "later omp", "--at", "+1h")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(sch["provider"], "omp")
        self.assertEqual(sch["model"], "stencil/meta/muse-glimmer-1.5")
        rc, _, out, err = self.env.run_json("schedule", "remove", sch["id"])
        self.assertEqual(rc, 0, out + err)
        rc, bad, out, err = self.env.run_json(
            "instance", "create", "badamp", "--dir", str(self.env.workspace), "--agent", "amp", "--model", "x"
        )
        self.assertEqual(rc, 2, out + err)

        # Amp workspace instance uses plain text execute mode.
        rc, amp_inst, out, err = self.env.run_json(
            "instance", "create", "ampproj", "--dir", str(self.env.workspace), "--agent", "amp"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(amp_inst["provider"], "amp")
        rc, aqueued, out, err = self.env.run_json("run", "ampproj", "amp workspace task")
        self.assertEqual(rc, 0, out + err)
        rc, awaited = self.wait_run(aqueued["run_id"], timeout=20.0)
        self.assertEqual(rc, 0, awaited)
        self.assertEqual(awaited["provider"], "amp")
        self.assertEqual(awaited["model"], "amp")
        rc, ares, out, err = self.env.run_json("result", aqueued["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertIn("AMP reply", ares["answer"])

        # Web dashboard, auth API and full API key management.
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)
        with urllib.request.urlopen(base + "/", timeout=10) as response:
            html = response.read().decode("utf-8")
        self.assertIn("API keys", html)
        self.assertIn("Agent credentials", html)
        self.assertIn("openKeyModal", html)
        self.assertIn("key-name-input", html)
        self.assertIn("key-account-names", html)
        self.assertIn("removeProviderKey", html)
        self.assertNotIn(token, html)
        code, denied = http_json("GET", base + "/api/auth")
        self.assertEqual(code, 401, denied)
        code, denied2 = http_json("POST", base + "/api/auth/set", body={"provider": "stencil", "key": "x"})
        self.assertEqual(code, 401, denied2)

        code, auth_data = http_json("GET", base + "/api/auth", token=token)
        self.assertEqual(code, 200, auth_data)
        auth_providers = {p["provider"]: p for p in auth_data["providers"]}
        for pid in BUILTIN_IDS:
            self.assertIn(pid, auth_providers)
        self.assertEqual(auth_providers["stencil"]["key_url"], "https://stencil.so/")
        self.assertFalse(auth_providers["stencil"]["configured"])
        creds = {c["provider"]: c for c in auth_data["agent_credentials"]}
        self.assertIn("amp", creds)
        self.assertEqual(creds["amp"]["kind"], "agent")
        self.assertEqual(creds["amp"]["key_url"], "https://ampcode.com/settings/security#access-token")
        self.assertFalse(creds["amp"]["configured"])

        code, prov = http_json("GET", base + "/api/providers", token=token)
        self.assertEqual(code, 200, prov)
        web_by_id = {p["id"]: p for p in prov["providers"]}
        self.assertIn("omp", [a["id"] for a in http_json("GET", base + "/api/subagents", token=token)[1]["agents"]])
        self.assertNotIn("commandcode", web_by_id)
        self.assertNotIn("venice", web_by_id)

        stencil_secret = "stencil-test-secret-9f3a"
        code, stored = http_json(
            "POST", base + "/api/auth/set", token=token, body={"provider": "stencil", "key": stencil_secret}
        )
        self.assertEqual(code, 200, stored)
        self.assertTrue(stored["stored"])
        self.assertEqual(stored["source"], "keystore")
        self.assertNotIn(stencil_secret, json.dumps(stored))
        self.assertTrue(keystore.is_file())
        self.assertEqual(keystore.stat().st_mode & 0o777, 0o600)
        self.assertIn(stencil_secret, keystore.read_text(encoding="utf-8"))
        code, one = http_json("GET", base + "/api/auth?provider=stencil", token=token)
        self.assertEqual(code, 200, one)
        self.assertTrue(one["providers"][0]["configured"])
        self.assertEqual(one["providers"][0]["source"], "keystore")
        self.assertNotIn(stencil_secret, json.dumps(one))

        # Extra named accounts can be added and removed through the web API.
        second_secret = "stencil-second-secret-77aa"
        code, stored_extra = http_json(
            "POST",
            base + "/api/auth/set",
            token=token,
            body={"provider": "stencil", "key": second_secret, "name": "work"},
        )
        self.assertEqual(code, 200, stored_extra)
        self.assertEqual(stored_extra["name"], "work")
        self.assertEqual(stored_extra["key_count"], 2)
        code, multi = http_json("GET", base + "/api/auth?provider=stencil", token=token)
        self.assertEqual(code, 200, multi)
        self.assertEqual(multi["providers"][0]["key_count"], 2)
        self.assertEqual([a["name"] for a in multi["providers"][0]["accounts"]], ["default", "work"])
        self.assertNotIn(second_secret, json.dumps(multi))
        code, usage_data = http_json("GET", base + "/api/usage", token=token)
        self.assertEqual(code, 200, usage_data)
        usage_stencil = next(p for p in usage_data["providers"] if p["id"] == "stencil")
        self.assertEqual(usage_stencil["key_count"], 2)
        self.assertEqual([a["name"] for a in usage_stencil["accounts"]], ["default", "work"])
        code, removed_extra = http_json(
            "POST",
            base + "/api/auth/remove",
            token=token,
            body={"provider": "stencil", "name": "work"},
        )
        self.assertEqual(code, 200, removed_extra)
        self.assertTrue(removed_extra["removed"])
        code, after_extra = http_json("GET", base + "/api/auth?provider=stencil", token=token)
        self.assertEqual(after_extra["providers"][0]["key_count"], 1)

        code, bad = http_json("POST", base + "/api/auth/set", token=token, body={"provider": "nope", "key": "x"})
        self.assertEqual(code, 400, bad)
        code, bad = http_json("POST", base + "/api/auth/set", token=token, body={"provider": "stencil"})
        self.assertEqual(code, 400, bad)

        # Stored provider key is passed to omp as env, and never leaks to output or data.
        rc, keyed, out, err = self.env.run_json(
            "delegate", "--agent", "omp", "key propagation task"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertIn("key_present=yes", keyed["answer"])
        self.assertNotIn(stencil_secret, out + err)
        self.assertNotIn(stencil_secret, json.dumps(keyed))
        self.assertEqual(self.env.run_json("auth", "status", "--provider", "stencil")[1]["providers"][0]["source"], "keystore")

        amp_secret = "sgamp-test-token-2c7b"
        code, stored_amp = http_json(
            "POST", base + "/api/auth/set", token=token, body={"provider": "amp", "key": amp_secret}
        )
        self.assertEqual(code, 200, stored_amp)
        self.assertEqual(stored_amp["source"], "keystore")
        code, one_amp = http_json("GET", base + "/api/auth?provider=amp", token=token)
        self.assertEqual(code, 200, one_amp)
        self.assertEqual(one_amp["agent_credentials"][0]["kind"], "agent")
        self.assertTrue(one_amp["agent_credentials"][0]["configured"])
        self.assertNotIn(amp_secret, json.dumps(one_amp))
        rc, amp_keyed, out, err = self.env.run_json("delegate", "--agent", "amp", "amp key task")
        self.assertEqual(rc, 0, out + err)
        self.assertIn("key_present=yes", amp_keyed["answer"])
        self.assertNotIn(amp_secret, out + err)
        code, removed_amp = http_json(
            "POST", base + "/api/auth/remove", token=token, body={"provider": "amp"}
        )
        self.assertEqual(code, 200, removed_amp)
        self.assertTrue(removed_amp["removed"])
        code, one_amp2 = http_json("GET", base + "/api/auth?provider=amp", token=token)
        self.assertFalse(one_amp2["agent_credentials"][0]["configured"])
        rc, amp_plain, out, err = self.env.run_json("delegate", "--agent", "amp", "amp no key task")
        self.assertEqual(rc, 0, out + err)
        self.assertIn("key_present=no", amp_plain["answer"])

        # CLI auth set/remove uses the local keystore and lists the agent credential.
        rc, cli_set, out, err = self.env.run_json("auth", "set", "--provider", "gemini", input="gem-test-key\n")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(cli_set, {"provider": "gemini", "stored": True, "source": "keystore"})
        self.assertNotIn("gem-test-key", out + err)
        rc, cli_st, out, err = self.env.run_json("auth", "status")
        self.assertEqual(rc, 0, out + err)
        status_by_id = {p["provider"]: p for p in cli_st["providers"]}
        self.assertEqual(status_by_id["gemini"]["source"], "keystore")
        self.assertEqual(status_by_id["amp"]["kind"], "agent")
        self.assertFalse(status_by_id["amp"]["configured"])
        rc, removed_gem, out, err = self.env.run_json("auth", "remove", "--provider", "gemini")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(removed_gem["removed"])
        code, removed_stencil = http_json(
            "POST", base + "/api/auth/remove", token=token, body={"provider": "stencil"}
        )
        self.assertEqual(code, 200, removed_stencil)
        self.assertTrue(removed_stencil["removed"])
        code, stencil_after = http_json("GET", base + "/api/auth?provider=stencil", token=token)
        self.assertFalse(stencil_after["providers"][0]["configured"])

        # Secrets do not appear in any service data file or database.
        leaked: list[str] = []
        for path in self.env.app_data.rglob("*"):
            if not path.is_file():
                continue
            try:
                raw = path.read_bytes()
            except OSError:
                continue
            for secret in (stencil_secret, amp_secret, "gem-test-key"):
                if secret.encode("utf-8") in raw:
                    leaked.append(f"{path.name}:{secret[:4]}")
        self.assertEqual(leaked, [])

        rc, usage, out, err = self.env.run_json("usage")
        self.assertEqual(rc, 0, out + err)
        self.assertGreaterEqual(usage["delegations"]["by_provider"]["omp"]["successes"], 3)
        self.assertGreaterEqual(usage["delegations"]["by_provider"]["amp"]["successes"], 3)
        rc, guide, out, err = self.env.run_json("guide")
        self.assertEqual(rc, 0, out + err)
        self.assertIn("omp", guide["concepts"]["agent"])

    def test_32_multiple_account_keys_rotation(self) -> None:
        ks_dir = Path(tempfile.mkdtemp(prefix="fh-ks-"))
        self.addCleanup(lambda: shutil.rmtree(ks_dir, ignore_errors=True))
        keystore = ks_dir / "keys.json"
        mock = MockProvider("acct", responder=lambda body: "Account rotation ok.")
        self.addCleanup(mock.close)
        cfg = mock_config(
            {"acct": provider_def(mock, keyless=False, api_key_env=["MOCK1_KEY"])},
            order=["acct"],
        )
        self.use_mock_env(
            cfg,
            MOCK1_KEY="",
            FH_KEYSTORE_FILE=str(keystore),
            FH_FAKE_DELAY="0.01",
        )

        key_one = "acct-secret-one-1111"
        key_two = "acct-secret-two-2222"
        rc, st, out, err = self.env.run_json("auth", "status", "--provider", "acct")
        self.assertEqual(rc, 0, out + err)
        self.assertFalse(st["providers"][0]["configured"])
        self.assertEqual(st["providers"][0]["key_count"], 0)

        rc, first, out, err = self.env.run_json(
            "auth", "set", "--provider", "acct", input=key_one + "\n"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(first, {"provider": "acct", "stored": True, "source": "keystore"})
        rc, second, out, err = self.env.run_json(
            "auth", "set", "--provider", "acct", "--name", "work", input=key_two + "\n"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(second["name"], "work")
        self.assertEqual(second["key_count"], 2)
        self.assertNotIn(key_one, out + err)
        self.assertNotIn(key_two, out + err)

        rc, st, out, err = self.env.run_json("auth", "status", "--provider", "acct")
        self.assertEqual(rc, 0, out + err)
        item = st["providers"][0]
        self.assertTrue(item["configured"])
        self.assertEqual(item["key_count"], 2)
        self.assertEqual([a["name"] for a in item["accounts"]], ["default", "work"])
        self.assertNotIn(key_one, out + err)
        self.assertNotIn(key_two, out + err)

        rc, _, _, _ = self.env.run_json(
            "auth", "set", "--provider", "acct", "--name", "bad name", input="x\n"
        )
        self.assertEqual(rc, 2)

        self.env.start()

        # Account 1 is rate-limited: delegate falls over to account 2 automatically.
        mock.fail_auth = {"Bearer " + key_one: 429}
        rc, res, out, err = self.env.run_json("delegate", "--provider", "acct", "hello")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(res["provider"], "acct")
        self.assertEqual(res["account"], "work")
        self.assertEqual(len(res["attempts"]), 2)
        self.assertEqual(res["attempts"][0]["account"], "default")
        self.assertEqual(res["attempts"][0]["error_type"], "rate_limit")
        self.assertEqual(res["attempts"][1]["account"], "work")
        self.assertEqual(res["attempts"][1]["status"], "succeeded")
        self.assertEqual(
            [r["auth"] for r in mock.chat_requests],
            ["Bearer " + key_one, "Bearer " + key_two],
        )
        self.assertNotIn(key_one, out + err)
        self.assertNotIn(key_two, out + err)
        self.assertNotIn(key_one, json.dumps(res))
        self.assertNotIn(key_two, json.dumps(res))

        # The cooled account is skipped by auto routing; billing continues on account 2.
        rc, plist, out, err = self.env.run_json("providers", "list")
        self.assertEqual(rc, 0, out + err)
        acct = next(p for p in plist["providers"] if p["id"] == "acct")
        self.assertTrue(acct["ready"])
        self.assertEqual(acct["key_count"], 2)
        accounts = {a["name"]: a for a in acct["accounts"]}
        self.assertIsNotNone(accounts["default"]["cooldown_until"])
        self.assertIsNone(accounts["work"]["cooldown_until"])
        before = len(mock.chat_requests)
        rc, res2, out, err = self.env.run_json("delegate", "auto routing hello")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(len(res2["attempts"]), 1)
        self.assertEqual(res2["attempts"][0]["account"], "work")
        self.assertEqual([r["auth"] for r in mock.chat_requests[before:]], ["Bearer " + key_two])

        # Coding runs also rotate to account 2 when account 1 is rate-limited.
        rc, inst, out, err = self.env.run_json(
            "instance", "create", "acct-run", "--dir", str(self.env.workspace), "--provider", "acct"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(inst["provider"], "acct")
        rc, _, out, err = self.env.run_json("providers", "reset", "acct")
        self.assertEqual(rc, 0, out + err)
        before = len(mock.chat_requests)
        rc, run, out, err = self.env.run_json("run", "acct-run", "Account rotation coding task")
        self.assertEqual(rc, 0, out + err)
        rc, wait_data = self.wait_run(run["run_id"])
        self.assertEqual(rc, 0, wait_data)
        rc, result, out, err = self.env.run_json("result", run["run_id"])
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(result["answer"], "Account rotation ok.")
        self.assertEqual(result["provider"], "acct")
        self.assertEqual(
            [r["auth"] for r in mock.chat_requests[before:]],
            ["Bearer " + key_one, "Bearer " + key_two],
        )
        self.assertNotIn(key_one, out + err)
        self.assertNotIn(key_two, out + err)

        # Removing one named account keeps the default; removing all clears the provider.
        rc, removed, out, err = self.env.run_json(
            "auth", "remove", "--provider", "acct", "--name", "work"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(removed["removed"])
        self.assertEqual(removed["name"], "work")
        self.assertNotIn(key_two, keystore.read_text(encoding="utf-8"))
        self.assertIn(key_one, keystore.read_text(encoding="utf-8"))
        rc, st, out, err = self.env.run_json("auth", "status", "--provider", "acct")
        self.assertEqual(st["providers"][0]["key_count"], 1)
        rc, removed_all, out, err = self.env.run_json("auth", "remove", "--provider", "acct")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(removed_all["removed"])
        rc, st, out, err = self.env.run_json("auth", "status", "--provider", "acct")
        self.assertFalse(st["providers"][0]["configured"])

    def test_30_tui_cli_control(self) -> None:
        self.env.start()
        rc, started, out, err = self.env.run_json(
            "tui", "start", str(self.env.workspace), "--name", "CLI TUI", "--rows", "30", "--cols", "100"
        )
        self.assertEqual(rc, 0, out + err)
        tui_id = started["id"]
        self.assertTrue(started["alive"])
        self.assertEqual(started["origin"], "cli")
        self.assertEqual(started["name"], "CLI TUI")
        self.assertIn("Enter a coding task or / for commands", started["screen"]["text"])

        rc, viewed, out, err = self.env.run_json("tui", "view", tui_id)
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Fake Freebuff TUI", viewed["screen"]["text"])

        rc, sent, out, err = self.env.run_json("tui", "send", tui_id, "typed from cli")
        self.assertEqual(rc, 0, out + err)
        poll(
            lambda: "buffer: typed from cli" in self.env.run_json("tui", "view", tui_id)[1]["screen"]["text"],
            timeout=8.0,
        )

        rc, keyed, out, err = self.env.run_json("tui", "key", tui_id, "esc", "tab")
        self.assertEqual(rc, 0, out + err)
        poll(
            lambda: "last key: tab" in self.env.run_json("tui", "view", tui_id)[1]["screen"]["text"],
            timeout=8.0,
        )

        rc, resized, out, err = self.env.run_json("tui", "resize", tui_id, "--rows", "40", "--cols", "120")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual((resized["session"]["rows"], resized["session"]["cols"]), (40, 120))
        rc, viewed2, out, err = self.env.run_json("tui", "view", tui_id)
        self.assertEqual((viewed2["screen"]["rows"], viewed2["screen"]["cols"]), (40, 120))

        # Clear the buffer with Ctrl+C, then type a prompt and submit it.
        rc, _, out, err = self.env.run_json("tui", "key", tui_id, "ctrl+c")
        self.assertEqual(rc, 0, out + err)
        poll(
            lambda: "last key: ctrl+c" in self.env.run_json("tui", "view", tui_id)[1]["screen"]["text"]
            and "buffer: typed from cli" not in self.env.run_json("tui", "view", tui_id)[1]["screen"]["text"],
            timeout=8.0,
        )
        rc, sent2, out, err = self.env.run_json("tui", "send", tui_id, "--enter", "hello from the cli")
        self.assertEqual(rc, 0, out + err)

        def chat_ready():
            rc, chat_data, _, _ = self.env.run_json("tui", "chat", tui_id)
            if rc == 0 and any(
                m.get("role") == "assistant" and "Freebuff TUI reply: hello from the cli" in (m.get("text") or "")
                for m in chat_data["messages"]
            ):
                return chat_data
            return None

        chat = poll(chat_ready, timeout=10.0)
        self.assertEqual([m["role"] for m in chat["messages"]], ["user", "assistant"])
        self.assertEqual(chat["messages"][0]["text"], "hello from the cli")
        self.assertTrue(chat["messages"][1]["is_complete"])
        poll(
            lambda: "Freebuff TUI reply: hello from the cli" in self.env.run_json("tui", "view", tui_id)[1]["screen"]["text"],
            timeout=8.0,
        )

        proc = self.env.run("tui", "chat", tui_id)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("hello from the cli", proc.stdout)
        self.assertIn("Freebuff TUI reply: hello from the cli", proc.stdout)
        proc = self.env.run("tui", "list")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn(tui_id, proc.stdout)

        rc, stopped, out, err = self.env.run_json("tui", "stop", tui_id)
        self.assertEqual(rc, 0, out + err)
        self.assertFalse(stopped["session"]["alive"])
        rc, after, out, err = self.env.run_json("tui", "view", tui_id)
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(after["state"], "exited")
        proc = self.env.run("tui", "view", tui_id)
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("TUI session:", proc.stdout)

        rc, missing, _, _ = self.env.run_json("tui", "view", "tui_missing")
        self.assertEqual(rc, 4)
        rc, bad, _, _ = self.env.run_json("tui", "start", str(self.env.tmp / "nope"))
        self.assertEqual(rc, 2)
        rc, bad2, _, _ = self.env.run_json("tui", "resize", tui_id, "--rows", "1", "--cols", "100")
        self.assertEqual(rc, 2)
        rc, bad3, _, _ = self.env.run_json("tui", "key", tui_id, "not-a-key")
        self.assertEqual(rc, 2)

        # Human output for start and help text for tui/web.
        proc = self.env.run("tui", "start", str(self.env.workspace), "--name", "human tui")
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertIn("TUI session:", proc.stdout)
        self.assertIn("Enter a coding task or / for commands", proc.stdout)
        human_id = proc.stdout.split("TUI session: ", 1)[1].splitlines()[0].strip()
        rc, _, _, _ = self.env.run_json("tui", "stop", human_id)
        self.assertEqual(rc, 0)
        proc = self.env.run("tui", "--help")
        self.assertEqual(proc.returncode, 0)
        for action in ("list", "start", "view", "send", "key", "resize", "stop", "chat"):
            self.assertIn(action, proc.stdout)
        proc = self.env.run("web", "--help")
        self.assertEqual(proc.returncode, 0)
        self.assertIn("--json", proc.stdout)
        self.assertIn("usage: fh web", proc.stdout)
        proc = self.env.run("tui", "list")
        self.assertEqual(proc.returncode, 0, proc.stderr)

    def test_34_plan_files_parallel_scopes_and_dependencies(self) -> None:
        timing: dict[str, tuple[float, float]] = {}
        orch_requests: list[str] = []
        active_lock = threading.Lock()
        active_now = 0
        max_active = 0
        markers = (
            "PAR_A",
            "PAR_B",
            "SER_C",
            "DEP_D",
            "READ_E",
            "PAR_F1",
            "PAR_F2",
            "PAR_F3",
            "PAR_F4",
            "PAR_F5",
            "PAR_F6",
        )

        def task_marker(user: str) -> str | None:
            for marker in markers:
                if marker in user:
                    return marker
            return None

        def finish_marker(marker: str) -> str:
            nonlocal active_now, max_active
            with active_lock:
                active_now += 1
                max_active = max(max_active, active_now)
            started = time.time()
            try:
                time.sleep(0.3)
                timing[marker] = (started, time.time())
                return marker + " finished"
            finally:
                with active_lock:
                    active_now -= 1

        def orch_reply(body: dict) -> str:
            messages = body.get("messages") or []
            user = ""
            for message in reversed(messages):
                if message.get("role") == "user":
                    user = str(message.get("content") or "")
                    break
            orch_requests.append(user)
            marker = task_marker(user)
            if marker:
                return finish_marker(marker)
            if "CYCLE_PLAN" in user:
                return json.dumps(
                    {
                        "summary": "Cycle plan",
                        "tasks": [
                            {
                                "title": "Cycle 1",
                                "prompt": "CYCLE_ONE",
                                "role": "coder",
                                "fileMode": "write",
                                "files": ["src/c1.py"],
                                "dependsOn": [2],
                            },
                            {
                                "title": "Cycle 2",
                                "prompt": "CYCLE_TWO",
                                "role": "coder",
                                "fileMode": "write",
                                "files": ["src/c2.py"],
                                "dependsOn": [1],
                            },
                        ],
                    }
                )
            return json.dumps(
                {
                    "summary": "Parallel plan: test scopes and dependencies.",
                    "tasks": [
                        {
                            "title": "Write A",
                            "prompt": "PAR_A",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["src/a.py"],
                        },
                        {
                            "title": "Write B",
                            "prompt": "PAR_B",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["src/b.py"],
                        },
                        {
                            "title": "Write C (overlaps A)",
                            "prompt": "SER_C",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["src/a.py"],
                        },
                        {
                            "title": "Write D (after A)",
                            "prompt": "DEP_D",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["docs/d.md"],
                            "dependsOn": [1],
                        },
                        {
                            "title": "Read E",
                            "prompt": "READ_E",
                            "role": "reviewer",
                            "fileMode": "read",
                            "files": ["src/a.py"],
                        },
                        *[
                            {
                                "title": f"Read F{number}",
                                "prompt": f"PAR_F{number}",
                                "role": "coder",
                                "fileMode": "read",
                                "files": ["src/a.py"],
                            }
                            for number in range(1, 7)
                        ],
                    ],
                }
            )

        def worker_reply(body: dict) -> str:
            messages = body.get("messages") or []
            user = ""
            for message in reversed(messages):
                if message.get("role") == "user":
                    user = str(message.get("content") or "")
                    break
            marker = task_marker(user) or "OTHER"
            return finish_marker(marker)

        orch = MockProvider(
            "freebuff-mock",
            models=["freebuff/terra", "freebuff/mini"],
            responder=orch_reply,
        )
        worker = MockProvider("worker", models=["worker/model"], responder=worker_reply)
        self.addCleanup(orch.close)
        self.addCleanup(worker.close)
        freebuff_def = provider_def(
            orch,
            models=("freebuff/terra", "freebuff/mini"),
            default="freebuff/mini",
        )
        freebuff_def["enabled"] = True
        freebuff_def["flavor"] = "openai"
        freebuff_def["rates"] = {"freebuff/terra": "40x", "freebuff/mini": "2x"}
        cfg = mock_config(
            {"freebuff": freebuff_def, "worker": provider_def(worker, models=("worker/model",))},
            order=["freebuff", "worker"],
            delegate_concurrency=3,
        )
        self.use_mock_env(cfg)
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        with urllib.request.urlopen(base + "/", timeout=10) as response:
            html = response.read().decode("utf-8")
        self.assertIn("pj-plan-file", html)
        self.assertIn("/plans", html)

        code, created = http_json(
            "POST", base + "/api/projects", token=token, body={"name": "plan-files-demo"}
        )
        self.assertEqual(code, 200, created)
        project_dir = Path(created["directory"])
        plans_dir = project_dir / "plans"
        plans_dir.mkdir(parents=True, exist_ok=True)
        (plans_dir / "orchestrator.md").write_text(
            "# Orchestrator plan\n\nPLAN_FILE_MARKER\n\n- [x] Done step\n- [ ] Step one\n- [ ] Step two\n",
            encoding="utf-8",
        )
        (project_dir / "PLAN.md").write_text("# Main Plan\n\n- [ ] Only step\n", encoding="utf-8")
        (project_dir / "notes.md").write_text("# Notes\n", encoding="utf-8")
        code, added = http_json(
            "POST",
            base + "/api/projects/plan-files-demo/agents",
            token=token,
            body={"name": "worker-1", "agent": "freehive", "role": "coder", "provider": "worker"},
        )
        self.assertEqual(code, 200, added)

        code, listed = http_json("GET", base + "/api/projects/plan-files-demo/plans", token=token)
        self.assertEqual(code, 200, listed)
        found = {item["path"]: item for item in listed["plans"]}
        self.assertIn("plans/orchestrator.md", found)
        self.assertIn("PLAN.md", found)
        self.assertNotIn("notes.md", found)
        self.assertEqual(found["plans/orchestrator.md"]["title"], "Orchestrator plan")
        self.assertEqual(found["plans/orchestrator.md"]["steps"], 3)
        self.assertEqual(found["plans/orchestrator.md"]["done"], 1)
        self.assertEqual(found["PLAN.md"]["steps"], 1)
        code, missing = http_json(
            "GET", base + "/api/projects/no-such-project/plans", token=token
        )
        self.assertEqual(code, 404, missing)

        code, bad_plan = http_json(
            "POST",
            base + "/api/projects/plan-files-demo/plan",
            token=token,
            body={"plan_path": "../config.json"},
        )
        self.assertEqual(code, 400, bad_plan)

        code, started = http_json(
            "POST",
            base + "/api/projects/plan-files-demo/plan",
            token=token,
            body={"plan_path": "plans/orchestrator.md"},
        )
        self.assertEqual(code, 200, started)
        self.approve_plan_when_ready(base, token, "plan-files-demo")

        def plan_done():
            code, data = http_json("GET", base + "/api/projects/plan-files-demo", token=token)
            if code != 200:
                return None
            plan = data["project"]["plan"]
            if plan and plan.get("status") in ("succeeded", "failed"):
                return data["project"]
            return None

        project = poll(plan_done, timeout=25.0)
        plan = project["plan"]
        self.assertEqual(plan["status"], "succeeded", plan)
        self.assertEqual(plan["plan_path"], "plans/orchestrator.md")
        self.assertEqual(plan["plan_file"]["steps"], 3)
        self.assertEqual(plan["plan_file"]["done"], 1)
        self.assertIsNone(plan["max_parallel"])
        self.assertIn("PLAN_FILE_MARKER", orch_requests[0])
        self.assertIn("plans/orchestrator.md", orch_requests[0])
        agents = {a["name"]: a for a in project["agents"]}
        self.assertIn("worker-1", agents)
        self.assertIn("reviewer", agents)
        self.assertEqual(agents["reviewer"]["role"], "reviewer")
        tasks = plan["tasks"]
        self.assertEqual(len(tasks), 11)
        self.assertEqual(tasks[4]["agent"], "reviewer")
        self.assertTrue(all(t["status"] == "succeeded" for t in tasks), tasks)
        self.assertGreaterEqual(max_active, 8)
        self.assertEqual(tasks[0]["files"], ["src/a.py"])
        self.assertEqual(tasks[0]["file_mode"], "write")
        self.assertEqual(tasks[2]["files"], ["src/a.py"])
        self.assertEqual(tasks[3]["depends_on"], ["task_1"])
        self.assertEqual(tasks[4]["file_mode"], "read")
        self.assertEqual(tasks[4]["files"], ["src/a.py"])
        for marker in markers:
            self.assertIn(marker, timing)
        a_start, a_end = timing["PAR_A"]
        b_start, b_end = timing["PAR_B"]
        self.assertLess(a_start, b_end)
        self.assertLess(b_start, a_end)
        self.assertGreaterEqual(timing["SER_C"][0], a_end - 0.05)
        self.assertGreaterEqual(timing["DEP_D"][0], a_end - 0.05)
        self.assertEqual(len(worker.chat_requests), 10)
        self.assertEqual(len(orch.chat_requests), 2)

        # A dependency cycle fails cleanly before starting any worker.
        code, started_cycle = http_json(
            "POST",
            base + "/api/projects/plan-files-demo/plan",
            token=token,
            body={"goal": "CYCLE_PLAN"},
        )
        self.assertEqual(code, 200, started_cycle)

        def cycle_done():
            code, data = http_json("GET", base + "/api/projects/plan-files-demo", token=token)
            if code != 200:
                return None
            cycle_plan = data["project"]["plan"]
            if cycle_plan and cycle_plan.get("status") in ("succeeded", "failed"):
                return cycle_plan
            return None

        cycle_plan = poll(cycle_done, timeout=15.0)
        self.assertEqual(cycle_plan["status"], "failed", cycle_plan)
        self.assertIn("dependency cycle", cycle_plan["error"])
        self.assertEqual(len(worker.chat_requests), 10)

    def test_36_project_task_controls(self) -> None:
        calls: list[str] = []
        call_lock = threading.Lock()
        slow_at: dict[str, int] = {}

        def marker_for(user: str) -> str | None:
            for marker in ("ROOT_TASK", "DEP_TASK", "IND_TASK"):
                if marker in user:
                    return marker
            return None

        def worker_reply(body: dict) -> str:
            messages = body.get("messages") or []
            user = ""
            for message in reversed(messages):
                if message.get("role") == "user":
                    user = str(message.get("content") or "")
                    break
            marker = marker_for(user)
            if marker is None:
                return json.dumps(
                    {
                        "summary": "Task controls plan",
                        "tasks": [
                            {
                                "title": "Root task",
                                "prompt": "ROOT_TASK",
                                "role": "coder",
                                "fileMode": "write",
                                "files": ["src/root.txt"],
                            },
                            {
                                "title": "Dependent task",
                                "prompt": "DEP_TASK",
                                "role": "coder",
                                "fileMode": "write",
                                "files": ["src/dep.txt"],
                                "dependsOn": [1],
                            },
                            {
                                "title": "Independent task",
                                "prompt": "IND_TASK",
                                "role": "reviewer",
                                "fileMode": "read",
                                "files": ["src/root.txt"],
                            },
                        ],
                    }
                )
            with call_lock:
                calls.append(marker)
                count = calls.count(marker)
                delay = 0.8 if slow_at.get(marker) == count else 0.0
            if delay:
                time.sleep(delay)
            return marker + " finished"

        worker = MockProvider("worker", models=["worker/model"], responder=worker_reply)
        self.addCleanup(worker.close)
        cfg = mock_config(
            {"worker": provider_def(worker, models=("worker/model",), default="worker/model")},
            order=["worker"],
        )
        self.use_mock_env(cfg)
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        with urllib.request.urlopen(base + "/", timeout=10) as response:
            html = response.read().decode("utf-8")
        self.assertIn("restartProjectTask", html)
        self.assertIn("/tasks/restart", html)
        self.assertIn("/tasks/cancel", html)
        self.assertIn("/plan/cancel", html)

        code, created = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "controls-demo", "orchestrator": "worker"},
        )
        self.assertEqual(code, 200, created)
        code, started = http_json(
            "POST",
            base + "/api/projects/controls-demo/plan",
            token=token,
            body={"goal": "Plan with a dependency"},
        )
        self.assertEqual(code, 200, started)
        self.approve_plan_when_ready(base, token, "controls-demo")

        def project_view():
            code, data = http_json("GET", base + "/api/projects/controls-demo", token=token)
            return data.get("project") if code == 200 else None

        def plan_done():
            project = project_view()
            if not project:
                return None
            plan = project.get("plan") or {}
            return project if plan.get("status") in ("succeeded", "failed") else None

        project = poll(plan_done, timeout=15.0)
        plan = project["plan"]
        self.assertEqual(plan["status"], "succeeded", plan)
        tasks = {t["id"]: t for t in plan["tasks"]}
        self.assertEqual([tasks[tid]["status"] for tid in ("task_1", "task_2", "task_3")], ["succeeded"] * 3)
        for tid in ("task_1", "task_2", "task_3"):
            self.assertEqual(tasks[tid]["agent_type"], "freehive")
            self.assertEqual(tasks[tid]["provider"], "worker")
            self.assertEqual(tasks[tid]["model"], "worker/model")
        self.assertTrue(all(tasks[tid].get("agent") for tid in ("task_1", "task_2", "task_3")))
        self.assertEqual(sorted(calls), ["DEP_TASK", "IND_TASK", "ROOT_TASK"])

        # Restart task 1 and its dependent task 2, not task 3. Runtime
        # agent/model fields are visible while the task is running.
        slow_at["ROOT_TASK"] = 2
        code, restarted = http_json(
            "POST",
            base + "/api/projects/controls-demo/tasks/restart",
            token=token,
            body={"task": "task_1", "dependents": True},
        )
        self.assertEqual(code, 200, restarted)
        self.assertEqual(restarted["restarted"], ["task_1", "task_2"])

        def running_root():
            project = project_view()
            if not project:
                return None
            task = (project.get("plan") or {}).get("tasks", [{}])[0]
            return task if task.get("status") == "running" else None

        running = poll(running_root, timeout=5.0)
        self.assertEqual(running["provider"], "worker")
        self.assertEqual(running["model"], "worker/model")
        self.assertEqual(running["agent_type"], "freehive")
        self.assertTrue(running.get("agent"))
        project = poll(plan_done, timeout=15.0)
        plan = project["plan"]
        tasks = {t["id"]: t for t in plan["tasks"]}
        self.assertEqual(tasks["task_1"]["attempt"], 1)
        self.assertEqual(tasks["task_2"]["attempt"], 1)
        self.assertEqual(tasks["task_3"].get("attempt", 0), 0)
        self.assertEqual(calls.count("ROOT_TASK"), 2)
        self.assertEqual(calls.count("DEP_TASK"), 2)
        self.assertEqual(calls.count("IND_TASK"), 1)

        # Failure marks dependents skipped; retry failed reruns both.
        worker.fail_status = 500
        code, _ = http_json(
            "POST",
            base + "/api/projects/controls-demo/tasks/restart",
            token=token,
            body={"task": "task_1", "dependents": True},
        )
        self.assertEqual(code, 200)
        project = poll(plan_done, timeout=15.0)
        tasks = {t["id"]: t for t in project["plan"]["tasks"]}
        self.assertEqual(tasks["task_1"]["status"], "failed")
        self.assertEqual(tasks["task_2"]["status"], "skipped")
        self.assertEqual(tasks["task_3"]["status"], "succeeded")
        worker.fail_status = None
        http_json("POST", base + "/api/providers/reset", token=token, body={"provider": "worker"})
        code, retried = http_json(
            "POST",
            base + "/api/projects/controls-demo/tasks/restart",
            token=token,
            body={"failed": True, "dependents": True},
        )
        self.assertEqual(code, 200, retried)
        self.assertEqual(sorted(retried["restarted"]), ["task_1", "task_2"])
        project = poll(plan_done, timeout=15.0)
        tasks = {t["id"]: t for t in project["plan"]["tasks"]}
        self.assertEqual([tasks[tid]["status"] for tid in ("task_1", "task_2", "task_3")], ["succeeded"] * 3)

        # Cancel a running task.
        slow_at["IND_TASK"] = 2
        code, _ = http_json(
            "POST",
            base + "/api/projects/controls-demo/tasks/restart",
            token=token,
            body={"task": "task_3", "dependents": False},
        )
        self.assertEqual(code, 200)

        def running_ind():
            project = project_view()
            if not project:
                return None
            task = (project.get("plan") or {}).get("tasks", [{}, {}, {}])[2]
            return task if task.get("status") == "running" else None

        running = poll(running_ind, timeout=5.0)
        self.assertEqual(running["provider"], "worker")
        self.assertEqual(running["model"], "worker/model")
        code, cancelled = http_json(
            "POST",
            base + "/api/projects/controls-demo/tasks/cancel",
            token=token,
            body={"task": "task_3"},
        )
        self.assertEqual(code, 200, cancelled)
        self.assertEqual(cancelled["cancelled"], "task_3")
        project = poll(plan_done, timeout=15.0)
        tasks = {t["id"]: t for t in project["plan"]["tasks"]}
        self.assertEqual(tasks["task_3"]["status"], "cancelled")
        self.assertIn("Cancelled", tasks["task_3"]["error"])

        # Stop a running plan.
        slow_at["ROOT_TASK"] = 4
        code, _ = http_json(
            "POST",
            base + "/api/projects/controls-demo/tasks/restart",
            token=token,
            body={"task": "task_1", "dependents": True},
        )
        self.assertEqual(code, 200)
        poll(running_root, timeout=5.0)
        code, stopped = http_json(
            "POST",
            base + "/api/projects/controls-demo/plan/cancel",
            token=token,
            body={},
        )
        self.assertEqual(code, 200, stopped)
        self.assertTrue(stopped.get("stopping"))
        project = poll(plan_done, timeout=15.0)
        plan = project["plan"]
        self.assertEqual(plan["status"], "failed")
        self.assertIn("cancelled by user", plan["error"])
        tasks = {t["id"]: t for t in plan["tasks"]}
        self.assertEqual(tasks["task_1"]["status"], "failed")
        self.assertEqual(tasks["task_2"]["status"], "skipped")

    def test_38_project_tasks_apply_file_changes(self) -> None:
        def last_user(body: dict) -> str:
            messages = body.get("messages") or []
            return next(
                (str(m.get("content") or "") for m in reversed(messages) if m.get("role") == "user"),
                "",
            )

        def orch_reply(body: dict) -> str:
            return json.dumps(
                {
                    "summary": "Workspace change plan.",
                    "tasks": [
                        {
                            "title": "Write greeting",
                            "prompt": "WRITE_TASK: create nested/hello.txt",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["nested/hello.txt"],
                        },
                        {
                            "title": "Shell change",
                            "prompt": "SHELL_TASK: create generated.txt and remove remove-me.txt",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["generated.txt"],
                            "dependsOn": [1],
                        },
                    ],
                }
            )

        def worker_reply(body: dict) -> str:
            user = last_user(body)
            if "TOOL RESULT" in user:
                return "Task finished."
            if "SHELL_TASK" in user:
                return (
                    '```json\n{"tool": "shell", "command": '
                    '"echo generated > generated.txt && rm -f remove-me.txt"}\n```'
                )
            return (
                '```json\n{"tool": "write_file", "path": "nested/hello.txt", '
                '"content": "hello from project worker\\n"}\n```'
            )

        orch = MockProvider("orch", models=["orch/model"], responder=orch_reply)
        worker = MockProvider("worker", models=["worker/model"], responder=worker_reply)
        self.addCleanup(orch.close)
        self.addCleanup(worker.close)
        cfg = mock_config(
            {
                "orch": provider_def(orch, models=("orch/model",)),
                "worker": provider_def(worker, models=("worker/model",)),
            },
            order=["orch", "worker"],
        )
        self.use_mock_env(cfg)
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        code, created = http_json(
            "POST", base + "/api/projects", token=token, body={"name": "write-demo", "orchestrator": "orch"}
        )
        self.assertEqual(code, 200, created)
        project_dir = Path(created["directory"])
        (project_dir / "remove-me.txt").write_text("old\n", encoding="utf-8")
        code, _ = http_json(
            "POST",
            base + "/api/projects/write-demo/agents",
            token=token,
            body={"name": "worker-1", "agent": "freehive", "role": "coder", "provider": "worker"},
        )
        self.assertEqual(code, 200)
        code, started = http_json(
            "POST", base + "/api/projects/write-demo/plan", token=token, body={"goal": "Change files."}
        )
        self.assertEqual(code, 200, started)
        self.approve_plan_when_ready(base, token, "write-demo")

        approval = poll(
            lambda: next(
                (
                    a
                    for a in http_json("GET", base + "/api/approvals", token=token)[1].get("approvals", [])
                    if a.get("kind") == "shell"
                ),
                None,
            ),
            timeout=12.0,
        )
        code, approved = http_json(
            "POST", base + f"/api/approvals/{approval['id']}/approve", token=token, body={}
        )
        self.assertEqual(code, 200, approved)

        def plan_done():
            code, data = http_json("GET", base + "/api/projects/write-demo", token=token)
            if code != 200:
                return None
            plan = data["project"].get("plan") or {}
            return data["project"] if plan.get("status") in ("succeeded", "failed") else None

        project = poll(plan_done, timeout=15.0)
        plan = project["plan"]
        self.assertEqual(plan["status"], "succeeded", plan)
        tasks = plan["tasks"]
        self.assertEqual([task["status"] for task in tasks], ["succeeded", "succeeded"], tasks)
        self.assertEqual(tasks[0]["changed_files"], ["nested/hello.txt"])
        self.assertEqual(
            (project_dir / "nested" / "hello.txt").read_text(encoding="utf-8"),
            "hello from project worker\n",
        )
        self.assertEqual((project_dir / "generated.txt").read_text(encoding="utf-8"), "generated\n")
        self.assertFalse((project_dir / "remove-me.txt").exists())

    def test_39_orchestrator_delegation_has_no_time_limit(self) -> None:
        def orch_reply(body: dict) -> str:
            return json.dumps(
                {
                    "summary": "Slow plan from the orchestrator.",
                    "tasks": [
                        {
                            "title": "Run TUI task",
                            "prompt": "TUI_TASK: do the work slowly",
                            "role": "coder",
                        }
                    ],
                }
            )

        slow_orch = MockProvider("freebuff", models=["freebuff/model"], responder=orch_reply)
        slow_orch.delay = 0.7
        self.addCleanup(slow_orch.close)
        cfg = mock_config(
            {"freebuff": provider_def(slow_orch, models=("freebuff/model",))},
            order=["freebuff"],
        )
        self.use_mock_env(cfg, FH_DELEGATE_TIMEOUT="0.2")
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        code, created = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "unbounded-demo", "orchestrator": "freebuff"},
        )
        self.assertEqual(code, 200, created)
        code, added = http_json(
            "POST",
            base + "/api/projects/unbounded-demo/agents",
            token=token,
            body={"name": "tui-worker", "agent": "freebuff-tui", "role": "coder"},
        )
        self.assertEqual(code, 200, added)
        code, started = http_json(
            "POST",
            base + "/api/projects/unbounded-demo/plan",
            token=token,
            body={"goal": "Wait for the slow orchestrator."},
        )
        self.assertEqual(code, 200, started)
        self.approve_plan_when_ready(base, token, "unbounded-demo")

        def plan_done():
            code, data = http_json("GET", base + "/api/projects/unbounded-demo", token=token)
            if code != 200:
                return None
            plan = data["project"].get("plan") or {}
            return data["project"] if plan.get("status") in ("succeeded", "failed") else None

        project = poll(plan_done, timeout=15.0)
        plan = project["plan"]
        self.assertEqual(plan["status"], "succeeded", plan)
        self.assertEqual(len(slow_orch.chat_requests), 1)
        self.assertEqual(len(plan["tasks"]), 1)
        self.assertEqual(plan["tasks"][0]["status"], "succeeded", plan["tasks"])
        self.assertIn("TUI_TASK", plan["tasks"][0]["answer"])

    def test_40_always_approve_setting(self) -> None:
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)
        code, html = http_json("GET", base + "/", token=token)
        self.assertEqual(code, 200)
        self.assertIn("st-always-approve", html)
        self.assertIn("Always approve", html)
        self.make_instance()

        code, settings_data = http_json("GET", base + "/api/settings", token=token)
        self.assertEqual(code, 200, settings_data)
        self.assertFalse(settings_data["settings"]["always_approve"])

        # Invalid values are rejected.
        code, bad = http_json(
            "POST", base + "/api/settings", token=token, body={"always_approve": "maybe"}
        )
        self.assertEqual(code, 400, bad)

        # Turning always approve on still waits for shell commands.
        code, saved = http_json(
            "POST", base + "/api/settings", token=token, body={"always_approve": True}
        )
        self.assertEqual(code, 200, saved)
        self.assertTrue(saved["saved"])
        self.assertTrue(saved["settings"]["always_approve"])
        cfg_on_disk = json.loads(self.env.config_file.read_text(encoding="utf-8"))
        self.assertTrue(cfg_on_disk["always_approve"])

        _, run_id = self.run_prompt("demo", "SHELL: echo auto-approved")
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 6, wait_data)
        req_id = wait_data["approval"]["id"]
        code, approved = http_json(
            "POST", base + f"/api/approvals/{req_id}/approve", token=token, body={}
        )
        self.assertEqual(code, 200, approved)
        rc, wait_data = self.wait_run(run_id, timeout=10)
        self.assertEqual(rc, 0, wait_data)
        rc, res, _, _ = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0)
        self.assertIn("shell command approved and ran: echo auto-approved", res["answer"])

        # Turning it on does not auto-approve an already pending shell request.
        code, off = http_json(
            "POST", base + "/api/settings", token=token, body={"always_approve": False}
        )
        self.assertEqual(code, 200, off)
        _, pending_run = self.run_prompt("demo", "SHELL: echo pending-approved")
        rc, wait_data = self.wait_run(pending_run)
        self.assertEqual(rc, 6, wait_data)
        code, on = http_json(
            "POST", base + "/api/settings", token=token, body={"always_approve": True}
        )
        self.assertEqual(code, 200, on)
        rc, wait_data = self.wait_run(pending_run, timeout=2)
        self.assertEqual(rc, 6, wait_data)
        req_id = wait_data["approval"]["id"]
        code, approved = http_json(
            "POST", base + f"/api/approvals/{req_id}/approve", token=token, body={}
        )
        self.assertEqual(code, 200, approved)
        rc, wait_data = self.wait_run(pending_run, timeout=10)
        self.assertEqual(rc, 0, wait_data)
        rc, res, _, _ = self.env.run_json("result", pending_run)
        self.assertEqual(rc, 0)
        self.assertIn("shell command approved and ran: echo pending-approved", res["answer"])

        # Turning it off makes later requests wait again.
        code, off = http_json(
            "POST", base + "/api/settings", token=token, body={"always_approve": False}
        )
        self.assertEqual(code, 200, off)
        _, wait_run_id = self.run_prompt("demo", "SHELL: echo needs-decision")
        rc, wait_data = self.wait_run(wait_run_id)
        self.assertEqual(rc, 6, wait_data)
        req_id = wait_data["approval"]["id"]
        code, approved = http_json(
            "POST", base + f"/api/approvals/{req_id}/approve", token=token, body={}
        )
        self.assertEqual(code, 200, approved)
        rc, wait_data = self.wait_run(wait_run_id)
        self.assertEqual(rc, 0, wait_data)

    def test_41_restart_service_cli_and_web(self) -> None:
        # The service starts the web dashboard; `fh web` prints its URL.
        rc, web_info, out, err = self.env.run_json("web")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(web_info["running"])
        base = self.env.web_base
        token = self.env.web_token
        self.assertEqual(web_info["url"], f"{base}/?token={token}")
        self.assertEqual(web_info["port"], self.env.web_port)
        poll(lambda: _health_ok(base), timeout=8.0)

        rc, first, out, err = self.env.run_json("service", "status")
        self.assertEqual(rc, 0, out + err)
        pid1 = first["pid"]
        self.assertTrue(first["web"]["running"])
        self.assertEqual(first["web"]["port"], self.env.web_port)

        # CLI restart stops the old process and starts a new one with web.
        rc, restarted, out, err = self.env.run_json("service", "restart")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(restarted["restarted"])
        self.assertTrue(restarted["running"])
        self.assertTrue(restarted["web"]["running"])
        self.assertNotEqual(restarted["pid"], pid1)
        rc, status_after, out, err = self.env.run_json("service", "status")
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(status_after["pid"], restarted["pid"])
        self.assertNotEqual(status_after["pid"], pid1)
        poll(lambda: _health_ok(base), timeout=8.0)

        # Web dashboard has the button and the API restarts the service.
        code, html = http_json("GET", base + "/", token=token)
        self.assertEqual(code, 200)
        self.assertIn("st-restart-service", html)
        self.assertIn("Restart service", html)
        self.assertIn("restartService", html)

        code, before = http_json("GET", base + "/api/service", token=token)
        self.assertEqual(code, 200, before)
        pid2 = before["pid"]
        code, result = http_json("POST", base + "/api/service/restart", token=token, body={})
        self.assertEqual(code, 200, result)
        self.assertTrue(result.get("restarting"))

        def restarted_service():
            try:
                status_code, view = http_json("GET", base + "/api/service", token=token, timeout=2.0)
            except Exception:
                return None
            if (
                status_code == 200
                and isinstance(view, dict)
                and view.get("pid") != pid2
                and (view.get("web") or {}).get("running")
            ):
                return view
            return None

        after = poll(restarted_service, timeout=12.0)
        self.assertNotEqual(after["pid"], pid2)
        self.assertTrue(after["web"]["running"])
        poll(lambda: _health_ok(base), timeout=8.0)

        # Stopping the service also stops the website.
        rc, stopped, out, err = self.env.run_json("service", "stop")
        self.assertEqual(rc, 0, out + err)
        poll(lambda: not _health_ok(base), timeout=8.0)

    def test_42_provider_model_dropdowns(self) -> None:
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)
        code, html = http_json("GET", base + "/", token=token)
        self.assertEqual(code, 200)
        select_ids = (
            "ov-run-provider", "ov-run-model", "pj-new-model", "pj-orch-model",
            "pj-agent-provider", "pj-agent-model", "ag-provider", "ag-model",
            "ag-run-provider", "ag-run-model", "sd-provider", "sd-model",
            "st-default-provider", "st-provider-order",
        )
        for select_id in select_ids:
            self.assertIn(f'<select id="{select_id}"', html)
            self.assertNotIn(f'<input id="{select_id}"', html)
        self.assertIn("loadAiOptions", html)
        self.assertIn("fillModelSelect", html)
        self.assertIn("moveProviderOrder", html)
        self.assertIn('<select id="prov-test-mode"', html)
        self.assertIn('value="full"', html)
        self.assertIn("const body = { mode };", html)

        # The dropdowns get their options from the provider and model APIs.
        code, providers = http_json("GET", base + "/api/providers", token=token)
        self.assertEqual(code, 200, providers)
        self.assertIn("kilo", {p["id"] for p in providers["providers"]})
        code, models = http_json("GET", base + "/api/models", token=token)
        self.assertEqual(code, 200, models)
        self.assertIn("kilo", {m["provider"] for m in models["models"]})

    def test_43_project_task_failsafe_retries(self) -> None:
        def orch_reply(body: dict) -> str:
            return json.dumps(
                {
                    "summary": "Failsafe plan",
                    "tasks": [
                        {
                            "title": "Flaky task",
                            "prompt": "FLAKY_TASK",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["flaky.txt"],
                        },
                        {
                            "title": "Dependent task",
                            "prompt": "DEPENDENT_TASK",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["dependent.txt"],
                            "dependsOn": [1],
                        },
                    ],
                }
            )

        orch = MockProvider("orch", models=["orch/model"], responder=orch_reply)
        worker = MockProvider(
            "worker", models=["worker/model"], responder=lambda body: "Task finished."
        )
        backup1 = MockProvider("backup1", models=["backup1/model"])
        backup2 = MockProvider("backup2", models=["backup2/model"])
        self.addCleanup(orch.close)
        self.addCleanup(worker.close)
        self.addCleanup(backup1.close)
        self.addCleanup(backup2.close)
        cfg = mock_config(
            {
                "orch": provider_def(orch, models=("orch/model",)),
                "worker": provider_def(worker, models=("worker/model",)),
                "backup1": provider_def(
                    backup1, models=("backup1/model",), default="backup1/model"
                ),
                "backup2": provider_def(
                    backup2, models=("backup2/model",), default="backup2/model"
                ),
            },
            order=["orch", "worker", "backup1", "backup2"],
        )
        self.use_mock_env(cfg)
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        code, html = http_json("GET", base + "/", token=token)
        self.assertEqual(code, 200)
        self.assertIn("3 different providers", html)

        code, created = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "failsafe-demo", "orchestrator": "orch"},
        )
        self.assertEqual(code, 200, created)
        code, added = http_json(
            "POST",
            base + "/api/projects/failsafe-demo/agents",
            token=token,
            body={
                "name": "coder-1",
                "agent": "freehive",
                "role": "coder",
                "provider": "worker",
                "model": "worker/model",
            },
        )
        self.assertEqual(code, 200, added)

        def start_and_wait(goal: str):
            code, started = http_json(
                "POST",
                base + "/api/projects/failsafe-demo/plan",
                token=token,
                body={"goal": goal},
            )
            self.assertEqual(code, 200, started)
            self.approve_plan_when_ready(base, token, "failsafe-demo", timeout=25.0)

            def plan_done():
                code, data = http_json(
                    "GET", base + "/api/projects/failsafe-demo", token=token
                )
                if code != 200:
                    return None
                plan = data["project"].get("plan") or {}
                return plan if plan.get("status") in ("succeeded", "failed") else None

            return poll(plan_done, timeout=25.0)

        def notifications() -> list[dict]:
            code, data = http_json("GET", base + "/api/notifications", token=token)
            self.assertEqual(code, 200, data)
            return list(data.get("notifications") or [])

        # Worker and backup1 fail; backup2 finishes on the third distinct provider.
        worker.fail_status = 500
        worker.fail_remaining = None
        backup1.fail_status = 500
        backup1.fail_remaining = None
        backup2.fail_status = None
        backup2.fail_remaining = None
        before_chat = {
            "worker": len(worker.chat_requests),
            "backup1": len(backup1.chat_requests),
            "backup2": len(backup2.chat_requests),
            "orch": len(orch.chat_requests),
        }
        plan = start_and_wait("Flaky task plan")
        self.assertEqual(plan["status"], "succeeded", plan)
        tasks = {t["id"]: t for t in plan["tasks"]}
        self.assertEqual(tasks["task_1"]["status"], "succeeded", tasks)
        self.assertEqual(tasks["task_1"].get("retries"), 2, tasks["task_1"])
        self.assertEqual(tasks["task_1"].get("provider"), "backup2", tasks["task_1"])
        self.assertEqual(tasks["task_2"]["status"], "succeeded", tasks)
        self.assertEqual(tasks["task_2"].get("retries"), 2, tasks["task_2"])
        self.assertEqual(len(worker.chat_requests) - before_chat["worker"], 2)
        self.assertEqual(len(backup1.chat_requests) - before_chat["backup1"], 2)
        self.assertEqual(len(backup2.chat_requests) - before_chat["backup2"], 2)
        self.assertEqual(len(orch.chat_requests) - before_chat["orch"], 1)
        self.assertFalse(
            any(n["kind"] == "project_fatal_error" for n in notifications())
        )
        self.assertTrue(
            any(
                n["kind"] == "project_plan_finished" and n["ref"] == "failsafe-demo"
                for n in notifications()
            )
        )

        # All three distinct providers failing fails the task, skips dependents,
        # and sends one fatal alert. The orchestrator provider is not tried.
        backup2.fail_status = 500
        backup2.fail_remaining = None
        before_chat = {
            "worker": len(worker.chat_requests),
            "backup1": len(backup1.chat_requests),
            "backup2": len(backup2.chat_requests),
            "orch": len(orch.chat_requests),
        }
        before_ids = {n["id"] for n in notifications()}
        plan = start_and_wait("Fatal task plan")
        self.assertEqual(plan["status"], "failed", plan)
        self.assertIn("Fatal project error", plan["error"])
        self.assertIn("3 different providers failed", plan["error"])
        tasks = {t["id"]: t for t in plan["tasks"]}
        self.assertEqual(tasks["task_1"]["status"], "failed", tasks)
        self.assertEqual(tasks["task_1"].get("retries"), 2, tasks["task_1"])
        self.assertEqual(tasks["task_1"].get("provider"), "backup2", tasks["task_1"])
        self.assertEqual(tasks["task_2"]["status"], "skipped", tasks)
        self.assertEqual(len(worker.chat_requests) - before_chat["worker"], 1)
        self.assertEqual(len(backup1.chat_requests) - before_chat["backup1"], 1)
        self.assertEqual(len(backup2.chat_requests) - before_chat["backup2"], 1)
        self.assertEqual(len(orch.chat_requests) - before_chat["orch"], 1)
        new_notifications = [n for n in notifications() if n["id"] not in before_ids]
        fatal = [n for n in new_notifications if n["kind"] == "project_fatal_error"]
        self.assertEqual(len(fatal), 1, new_notifications)
        self.assertIn("Fatal project error", fatal[0]["title"])
        self.assertEqual(fatal[0]["level"], "error")
        self.assertEqual(fatal[0]["ref"], "failsafe-demo")
        self.assertIn("task_1", fatal[0]["body"])
        self.assertFalse(
            any(n["kind"] == "project_plan_finished" for n in new_notifications),
            new_notifications,
        )

    def test_45_project_task_retry_continues_prior_context(self) -> None:
        def orch_reply(body: dict) -> str:
            return json.dumps(
                {
                    "summary": "Continuation plan",
                    "tasks": [
                        {
                            "title": "Continue task",
                            "prompt": "CONTINUE_TASK: write progress.txt and finish",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["progress.txt"],
                        }
                    ],
                }
            )

        def last_user(body: dict) -> str:
            messages = body.get("messages") or []
            return next(
                (
                    str(m.get("content") or "")
                    for m in reversed(messages)
                    if m.get("role") == "user"
                ),
                "",
            )

        worker: MockProvider

        def worker_reply(body: dict) -> str:
            messages = body.get("messages") or []
            user_texts = [
                str(m.get("content") or "")
                for m in messages
                if m.get("role") == "user"
            ]
            current = last_user(body)
            if "Continue the work of the previous worker agent" in current:
                return "Continued and finished."
            if "CONTINUE_TASK" in current:
                # Let this attempt change one file, then make the next model
                # call fail so the task retry must continue from that work.
                worker.fail_status = 500
                worker.fail_remaining = 1
                return (
                    '```json\n{"tool": "write_file", "path": "progress.txt", '
                    '"content": "partial work\\n"}\n```'
                )
            if any(text.startswith("TOOL RESULT") for text in user_texts):
                return "Task finished."
            return "Unexpected prompt."

        orch = MockProvider("orch", models=["orch/model"], responder=orch_reply)
        worker = MockProvider("worker", models=["worker/model"], responder=worker_reply)
        backup = MockProvider(
            "backup",
            models=["backup/model"],
            responder=lambda body: "Continued and finished.",
        )
        self.addCleanup(orch.close)
        self.addCleanup(worker.close)
        self.addCleanup(backup.close)
        cfg = mock_config(
            {
                "orch": provider_def(orch, models=("orch/model",)),
                "worker": provider_def(worker, models=("worker/model",)),
                "backup": provider_def(
                    backup, models=("backup/model",), default="backup/model"
                ),
            },
            order=["orch", "worker", "backup"],
        )
        self.use_mock_env(cfg)
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        code, created = http_json(
            "POST",
            base + "/api/projects",
            token=token,
            body={"name": "continue-demo", "orchestrator": "orch"},
        )
        self.assertEqual(code, 200, created)
        project_dir = Path(created["directory"])
        code, added = http_json(
            "POST",
            base + "/api/projects/continue-demo/agents",
            token=token,
            body={
                "name": "coder-1",
                "agent": "freehive",
                "role": "coder",
                "provider": "worker",
                "model": "worker/model",
            },
        )
        self.assertEqual(code, 200, added)
        code, started = http_json(
            "POST",
            base + "/api/projects/continue-demo/plan",
            token=token,
            body={"goal": "Continue the task after a failure."},
        )
        self.assertEqual(code, 200, started)
        self.approve_plan_when_ready(base, token, "continue-demo")

        def plan_done():
            code, data = http_json(
                "GET", base + "/api/projects/continue-demo", token=token
            )
            if code != 200:
                return None
            plan = data["project"].get("plan") or {}
            return data["project"] if plan.get("status") in ("succeeded", "failed") else None

        project = poll(plan_done, timeout=25.0)
        plan = project["plan"]
        self.assertEqual(plan["status"], "succeeded", plan)
        tasks = {t["id"]: t for t in plan["tasks"]}
        task = tasks["task_1"]
        self.assertEqual(task["status"], "succeeded", task)
        self.assertEqual(task.get("retries"), 1, task)
        self.assertNotIn("continuation", task)
        self.assertIn("progress.txt", task.get("changed_files") or [], task)
        self.assertEqual(
            (project_dir / "progress.txt").read_text(encoding="utf-8"),
            "partial work\n",
        )
        self.assertEqual(task.get("provider"), "backup", task)
        self.assertEqual(task.get("model"), "backup/model", task)
        self.assertEqual(len(worker.chat_requests), 2, worker.chat_requests)
        self.assertEqual(len(backup.chat_requests), 1, backup.chat_requests)
        retry_body = backup.chat_requests[0]["body"]
        retry_messages = retry_body.get("messages") or []
        history_text = "\n".join(str(m.get("content") or "") for m in retry_messages)
        self.assertIn("CONTINUE_TASK", history_text)
        self.assertIn("TOOL RESULT", history_text)
        self.assertIn("write_file", history_text)
        retry_prompt = last_user(retry_body)
        self.assertIn("Continue the work of the previous worker agent", retry_prompt)
        self.assertIn("mock failure 500", retry_prompt)
        self.assertIn("progress.txt", retry_prompt)

    def test_44_always_auto_approve_button_persists(self) -> None:
        self.env.start()
        base = self.env.web_base
        token = self.env.web_token
        poll(lambda: _health_ok(base), timeout=8.0)

        code, html = http_json("GET", base + "/", token=token)
        self.assertEqual(code, 200)
        self.assertIn("ap-always-approve", html)
        self.assertIn("Always auto-approve", html)
        self.assertIn("toggleAlwaysAutoApprove", html)
        self.assertIn("st-always-approve", html)
        self.make_instance()

        code, approvals = http_json("GET", base + "/api/approvals", token=token)
        self.assertEqual(code, 200, approvals)
        self.assertFalse(approvals["always_approve"])

        # The Approvals tab button saves the same always_approve preference.
        code, saved = http_json(
            "POST", base + "/api/settings", token=token, body={"always_approve": True}
        )
        self.assertEqual(code, 200, saved)
        self.assertTrue(saved["settings"]["always_approve"])
        cfg_on_disk = json.loads(self.env.config_file.read_text(encoding="utf-8"))
        self.assertTrue(cfg_on_disk["always_approve"])
        code, approvals = http_json("GET", base + "/api/approvals", token=token)
        self.assertEqual(code, 200, approvals)
        self.assertTrue(approvals["always_approve"])

        # The saved preference survives a service restart and still works.
        rc, restarted, out, err = self.env.run_json("service", "restart")
        self.assertEqual(rc, 0, out + err)
        self.assertTrue(restarted.get("restarted"))
        code, settings_after = http_json("GET", base + "/api/settings", token=token)
        self.assertEqual(code, 200, settings_after)
        self.assertTrue(settings_after["settings"]["always_approve"])
        code, approvals_after = http_json("GET", base + "/api/approvals", token=token)
        self.assertEqual(code, 200, approvals_after)
        self.assertTrue(approvals_after["always_approve"])
        # Shell commands always wait for a person, even when always_approve is on.
        _, run_id = self.run_prompt("demo", "SHELL: echo persisted-auto-approved")
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 6, wait_data)
        req_id = wait_data["approval"]["id"]
        code, approved_req = http_json(
            "POST", base + f"/api/approvals/{req_id}/approve", token=token, body={}
        )
        self.assertEqual(code, 200, approved_req)
        rc, wait_data = self.wait_run(run_id)
        self.assertEqual(rc, 0, wait_data)
        rc, result, _, _ = self.env.run_json("result", run_id)
        self.assertEqual(rc, 0)
        self.assertIn(
            "shell command approved and ran: echo persisted-auto-approved",
            result["answer"],
        )

        # Turning it off is saved too.
        code, off = http_json(
            "POST", base + "/api/settings", token=token, body={"always_approve": False}
        )
        self.assertEqual(code, 200, off)
        code, approvals_off = http_json("GET", base + "/api/approvals", token=token)
        self.assertEqual(code, 200, approvals_off)
        self.assertFalse(approvals_off["always_approve"])
        cfg_off = json.loads(self.env.config_file.read_text(encoding="utf-8"))
        self.assertFalse(cfg_off["always_approve"])

    def test_35_tmux_tui_survives_service_restart(self) -> None:
        tmux_exe = shutil.which("tmux")
        if not tmux_exe:
            self.skipTest("tmux is not installed")
        self.env.close()
        sock = Path(tempfile.mkdtemp(prefix="fh-tmux-sock-"))
        tmux_path = str(Path(tmux_exe).parent)
        self.env = Env(
            backend="fake",
            PATH=f"{tmux_path}:{os.environ.get('PATH', '')}",
            TMUX_TMPDIR=str(sock),
            FH_TMUX="1",
        )
        try:
            # A pre-existing tmux server can keep an environment with secrets
            # (and stale HOME/config dirs). New FreeHive panes must not inherit it.
            pre_env = self.env.env({"GROQ_API_KEY": "preexisting-tmux-secret"})
            subprocess.run(
                [tmux_exe, "new-session", "-d", "-s", "fh_preexisting", "sleep 60"],
                env=pre_env,
                capture_output=True,
                text=True,
                check=True,
            )
            self.env.start()
            rc, started, out, err = self.env.run_json(
                "tui", "start", str(self.env.workspace), "--name", "Persist TUI", "--rows", "24", "--cols", "90"
            )
            self.assertEqual(rc, 0, out + err)
            self.assertEqual(started.get("backend"), "tmux")
            self.assertTrue(str(started.get("tmux_session") or "").startswith("fh_"))
            tui_id = started["id"]
            rc, _, out, err = self.env.run_json("tui", "send", tui_id, "persist me", "--enter")
            self.assertEqual(rc, 0, out + err)
            poll(
                lambda: "Freebuff TUI reply: persist me"
                in self.env.run_json("tui", "view", tui_id)[1]["screen"]["text"],
                timeout=10.0,
            )
            server_env = subprocess.run(
                [tmux_exe, "show-environment", "-g"],
                env=self.env.env(),
                capture_output=True,
                text=True,
            ).stdout
            self.assertIn("preexisting-tmux-secret", server_env)
            pane_pid = int(started["pid"])
            descendants: list[int] = []
            stack = [pane_pid]
            while stack:
                current = stack.pop()
                try:
                    children = Path(f"/proc/{current}/task/{current}/children").read_text().split()
                except OSError:
                    children = []
                for child in children:
                    child_pid = int(child)
                    descendants.append(child_pid)
                    stack.append(child_pid)
            tui_envs: list[str] = []
            for pid in descendants:
                try:
                    cmdline = Path(f"/proc/{pid}/cmdline").read_bytes().decode("utf-8", "replace")
                    if "fake_freebuff_tui.py" in cmdline:
                        tui_envs.append(
                            Path(f"/proc/{pid}/environ").read_bytes().decode("utf-8", "replace")
                        )
                except OSError:
                    continue
            self.assertTrue(tui_envs, "could not find the TUI child process environment")
            joined_env = "\n".join(tui_envs)
            self.assertIn(f"HOME={self.env.home}", joined_env)
            self.assertIn(f"FH_FREEBUFF_CONFIG_DIR={self.env.config_dir / 'manicode'}", joined_env)
            self.assertNotIn("preexisting-tmux-secret", joined_env)
            rc, stop, out, err = self.env.run_json("service", "stop")
            self.assertEqual(rc, 0, out + err)
            live = subprocess.run(
                [tmux_exe, "list-sessions", "-F", "#{session_name}"],
                env=self.env.env(),
                capture_output=True,
                text=True,
            )
            self.assertIn(started["tmux_session"], live.stdout)
            self.env.start()
            rc, listed, out, err = self.env.run_json("tui", "list")
            self.assertEqual(rc, 0, out + err)
            self.assertEqual(listed.get("backend"), "tmux")
            restored = [s for s in listed["sessions"] if s["id"] == tui_id]
            self.assertTrue(restored and restored[0]["alive"], listed)
            self.assertEqual(restored[0]["backend"], "tmux")
            rc, viewed, out, err = self.env.run_json("tui", "view", tui_id)
            self.assertEqual(rc, 0, out + err)
            self.assertIn("Freebuff TUI reply: persist me", viewed["screen"]["text"])
            rc, _, out, err = self.env.run_json("tui", "send", tui_id, "after restart", "--enter")
            self.assertEqual(rc, 0, out + err)
            poll(
                lambda: "Freebuff TUI reply: after restart"
                in self.env.run_json("tui", "view", tui_id)[1]["screen"]["text"],
                timeout=10.0,
            )
            rc, closed, out, err = self.env.run_json("tui", "stop", tui_id)
            self.assertEqual(rc, 0, out + err)
            self.assertFalse(closed["session"]["alive"])
            live2 = subprocess.run(
                [tmux_exe, "list-sessions", "-F", "#{session_name}"],
                env=self.env.env(),
                capture_output=True,
                text=True,
            )
            self.assertNotIn(started["tmux_session"], live2.stdout)
        finally:
            try:
                self.env.run("service", "stop", "--json", timeout=10)
            except Exception:
                pass
            subprocess.run(
                [tmux_exe, "kill-server"], env=self.env.env(), capture_output=True, text=True
            )
            shutil.rmtree(sock, ignore_errors=True)

    def test_37_tui_long_prompts_attachments_and_completion_failsafes(self) -> None:
        self.env.start()
        # Freebuff stores long prompts as text attachments (empty content).
        long_prompt = "ATTACH_PROMPT LARGE_ANSWER " + ("large request detail " * 180) + "end marker"
        rc, deleg, out, err = self.env.run_json(
            "delegate", "--agent", "freebuff-tui", long_prompt
        )
        self.assertEqual(rc, 0, out + err)
        self.assertEqual(deleg["provider"], "freebuff-tui")
        self.assertIn("LARGE ANSWER START", deleg["answer"])
        self.assertIn("LARGE ANSWER END", deleg["answer"])
        self.assertGreater(len(deleg["answer"]), 20000)

        # A stored prompt with no text at all still resolves via the new-message
        # fallback in its new chat log.
        rc, opaque, out, err = self.env.run_json(
            "delegate", "--agent", "freebuff-tui", "OPAQUE_PROMPT first user turn"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Freebuff TUI reply: OPAQUE_PROMPT first user turn", opaque["answer"])

        # An empty completed assistant turn (tools only) and an automatic
        # "continue" turn must not stop the answer from being found.
        rc, cont, out, err = self.env.run_json(
            "delegate", "--agent", "freebuff-tui", "ATTACH_PROMPT EMPTY_THEN_CONTINUE"
        )
        self.assertEqual(rc, 0, out + err)
        self.assertIn("Final answer after continue for EMPTY_THEN_CONTINUE.", cont["answer"])

        # Direct checks for chat-log parsing failsafes.
        if str(ROOT) not in sys.path:
            sys.path.insert(0, str(ROOT))
        from unittest import mock
        from freehive import tui as tui_mod

        cfg = self.env.tmp / "tui-unit-cfg"
        prompt = "Plan this big request " + ("with details " * 220)

        with mock.patch.dict(os.environ, {"FH_FREEBUFF_CONFIG_DIR": str(cfg / "manicode")}):

            def make_task(case: str, messages: list[dict], task_prompt: str = prompt):
                ws = self.env.tmp / f"tui-unit-{case}"
                ws.mkdir()
                chat_dir = cfg / "manicode" / "projects" / ws.name / "chats" / "001"
                chat_dir.mkdir(parents=True)
                (chat_dir / "chat-messages.json").write_text(
                    json.dumps(messages, ensure_ascii=False), encoding="utf-8"
                )
                return tui_mod.FreebuffTuiTask(manager=None, cwd=str(ws), prompt=task_prompt)  # type: ignore[arg-type]

            def assistant(msg_id: str, text: str) -> dict:
                return {
                    "id": msg_id,
                    "variant": "ai",
                    "isComplete": True,
                    "blocks": [{"type": "text", "textType": "text", "content": text}],
                    "timestamp": "01:00 AM",
                }

            # Long prompt stored only as a text attachment.
            attach_task = make_task(
                "attach",
                [
                    {
                        "id": "u1",
                        "variant": "user",
                        "content": "",
                        "textAttachments": [{"id": "a1", "content": prompt}],
                        "timestamp": "01:00 AM",
                    },
                    assistant("a1", "attachment answer"),
                ],
            )
            data, done = attach_task._find_progress()
            self.assertIsNotNone(data)
            self.assertIsNotNone(done)
            self.assertEqual(done["text"], "attachment answer")

            # Whitespace/wrapping differences in the stored prompt.
            wrap_task = make_task(
                "wrap",
                [
                    {
                        "id": "u2",
                        "variant": "user",
                        "content": prompt.replace(" ", "\n"),
                        "timestamp": "01:00 AM",
                    },
                    assistant("a2", "wrapped answer"),
                ],
            )
            data, done = wrap_task._find_progress()
            self.assertIsNotNone(done)
            self.assertEqual(done["text"], "wrapped answer")

            # Unknown prompt schema: new chat log has a user turn but no text.
            opaque_task = make_task(
                "opaque",
                [
                    {"id": "u3", "variant": "user", "content": "", "timestamp": "01:00 AM"},
                    assistant("a3", "fallback answer"),
                ],
            )
            data, done = opaque_task._find_progress()
            self.assertIsNotNone(done)
            self.assertEqual(done["text"], "fallback answer")

            # An interrupted completed turn and a later "continue" turn: keep
            # scanning until a real final answer appears.
            continue_task = make_task(
                "continue",
                [
                    {"id": "u4", "variant": "user", "content": prompt, "timestamp": "01:00 AM"},
                    assistant("a4", "[response interrupted]"),
                    {"id": "u5", "variant": "user", "content": "continue", "timestamp": "01:01 AM"},
                    assistant("a5", "final after continue"),
                ],
            )
            data, done = continue_task._find_progress()
            self.assertIsNotNone(done)
            self.assertEqual(done["text"], "final after continue")

            # Final-scan failsafe: a new chat log with only a completed answer
            # is accepted just before a task ends, but not during normal polling.
            orphan_task = make_task("orphan", [assistant("a6", "orphan answer")])
            self.assertEqual(orphan_task._find_progress(), (None, None))
            data, done = orphan_task._find_progress(final=True)
            self.assertIsNotNone(data)
            self.assertIsNotNone(done)
            self.assertEqual(done["text"], "orphan answer")


# ---------------------------------------------------------------------------
# Local mock OpenAI-compatible provider
# ---------------------------------------------------------------------------


class MockProvider:
    def __init__(self, name: str, *, models: list[str] | None = None, responder=None) -> None:
        self.name = name
        self.requests: list[dict] = []
        self.get_requests: list[dict] = []
        self.models = list(models or ["mock/model"])
        self.model_details: dict[str, dict] = {}
        self.response_headers: dict[str, str] = {}
        self.quota_payload: dict | None = None
        self.responder = responder
        self.mode = "normal"
        self.fail_status: int | None = None
        self.fail_remaining: int | None = None
        self.fail_headers: dict[str, str] = {}
        self.fail_auth: dict[str, int] = {}
        self.delay = 0.0
        outer = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args) -> None:  # silence test output
                pass

            def _send(self, status: int, payload: dict, headers: dict[str, str] | None = None) -> None:
                data = json.dumps(payload).encode("utf-8")
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                for key, value in (headers or {}).items():
                    self.send_header(key, value)
                self.end_headers()
                try:
                    self.wfile.write(data)
                except (BrokenPipeError, ConnectionResetError):
                    pass

            def do_GET(self) -> None:
                outer.get_requests.append({"path": self.path, "auth": self.headers.get("Authorization")})
                if outer.mode == "unauthorized":
                    self._send(401, {"error": {"message": "invalid api key"}})
                    return
                auth_header = self.headers.get("Authorization") or ""
                if auth_header in outer.fail_auth:
                    self._send(outer.fail_auth[auth_header], {"error": {"message": "mock account failure"}})
                    return
                if self.path == "/v1/models":
                    items = []
                    for m in outer.models:
                        item = {"id": m, "object": "model"}
                        item.update(outer.model_details.get(m, {}))
                        items.append(item)
                    self._send(200, {"object": "list", "data": items})
                    return
                if self.path == "/v1/key" and outer.quota_payload is not None:
                    self._send(200, outer.quota_payload)
                    return
                self._send(404, {"error": {"message": "not found"}})

            def do_POST(self) -> None:
                length = int(self.headers.get("Content-Length") or 0)
                raw = self.rfile.read(length).decode("utf-8")
                body = json.loads(raw) if raw else {}
                outer.requests.append(
                    {
                        "path": self.path,
                        "auth": self.headers.get("Authorization"),
                        "body": body,
                    }
                )
                if outer.delay:
                    time.sleep(outer.delay)
                if outer.mode == "unauthorized":
                    self._send(401, {"error": {"message": "invalid api key"}})
                    return
                auth_header = self.headers.get("Authorization") or ""
                if auth_header in outer.fail_auth:
                    self._send(outer.fail_auth[auth_header], {"error": {"message": "mock account failure"}})
                    return
                fail_status = outer.fail_status
                if fail_status is not None:
                    if outer.fail_remaining is None:
                        should_fail = True
                    else:
                        should_fail = outer.fail_remaining > 0
                        if should_fail:
                            outer.fail_remaining -= 1
                    if should_fail:
                        self._send(
                            fail_status,
                            {"error": {"message": f"mock failure {fail_status}"}},
                            outer.fail_headers,
                        )
                        return
                if outer.mode == "empty":
                    self._send(200, {"choices": [{"message": {"role": "assistant", "content": ""}}]})
                    return
                if self.path != "/v1/chat/completions":
                    self._send(404, {"error": {"message": "unknown path"}})
                    return
                if outer.responder is not None:
                    reply = outer.responder(body)
                else:
                    messages = body.get("messages") or []
                    prompt = ""
                    for message in reversed(messages):
                        if message.get("role") == "user":
                            prompt = str(message.get("content") or "")
                            break
                    reply = f"Mock answer from {outer.name}: {prompt[:120]}"
                self._send(
                    200,
                    {
                        "id": "mock-completion",
                        "object": "chat.completion",
                        "choices": [
                            {
                                "index": 0,
                                "message": {"role": "assistant", "content": reply},
                                "finish_reason": "stop",
                            }
                        ],
                        "usage": {"prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15},
                    },
                    outer.response_headers,
                )

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    @property
    def chat_requests(self) -> list[dict]:
        return [r for r in self.requests if r["path"] == "/v1/chat/completions"]

    def fail_with(self, status: int | None, *, headers: dict[str, str] | None = None) -> None:
        self.fail_status = status
        self.fail_remaining = None
        self.fail_headers = dict(headers or {})

    def close(self) -> None:
        try:
            self.server.shutdown()
            self.server.server_close()
        except Exception:
            pass


def coding_reply(body: dict) -> str:
    messages = body.get("messages") or []
    user_prompts = [
        m.get("content", "")
        for m in messages
        if m.get("role") == "user" and not str(m.get("content", "")).startswith("TOOL RESULT")
    ]
    prompt = user_prompts[-1] if user_prompts else ""
    tool_results = [
        m.get("content", "")
        for m in messages
        if m.get("role") == "user" and str(m.get("content", "")).startswith("TOOL RESULT")
    ]
    if "FIRST_TASK" in prompt:
        if len(tool_results) == 0:
            return (
                "I will create the file and read it back.\n"
                "```json\n"
                '[{"tool": "write_file", "path": "hello.txt", "content": "hi from free tier\\n"}, '
                '{"tool": "read_file", "path": "hello.txt"}]\n'
                "```"
            )
        if len(tool_results) == 1:
            return '```json\n{"tool": "shell", "command": "echo shell-ok && pwd"}\n```'
        return "All done: wrote hello.txt and ran the shell command."
    if "OUTSIDE_TASK" in prompt:
        if len(tool_results) == 0:
            return '```json\n{"tool": "write_file", "path": "../outside.txt", "content": "nope"}\n```'
        return "Outside write handled: denied" if "Denied" in tool_results[-1] else "Outside write handled: allowed"
    if "SECOND_TASK" in prompt:
        first_present = "FIRST_TASK" in json.dumps(messages)
        return f"Follow-up ok; earlier turns={len(user_prompts)}; first_prompt_present={first_present}"
    return "Nothing to do."


def subagent_main_reply(body: dict) -> str:
    messages = body.get("messages") or []
    has_tool_result = any(
        m.get("role") == "user" and str(m.get("content", "")).startswith("TOOL RESULT") for m in messages
    )
    if not has_tool_result:
        return (
            "Let me ask a reviewer subagent.\n"
            "```json\n"
            '{"tool": "subagent", "role": "reviewer", "provider": "p2", "prompt": "Review foo for bugs."}\n'
            "```"
        )
    return "Main finished using the reviewer."


if __name__ == "__main__":
    unittest.main(verbosity=2)
