"""External CLI/TUI agent integrations for FreeHive.

This module adds three coding agents that run outside the Node provider
adapter:

* ``omp`` - the installed oh-my-pi coding agent, run headless in JSON event
  mode. FreeHive-managed provider keys are passed to omp as environment
  variables, and an optional model can be selected with ``--model``.
* ``amp`` - the Amp CLI in execute mode (``amp -x``) with an optional
  ``AMP_API_KEY`` token managed through the credential store.
* ``interpreter`` - the Open Interpreter CLI (``interpreter exec``) using
  FreeHive-managed provider keys.

It also holds the metadata for all agents (including the built-in FreeHive
adapter and the Freebuff TUI) and the extra credential target for Amp.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import os
import shutil
import signal
import time
from collections import deque
from pathlib import Path
from typing import Any, Awaitable, Callable

from . import keychain
from .common import MAX_LINE, SUBAGENT_ROLES, dedupe, preview, scrub_secret_env

AGENT_IDS = ("freehive", "freebuff-tui", "omp", "amp", "interpreter")
CLI_AGENT_IDS = ("omp", "amp", "interpreter")
NON_FREEHIVE_AGENTS = ("freebuff-tui",) + CLI_AGENT_IDS

# Extra credentials that are not LLM API providers but are needed by agents.
AGENT_CREDENTIALS: dict[str, dict[str, Any]] = {
    "amp": {
        "label": "Amp (ampcode.com)",
        "api_key_env": ["AMP_API_KEY"],
        "key_url": "https://ampcode.com/settings/security#access-token",
        "notes": "Access token starting with sgamp_ for the Amp CLI. Amp Free mode is selected inside Amp.",
    },
}

AGENT_META: dict[str, dict[str, Any]] = {
    "freehive": {
        "label": "FreeHive coding agent",
        "kind": "adapter",
        "description": "Runs the FreeHive Node adapter over ready free providers.",
        "allows_model": True,
        "credential": None,
    },
    "freebuff-tui": {
        "label": "Freebuff TUI",
        "kind": "agentic",
        "binary_env": "FH_FREEBUFF_BIN",
        "binary_default": "freebuff",
        "description": "Agentic provider: drives the installed Freebuff TUI in a workspace and reads its chat log for the answer. Needs no API key.",
        "allows_model": False,
        "keyless": True,
        "credential": None,
    },
    "omp": {
        "label": "omp CLI/TUI",
        "kind": "cli",
        "binary_env": "FH_OMP_BIN",
        "binary_default": "omp",
        "description": (
            "Runs the installed omp coding agent headless (JSON events) and passes "
            "FreeHive-managed provider keys to it. Optional --model selects an omp "
            "model, for example stencil/meta/muse-glimmer-1.5."
        ),
        "allows_model": True,
        "credential": None,
    },
    "amp": {
        "label": "Amp CLI/TUI",
        "kind": "cli",
        "binary_env": "FH_AMP_BIN",
        "binary_default": "amp",
        "description": (
            "Runs the installed Amp CLI in execute mode (amp -x). Uses AMP_API_KEY "
            "from the credential store or an existing amp login. Configure Amp Free "
            "mode inside Amp."
        ),
        "allows_model": False,
        "credential": "amp",
    },
    "interpreter": {
        "label": "Open Interpreter CLI",
        "kind": "cli",
        "binary_env": "FH_INTERPRETER_BIN",
        "binary_default": "interpreter",
        "fallback_binaries": ["i"],
        "description": (
            "Runs the installed Open Interpreter CLI headless (interpreter exec) "
            "with FreeHive-managed provider keys."
        ),
        "allows_model": False,
        "credential": None,
    },
}


# Installed agents that are also exposed as keyless ("agentic") providers in
# provider listings, auth status, models and the web dashboard. They are not
# HTTP endpoints: FreeHive runs the installed agent instead of a chat request.
AGENTIC_PROVIDERS: dict[str, dict[str, Any]] = {
    "freebuff-tui": {
        "label": "Freebuff TUI",
        "kind": "agentic",
        "keyless": True,
        "model": "freebuff-tui",
        "roles": list(SUBAGENT_ROLES),
        "notes": (
            "Agentic provider backed by the installed Freebuff TUI (freebuff CLI). "
            "It uses its own Freebuff login and needs no FreeHive API key."
        ),
    },
}


def agent_meta(agent: str) -> dict[str, Any]:
    return AGENT_META.get(str(agent or "").strip().lower(), {})


def agent_label(agent: str) -> str:
    return str(agent_meta(agent).get("label") or agent)


def agent_kind(agent: str) -> str:
    return str(agent_meta(agent).get("kind") or "adapter")


def agent_allows_model(agent: str) -> bool:
    return bool(agent_meta(agent).get("allows_model"))


def agent_credential(provider_id: str) -> dict[str, Any] | None:
    return AGENT_CREDENTIALS.get(str(provider_id or "").strip().lower())


def agentic_provider(provider_id: str) -> dict[str, Any] | None:
    return AGENTIC_PROVIDERS.get(str(provider_id or "").strip().lower())


def is_agentic_provider(provider_id: str) -> bool:
    return agentic_provider(provider_id) is not None


def agentic_provider_available(provider_id: str) -> bool:
    """Return True when the external program behind an agentic provider exists."""
    if not is_agentic_provider(provider_id):
        return False
    return agent_available(provider_id)


def binary_for(agent: str) -> str:
    """Return the configured executable path or command name for one agent."""
    meta = agent_meta(agent)
    if not meta:
        return str(agent or "")
    env_name = str(meta.get("binary_env") or "")
    raw = os.environ.get(env_name, "").strip() if env_name else ""
    if raw:
        return os.path.expanduser(raw)
    candidates = [str(meta.get("binary_default") or agent)]
    candidates.extend(str(item) for item in (meta.get("fallback_binaries") or []))
    for candidate in candidates:
        found = shutil.which(candidate)
        if found:
            return found
    return candidates[0]


def binary_available(binary: str) -> bool:
    raw = str(binary or "").strip()
    if not raw:
        return False
    if os.path.sep in raw or raw.startswith("~"):
        path = Path(os.path.expanduser(raw))
        return path.is_file() and os.access(path, os.X_OK)
    return shutil.which(raw) is not None


def agent_available(agent: str) -> bool:
    name = str(agent or "").strip().lower()
    if name == "freehive":
        return True
    if name == "freebuff-tui":
        from .tui import freebuff_available

        return freebuff_available()
    if name not in CLI_AGENT_IDS:
        return False
    return binary_available(binary_for(name))


def _provider_env_names(registry: Any) -> set[str]:
    names: set[str] = set()
    for pid in registry.ordered_ids():
        p = registry.get(pid) or {}
        names.update(str(item) for item in (p.get("api_key_env") or []) if item)
    for meta in AGENT_CREDENTIALS.values():
        names.update(str(item) for item in (meta.get("api_key_env") or []) if item)
    return names


def provider_key_env(registry: Any) -> dict[str, str]:
    """Return standard provider env vars for FreeHive-managed credentials."""
    out: dict[str, str] = {}
    for pid in registry.ordered_ids():
        p = registry.get(pid) or {}
        if not p.get("enabled"):
            continue
        cred = registry.credential(pid)
        key = cred.get("key")
        if not key:
            continue
        candidates = [str(item) for item in (p.get("api_key_env") or []) if item]
        target = next((item for item in candidates if not item.startswith("FH_")), None)
        if target:
            out.setdefault(target, str(key))
    return out


def agent_env(agent: str, registry: Any) -> tuple[dict[str, str], list[str]]:
    """Build a child environment for an external agent and return secret values to redact."""
    env = scrub_secret_env(dict(os.environ))
    for name in list(env):
        if name.startswith(("FH_", "FREEHIVE_")):
            env.pop(name, None)
    secrets: list[str] = []
    name_agent = str(agent or "").strip().lower()
    if name_agent == "amp":
        key = keychain.get_keychain_key("amp")
        if not key:
            key, _ = keychain.env_key(["AMP_API_KEY"])
        if key:
            env["AMP_API_KEY"] = key
            secrets.append(key)
        return env, secrets
    mapped = provider_key_env(registry)
    for env_name, key in mapped.items():
        env[env_name] = key
        secrets.append(key)
    return env, dedupe(secrets)


def turns_from_state(state_path: str | None) -> list[dict[str, str]]:
    if not state_path:
        return []
    try:
        raw = json.loads(Path(state_path).read_text(encoding="utf-8"))
    except Exception:
        return []
    if not isinstance(raw, dict):
        return []
    turns = raw.get("turns")
    if not isinstance(turns, list):
        return []
    out: list[dict[str, str]] = []
    for item in turns:
        if isinstance(item, dict) and (item.get("prompt") or item.get("answer")):
            out.append(
                {
                    "prompt": str(item.get("prompt") or ""),
                    "answer": str(item.get("answer") or ""),
                }
            )
    return out


def compose_prompt(prompt: str, history: list[dict[str, str]] | None) -> str:
    turns = [t for t in (history or []) if isinstance(t, dict)]
    if not turns:
        return prompt
    parts = ["Context from earlier turns in this FreeHive session:"]
    for turn in turns[-6:]:
        p = str(turn.get("prompt") or "").strip()
        a = str(turn.get("answer") or "").strip()
        if p or a:
            if len(a) > 4000:
                a = a[:4000] + "\n...[truncated]"
            parts.append(f"User: {p}\nAssistant: {a}")
    parts.append("Current task:\n" + prompt)
    return "\n\n".join(parts)


_TOOL_WRITE_NAMES = {"write", "edit", "write_file", "edit_file", "str_replace", "apply_patch"}
_TOOL_PATH_KEYS = ("path", "file_path", "target_file", "file", "filePath")


def _extract_changed_files(tool_name: str, args: Any) -> list[str]:
    if tool_name not in _TOOL_WRITE_NAMES:
        return []
    if isinstance(args, str):
        with contextlib.suppress(Exception):
            args = json.loads(args)
    if not isinstance(args, dict):
        return []
    for key in _TOOL_PATH_KEYS:
        value = args.get(key)
        if isinstance(value, str) and value:
            return [value]
    paths = args.get("filePaths") or args.get("paths") or args.get("files")
    if isinstance(paths, list):
        return [value for value in paths if isinstance(value, str) and value]
    return []


class CliAgentTask:
    """Run one prompt through an external headless CLI agent."""

    def __init__(
        self,
        agent: str,
        *,
        cwd: str,
        prompt: str,
        model: str | None = None,
        history: list[dict[str, str]] | None = None,
        env: dict[str, str] | None = None,
        log: Any = None,
    ) -> None:
        self.agent = str(agent).strip().lower()
        self.cwd = cwd
        self.prompt = prompt
        self.model = str(model).strip() if model and str(model).strip() else None
        self.sent_prompt = compose_prompt(prompt, history)
        self.env = env
        self.log = log
        self.proc: asyncio.subprocess.Process | None = None
        self._cancelled = False

    def _argv(self, binary: str) -> list[str]:
        if self.agent == "omp":
            argv = [binary, "--mode", "json", "--no-session"]
            if self.model:
                argv.extend(["--model", self.model])
            argv.append("-p")
            return argv
        if self.agent == "amp":
            return [binary, "-x", self.sent_prompt]
        if self.agent == "interpreter":
            # Project folders are often not Git repositories, and background
            # tasks cannot answer interactive sandbox prompts. Allow running
            # outside a Git repository and allow writes inside the workspace.
            return [
                binary,
                "exec",
                "--skip-git-repo-check",
                "-s",
                "workspace-write",
                self.sent_prompt,
            ]
        raise ValueError(f"unknown CLI agent '{self.agent}'")

    async def cancel(self) -> None:
        self._cancelled = True
        proc = self.proc
        if proc is None or proc.returncode is not None:
            return
        with contextlib.suppress(ProcessLookupError, PermissionError, OSError):
            os.killpg(os.getpgid(proc.pid), signal.SIGTERM)
        try:
            await asyncio.wait_for(proc.wait(), timeout=1.0)
            return
        except (asyncio.TimeoutError, TimeoutError):
            pass
        with contextlib.suppress(ProcessLookupError, PermissionError, OSError):
            os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
        with contextlib.suppress(Exception):
            await asyncio.wait_for(proc.wait(), timeout=1.0)

    async def _emit(
        self,
        callback: Callable[[str, dict[str, Any]], Any] | None,
        etype: str,
        data: dict[str, Any],
    ) -> None:
        if callback is None:
            return
        try:
            result = callback(etype, data)
            if isinstance(result, Awaitable):
                await result
        except Exception:  # progress callbacks must not break the run
            pass

    async def run(
        self,
        *,
        timeout: float | None,
        on_event: Callable[[str, dict[str, Any]], Any] | None = None,
        cancel_check: Callable[[], bool] | None = None,
    ) -> dict[str, Any]:
        started = time.time()
        label = agent_label(self.agent)
        binary = binary_for(self.agent)
        if not binary_available(binary):
            meta = agent_meta(self.agent)
            return {
                "status": "failed",
                "answer": "",
                "error": (
                    f"{label} binary '{binary}' was not found. Install it or set "
                    f"{meta.get('binary_env') or 'its binary path'}."
                ),
                "changed_files": [],
                "tools": [],
                "usage": None,
                "provider": self.agent,
                "model": self.model or self.agent,
                "elapsed_ms": int((time.time() - started) * 1000),
            }
        argv = self._argv(binary)
        try:
            proc = await asyncio.create_subprocess_exec(
                *argv,
                cwd=self.cwd,
                env=self.env or os.environ.copy(),
                stdin=asyncio.subprocess.PIPE if self.agent == "omp" else asyncio.subprocess.DEVNULL,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
                start_new_session=True,
                limit=MAX_LINE,
            )
        except Exception as exc:
            return {
                "status": "failed",
                "answer": "",
                "error": f"Could not start {label}: {exc}",
                "changed_files": [],
                "tools": [],
                "usage": None,
                "provider": self.agent,
                "model": self.model or self.agent,
                "elapsed_ms": int((time.time() - started) * 1000),
            }
        self.proc = proc
        await self._emit(
            on_event,
            "start",
            {
                "agentId": "main",
                "provider": self.agent,
                "model": self.model or self.agent,
                "messageHistoryLength": 0,
            },
        )
        if self.agent == "omp" and proc.stdin is not None:
            try:
                proc.stdin.write(self.sent_prompt.encode("utf-8"))
                await proc.stdin.drain()
                proc.stdin.close()
                with contextlib.suppress(Exception):
                    await proc.stdin.wait_closed()
            except (BrokenPipeError, ConnectionError, OSError):
                pass

        final_text = ""
        last_error = ""
        changed: list[str] = []
        tools: list[dict[str, Any]] = []
        usage: dict[str, int] | None = None
        used_provider = self.agent
        used_model = self.model or self.agent
        omp_session_id: str | None = None
        plain_chunks: list[str] = []
        stderr_lines: deque[str] = deque(maxlen=40)

        async def handle_omp_line(line: str) -> None:
            nonlocal final_text, last_error, usage, used_provider, used_model, omp_session_id
            text = line.strip()
            if not text:
                return
            try:
                obj = json.loads(text)
            except Exception:
                with contextlib.suppress(Exception):
                    plain_chunks.append(text)
                return
            if not isinstance(obj, dict):
                return
            etype = str(obj.get("type") or "")
            if etype == "session":
                omp_session_id = str(obj.get("id") or "") or None
                return
            if etype == "tool_execution_start":
                tool_name = str(obj.get("toolName") or obj.get("tool") or "tool")
                args = obj.get("args") if isinstance(obj.get("args"), dict) else {}
                call_id = str(obj.get("toolCallId") or obj.get("id") or f"call_{len(tools)}")
                tools.append({"id": call_id, "name": tool_name, "input": args})
                for path in _extract_changed_files(tool_name, args):
                    if path not in changed:
                        changed.append(path)
                await self._emit(
                    on_event,
                    "tool_call",
                    {"toolCallId": call_id, "toolName": tool_name, "input": args},
                )
                return
            if etype == "tool_execution_end":
                tool_name = str(obj.get("toolName") or obj.get("tool") or "tool")
                await self._emit(
                    on_event,
                    "tool_result",
                    {
                        "toolCallId": str(obj.get("toolCallId") or obj.get("id") or ""),
                        "toolName": tool_name,
                        "output": obj.get("result") if obj.get("result") is not None else obj.get("output"),
                    },
                )
                return
            if etype == "message_end":
                message = obj.get("message")
                if not isinstance(message, dict) or message.get("role") != "assistant":
                    return
                content = message.get("content")
                texts: list[str] = []
                if isinstance(content, list):
                    for part in content:
                        if isinstance(part, dict) and part.get("type") == "text" and isinstance(part.get("text"), str):
                            texts.append(part["text"])
                elif isinstance(content, str):
                    texts.append(content)
                joined = "".join(texts).strip()
                stop_reason = str(message.get("stopReason") or "")
                error_message = message.get("errorMessage")
                if isinstance(error_message, str) and error_message.strip():
                    last_error = error_message.strip()
                if joined and stop_reason != "error":
                    final_text = joined
                raw_usage_value = message.get("usage")
                raw_usage: dict[str, Any] = raw_usage_value if isinstance(raw_usage_value, dict) else {}
                mapped: dict[str, int] = {}
                input_tokens = raw_usage.get("input")
                output_tokens = raw_usage.get("output")
                total_tokens = raw_usage.get("totalTokens")
                cache_read = raw_usage.get("cacheRead")
                if isinstance(input_tokens, (int, float)) and not isinstance(input_tokens, bool):
                    mapped["prompt_tokens"] = int(input_tokens) + (
                        int(cache_read) if isinstance(cache_read, (int, float)) and not isinstance(cache_read, bool) else 0
                    )
                if isinstance(output_tokens, (int, float)) and not isinstance(output_tokens, bool):
                    mapped["completion_tokens"] = int(output_tokens)
                if isinstance(total_tokens, (int, float)) and not isinstance(total_tokens, bool):
                    mapped["total_tokens"] = int(total_tokens)
                if mapped:
                    usage = mapped
                elif raw_usage.get("cost") is not None:
                    usage = usage or None
                provider_name = str(message.get("provider") or self.agent)
                model_name = str(message.get("model") or self.model or self.agent)
                used_provider = provider_name
                used_model = model_name
                duration = message.get("duration")
                elapsed_ms = int(duration) if isinstance(duration, (int, float)) and duration >= 0 else None
                await self._emit(
                    on_event,
                    "model_call",
                    {
                        "scope": "main",
                        "provider": provider_name,
                        "model": model_name,
                        "status": None,
                        "ok": stop_reason != "error" and not error_message,
                        "elapsed_ms": elapsed_ms,
                        "usage": mapped or None,
                        "rate_limit": None,
                    },
                )
                return
            if etype == "agent_end":
                messages = obj.get("messages")
                if isinstance(messages, list):
                    for message in reversed(messages):
                        if not isinstance(message, dict) or message.get("role") != "assistant":
                            continue
                        if message.get("errorMessage"):
                            last_error = str(message.get("errorMessage"))
                        content = message.get("content")
                        if isinstance(content, list):
                            text = "".join(
                                part.get("text", "")
                                for part in content
                                if isinstance(part, dict) and part.get("type") == "text"
                            ).strip()
                            if text and str(message.get("stopReason") or "") != "error":
                                final_text = text
                        break
                return
            if etype == "notice" and str(obj.get("level") or "").lower() in ("error", "warning"):
                if str(obj.get("level") or "").lower() == "error":
                    last_error = str(obj.get("message") or last_error)

        async def read_stdout() -> None:
            nonlocal last_error
            assert proc.stdout is not None
            while True:
                try:
                    line = await proc.stdout.readline()
                except (ValueError, asyncio.LimitOverrunError) as exc:
                    last_error = f"{label} output line exceeded the size limit: {exc}"
                    break
                if not line:
                    break
                decoded = line.decode("utf-8", "replace")
                if self.agent == "omp":
                    await handle_omp_line(decoded)
                else:
                    plain_chunks.append(decoded)

        async def read_stderr() -> None:
            assert proc.stderr is not None
            while True:
                try:
                    line = await proc.stderr.readline()
                except (ValueError, asyncio.LimitOverrunError):
                    break
                if not line:
                    break
                stderr_lines.append(line.decode("utf-8", "replace").rstrip())

        out_task = asyncio.create_task(read_stdout())
        err_task = asyncio.create_task(read_stderr())
        timed_out = False
        cancelled = False
        deadline = None if timeout is None else started + max(0.1, float(timeout))
        while not out_task.done():
            if self._cancelled or (cancel_check is not None and cancel_check()):
                cancelled = True
                await self.cancel()
                break
            if deadline is not None and time.time() >= deadline:
                timed_out = True
                await self.cancel()
                break
            await asyncio.wait({out_task}, timeout=0.2)
        with contextlib.suppress(Exception):
            await asyncio.wait_for(asyncio.gather(out_task, err_task), timeout=5.0)
        for task in (out_task, err_task):
            if not task.done():
                task.cancel()
                with contextlib.suppress(BaseException):
                    await task
        returncode: int | None = proc.returncode
        if returncode is None:
            with contextlib.suppress(ProcessLookupError, PermissionError, OSError):
                os.killpg(os.getpgid(proc.pid), signal.SIGKILL)
            with contextlib.suppress(Exception):
                returncode = await asyncio.wait_for(proc.wait(), timeout=2.0)
            if returncode is None:
                returncode = proc.returncode
        elapsed_ms = int((time.time() - started) * 1000)
        stderr_text = "\n".join(stderr_lines).strip()
        answer = final_text.strip() if self.agent == "omp" else "".join(plain_chunks).strip()
        if self.agent == "omp" and not answer and plain_chunks:
            answer = "\n".join(plain_chunks).strip()
        if cancelled:
            status = "cancelled"
            answer = ""
            error = "Run cancelled by user."
        elif timed_out:
            status = "timeout"
            answer = ""
            error = (
                f"{label} did not finish within {float(timeout):g}s."
                if timeout is not None
                else f"{label} did not finish."
            )
        elif returncode == 0 and answer:
            status = "succeeded"
            error = None
        else:
            status = "failed"
            answer = "" if returncode != 0 else answer
            if returncode != 0:
                detail = last_error or (stderr_text.splitlines()[-1] if stderr_text else "")
                if not detail:
                    detail = f"{label} exited with code {returncode}."
                error = detail
                if not error.startswith(label) and not error.startswith("Provider"):
                    error = f"{label}: {error}"
            else:
                error = f"{label} returned an empty answer."
        if self.agent == "omp":
            used_provider = self.agent
            used_model = used_model if used_model and used_model != self.agent else (self.model or self.agent)
        else:
            used_provider = self.agent
            used_model = self.model or self.agent
            await self._emit(
                on_event,
                "model_call",
                {
                    "scope": "main",
                    "provider": used_provider,
                    "model": used_model,
                    "status": None,
                    "ok": status == "succeeded",
                    "elapsed_ms": elapsed_ms,
                    "usage": None,
                    "rate_limit": None,
                },
            )
        if status == "succeeded" and answer:
            await self._emit(on_event, "text", {"text": answer})
        return {
            "status": status,
            "answer": answer,
            "error": error,
            "changed_files": dedupe(changed),
            "tools": tools,
            "usage": usage,
            "provider": used_provider,
            "model": used_model,
            "elapsed_ms": elapsed_ms,
            "omp_session_id": omp_session_id,
            "exit_code": returncode,
            "partial": "".join(plain_chunks).strip() if status != "succeeded" else "",
        }


class ExternalAgentBridge:
    """Backend bridge that runs an external CLI agent for one FreeHive run."""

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
        agent: str,
        model: str | None,
        registry: Any,
        timeout: float = 1800.0,
        log: Any = None,
    ) -> None:
        self.run_id = run_id
        self.session_id = session_id
        self.instance = instance
        self.workspace = workspace
        self.prompt = prompt
        self.state_in = state_in
        self.state_out = state_out
        self.agent = agent
        self.model = model
        self.registry = registry
        self.timeout = float(timeout)
        self.log = log
        self.redact_keys: list[str] = []
        self.queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self.task: asyncio.Task[None] | None = None
        self.cli_task: CliAgentTask | None = None
        self.cancel_requested = False

    async def start(self) -> None:
        self.task = asyncio.create_task(self._run())

    def send(self, message: dict[str, Any]) -> None:
        if message.get("type") == "cancel":
            self.cancel_requested = True
            cli_task = self.cli_task
            if cli_task is not None:
                with contextlib.suppress(Exception):
                    asyncio.create_task(cli_task.cancel())

    async def messages(self):
        while True:
            msg = await self.queue.get()
            yield msg
            if msg.get("type") == "result":
                break

    def stderr_tail(self) -> str:
        return ""

    async def _run(self) -> None:
        history = turns_from_state(self.state_in)
        env, secrets = agent_env(self.agent, self.registry)
        self.redact_keys = secrets
        task = CliAgentTask(
            self.agent,
            cwd=self.workspace,
            prompt=self.prompt,
            model=self.model,
            history=history,
            env=env,
            log=self.log,
        )
        self.cli_task = task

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
                "error": f"{agent_label(self.agent)} bridge error: {exc}",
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
        model_name = self.model or self.agent
        if status == "succeeded" and isinstance(result.get("model"), str) and result["model"].strip():
            candidate = result["model"].strip()
            if self.agent == "omp":
                model_name = candidate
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
                    self.log.warning("could not save agent state for %s: %s", self.run_id, exc)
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
                "provider": self.agent,
                "model": model_name,
                "state_written": state_written,
                "changed_files": list(result.get("changed_files") or []),
            }
        )

    async def force_close(self, grace: float = 0.5) -> None:
        self.cancel_requested = True
        cli_task = self.cli_task
        if cli_task is not None:
            with contextlib.suppress(Exception):
                await cli_task.cancel()
        task = self.task
        if task is not None and not task.done():
            task.cancel()
            with contextlib.suppress(BaseException):
                await task
