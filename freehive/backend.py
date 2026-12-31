"""Backend adapters used by the FreeHive service.

All implementations share one newline-delimited JSON protocol:

* ``NodeBridge``: runs ``adapter/agent.mjs`` in a Node.js child process. It
  speaks to OpenAI-compatible free providers, applies workspace permissions,
  and can call other free providers as subagents.
* ``FakeBridge``: deterministic in-process backend for tests and demos
  without credentials or network access (``FH_BACKEND=fake``).
* ``TuiBridge``: drives the Freebuff TUI in a PTY as the coding agent.

Bridge -> service messages::

    {"type": "event", "event": {...}}
    {"type": "approval_request", "id", "kind", "summary", "detail"}
    {"type": "result", "status", "answer", "error", "output", "provider",
     "model", "state_written", "changed_files"}

Service -> bridge messages::

    {"type": "start", "workspace", "prompt", "sessionId", "runId", "stateIn",
     "stateOut", "targets", "fallback", "subagentTargets", "roles"}
    {"type": "approval_response", "id", "approved"}
    {"type": "cancel"}
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import os
import re
import secrets
import signal
import time
from collections import deque
from pathlib import Path
from typing import Any, AsyncIterator, Callable

from .common import MAX_LINE, adapter_dir, redact
from .tui import DEFAULT_COLS, DEFAULT_ROWS, FreebuffTuiTask, freebuff_turns_from_state


class NodeBridge:
    """A Node.js child process that runs ``adapter/agent.mjs``."""

    def __init__(
        self,
        *,
        run_id: str,
        session_id: str,
        workspace: str,
        prompt: str,
        model: str | None,
        provider: str | None,
        state_in: str,
        state_out: str,
        targets: list[dict[str, Any]],
        fallback: bool = False,
        subagent_targets: list[dict[str, Any]] | None = None,
        roles: dict[str, Any] | None = None,
        log: Callable[..., None] | None = None,
        redact_keys: list[str] | None = None,
        script: str = "agent.mjs",
        extra_system: str = "",
        save_on_failure: bool = False,
    ) -> None:
        self.run_id = run_id
        self.session_id = session_id
        self.workspace = workspace
        self.prompt = prompt
        self.model = model
        self.provider = provider
        self.state_in = state_in
        self.state_out = state_out
        self.targets = targets
        self.fallback = fallback
        self.subagent_targets = subagent_targets or []
        self.roles = roles or {}
        self.log = log
        self.redact_keys = [k for k in (redact_keys or []) if k]
        self.script = script
        self.extra_system = extra_system
        self.save_on_failure = bool(save_on_failure)
        self.adapter_dir = adapter_dir()
        self.node = os.environ.get("FH_NODE") or "node"
        self.proc: asyncio.subprocess.Process | None = None
        self._stderr_task: asyncio.Task[None] | None = None
        self._stderr_tail: deque[str] = deque(maxlen=40)

    @staticmethod
    def _child_env() -> dict[str, str]:
        env = dict(os.environ)
        # Credentials travel only in the start message, never in the environment.
        for name in list(env):
            if (name.endswith("_API_KEY") or name.endswith("_TOKEN")) and (
                name.startswith(
                    (
                        "FH_",
                        "FREEHIVE_",
                        "KILO_",
                        "GROQ_",
                        "ZAI_",
                        "QWEN_",
                        "OPENROUTER_",
                        "STENCIL_",
                        "GEMINI_",
                        "GOOGLE_",
                        "COHERE_",
                        "NVIDIA_",
                        "CLOUDFLARE_",
                        "SEA_LION_",
                        "TYPHOON_",
                        "OPENTYPHOON_",
                        "FREEINFERENCE_",
                        "OVHCLOUD_",
                        "MIXLAYER_",
                        "POLLINATIONS_",
                        "AI_HORDE_",
                        "DATABRICKS_",
                        "NOVAI_",
                        "AMP_",
                        "OLLAMA_",
                        "FREEBUFF_",
                    )
                )
            ):
                env.pop(name, None)
        return env

    async def start(self) -> None:
        bridge_path = self.adapter_dir / self.script
        if not bridge_path.is_file():
            raise RuntimeError(f"FreeHive adapter is missing: {bridge_path}")
        try:
            self.proc = await asyncio.create_subprocess_exec(
                self.node,
                str(bridge_path),
                cwd=str(self.adapter_dir),
                stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                env=self._child_env(),
                start_new_session=True,
                limit=MAX_LINE,
            )
        except FileNotFoundError as exc:
            raise RuntimeError("Node.js was not found (required for the FreeHive agent adapter)") from exc
        self._stderr_task = asyncio.create_task(self._read_stderr())
        self.send(
            {
                "type": "start",
                "workspace": self.workspace,
                "prompt": self.prompt,
                "provider": self.provider,
                "model": self.model,
                "sessionId": self.session_id,
                "runId": self.run_id,
                "stateIn": self.state_in,
                "stateOut": self.state_out,
                "targets": self.targets,
                "fallback": bool(self.fallback),
                "subagentTargets": self.subagent_targets,
                "roles": self.roles,
                "system": self.extra_system,
                "saveOnFailure": self.save_on_failure,
            }
        )

    def send(self, message: dict[str, Any]) -> None:
        proc = self.proc
        if proc is None or proc.stdin is None or proc.stdin.is_closing():
            return
        try:
            data = (json.dumps(message, ensure_ascii=False) + "\n").encode("utf-8")
            proc.stdin.write(data)
        except Exception:
            pass

    async def _read_stderr(self) -> None:
        proc = self.proc
        if proc is None or proc.stderr is None:
            return
        try:
            while True:
                line = await proc.stderr.readline()
                if not line:
                    break
                text = redact(line.decode("utf-8", "replace").rstrip(), self.redact_keys) or ""
                if not text:
                    continue
                self._stderr_tail.append(text)
                if self.log is not None and len(self._stderr_tail) <= 100:
                    self.log.info("adapter[%s]: %s", self.run_id, text)
        except asyncio.CancelledError:
            raise
        except Exception:
            pass

    async def messages(self) -> AsyncIterator[dict[str, Any]]:
        proc = self.proc
        if proc is None or proc.stdout is None:
            return
        while True:
            try:
                line = await proc.stdout.readline()
            except (ValueError, asyncio.LimitOverrunError) as exc:
                yield {
                    "type": "result",
                    "status": "failed",
                    "error": f"Adapter sent an oversized or invalid message: {exc}",
                }
                return
            if not line:
                break
            text = line.strip()
            if not text:
                continue
            try:
                msg = json.loads(text)
            except Exception:
                if self.log is not None:
                    self.log.warning("adapter[%s]: non-JSON output: %s", self.run_id, text[:200])
                continue
            if isinstance(msg, dict):
                yield msg

    def stderr_tail(self) -> str:
        return redact("\n".join(self._stderr_tail), self.redact_keys) or ""

    async def force_close(self, grace: float = 0.5) -> None:
        proc = self.proc
        if proc is not None:
            with contextlib.suppress(Exception):
                if proc.stdin is not None and not proc.stdin.is_closing():
                    proc.stdin.close()
            if proc.returncode is None:
                try:
                    os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
                except (ProcessLookupError, PermissionError, OSError):
                    with contextlib.suppress(Exception):
                        proc.terminate()
                try:
                    await asyncio.wait_for(proc.wait(), timeout=grace)
                except (asyncio.TimeoutError, TimeoutError):
                    try:
                        os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
                    except (ProcessLookupError, PermissionError, OSError):
                        with contextlib.suppress(Exception):
                            proc.kill()
                    with contextlib.suppress(Exception):
                        await asyncio.wait_for(proc.wait(), timeout=1.0)
        task = self._stderr_task
        if task is not None and not task.done():
            task.cancel()
            with contextlib.suppress(BaseException):
                await task


class _FakeCancelled(Exception):
    pass


class FakeBridge:
    """Deterministic in-process backend for tests and demos.

    Prompt markers:
      ``SHELL: <command>``  requests shell approval, then reports the result.
      ``WRITE: <path>``     emits a write_file tool call and writes inside the workspace.
    Follow-up prompts see the earlier context (the fake counts prior turns).
    """

    def __init__(
        self,
        *,
        run_id: str,
        session_id: str,
        workspace: str,
        prompt: str,
        provider: str | None,
        model: str | None,
        state_in: str,
        state_out: str,
        delay: float = 0.25,
    ) -> None:
        self.run_id = run_id
        self.session_id = session_id
        self.workspace = workspace
        self.prompt = prompt
        self.provider = provider
        self.model = model
        self.state_in = state_in
        self.state_out = state_out
        self.delay = max(0.0, delay)
        self.queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self.task: asyncio.Task[None] | None = None
        self.pending: dict[str, asyncio.Future[Any]] = {}
        self.cancelled = False
        self.cancel_requested = False

    async def start(self) -> None:
        self.task = asyncio.create_task(self._run())

    def send(self, message: dict[str, Any]) -> None:
        mtype = message.get("type")
        if mtype == "cancel":
            self.cancel_requested = True
            for fut in list(self.pending.values()):
                if not fut.done():
                    fut.set_result("cancelled")
        elif mtype == "approval_response":
            fut = self.pending.pop(str(message.get("id")), None)
            if fut is not None and not fut.done():
                fut.set_result(bool(message.get("approved")))

    async def force_close(self, grace: float = 0.2) -> None:
        self.cancelled = True
        for fut in list(self.pending.values()):
            if not fut.done():
                fut.set_result("cancelled")
        task = self.task
        if task is not None and not task.done():
            task.cancel()
            with contextlib.suppress(BaseException):
                await task

    async def messages(self) -> AsyncIterator[dict[str, Any]]:
        while True:
            msg = await self.queue.get()
            yield msg
            if msg.get("type") == "result":
                break

    # -- simulation --------------------------------------------------------

    def _emit(self, event: dict[str, Any]) -> None:
        self.queue.put_nowait({"type": "event", "event": event})

    def _result(self, **fields: Any) -> None:
        payload = {
            "type": "result",
            "status": "failed",
            "answer": "",
            "error": None,
            "output": None,
            "provider": self.provider,
            "model": self.model,
            "state_written": False,
            "changed_files": [],
        }
        payload.update(fields)
        self.queue.put_nowait(payload)

    async def _sleep_check(self, seconds: float) -> None:
        end = time.time() + seconds
        while True:
            if self.cancelled or self.cancel_requested:
                raise _FakeCancelled()
            remaining = end - time.time()
            if remaining <= 0:
                break
            await asyncio.sleep(min(0.03, remaining))

    async def _wait_approval(self, req_id: str, kind: str, summary: str, detail: dict[str, Any]) -> Any:
        fut: asyncio.Future[Any] = asyncio.get_running_loop().create_future()
        self.pending[req_id] = fut
        self.queue.put_nowait(
            {"type": "approval_request", "id": req_id, "kind": kind, "summary": summary, "detail": detail}
        )
        try:
            return await fut
        finally:
            self.pending.pop(req_id, None)

    async def _run(self) -> None:
        try:
            prev: dict[str, Any] | None = None
            if self.state_in and os.path.exists(self.state_in):
                try:
                    loaded = json.loads(Path(self.state_in).read_text(encoding="utf-8"))
                    if isinstance(loaded, dict):
                        prev = loaded
                except Exception:
                    prev = None
            count = int((prev or {}).get("count", 0)) + 1
            history = list((prev or {}).get("history", []))
            prompt = self.prompt

            self._emit(
                {
                    "type": "start",
                    "agentId": "main",
                    "provider": self.provider,
                    "model": self.model,
                    "messageHistoryLength": len(history),
                }
            )
            await self._sleep_check(self.delay)
            self._emit({"type": "text", "text": f"Fake agent received: {prompt}"})

            notes: list[str] = []
            changed: list[str] = []

            shell_match = re.search(r"SHELL:\s*(.+)", prompt)
            if shell_match:
                command = shell_match.group(1).strip()
                req_id = "req_" + secrets.token_hex(4)
                call_id = "call_" + secrets.token_hex(3)
                decision = await self._wait_approval(
                    req_id,
                    "shell",
                    f"Run shell command in {self.workspace}: {command}",
                    {"command": command, "cwd": self.workspace},
                )
                if decision == "cancelled" or self.cancelled:
                    raise _FakeCancelled()
                self._emit(
                    {
                        "type": "tool_call",
                        "toolCallId": call_id,
                        "toolName": "run_terminal_command",
                        "input": {"command": command, "mode": "assistant"},
                    }
                )
                if decision:
                    self._emit(
                        {
                            "type": "tool_result",
                            "toolCallId": call_id,
                            "toolName": "run_terminal_command",
                            "output": [
                                {
                                    "type": "json",
                                    "value": {
                                        "command": command,
                                        "stdout": f"fake output for: {command}\n",
                                        "exitCode": 0,
                                    },
                                }
                            ],
                        }
                    )
                    notes.append(f"shell command approved and ran: {command}")
                else:
                    self._emit(
                        {
                            "type": "tool_result",
                            "toolCallId": call_id,
                            "toolName": "run_terminal_command",
                            "output": [{"type": "json", "value": {"errorMessage": "Command denied by user."}}],
                        }
                    )
                    notes.append("shell command denied")

            for match in re.finditer(r"WRITE:\s*(\S+)", prompt):
                rel = match.group(1)
                call_id = "call_" + secrets.token_hex(3)
                content = f"fake content for {rel}\n"
                self._emit(
                    {
                        "type": "tool_call",
                        "toolCallId": call_id,
                        "toolName": "write_file",
                        "input": {"type": "file", "path": rel, "content": content},
                    }
                )
                try:
                    ws = Path(self.workspace).resolve()
                    target = (ws / rel).resolve()
                    if target == ws or ws in target.parents:
                        target.parent.mkdir(parents=True, exist_ok=True)
                        target.write_text(content, encoding="utf-8")
                        changed.append(rel)
                        self._emit(
                            {
                                "type": "tool_result",
                                "toolCallId": call_id,
                                "toolName": "write_file",
                                "output": [{"type": "json", "value": {"file": rel, "message": "Created new file"}}],
                            }
                        )
                        notes.append(f"wrote {rel}")
                    else:
                        self._emit(
                            {
                                "type": "tool_result",
                                "toolCallId": call_id,
                                "toolName": "write_file",
                                "output": [
                                    {"type": "json", "value": {"errorMessage": "Path is outside the workspace"}}
                                ],
                            }
                        )
                except Exception as exc:
                    self._emit(
                        {
                            "type": "tool_result",
                            "toolCallId": call_id,
                            "toolName": "write_file",
                            "output": [{"type": "json", "value": {"errorMessage": str(exc)}}],
                        }
                    )

            await self._sleep_check(self.delay)
            if self.cancelled or self.cancel_requested:
                raise _FakeCancelled()

            history.append(prompt)
            answer = f"Fake response #{count}: {prompt}"
            if notes:
                answer += " (" + "; ".join(notes) + ")"
            self._emit({"type": "text", "text": answer})
            self._emit({"type": "finish", "totalCost": 1.0})

            if self.state_out:
                Path(self.state_out).write_text(
                    json.dumps({"count": count, "history": history}, ensure_ascii=False), encoding="utf-8"
                )
                with contextlib.suppress(OSError):
                    os.chmod(self.state_out, 0o600)
            self._result(
                status="succeeded",
                answer=answer,
                error=None,
                output={
                    "type": "lastMessage",
                    "value": [{"role": "assistant", "content": [{"type": "text", "text": answer}]}],
                },
                state_written=True,
                changed_files=changed,
            )
        except _FakeCancelled:
            self._result(
                status="cancelled",
                answer="",
                error="Run cancelled by user.",
                output={"type": "error", "message": "Run cancelled by user."},
            )
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # pragma: no cover - defensive
            self._result(
                status="failed",
                answer="",
                error=f"Fake backend error: {exc}",
                output={"type": "error", "message": str(exc)},
            )


class TuiBridge:
    """Backend that uses the Freebuff TUI, running in the workspace, as the agent.

    It shares the same message protocol as the Node and fake bridges. Events
    include ``tui_session`` (the live TUI session ID), ``tool_call`` /
    ``tool_result`` blocks from the Freebuff chat log, ``model_call`` and the
    final ``text`` answer.
    """

    def __init__(
        self,
        *,
        run_id: str,
        session_id: str,
        instance: str,
        workspace: str,
        prompt: str,
        state_in: str,
        state_out: str,
        tui_manager: Any,
        timeout: float = 1800.0,
        rows: int = DEFAULT_ROWS,
        cols: int = DEFAULT_COLS,
        log: Callable[..., None] | None = None,
    ) -> None:
        self.run_id = run_id
        self.session_id = session_id
        self.instance = instance
        self.workspace = workspace
        self.prompt = prompt
        self.state_in = state_in
        self.state_out = state_out
        self.tui_manager = tui_manager
        self.timeout = float(timeout)
        self.rows = rows
        self.cols = cols
        self.log = log
        self.redact_keys: list[str] = []
        self.queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self.task: asyncio.Task[None] | None = None
        self.tui_task: FreebuffTuiTask | None = None
        self.cancel_requested = False

    async def start(self) -> None:
        self.task = asyncio.create_task(self._run())

    def send(self, message: dict[str, Any]) -> None:
        if message.get("type") == "cancel":
            self.cancel_requested = True
            tui_task = self.tui_task
            if tui_task is not None and tui_task.session is not None:
                with contextlib.suppress(Exception):
                    # Close the TUI promptly so its loop stops waiting.
                    tui_task.session.close(grace=0.2)

    async def messages(self) -> AsyncIterator[dict[str, Any]]:
        while True:
            msg = await self.queue.get()
            yield msg
            if msg.get("type") == "result":
                break

    def stderr_tail(self) -> str:
        return ""

    async def _run(self) -> None:
        history = freebuff_turns_from_state(self.state_in)
        task = FreebuffTuiTask(
            self.tui_manager,
            cwd=self.workspace,
            prompt=self.prompt,
            rows=self.rows,
            cols=self.cols,
            name=f"FreeHive run {self.run_id}",
            origin="run",
            run_id=self.run_id,
            session_id=self.session_id,
            instance=self.instance,
            history=history,
            log=self.log,
        )
        self.tui_task = task

        async def on_event(etype: str, data: dict[str, Any]) -> None:
            event = {"type": etype}
            event.update(data)
            self.queue.put_nowait({"type": "event", "event": event})

        try:
            result = await task.run(
                timeout=self.timeout,
                on_event=on_event,
                cancel_check=lambda: self.cancel_requested,
            )
        except asyncio.CancelledError:
            raise
        except Exception as exc:  # pragma: no cover - defensive
            result = {
                "status": "failed",
                "error": f"Freebuff TUI bridge error: {exc}",
                "answer": "",
                "changed_files": [],
            }
        status = str(result.get("status") or "failed")
        if status == "timeout":
            status = "failed"
        if status not in ("succeeded", "failed", "cancelled"):
            status = "failed"
        if self.cancel_requested:
            status = "cancelled"
        answer = str(result.get("answer") or "") if status == "succeeded" else ""
        error = result.get("error")
        if self.cancel_requested:
            error = error or "Run cancelled by user."
        state_written = False
        if status == "succeeded" and self.state_out:
            turns = list(history) + [{"prompt": self.prompt, "answer": answer}]
            turns = turns[-12:]
            try:
                Path(self.state_out).write_text(
                    json.dumps({"turns": turns}, ensure_ascii=False), encoding="utf-8"
                )
                with contextlib.suppress(OSError):
                    os.chmod(self.state_out, 0o600)
                state_written = True
            except Exception as exc:  # pragma: no cover - defensive
                if self.log is not None:
                    self.log.warning("could not save TUI state for %s: %s", self.run_id, exc)
        if status == "succeeded":
            output: Any = {
                "type": "lastMessage",
                "value": [{"role": "assistant", "content": [{"type": "text", "text": answer}]}],
            }
        else:
            output = {"type": "error", "message": error or status}
        self.queue.put_nowait(
            {
                "type": "result",
                "status": status,
                "answer": answer,
                "error": error,
                "output": output,
                "provider": "freebuff-tui",
                "model": "freebuff-tui",
                "state_written": state_written,
                "changed_files": list(result.get("changed_files") or []),
                "tui_id": result.get("tui_id"),
            }
        )

    async def force_close(self, grace: float = 0.5) -> None:
        self.cancel_requested = True
        tui_task = self.tui_task
        if tui_task is not None:
            with contextlib.suppress(Exception):
                await tui_task.cancel()
        task = self.task
        if task is not None and not task.done():
            task.cancel()
            with contextlib.suppress(BaseException):
                await task
