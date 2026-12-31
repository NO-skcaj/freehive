"""FreeHive background service (fhd).

Owns instances, sessions, runs, the queue, scheduled runs, approvals, provider
health, subagent delegations and the event log. Listens on a Unix domain socket
(mode 0600) using JSON-RPC 2.0 with newline-delimited messages. Never listens
on a network port.
"""

from __future__ import annotations

import asyncio
import contextlib
import copy
import fcntl
import json
import logging
import math
import os
import random
import re
import shutil
import signal
import sys
import tempfile
import threading
import time
import traceback
from contextlib import suppress
from pathlib import Path
from typing import Any

from . import keychain, orchestrate, plandoc, plans, review_restart, reviews, verify, tmux as tmux_backend
from .agents import (
    AGENT_CREDENTIALS,
    AGENT_IDS,
    AGENT_META,
    AGENTIC_PROVIDERS,
    CLI_AGENT_IDS,
    NON_FREEHIVE_AGENTS,
    CliAgentTask,
    ExternalAgentBridge,
    agent_allows_model,
    agent_available,
    agent_credential,
    agent_env,
    agent_kind,
    agent_label,
    agent_meta,
    agentic_provider,
    agentic_provider_available,
    binary_for,
    is_agentic_provider,
)
from .backend import FakeBridge, NodeBridge, TuiBridge
from .common import (
    ACTIVE_STATUSES,
    CANCELLED,
    DEFAULT_PROVIDER,
    DEFAULT_ROLE,
    EXIT_ERROR,
    EXIT_INPUT_REQUIRED,
    EXIT_NOT_FOUND,
    EXIT_OK,
    EXIT_RUN_FAILED,
    EXIT_TIMEOUT,
    EXIT_USAGE,
    FAILED,
    INSTANCE_NAME_RE,
    INTERRUPTED,
    MAX_LINE,
    QUEUED,
    RUNNING,
    SUBAGENT_ROLES,
    SUCCEEDED,
    TERMINAL_STATUSES,
    VERSION,
    WAITING_INPUT,
    CONFIG_ENV_VARS,
    RpcError,
    config_file_path,
    data_dir,
    db_path,
    dedupe,
    format_duration,
    iso_time,
    load_config,
    lock_path,
    log_path,
    new_id,
    parse_at,
    pid_path,
    preview,
    redact,
    socket_path,
    states_dir,
    update_config_file,
)
from .db import Database
from .metrics import ALLOWED_CALL_SOURCES, MetricsStore, route_score
from .providers import ModelCallError, ProviderError, ProviderRegistry, chat_completion
from .tui import (
    DEFAULT_COLS,
    DEFAULT_ROWS,
    MAX_COLS,
    MAX_ROWS,
    MIN_COLS,
    MIN_ROWS,
    FreebuffTuiTask,
    TuiManager,
)


PROJECT_ORCHESTRATOR_DEFAULT = "freebuff"
PROJECT_TASK_MIN_PROVIDERS = 3
PROJECT_TASK_TEST_FAILURE_LIMIT = 3


def project_plan_system_prompt(min_agents: int, max_agents: int) -> str:
    """System prompt for the project orchestrator that drafts a reviewable plan."""
    return (
        "You are the orchestrator for a software project. Turn the user's goal into a "
        "detailed markdown plan document and a list of small, self-contained tasks. "
        "Each task will be delegated to a lower-effort worker model that cannot see "
        "this conversation, so put all needed context in the task prompt. Use as many "
        "focused tasks as the goal needs. Use roles from: general, researcher, reviewer, "
        "coder, planner, critic, summarizer. Reply with only a JSON object in this shape: "
        '{"document": "detailed markdown plan document with Request, Requirements, '
        'Steps and Verification sections", "summary": "short plan overview", '
        '"requirements": ["plan requirement"], '
        '"tests": [{"name": "plan check", "command": "shell command", "requirement": 1}], '
        '"tasks": [{"title": "short task title", "prompt": "complete instructions for the worker", '
        '"role": "coder", "fileMode": "write", "files": ["relative/path"], '
        '"dependsOn": [], "requirements": ["task requirement"], '
        '"tests": [{"name": "task check", "command": "shell command", "requirement": 1}]}]}\n'
        "Rules:\n"
        "- document must be a detailed markdown plan document that restates the request and "
        "lists the steps the orchestrator will take.\n"
        "- requirements must be non-empty checkable statements and tests must prove them. "
        "Every plan requirement and every task requirement needs at least one test; a test "
        "has name, command (or use type 'answer' for a non-empty worker result) and an "
        "optional 1-based requirement number.\n"
        "- fileMode is \"none\" when the task needs no files, \"read\" when it only reads files, "
        "and \"write\" when it modifies files.\n"
        "- files lists relative file or folder paths the task will write (for write) or read (for read). "
        "An empty files list on a write task may touch any file in the project.\n"
        "- dependsOn lists 1-based task numbers that must finish first. Order tasks that touch the "
        "same path with dependsOn. Read-only and no-file tasks can run in parallel.\n"
        "- Independent tasks with non-overlapping write paths may run at the same time.\n"
        f"- Aim for a swarm of {min_agents} to {max_agents} worker agents running in parallel "
        "when the goal allows it. Split the work into many small independent tasks.\n"
        "- Task tests run in the project folder after the worker finishes. If a task fails its "
        "tests, it restarts from scratch. If it fails its tests 3 times in a row, the task and "
        "the tasks it depends on restart from scratch. Provider failures do not count as test "
        "failures."
    )

PROJECT_TASK_SYSTEM_NOTE = (
    "You are a worker agent for a project orchestrated by FreeHive. Complete the assigned "
    "task directly in the workspace and return a concise, complete result. Use the workspace "
    "file tools to read and edit files when the task asks for changes; apply the changes to "
    "the files rather than only printing code or commands."
)


def project_task_continuation_prompt(
    prompt: str,
    *,
    error: str | None,
    changed_files: list[str] | None = None,
    progress: str | None = None,
) -> str:
    """Build a retry prompt that continues the previous attempt instead of restarting."""
    parts = [
        "Continue the work of the previous worker agent for this task. "
        "The previous attempt stopped before finishing. Continue from where it stopped "
        "instead of starting over. Do not redo work that is already done; check the "
        "current workspace first and finish only the remaining work.",
        "Original task:\n" + prompt.strip(),
    ]
    if error:
        parts.append("Previous attempt error:\n" + preview(error, 1200))
    files = [str(item) for item in (changed_files or []) if isinstance(item, str) and item]
    if files:
        parts.append(
            "Files changed by earlier attempts:\n" + "\n".join(f"- {item}" for item in files[:50])
        )
    if progress and progress.strip():
        parts.append("Progress from earlier attempts:\n" + progress.strip())
    parts.append(
        "Continue the original task from where the previous attempt stopped. "
        "Return a concise result when the remaining work is done."
    )
    return "\n\n".join(parts)


def tool_call_progress(tools: Any, limit: int = 40) -> list[str]:
    lines: list[str] = []
    if not isinstance(tools, list):
        return lines
    for tool in tools:
        if not isinstance(tool, dict):
            continue
        name = str(tool.get("name") or tool.get("tool") or "tool")
        raw_input = tool.get("input")
        if isinstance(raw_input, str):
            text = raw_input
        elif raw_input is None:
            text = ""
        else:
            try:
                text = json.dumps(raw_input, ensure_ascii=False)
            except Exception:
                text = str(raw_input)
        lines.append(f"tool_call: {name}({preview(text, 240)})")
    return lines[-limit:]


def join_progress(lines: list[str], limit: int = 6000) -> str:
    text = "\n".join(
        line.strip() for line in lines if isinstance(line, str) and line.strip()
    )
    if len(text) > limit:
        text = "...[earlier progress truncated]...\n" + text[-limit:]
    return text


# ---------------------------------------------------------------------------
# Event helpers
# ---------------------------------------------------------------------------


def describe_event(etype: str, ev: dict[str, Any]) -> str:
    if etype == "text":
        return f"text: {preview(ev.get('text'), 80)}"
    if etype == "tool_call":
        tool = ev.get("toolName") or "tool"
        return f"tool_call: {tool}({preview(json.dumps(ev.get('input') or {}, ensure_ascii=False), 80)})"
    if etype == "tool_result":
        return f"tool_result: {ev.get('toolName') or 'tool'}"
    if etype == "finish":
        return "finish"
    if etype == "error":
        return f"error: {preview(ev.get('message'), 120)}"
    if etype == "start":
        provider = ev.get("provider")
        model = ev.get("model")
        if provider or model:
            return f"start: {provider or ''}/{model or ''}".strip(":/ ")
        return "start"
    if etype == "subagent_start":
        return f"subagent_start: {ev.get('role') or 'subagent'} -> {ev.get('provider')}/{ev.get('model')}"
    if etype == "subagent_finish":
        text = f"subagent_finish: {ev.get('role') or 'subagent'} {ev.get('status') or ''}".strip()
        if ev.get("provider"):
            text += f" ({ev.get('provider')}/{ev.get('model')})"
        return text
    if etype == "provider_error":
        return f"provider_error: {ev.get('provider')} {ev.get('error_type') or 'error'}: {preview(ev.get('error'), 100)}"
    if etype == "model_call":
        scope = ev.get("scope") or "main"
        text = f"model_call: {scope} {ev.get('provider') or '?'}/{ev.get('model') or '?'}"
        if ev.get("elapsed_ms") is not None:
            text += f" {ev.get('elapsed_ms')}ms"
        if ev.get("ok") is False:
            text += f" ({ev.get('error_type') or 'failed'})"
        return text
    if etype == "tui_session":
        return f"tui_session: {ev.get('tui_id') or '?'} ({ev.get('provider') or 'freebuff-tui'})"
    if etype == "reasoning_delta":
        return "reasoning"
    return etype


def extract_changed_files(etype: str, ev: dict[str, Any]) -> list[str]:
    if etype != "tool_call":
        return []
    tool = ev.get("toolName")
    inp = ev.get("input") if isinstance(ev.get("input"), dict) else {}
    if tool in ("write_file", "str_replace"):
        p = inp.get("path")
        return [p] if isinstance(p, str) and p else []
    if tool == "apply_patch":
        op = inp.get("operation") if isinstance(inp.get("operation"), dict) else None
        if op and isinstance(op.get("path"), str) and op["path"]:
            return [op["path"]]
        if isinstance(inp.get("path"), str) and inp["path"]:
            return [inp["path"]]
        files = inp.get("files")
        if isinstance(files, list):
            return [f for f in files if isinstance(f, str)]
    return []


def approval_view(appr: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": appr["id"],
        "run_id": appr["run_id"],
        "session_id": appr["session_id"],
        "kind": appr["kind"],
        "summary": appr["summary"],
        "detail": appr.get("detail"),
        "status": appr["status"],
        "created_at": iso_time(appr["created_at"]),
        "expires_at": iso_time(appr["expires_at"]),
        "decided_at": iso_time(appr.get("decided_at")),
    }


def public_target(target: dict[str, Any]) -> dict[str, Any]:
    """Return a client-safe view of a routing target (never includes API keys)."""
    return {
        "provider": target["provider"],
        "label": target["label"],
        "model": target["model"],
        "roles": list(target.get("roles") or []),
    }


# ---------------------------------------------------------------------------
# Connection helper
# ---------------------------------------------------------------------------


class Connection:
    def __init__(self, writer: asyncio.StreamWriter) -> None:
        self.writer = writer
        self._lock = asyncio.Lock()

    async def send(self, obj: dict[str, Any]) -> None:
        data = (json.dumps(obj, ensure_ascii=False) + "\n").encode("utf-8")
        async with self._lock:
            self.writer.write(data)
            await self.writer.drain()

    async def notify(self, method: str, params: Any) -> None:
        await self.send({"jsonrpc": "2.0", "method": method, "params": params})


# ---------------------------------------------------------------------------
# Active run state
# ---------------------------------------------------------------------------


class ActiveRun:
    def __init__(self, run: dict[str, Any], instance: dict[str, Any], timeout: float) -> None:
        self.run_id: str = run["id"]
        self.session_id: str = run["session_id"]
        self.instance: str = run["instance"]
        self.workspace: str = instance["dir"]
        self.prompt: str = run["prompt"]
        self.requested_provider: str = run.get("provider") or DEFAULT_PROVIDER
        self.requested_model: str | None = run.get("model")
        self.provider: str | None = run.get("resolved_provider")
        self.model: str | None = run.get("resolved_model")
        self.started_at: float = time.time()
        self.timeout: float = timeout
        self.waiting_since: float | None = None
        self.wait_seconds: float = 0.0
        self.pending: dict[str, dict[str, Any]] = {}
        self.result: dict[str, Any] | None = None
        self.cancel_requested: bool = False
        self.cancel_reason: str | None = None
        self.cancel_at: float | None = None
        self.bridge: Any = None
        self.task: asyncio.Task[None] | None = None
        self.done: asyncio.Event = asyncio.Event()
        self.files: list[str] = []
        self.state_in: str | None = None
        self.state_out: str | None = None


# ---------------------------------------------------------------------------
# Service
# ---------------------------------------------------------------------------


class Service:
    cancel_grace = 3.0

    def __init__(self, cfg: dict[str, Any], logger: logging.Logger) -> None:
        self.cfg = cfg
        self.log = logger
        self.fake = cfg["backend"] == "fake"
        data_dir().mkdir(parents=True, exist_ok=True, mode=0o700)
        with suppress(OSError):
            os.chmod(data_dir(), 0o700)
        states_dir().mkdir(parents=True, exist_ok=True, mode=0o700)
        with suppress(OSError):
            os.chmod(states_dir(), 0o700)
        self.db = Database(str(db_path()))
        with suppress(OSError):
            os.chmod(db_path(), 0o600)
        self.metrics = MetricsStore(self.db)
        self.registry = ProviderRegistry(cfg)
        try:
            self._reconcile_metric_keys()
        except Exception as exc:
            self.log.warning("metrics key reconciliation failed: %s", exc)
        for warning in self.registry.warnings:
            self.log.warning("provider config: %s", warning)
        self.loop: asyncio.AbstractEventLoop | None = None
        self.tui = TuiManager(self.log, on_exit=self._on_tui_exit_thread)
        self.cond = asyncio.Condition()
        self.session_subs: dict[str, set[asyncio.Queue[dict[str, Any]]]] = {}
        self.active: dict[str, ActiveRun] = {}
        self.server: asyncio.AbstractServer | None = None
        self.scheduler_task: asyncio.Task[None] | None = None
        self.shutting_down = False
        self.started_at = time.time()
        self.provider_health: dict[str, dict[str, Any]] = {}
        self.account_health: dict[str, dict[str, Any]] = {}
        self.provider_limits: dict[str, dict[str, Any]] = {}
        self.delegate_stats: dict[str, Any] = {
            "total": 0,
            "succeeded": 0,
            "failed": 0,
            "timed_out": 0,
            "by_provider": {},
        }
        self.delegate_sem: asyncio.Semaphore | None = None
        self.plan_tasks: dict[str, asyncio.Task[None]] = {}
        self.plan_states: dict[str, dict[str, Any]] = {}
        self.plan_active: dict[str, dict[str, asyncio.Task[None]]] = {}
        self.plan_wakeups: dict[str, asyncio.Event] = {}
        self.project_approvals: dict[str, asyncio.Future[bool]] = {}
        self.plan_reviews: dict[str, dict[str, asyncio.Task[None]]] = {}
        self.agent_activity: dict[str, dict[str, dict[str, Any]]] = {}
        self.restart_required: list[str] = []
        self._web_startup = {
            "web_host": str(cfg.get("web_host") or "127.0.0.1"),
            "web_port": int(cfg.get("web_port", 8787)),
        }
        self._shutdown_event: asyncio.Event | None = None
        self.web_server: Any | None = None
        self.web_thread: threading.Thread | None = None
        self.web_info: dict[str, Any] = {
            "running": False,
            "host": str(cfg.get("web_host") or "127.0.0.1"),
            "port": int(cfg.get("web_port", 8787)),
        }

    # -- lifecycle ---------------------------------------------------------

    def start_web(self) -> None:
        from .web import WebServer, build_web_url

        host = str(self.cfg.get("web_host") or "127.0.0.1")
        try:
            port = int(self.cfg.get("web_port", 8787))
        except (TypeError, ValueError):
            port = 8787
        try:
            server = WebServer(
                host=host, port=port, restart_handler=self._request_service_restart
            )
        except OSError as exc:
            error = f"could not start the web server on {host}:{port}: {exc}"
            self.log.error(error)
            self.web_info = {"running": False, "host": host, "port": port, "error": error}
            return
        self.web_server = server
        self.web_info = {
            "running": True,
            "host": server.host,
            "port": server.port,
            "url": build_web_url(server.host, server.port, None),
        }
        thread = threading.Thread(target=server.serve_forever, name="freehive-web", daemon=True)
        thread.start()
        self.web_thread = thread
        self.log.info("web dashboard listening on %s", self.web_info["url"])

    def _request_service_restart(self) -> dict[str, Any]:
        from .cli import spawn_service_restart

        spawn_service_restart()
        return {"restarting": True, "restarted": False}

    async def serve_forever(self) -> None:
        assert self._shutdown_event is not None
        self.loop = asyncio.get_running_loop()
        now = time.time()
        interrupted = self.db.recover_after_restart(now)
        if interrupted:
            self.log.info("marked %d active run(s) as interrupted after restart", len(interrupted))
            for run in interrupted:
                self._notify_run_finished(
                    run_id=run.get("id"),
                    session_id=run.get("session_id"),
                    instance=run.get("instance"),
                    prompt=run.get("prompt"),
                    status=INTERRUPTED,
                    error=run.get("error"),
                    elapsed_ms=run.get("elapsed_ms"),
                    provider=run.get("resolved_provider") or run.get("provider"),
                    model=run.get("resolved_model") or run.get("model"),
                    ts=now,
                )
        resumable_plans, stale_plans = self.db.recover_stale_plans(
            time.time(), "Service stopped while the plan was running."
        )
        for name, plan in resumable_plans:
            project = self.db.get_project(name)
            if not project:
                continue
            for item in plan.get("tasks") or []:
                if isinstance(item, dict) and item.get("status") in ("running", "restarting"):
                    item["status"] = "pending"
            self.db.set_project_plan(name, plan, time.time())
            self.plan_states[name] = plan
            goal = str(plan.get("goal") or plan.get("request") or "")
            self._launch_plan_task(name, self._resume_project_plan(name, plan, goal, time.time()))
            self.log.info("resuming project plan %s after restart", name)
        if stale_plans:
            self.log.info("marked %d project plan(s) as failed after restart", len(stale_plans))
            for name in stale_plans:
                self._add_notification(
                    "project_plan_failed",
                    f"Project plan failed: {name}",
                    "Service stopped while the plan was running.",
                    level="error",
                    route=f"projects/{name}",
                    ref=name,
                    ts=now,
                )
        self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
        self.scheduler_task = asyncio.create_task(self._scheduler_loop())
        await self._shutdown_event.wait()
        await self._shutdown()

    async def _shutdown(self) -> None:
        self.log.info("service stopping")
        self.shutting_down = True
        if self.web_server is not None:
            with suppress(Exception):
                self.web_server.shutdown()
            self.web_server = None
            self.web_info = {**self.web_info, "running": False}
            self.web_info.pop("url", None)
        if self.scheduler_task is not None and not self.scheduler_task.done():
            self.scheduler_task.cancel()
            with suppress(BaseException):
                await self.scheduler_task
        tasks: list[asyncio.Task[None]] = []
        for state in list(self.active.values()):
            if state.task is not None and not state.task.done():
                state.task.cancel()
                tasks.append(state.task)
        if tasks:
            await asyncio.wait(tasks, timeout=3.0)
        plan_tasks = [task for task in self.plan_tasks.values() if task is not None and not task.done()]
        for task in plan_tasks:
            task.cancel()
        if plan_tasks:
            await asyncio.wait(plan_tasks, timeout=3.0)
        self.plan_tasks.clear()
        self.plan_states.clear()
        self.plan_active.clear()
        self.plan_wakeups.clear()
        with suppress(Exception):
            now = time.time()
            interrupted = self.db.recover_after_restart(now)
            for run in interrupted:
                self._notify_run_finished(
                    run_id=run.get("id"),
                    session_id=run.get("session_id"),
                    instance=run.get("instance"),
                    prompt=run.get("prompt"),
                    status=INTERRUPTED,
                    error=run.get("error"),
                    elapsed_ms=run.get("elapsed_ms"),
                    provider=run.get("resolved_provider") or run.get("provider"),
                    model=run.get("resolved_model") or run.get("model"),
                    ts=now,
                )
        self.active.clear()
        with suppress(Exception):
            self.tui.close_all(preserve_tmux=True)
        if self.server is not None:
            self.server.close()
            with suppress(Exception):
                await self.server.wait_closed()
        for path in (socket_path(), pid_path()):
            with suppress(FileNotFoundError, OSError):
                path.unlink()
        self.db.close()
        self.log.info("service stopped")

    # -- socket handling ---------------------------------------------------

    async def handle_client(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        conn = Connection(writer)
        try:
            while True:
                try:
                    line = await reader.readline()
                except (ValueError, asyncio.LimitOverrunError):
                    await conn.send(
                        {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}
                    )
                    break
                if not line:
                    break
                text = line.strip()
                if not text:
                    continue
                try:
                    req = json.loads(text.decode("utf-8"))
                except Exception:
                    await conn.send(
                        {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}
                    )
                    continue
                req_id = req.get("id") if isinstance(req, dict) else None
                try:
                    if not isinstance(req, dict) or req.get("jsonrpc") != "2.0" or not isinstance(req.get("method"), str):
                        raise RpcError("Invalid Request", EXIT_USAGE, "invalid_request")
                    params = req.get("params")
                    if params is None:
                        params = {}
                    if not isinstance(params, dict):
                        raise RpcError("Invalid params", EXIT_USAGE, "invalid_params")
                    result = await self.dispatch(req["method"], params, conn)
                    await conn.send({"jsonrpc": "2.0", "id": req_id, "result": result})
                except RpcError as err:
                    await conn.send(err.to_jsonrpc(req_id))
                except (ConnectionError, BrokenPipeError):
                    break
                except asyncio.CancelledError:
                    raise
                except Exception as exc:
                    self.log.error(
                        "internal error handling %s: %s\n%s",
                        req.get("method") if isinstance(req, dict) else "?",
                        exc,
                        traceback.format_exc(),
                    )
                    await conn.send(RpcError(f"Internal error: {exc}").to_jsonrpc(req_id))
        except (ConnectionError, BrokenPipeError, asyncio.IncompleteReadError):
            pass
        except asyncio.CancelledError:
            pass
        finally:
            with suppress(Exception):
                writer.close()
                await writer.wait_closed()

    async def dispatch(self, method: str, params: dict[str, Any], conn: Connection) -> Any:
        name = "rpc_" + method.replace(".", "_")
        handler = getattr(self, name, None)
        if handler is None:
            raise RpcError(f"Method not found: {method}", EXIT_USAGE, "method_not_found")
        return await handler(params, conn)

    # -- event broadcasting ------------------------------------------------

    def _broadcast(self, event: dict[str, Any]) -> None:
        for queue in list(self.session_subs.get(event["session_id"], ())):
            queue.put_nowait(event)

    def _record_event(self, session_id: str, run_id: str, etype: str, data: Any, ts: float | None = None) -> dict[str, Any]:
        event = self.db.add_event(session_id, run_id, etype, data, ts=ts)
        self._broadcast(event)
        return event

    async def _notify_state(self) -> None:
        async with self.cond:
            self.cond.notify_all()

    # -- notifications -----------------------------------------------------

    def notification_view(self, row: dict[str, Any]) -> dict[str, Any]:
        return {
            "seq": row.get("seq"),
            "id": row.get("id"),
            "kind": row.get("kind"),
            "level": row.get("level"),
            "title": row.get("title"),
            "body": row.get("body") or "",
            "route": row.get("route"),
            "ref": row.get("ref"),
            "created_at": iso_time(row.get("created_at")),
            "created_epoch": row.get("created_at"),
            "read": row.get("read_at") is not None,
            "read_at": iso_time(row.get("read_at")),
        }

    def _add_notification(
        self,
        kind: str,
        title: str,
        body: str = "",
        *,
        level: str = "info",
        route: str | None = None,
        ref: str | None = None,
        ts: float | None = None,
    ) -> dict[str, Any] | None:
        try:
            row = self.db.create_notification(
                self._unique_id("ntf", lambda nid: self.db.get_notification(nid) is not None),
                kind,
                level,
                title,
                body,
                route,
                ref,
                time.time() if ts is None else ts,
            )
            return self.notification_view(row) if row is not None else None
        except Exception as exc:
            self.log.warning("could not create notification: %s", exc)
            return None

    def _notify_run_finished(
        self,
        *,
        run_id: str | None,
        session_id: str | None,
        instance: str | None,
        prompt: str | None,
        status: str,
        error: str | None = None,
        elapsed_ms: int | None = None,
        provider: str | None = None,
        model: str | None = None,
        ts: float | None = None,
    ) -> None:
        titles = {
            SUCCEEDED: "Run succeeded",
            FAILED: "Run failed",
            CANCELLED: "Run cancelled",
            INTERRUPTED: "Run interrupted",
        }
        levels = {
            SUCCEEDED: "success",
            FAILED: "error",
            CANCELLED: "warning",
            INTERRUPTED: "warning",
        }
        title = titles.get(status, "Run finished")
        level = levels.get(status, "info")
        parts: list[str] = []
        if instance:
            parts.append(str(instance))
        if provider:
            parts.append(str(provider) + (f"/{model}" if model else ""))
        if elapsed_ms is not None:
            parts.append(format_duration(max(0.0, float(elapsed_ms)) / 1000.0))
        if status == SUCCEEDED:
            if prompt:
                parts.append(preview(prompt, 140))
        else:
            if error:
                parts.append(preview(error, 150))
            if prompt:
                parts.append(preview(prompt, 100))
        body = " · ".join(part for part in parts if part)
        self._add_notification(
            f"run_{status}",
            title,
            body,
            level=level,
            route=f"sessions/{session_id}" if session_id else "sessions",
            ref=run_id,
            ts=ts,
        )

    def _on_tui_exit_thread(self, info: dict[str, Any]) -> None:
        if self.shutting_down:
            return
        loop = self.loop
        if loop is None or loop.is_closed():
            return
        with suppress(Exception):
            loop.call_soon_threadsafe(self._handle_tui_exit, dict(info))

    def _handle_tui_exit(self, info: dict[str, Any]) -> None:
        if self.shutting_down or info.get("close_requested"):
            return
        if info.get("origin") == "project" or info.get("run_id"):
            return
        session_id = str(info.get("id") or "")
        name = str(info.get("name") or "Freebuff TUI")
        exit_code = info.get("exit_code")
        code_text = f" (exit code {exit_code})" if exit_code is not None else ""
        level = "warning" if exit_code not in (0, None) else "info"
        body = f"{session_id}{code_text} · {info.get('cwd') or ''}".strip(" ·")
        self._add_notification(
            "tui_exited",
            f"TUI session exited: {name}",
            body,
            level=level,
            route=f"tui/{session_id}",
            ref=session_id or None,
        )

    async def rpc_notification_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        limit = params.get("limit") or 50
        unread_only = bool(params.get("unread"))
        rows = self.db.list_notifications(limit, unread_only=unread_only)
        return {
            "notifications": [self.notification_view(r) for r in rows],
            "unread": self.db.unread_notification_count(),
            "total": self.db.notification_count(),
            "max_seq": max((int(r.get("seq") or 0) for r in rows), default=0),
            "pending_approvals": len(self.db.pending_approvals()),
            "active_runs": len(self.db.runs_in_status(ACTIVE_STATUSES)),
            "generated_at": iso_time(time.time()),
        }

    async def rpc_notification_read(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        ident = self._require_string(params, "id", "notification id").strip()
        row = self.db.mark_notification_read(ident, time.time())
        if row is None:
            raise RpcError(f"notification '{ident}' not found", EXIT_NOT_FOUND, "not_found")
        return {
            "notification": self.notification_view(row),
            "unread": self.db.unread_notification_count(),
        }

    async def rpc_notification_read_all(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        updated = self.db.mark_all_notifications_read(time.time())
        return {"updated": updated, "unread": 0}

    async def rpc_notification_clear(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        removed = self.db.clear_notifications()
        return {"removed": removed, "unread": 0}

    # -- provider health ---------------------------------------------------

    def _is_cooling(self, key: str) -> bool:
        if "::" in str(key):
            h = self.account_health.get(key)
        else:
            h = self.provider_health.get(key)
        return bool(h and float(h.get("cooldown_until") or 0.0) > time.time())

    @staticmethod
    def _cooldown_seconds(kind: str, retry_after: float | None, failures: int) -> float:
        if kind == "rate_limit":
            if retry_after is not None:
                return max(1.0, float(retry_after))
            return min(300.0, 20.0 * (2 ** (min(failures, 4) - 1)))
        if kind in ("auth", "quota"):
            return 300.0
        if kind in ("network", "timeout", "server"):
            return min(120.0, 15.0 * (2 ** (min(failures, 4) - 1)))
        return 0.0

    def _record_provider_success(
        self,
        provider_id: str | None,
        model: str | None = None,
        account: str | None = None,
    ) -> None:
        if not provider_id or self.registry.get(provider_id) is None:
            return
        now = time.time()
        h = self.provider_health.setdefault(provider_id, {})
        h["consecutive_failures"] = 0
        h["cooldown_until"] = 0.0
        h["last_error"] = None
        h["last_error_type"] = None
        h["last_success_at"] = now
        if model:
            h["last_model"] = model
        if account:
            aid = self.registry.account_id(provider_id, account)
            ah = self.account_health.setdefault(aid, {})
            ah["consecutive_failures"] = 0
            ah["cooldown_until"] = 0.0
            ah["last_error"] = None
            ah["last_error_type"] = None
            ah["last_success_at"] = now
            if model:
                ah["last_model"] = model

    def _record_provider_failure(
        self,
        provider_id: str | None,
        *,
        kind: str = "provider_error",
        message: str | None = None,
        model: str | None = None,
        retry_after: float | None = None,
        account: str | None = None,
    ) -> None:
        if not provider_id or self.registry.get(provider_id) is None:
            return
        now = time.time()
        h = self.provider_health.setdefault(provider_id, {})
        failures = int(h.get("consecutive_failures") or 0) + 1
        h["consecutive_failures"] = failures
        h["last_error"] = message
        h["last_error_type"] = kind
        h["last_error_at"] = now
        if model:
            h["last_model"] = model
        if account is None or kind in ("network", "timeout", "server"):
            cooldown = self._cooldown_seconds(kind, retry_after, failures)
            if cooldown > 0:
                h["cooldown_until"] = now + min(cooldown, 900.0)
            elif float(h.get("cooldown_until") or 0.0) <= now:
                h["cooldown_until"] = 0.0
        if account:
            aid = self.registry.account_id(provider_id, account)
            ah = self.account_health.setdefault(aid, {})
            account_failures = int(ah.get("consecutive_failures") or 0) + 1
            ah["consecutive_failures"] = account_failures
            ah["last_error"] = message
            ah["last_error_type"] = kind
            ah["last_error_at"] = now
            if model:
                ah["last_model"] = model
            account_cooldown = self._cooldown_seconds(kind, retry_after, account_failures)
            if account_cooldown > 0:
                ah["cooldown_until"] = now + min(account_cooldown, 900.0)
            elif float(ah.get("cooldown_until") or 0.0) <= now:
                ah["cooldown_until"] = 0.0

    # -- provider usage limits ----------------------------------------------

    def _record_provider_limits(
        self,
        provider_id: str | None,
        model: str | None,
        rate_limit: Any,
        *,
        status: int | None = None,
        source: str | None = None,
        account: str | None = None,
    ) -> None:
        if not provider_id or not isinstance(rate_limit, dict) or self.registry.get(provider_id) is None:
            return
        now = time.time()
        record = {
            "captured_at": iso_time(now),
            "captured_epoch": now,
            "provider": provider_id,
            "model": model,
            "account": account,
            "status": status,
            "source": source,
            "groups": copy.deepcopy(rate_limit.get("groups") or {}),
            "headers": dict(rate_limit.get("headers") or {}),
            "retry_after_s": rate_limit.get("retry_after_s"),
        }
        entry = self.provider_limits.setdefault(
            provider_id, {"latest": None, "by_model": {}, "by_account": {}}
        )
        entry["latest"] = record
        if model:
            entry.setdefault("by_model", {})[model] = record
        if account:
            account_entry = entry.setdefault("by_account", {}).setdefault(
                account, {"latest": None, "by_model": {}}
            )
            account_entry["latest"] = record
            if model:
                account_entry.setdefault("by_model", {})[model] = record

    def _provider_limits_view(self, provider_id: str) -> dict[str, Any]:
        entry = self.provider_limits.get(provider_id) or {}
        latest = entry.get("latest")
        by_model = entry.get("by_model") or {}
        by_account = entry.get("by_account") or {}
        return {
            "latest": copy.deepcopy(latest) if latest else None,
            "by_model": {k: copy.deepcopy(v) for k, v in by_model.items()},
            "by_account": {k: copy.deepcopy(v) for k, v in by_account.items()},
        }

    # -- views -------------------------------------------------------------

    def _run_elapsed(self, run: dict[str, Any], now: float) -> float:
        if run.get("finished_at") is not None and run.get("elapsed_ms") is not None:
            return max(0.0, float(run.get("elapsed_ms") or 0) / 1000.0)
        if run.get("started_at") is None:
            return 0.0
        wait = float(run.get("wait_seconds") or 0.0)
        if run.get("status") == WAITING_INPUT and run.get("waiting_since"):
            wait += max(0.0, now - float(run["waiting_since"]))
        return max(0.0, now - float(run["started_at"]) - wait)

    def run_view(self, run: dict[str, Any], now: float | None = None) -> dict[str, Any]:
        now = time.time() if now is None else now
        requested_provider = run.get("provider") or self.cfg["default_provider"]
        resolved_provider = run.get("resolved_provider")
        view: dict[str, Any] = {
            "id": run["id"],
            "session_id": run["session_id"],
            "instance": run["instance"],
            "status": run["status"],
            "prompt": run["prompt"],
            "provider": resolved_provider or requested_provider,
            "model": run.get("resolved_model") or run.get("model"),
            "provider_requested": requested_provider,
            "model_requested": run.get("model"),
            "created_at": iso_time(run.get("created_at")),
            "started_at": iso_time(run.get("started_at")),
            "finished_at": iso_time(run.get("finished_at")),
            "created_epoch": run.get("created_at"),
            "started_epoch": run.get("started_at"),
            "finished_epoch": run.get("finished_at"),
            "elapsed_s": round(self._run_elapsed(run, now), 2),
            "wait_s": round(float(run.get("wait_seconds") or 0.0), 2),
            "last_activity_at": iso_time(run.get("last_activity_at")),
            "last_activity": run.get("last_activity"),
            "error": run.get("error"),
            "answer_preview": preview(run.get("answer"), 120) if run.get("answer") else None,
            "changed_files": json.loads(run.get("changed_files") or "[]"),
        }
        if run.get("status") == WAITING_INPUT:
            view["pending_approvals"] = [
                approval_view(a) for a in self.db.pending_approvals_for_run(run["id"])
            ]
        return view

    def _config_view(self) -> dict[str, Any]:
        return {
            "max_concurrent": self.cfg["max_concurrent"],
            "run_timeout": self.cfg["run_timeout"],
            "approval_timeout": self.cfg["approval_timeout"],
            "always_approve": bool(self.cfg.get("always_approve")),
            "backend": self.cfg["backend"],
            "default_provider": self.cfg["default_provider"],
            "provider_order": list(self.cfg.get("provider_order") or []),
            "delegate_timeout": self.cfg["delegate_timeout"],
            "delegate_concurrency": self.cfg["delegate_concurrency"],
            "swarm_min_agents": int(self.cfg.get("swarm_min_agents") or 4),
            "swarm_max_agents": int(self.cfg.get("swarm_max_agents") or 12),
            "project_task_timeout": float(self.cfg.get("project_task_timeout") or 3600.0),
            "project_task_provider_attempts": self._provider_attempt_limit(),
            "project_task_test_failure_limit": self._task_test_failure_limit(),
            "review_max_restarts": self._review_max_restarts(),
            "provider_timeout": self.cfg["provider_timeout"],
            "projects_root": str(self._projects_root()),
            "web_host": str(self.cfg.get("web_host") or "127.0.0.1"),
            "web_port": int(self.cfg.get("web_port", 8787)),
        }

    def _swarm_range(self) -> tuple[int, int]:
        try:
            minimum = max(1, int(self.cfg.get("swarm_min_agents") or 4))
        except (TypeError, ValueError):
            minimum = 4
        try:
            maximum = max(1, int(self.cfg.get("swarm_max_agents") or 12))
        except (TypeError, ValueError):
            maximum = 12
        if minimum > maximum:
            minimum, maximum = maximum, minimum
        return minimum, maximum

    def _task_timeout(self) -> float:
        try:
            timeout = float(self.cfg.get("project_task_timeout") or 3600.0)
        except (TypeError, ValueError):
            timeout = 3600.0
        if not math.isfinite(timeout) or timeout <= 0:
            timeout = 3600.0
        return timeout

    def _provider_attempt_limit(self) -> int:
        cfg = getattr(self, "cfg", None) or {}
        try:
            value = int(cfg.get("project_task_provider_attempts") or PROJECT_TASK_MIN_PROVIDERS)
        except (TypeError, ValueError):
            value = PROJECT_TASK_MIN_PROVIDERS
        return min(20, max(1, value))

    def _task_test_failure_limit(self) -> int:
        cfg = getattr(self, "cfg", None) or {}
        try:
            value = int(cfg.get("project_task_test_failure_limit") or PROJECT_TASK_TEST_FAILURE_LIMIT)
        except (TypeError, ValueError):
            value = PROJECT_TASK_TEST_FAILURE_LIMIT
        return min(20, max(1, value))

    def _review_max_restarts(self) -> int:
        cfg = getattr(self, "cfg", None) or {}
        default = int(review_restart.DEFAULT_MAX_RESTARTS)
        try:
            value = int(cfg.get("review_max_restarts") or default)
        except (TypeError, ValueError):
            value = default
        return min(20, max(1, value))

    def _documents_dir(self) -> Path:
        return Path(os.path.realpath(str(Path.home() / "Documents")))

    def _projects_root(self) -> Path:
        raw = str(self.cfg.get("projects_root") or "").strip()
        root = Path(raw).expanduser() if raw else Path.home() / "Documents"
        if not root.is_absolute():
            root = Path.home() / root
        return Path(os.path.realpath(str(root)))

    def _settings_view(self) -> dict[str, Any]:
        env_overrides = {
            key: env_name
            for key, (env_name, _cast) in CONFIG_ENV_VARS.items()
            if os.environ.get(env_name)
        }
        return {
            "settings": {
                "projects_root": str(self._projects_root()),
                "max_concurrent": int(self.cfg["max_concurrent"]),
                "run_timeout": float(self.cfg["run_timeout"]),
                "approval_timeout": float(self.cfg["approval_timeout"]),
                "always_approve": bool(self.cfg.get("always_approve")),
                "default_provider": self.cfg["default_provider"],
                "provider_order": list(self.cfg.get("provider_order") or []),
                "delegate_timeout": float(self.cfg["delegate_timeout"]),
                "delegate_concurrency": int(self.cfg["delegate_concurrency"]),
                "swarm_min_agents": int(self.cfg.get("swarm_min_agents") or 4),
                "swarm_max_agents": int(self.cfg.get("swarm_max_agents") or 12),
                "project_task_timeout": float(self.cfg.get("project_task_timeout") or 3600.0),
                "project_task_provider_attempts": self._provider_attempt_limit(),
                "project_task_test_failure_limit": self._task_test_failure_limit(),
                "review_max_restarts": self._review_max_restarts(),
                "provider_timeout": float(self.cfg["provider_timeout"]),
                "backend": self.cfg["backend"],
                "web_host": str(self.cfg.get("web_host") or "127.0.0.1"),
                "web_port": int(self.cfg.get("web_port", 8787)),
            },
            "config_file": str(config_file_path()),
            "data_dir": str(data_dir()),
            "documents_dir": str(self._documents_dir()),
            "env_overrides": env_overrides,
            "restart_required": list(self.restart_required),
            "needs_restart": bool(self.restart_required),
        }

    async def rpc_settings_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        return self._settings_view()

    @staticmethod
    def _setting_int(value: Any, what: str, minimum: int = 1) -> int:
        if isinstance(value, bool):
            raise RpcError(f"{what} must be a whole number", EXIT_USAGE, "invalid_params")
        if isinstance(value, str):
            text = value.strip()
            if not text:
                raise RpcError(f"{what} must be a whole number", EXIT_USAGE, "invalid_params")
            try:
                number = float(text)
            except ValueError as exc:
                raise RpcError(
                    f"{what} must be a whole number", EXIT_USAGE, "invalid_params"
                ) from exc
        elif isinstance(value, (int, float)):
            number = float(value)
        else:
            raise RpcError(f"{what} must be a whole number", EXIT_USAGE, "invalid_params")
        if not math.isfinite(number) or not number.is_integer():
            raise RpcError(f"{what} must be a whole number", EXIT_USAGE, "invalid_params")
        parsed = int(number)
        if parsed < minimum:
            raise RpcError(f"{what} must be at least {minimum}", EXIT_USAGE, "invalid_params")
        return parsed

    @staticmethod
    def _setting_float(value: Any, what: str) -> float:
        if isinstance(value, bool):
            raise RpcError(f"{what} must be a positive number", EXIT_USAGE, "invalid_params")
        try:
            number = float(value)
        except (TypeError, ValueError) as exc:
            raise RpcError(
                f"{what} must be a positive number", EXIT_USAGE, "invalid_params"
            ) from exc
        if not math.isfinite(number) or number <= 0:
            raise RpcError(f"{what} must be a positive number", EXIT_USAGE, "invalid_params")
        return number

    @staticmethod
    def _setting_bool(value: Any, what: str) -> bool:
        if isinstance(value, bool):
            return value
        if isinstance(value, str):
            text = value.strip().lower()
            if text in ("1", "true", "yes", "on"):
                return True
            if text in ("0", "false", "no", "off"):
                return False
        raise RpcError(f"{what} must be true or false", EXIT_USAGE, "invalid_params")

    async def rpc_settings_update(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        editable = (
            "projects_root",
            "max_concurrent",
            "run_timeout",
            "approval_timeout",
            "always_approve",
            "default_provider",
            "provider_order",
            "delegate_timeout",
            "delegate_concurrency",
            "swarm_min_agents",
            "swarm_max_agents",
            "project_task_timeout",
            "project_task_provider_attempts",
            "project_task_test_failure_limit",
            "review_max_restarts",
            "provider_timeout",
            "backend",
            "web_host",
            "web_port",
        )
        raw = params.get("settings") if isinstance(params.get("settings"), dict) else params
        ignored = {
            "settings",
            "config_file",
            "data_dir",
            "documents_dir",
            "env_overrides",
            "defaults",
            "restart_required",
            "needs_restart",
            "saved",
        }
        unknown = sorted(key for key in raw if key not in editable and key not in ignored)
        if unknown:
            raise RpcError(
                "Unknown setting(s): " + ", ".join(unknown),
                EXIT_USAGE,
                "invalid_params",
                {"editable": list(editable)},
            )
        updates: dict[str, Any] = {}
        if "projects_root" in raw:
            value = raw.get("projects_root")
            if not isinstance(value, str) or not value.strip():
                raise RpcError("projects_root must be a folder path", EXIT_USAGE, "invalid_params")
            path = Path(value.strip()).expanduser()
            if not path.is_absolute():
                path = Path.home() / path
            resolved = Path(os.path.realpath(str(path)))
            if resolved.exists() and not resolved.is_dir():
                raise RpcError(
                    f"projects_root is not a folder: {resolved}", EXIT_USAGE, "invalid_params"
                )
            updates["projects_root"] = str(resolved)
        if "max_concurrent" in raw:
            updates["max_concurrent"] = self._setting_int(raw.get("max_concurrent"), "max_concurrent", 1)
        if "run_timeout" in raw:
            updates["run_timeout"] = self._setting_float(raw.get("run_timeout"), "run_timeout")
        if "approval_timeout" in raw:
            updates["approval_timeout"] = self._setting_float(
                raw.get("approval_timeout"), "approval_timeout"
            )
        if "always_approve" in raw:
            updates["always_approve"] = self._setting_bool(
                raw.get("always_approve"), "always_approve"
            )
        if "delegate_timeout" in raw:
            updates["delegate_timeout"] = self._setting_float(
                raw.get("delegate_timeout"), "delegate_timeout"
            )
        if "delegate_concurrency" in raw:
            updates["delegate_concurrency"] = self._setting_int(
                raw.get("delegate_concurrency"), "delegate_concurrency", 1
            )
        if "swarm_min_agents" in raw:
            updates["swarm_min_agents"] = self._setting_int(
                raw.get("swarm_min_agents"), "swarm_min_agents", 1
            )
        if "swarm_max_agents" in raw:
            updates["swarm_max_agents"] = self._setting_int(
                raw.get("swarm_max_agents"), "swarm_max_agents", 1
            )
        if "project_task_timeout" in raw:
            updates["project_task_timeout"] = self._setting_float(
                raw.get("project_task_timeout"), "project_task_timeout"
            )
        if "provider_timeout" in raw:
            updates["provider_timeout"] = self._setting_float(
                raw.get("provider_timeout"), "provider_timeout"
            )
        for key, label in (
            ("project_task_provider_attempts", "provider attempts per task"),
            ("project_task_test_failure_limit", "test failures before a full restart"),
            ("review_max_restarts", "max reviewer restarts per task"),
        ):
            if key in raw:
                parsed = self._setting_int(raw.get(key), label, 1)
                if parsed > 20:
                    raise RpcError(f"{label} must be at most 20", EXIT_USAGE, "invalid_params")
                updates[key] = parsed
        if "web_host" in raw:
            value = raw.get("web_host")
            if not isinstance(value, str) or not value.strip() or any(ch.isspace() for ch in value.strip()):
                raise RpcError(
                    "web_host must be a hostname or IP address", EXIT_USAGE, "invalid_params"
                )
            updates["web_host"] = value.strip()
        if "web_port" in raw:
            try:
                port = self._setting_int(raw.get("web_port"), "web_port", 0)
            except RpcError:
                raise
            if port > 65535:
                raise RpcError("web_port must be between 0 and 65535", EXIT_USAGE, "invalid_params")
            updates["web_port"] = port
        new_min = updates.get("swarm_min_agents", self.cfg.get("swarm_min_agents", 4))
        new_max = updates.get("swarm_max_agents", self.cfg.get("swarm_max_agents", 12))
        if int(new_max) < int(new_min):
            raise RpcError(
                "swarm_max_agents must be greater than or equal to swarm_min_agents",
                EXIT_USAGE,
                "invalid_params",
            )
        if "default_provider" in raw:
            value = raw.get("default_provider")
            if not isinstance(value, str) or not value.strip():
                raise RpcError(
                    "default_provider must be 'auto' or a provider id", EXIT_USAGE, "invalid_params"
                )
            provider = value.strip().lower()
            if provider != "auto":
                self._validate_provider_id(provider)
            updates["default_provider"] = provider
        if "provider_order" in raw:
            raw_order = raw.get("provider_order")
            if isinstance(raw_order, str):
                items = [item.strip() for item in raw_order.split(",") if item.strip()]
            elif isinstance(raw_order, list):
                items = []
                for item in raw_order:
                    if not isinstance(item, str):
                        raise RpcError(
                            "provider_order must be a list of provider ids", EXIT_USAGE, "invalid_params"
                        )
                    if item.strip():
                        items.append(item.strip())
            else:
                raise RpcError(
                    "provider_order must be a list of provider ids", EXIT_USAGE, "invalid_params"
                )
            order: list[str] = []
            for item in items:
                pid = item.lower()
                if pid in order:
                    continue
                if self.registry.get(pid) is None:
                    raise RpcError(
                        f"Unknown provider '{item}'.",
                        EXIT_USAGE,
                        "unknown_provider",
                        {"available": self.registry.ordered_ids()},
                    )
                order.append(pid)
            updates["provider_order"] = order
        if "backend" in raw:
            value = raw.get("backend")
            if not isinstance(value, str) or value.strip().lower() not in ("freehive", "fake"):
                raise RpcError("backend must be 'freehive' or 'fake'", EXIT_USAGE, "invalid_params")
            updates["backend"] = value.strip().lower()
        restart_required: list[str] = []
        saved_config = ""
        if updates:
            try:
                saved_config = str(update_config_file(updates))
            except OSError as exc:
                raise RpcError(f"could not save settings: {exc}", EXIT_ERROR, "settings_error") from exc
            restart_keys = ("backend", "web_host", "web_port")
            for key, value in updates.items():
                if key == "backend":
                    if value != self.cfg["backend"]:
                        if "backend" not in self.restart_required:
                            self.restart_required.append("backend")
                        restart_required.append("backend")
                    else:
                        with suppress(ValueError):
                            self.restart_required.remove("backend")
                    continue
                self.cfg[key] = value
                if key in restart_keys:
                    changed = value != self._web_startup.get(key)
                    if changed:
                        if key not in self.restart_required:
                            self.restart_required.append(key)
                        restart_required.append(key)
                    else:
                        with suppress(ValueError):
                            self.restart_required.remove(key)
            if "delegate_concurrency" in updates:
                self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
            if "provider_order" in updates:
                self.registry.refresh_order()
            if updates.get("always_approve") is True:
                for appr in self.db.pending_approvals():
                    if str(appr.get("kind") or "").strip().lower() == "shell":
                        continue
                    with suppress(Exception):
                        await self._resolve_approval_request(appr["id"], True, soft=True)
        view = self._settings_view()
        view["saved"] = True
        view["saved_config"] = saved_config
        view["restart_required"] = sorted(set(list(view.get("restart_required") or []) + restart_required))
        view["needs_restart"] = bool(view["restart_required"])
        if restart_required:
            keys = ", ".join(sorted(set(restart_required)))
            self._add_notification(
                "restart_required",
                "Service restart needed",
                "Saved settings need a restart to apply: " + keys,
                level="warning",
                route="settings",
                ref=keys,
            )
        return view

    def _service_info(self) -> dict[str, Any]:
        now = time.time()
        active = self.db.runs_in_status(ACTIVE_STATUSES)
        queued = self.db.queued_runs()
        enabled_providers = sum(
            1 for pid in self.registry.order if (self.registry.get(pid) or {}).get("enabled")
        )
        return {
            "running": True,
            "pid": os.getpid(),
            "version": VERSION,
            "started_at": iso_time(self.started_at),
            "uptime_s": round(now - self.started_at, 2),
            "socket": str(socket_path()),
            "data_dir": str(data_dir()),
            "backend": self.cfg["backend"],
            "config": self._config_view(),
            "providers_total": len(self.registry.order) + len(AGENTIC_PROVIDERS),
            "providers_enabled": enabled_providers + len(AGENTIC_PROVIDERS),
            "active_runs": len(active),
            "queued_runs": len(queued),
            "pending_approvals": len(self.db.pending_approvals()),
            "tui_available": self.tui.available(),
            "tui_binary": self.tui.binary,
            "tui_sessions": sum(1 for session in self.tui.sessions.values() if session.alive),
            "tui_backend": self.tui.backend,
            "tmux_available": bool(tmux_backend.available()),
            "agents": self._agent_status_list(),
            "web": dict(self.web_info),
        }

    # -- argument validation -----------------------------------------------

    @staticmethod
    def _require_string(params: dict[str, Any], key: str, what: str | None = None) -> str:
        value = params.get(key)
        if not isinstance(value, str) or not value.strip():
            raise RpcError(f"{what or key} is required", EXIT_USAGE, "invalid_params")
        return value

    @staticmethod
    def _optional_model(params: dict[str, Any]) -> str | None:
        model = params.get("model")
        if model is None:
            return None
        if not isinstance(model, str) or not model.strip():
            raise RpcError("--model must be a non-empty model name", EXIT_USAGE, "invalid_params")
        return model.strip()

    @staticmethod
    def _optional_provider(params: dict[str, Any]) -> str | None:
        provider = params.get("provider")
        if provider is None:
            return None
        if not isinstance(provider, str) or not provider.strip():
            raise RpcError("--provider must be a provider id or 'auto'", EXIT_USAGE, "invalid_params")
        return provider.strip().lower()

    def _effective_provider(self, provider: str | None) -> str:
        return provider if provider else self.cfg["default_provider"]

    @staticmethod
    def _instance_agent(inst: dict[str, Any] | None) -> str:
        agent = str((inst or {}).get("agent") or "freehive").strip().lower()
        return agent if agent in AGENT_IDS else "freehive"

    def _instance_provider(self, inst: dict[str, Any] | None) -> str:
        agent = self._instance_agent(inst)
        if agent != "freehive":
            return agent
        return self._effective_provider((inst or {}).get("provider"))

    @staticmethod
    def _agent_target(agent: str, model: str | None = None) -> dict[str, Any]:
        meta = AGENT_META.get(agent, {})
        return {
            "provider": agent,
            "label": meta.get("label") or agent,
            "model": model or agent,
            "roles": list(SUBAGENT_ROLES),
        }

    @staticmethod
    def _tui_target() -> dict[str, Any]:
        return Service._agent_target("freebuff-tui")

    def _agentic_available(self, provider_id: str) -> bool:
        if provider_id == "freebuff-tui":
            return bool(self.tui.available())
        return agentic_provider_available(provider_id)

    def _agentic_provider_view(self, provider_id: str) -> dict[str, Any]:
        """Return a provider-shaped view for an installed agentic provider."""
        meta = agentic_provider(provider_id) or {}
        model = str(meta.get("model") or provider_id)
        available = self._agentic_available(provider_id)
        return {
            "id": provider_id,
            "label": meta.get("label") or provider_id,
            "base_url": "",
            "builtin": True,
            "kind": "agentic",
            "agentic": True,
            "enabled": True,
            "keyless": True,
            "configured": True,
            "credential_source": None,
            "credential_env_var": None,
            "env_vars": [],
            "key_count": 0,
            "accounts": [],
            "status": "ready" if available else "unavailable",
            "ready": available,
            "hint": None
            if available
            else "Install the Freebuff CLI or set FH_FREEBUFF_BIN, then restart the service.",
            "roles": list(meta.get("roles") or SUBAGENT_ROLES),
            "default_model": model,
            "models": [model],
            "dynamic_models": False,
            "model_filter": None,
            "aliases": {},
            "rates": {},
            "quota_path": None,
            "key_url": None,
            "notes": meta.get("notes") or "",
            "cooldown_until": None,
            "cooldown_epoch": None,
            "consecutive_failures": 0,
            "last_error": None,
            "last_error_type": None,
            "last_error_at": None,
            "last_success_at": None,
            "last_model": None,
            "rate_limit": None,
            "requires_key": False,
        }

    @staticmethod
    def _agentic_model_entry(view: dict[str, Any]) -> dict[str, Any]:
        return {
            "provider": view["id"],
            "id": view["default_model"],
            "default": True,
            "roles": list(view.get("roles") or []),
            "source": "agentic",
            "available": bool(view.get("ready")),
            "limits": {},
        }

    def _agent_status_list(self) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for aid in AGENT_IDS:
            meta = AGENT_META.get(aid, {})
            if aid == "freehive":
                available = True
                binary: str | None = None
            elif aid == "freebuff-tui":
                available = self.tui.available()
                binary = self.tui.binary
            else:
                binary = binary_for(aid)
                available = agent_available(aid)
            item: dict[str, Any] = {
                "id": aid,
                "label": meta.get("label") or aid,
                "kind": meta.get("kind") or agent_kind(aid),
                "available": available,
                "description": meta.get("description") or "",
            }
            if binary is not None:
                item["binary"] = binary
            if meta.get("keyless"):
                item["keyless"] = True
            credential = meta.get("credential")
            if credential and agent_credential(credential):
                cmeta = agent_credential(credential) or {}
                item["requires_key"] = credential
                item["credential_env_vars"] = list(cmeta.get("api_key_env") or [])
                item["key_url"] = cmeta.get("key_url")
            out.append(item)
        return out

    @staticmethod
    def _tui_dim(env_name: str, default: int, lo: int, hi: int) -> int:
        try:
            value = int(os.environ.get(env_name, "") or default)
        except ValueError:
            value = default
        return max(lo, min(hi, value))

    def _validate_provider_id(self, provider: str | None) -> None:
        if provider and provider != "auto" and self.registry.get(provider) is None:
            raise RpcError(
                f"Unknown provider '{provider}'.",
                EXIT_USAGE,
                "unknown_provider",
                {
                    "available": self.registry.ordered_ids(),
                    "hint": "Run 'fh providers list --json' to see provider ids.",
                },
            )

    @staticmethod
    def _provider_rpc_error(exc: ProviderError | ModelCallError) -> RpcError:
        raw_data = getattr(exc, "data", None)
        data = dict(raw_data) if isinstance(raw_data, dict) else {}
        hint = getattr(exc, "hint", None)
        if hint:
            data.setdefault("hint", hint)
        exit_code = getattr(exc, "exit_code", None)
        if not isinstance(exit_code, int):
            exit_code = EXIT_RUN_FAILED if isinstance(exc, ModelCallError) else EXIT_ERROR
        kind = getattr(exc, "kind", None) or "provider_error"
        message = getattr(exc, "message", None) or str(exc)
        if isinstance(exc, ModelCallError):
            if exc.provider:
                data.setdefault("provider", exc.provider)
            if exc.model:
                data.setdefault("model", exc.model)
            if exc.status is not None:
                data.setdefault("http_status", exc.status)
            if exc.retry_after is not None:
                data.setdefault("retry_after", exc.retry_after)
        return RpcError(message, exit_code, kind, data)

    def _unique_id(self, prefix: str, exists: Any) -> str:
        for _ in range(20):
            candidate = new_id(prefix)
            if not exists(candidate):
                return candidate
        return f"{prefix}_{int(time.time() * 1000):x}"

    async def _resolve_route(
        self,
        provider: str | None,
        model: str | None,
        role: str | None = None,
    ) -> list[dict[str, Any]]:
        try:
            return await asyncio.to_thread(
                self.registry.resolve,
                provider,
                model,
                role,
                is_cooling=self._is_cooling,
                timeout=min(6.0, float(self.cfg["provider_timeout"])),
            )
        except ProviderError as exc:
            raise self._provider_rpc_error(exc) from exc

    # -- RPC: service ------------------------------------------------------

    async def rpc_service_status(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        return self._service_info()

    async def rpc_service_stop(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        self.log.info("stop requested via RPC")
        if self._shutdown_event is not None:
            self._shutdown_event.set()
        return {"stopping": True, "pid": os.getpid()}

    # -- RPC: providers ----------------------------------------------------

    async def rpc_providers_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        views = await asyncio.to_thread(self.registry.all_views, self.provider_health, self.account_health)
        for view in views:
            view["rate_limit"] = self._provider_limits_view(view["id"])["latest"]
        for pid in AGENTIC_PROVIDERS:
            views.append(self._agentic_provider_view(pid))
        return {
            "default_provider": self.cfg["default_provider"],
            "order": self.registry.ordered_ids() + list(AGENTIC_PROVIDERS),
            "ready": sum(1 for v in views if v["ready"]),
            "providers": views,
            "agent_credentials": [self._auth_status_item(pid) for pid in AGENT_CREDENTIALS],
            "warnings": list(self.registry.warnings),
        }

    async def rpc_providers_test(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._optional_provider(params)
        mode = str(params.get("mode") or "health").strip().lower()
        if mode not in ("health", "full"):
            raise RpcError(
                f"Unknown provider test mode '{mode}'.",
                EXIT_USAGE,
                "invalid_params",
                {"hint": "Use 'health' (GET /models only) or 'full' (also send a test prompt)."},
            )
        if provider and is_agentic_provider(provider):
            view = self._agentic_provider_view(provider)
            ok = bool(view["ready"])
            result: dict[str, Any] = {
                "provider": provider,
                "ok": ok,
                "status": "ok" if ok else "unavailable",
                "mode": mode,
                "models": [view["default_model"]],
                "model_count": 1,
                "latency_ms": 0,
                "accounts": [],
            }
            if not ok:
                result["error"] = f"{view['label']} binary not found."
                result["error_type"] = "unavailable"
                result["hint"] = view["hint"]
            return {"ok": ok, "mode": mode, "results": [result]}
        self._validate_provider_id(provider)
        if provider:
            ids = [provider]
        else:
            ids = [pid for pid in self.registry.order if (self.registry.get(pid) or {}).get("enabled")]
        if not ids:
            raise RpcError("No providers are enabled.", EXIT_ERROR, "no_provider")
        timeout = min(8.0, float(self.cfg["provider_timeout"]))
        results: list[dict[str, Any]] = []
        for pid in ids:
            try:
                result = await asyncio.to_thread(self.registry.probe, pid, timeout, mode=mode)
            except ProviderError as exc:
                raise self._provider_rpc_error(exc) from exc
            results.append(result)
            accounts = result.get("accounts") if isinstance(result.get("accounts"), list) else []
            if accounts:
                for acct in accounts:
                    if not isinstance(acct, dict):
                        continue
                    name = str(acct.get("name") or "default")
                    self._record_provider_limits(
                        pid,
                        None,
                        acct.get("rate_limit"),
                        status=acct.get("http_status")
                        if isinstance(acct.get("http_status"), int)
                        else None,
                        source="probe",
                        account=name,
                    )
                    if acct.get("ok"):
                        self._record_provider_success(pid, account=name)
                    elif acct.get("status") == "error":
                        self._record_provider_failure(
                            pid,
                            kind=str(acct.get("error_type") or "provider_error"),
                            message=acct.get("error"),
                            account=name,
                        )
                if result.get("ok"):
                    self._record_provider_success(pid)
            else:
                self._record_provider_limits(
                    pid,
                    None,
                    result.get("rate_limit"),
                    status=result.get("http_status") if isinstance(result.get("http_status"), int) else None,
                    source="probe",
                )
                if result.get("ok"):
                    self._record_provider_success(pid)
                elif result.get("status") == "error":
                    self._record_provider_failure(
                        pid,
                        kind=str(result.get("error_type") or "provider_error"),
                        message=result.get("error"),
                    )
        ok = bool(results) and all(bool(r.get("ok")) for r in results)
        return {"ok": ok, "mode": mode, "results": results}

    async def rpc_providers_reset(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._optional_provider(params)
        if provider == "auto":
            provider = None
        if provider and is_agentic_provider(provider):
            return {"reset": []}
        self._validate_provider_id(provider)
        if provider:
            ids = [provider]
        else:
            ids = [pid for pid in self.provider_health if "::" not in pid]
        for pid in ids:
            h = self.provider_health.get(pid)
            if h is not None:
                h["cooldown_until"] = 0.0
                h["consecutive_failures"] = 0
            for aid, ah in self.account_health.items():
                if aid.startswith(pid + "::"):
                    ah["cooldown_until"] = 0.0
                    ah["consecutive_failures"] = 0
        if not provider:
            for ah in self.account_health.values():
                ah["cooldown_until"] = 0.0
                ah["consecutive_failures"] = 0
        return {"reset": ids}

    # -- RPC: credentials / API keys ---------------------------------------

    def _auth_status_item(self, provider_id: str) -> dict[str, Any]:
        p = self.registry.get(provider_id)
        if p is not None:
            view = self.registry.provider_view(
                provider_id,
                self.provider_health.get(provider_id),
                self.account_health,
            )
            return {
                "provider": provider_id,
                "label": p["label"],
                "kind": "provider",
                "configured": bool(view["configured"]),
                "source": view["credential_source"],
                "key_count": int(view.get("key_count") or 0),
                "accounts": list(view.get("accounts") or []),
                "keyless": bool(p["keyless"]),
                "env_vars": list(p["api_key_env"]),
                "status": view["status"],
                "key_url": p.get("key_url"),
                "notes": p.get("notes") or "",
            }
        if is_agentic_provider(provider_id):
            view = self._agentic_provider_view(provider_id)
            return {
                "provider": provider_id,
                "label": view["label"],
                "kind": "agentic",
                "configured": True,
                "source": None,
                "key_count": 0,
                "accounts": [],
                "keyless": True,
                "env_vars": [],
                "status": view["status"],
                "key_url": None,
                "notes": view["notes"],
            }
        meta = agent_credential(provider_id)
        if meta is None:
            raise RpcError(
                f"Unknown provider '{provider_id}'.",
                EXIT_USAGE,
                "unknown_provider",
                {"available": self.registry.ordered_ids() + list(AGENTIC_PROVIDERS) + list(AGENT_CREDENTIALS)},
            )
        stored = keychain.get_keychain_key(provider_id)
        source: str | None = keychain.stored_source() if stored else None
        if not stored:
            env_key, _var = keychain.env_key(meta.get("api_key_env") or [])
            if env_key:
                source = "environment"
        configured = bool(stored or source == "environment")
        return {
            "provider": provider_id,
            "label": meta["label"],
            "kind": "agent",
            "configured": configured,
            "source": source,
            "key_count": 1 if configured else 0,
            "accounts": ([{"name": "default", "source": source, "env_var": None}] if configured else []),
            "keyless": False,
            "env_vars": list(meta.get("api_key_env") or []),
            "status": "ready" if configured else "needs_key",
            "key_url": meta.get("key_url"),
            "notes": meta.get("notes") or "",
        }

    def _validate_auth_target(self, provider: str) -> None:
        if (
            self.registry.get(provider) is None
            and agent_credential(provider) is None
            and not is_agentic_provider(provider)
        ):
            raise RpcError(
                f"Unknown provider '{provider}'.",
                EXIT_USAGE,
                "unknown_provider",
                {"available": self.registry.ordered_ids() + list(AGENTIC_PROVIDERS) + list(AGENT_CREDENTIALS)},
            )

    async def rpc_auth_status(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = params.get("provider")
        if provider is not None and (not isinstance(provider, str) or not provider.strip()):
            raise RpcError("provider must be a provider id", EXIT_USAGE, "invalid_params")
        pid = provider.strip().lower() if isinstance(provider, str) else None
        if pid:
            self._validate_auth_target(pid)
            if self.registry.get(pid) is not None or is_agentic_provider(pid):
                return {"providers": [self._auth_status_item(pid)], "agent_credentials": []}
            return {"providers": [], "agent_credentials": [self._auth_status_item(pid)]}
        providers = [
            self._auth_status_item(pid)
            for pid in self.registry.ordered_ids() + list(AGENTIC_PROVIDERS)
        ]
        agents = [self._auth_status_item(pid) for pid in AGENT_CREDENTIALS]
        return {"providers": providers, "agent_credentials": agents}

    async def rpc_auth_set(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._require_string(params, "provider", "provider").strip().lower()
        if is_agentic_provider(provider):
            raise RpcError(
                f"Provider '{provider}' is keyless and does not use an API key.",
                EXIT_USAGE,
                "invalid_params",
            )
        self._validate_auth_target(provider)
        key = params.get("key")
        if not isinstance(key, str) or not key.strip():
            raise RpcError("API key is required", EXIT_USAGE, "invalid_params")
        raw_name = params.get("name")
        if raw_name is not None and not isinstance(raw_name, str):
            raise RpcError("account name must be text", EXIT_USAGE, "invalid_params")
        name_given = bool(isinstance(raw_name, str) and raw_name.strip())
        if name_given and agent_credential(provider) is not None:
            raise RpcError("--name is only used for provider API keys", EXIT_USAGE, "invalid_params")
        account: str | None = None
        if name_given:
            try:
                account = keychain.check_account_name(str(raw_name))
            except keychain.KeychainError as exc:
                raise RpcError(str(exc), EXIT_USAGE, "invalid_params") from exc
        try:
            await asyncio.to_thread(keychain.set_key, provider, key.strip(), account)
        except keychain.KeychainError as exc:
            raise RpcError(str(exc), EXIT_ERROR, "keystore_error") from exc
        h = self.provider_health.get(provider)
        if h is not None:
            h["cooldown_until"] = 0.0
            h["consecutive_failures"] = 0
        if self.registry.get(provider) is not None:
            clear_account = account or keychain.DEFAULT_ACCOUNT
            ah = self.account_health.get(self.registry.account_id(provider, clear_account))
            if ah is not None:
                ah["cooldown_until"] = 0.0
                ah["consecutive_failures"] = 0
        out: dict[str, Any] = {
            "provider": provider,
            "stored": True,
            "source": keychain.stored_source(),
            "key_count": len(await asyncio.to_thread(keychain.list_stored_keys, provider)),
        }
        if name_given:
            out["name"] = account
        return out

    async def rpc_auth_remove(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._require_string(params, "provider", "provider").strip().lower()
        if is_agentic_provider(provider):
            raise RpcError(
                f"Provider '{provider}' is keyless and does not use an API key.",
                EXIT_USAGE,
                "invalid_params",
            )
        self._validate_auth_target(provider)
        raw_name = params.get("name")
        if raw_name is not None and not isinstance(raw_name, str):
            raise RpcError("account name must be text", EXIT_USAGE, "invalid_params")
        name_given = bool(isinstance(raw_name, str) and raw_name.strip())
        if name_given and agent_credential(provider) is not None:
            raise RpcError("--name is only used for provider API keys", EXIT_USAGE, "invalid_params")
        account: str | None = None
        if name_given:
            try:
                account = keychain.check_account_name(str(raw_name))
            except keychain.KeychainError as exc:
                raise RpcError(str(exc), EXIT_USAGE, "invalid_params") from exc
        try:
            removed = await asyncio.to_thread(keychain.delete_key, provider, account)
        except keychain.KeychainError as exc:
            raise RpcError(str(exc), EXIT_ERROR, "keystore_error") from exc
        h = self.provider_health.get(provider)
        if h is not None:
            h["cooldown_until"] = 0.0
            h["consecutive_failures"] = 0
        if self.registry.get(provider) is not None:
            if account:
                ah = self.account_health.get(self.registry.account_id(provider, account))
                if ah is not None:
                    ah["cooldown_until"] = 0.0
                    ah["consecutive_failures"] = 0
            else:
                for aid, ah in self.account_health.items():
                    if aid.startswith(provider + "::"):
                        ah["cooldown_until"] = 0.0
                        ah["consecutive_failures"] = 0
        out: dict[str, Any] = {"provider": provider, "removed": bool(removed)}
        if name_given:
            out["name"] = account
        return out

    # -- RPC: instances ----------------------------------------------------

    async def rpc_instance_create(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        name = self._require_string(params, "name", "instance name").strip()
        if not INSTANCE_NAME_RE.match(name):
            raise RpcError(
                "instance name must start with a letter or digit and contain only letters, digits, '.', '_' or '-' (max 64 chars)",
                EXIT_USAGE,
                "invalid_params",
            )
        raw_dir = self._require_string(params, "dir", "--dir")
        candidate = Path(os.path.expanduser(raw_dir))
        if not candidate.is_absolute():
            candidate = Path.cwd() / candidate
        try:
            resolved = os.path.realpath(str(candidate))
        except OSError as exc:
            raise RpcError(f"invalid workspace directory: {exc}", EXIT_USAGE, "invalid_params") from exc
        if not os.path.isdir(resolved):
            raise RpcError(f"workspace directory does not exist: {resolved}", EXIT_USAGE, "invalid_params")
        model = self._optional_model(params)
        provider = self._optional_provider(params)
        agent_raw = params.get("agent")
        agent = "freehive"
        if agent_raw is not None:
            if not isinstance(agent_raw, str) or agent_raw.strip().lower() not in AGENT_IDS:
                raise RpcError(
                    "--agent must be one of: " + ", ".join(AGENT_IDS),
                    EXIT_USAGE,
                    "invalid_params",
                )
            agent = agent_raw.strip().lower()
        if agent != "freehive":
            if provider and provider != agent:
                raise RpcError(f"--provider is not used with --agent {agent}", EXIT_USAGE, "invalid_params")
            if model is not None and not agent_allows_model(agent):
                raise RpcError(f"--model is not used with --agent {agent}", EXIT_USAGE, "invalid_params")
            provider = agent
            if not agent_allows_model(agent):
                model = None
        else:
            if provider in NON_FREEHIVE_AGENTS:
                if model is not None and not agent_allows_model(provider):
                    raise RpcError(
                        f"--model is not used with the {provider} agent",
                        EXIT_USAGE,
                        "invalid_params",
                    )
            else:
                self._validate_provider_id(provider)
        if self.db.get_instance(name) is not None:
            raise RpcError(f"instance '{name}' already exists", EXIT_ERROR, "already_exists")
        inst = self.db.create_instance(name, resolved, provider, model, time.time(), agent=agent)
        view: dict[str, Any] = {
            "name": inst["name"],
            "dir": inst["dir"],
            "agent": self._instance_agent(inst),
            "provider": self._instance_provider(inst),
            "model": inst["model"],
            "created_at": iso_time(inst["created_at"]),
        }
        if agent == "freebuff-tui":
            view["tui_available"] = self.tui.available()
            view["tui_binary"] = self.tui.binary
        elif agent in CLI_AGENT_IDS:
            view["agent_available"] = agent_available(agent)
            view["agent_binary"] = binary_for(agent)
        return view

    async def rpc_instance_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        now = time.time()
        active = self.db.runs_in_status(ACTIVE_STATUSES)
        items = []
        for inst in self.db.list_instances():
            active_run = next((r for r in active if r["instance"] == inst["name"]), None)
            items.append(
                {
                    "name": inst["name"],
                    "dir": inst["dir"],
                    "agent": self._instance_agent(inst),
                    "provider": self._instance_provider(inst),
                    "model": inst["model"],
                    "created_at": iso_time(inst["created_at"]),
                    "sessions": self.db.session_count_for_instance(inst["name"]),
                    "active_run": self.run_view(active_run, now) if active_run else None,
                    "queued": self.db.count_runs_for_instance(inst["name"], (QUEUED,)),
                }
            )
        return {"instances": items}

    async def rpc_instance_remove(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        name = self._require_string(params, "name", "instance name").strip()
        inst = self.db.get_instance(name)
        if inst is None:
            raise RpcError(f"instance '{name}' not found", EXIT_NOT_FOUND, "not_found")
        busy = self.db.count_runs_for_instance(name, (QUEUED,) + ACTIVE_STATUSES)
        if busy:
            raise RpcError(
                f"instance '{name}' has {busy} queued or active run(s); cancel them first",
                EXIT_ERROR,
                "instance_busy",
            )
        self.db.delete_instance(name)
        return {"removed": name, "dir": inst["dir"]}

    # -- RPC: projects -----------------------------------------------------

    def _provider_ready(self, provider_id: str) -> bool:
        p = self.registry.get(provider_id)
        if not p or not p.get("enabled"):
            return False
        if not p.get("default_model") and not p.get("models") and not p.get("dynamic_models"):
            return False
        if p.get("keyless"):
            return True
        try:
            return bool(self.registry.credentials(provider_id))
        except Exception:
            return False

    def _strongest_model(self, provider_id: str) -> str | None:
        p = self.registry.get(provider_id)
        if not p:
            return None
        models = list(p.get("models") or [])
        best: tuple[float, str] | None = None
        for model, rate in (p.get("rates") or {}).items():
            if models and model not in models:
                continue
            match = re.search(r"(\d+(?:\.\d+)?)", str(rate))
            if not match:
                continue
            score = float(match.group(1))
            if best is None or score > best[0]:
                best = (score, model)
        if best is not None:
            return p["aliases"].get(best[1], best[1])
        if p.get("default_model"):
            return str(p["default_model"])
        return models[0] if models else None

    def _project_orchestrator_options(self) -> list[dict[str, Any]]:
        options: list[dict[str, Any]] = []
        api_ready = self._provider_ready("freebuff")
        tui_ready = self.tui.available()
        if api_ready:
            note = "FreeBuff API · strongest model: " + str(self._strongest_model("freebuff") or "default")
        elif tui_ready:
            note = "FreeBuff TUI agent (installed freebuff CLI)"
        else:
            note = "Needs a FreeBuff API key or the installed FreeBuff CLI"
        options.append(
            {
                "id": PROJECT_ORCHESTRATOR_DEFAULT,
                "label": "FreeBuff (default)",
                "kind": "default",
                "available": bool(api_ready or tui_ready),
                "note": note,
            }
        )
        options.append(
            {
                "id": "auto",
                "label": "Auto (best available free provider)",
                "kind": "auto",
                "available": True,
                "note": "Uses the provider order.",
            }
        )
        for pid in self.registry.ordered_ids():
            if pid == "freebuff":
                continue
            p = self.registry.get(pid) or {}
            if not p.get("enabled"):
                continue
            options.append(
                {
                    "id": pid,
                    "label": p.get("label") or pid,
                    "kind": "provider",
                    "available": self._provider_ready(pid),
                    "note": "Most powerful model: " + str(self._strongest_model(pid) or "default"),
                }
            )
        for aid in AGENT_IDS:
            if aid == "freehive":
                continue
            meta = AGENT_META.get(aid, {})
            if aid == "freebuff-tui":
                available = tui_ready
            elif aid in CLI_AGENT_IDS:
                available = bool(agent_available(aid))
            else:
                available = True
            options.append(
                {
                    "id": aid,
                    "label": meta.get("label") or aid,
                    "kind": "agentic" if is_agentic_provider(aid) else "agent",
                    "available": available,
                    "note": (agentic_provider(aid) or {}).get("notes")
                    or meta.get("description")
                    or "",
                }
            )
        return options

    def _normalize_orchestrator(self, params: dict[str, Any], default: str | None = None) -> str:
        raw = params.get("orchestrator")
        if raw is None or (isinstance(raw, str) and not raw.strip()):
            return default or PROJECT_ORCHESTRATOR_DEFAULT
        if not isinstance(raw, str):
            raise RpcError("orchestrator must be a provider or agent id", EXIT_USAGE, "invalid_params")
        value = raw.strip().lower()
        if value in ("freebuff", "auto") or value in NON_FREEHIVE_AGENTS or self.registry.get(value) is not None:
            return value
        raise RpcError(
            f"Unknown orchestrator '{raw}'.",
            EXIT_USAGE,
            "unknown_orchestrator",
            {"available": [option["id"] for option in self._project_orchestrator_options()]},
        )

    # -- metrics -----------------------------------------------------------

    @staticmethod
    def _metric_text(value: Any) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        return text or None

    def _reconcile_metric_keys(self) -> None:
        present: list[tuple[str, str | None, str]] = []
        for pid in self.registry.ordered_ids():
            provider = self.registry.get(pid) or {}
            try:
                creds = self.registry.credentials(pid)
            except Exception:
                creds = []
            for cred in creds:
                key = cred.get("key")
                if key:
                    present.append((pid, cred.get("name"), str(key)))
            if provider.get("keyless"):
                continue
        amp_key = keychain.get_keychain_key("amp")
        if amp_key:
            present.append(("amp", "default", amp_key))
        self.metrics.reconcile_keys(present)

    def _resolve_metric_key_id(
        self,
        provider: str | None,
        account: str | None = None,
        api_key: str | None = None,
        source: str = "run",
    ) -> str | None:
        provider_n = self._metric_text(provider)
        if not provider_n or not api_key:
            return None
        source_n = source if source in ALLOWED_CALL_SOURCES else "run"
        try:
            return self.metrics.register_key(
                provider_n,
                account or "default",
                str(api_key),
                source_n,
            )
        except Exception:
            return None

    def _metric_event_identity(
        self,
        source: str,
        *,
        project: str | None = None,
        task_id: str | None = None,
        run_id: str | None = None,
        role: str | None = None,
    ) -> dict[str, Any]:
        return {
            "source": source if source in ALLOWED_CALL_SOURCES else "run",
            "project": self._metric_text(project),
            "task_id": self._metric_text(task_id),
            "run_id": self._metric_text(run_id),
            "role": self._metric_text(role),
        }

    def _record_model_call_metric(
        self,
        *,
        provider: str | None = None,
        model: str | None = None,
        account: str | None = None,
        api_key: str | None = None,
        agent: str | None = None,
        role: str | None = None,
        source: str = "run",
        project: str | None = None,
        task_id: str | None = None,
        run_id: str | None = None,
        ok: bool = True,
        error_type: str | None = None,
        elapsed_ms: int | None = None,
        usage: Any = None,
    ) -> None:
        metrics = getattr(self, "metrics", None)
        if metrics is None:
            return
        source_n = source if source in ALLOWED_CALL_SOURCES else "run"
        key_id = self._resolve_metric_key_id(provider, account, api_key, source_n)
        usage_data = usage if isinstance(usage, dict) else {}
        prompt_tokens = usage_data.get("prompt_tokens") or usage_data.get("prompt")
        completion_tokens = usage_data.get("completion_tokens") or usage_data.get("completion")
        total_tokens = usage_data.get("total_tokens") or usage_data.get("total")
        try:
            metrics.record_call(
                key_id=key_id,
                provider=provider,
                model=model,
                account=account,
                agent=agent,
                role=role,
                source=source_n,
                project=project,
                task_id=task_id,
                run_id=run_id,
                ok=ok,
                error_type=error_type,
                elapsed_ms=elapsed_ms,
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                total_tokens=total_tokens,
            )
        except Exception as exc:
            self.log.warning("could not record model call metric: %s", exc)

    def _handle_metric_event(
        self,
        etype: str,
        data: dict[str, Any],
        *,
        source: str = "run",
        session_id: str | None = None,
    ) -> None:
        if etype not in ("model_call", "provider_error"):
            return
        provider = str(data.get("provider") or "") or None
        model = data.get("model")
        account = str(data.get("account") or "") or None
        ok = data.get("ok") is not False and not data.get("error_type")
        elapsed_raw = data.get("elapsed_ms")
        elapsed_ms = (
            int(elapsed_raw)
            if isinstance(elapsed_raw, (int, float)) and not isinstance(elapsed_raw, bool)
            else None
        )
        self._record_model_call_metric(
            provider=provider,
            model=str(model) if model else None,
            account=account,
            role=str(data.get("role") or "") or None,
            source=source,
            run_id=session_id,
            ok=ok,
            error_type=str(data.get("error_type") or "") or None,
            elapsed_ms=elapsed_ms,
            usage=data.get("usage"),
        )

    # -- project helpers ---------------------------------------------------

    @staticmethod
    def _project_agent_view(row: dict[str, Any]) -> dict[str, Any]:
        return {
            "name": row["name"],
            "agent": row.get("agent") or "freehive",
            "role": row.get("role") or DEFAULT_ROLE,
            "provider": row.get("provider"),
            "model": row.get("model"),
            "created_at": iso_time(row.get("created_at")),
        }

    @staticmethod
    def _project_plan_payload(answer: str) -> dict[str, Any] | None:
        """Return the JSON plan object from an orchestrator answer, or None."""
        text = (answer or "").strip()
        candidates = [text]
        candidates.extend(re.findall(r"```(?:json)?\s*(.*?)```", text, re.S | re.I))
        if "{" in text and "}" in text:
            candidates.append(text[text.find("{") : text.rfind("}") + 1])
        for candidate in candidates:
            candidate = (candidate or "").strip()
            if not candidate:
                continue
            try:
                parsed = json.loads(candidate)
            except Exception:
                continue
            if isinstance(parsed, dict) and isinstance(parsed.get("tasks"), list):
                return parsed
        return None

    @staticmethod
    def _extract_project_plan_full(
        answer: str,
        request: str = "",
    ) -> tuple[str, list[str], list[dict[str, Any]], list[dict[str, Any]]]:
        """Parse a plan answer into summary, plan requirements, tests and tasks."""
        text = (answer or "").strip()
        payload = Service._project_plan_payload(answer)
        if payload is None:
            requirements = [verify.fallback_requirement(text or "Complete the project")]
            return text, requirements, verify.fallback_plan_tests(requirements), []
        summary = str(payload.get("summary") or "").strip() or text
        raw_reqs = verify.first_field(payload, verify.REQUIREMENT_KEYS)
        requirements = verify.normalize_requirements(raw_reqs)
        if not requirements:
            requirements = [verify.fallback_requirement(summary or request or "Complete the project")]
        raw_tests = verify.first_field(payload, verify.TEST_KEYS)
        if isinstance(raw_tests, str):
            raw_tests = plandoc._as_test_value(raw_tests)
        plan_tests = verify.normalize_tests(raw_tests, requirements)
        if not plan_tests:
            plan_tests = verify.fallback_plan_tests(requirements)
        raw_items = list(payload.get("tasks") or [])
        defaults = {
            "files": payload.get("files"),
            "fileMode": payload.get("fileMode") or payload.get("file_mode"),
            "noFiles": payload.get("noFiles") or payload.get("no_files"),
        }
        tasks: list[dict[str, Any]] = []
        raw_deps: list[Any] = []
        for index, item in enumerate(raw_items, start=1):
            raw_task: dict[str, Any] = {}
            if isinstance(item, str):
                prompt = item.strip()
                title = prompt[:60] or f"Task {index}"
                role = DEFAULT_ROLE
            elif isinstance(item, dict):
                raw_task = item
                prompt = str(
                    item.get("prompt") or item.get("task") or item.get("title") or ""
                ).strip()
                title = str(
                    item.get("title") or item.get("name") or prompt[:60] or f"Task {index}"
                ).strip()
                role = str(item.get("role") or DEFAULT_ROLE).strip().lower()
                if role not in SUBAGENT_ROLES:
                    role = DEFAULT_ROLE
            else:
                continue
            if not prompt:
                continue
            file_info = orchestrate.normalize_task_files(raw_task, defaults)
            req_value = verify.first_field(raw_task, verify.REQUIREMENT_KEYS)
            task_reqs = verify.normalize_requirements(req_value)
            if not task_reqs:
                task_reqs = [verify.fallback_requirement(title)]
            test_value = verify.first_field(raw_task, verify.TEST_KEYS)
            if isinstance(test_value, str):
                test_value = plandoc._as_test_value(test_value)
            task_tests = verify.normalize_tests(test_value, task_reqs)
            if not task_tests:
                task_tests = verify.fallback_task_tests(task_reqs)
            tasks.append(
                {
                    "id": f"task_{index}",
                    "title": title[:200],
                    "prompt": prompt,
                    "role": role,
                    "status": "pending",
                    "agent": None,
                    "files": file_info["files"],
                    "file_mode": file_info["file_mode"],
                    "read_only": file_info["read_only"],
                    "depends_on": [],
                    "requirements": task_reqs,
                    "tests": task_tests,
                    "test_failures": 0,
                    "test_restarts": 0,
                }
            )
            raw_deps.append(item.get("dependsOn") if isinstance(item, dict) else None)
        count = len(raw_items)
        existing_ids = {str(task["id"]) for task in tasks}
        for task, raw_dep in zip(tasks, raw_deps):
            deps = orchestrate.normalize_dependencies(
                raw_dep, count=count, self_id=str(task["id"])
            )
            task["depends_on"] = [dep for dep in deps if dep in existing_ids]
        return summary, requirements, plan_tests, tasks

    @staticmethod
    def _extract_project_plan(answer: str) -> tuple[str, list[dict[str, Any]]]:
        summary, _requirements, _tests, tasks = Service._extract_project_plan_full(answer)
        return summary, tasks

    @staticmethod
    def _extract_project_plan_legacy(answer: str) -> tuple[str, list[dict[str, Any]]]:
        text = (answer or "").strip()
        candidates = [text]
        candidates.extend(re.findall(r"```(?:json)?\s*(.*?)```", text, re.S | re.I))
        if "{" in text and "}" in text:
            candidates.append(text[text.find("{") : text.rfind("}") + 1])
        data: dict[str, Any] | None = None
        for candidate in candidates:
            candidate = (candidate or "").strip()
            if not candidate:
                continue
            try:
                parsed = json.loads(candidate)
            except Exception:
                continue
            if isinstance(parsed, dict) and isinstance(parsed.get("tasks"), list):
                data = parsed
                break
        if data is None:
            return text, []
        summary = str(data.get("summary") or "").strip() or text
        raw_items = list(data.get("tasks") or [])
        defaults = {
            "files": data.get("files"),
            "fileMode": data.get("fileMode") or data.get("file_mode"),
            "noFiles": data.get("noFiles") or data.get("no_files"),
        }
        tasks: list[dict[str, Any]] = []
        raw_deps: list[Any] = []
        for index, item in enumerate(raw_items, start=1):
            raw_task: dict[str, Any] = {}
            if isinstance(item, str):
                prompt = item.strip()
                title = prompt[:60] or f"Task {index}"
                role = DEFAULT_ROLE
            elif isinstance(item, dict):
                raw_task = item
                prompt = str(
                    item.get("prompt") or item.get("task") or item.get("title") or ""
                ).strip()
                title = str(
                    item.get("title") or item.get("name") or prompt[:60] or f"Task {index}"
                ).strip()
                role = str(item.get("role") or DEFAULT_ROLE).strip().lower()
                if role not in SUBAGENT_ROLES:
                    role = DEFAULT_ROLE
            else:
                continue
            if not prompt:
                continue
            file_info = orchestrate.normalize_task_files(
                raw_task,
                {
                    "files": defaults["files"],
                    "fileMode": defaults["fileMode"],
                    "noFiles": defaults["noFiles"],
                },
            )
            tasks.append(
                {
                    "id": f"task_{index}",
                    "title": title[:200],
                    "prompt": prompt,
                    "role": role,
                    "status": "pending",
                    "agent": None,
                    "files": file_info["files"],
                    "file_mode": file_info["file_mode"],
                    "read_only": file_info["read_only"],
                    "depends_on": [],
                }
            )
            raw_deps.append(item.get("dependsOn") if isinstance(item, dict) else None)
        count = len(raw_items)
        existing_ids = {str(task["id"]) for task in tasks}
        for task, raw_dep in zip(tasks, raw_deps):
            deps = orchestrate.normalize_dependencies(
                raw_dep, count=count, self_id=str(task["id"])
            )
            task["depends_on"] = [dep for dep in deps if dep in existing_ids]
        return summary, tasks

    @staticmethod
    def _decode_project_plan(raw: str | None) -> dict[str, Any] | None:
        if not raw:
            return None
        try:
            plan = json.loads(raw)
        except Exception:
            return None
        return plan if isinstance(plan, dict) else None

    def _project_view(self, project: dict[str, Any]) -> dict[str, Any]:
        plan = self._decode_project_plan(project.get("plan"))
        agents = [self._project_agent_view(row) for row in self.db.list_project_agents(project["name"])]
        return {
            "name": project["name"],
            "description": project.get("description") or "",
            "directory": project["directory"],
            "exists": os.path.isdir(project["directory"]),
            "orchestrator": project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT,
            "model": project.get("orchestrator_model"),
            "created_at": iso_time(project.get("created_at")),
            "updated_at": iso_time(project.get("updated_at")),
            "agents": agents,
            "plan": plan,
            "plan_status": (plan or {}).get("status"),
            "agent_activity": self._project_agent_activity(project["name"], plan, agents),
        }

    # -- live agent internals ----------------------------------------------

    def _activity_store(self, project_name: str) -> dict[str, dict[str, Any]]:
        store = getattr(self, "agent_activity", None)
        if store is None:
            store = {}
            self.agent_activity = store
        by_project = store.setdefault(project_name, {})
        if len(by_project) > 100:
            oldest = sorted(
                by_project.items(), key=lambda item: float(item[1].get("updated_ts") or 0)
            )
            for key, _entry in oldest[: max(0, len(by_project) - 100)]:
                by_project.pop(key, None)
        return by_project

    def _activity_update(self, project_name: str, key: str, **fields: Any) -> dict[str, Any]:
        now = time.time()
        by_project = self._activity_store(project_name)
        entry = by_project.get(key)
        if entry is None:
            entry = {
                "key": key,
                "events": [],
                "tool_calls": [],
                "output_parts": [],
                "changed_files": [],
                "attempts": [],
                "model_calls": 0,
                "created_at": iso_time(now),
                "created_ts": now,
            }
            by_project[key] = entry
        entry.update(fields)
        entry["updated_at"] = iso_time(now)
        entry["updated_ts"] = now
        return entry

    def _activity_start_task(
        self,
        project_name: str,
        task: dict[str, Any],
        *,
        input_text: str,
        role: str,
        worker: dict[str, Any] | None = None,
    ) -> None:
        tid = str(task.get("id") or "")
        if not tid:
            return
        worker = worker or {}
        now = time.time()
        entry = self._activity_update(
            project_name,
            f"task:{tid}",
            kind="task",
            task_id=tid,
            title=str(task.get("title") or tid),
            status="running",
            phase="starting",
            role=role,
            agent=task.get("agent") or worker.get("name") or "",
            agent_type=task.get("agent_type") or worker.get("agent") or "freehive",
            worker=task.get("worker") or worker.get("name") or "",
            provider=task.get("provider") or worker.get("provider") or "",
            model=task.get("model") or worker.get("model") or "",
            attempt=int(task.get("attempt") or 0),
            input_text=input_text,
            output_parts=[],
            output_text="",
            answer="",
            current_activity="Starting worker…",
            tool_calls=[],
            changed_files=[],
            error="",
            hint="",
            verification=None,
            started_at=iso_time(now),
            finished_at=None,
            model_calls=0,
            reset_ts=now,
        )
        entry["events"] = []
        self._activity_event(
            project_name,
            f"task:{tid}",
            "attempt_started",
            f"Attempt {int(task.get('attempt') or 0) + 1} started with "
            f"{(entry.get('agent') or entry.get('agent_type') or 'worker')}",
        )

    def _activity_event(
        self,
        project_name: str,
        key: str,
        kind: str,
        text: str,
        *,
        output: str | None = None,
        files: list[str] | None = None,
        **data: Any,
    ) -> None:
        now = time.time()
        by_project = self._activity_store(project_name)
        entry = by_project.get(key)
        if entry is None:
            entry = self._activity_update(project_name, key)
        event = {
            "type": kind,
            "text": str(text or "")[:4000],
            "at": iso_time(now),
            "ts": now,
        }
        for k, v in data.items():
            if v is not None:
                event[k] = v
        events = entry.setdefault("events", [])
        events.append(event)
        if len(events) > 80:
            del events[:-80]
        if isinstance(text, str) and text.strip():
            entry["current_activity"] = text.strip()[:2000]
        if kind == "tool_call":
            tool_calls = entry.setdefault("tool_calls", [])
            tool_calls.append(
                {
                    "name": str(data.get("name") or "tool"),
                    "input": str(data.get("input") or "")[:2000],
                    "at": event["at"],
                }
            )
            if len(tool_calls) > 60:
                del tool_calls[:-60]
        if output is not None and str(output).strip():
            parts = entry.setdefault("output_parts", [])
            parts.append(str(output))
            combined = "\n".join(parts)
            if len(combined) > 12000:
                combined = combined[-12000:]
            entry["output_text"] = combined
        if files:
            changed = entry.setdefault("changed_files", [])
            for path in files:
                if isinstance(path, str) and path and path not in changed:
                    changed.append(path)
        entry["updated_at"] = event["at"]
        entry["updated_ts"] = now

    @staticmethod
    def _activity_view_entry(
        entry: dict[str, Any],
        *,
        task: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        task = task or {}
        events = entry.get("events") or []
        tool_calls = entry.get("tool_calls") or []
        output_text = entry.get("output_text") or ""
        if not output_text:
            output_text = str(entry.get("answer") or task.get("answer") or "")
        return {
            "key": entry.get("key"),
            "kind": entry.get("kind") or ("task" if task else "orchestrator"),
            "task_id": entry.get("task_id") or (str(task.get("id")) if task.get("id") is not None else None),
            "title": entry.get("title") or task.get("title") or entry.get("task_id") or "Orchestrator",
            "status": "restarting" if entry.get("status") == "restarting" else (task.get("status") or entry.get("status") or "pending"),
            "phase": entry.get("phase") or "",
            "agent": entry.get("agent") or task.get("agent") or "",
            "agent_type": entry.get("agent_type") or task.get("agent_type") or "",
            "worker": entry.get("worker") or task.get("worker") or "",
            "role": entry.get("role") or task.get("role") or "",
            "provider": task.get("provider") or entry.get("provider") or "",
            "model": task.get("model") or entry.get("model") or "",
            "attempt": int(task.get("attempt") or entry.get("attempt") or 0),
            "test_failures": int(task.get("test_failures") or 0),
            "test_restarts": int(task.get("test_restarts") or 0),
            "restarted_dependencies": list(task.get("restarted_dependencies") or []),
            "input": {
                "prompt": str(task.get("prompt") or entry.get("input_text") or ""),
                "full_prompt": str(entry.get("input_text") or task.get("prompt") or ""),
                "requirements": list(task.get("requirements") or []),
                "tests": list(task.get("tests") or []),
                "review_feedback": list(task.get("review_feedback") or []),
                "depends_on": list(task.get("depends_on") or []),
            },
            "output": {
                "current": entry.get("current_activity") or "",
                "text": output_text,
                "answer": str(task.get("answer") or entry.get("answer") or ""),
            },
            "internals": {
                "events": events,
                "tool_calls": tool_calls,
                "changed_files": list(entry.get("changed_files") or task.get("changed_files") or []),
                "attempts": list(entry.get("attempts") or task.get("attempts") or []),
                "usage": entry.get("usage"),
                "model_calls": int(entry.get("model_calls") or 0),
                "verification": task.get("verification") or entry.get("verification"),
                "error": str(task.get("error") or entry.get("error") or ""),
                "hint": str(task.get("hint") or entry.get("hint") or ""),
                "started_at": entry.get("started_at") or task.get("started_at"),
                "finished_at": entry.get("finished_at") or task.get("finished_at"),
                "elapsed_ms": task.get("elapsed_ms"),
                "updated_at": entry.get("updated_at"),
                "review_feedback_history": list(task.get("review_feedback_history") or []),
            },
        }

    def _project_agent_activity(
        self,
        project_name: str,
        plan: dict[str, Any] | None,
        agents: list[dict[str, Any]] | None = None,
    ) -> dict[str, Any]:
        store = (getattr(self, "agent_activity", None) or {}).get(project_name, {})
        now = time.time()
        entries: list[tuple[int, int, dict[str, Any]]] = []
        orch = store.get("orchestrator")
        plan_status = str((plan or {}).get("status") or "")
        if orch and (
            orch.get("status") == "running"
            or plan_status == "planning"
            or now - float(orch.get("updated_ts") or 0) < 900
        ):
            entries.append((0, 0, self._activity_view_entry(orch)))
        tasks = plan.get("tasks") if isinstance((plan or {}).get("tasks"), list) else []
        priority = {
            "running": 0,
            "failed": 1,
            "cancelled": 2,
            "skipped": 3,
            "pending": 4,
            "succeeded": 5,
        }
        for index, task in enumerate(tasks):
            if not isinstance(task, dict):
                continue
            tid = str(task.get("id") or "")
            act = store.get(f"task:{tid}") or {
                "key": f"task:{tid}",
                "kind": "task",
                "task_id": tid,
                "title": task.get("title") or tid,
                "status": task.get("status") or "pending",
                "role": task.get("role") or "",
                "events": [],
                "tool_calls": [],
                "output_parts": [],
                "changed_files": [],
                "attempts": [],
                "model_calls": 0,
            }
            view = self._activity_view_entry(act, task=task)
            entries.append((priority.get(str(view.get("status") or ""), 6), index + 1, view))
        entries.sort(key=lambda item: (item[0], item[1]))
        views = [item[2] for item in entries]
        working = sum(1 for item in views if item.get("status") == "running")
        return {
            "generated_at": iso_time(now),
            "working": working,
            "entries": views,
        }

    @staticmethod
    def _is_inside(root: Path, path: Path) -> bool:
        try:
            return os.path.commonpath([str(root), str(path)]) == str(root)
        except ValueError:
            return False

    def _resolve_project_path(self, root: Path, value: str) -> Path:
        raw = value.strip()
        path = Path(raw).expanduser()
        if not path.is_absolute():
            path = root / path
        resolved = Path(os.path.realpath(str(path)))
        if not self._is_inside(root, resolved):
            raise RpcError(
                f"folder must be inside the projects root: {root}",
                EXIT_USAGE,
                "invalid_params",
                {"projects_root": str(root)},
            )
        return resolved

    def _project_child_folders(self, root: Path, current: Path) -> list[dict[str, str]]:
        folders: list[dict[str, str]] = []
        try:
            children = sorted(current.iterdir(), key=lambda item: item.name.lower())
        except OSError as exc:
            raise RpcError(f"could not read folder: {exc}", EXIT_ERROR, "project_error") from exc
        for child in children:
            if child.name.startswith("."):
                continue
            try:
                if not child.is_dir():
                    continue
                real = Path(os.path.realpath(str(child)))
            except OSError:
                continue
            if not self._is_inside(root, real):
                continue
            folders.append(
                {
                    "name": child.name,
                    "path": str(child),
                    "relative_path": os.path.relpath(str(child), str(root)),
                }
            )
        return folders

    def _project_all_folders(self, root: Path, max_depth: int = 4, limit: int = 500) -> list[dict[str, str]]:
        folders: list[dict[str, str]] = []
        if not root.is_dir():
            return folders

        def walk(current: Path, depth: int) -> None:
            if depth > max_depth or len(folders) >= limit:
                return
            for entry in self._project_child_folders(root, current):
                folders.append(entry)
                if len(folders) >= limit:
                    return
                walk(Path(entry["path"]), depth + 1)

        with suppress(RpcError, OSError):
            walk(root, 1)
        return folders

    def _project_folder_listing(self, value: str | None) -> dict[str, Any]:
        root = self._projects_root()
        if not root.exists():
            return {
                "root": str(root),
                "path": str(root),
                "relative_path": "",
                "parent": None,
                "exists": False,
                "folders": [],
            }
        if not root.is_dir():
            raise RpcError(f"projects root is not a folder: {root}", EXIT_USAGE, "invalid_params")
        current = root if not value or not value.strip() else self._resolve_project_path(root, value)
        rel = "" if current == root else os.path.relpath(str(current), str(root))
        if not current.is_dir():
            parent: str | None = None
            if current != root:
                parent_path = current.parent
                parent = "" if parent_path == root else os.path.relpath(str(parent_path), str(root))
                if not self._is_inside(root, Path(os.path.realpath(str(parent_path)))):
                    parent = None
            return {
                "root": str(root),
                "path": str(current),
                "relative_path": rel,
                "parent": parent,
                "exists": False,
                "folders": [],
            }
        parent = None
        if current != root:
            parent_path = current.parent
            parent = "" if parent_path == root else os.path.relpath(str(parent_path), str(root))
        return {
            "root": str(root),
            "path": str(current),
            "relative_path": rel,
            "parent": parent,
            "exists": True,
            "folders": self._project_child_folders(root, current),
        }

    async def rpc_project_folders(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        path = params.get("path")
        if path is not None and not isinstance(path, str):
            raise RpcError("path must be text", EXIT_USAGE, "invalid_params")
        return self._project_folder_listing(path)

    async def rpc_project_create(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        name = self._require_string(params, "name", "project name").strip()
        if not INSTANCE_NAME_RE.match(name):
            raise RpcError(
                "project name must start with a letter or digit and contain only letters, digits, '.', '_' or '-' (max 64 chars)",
                EXIT_USAGE,
                "invalid_params",
            )
        if self.db.get_project(name) is not None:
            raise RpcError(f"project '{name}' already exists", EXIT_ERROR, "already_exists")
        description_raw = params.get("description")
        if description_raw is not None and not isinstance(description_raw, str):
            raise RpcError("description must be text", EXIT_USAGE, "invalid_params")
        description = (description_raw or "").strip()
        orchestrator = self._normalize_orchestrator(params, default=PROJECT_ORCHESTRATOR_DEFAULT)
        model = self._optional_model(params)
        root = self._projects_root()
        requested_dir = params.get("directory")
        if requested_dir is None:
            requested_dir = params.get("folder")
        if requested_dir is None:
            requested_dir = params.get("existing_folder")
        if requested_dir is not None:
            if not isinstance(requested_dir, str) or not requested_dir.strip():
                raise RpcError("directory must be a folder path", EXIT_USAGE, "invalid_params")
            project_dir = self._resolve_project_path(root, requested_dir)
            if not project_dir.is_dir():
                raise RpcError(
                    f"folder does not exist: {project_dir}",
                    EXIT_USAGE,
                    "invalid_params",
                    {"projects_root": str(root)},
                )
            resolved = str(project_dir)
        else:
            if root.exists() and not root.is_dir():
                raise RpcError(f"projects root is not a folder: {root}", EXIT_USAGE, "invalid_params")
            try:
                root.mkdir(parents=True, exist_ok=True)
                project_dir = root / name
                project_dir.mkdir()
            except FileExistsError as exc:
                raise RpcError(
                    f"project directory already exists: {root / name}",
                    EXIT_ERROR,
                    "already_exists",
                ) from exc
            except OSError as exc:
                raise RpcError(f"could not create project directory: {exc}", EXIT_ERROR, "project_error") from exc
            resolved = os.path.realpath(str(project_dir))
        project = self.db.create_project(name, resolved, description, orchestrator, model, time.time())
        return self._project_view(project)

    async def rpc_project_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        root = self._projects_root()
        return {
            "projects": [self._project_view(project) for project in self.db.list_projects()],
            "documents_dir": str(self._documents_dir()),
            "projects_root": str(root),
            "folders": self._project_all_folders(root),
            "orchestrators": self._project_orchestrator_options(),
            "default_orchestrator": PROJECT_ORCHESTRATOR_DEFAULT,
        }

    async def rpc_project_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        name = self._require_string(params, "name", "project name").strip()
        project = self.db.get_project(name)
        if project is None:
            raise RpcError(f"project '{name}' not found", EXIT_NOT_FOUND, "not_found")
        return {"project": self._project_view(project)}

    async def rpc_project_update(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        name = self._require_string(params, "name", "project name").strip()
        project = self.db.get_project(name)
        if project is None:
            raise RpcError(f"project '{name}' not found", EXIT_NOT_FOUND, "not_found")
        fields: dict[str, Any] = {}
        if "description" in params:
            desc = params.get("description")
            if desc is not None and not isinstance(desc, str):
                raise RpcError("description must be text", EXIT_USAGE, "invalid_params")
            fields["description"] = (desc or "").strip()
        if "orchestrator" in params:
            raw_orch = params.get("orchestrator")
            if not (raw_orch is None or (isinstance(raw_orch, str) and not raw_orch.strip())):
                fields["orchestrator"] = self._normalize_orchestrator(params)
        if "model" in params:
            raw_model = params.get("model")
            if raw_model is None or (isinstance(raw_model, str) and not raw_model.strip()):
                fields["orchestrator_model"] = None
            elif not isinstance(raw_model, str):
                raise RpcError("--model must be a non-empty model name", EXIT_USAGE, "invalid_params")
            else:
                fields["orchestrator_model"] = raw_model.strip()
        if fields:
            fields["updated_at"] = time.time()
            self.db.update_project(name, **fields)
        return self._project_view(self.db.get_project(name) or project)

    async def rpc_project_remove(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        name = self._require_string(params, "name", "project name").strip()
        project = self.db.get_project(name)
        if project is None:
            raise RpcError(f"project '{name}' not found", EXIT_NOT_FOUND, "not_found")
        running = self.plan_tasks.get(name)
        if running is not None and not running.done():
            raise RpcError(
                f"project '{name}' has a plan in progress; wait for it to finish",
                EXIT_ERROR,
                "project_busy",
            )
        self._remove_plan_context_files(self._decode_project_plan(project.get("plan")))
        self.db.delete_project(name)
        return {"removed": name, "directory": project["directory"]}

    async def rpc_project_agent_add(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        agent_name = self._require_string(params, "name", "agent name").strip()
        if not INSTANCE_NAME_RE.match(agent_name):
            raise RpcError(
                "agent name must start with a letter or digit and contain only letters, digits, '.', '_' or '-' (max 64 chars)",
                EXIT_USAGE,
                "invalid_params",
            )
        agent_raw = params.get("agent")
        agent = "freehive"
        if agent_raw is not None:
            if not isinstance(agent_raw, str) or agent_raw.strip().lower() not in AGENT_IDS:
                raise RpcError(
                    "--agent must be one of: " + ", ".join(AGENT_IDS),
                    EXIT_USAGE,
                    "invalid_params",
                )
            agent = agent_raw.strip().lower()
        role_raw = params.get("role") or DEFAULT_ROLE
        if not isinstance(role_raw, str) or role_raw.strip().lower() not in SUBAGENT_ROLES:
            raise RpcError(
                f"Unknown subagent role '{role_raw}'.",
                EXIT_USAGE,
                "invalid_role",
                {"available": list(SUBAGENT_ROLES)},
            )
        role = role_raw.strip().lower()
        provider = self._optional_provider(params)
        model = self._optional_model(params)
        if agent == "freehive":
            if provider in NON_FREEHIVE_AGENTS:
                if model is not None and not agent_allows_model(provider):
                    raise RpcError(
                        f"--model is not used with the {provider} agent",
                        EXIT_USAGE,
                        "invalid_params",
                    )
            else:
                self._validate_provider_id(provider)
        else:
            if provider and provider != agent:
                raise RpcError(f"--provider is not used with --agent {agent}", EXIT_USAGE, "invalid_params")
            provider = agent
            if model is not None and not agent_allows_model(agent):
                raise RpcError(f"--model is not used with --agent {agent}", EXIT_USAGE, "invalid_params")
        if self.db.get_project_agent(project_name, agent_name) is not None:
            raise RpcError(
                f"agent '{agent_name}' already exists in project '{project_name}'",
                EXIT_ERROR,
                "already_exists",
            )
        row = self.db.add_project_agent(
            project_name, agent_name, agent, role, provider, model, time.time()
        )
        self.db.update_project(project_name, updated_at=time.time())
        return {
            "project": project_name,
            "agent": self._project_agent_view(row),
            "agents": [
                self._project_agent_view(item) for item in self.db.list_project_agents(project_name)
            ],
        }

    async def rpc_project_agent_remove(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        agent_name = self._require_string(params, "name", "agent name").strip()
        if self.db.get_project(project_name) is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        if not self.db.remove_project_agent(project_name, agent_name):
            raise RpcError(
                f"agent '{agent_name}' not found in project '{project_name}'",
                EXIT_NOT_FOUND,
                "not_found",
            )
        self.db.update_project(project_name, updated_at=time.time())
        return {
            "removed": agent_name,
            "agents": [
                self._project_agent_view(item) for item in self.db.list_project_agents(project_name)
            ],
        }

    async def rpc_project_plans(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        directory = project["directory"]
        if not os.path.isdir(directory):
            return {"project": project_name, "directory": directory, "plans": []}
        try:
            plan_items = plans.list_plans(directory)
        except ValueError as exc:
            raise RpcError(str(exc), EXIT_USAGE, "invalid_params") from exc
        return {"project": project_name, "directory": directory, "plans": plan_items}

    async def rpc_project_plan(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        goal_raw = params.get("goal") if params.get("goal") is not None else params.get("prompt")
        if goal_raw is not None and not isinstance(goal_raw, str):
            raise RpcError("project goal must be a string", EXIT_USAGE, "invalid_params")
        goal_text = goal_raw.strip() if isinstance(goal_raw, str) else ""
        plan_path_raw = params.get("plan_path") if params.get("plan_path") is not None else params.get("plan_file")
        if plan_path_raw is not None and not isinstance(plan_path_raw, str):
            raise RpcError("plan_path must be a string", EXIT_USAGE, "invalid_params")
        plan_path = plan_path_raw.strip() if isinstance(plan_path_raw, str) else ""
        if not goal_text and not plan_path:
            raise RpcError("project goal or plan_path is required", EXIT_USAGE, "invalid_params")
        running = self.plan_tasks.get(project_name)
        if running is not None and not running.done():
            raise RpcError(
                f"project '{project_name}' already has a plan in progress",
                EXIT_ERROR,
                "project_busy",
            )
        if not os.path.isdir(project["directory"]):
            raise RpcError(
                f"project directory does not exist: {project['directory']}",
                EXIT_USAGE,
                "invalid_params",
            )
        selected_plan: dict[str, Any] | None = None
        if plan_path:
            try:
                selected_plan = plans.read_plan(project["directory"], plan_path)
            except ValueError as exc:
                raise RpcError(str(exc), EXIT_USAGE, "invalid_params") from exc
        if selected_plan is not None:
            display_goal = goal_text or f"Execute plan file: {selected_plan['path']}"
            prompt_goal = (
                (goal_text + "\n\n") if goal_text else ""
            ) + (
                f"Execute the existing plan file {selected_plan['path']}.\n"
                "Convert it into one orchestrated run of focused subtasks, one or more per "
                "remaining plan step as needed. Cover every remaining unchecked plan step, "
                "keep the plan order with dependsOn where steps must run after others, and give each "
                "subtask a complete self-contained prompt and done criteria.\n\n"
                f"Plan content:\n{selected_plan['content'][:18000]}"
            )
        else:
            display_goal = goal_text
            prompt_goal = goal_text
        self._remove_plan_context_files(self._decode_project_plan(project.get("plan")))
        now = time.time()
        plan: dict[str, Any] = {
            "status": "planning",
            "request": display_goal,
            "goal": display_goal,
            "document": "",
            "revisions": 0,
            "requirements": [],
            "tests": [],
            "test_failures": 0,
            "test_restarts": 0,
            "verification": None,
            "updated_at": iso_time(now),
            "plan_path": selected_plan["path"] if selected_plan else None,
            "plan_file": (
                {
                    "path": selected_plan["path"],
                    "title": selected_plan["title"],
                    "steps": selected_plan["steps"],
                    "done": selected_plan["done"],
                }
                if selected_plan
                else None
            ),
            "summary": "",
            "tasks": [],
            "error": None,
            "hint": None,
            "max_parallel": None,
            "orchestrator": {
                "id": project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT,
                "provider": None,
                "model": None,
            },
            "started_at": iso_time(now),
            "finished_at": None,
            "elapsed_ms": None,
        }
        self.db.set_project_plan(project_name, plan, now)
        self._launch_plan_task(
            project_name,
            self._run_project_plan(project_name, display_goal, plan, prompt_goal=prompt_goal),
        )
        return {
            "project": self._project_view(self.db.get_project(project_name) or project),
            "started": True,
        }

    async def rpc_project_plan_update(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        running = self.plan_tasks.get(project_name)
        if running is not None and not running.done():
            raise RpcError(
                f"project '{project_name}' is still planning; wait for the plan document to finish",
                EXIT_ERROR,
                "project_busy",
            )
        plan = self._decode_project_plan(project.get("plan"))
        if plan is None:
            raise RpcError(f"project '{project_name}' has no plan to edit", EXIT_ERROR, "no_plan")
        status = str(plan.get("status") or "").strip().lower()
        if status not in ("awaiting_approval", "draft", "failed"):
            raise RpcError(
                f"plan cannot be edited in status '{status or 'unknown'}'",
                EXIT_ERROR,
                "invalid_task_state",
            )
        try:
            updated = plandoc.apply_plan_edits(plan, params)
        except ValueError as exc:
            raise RpcError(str(exc), EXIT_USAGE, "invalid_params") from exc
        now = time.time()
        updated["updated_at"] = iso_time(now)
        self.db.set_project_plan(project_name, updated, now)
        return {
            "saved": True,
            "project": self._project_view(self.db.get_project(project_name) or project),
        }

    async def rpc_project_plan_revise(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        running = self.plan_tasks.get(project_name)
        if running is not None and not running.done():
            raise RpcError(
                f"project '{project_name}' is still planning; wait for the plan document to finish",
                EXIT_ERROR,
                "project_busy",
            )
        plan = self._decode_project_plan(project.get("plan"))
        if plan is None:
            raise RpcError(f"project '{project_name}' has no plan to revise", EXIT_ERROR, "no_plan")
        status = str(plan.get("status") or "").strip().lower()
        if status not in ("awaiting_approval", "draft", "failed"):
            raise RpcError(
                f"plan cannot be revised in status '{status or 'unknown'}'",
                EXIT_ERROR,
                "invalid_task_state",
            )
        feedback_raw = (
            params.get("feedback")
            if params.get("feedback") is not None
            else (params.get("instructions") if params.get("instructions") is not None else params.get("message"))
        )
        feedback = feedback_raw.strip() if isinstance(feedback_raw, str) else ""
        if not feedback:
            raise RpcError(
                "feedback is required to revise the plan", EXIT_USAGE, "invalid_params"
            )
        now = time.time()
        plan["status"] = "planning"
        plan["error"] = None
        plan["hint"] = None
        plan["updated_at"] = iso_time(now)
        self.db.set_project_plan(project_name, plan, now)
        self.plan_states[project_name] = plan
        self._launch_plan_task(
            project_name,
            self._run_project_plan_revision(project_name, plan, feedback, now),
        )
        return {
            "revising": True,
            "started": True,
            "project": self._project_view(self.db.get_project(project_name) or project),
        }

    @staticmethod
    def _plan_shell_test_count(plan: dict[str, Any]) -> int:
        count = 0
        for spec in plan.get("tests") or []:
            if isinstance(spec, dict) and str(spec.get("type") or "").lower() == "command":
                count += 1
        for task in plan.get("tasks") or []:
            if not isinstance(task, dict):
                continue
            for spec in task.get("tests") or []:
                if isinstance(spec, dict) and str(spec.get("type") or "").lower() == "command":
                    count += 1
        return count

    async def rpc_project_plan_approve(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        running = self.plan_tasks.get(project_name)
        if running is not None and not running.done():
            raise RpcError(
                f"project '{project_name}' already has a plan in progress",
                EXIT_ERROR,
                "project_busy",
            )
        plan = self._decode_project_plan(project.get("plan"))
        if plan is None:
            raise RpcError(f"project '{project_name}' has no plan to approve", EXIT_ERROR, "no_plan")
        status = str(plan.get("status") or "").strip().lower()
        if status not in ("awaiting_approval", "draft", "failed"):
            raise RpcError(
                f"plan cannot be approved in status '{status or 'unknown'}'",
                EXIT_ERROR,
                "invalid_task_state",
            )
        try:
            approved = plandoc.validate_plan(plan)
        except ValueError as exc:
            raise RpcError(str(exc), EXIT_USAGE, "invalid_params") from exc
        shell_tests = self._plan_shell_test_count(approved)
        reviewed = params.get("reviewed_shell_tests") is True or params.get("confirm_shell_tests") is True
        if shell_tests and not reviewed:
            raise RpcError(
                "The plan has shell test commands. Review them and confirm (reviewed_shell_tests) before approving.",
                EXIT_USAGE,
                "shell_tests_not_reviewed",
                {"shell_tests": shell_tests},
            )
        now = time.time()
        approved["status"] = "running"
        approved["reviewed_shell_tests"] = bool(reviewed)
        approved["error"] = None
        approved["hint"] = None
        approved["started_at"] = iso_time(now)
        approved["finished_at"] = None
        approved["elapsed_ms"] = None
        approved["approved_at"] = iso_time(now)
        approved["updated_at"] = iso_time(now)
        approved["test_failures"] = 0
        approved["test_restarts"] = 0
        approved["verification"] = None
        approved.pop("_cancel_reason", None)
        approved_request = str(approved.get("request") or approved.get("goal") or "").strip()
        approved["request"] = approved_request
        approved["goal"] = approved_request
        self.db.set_project_plan(project_name, approved, now)
        self.plan_states[project_name] = approved
        self._launch_plan_task(
            project_name,
            self._resume_project_plan(project_name, approved, approved_request, now),
        )
        return {
            "approved": True,
            "project": self._project_view(self.db.get_project(project_name) or project),
        }

    def _launch_plan_task(self, project_name: str, coro: Any) -> asyncio.Task[None]:
        run_task = asyncio.create_task(coro)
        self.plan_tasks[project_name] = run_task

        def _done(done_task: asyncio.Task[None], key: str = project_name) -> None:
            if self.plan_tasks.get(key) is done_task:
                self.plan_tasks.pop(key, None)

        run_task.add_done_callback(_done)
        return run_task

    @staticmethod
    def _plan_dependent_ids(tasks: list[dict[str, Any]], seed_ids: set[str]) -> set[str]:
        by_id = {
            str(task.get("id")): task
            for task in tasks
            if isinstance(task, dict) and task.get("id") is not None
        }
        selected = {tid for tid in seed_ids if tid in by_id}
        changed = True
        while changed:
            changed = False
            for tid, task in by_id.items():
                if tid in selected:
                    continue
                if any(dep in selected for dep in task.get("depends_on") or []):
                    selected.add(tid)
                    changed = True
        return selected

    @staticmethod
    def _plan_dependency_ids(tasks: list[dict[str, Any]], seed_ids: set[str]) -> set[str]:
        """Return seed task ids plus every transitive task they depend on."""
        by_id = {
            str(task.get("id")): task
            for task in tasks
            if isinstance(task, dict) and task.get("id") is not None
        }
        selected = {tid for tid in seed_ids if tid in by_id}
        stack = list(selected)
        while stack:
            tid = stack.pop()
            task = by_id.get(tid) or {}
            for raw_dep in task.get("depends_on") or []:
                dep = str(raw_dep)
                if dep in by_id and dep not in selected:
                    selected.add(dep)
                    stack.append(dep)
        return selected

    @staticmethod
    def _reset_plan_task(
        task: dict[str, Any],
        *,
        complete: bool = False,
        fresh_counters: bool = False,
    ) -> None:
        task["attempt"] = int(task.get("attempt") or 0) + 1
        task["status"] = "pending"
        keys = [
            "agent",
            "agent_type",
            "worker",
            "provider",
            "model",
            "account",
            "answer",
            "error",
            "hint",
            "changed_files",
            "attempts",
            "elapsed_ms",
            "started_at",
            "finished_at",
            "retries",
            "fatal",
            "restarts",
        ]
        if complete:
            keys.extend(["restarted_dependencies", "phase"])
        for key in keys:
            task.pop(key, None)
        if complete:
            task.pop("continuation", None)
        if fresh_counters:
            for key in ("verification", "test_failures", "test_restarts"):
                task.pop(key, None)

    @staticmethod
    def _remove_plan_context_files(plan: dict[str, Any] | None) -> None:
        if not isinstance(plan, dict):
            return
        tasks = plan.get("tasks") if isinstance(plan.get("tasks"), list) else []
        try:
            root = states_dir().resolve()
        except OSError:
            return
        for task in tasks:
            if not isinstance(task, dict):
                continue
            continuation = task.get("continuation")
            if not isinstance(continuation, dict):
                continue
            raw_path = continuation.get("state_file")
            if not isinstance(raw_path, str) or not raw_path:
                continue
            path = Path(raw_path)
            try:
                if path.resolve().parent != root:
                    continue
            except OSError:
                continue
            with suppress(OSError):
                path.unlink()

    async def _apply_review_restarts(
        self,
        project_name: str,
        plan: dict[str, Any],
        restarts: Any,
        *,
        review_id: str | None = None,
    ) -> dict[str, Any]:
        tasks = plan.get("tasks") if isinstance(plan.get("tasks"), list) else []
        prepared = review_restart.prepare_review_restarts(
            tasks, restarts, max_restarts=self._review_max_restarts()
        )
        for rejected in prepared.get("rejected") or []:
            self.log.warning("Rejected restart directive: %s", rejected)
        if not prepared.get("accepted"):
            return {
                "restarted": [],
                "accepted": [],
                "feedback": {},
                "rejected": list(prepared.get("rejected") or []),
                "reopened": False,
                "review_id": review_id,
            }
        review_restart.apply_review_feedback(
            tasks,
            prepared["feedback"],
            source="reviewer",
            count_restart=True,
            max_restarts=self._review_max_restarts(),
        )
        old_status = str(plan.get("status") or "")
        now = time.time()
        by_id = {
            str(task.get("id")): task
            for task in tasks
            if isinstance(task, dict) and task.get("id") is not None
        }
        active = self.plan_active.get(project_name) or {}
        for tid in prepared["targets"]:
            target = by_id.get(tid)
            if target is None:
                continue
            self._remove_plan_context_files({"tasks": [target]})
            atask = active.get(tid)
            if atask is not None and not atask.done() and atask is not asyncio.current_task():
                atask.cancel()
            self._reset_plan_task(target, complete=True)
            target["restarted_by_review"] = True
            if review_id:
                target["restarted_by_review_id"] = review_id
            self._activity_update(
                project_name,
                f"task:{tid}",
                status="pending",
                phase="restarting",
                current_activity="Restarted by reviewer; waiting to run again.",
            )
            self._activity_event(
                project_name,
                f"task:{tid}",
                "review_restart",
                "Task restarted by reviewer" + (f" ({review_id})" if review_id else ""),
            )
        plan["status"] = "running"
        plan["error"] = None
        plan["hint"] = None
        if old_status in ("succeeded", "failed"):
            plan["finished_at"] = None
            plan["elapsed_ms"] = None
            plan["verification"] = None
        self.db.set_project_plan(project_name, plan, now)
        running = old_status == "running" and project_name in self.plan_active
        if running:
            wake = self.plan_wakeups.get(project_name)
            if wake is not None:
                wake.set()
            return {
                "restarted": prepared["targets"],
                "accepted": prepared["accepted"],
                "feedback": prepared["feedback"],
                "rejected": list(prepared.get("rejected") or []),
                "reopened": False,
                "review_id": review_id,
            }
        if old_status in ("running", "succeeded", "failed") and not running:
            project = self.db.get_project(project_name)
            if project:
                self.plan_states[project_name] = plan
                goal = str(plan.get("goal") or plan.get("request") or "")
                with suppress(Exception):
                    planned = self.plan_tasks.get(project_name)
                    if planned is not None and not planned.done():
                        planned.cancel()
                launched = self._launch_plan_task(
                    project_name,
                    self._resume_project_plan(project_name, plan, goal, now),
                )
                if asyncio.iscoroutine(launched):
                    await launched
                return {
                    "restarted": prepared["targets"],
                    "accepted": prepared["accepted"],
                    "feedback": prepared["feedback"],
                    "rejected": list(prepared.get("rejected") or []),
                    "reopened": True,
                    "review_id": review_id,
                }
        return {
            "restarted": prepared["targets"],
            "accepted": prepared["accepted"],
            "feedback": prepared["feedback"],
            "rejected": list(prepared.get("rejected") or []),
            "reopened": False,
            "review_id": review_id,
        }

    async def rpc_project_task_review(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        task_raw = params.get("task") if params.get("task") is not None else params.get("task_id")
        task_id = task_raw.strip() if isinstance(task_raw, str) and task_raw.strip() else None
        status_filter = params.get("status")
        if status_filter is not None and not isinstance(status_filter, str):
            raise RpcError("status must be text", EXIT_USAGE, "invalid_params")
        try:
            limit = max(1, min(200, int(params.get("limit") or 50)))
        except (TypeError, ValueError):
            limit = 50
        metrics = getattr(self, "metrics", None)
        if not params.get("run"):
            rows = []
            if metrics is not None:
                rows = metrics.list_reviews(
                    project=project_name,
                    task_id=task_id,
                    status=status_filter,
                    limit=limit,
                )
            return {"project": project_name, "reviews": rows}
        if not task_id:
            raise RpcError("task is required to run a review", EXIT_USAGE, "invalid_params")
        plan = self.plan_states.get(project_name)
        if plan is None:
            plan = self._decode_project_plan(project.get("plan"))
        if plan is None:
            raise RpcError(f"project '{project_name}' has no plan to review", EXIT_ERROR, "no_plan")
        tasks = plan.get("tasks") if isinstance(plan.get("tasks"), list) else []
        task = next(
            (item for item in tasks if isinstance(item, dict) and str(item.get("id")) == task_id),
            None,
        )
        if task is None:
            raise RpcError(
                f"task '{task_id}' not found in project '{project_name}'",
                EXIT_NOT_FOUND,
                "not_found",
            )
        if metrics is None:
            raise RpcError("metrics store is not available", EXIT_ERROR, "project_error")
        attempt_no = int(task.get("attempt") or 0)
        worker_provider = task.get("provider")
        worker_model = task.get("model")
        worker_account = task.get("account")
        worker_agent = task.get("agent") or task.get("worker") or task.get("agent_type")
        requested_provider = params.get("provider") or params.get("reviewer_provider")
        requested_model = params.get("model") or params.get("reviewer_model")
        requested_account = params.get("reviewer_account") or params.get("account")
        if requested_provider and requested_model:
            if not reviews.is_independent(
                worker_provider,
                worker_model,
                worker_account,
                requested_provider,
                requested_model,
                requested_account,
            ):
                raise RpcError(
                    "reviewer must use a different provider, model or account than the worker",
                    EXIT_USAGE,
                    "invalid_params",
                )
        review = metrics.create_review(
            project=project_name,
            task_id=task_id,
            task_attempt=attempt_no,
            worker_provider=worker_provider,
            worker_model=worker_model,
            worker_account=worker_account,
            worker_agent=worker_agent,
            reviewer_provider=params.get("provider") or params.get("reviewer_provider"),
            reviewer_model=params.get("model") or params.get("reviewer_model"),
        )
        review_id = str(review["id"])
        messages = reviews.build_review_messages(
            str(plan.get("request") or plan.get("goal") or ""),
            str(task.get("title") or task_id),
            str(task.get("prompt") or ""),
            str(task.get("answer") or ""),
            task.get("changed_files") or [],
            {
                "task_id": task_id,
                "attempt": attempt_no,
                "role": task.get("role"),
                "agent": task.get("agent"),
                "agent_type": task.get("agent_type"),
                "worker": task.get("worker"),
                "provider": worker_provider,
                "model": worker_model,
                "account": worker_account,
                "retries": task.get("retries"),
            },
            plan_requirements=plan.get("requirements"),
            plan_document=plan.get("document"),
            tasks=tasks,
        )
        delegate_params: dict[str, Any] = {
            "prompt": messages[1]["content"],
            "role": "reviewer",
            "system": reviews.REVIEW_SYSTEM_PROMPT,
            "timeout": float(params.get("timeout") or self.cfg.get("delegate_timeout") or 120.0),
        }
        if requested_provider:
            delegate_params["provider"] = requested_provider
        if requested_model:
            delegate_params["model"] = requested_model
        if not requested_provider:
            with suppress(Exception):
                reviewer_targets = await self._resolve_route("auto", requested_model, role="reviewer")
                picked = reviews.choose_reviewer_target(
                    reviewer_targets, worker_provider, worker_model, worker_account
                )
                if picked:
                    delegate_params["provider"] = picked.get("provider")
                    if picked.get("model"):
                        delegate_params["model"] = picked.get("model")
        reviewer_agent = "freehive"
        try:
            result = await self.rpc_delegate_run(
                delegate_params, conn, limit_concurrency=False
            )
            answer = str(result.get("answer") or "")
            parsed = reviews.parse_review_response(answer)
            restarts = parsed.pop("restarts", [])
            updated = metrics.finish_review(
                review_id,
                status="completed",
                correctness=parsed.get("correctness"),
                completeness=parsed.get("completeness"),
                instruction_following=parsed.get("instruction_following"),
                overall=parsed.get("overall"),
                verdict=parsed.get("verdict"),
                summary=parsed.get("summary"),
                issues=parsed.get("issues"),
                raw=parsed,
                reviewer_provider=result.get("provider"),
                reviewer_model=result.get("model"),
                reviewer_account=result.get("account"),
                reviewer_agent=reviewer_agent,
            )
            restart_result: dict[str, Any] = {
                "restarted": [],
                "accepted": [],
                "feedback": {},
                "rejected": [],
                "reopened": False,
                "review_id": review_id,
            }
            if restarts:
                restart_result = await self._apply_review_restarts(
                    project_name, plan, restarts, review_id=review_id
                )
            return {
                "project": project_name,
                "run": True,
                "review": updated,
                "reviews": [updated] if updated else [],
                "restarts": restart_result,
            }
        except Exception as exc:
            error_code = getattr(exc, "kind", None) or type(exc).__name__.lower()
            failed = metrics.finish_review(
                review_id,
                status="failed",
                error=str(error_code),
                reviewer_agent=reviewer_agent,
            )
            self.log.warning("task review failed for %s/%s: %s", project_name, task_id, exc)
            return {
                "project": project_name,
                "run": True,
                "review": failed,
                "reviews": [failed] if failed else [],
                "error": str(exc),
                "restarts": {
                    "restarted": [],
                    "accepted": [],
                    "feedback": {},
                    "rejected": [],
                    "reopened": False,
                    "review_id": review_id,
                },
            }

    async def rpc_project_task_restart(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        task_raw = params.get("task") if params.get("task") is not None else params.get("task_id")
        task_id: str | None = None
        if task_raw is not None:
            if not isinstance(task_raw, str) or not task_raw.strip():
                raise RpcError("task must be a task id", EXIT_USAGE, "invalid_params")
            task_id = task_raw.strip()
        restart_all = bool(params.get("all"))
        restart_failed = bool(params.get("failed"))
        include_raw = params.get("dependents")
        if include_raw is None:
            include_raw = params.get("include_dependents", True)
        if isinstance(include_raw, str):
            include_dependents = include_raw.strip().lower() not in ("0", "false", "no", "off")
        else:
            include_dependents = bool(include_raw)
        running = self.plan_tasks.get(project_name)
        is_running = running is not None and not running.done()
        plan = self.plan_states.get(project_name) if is_running else None
        if plan is None:
            plan = self._decode_project_plan(project.get("plan"))
        if plan is None:
            raise RpcError(f"project '{project_name}' has no plan to manage", EXIT_ERROR, "no_plan")
        tasks = plan.get("tasks") if isinstance(plan.get("tasks"), list) else []
        if not tasks:
            if is_running:
                raise RpcError(
                    "plan tasks are not ready yet; wait for the orchestrator to finish planning",
                    EXIT_ERROR,
                    "project_busy",
                )
            raise RpcError("plan has no delegated tasks to restart", EXIT_ERROR, "no_tasks")
        by_id = {
            str(task.get("id")): task
            for task in tasks
            if isinstance(task, dict) and task.get("id") is not None
        }
        if restart_all:
            seeds = set(by_id)
        elif restart_failed:
            seeds = {
                tid
                for tid, task in by_id.items()
                if task.get("status") in ("failed", "cancelled", "skipped")
            }
            if not seeds:
                raise RpcError(
                    "no failed, skipped, or cancelled tasks to restart",
                    EXIT_ERROR,
                    "no_failed_tasks",
                )
        elif task_id is not None:
            if task_id not in by_id:
                raise RpcError(
                    f"task '{task_id}' not found in project '{project_name}'",
                    EXIT_NOT_FOUND,
                    "not_found",
                )
            seeds = {task_id}
        else:
            raise RpcError(
                "task is required (or pass failed=true or all=true)",
                EXIT_USAGE,
                "invalid_params",
            )
        targets = (
            self._plan_dependent_ids(tasks, seeds)
            if include_dependents and not restart_all
            else set(seeds)
        )
        feedback_applied: list[str] = []
        if "feedback" in params and params["feedback"] is not None:
            raw_feedback = params["feedback"]
            if not isinstance(raw_feedback, str) or not raw_feedback.strip():
                raise RpcError("feedback must be non-empty text", EXIT_USAGE, "invalid_params")
            feedback_applied = [tid for tid in seeds if tid in by_id]
            review_restart.apply_review_feedback(
                tasks,
                {tid: [raw_feedback.strip()] for tid in feedback_applied},
                source="manual",
                count_restart=False,
            )
        for task in tasks:
            if isinstance(task, dict) and str(task.get("id")) in targets:
                self._reset_plan_task(task)
        now = time.time()
        if is_running:
            active = self.plan_active.get(project_name) or {}
            for tid in targets:
                atask = active.get(tid)
                if atask is not None and not atask.done():
                    atask.cancel()
            self.db.set_project_plan(project_name, plan, now)
            wake = self.plan_wakeups.get(project_name)
            if wake is not None:
                wake.set()
        else:
            plan["status"] = "running"
            plan["error"] = None
            plan["hint"] = None
            plan["started_at"] = iso_time(now)
            plan["finished_at"] = None
            plan["elapsed_ms"] = None
            plan.pop("_cancel_reason", None)
            self.db.set_project_plan(project_name, plan, now)
            goal = str(plan.get("goal") or "")
            self.plan_states[project_name] = plan
            self._launch_plan_task(
                project_name,
                self._resume_project_plan(project_name, plan, goal, now),
            )
        return {
            "project": self._project_view(self.db.get_project(project_name) or project),
            "restarted": [str(task.get("id")) for task in tasks if str(task.get("id")) in targets],
            "feedback_applied": feedback_applied,
        }

    async def rpc_project_task_cancel(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        task_id = self._require_string(params, "task", "task id").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        running = self.plan_tasks.get(project_name)
        is_running = running is not None and not running.done()
        plan = self.plan_states.get(project_name) if is_running else None
        if plan is None:
            plan = self._decode_project_plan(project.get("plan"))
        if plan is None:
            raise RpcError(f"project '{project_name}' has no plan to manage", EXIT_ERROR, "no_plan")
        tasks = plan.get("tasks") if isinstance(plan.get("tasks"), list) else []
        by_id = {
            str(task.get("id")): task
            for task in tasks
            if isinstance(task, dict) and task.get("id") is not None
        }
        task = by_id.get(task_id)
        if task is None:
            raise RpcError(
                f"task '{task_id}' not found in project '{project_name}'",
                EXIT_NOT_FOUND,
                "not_found",
            )
        status_value = task.get("status")
        if status_value not in ("pending", "running"):
            raise RpcError(
                f"task '{task_id}' is {status_value or 'unknown'} and cannot be cancelled",
                EXIT_ERROR,
                "invalid_task_state",
            )
        now = time.time()
        task["attempt"] = int(task.get("attempt") or 0) + 1
        task["status"] = "cancelled"
        task["error"] = "Cancelled by user."
        task.pop("hint", None)
        task["finished_at"] = iso_time(now)
        dependents = self._plan_dependent_ids(tasks, {task_id}) - {task_id}
        for dep_id in dependents:
            dep = by_id.get(dep_id)
            if dep is not None and dep.get("status") == "pending":
                dep["attempt"] = int(dep.get("attempt") or 0) + 1
                dep["status"] = "skipped"
                dep["error"] = "dependency cancelled: " + str(task.get("title") or task_id)
                dep["finished_at"] = iso_time(now)
        self.db.set_project_plan(project_name, plan, now)
        if is_running:
            atask = (self.plan_active.get(project_name) or {}).get(task_id)
            if atask is not None and not atask.done():
                atask.cancel()
            wake = self.plan_wakeups.get(project_name)
            if wake is not None:
                wake.set()
        return {
            "project": self._project_view(self.db.get_project(project_name) or project),
            "cancelled": task_id,
        }

    async def rpc_project_plan_cancel(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        running = self.plan_tasks.get(project_name)
        if running is None or running.done():
            raise RpcError(
                f"project '{project_name}' has no plan in progress",
                EXIT_ERROR,
                "project_not_busy",
            )
        live = self.plan_states.get(project_name)
        if live is not None:
            live["_cancel_reason"] = "Plan was cancelled by user."
        running.cancel()
        return {"project": project_name, "stopping": True}

    @staticmethod
    def _shell_argv() -> list[str]:
        candidates = ["/bin/bash", "/bin/sh"]
        env_shell = os.environ.get("SHELL")
        if env_shell and env_shell not in candidates:
            candidates.append(env_shell)
        for candidate in candidates:
            if not candidate:
                continue
            if os.path.isabs(candidate):
                if os.path.isfile(candidate) and os.access(candidate, os.X_OK):
                    return [candidate]
            else:
                found = shutil.which(candidate)
                if found:
                    return [found]
        return ["sh"]

    async def rpc_project_terminal(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        if not os.path.isdir(project["directory"]):
            raise RpcError(
                f"project directory does not exist: {project['directory']}",
                EXIT_USAGE,
                "invalid_params",
            )
        rows = self._tui_int(params, "rows", DEFAULT_ROWS, MIN_ROWS, MAX_ROWS)
        cols = self._tui_int(params, "cols", DEFAULT_COLS, MIN_COLS, MAX_COLS)
        try:
            session = self.tui.create(
                cwd=project["directory"],
                name=f"Terminal — {project_name}",
                rows=rows,
                cols=cols,
                argv=self._shell_argv(),
                origin="project",
                meta={"project": project_name},
            )
        except Exception as exc:
            raise RpcError(f"could not start project terminal: {exc}", EXIT_ERROR, "terminal_error") from exc
        return session.view(include_screen=True, include_chat=False)

    async def _call_project_orchestrator(
        self, project: dict[str, Any], system_prompt: str, prompt: str
    ) -> dict[str, Any]:
        orch = str(project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT).strip().lower()
        model = str(project.get("orchestrator_model") or "").strip() or None
        cwd = project["directory"]
        full_prompt = system_prompt + "\n\n" + prompt
        provider_timeout = max(1.0, float(self.cfg.get("provider_timeout") or 600.0))
        if orch == PROJECT_ORCHESTRATOR_DEFAULT:
            if self._provider_ready("freebuff"):
                orch = "freebuff"
            elif self.tui.available():
                orch = "freebuff-tui"
            else:
                orch = "freebuff"
        if orch in NON_FREEHIVE_AGENTS:
            if orch == "freebuff-tui":
                res = await self._tui_delegate(
                    full_prompt,
                    role_name="planner",
                    total_timeout=provider_timeout,
                    cwd=cwd,
                )
            else:
                res = await self._external_delegate(
                    orch,
                    full_prompt,
                    role_name="planner",
                    total_timeout=provider_timeout,
                    cwd=cwd,
                    model=model if agent_allows_model(orch) else None,
                )
            return {
                "provider": res.get("provider") or orch,
                "model": res.get("model") or orch,
                "answer": res.get("answer") or "",
            }
        provider_arg = "auto" if orch == "auto" else orch
        selected_model = model or self._strongest_model(provider_arg)
        try:
            targets = await self._resolve_route(provider_arg, selected_model, role="planner")
        except RpcError as exc:
            if orch == PROJECT_ORCHESTRATOR_DEFAULT:
                data = dict(exc.data) if isinstance(exc.data, dict) else {}
                data["hint"] = (
                    "Set a FreeBuff API key, install the Freebuff CLI (or set FH_FREEBUFF_BIN), "
                    "or choose another orchestrator for this project."
                )
                raise RpcError(exc.message, exc.exit_code, exc.kind, data) from exc
            raise
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ]
        call_timeout = provider_timeout
        transient = {"network", "timeout", "server", "rate_limit"}
        last_error: ModelCallError | None = None
        for target in targets:
            for attempt in range(2):
                try:
                    result = await asyncio.to_thread(
                        chat_completion, target, messages, call_timeout
                    )
                except ModelCallError as exc:
                    rate_limit = getattr(exc, "rate_limit", None)
                    if rate_limit:
                        self._record_provider_limits(
                            target["provider"],
                            target["model"],
                            rate_limit,
                            status=exc.status,
                            source="project",
                            account=target.get("account"),
                        )
                    self._record_provider_failure(
                        target["provider"],
                        kind=exc.kind,
                        message=exc.message,
                        model=target["model"],
                        retry_after=exc.retry_after,
                        account=target.get("account"),
                    )
                    last_error = exc
                    if exc.kind in transient and attempt == 0:
                        await asyncio.sleep(random.uniform(0.05, 0.25))
                        continue
                    break
                self._record_provider_success(
                    target["provider"], target["model"], account=target.get("account")
                )
                self._record_provider_limits(
                    target["provider"],
                    target["model"],
                    result.get("rate_limit"),
                    status=200,
                    source="project",
                    account=target.get("account"),
                )
                out: dict[str, Any] = {
                    "provider": target["provider"],
                    "model": target["model"],
                    "answer": result.get("content") or "",
                }
                if target.get("account"):
                    out["account"] = target["account"]
                return out
        if last_error is None:
            raise RpcError("No provider target could answer.", EXIT_RUN_FAILED, "no_provider")
        raise self._provider_rpc_error(last_error) from last_error

    @staticmethod
    def _pick_project_worker(workers: list[dict[str, Any]], role: str, index: int) -> dict[str, Any]:
        if not workers:
            return {
                "name": None,
                "agent": "freehive",
                "provider": "auto",
                "model": None,
                "role": role if role in SUBAGENT_ROLES else DEFAULT_ROLE,
            }
        matching = [w for w in workers if (w.get("role") or DEFAULT_ROLE) == role]
        pool = matching or workers
        return pool[index % len(pool)]

    @staticmethod
    def _project_worker_route(worker: dict[str, Any]) -> tuple[str, str, str]:
        """Return (kind, agent_type, provider_key) for a project task attempt."""
        agent = str(worker.get("agent") or "freehive").strip().lower() or "freehive"
        provider = str(worker.get("provider") or "auto").strip().lower() or "auto"
        if agent == "freehive" and provider not in NON_FREEHIVE_AGENTS:
            return "adapter", agent, provider
        if agent == "freehive":
            return "external", agent, provider
        return "external", agent, agent

    def _project_task_provider_candidates(
        self,
        project: dict[str, Any],
        worker: dict[str, Any],
        role: str,
    ) -> list[dict[str, Any]]:
        """Build ordered workers for distinct providers, starting with the selected one."""
        base = dict(worker)
        candidates: list[dict[str, Any]] = []
        seen: set[str] = set()

        def add(item: dict[str, Any]) -> None:
            _kind, _agent_type, provider_key = self._project_worker_route(item)
            if provider_key in seen:
                return
            seen.add(provider_key)
            candidates.append(item)

        kind, _agent_type, base_provider = self._project_worker_route(base)
        auto_worker = kind == "adapter" and base_provider == "auto"
        orchestrator = str(project.get("orchestrator") or "").strip().lower()
        orchestrator_provider = (
            orchestrator if self.registry.get(orchestrator) is not None else None
        )
        ready = [pid for pid in self.registry.ordered_ids() if self._provider_ready(pid)]
        ready.sort(
            key=lambda pid: (
                0
                if auto_worker
                else (1 if pid == orchestrator_provider else 0),
                0
                if role and role in ((self.registry.get(pid) or {}).get("roles") or [])
                else 1,
            )
        )
        if not auto_worker:
            add(base)
        requested_model = str(base.get("model") or "").strip() if auto_worker else ""
        for pid in ready:
            model: str | None = None
            if requested_model:
                info = self.registry.get(pid) or {}
                resolved_model = (info.get("aliases") or {}).get(
                    requested_model, requested_model
                )
                known = list(info.get("models") or [])
                if resolved_model not in known and not info.get("dynamic_models"):
                    continue
                model = resolved_model
            add(
                {
                    "name": base.get("name"),
                    "role": base.get("role") or role,
                    "agent": "freehive",
                    "provider": pid,
                    "model": model,
                }
            )
        if kind == "external":
            for aid in AGENT_IDS:
                if aid == "freehive" or not agent_available(aid):
                    continue
                add(
                    {
                        "name": base.get("name"),
                        "role": base.get("role") or role,
                        "agent": aid,
                        "provider": aid,
                        "model": None,
                    }
                )
        if not candidates:
            add(base)
        return candidates

    @staticmethod
    def _next_project_agent_name(base: str, taken: set[str]) -> str:
        name = base
        suffix = 2
        while name in taken:
            name = f"{base}-{suffix}"
            suffix += 1
        return name

    def _ensure_project_agents_for_tasks(
        self,
        project_name: str,
        tasks: list[dict[str, Any]],
        workers: list[dict[str, Any]],
    ) -> list[dict[str, Any]]:
        covered = {
            str(w.get("role") or DEFAULT_ROLE).strip().lower() for w in workers
        }
        taken = {str(w.get("name") or "") for w in workers}
        added = False
        now = time.time()
        for task in tasks:
            role = str(task.get("role") or DEFAULT_ROLE).strip().lower()
            if role not in SUBAGENT_ROLES:
                role = DEFAULT_ROLE
            if role in covered:
                continue
            name = self._next_project_agent_name(role, taken)
            self.db.add_project_agent(
                project_name, name, "freehive", role, None, None, now
            )
            taken.add(name)
            covered.add(role)
            added = True
        if added:
            self.db.update_project(project_name, updated_at=now)
            return self.db.list_project_agents(project_name)
        return workers

    async def _freehive_project_task(
        self,
        project: dict[str, Any],
        worker: dict[str, Any],
        task: dict[str, Any],
        role: str,
        on_target: Any = None,
        *,
        prompt: str | None = None,
        context_path: Path | None = None,
    ) -> dict[str, Any]:
        """Run one project task with the FreeHive coding adapter in the project folder.

        Project tasks need workspace tools (read_file, write_file, ...) to change files,
        so they use the Node adapter instead of the text-only delegate call. Shell and
        outside-workspace requests are denied because background project tasks have no
        interactive approval prompt; file edits inside the workspace need no approval.
        """
        started = time.time()
        task_prompt = prompt if prompt is not None else str(task.get("prompt") or "")
        state_path = str(context_path) if context_path is not None else ""
        provider_arg = str(worker.get("provider") or "auto").strip().lower() or "auto"
        model_arg = worker.get("model")
        targets = await self._resolve_route(provider_arg, model_arg, role=role)
        primary = targets[0]
        all_targets: list[dict[str, Any]] = []
        try:
            all_targets = await self._resolve_route("auto", None)
        except RpcError:
            all_targets = []
        subagent_targets: list[dict[str, Any]] = []
        seen: set[tuple[str, str, str]] = set()
        for target in all_targets + targets:
            key = (
                target["provider"],
                target["model"],
                str(target.get("account_id") or target.get("account") or ""),
            )
            if key in seen:
                continue
            seen.add(key)
            subagent_targets.append(target)
            if len(subagent_targets) >= 12:
                break
        roles = {
            name: {"description": info["description"], "prompt": info["prompt"]}
            for name, info in SUBAGENT_ROLES.items()
        }
        redact_keys = dedupe(
            [str(t["api_key"]) for t in subagent_targets + targets if t.get("api_key")]
        )
        system_note = (
            PROJECT_TASK_SYSTEM_NOTE
            + f"\nProject: {project['name']}\nWorkspace directory: {project['directory']}"
            + "\nBackground project task: edit files inside the workspace directly with write_file. "
            "Shell commands and file access outside the workspace need approval and pause the task "
            "until approved or denied."
        )
        timeout: float | None = (
            None if provider_arg == "freebuff" else float(self.cfg["delegate_timeout"])
        )
        tag = f"project-{project['name']}-{task.get('id') or 'task'}-{int(started * 1000)}"
        bridge = NodeBridge(
            run_id=tag,
            session_id=tag,
            workspace=project["directory"],
            prompt=task_prompt,
            provider=primary["provider"],
            model=primary["model"],
            state_in=state_path,
            state_out=state_path,
            save_on_failure=context_path is not None,
            targets=targets,
            fallback=len(targets) > 1,
            subagent_targets=subagent_targets,
            roles=roles,
            log=self.log,
            redact_keys=redact_keys,
            extra_system=system_note,
        )
        event_files: list[str] = []
        progress_lines: list[str] = []
        pending_approvals: set[str] = set()
        usage: dict[str, Any] | None = None
        attempts: list[dict[str, Any]] = []
        last_error: str | None = None
        reported: tuple[Any, Any, Any] | None = None
        act_project = str(project.get("name") or "")
        act_tid = str(task.get("id") or "")
        act_key = f"task:{act_tid}" if act_tid else ""

        def failure_context() -> dict[str, Any]:
            return {
                "progress": join_progress(progress_lines),
                "changed_files": dedupe(event_files),
            }

        def report_target(data: dict[str, Any]) -> None:
            nonlocal reported
            if on_target is None:
                return
            key = (data.get("provider"), data.get("model"), data.get("account"))
            if key == reported:
                return
            reported = key
            on_target(data)

        report_target(
            {
                "provider": primary["provider"],
                "model": primary["model"],
                "account": primary.get("account"),
            }
        )
        if act_project and act_key:
            self._activity_update(
                act_project,
                act_key,
                input_text=task_prompt,
                provider=primary["provider"],
                model=primary["model"],
                account=str(primary.get("account") or ""),
                phase="working",
            )

        async def consume() -> dict[str, Any] | None:
            nonlocal usage, last_error
            result: dict[str, Any] | None = None
            async for msg in bridge.messages():
                mtype = msg.get("type")
                if mtype == "event":
                    ev = msg.get("event")
                    if not isinstance(ev, dict):
                        continue
                    if redact_keys:
                        ev = self._redact_event(ev, redact_keys)
                    etype = str(ev.get("type") or "event")
                    data = ev.get("data") if isinstance(ev.get("data"), dict) else ev
                    if etype == "tool_call":
                        changed_now = extract_changed_files(etype, ev)
                        for path in changed_now:
                            if path not in event_files:
                                event_files.append(path)
                        tool_name = str(ev.get("toolName") or "tool")
                        tool_input = ev.get("input")
                        if isinstance(tool_input, str):
                            input_text = tool_input
                        elif tool_input is None:
                            input_text = ""
                        else:
                            try:
                                input_text = json.dumps(tool_input, ensure_ascii=False)
                            except Exception:
                                input_text = str(tool_input)
                        progress_lines.append(
                            f"tool_call: {tool_name}({preview(input_text, 240)})"
                        )
                        if act_project and act_key:
                            self._activity_event(
                                act_project,
                                act_key,
                                "tool_call",
                                f"tool_call: {tool_name}({preview(input_text, 240)})",
                                name=tool_name,
                                input=preview(input_text, 1200),
                                files=changed_now,
                            )
                    elif etype == "text":
                        text = ev.get("text")
                        if isinstance(text, str) and text.strip():
                            progress_lines.append("agent: " + preview(text.strip(), 600))
                            if act_project and act_key:
                                self._activity_event(
                                    act_project,
                                    act_key,
                                    "text",
                                    "agent: " + preview(text.strip(), 600),
                                    output=text.strip()[:4000],
                                )
                    elif etype == "error":
                        message = ev.get("message")
                        if isinstance(message, str) and message.strip():
                            progress_lines.append("error: " + preview(message.strip(), 400))
                            if act_project and act_key:
                                self._activity_update(
                                    act_project, act_key, error=message.strip()[:1200]
                                )
                                self._activity_event(
                                    act_project,
                                    act_key,
                                    "error",
                                    "error: " + preview(message.strip(), 400),
                                )
                    elif etype == "model_call":
                        if ev.get("scope") in (None, "main"):
                            report_target(
                                {
                                    "provider": data.get("provider"),
                                    "model": data.get("model"),
                                    "account": data.get("account"),
                                }
                            )
                        if isinstance(data.get("usage"), dict) and data.get("usage"):
                            usage = data.get("usage")
                        if act_project and act_key:
                            act_now = self._activity_store(act_project).get(act_key) or {}
                            self._activity_update(
                                act_project,
                                act_key,
                                provider=str(data.get("provider") or primary["provider"]),
                                model=str(data.get("model") or primary["model"]),
                                account=str(data.get("account") or primary.get("account") or ""),
                                usage=usage,
                                model_calls=int(act_now.get("model_calls") or 0) + 1,
                                phase="working",
                            )
                            elapsed_label = (
                                f" {data.get('elapsed_ms')}ms"
                                if data.get("elapsed_ms") is not None
                                else ""
                            )
                            self._activity_event(
                                act_project,
                                act_key,
                                "model_call",
                                f"model_call {data.get('provider') or primary['provider']}/"
                                f"{data.get('model') or primary['model']}{elapsed_label}",
                            )
                        status_raw = data.get("status")
                        self._record_provider_limits(
                            str(data.get("provider") or "") or None,
                            str(data.get("model") or "") or None,
                            data.get("rate_limit"),
                            status=status_raw
                            if isinstance(status_raw, int) and not isinstance(status_raw, bool)
                            else None,
                            source="project",
                            account=str(data.get("account") or "") or None,
                        )
                        if data.get("ok") is True:
                            self._record_provider_success(
                                str(data.get("provider") or "") or None,
                                str(data.get("model") or "") or None,
                                account=str(data.get("account") or "") or None,
                            )
                    elif etype == "provider_error":
                        last_error = str(data.get("error") or last_error or "")
                        self._record_provider_failure(
                            str(data.get("provider") or "") or None,
                            kind=str(data.get("error_type") or "provider_error"),
                            message=str(data.get("error") or ""),
                            model=data.get("model"),
                            retry_after=data.get("retry_after")
                            if isinstance(data.get("retry_after"), (int, float))
                            else None,
                            account=str(data.get("account") or "") or None,
                        )
                        attempts.append(
                            {
                                "provider": data.get("provider"),
                                "model": data.get("model"),
                                "status": "failed",
                                "error_type": data.get("error_type") or "provider_error",
                                "error": data.get("error"),
                                "elapsed_ms": ev.get("elapsed_ms"),
                            }
                        )
                        if act_project and act_key:
                            self._activity_update(
                                act_project,
                                act_key,
                                error=str(data.get("error") or last_error or "")[:1200],
                                attempts=list(attempts),
                            )
                            self._activity_event(
                                act_project,
                                act_key,
                                "provider_error",
                                f"provider_error: {data.get('error') or ''}",
                            )
                elif mtype == "approval_request":
                    req_id = str(msg.get("id") or new_id("req"))
                    kind = str(msg.get("kind") or "permission")
                    summary = str(msg.get("summary") or "Approval required")
                    detail = msg.get("detail")
                    now = time.time()
                    expires_at = now + float(self.cfg["approval_timeout"])
                    self.db.create_approval(
                        req_id, "", "", kind, summary, detail, now, expires_at
                    )
                    if self.cfg.get("always_approve") and kind != "shell":
                        self.db.update_approval(req_id, "approved", now)
                        bridge.send(
                            {
                                "type": "approval_response",
                                "id": req_id,
                                "approved": True,
                            }
                        )
                        continue
                    pending_approvals.add(req_id)
                    if act_project and act_key:
                        self._activity_update(act_project, act_key, phase="waiting_approval")
                        self._activity_event(
                            act_project,
                            act_key,
                            "approval_request",
                            f"Waiting for approval: {summary} ({kind})",
                        )
                    future: asyncio.Future[bool] = asyncio.get_running_loop().create_future()
                    self.project_approvals[req_id] = future
                    self._add_notification(
                        "approval_request",
                        "Approval needed",
                        f"{project['name']} · {summary} ({kind}) · task {task.get('id') or 'task'}",
                        level="warning",
                        route="approvals",
                        ref=req_id,
                        ts=now,
                    )
                    await self._notify_state()
                    try:
                        remaining = max(0.05, expires_at - time.time())
                        approved = bool(await asyncio.wait_for(future, timeout=remaining))
                    except (asyncio.TimeoutError, TimeoutError):
                        self.project_approvals.pop(req_id, None)
                        expired_at = time.time()
                        self.db.update_approval(req_id, "denied", expired_at)
                        self._add_notification(
                            "approval_expired",
                            "Approval expired",
                            f"{kind}: {summary} expired and was denied.",
                            level="warning",
                            route="approvals",
                            ref=req_id,
                            ts=expired_at,
                        )
                        approved = False
                    pending_approvals.discard(req_id)
                    if act_project and act_key:
                        self._activity_update(act_project, act_key, phase="working")
                        self._activity_event(
                            act_project,
                            act_key,
                            "approval_resolved",
                            f"Approval {'approved' if approved else 'denied'}: {summary}",
                        )
                    bridge.send(
                        {
                            "type": "approval_response",
                            "id": req_id,
                            "approved": approved,
                        }
                    )
                    await self._notify_state()
                elif mtype == "result":
                    result = msg
                    if act_project and act_key:
                        self._activity_event(
                            act_project,
                            act_key,
                            "worker_result",
                            f"Worker finished with status {msg.get('status') or 'unknown'}.",
                            output=str(msg.get("answer") or "") or None,
                        )
                    break
            if result is None:
                message = "FreeHive worker ended without a result"
                tail = bridge.stderr_tail()
                if tail:
                    message += f": {tail.splitlines()[-1][:300]}"
                raise RpcError(
                    message,
                    EXIT_RUN_FAILED,
                    "project_task_failed",
                    {"attempts": attempts, "context": failure_context()},
                )
            return result

        consumer: asyncio.Task[dict[str, Any] | None] | None = None
        try:
            try:
                await bridge.start()
            except Exception as exc:
                raise RpcError(
                    str(exc),
                    EXIT_ERROR,
                    "project_task_failed",
                    {"context": failure_context()},
                ) from exc
            consumer = asyncio.create_task(consume())
            done, _ = await asyncio.wait({consumer}, timeout=timeout)
            if not done:
                message = (
                    f"Delegation timed out after {timeout:g}s."
                    if timeout is not None
                    else "Delegation timed out."
                )
                raise RpcError(
                    message,
                    EXIT_TIMEOUT,
                    "timeout",
                    {
                        "role": role,
                        "attempts": attempts,
                        "timed_out": True,
                        "context": failure_context(),
                    },
                )
            result = await consumer
        finally:
            if consumer is not None and not consumer.done():
                consumer.cancel()
                with suppress(BaseException):
                    await consumer
            with suppress(Exception):
                await bridge.force_close(grace=0.2)
            for req_id in list(pending_approvals):
                future = self.project_approvals.pop(req_id, None)
                if future is not None and not future.done():
                    future.cancel()
                appr = self.db.get_approval(req_id)
                if appr is not None and appr.get("status") == "pending":
                    self.db.update_approval(req_id, "denied", time.time())
            pending_approvals.clear()

        status = str(result.get("status") or "failed")
        if status != "succeeded":
            error = str(result.get("error") or last_error or f"FreeHive worker {status}.")
            raise RpcError(
                error,
                EXIT_RUN_FAILED,
                "delegate_failed",
                {
                    "role": role,
                    "attempts": attempts,
                    "timed_out": status == "timeout",
                    "context": failure_context(),
                },
            )
        answer = str(result.get("answer") or "")
        provider_used = str(result.get("provider") or primary["provider"])
        model_used = str(result.get("model") or primary["model"])
        account_used = result.get("account") or primary.get("account")
        report_target(
            {"provider": provider_used, "model": model_used, "account": account_used}
        )
        raw_changed = result.get("changed_files")
        if isinstance(raw_changed, list):
            changed = [str(item) for item in raw_changed if isinstance(item, str) and item]
        else:
            changed = list(event_files)
        out: dict[str, Any] = {
            "status": SUCCEEDED,
            "role": role,
            "provider": provider_used,
            "model": model_used,
            "answer": answer,
            "usage": usage,
            "attempts": attempts,
            "elapsed_ms": int(max(0.0, time.time() - started) * 1000),
            "changed_files": dedupe(changed),
        }
        if account_used:
            out["account"] = account_used
        return out

    async def _delegate_project_task(
        self,
        project: dict[str, Any],
        worker: dict[str, Any],
        task: dict[str, Any],
        on_target: Any = None,
        *,
        prompt: str | None = None,
        context_path: Path | None = None,
    ) -> dict[str, Any]:
        role = task.get("role") if task.get("role") in SUBAGENT_ROLES else None
        if not role:
            role = worker.get("role") if worker.get("role") in SUBAGENT_ROLES else DEFAULT_ROLE
        agent = str(worker.get("agent") or "freehive").strip().lower()
        provider_hint = str(worker.get("provider") or "auto").strip().lower()
        task_prompt = prompt if prompt is not None else str(task.get("prompt") or "")
        if agent == "freehive" and provider_hint not in NON_FREEHIVE_AGENTS:
            return await self._freehive_project_task(
                project,
                worker,
                task,
                role,
                on_target=on_target,
                prompt=task_prompt,
                context_path=context_path,
            )
        system_note = (
            PROJECT_TASK_SYSTEM_NOTE
            + f"\nProject: {project['name']}\nWorkspace directory: {project['directory']}"
        )
        effective_agent = provider_hint if provider_hint in NON_FREEHIVE_AGENTS else agent
        freebuff_worker = effective_agent == "freebuff-tui" or (
            agent == "freebuff-tui"
        ) or (agent == "freehive" and provider_hint in ("freebuff", "freebuff-tui"))
        params: dict[str, Any] = {
            "prompt": task_prompt,
            "role": role,
            "system": system_note,
            "cwd": project["directory"],
            "timeout": (
                None if freebuff_worker else float(self.cfg["delegate_timeout"])
            ),
        }
        if agent == "freehive":
            params["provider"] = worker.get("provider") or "auto"
            if agent_allows_model(effective_agent) and worker.get("model"):
                params["model"] = worker["model"]
        else:
            params["agent"] = agent
            if agent_allows_model(agent) and worker.get("model"):
                params["model"] = worker["model"]
        return await self.rpc_delegate_run(
            params, None, limit_concurrency=False, on_target=on_target  # type: ignore[arg-type]
        )

    def _fail_project_plan(
        self,
        project_name: str,
        plan: dict[str, Any],
        error: str,
        *,
        hint: str | None = None,
        started: float,
        fatal: bool = False,
    ) -> None:
        plan.pop("_cancel_reason", None)
        plan["status"] = "failed"
        plan["error"] = error
        plan["hint"] = hint
        plan["finished_at"] = iso_time(time.time())
        plan["elapsed_ms"] = int(max(0.0, time.time() - started) * 1000)
        orch_activity = (getattr(self, "agent_activity", None) or {}).get(project_name, {}).get("orchestrator")
        if orch_activity and orch_activity.get("status") == "running":
            self._activity_update(
                project_name,
                "orchestrator",
                status="failed",
                phase="failed",
                error=error,
                hint=hint or "",
                current_activity="Orchestrator failed: " + error,
                finished_at=iso_time(time.time()),
            )
            self._activity_event(
                project_name,
                "orchestrator",
                "error",
                "Orchestrator failed: " + error,
            )
        with suppress(Exception):
            self.db.set_project_plan(project_name, plan, time.time())
        if fatal:
            kind = "project_fatal_error"
            title = f"Fatal project error: {project_name}"
        else:
            kind = "project_plan_failed"
            title = f"Project plan failed: {project_name}"
        self._add_notification(
            kind,
            title,
            error + (f" {hint}" if hint else ""),
            level="error",
            route=f"projects/{project_name}",
            ref=project_name,
        )

    async def _run_project_plan(
        self,
        project_name: str,
        goal: str,
        plan: dict[str, Any],
        *,
        prompt_goal: str | None = None,
    ) -> None:
        started = time.time()
        self.plan_states[project_name] = plan
        try:
            project = self.db.get_project(project_name)
            if project is None:
                return
            workers = self.db.list_project_agents(project_name)
            worker_text = ", ".join(
                f"{w['name']} ({w.get('agent') or 'freehive'}, {w.get('role') or DEFAULT_ROLE})"
                for w in workers
            )
            min_agents, max_agents = self._swarm_range()
            prompt_lines = [
                f"Project: {project_name}",
                f"Workspace directory: {project['directory']}",
            ]
            if project.get("description"):
                prompt_lines.append(f"Project description: {project['description']}")
            prompt_lines.append(
                f"Swarm target: aim for between {min_agents} and {max_agents} worker agents "
                "running in parallel. Worker agents are free, so split the work into many "
                "independent tasks when the goal allows it."
            )
            prompt_lines.append(
                f"Goal and instructions:\n{prompt_goal if prompt_goal is not None else goal}"
            )
            if worker_text:
                prompt_lines.append(f"Available worker agents:\n{worker_text}")
            else:
                prompt_lines.append(
                    "Worker agents: none yet; FreeHive adds one automatically for each task role as needed."
                )
            prompt = "\n\n".join(prompt_lines)
            now_orch = time.time()
            self._activity_update(
                project_name,
                "orchestrator",
                kind="orchestrator",
                title="Orchestrator",
                status="running",
                phase="planning",
                agent="orchestrator",
                agent_type=str(project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT),
                worker="orchestrator",
                role="orchestrator",
                provider=str(project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT),
                model=str(project.get("orchestrator_model") or ""),
                attempt=0,
                input_text=prompt,
                output_parts=[],
                output_text="",
                answer="",
                current_activity="Orchestrator is thinking…",
                tool_calls=[],
                changed_files=[],
                error="",
                hint="",
                verification=None,
                started_at=iso_time(now_orch),
                finished_at=None,
                model_calls=0,
            )
            self._activity_event(
                project_name,
                "orchestrator",
                "started",
                "Orchestrator is writing the plan document and task list…",
            )
            orch_result = await self._call_project_orchestrator(
                project, project_plan_system_prompt(min_agents, max_agents), prompt
            )
            orch_info = dict(plan.get("orchestrator") or {})
            orch_info.update(
                {
                    "provider": orch_result.get("provider"),
                    "model": orch_result.get("model"),
                }
            )
            if orch_result.get("account"):
                orch_info["account"] = orch_result.get("account")
            plan["orchestrator"] = orch_info
            raw_answer = str(orch_result.get("answer") or "")
            request_text = str(plan.get("request") or goal or "").strip()
            summary, requirements, tests, tasks = self._extract_project_plan_full(
                raw_answer, request=request_text
            )
            payload = self._project_plan_payload(raw_answer) or {"summary": summary}
            document = plandoc.extract_document(
                payload,
                request=request_text,
                summary=summary,
                requirements=requirements,
                tests=tests,
                tasks=tasks,
            )
            if orchestrate.has_cycle(tasks):
                raise RpcError("plan tasks have a dependency cycle", EXIT_ERROR, "invalid_plan")
            plan["summary"] = summary
            plan["document"] = document
            plan["requirements"] = requirements
            plan["tests"] = tests
            plan["tasks"] = tasks
            plan["max_parallel"] = None
            plan["request"] = request_text
            plan["goal"] = request_text
            plan["test_failures"] = 0
            plan["test_restarts"] = 0
            plan["verification"] = None
            plan["status"] = "awaiting_approval"
            plan["error"] = None
            plan["hint"] = None
            plan["finished_at"] = None
            plan["elapsed_ms"] = None
            plan["updated_at"] = iso_time(time.time())
            plan.pop("_cancel_reason", None)
            self.db.set_project_plan(project_name, plan, time.time())
            self._ensure_project_agents_for_tasks(project_name, tasks, workers)
            self.db.set_project_plan(project_name, plan, time.time())
            is_revision = int(plan.get("revisions") or 0) > 0
            orch_provider = str(
                orch_info.get("provider") or project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT
            )
            orch_model = str(orch_info.get("model") or "")
            self._activity_update(
                project_name,
                "orchestrator",
                status="awaiting_approval",
                phase="done",
                agent_type=str(project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT),
                provider=orch_provider,
                model=orch_model,
                output_text=raw_answer,
                answer=summary,
                current_activity="Plan ready; waiting for approval.",
                finished_at=iso_time(time.time()),
                error="",
            )
            self._activity_event(
                project_name,
                "orchestrator",
                "done",
                ("Plan revision" if is_revision else "Plan")
                + f" ready: {len(tasks)} task(s) waiting for approval.",
                output=raw_answer,
            )
        except asyncio.CancelledError:
            reason = str(plan.get("_cancel_reason") or "Plan was interrupted.")
            self._fail_project_plan(project_name, plan, reason, started=started)
            raise
        except RpcError as exc:
            hint = exc.data.get("hint") if isinstance(exc.data, dict) else None
            self._fail_project_plan(
                project_name,
                plan,
                exc.message,
                hint=hint,
                started=started,
                fatal=exc.kind == "fatal_project_error",
            )
        except Exception as exc:  # defensive
            self._fail_project_plan(project_name, plan, f"Plan failed: {exc}", started=started)
        finally:
            if self.plan_states.get(project_name) is plan:
                self.plan_states.pop(project_name, None)

    async def _run_project_plan_revision(
        self,
        project_name: str,
        plan: dict[str, Any],
        feedback: str,
        started: float,
    ) -> None:
        self.plan_states[project_name] = plan
        try:
            project = self.db.get_project(project_name)
            if project is None:
                return
            workers = self.db.list_project_agents(project_name)
            min_agents, max_agents = self._swarm_range()
            request_text = str(plan.get("request") or plan.get("goal") or "").strip()
            current_tasks: list[dict[str, Any]] = []
            for task in plan.get("tasks") or []:
                if not isinstance(task, dict):
                    continue
                current_tasks.append(
                    {
                        "id": task.get("id"),
                        "title": task.get("title"),
                        "prompt": task.get("prompt"),
                        "role": task.get("role"),
                        "fileMode": task.get("file_mode") or task.get("fileMode"),
                        "files": task.get("files") or [],
                        "dependsOn": task.get("depends_on") or task.get("dependsOn") or [],
                        "requirements": task.get("requirements") or [],
                        "tests": task.get("tests") or [],
                    }
                )
            prompt_lines = [
                f"Project: {project_name}",
                f"Workspace directory: {project['directory']}",
            ]
            if project.get("description"):
                prompt_lines.append(f"Project description: {project['description']}")
            prompt_lines.extend(
                [
                    "Original request:\n" + request_text,
                    "Current plan document:\n" + str(plan.get("document") or ""),
                    "Current tasks:\n" + json.dumps(current_tasks, ensure_ascii=False, indent=2),
                    "User feedback for this revision:\n" + feedback,
                    "Revise the plan to address the feedback. Keep the parts that still fit the "
                    "request. Return the complete updated JSON plan with a detailed markdown plan "
                    "document, plan requirements and tests, and the full task list with requirements "
                    "and tests.",
                ]
            )
            prompt = "\n\n".join(prompt_lines)
            now_orch = time.time()
            self._activity_update(
                project_name,
                "orchestrator",
                kind="orchestrator",
                title="Orchestrator",
                status="running",
                phase="planning",
                agent="orchestrator",
                agent_type=str(project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT),
                worker="orchestrator",
                role="orchestrator",
                provider=str(project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT),
                model=str(project.get("orchestrator_model") or ""),
                attempt=0,
                input_text=prompt,
                output_parts=[],
                output_text="",
                answer="",
                current_activity="Orchestrator is thinking…",
                tool_calls=[],
                changed_files=[],
                error="",
                hint="",
                verification=None,
                started_at=iso_time(now_orch),
                finished_at=None,
                model_calls=0,
            )
            self._activity_event(
                project_name,
                "orchestrator",
                "started",
                "Orchestrator is writing the plan document and task list…",
            )
            orch_result = await self._call_project_orchestrator(
                project, project_plan_system_prompt(min_agents, max_agents), prompt
            )
            orch_info = dict(plan.get("orchestrator") or {})
            orch_info.update(
                {
                    "provider": orch_result.get("provider"),
                    "model": orch_result.get("model"),
                }
            )
            if orch_result.get("account"):
                orch_info["account"] = orch_result.get("account")
            plan["orchestrator"] = orch_info
            raw_answer = str(orch_result.get("answer") or "")
            summary, requirements, tests, tasks = self._extract_project_plan_full(
                raw_answer, request=request_text
            )
            payload = self._project_plan_payload(raw_answer) or {"summary": summary}
            document = plandoc.extract_document(
                payload,
                request=request_text,
                summary=summary,
                requirements=requirements,
                tests=tests,
                tasks=tasks,
            )
            if orchestrate.has_cycle(tasks):
                raise RpcError("plan tasks have a dependency cycle", EXIT_ERROR, "invalid_plan")
            plan["summary"] = summary
            plan["document"] = document
            plan["requirements"] = requirements
            plan["tests"] = tests
            plan["tasks"] = tasks
            plan["max_parallel"] = None
            plan["request"] = request_text
            plan["goal"] = request_text
            plan["revisions"] = int(plan.get("revisions") or 0) + 1
            plan["status"] = "awaiting_approval"
            plan["error"] = None
            plan["hint"] = None
            plan["finished_at"] = None
            plan["elapsed_ms"] = None
            plan["updated_at"] = iso_time(time.time())
            plan.pop("_cancel_reason", None)
            self._ensure_project_agents_for_tasks(project_name, tasks, workers)
            self.db.set_project_plan(project_name, plan, time.time())
            orch_provider = str(
                orch_info.get("provider") or project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT
            )
            orch_model = str(orch_info.get("model") or "")
            self._activity_update(
                project_name,
                "orchestrator",
                status="awaiting_approval",
                phase="done",
                agent_type=str(project.get("orchestrator") or PROJECT_ORCHESTRATOR_DEFAULT),
                provider=orch_provider,
                model=orch_model,
                output_text=raw_answer,
                answer=summary,
                current_activity="Plan revision ready; waiting for approval.",
                finished_at=iso_time(time.time()),
                error="",
            )
            self._activity_event(
                project_name,
                "orchestrator",
                "done",
                f"Plan revision ready: {len(tasks)} task(s) waiting for approval.",
                output=raw_answer,
            )
        except asyncio.CancelledError:
            reason = str(plan.get("_cancel_reason") or "Plan revision was interrupted.")
            self._fail_project_plan(project_name, plan, reason, started=started)
            raise
        except RpcError as exc:
            hint = exc.data.get("hint") if isinstance(exc.data, dict) else None
            self._fail_project_plan(
                project_name,
                plan,
                exc.message,
                hint=hint,
                started=started,
                fatal=exc.kind == "fatal_project_error",
            )
        except Exception as exc:  # defensive
            self._fail_project_plan(
                project_name, plan, f"Plan revision failed: {exc}", started=started
            )
        finally:
            if self.plan_states.get(project_name) is plan:
                self.plan_states.pop(project_name, None)

    async def _run_project_plan_legacy(
        self,
        project_name: str,
        goal: str,
        plan: dict[str, Any],
        *,
        prompt_goal: str | None = None,
    ) -> None:
        started = time.time()
        self.plan_states[project_name] = plan
        try:
            project = self.db.get_project(project_name)
            if project is None:
                return
            workers = self.db.list_project_agents(project_name)
            worker_text = ", ".join(
                f"{w['name']} ({w.get('agent') or 'freehive'}, {w.get('role') or DEFAULT_ROLE})"
                for w in workers
            )
            prompt_lines = [
                f"Project: {project_name}",
                f"Workspace directory: {project['directory']}",
            ]
            if project.get("description"):
                prompt_lines.append(f"Project description: {project['description']}")
            prompt_lines.append(f"Goal and instructions:\n{prompt_goal if prompt_goal is not None else goal}")
            if worker_text:
                prompt_lines.append(f"Available worker agents:\n{worker_text}")
            else:
                prompt_lines.append(
                    "Worker agents: none yet; FreeHive adds one automatically for each task role as needed."
                )
            prompt = "\n\n".join(prompt_lines)
            orch_result = await self._call_project_orchestrator(
                project, PROJECT_PLAN_SYSTEM_PROMPT, prompt
            )
            orch_info = dict(plan.get("orchestrator") or {})
            orch_info.update(
                {
                    "provider": orch_result.get("provider"),
                    "model": orch_result.get("model"),
                }
            )
            if orch_result.get("account"):
                orch_info["account"] = orch_result.get("account")
            plan["orchestrator"] = orch_info
            raw_answer = str(orch_result.get("answer") or "")
            summary, tasks = self._extract_project_plan(raw_answer)
            plan["summary"] = summary
            plan["tasks"] = tasks
            plan["max_parallel"] = None
            self.db.set_project_plan(project_name, plan, time.time())
            if orchestrate.has_cycle(tasks):
                raise RpcError("plan tasks have a dependency cycle", EXIT_ERROR, "invalid_plan")
            wait_workers = self._ensure_project_agents_for_tasks(project_name, tasks, workers)
            await self._run_plan_tasks(project_name, plan, goal, started, workers=wait_workers)
        except asyncio.CancelledError:
            reason = str(plan.get("_cancel_reason") or "Plan was interrupted.")
            self._fail_project_plan(project_name, plan, reason, started=started)
            raise
        except RpcError as exc:
            hint = exc.data.get("hint") if isinstance(exc.data, dict) else None
            self._fail_project_plan(
                project_name,
                plan,
                exc.message,
                hint=hint,
                started=started,
                fatal=exc.kind == "fatal_project_error",
            )
        except Exception as exc:  # defensive
            self._fail_project_plan(project_name, plan, f"Plan failed: {exc}", started=started)
        finally:
            if self.plan_states.get(project_name) is plan:
                self.plan_states.pop(project_name, None)

    async def _resume_project_plan(
        self, project_name: str, plan: dict[str, Any], goal: str, started: float
    ) -> None:
        self.plan_states[project_name] = plan
        try:
            await self._run_plan_tasks(project_name, plan, goal, started)
        except asyncio.CancelledError:
            reason = str(plan.get("_cancel_reason") or "Plan was interrupted.")
            self._fail_project_plan(project_name, plan, reason, started=started)
            raise
        except RpcError as exc:
            hint = exc.data.get("hint") if isinstance(exc.data, dict) else None
            self._fail_project_plan(
                project_name,
                plan,
                exc.message,
                hint=hint,
                started=started,
                fatal=exc.kind == "fatal_project_error",
            )
        except Exception as exc:  # defensive
            self._fail_project_plan(project_name, plan, f"Plan failed: {exc}", started=started)
        finally:
            if self.plan_states.get(project_name) is plan:
                self.plan_states.pop(project_name, None)

    async def _run_plan_tasks(
        self,
        project_name: str,
        plan: dict[str, Any],
        goal: str,
        started: float,
        *,
        workers: list[dict[str, Any]] | None = None,
    ) -> None:
        project = self.db.get_project(project_name)
        if project is None:
            return
        workspace = str(project.get("directory") or "")
        tasks = plan.get("tasks") if isinstance(plan.get("tasks"), list) else []
        workers = list(workers) if workers is not None else self.db.list_project_agents(project_name)
        workers = self._ensure_project_agents_for_tasks(project_name, tasks, workers)
        by_id = {
            str(task["id"]): task
            for task in tasks
            if isinstance(task, dict) and task.get("id") is not None
        }
        index_by_id = {str(task["id"]): index for index, task in enumerate(tasks)}
        plan_reqs = verify.normalize_requirements(plan.get("requirements"))
        if not plan_reqs:
            plan_reqs = [verify.fallback_requirement(goal or plan.get("goal") or project_name)]
        plan["requirements"] = plan_reqs
        plan_tests = verify.normalize_tests(plan.get("tests"), plan_reqs)
        if not plan_tests:
            plan_tests = verify.fallback_plan_tests(plan_reqs)
        plan["tests"] = plan_tests
        plan["test_failures"] = int(plan.get("test_failures") or 0)
        plan["test_restarts"] = int(plan.get("test_restarts") or 0)
        for task in tasks:
            if not isinstance(task, dict):
                continue
            task_reqs = verify.normalize_requirements(task.get("requirements"))
            if not task_reqs:
                task_reqs = [verify.fallback_requirement(str(task.get("title") or "task"))]
            task["requirements"] = task_reqs
            task_tests = verify.normalize_tests(task.get("tests"), task_reqs)
            if not task_tests:
                task_tests = verify.fallback_task_tests(task_reqs)
            task["tests"] = task_tests
            task["test_failures"] = int(task.get("test_failures") or 0)
            task["test_restarts"] = int(task.get("test_restarts") or 0)
        active: dict[str, asyncio.Task[None]] = {}
        wake = asyncio.Event()
        fatal: dict[str, Any] = {}
        self.plan_active[project_name] = active
        self.plan_wakeups[project_name] = wake

        async def run_task(task: dict[str, Any]) -> None:
            task_started = time.time()
            tid = str(task["id"])
            index = index_by_id[tid]
            role = str(task.get("role") or DEFAULT_ROLE)
            worker = self._pick_project_worker(workers, role, index)
            candidates = self._project_task_provider_candidates(project, worker, role)
            attempt_plan = candidates[: self._provider_attempt_limit()]
            original_prompt = str(task.get("prompt") or "")
            continuation_raw = task.get("continuation")
            prior: dict[str, Any] | None = (
                dict(continuation_raw) if isinstance(continuation_raw, dict) else None
            )
            any_adapter = any(
                self._project_worker_route(item)[0] == "adapter"
                for item in attempt_plan
            )
            context_path: Path | None = None
            if any_adapter:
                existing_state = prior.get("state_file") if prior is not None else None
                if isinstance(existing_state, str) and existing_state:
                    context_path = Path(existing_state)
                else:
                    context_path = states_dir() / f"project-task-{new_id('ctx')}.json"
                    if prior is not None:
                        prior["state_file"] = str(context_path)
            attempt = int(task.get("attempt") or 0)
            task["status"] = "running"
            task["retries"] = 0
            task.pop("fatal", None)
            task["started_at"] = iso_time(task_started)
            task["phase"] = "working"

            def current() -> bool:
                return int(task.get("attempt") or 0) == attempt and task.get("status") == "running"

            def report_target(target: dict[str, Any]) -> None:
                if not current():
                    return
                if target.get("provider"):
                    task["provider"] = target.get("provider")
                if target.get("model"):
                    task["model"] = target.get("model")
                if target.get("account"):
                    task["account"] = target.get("account")
                else:
                    task.pop("account", None)
                self._activity_update(
                    project_name,
                    f"task:{tid}",
                    provider=task.get("provider") or "",
                    model=task.get("model") or "",
                    account=task.get("account") or "",
                )
                self.db.set_project_plan(project_name, plan, time.time())

            def reset_attempt_fields() -> None:
                for key in (
                    "answer",
                    "error",
                    "hint",
                    "changed_files",
                    "attempts",
                    "finished_at",
                    "elapsed_ms",
                    "account",
                ):
                    task.pop(key, None)

            def apply_attempt_worker(attempt_worker: dict[str, Any]) -> tuple[str, str, str]:
                kind, agent_type, provider_key = self._project_worker_route(attempt_worker)
                task["agent"] = attempt_worker.get("name")
                task["agent_type"] = agent_type
                task["worker"] = agent_type + (
                    f"/{attempt_worker.get('provider')}" if attempt_worker.get("provider") else ""
                )
                if agent_type == "freehive":
                    task["provider"] = attempt_worker.get("provider") or "auto"
                    task["model"] = attempt_worker.get("model")
                else:
                    task["provider"] = agent_type
                    task["model"] = (
                        attempt_worker.get("model")
                        if agent_allows_model(agent_type) and attempt_worker.get("model")
                        else agent_type
                    )
                return kind, agent_type, provider_key

            def base_prompt() -> str:
                task_reqs = verify.normalize_requirements(task.get("requirements")) or [
                    verify.fallback_requirement(str(task.get("title") or tid))
                ]
                task_tests = verify.normalize_tests(task.get("tests"), task_reqs) or verify.fallback_task_tests(task_reqs)
                text = verify.task_prompt(original_prompt, task_reqs, task_tests)
                if plan_reqs and plan_reqs != task_reqs:
                    text += "\n\nProject plan requirements (all must be met):\n" + "\n".join(
                        f"{i}. {req}" for i, req in enumerate(plan_reqs, start=1)
                    )
                feedback = review_restart.feedback_for_prompt(task, plan_reqs)
                if feedback:
                    text += "\n\n" + feedback
                return text

            def attempt_prompt(is_adapter: bool) -> str:
                base = base_prompt()
                if prior is None:
                    return base
                history_attached = False
                if is_adapter and context_path is not None and context_path.is_file():
                    with suppress(OSError):
                        history_attached = context_path.stat().st_size > 0
                return project_task_continuation_prompt(
                    base,
                    error=str(prior.get("error") or ""),
                    changed_files=[
                        str(item)
                        for item in (prior.get("changed_files") or [])
                        if isinstance(item, str) and item
                    ],
                    progress="" if history_attached else str(prior.get("progress") or ""),
                )

            reset_attempt_fields()
            apply_attempt_worker(attempt_plan[0])
            self._activity_start_task(
                project_name,
                task,
                input_text=original_prompt,
                role=role,
                worker=attempt_plan[0],
            )
            self.db.set_project_plan(project_name, plan, time.time())

            try:
                tried_providers: list[str] = []
                for attempt_index, attempt_worker in enumerate(attempt_plan):
                    if not current():
                        return
                    if attempt_index > 0:
                        task["retries"] = attempt_index
                        reset_attempt_fields()
                        self.log.warning(
                            "project %s task %s retry %d with provider %s (tried %d/%d providers, continuing prior context)",
                            project_name,
                            tid,
                            attempt_index,
                            self._project_worker_route(attempt_worker)[2],
                            attempt_index + 1,
                            self._provider_attempt_limit(),
                        )
                    kind, agent_type, provider_key = apply_attempt_worker(attempt_worker)
                    delegate_prompt = attempt_prompt(kind == "adapter")
                    self._activity_update(
                        project_name,
                        f"task:{tid}",
                        status="running",
                        phase="working",
                        agent=attempt_worker.get("name") or agent_type,
                        agent_type=agent_type,
                        worker=task.get("worker") or attempt_worker.get("name") or "",
                        role=role,
                        provider=task.get("provider") or "",
                        model=task.get("model") or "",
                        input_text=delegate_prompt,
                        attempt=int(task.get("attempt") or 0),
                        provider_attempt=attempt_index + 1,
                    )
                    if attempt_index > 0:
                        self._activity_event(
                            project_name,
                            f"task:{tid}",
                            "provider_retry",
                            f"Trying provider {task.get('provider') or provider_key} "
                            f"(attempt {attempt_index + 1})",
                        )
                    self.db.set_project_plan(project_name, plan, time.time())
                    try:
                        res = await self._delegate_project_task(
                            project,
                            attempt_worker,
                            task,
                            on_target=report_target,
                            prompt=delegate_prompt,
                            context_path=context_path if kind == "adapter" else None,
                        )
                        if not current():
                            return
                        task["answer"] = res.get("answer") or ""
                        if res.get("provider"):
                            task["provider"] = res.get("provider")
                        if res.get("model"):
                            task["model"] = res.get("model")
                        if res.get("account"):
                            task["account"] = res.get("account")
                        merged_changed = dedupe(
                            [
                                str(item)
                                for item in ((prior or {}).get("changed_files") or [])
                                if isinstance(item, str) and item
                            ]
                            + [
                                str(item)
                                for item in (res.get("changed_files") or [])
                                if isinstance(item, str) and item
                            ]
                        )
                        if merged_changed:
                            task["changed_files"] = merged_changed
                        task["phase"] = "verifying"
                        self._activity_update(
                            project_name,
                            f"task:{tid}",
                            status="running",
                            phase="verifying",
                            provider=task.get("provider") or "",
                            model=task.get("model") or "",
                            answer=task.get("answer") or "",
                            changed_files=list(task.get("changed_files") or []),
                        )
                        self._activity_event(
                            project_name,
                            f"task:{tid}",
                            "result",
                            f"Worker finished; running {len(task.get('tests') or [])} task test(s).",
                            output=task.get("answer") or None,
                        )
                        self.db.set_project_plan(project_name, plan, time.time())
                        verification = await verify.run_tests(
                            workspace,
                            task.get("tests") or [],
                            requirements=task.get("requirements") or [],
                            answer=task.get("answer") or "",
                        )
                        if not current():
                            return
                        task["verification"] = verification
                        if verification.get("passed"):
                            task["status"] = "succeeded"
                            task["test_failures"] = 0
                            task["phase"] = "done"
                            task.pop("continuation", None)
                            task.pop("review_feedback", None)
                            if context_path is not None:
                                with suppress(OSError):
                                    context_path.unlink()
                            self._activity_update(
                                project_name,
                                f"task:{tid}",
                                status="succeeded",
                                phase="done",
                                verification=verification,
                                finished_at=iso_time(time.time()),
                            )
                            self._activity_event(
                                project_name,
                                f"task:{tid}",
                                "done",
                                f"Task tests passed ({verification.get('total') or 0} test(s)).",
                            )
                            return
                        previous_failures = int(task.get("test_failures") or 0) + 1
                        task["test_failures"] = previous_failures
                        task["test_restarts"] = int(task.get("test_restarts") or 0) + 1
                        task["error"] = "Task tests failed: " + str(
                            verification.get("error") or "one or more tests failed"
                        )
                        task["hint"] = None
                        self._activity_update(
                            project_name,
                            f"task:{tid}",
                            status="restarting",
                            phase="tests_failed",
                            verification=verification,
                            error=task["error"],
                            test_failures=previous_failures,
                            test_restarts=int(task.get("test_restarts") or 0),
                        )
                        self._activity_event(
                            project_name,
                            f"task:{tid}",
                            "tests_failed",
                            str(task["error"])[:1200],
                        )
                        self.log.warning(
                            "project %s task %s tests failed (%d/%d): %s; restarting task from scratch",
                            project_name,
                            tid,
                            previous_failures,
                            self._task_test_failure_limit(),
                            preview(str(verification.get("error") or "tests failed"), 200),
                        )
                        if context_path is not None:
                            with suppress(OSError):
                                context_path.unlink()
                        task.pop("continuation", None)
                        prior = None
                        restart_deps: list[str] = []
                        if previous_failures >= self._task_test_failure_limit():
                            restart_deps = [
                                dep_id
                                for dep_id in task.get("depends_on") or []
                                if dep_id in by_id
                            ]
                            for dep_id in restart_deps:
                                dep = by_id[dep_id]
                                if dep.get("status") == "succeeded":
                                    self.log.warning(
                                        "project %s task %s failed tests %d times in a row; restarting dependency %s from scratch",
                                        project_name,
                                        tid,
                                        previous_failures,
                                        dep_id,
                                    )
                                    self._remove_plan_context_files({"tasks": [dep]})
                                    self._reset_plan_task(
                                        dep, complete=True, fresh_counters=True
                                    )
                                    dep.pop("review_feedback", None)
                            self.log.warning(
                                "project %s task %s reached %d consecutive test failures; restarting task and %d dependency task(s) from scratch",
                                project_name,
                                tid,
                                previous_failures,
                                len(restart_deps),
                            )
                        self._remove_plan_context_files({"tasks": [task]})
                        self._reset_plan_task(task, complete=True)
                        if restart_deps:
                            task["restarted_dependencies"] = restart_deps
                        self.db.set_project_plan(project_name, plan, time.time())
                        wake.set()
                        return
                    except RpcError as exc:
                        if not current():
                            return
                        error_message = exc.message
                        hint = (
                            exc.data.get("hint")
                            if isinstance(exc.data, dict) and exc.data.get("hint")
                            else None
                        )
                        attempts = (
                            exc.data.get("attempts")
                            if isinstance(exc.data, dict)
                            and isinstance(exc.data.get("attempts"), list)
                            else None
                        )
                        context = (
                            exc.data.get("context")
                            if isinstance(exc.data, dict)
                            and isinstance(exc.data.get("context"), dict)
                            else {}
                        )
                    except asyncio.CancelledError:
                        raise
                    except Exception as exc:  # defensive
                        if not current():
                            return
                        error_message = str(exc)
                        hint = None
                        attempts = None
                        context = {}

                    progress_lines: list[str] = []
                    if prior is not None and isinstance(prior.get("progress"), str):
                        if prior["progress"].strip():
                            progress_lines.append(prior["progress"].strip())
                    attempt_progress = context.get("progress")
                    if isinstance(attempt_progress, str) and attempt_progress.strip():
                        progress_lines.append(attempt_progress.strip())
                    elif isinstance(attempt_progress, list):
                        progress_lines.extend(
                            str(item) for item in attempt_progress if isinstance(item, str)
                        )
                    prior_files = [
                        str(item)
                        for item in ((prior or {}).get("changed_files") or [])
                        if isinstance(item, str) and item
                    ]
                    attempt_files = context.get("changed_files")
                    if isinstance(attempt_files, list):
                        prior_files.extend(
                            str(item)
                            for item in attempt_files
                            if isinstance(item, str) and item
                        )
                    updated_prior: dict[str, Any] = {
                        "error": error_message,
                        "changed_files": dedupe(prior_files),
                        "progress": join_progress(progress_lines),
                    }
                    if context_path is not None:
                        updated_prior["state_file"] = str(context_path)
                    prior = updated_prior
                    task["continuation"] = prior
                    if provider_key not in tried_providers:
                        tried_providers.append(provider_key)
                    if attempt_index + 1 < len(attempt_plan):
                        self._activity_update(
                            project_name,
                            f"task:{tid}",
                            status="running",
                            phase="retrying_provider",
                            error=error_message,
                            hint=hint or "",
                            attempts=list(task.get("attempts") or []),
                        )
                        self._activity_event(
                            project_name,
                            f"task:{tid}",
                            "provider_failed",
                            f"Provider {provider_key} failed: {error_message}",
                        )
                        self.log.warning(
                            "project %s task %s provider %s failed (%d/%d providers tried): %s",
                            project_name,
                            tid,
                            provider_key,
                            len(tried_providers),
                            self._provider_attempt_limit(),
                            preview(error_message, 200),
                        )
                        continue
                    task["status"] = "failed"
                    task["error"] = error_message
                    if hint:
                        task["hint"] = hint
                    if attempts is not None:
                        task["attempts"] = attempts
                    task["fatal"] = True
                    fatal.update(
                        {
                            "task_id": tid,
                            "title": str(task.get("title") or tid),
                            "error": error_message,
                            "providers": list(tried_providers),
                            "retries": int(task.get("retries") or 0),
                        }
                    )
                    self.log.error(
                        "fatal project error: %s task %s failed after trying %d provider(s) (%s): %s",
                        project_name,
                        tid,
                        len(tried_providers),
                        ", ".join(tried_providers),
                        preview(error_message, 300),
                    )
                    self._activity_update(
                        project_name,
                        f"task:{tid}",
                        status="failed",
                        phase="failed",
                        error=error_message,
                        hint=hint or "",
                        attempts=list(task.get("attempts") or []),
                        finished_at=iso_time(time.time()),
                        provider=task.get("provider") or "",
                        model=task.get("model") or "",
                    )
                    self._activity_event(
                        project_name,
                        f"task:{tid}",
                        "error",
                        "Task failed: " + error_message,
                    )
                    self.db.set_project_plan(project_name, plan, time.time())
                    return
            finally:
                if int(task.get("attempt") or 0) == attempt:
                    task["elapsed_ms"] = int(max(0.0, time.time() - task_started) * 1000)
                    if task.get("status") in ("succeeded", "failed"):
                        task["finished_at"] = iso_time(time.time())
                    self.db.set_project_plan(project_name, plan, time.time())

        all_succeeded = False
        try:
            while True:
                while True:
                    wake.clear()
                    changed = True
                    while changed:
                        changed = False
                        for task in tasks:
                            if task.get("status") != "pending":
                                continue
                            deps = [
                                by_id[dep_id]
                                for dep_id in task.get("depends_on") or []
                                if dep_id in by_id
                            ]
                            failed_dep = next(
                                (
                                    dep
                                    for dep in deps
                                    if dep.get("status") in ("failed", "cancelled", "skipped")
                                ),
                                None,
                            )
                            if failed_dep is not None:
                                task["status"] = "skipped"
                                task["error"] = (
                                    "dependency failed: "
                                    + str(failed_dep.get("title") or failed_dep.get("id"))
                                )
                                changed = True
                                self.db.set_project_plan(project_name, plan, time.time())
                    for task in tasks:
                        tid = str(task["id"])
                        if task.get("status") != "pending" or tid in active:
                            continue
                        deps = [
                            by_id[dep_id]
                            for dep_id in task.get("depends_on") or []
                            if dep_id in by_id
                        ]
                        if not all(dep.get("status") == "succeeded" for dep in deps):
                            continue
                        if any(orchestrate.tasks_overlap(task, by_id[aid]) for aid in active):
                            continue
                        active[tid] = asyncio.create_task(run_task(task))
                    if not active:
                        pending_left = [t for t in tasks if t.get("status") == "pending"]
                        if pending_left:
                            for task in pending_left:
                                task["status"] = "failed"
                                task["error"] = "dependency cycle or blocked dependency"
                            self.db.set_project_plan(project_name, plan, time.time())
                        break
                    wake_wait = asyncio.create_task(wake.wait())
                    try:
                        done, _ = await asyncio.wait(
                            set(active.values()) | {wake_wait},
                            return_when=asyncio.FIRST_COMPLETED,
                        )
                    finally:
                        if not wake_wait.done():
                            wake_wait.cancel()
                            with suppress(asyncio.CancelledError):
                                await wake_wait
                    for tid, atask in list(active.items()):
                        if atask in done:
                            try:
                                await atask
                            except asyncio.CancelledError:
                                current_task = asyncio.current_task()
                                if current_task is not None and getattr(current_task, "cancelling", lambda: 0)():
                                    raise
                            except Exception:
                                pass
                            active.pop(tid, None)
                    if fatal:
                        break
                if fatal:
                    break
                all_succeeded = bool(tasks) and all(
                    task.get("status") == "succeeded" for task in tasks
                )
                if not all_succeeded:
                    break
                combined_answer = "\n\n".join(
                    str(task.get("answer") or "").strip()
                    for task in tasks
                    if str(task.get("answer") or "").strip()
                )
                verification = await verify.run_tests(
                    workspace,
                    plan.get("tests") or [],
                    requirements=plan.get("requirements") or [],
                    tasks_ok=True,
                    answer=combined_answer,
                )
                plan["verification"] = verification
                if verification.get("passed"):
                    plan["test_failures"] = 0
                    self.db.set_project_plan(project_name, plan, time.time())
                    break
                plan["test_failures"] = int(plan.get("test_failures") or 0) + 1
                plan["test_restarts"] = int(plan.get("test_restarts") or 0) + 1
                plan["error"] = "Plan tests failed: " + str(
                    verification.get("error") or "one or more plan tests failed"
                )
                self.log.warning(
                    "project %s plan tests failed (%s); restarting all %d task(s) from scratch (plan test restart %d)",
                    project_name,
                    preview(str(verification.get("error") or "tests failed"), 200),
                    len(tasks),
                    plan["test_restarts"],
                )
                if plan["test_restarts"] >= self._task_test_failure_limit():
                    all_succeeded = False
                    self.db.set_project_plan(project_name, plan, time.time())
                    break
                for task in tasks:
                    self._remove_plan_context_files({"tasks": [task]})
                    self._reset_plan_task(task, complete=True, fresh_counters=True)
                    task.pop("review_feedback", None)
                self.db.set_project_plan(project_name, plan, time.time())
                all_succeeded = False
                continue
            if fatal:
                now = time.time()
                fatal_tid = str(fatal.get("task_id") or "")
                fatal_title = str(fatal.get("title") or fatal_tid)
                fatal_error = str(fatal.get("error") or "unknown error")
                fatal_providers = [
                    str(item)
                    for item in (fatal.get("providers") or [])
                    if isinstance(item, str) and item
                ]
                if len(fatal_providers) >= self._provider_attempt_limit():
                    provider_note = f"failed after {len(fatal_providers)} different providers failed"
                elif fatal_providers:
                    provider_note = (
                        f"failed after all {len(fatal_providers)} available provider(s) failed "
                        f"(fewer than {self._provider_attempt_limit()} were available)"
                    )
                else:
                    provider_note = "failed after all available providers failed"
                reason = (
                    f"Fatal project error: task {fatal_tid} ({fatal_title}) "
                    f"{provider_note}: {fatal_error}"
                )
                for tid, atask in list(active.items()):
                    other = by_id.get(tid)
                    if other is not None and other.get("status") == "running":
                        other["status"] = "failed"
                        other["error"] = (
                            "Stopped after fatal project error in task " + fatal_tid
                        )
                        other["finished_at"] = iso_time(now)
                    if not atask.done():
                        atask.cancel()
                if active:
                    await asyncio.gather(*active.values(), return_exceptions=True)
                active.clear()
                for task in tasks:
                    if str(task.get("id")) == fatal_tid:
                        continue
                    if task.get("status") == "pending":
                        task["status"] = "skipped"
                        task["error"] = (
                            "fatal project error: task " + fatal_tid + " failed"
                        )
                        task["finished_at"] = iso_time(now)
                self.db.set_project_plan(project_name, plan, now)
                raise RpcError(
                    reason,
                    EXIT_RUN_FAILED,
                    "fatal_project_error",
                    {
                        "task": fatal_tid,
                        "retries": int(fatal.get("retries") or 0),
                        "providers": fatal_providers,
                    },
                )
        except asyncio.CancelledError:
            reason = str(plan.get("_cancel_reason") or "Plan was interrupted.")
            for atask in list(active.values()):
                if not atask.done():
                    atask.cancel()
            if active:
                await asyncio.gather(*active.values(), return_exceptions=True)
            for task in tasks:
                if task.get("status") == "running":
                    task["status"] = "failed"
                    task["error"] = reason
                elif task.get("status") == "pending":
                    task["status"] = "skipped"
                    task["error"] = reason
            with suppress(Exception):
                self.db.set_project_plan(project_name, plan, time.time())
            raise
        finally:
            if self.plan_active.get(project_name) is active:
                self.plan_active.pop(project_name, None)
            if self.plan_wakeups.get(project_name) is wake:
                self.plan_wakeups.pop(project_name, None)
        plan["status"] = "succeeded" if all_succeeded else "failed"
        if all_succeeded:
            plan["error"] = None
            plan["hint"] = None
        else:
            failed_tasks = [
                task for task in tasks if task.get("status") != "succeeded"
            ]
            plan["error"] = plan.get("error") or (
                f"{len(failed_tasks)} task(s) did not succeed"
            )
        plan["finished_at"] = iso_time(time.time())
        plan["elapsed_ms"] = int(max(0.0, time.time() - started) * 1000)
        self.db.set_project_plan(project_name, plan, time.time())
        with suppress(Exception):
            failed_tasks = sum(1 for task in tasks if task.get("status") != "succeeded")
            if plan["status"] == "succeeded":
                self._add_notification(
                    "project_plan_finished",
                    f"Plan finished: {project_name}",
                    f"{len(tasks)} task(s) succeeded in {max(0, int(time.time() - started))}s.",
                    level="success",
                    route="projects",
                    ref=project_name,
                )
            else:
                self._add_notification(
                    "project_plan_failed",
                    f"Plan did not finish: {project_name}",
                    f"{failed_tasks} task(s) did not succeed: {plan.get('error') or ''}",
                    level="error",
                    route="projects",
                    ref=project_name,
                )

    async def _run_plan_tasks_legacy(
        self,
        project_name: str,
        plan: dict[str, Any],
        goal: str,
        started: float,
        *,
        workers: list[dict[str, Any]] | None = None,
    ) -> None:
        project = self.db.get_project(project_name)
        if project is None:
            return
        tasks = plan.get("tasks") if isinstance(plan.get("tasks"), list) else []
        workers = list(workers) if workers is not None else self.db.list_project_agents(project_name)
        workers = self._ensure_project_agents_for_tasks(project_name, tasks, workers)
        by_id = {
            str(task["id"]): task
            for task in tasks
            if isinstance(task, dict) and task.get("id") is not None
        }
        index_by_id = {str(task["id"]): index for index, task in enumerate(tasks)}
        active: dict[str, asyncio.Task[None]] = {}
        wake = asyncio.Event()
        fatal: dict[str, Any] = {}
        self.plan_active[project_name] = active
        self.plan_wakeups[project_name] = wake

        async def run_task(task: dict[str, Any]) -> None:
            task_started = time.time()
            tid = str(task["id"])
            index = index_by_id[tid]
            role = str(task.get("role") or DEFAULT_ROLE)
            worker = self._pick_project_worker(workers, role, index)
            candidates = self._project_task_provider_candidates(project, worker, role)
            attempt_plan = candidates[: self._provider_attempt_limit()]
            original_prompt = str(task.get("prompt") or "")
            continuation_raw = task.get("continuation")
            prior: dict[str, Any] | None = (
                dict(continuation_raw) if isinstance(continuation_raw, dict) else None
            )
            any_adapter = any(
                self._project_worker_route(item)[0] == "adapter"
                for item in attempt_plan
            )
            context_path: Path | None = None
            if any_adapter:
                existing_state = prior.get("state_file") if prior is not None else None
                if isinstance(existing_state, str) and existing_state:
                    context_path = Path(existing_state)
                else:
                    context_path = states_dir() / f"project-task-{new_id('ctx')}.json"
                    if prior is not None:
                        prior["state_file"] = str(context_path)
            attempt = int(task.get("attempt") or 0)
            task["status"] = "running"
            task["retries"] = 0
            task.pop("fatal", None)
            task["started_at"] = iso_time(task_started)

            def current() -> bool:
                return int(task.get("attempt") or 0) == attempt and task.get("status") == "running"

            def report_target(target: dict[str, Any]) -> None:
                if not current():
                    return
                if target.get("provider"):
                    task["provider"] = target.get("provider")
                if target.get("model"):
                    task["model"] = target.get("model")
                if target.get("account"):
                    task["account"] = target.get("account")
                else:
                    task.pop("account", None)
                self._activity_update(
                    project_name,
                    f"task:{tid}",
                    provider=task.get("provider") or "",
                    model=task.get("model") or "",
                    account=task.get("account") or "",
                )
                self.db.set_project_plan(project_name, plan, time.time())

            def reset_attempt_fields() -> None:
                for key in (
                    "answer",
                    "error",
                    "hint",
                    "changed_files",
                    "attempts",
                    "finished_at",
                    "elapsed_ms",
                    "account",
                ):
                    task.pop(key, None)

            def apply_attempt_worker(attempt_worker: dict[str, Any]) -> tuple[str, str, str]:
                kind, agent_type, provider_key = self._project_worker_route(attempt_worker)
                task["agent"] = attempt_worker.get("name")
                task["agent_type"] = agent_type
                task["worker"] = agent_type + (
                    f"/{attempt_worker.get('provider')}" if attempt_worker.get("provider") else ""
                )
                if agent_type == "freehive":
                    task["provider"] = attempt_worker.get("provider") or "auto"
                    task["model"] = attempt_worker.get("model")
                else:
                    task["provider"] = agent_type
                    task["model"] = (
                        attempt_worker.get("model")
                        if agent_allows_model(agent_type) and attempt_worker.get("model")
                        else agent_type
                    )
                return kind, agent_type, provider_key

            def attempt_prompt(is_adapter: bool) -> str:
                if prior is None:
                    return original_prompt
                history_attached = False
                if is_adapter and context_path is not None and context_path.is_file():
                    with suppress(OSError):
                        history_attached = context_path.stat().st_size > 0
                return project_task_continuation_prompt(
                    original_prompt,
                    error=str(prior.get("error") or ""),
                    changed_files=[
                        str(item)
                        for item in (prior.get("changed_files") or [])
                        if isinstance(item, str) and item
                    ],
                    progress="" if history_attached else str(prior.get("progress") or ""),
                )

            reset_attempt_fields()
            apply_attempt_worker(attempt_plan[0])
            self._activity_start_task(
                project_name,
                task,
                input_text=original_prompt,
                role=role,
                worker=attempt_plan[0],
            )
            self.db.set_project_plan(project_name, plan, time.time())

            try:
                tried_providers: list[str] = []
                for attempt_index, attempt_worker in enumerate(attempt_plan):
                    if not current():
                        return
                    if attempt_index > 0:
                        task["retries"] = attempt_index
                        reset_attempt_fields()
                        self.log.warning(
                            "project %s task %s retry %d with provider %s (tried %d/%d providers, continuing prior context)",
                            project_name,
                            tid,
                            attempt_index,
                            self._project_worker_route(attempt_worker)[2],
                            attempt_index + 1,
                            self._provider_attempt_limit(),
                        )
                    kind, agent_type, provider_key = apply_attempt_worker(attempt_worker)
                    delegate_prompt = attempt_prompt(kind == "adapter")
                    self._activity_update(
                        project_name,
                        f"task:{tid}",
                        status="running",
                        phase="working",
                        agent=attempt_worker.get("name") or agent_type,
                        agent_type=agent_type,
                        worker=task.get("worker") or attempt_worker.get("name") or "",
                        role=role,
                        provider=task.get("provider") or "",
                        model=task.get("model") or "",
                        input_text=delegate_prompt,
                        attempt=int(task.get("attempt") or 0),
                        provider_attempt=attempt_index + 1,
                    )
                    if attempt_index > 0:
                        self._activity_event(
                            project_name,
                            f"task:{tid}",
                            "provider_retry",
                            f"Trying provider {task.get('provider') or provider_key} "
                            f"(attempt {attempt_index + 1})",
                        )
                    self.db.set_project_plan(project_name, plan, time.time())
                    try:
                        res = await self._delegate_project_task(
                            project,
                            attempt_worker,
                            task,
                            on_target=report_target,
                            prompt=delegate_prompt,
                            context_path=context_path if kind == "adapter" else None,
                        )
                        if not current():
                            return
                        task["status"] = "succeeded"
                        task["answer"] = res.get("answer") or ""
                        if res.get("provider"):
                            task["provider"] = res.get("provider")
                        if res.get("model"):
                            task["model"] = res.get("model")
                        if res.get("account"):
                            task["account"] = res.get("account")
                        merged_changed = dedupe(
                            [
                                str(item)
                                for item in ((prior or {}).get("changed_files") or [])
                                if isinstance(item, str) and item
                            ]
                            + [
                                str(item)
                                for item in (res.get("changed_files") or [])
                                if isinstance(item, str) and item
                            ]
                        )
                        if merged_changed:
                            task["changed_files"] = merged_changed
                        task.pop("continuation", None)
                        if context_path is not None:
                            with suppress(OSError):
                                context_path.unlink()
                        return
                    except RpcError as exc:
                        if not current():
                            return
                        error_message = exc.message
                        hint = (
                            exc.data.get("hint")
                            if isinstance(exc.data, dict) and exc.data.get("hint")
                            else None
                        )
                        attempts = (
                            exc.data.get("attempts")
                            if isinstance(exc.data, dict)
                            and isinstance(exc.data.get("attempts"), list)
                            else None
                        )
                        context = (
                            exc.data.get("context")
                            if isinstance(exc.data, dict)
                            and isinstance(exc.data.get("context"), dict)
                            else {}
                        )
                    except asyncio.CancelledError:
                        raise
                    except Exception as exc:  # defensive
                        if not current():
                            return
                        error_message = str(exc)
                        hint = None
                        attempts = None
                        context = {}

                    progress_lines: list[str] = []
                    if prior is not None and isinstance(prior.get("progress"), str):
                        if prior["progress"].strip():
                            progress_lines.append(prior["progress"].strip())
                    attempt_progress = context.get("progress")
                    if isinstance(attempt_progress, str) and attempt_progress.strip():
                        progress_lines.append(attempt_progress.strip())
                    elif isinstance(attempt_progress, list):
                        progress_lines.extend(
                            str(item) for item in attempt_progress if isinstance(item, str)
                        )
                    prior_files = [
                        str(item)
                        for item in ((prior or {}).get("changed_files") or [])
                        if isinstance(item, str) and item
                    ]
                    attempt_files = context.get("changed_files")
                    if isinstance(attempt_files, list):
                        prior_files.extend(
                            str(item)
                            for item in attempt_files
                            if isinstance(item, str) and item
                        )
                    updated_prior: dict[str, Any] = {
                        "error": error_message,
                        "changed_files": dedupe(prior_files),
                        "progress": join_progress(progress_lines),
                    }
                    if context_path is not None:
                        updated_prior["state_file"] = str(context_path)
                    prior = updated_prior
                    task["continuation"] = prior
                    if provider_key not in tried_providers:
                        tried_providers.append(provider_key)
                    if attempt_index + 1 < len(attempt_plan):
                        self._activity_update(
                            project_name,
                            f"task:{tid}",
                            status="running",
                            phase="retrying_provider",
                            error=error_message,
                            hint=hint or "",
                            attempts=list(task.get("attempts") or []),
                        )
                        self._activity_event(
                            project_name,
                            f"task:{tid}",
                            "provider_failed",
                            f"Provider {provider_key} failed: {error_message}",
                        )
                        self.log.warning(
                            "project %s task %s provider %s failed (%d/%d providers tried): %s",
                            project_name,
                            tid,
                            provider_key,
                            len(tried_providers),
                            self._provider_attempt_limit(),
                            preview(error_message, 200),
                        )
                        continue
                    task["status"] = "failed"
                    task["error"] = error_message
                    if hint:
                        task["hint"] = hint
                    if attempts is not None:
                        task["attempts"] = attempts
                    task["fatal"] = True
                    fatal.update(
                        {
                            "task_id": tid,
                            "title": str(task.get("title") or tid),
                            "error": error_message,
                            "providers": list(tried_providers),
                            "retries": int(task.get("retries") or 0),
                        }
                    )
                    self.log.error(
                        "fatal project error: %s task %s failed after trying %d provider(s) (%s): %s",
                        project_name,
                        tid,
                        len(tried_providers),
                        ", ".join(tried_providers),
                        preview(error_message, 300),
                    )
                    self._activity_update(
                        project_name,
                        f"task:{tid}",
                        status="failed",
                        phase="failed",
                        error=error_message,
                        hint=hint or "",
                        attempts=list(task.get("attempts") or []),
                        finished_at=iso_time(time.time()),
                        provider=task.get("provider") or "",
                        model=task.get("model") or "",
                    )
                    self._activity_event(
                        project_name,
                        f"task:{tid}",
                        "error",
                        "Task failed: " + error_message,
                    )
                    self.db.set_project_plan(project_name, plan, time.time())
                    return
            finally:
                if int(task.get("attempt") or 0) == attempt:
                    task["elapsed_ms"] = int(max(0.0, time.time() - task_started) * 1000)
                    if task.get("status") in ("succeeded", "failed"):
                        task["finished_at"] = iso_time(time.time())
                    self.db.set_project_plan(project_name, plan, time.time())

        try:
            while True:
                wake.clear()
                # Skip tasks whose dependency failed, was cancelled or was skipped.
                changed = True
                while changed:
                    changed = False
                    for task in tasks:
                        if task.get("status") != "pending":
                            continue
                        deps = [
                            by_id[dep_id]
                            for dep_id in task.get("depends_on") or []
                            if dep_id in by_id
                        ]
                        failed_dep = next(
                            (
                                dep
                                for dep in deps
                                if dep.get("status") in ("failed", "cancelled", "skipped")
                            ),
                            None,
                        )
                        if failed_dep is not None:
                            task["status"] = "skipped"
                            task["error"] = (
                                "dependency failed: "
                                + str(failed_dep.get("title") or failed_dep.get("id"))
                            )
                            changed = True
                            self.db.set_project_plan(project_name, plan, time.time())
                for task in tasks:
                    tid = str(task["id"])
                    if task.get("status") != "pending" or tid in active:
                        continue
                    deps = [
                        by_id[dep_id]
                        for dep_id in task.get("depends_on") or []
                        if dep_id in by_id
                    ]
                    if not all(dep.get("status") == "succeeded" for dep in deps):
                        continue
                    if any(orchestrate.tasks_overlap(task, by_id[aid]) for aid in active):
                        continue
                    active[tid] = asyncio.create_task(run_task(task))
                if not active:
                    pending_left = [t for t in tasks if t.get("status") == "pending"]
                    if pending_left:
                        for task in pending_left:
                            task["status"] = "failed"
                            task["error"] = "dependency cycle or blocked dependency"
                        self.db.set_project_plan(project_name, plan, time.time())
                    break
                wake_wait = asyncio.create_task(wake.wait())
                try:
                    done, _ = await asyncio.wait(
                        set(active.values()) | {wake_wait},
                        return_when=asyncio.FIRST_COMPLETED,
                    )
                finally:
                    if not wake_wait.done():
                        wake_wait.cancel()
                        with suppress(asyncio.CancelledError):
                            await wake_wait
                for tid, atask in list(active.items()):
                    if atask in done:
                        try:
                            await atask
                        except asyncio.CancelledError:
                            current_task = asyncio.current_task()
                            if current_task is not None and getattr(current_task, "cancelling", lambda: 0)():
                                raise
                        except Exception:
                            pass
                        active.pop(tid, None)
                if fatal:
                    break
            if fatal:
                now = time.time()
                fatal_tid = str(fatal.get("task_id") or "")
                fatal_title = str(fatal.get("title") or fatal_tid)
                fatal_error = str(fatal.get("error") or "unknown error")
                fatal_providers = [
                    str(item)
                    for item in (fatal.get("providers") or [])
                    if isinstance(item, str) and item
                ]
                if len(fatal_providers) >= self._provider_attempt_limit():
                    provider_note = f"failed after {len(fatal_providers)} different providers failed"
                elif fatal_providers:
                    provider_note = (
                        f"failed after all {len(fatal_providers)} available provider(s) failed "
                        f"(fewer than {self._provider_attempt_limit()} were available)"
                    )
                else:
                    provider_note = "failed after all available providers failed"
                reason = (
                    f"Fatal project error: task {fatal_tid} ({fatal_title}) "
                    f"{provider_note}: {fatal_error}"
                )
                for tid, atask in list(active.items()):
                    other = by_id.get(tid)
                    if other is not None and other.get("status") == "running":
                        other["status"] = "failed"
                        other["error"] = (
                            "Stopped after fatal project error in task " + fatal_tid
                        )
                        other["finished_at"] = iso_time(now)
                    if not atask.done():
                        atask.cancel()
                if active:
                    await asyncio.gather(*active.values(), return_exceptions=True)
                active.clear()
                for task in tasks:
                    if str(task.get("id")) == fatal_tid:
                        continue
                    if task.get("status") == "pending":
                        task["status"] = "skipped"
                        task["error"] = (
                            "fatal project error: task " + fatal_tid + " failed"
                        )
                        task["finished_at"] = iso_time(now)
                self.db.set_project_plan(project_name, plan, now)
                raise RpcError(
                    reason,
                    EXIT_RUN_FAILED,
                    "fatal_project_error",
                    {
                        "task": fatal_tid,
                        "retries": int(fatal.get("retries") or 0),
                        "providers": fatal_providers,
                    },
                )
        except asyncio.CancelledError:
            reason = str(plan.get("_cancel_reason") or "Plan was interrupted.")
            for atask in list(active.values()):
                if not atask.done():
                    atask.cancel()
            if active:
                await asyncio.gather(*active.values(), return_exceptions=True)
            for task in tasks:
                if task.get("status") == "running":
                    task["status"] = "failed"
                    task["error"] = reason
                elif task.get("status") == "pending":
                    task["status"] = "skipped"
                    task["error"] = reason
            with suppress(Exception):
                self.db.set_project_plan(project_name, plan, time.time())
            raise
        finally:
            if self.plan_active.get(project_name) is active:
                self.plan_active.pop(project_name, None)
            if self.plan_wakeups.get(project_name) is wake:
                self.plan_wakeups.pop(project_name, None)
        plan["status"] = "succeeded"
        plan["error"] = None
        plan["hint"] = None
        plan["finished_at"] = iso_time(time.time())
        plan["elapsed_ms"] = int(max(0.0, time.time() - started) * 1000)
        self.db.set_project_plan(project_name, plan, time.time())
        failed_tasks = sum(
            1 for t in tasks if t.get("status") in ("failed", "skipped", "cancelled")
        )
        task_count = len(tasks)
        details = [f"{task_count} task(s)"]
        if task_count:
            details.append(f"{task_count - failed_tasks} succeeded")
            if failed_tasks:
                details.append(f"{failed_tasks} failed")
        details.append(preview(goal, 100))
        self._add_notification(
            "project_plan_finished",
            f"Project plan finished: {project_name}",
            " · ".join(part for part in details if part),
            level="warning" if failed_tasks else "success",
            route=f"projects/{project_name}",
            ref=project_name,
        )

    # -- RPC: runs ---------------------------------------------------------

    def _new_session_and_run(
        self,
        instance: dict[str, Any],
        session: dict[str, Any] | None,
        prompt: str,
        provider: str,
        model: str | None,
        now: float | None = None,
        extra_queued_data: dict[str, Any] | None = None,
    ) -> tuple[str, str]:
        now = time.time() if now is None else now
        effective_provider = provider or self._effective_provider(instance.get("provider"))
        if session is None:
            session_id = self._unique_id("ses", self.db.session_exists)
            self.db.create_session(session_id, instance["name"], effective_provider, model, now)
        else:
            session_id = session["id"]
        run_id = self._unique_id("run", self.db.run_exists)
        self.db.create_run(
            run_id,
            session_id,
            instance["name"],
            prompt,
            effective_provider,
            model,
            float(self.cfg["run_timeout"]),
            now,
        )
        data: dict[str, Any] = {
            "instance": instance["name"],
            "prompt": prompt,
            "provider": effective_provider,
            "model": model,
        }
        if extra_queued_data:
            data.update(extra_queued_data)
        self._record_event(session_id, run_id, "run_queued", data, ts=now)
        return session_id, run_id

    @staticmethod
    def _queued_response(
        instance_name: str,
        session_id: str,
        run_id: str,
        requested_provider: str,
        requested_model: str | None,
        targets: list[dict[str, Any]],
    ) -> dict[str, Any]:
        primary = targets[0]
        return {
            "session_id": session_id,
            "run_id": run_id,
            "instance": instance_name,
            "status": QUEUED,
            "provider": primary["provider"],
            "model": primary["model"],
            "provider_requested": requested_provider,
            "model_requested": requested_model,
            "fallbacks": [
                {"provider": t["provider"], "model": t["model"]} for t in targets[1:]
            ],
        }

    async def rpc_run_create(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        instance_name = self._require_string(params, "instance", "instance name").strip()
        prompt = self._require_string(params, "prompt", "prompt")
        model_override = self._optional_model(params)
        provider_override = self._optional_provider(params)
        inst = self.db.get_instance(instance_name)
        if inst is None:
            raise RpcError(f"instance '{instance_name}' not found", EXIT_NOT_FOUND, "not_found")
        agent = self._instance_agent(inst)
        if agent == "freehive":
            inst_provider = self._effective_provider(inst.get("provider"))
            if provider_override in NON_FREEHIVE_AGENTS:
                agent = provider_override
            elif provider_override is None and inst_provider in NON_FREEHIVE_AGENTS:
                agent = inst_provider
        if agent != "freehive":
            if provider_override is not None and provider_override != agent:
                raise RpcError(f"--provider is not used with the {agent} agent", EXIT_USAGE, "invalid_params")
            if model_override is not None and not agent_allows_model(agent):
                raise RpcError(f"--model is not used with the {agent} agent", EXIT_USAGE, "invalid_params")
            requested_provider = agent
            if agent_allows_model(agent):
                requested_model = model_override if model_override is not None else inst.get("model")
            else:
                requested_model = None
            targets = [self._agent_target(agent, requested_model)]
        else:
            requested_provider = provider_override if provider_override is not None else self._effective_provider(inst.get("provider"))
            if model_override is not None:
                requested_model = model_override
            elif provider_override is not None and provider_override != self._effective_provider(inst.get("provider")):
                requested_model = None
            else:
                requested_model = inst.get("model")
            targets = await self._resolve_route(requested_provider, requested_model)
        session_id, run_id = self._new_session_and_run(
            inst, None, prompt, requested_provider, requested_model
        )
        await self._notify_state()
        return self._queued_response(
            instance_name, session_id, run_id, requested_provider, requested_model, targets
        )

    async def rpc_run_send(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        session_id = self._require_string(params, "session", "session").strip()
        prompt = self._require_string(params, "prompt", "prompt")
        model_override = self._optional_model(params)
        provider_override = self._optional_provider(params)
        session = self.db.get_session(session_id)
        if session is None:
            raise RpcError(f"session '{session_id}' not found", EXIT_NOT_FOUND, "not_found")
        inst = self.db.get_instance(session["instance"])
        if inst is None:
            raise RpcError(
                f"instance '{session['instance']}' no longer exists; create it again before sending",
                EXIT_ERROR,
                "instance_missing",
            )
        now = time.time()
        agent = self._instance_agent(inst)
        if agent == "freehive":
            session_provider_hint = self._effective_provider(session.get("provider"))
            if provider_override in NON_FREEHIVE_AGENTS:
                agent = provider_override
            elif provider_override is None and session_provider_hint in NON_FREEHIVE_AGENTS:
                agent = session_provider_hint
        if agent != "freehive":
            if provider_override is not None and provider_override != agent:
                raise RpcError(f"--provider is not used with the {agent} agent", EXIT_USAGE, "invalid_params")
            if model_override is not None and not agent_allows_model(agent):
                raise RpcError(f"--model is not used with the {agent} agent", EXIT_USAGE, "invalid_params")
            requested_provider = agent
            if agent_allows_model(agent):
                if model_override is not None:
                    requested_model = model_override
                else:
                    requested_model = session.get("model") or inst.get("model")
            else:
                requested_model = None
            targets = [self._agent_target(agent, requested_model)]
            if requested_provider != session.get("provider") or requested_model != session.get("model"):
                self.db.update_session_route(session_id, requested_provider, requested_model, now)
            _, run_id = self._new_session_and_run(
                inst, session, prompt, requested_provider, requested_model, now=now
            )
        else:
            session_provider = self._effective_provider(session.get("provider"))
            session_model = session.get("model")
            if provider_override is not None:
                requested_provider = provider_override
                if model_override is not None:
                    requested_model = model_override
                elif provider_override != session_provider:
                    requested_model = None
                else:
                    requested_model = session_model
            else:
                requested_provider = session_provider
                requested_model = model_override if model_override is not None else session_model
            targets = await self._resolve_route(requested_provider, requested_model)
            if requested_provider != session_provider or requested_model != session_model:
                self.db.update_session_route(session_id, requested_provider, requested_model, now)
            _, run_id = self._new_session_and_run(
                inst, session, prompt, requested_provider, requested_model, now=now
            )
        await self._notify_state()
        return self._queued_response(
            inst["name"], session_id, run_id, requested_provider, requested_model, targets
        )

    async def rpc_run_cancel(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        run_id = self._require_string(params, "run", "run").strip()
        run = self.db.get_run(run_id)
        if run is None:
            raise RpcError(f"run '{run_id}' not found", EXIT_NOT_FOUND, "not_found")
        status = run["status"]
        if status == QUEUED:
            now = time.time()
            error = "Cancelled before start."
            self.db.update_run(
                run_id,
                status=CANCELLED,
                finished_at=now,
                elapsed_ms=0,
                error=error,
                last_activity_at=now,
                last_activity="cancelled",
            )
            self._record_event(
                run["session_id"],
                run_id,
                "run_finished",
                {"status": CANCELLED, "error": error, "elapsed_ms": 0},
                ts=now,
            )
            self._notify_run_finished(
                run_id=run_id,
                session_id=run["session_id"],
                instance=run["instance"],
                prompt=run["prompt"],
                status=CANCELLED,
                error=error,
                elapsed_ms=0,
                provider=run.get("resolved_provider") or run.get("provider"),
                model=run.get("resolved_model") or run.get("model"),
                ts=now,
            )
            await self._notify_state()
            return {"run_id": run_id, "status": CANCELLED, "error": error}
        if status in ACTIVE_STATUSES:
            state = self.active.get(run_id)
            if state is not None:
                await self._initiate_cancel(state, reason=None)
                with suppress(asyncio.TimeoutError, TimeoutError):
                    await asyncio.wait_for(state.done.wait(), timeout=6.0)
            else:
                now = time.time()
                self.db.update_run(
                    run_id,
                    status=CANCELLED,
                    finished_at=now,
                    error="Run cancelled by user.",
                    last_activity_at=now,
                    last_activity="cancelled",
                )
                self._record_event(
                    run["session_id"],
                    run_id,
                    "run_finished",
                    {"status": CANCELLED, "error": "Run cancelled by user."},
                    ts=now,
                )
                self._notify_run_finished(
                    run_id=run_id,
                    session_id=run["session_id"],
                    instance=run["instance"],
                    prompt=run["prompt"],
                    status=CANCELLED,
                    error="Run cancelled by user.",
                    provider=run.get("resolved_provider") or run.get("provider"),
                    model=run.get("resolved_model") or run.get("model"),
                    ts=now,
                )
                await self._notify_state()
            current = self.db.get_run(run_id) or run
            return {"run_id": run_id, "status": current["status"], "error": current.get("error")}
        if status == CANCELLED:
            return {"run_id": run_id, "status": CANCELLED, "error": run.get("error")}
        raise RpcError(f"run '{run_id}' already finished with status {status}", EXIT_ERROR, "already_finished")

    async def rpc_run_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        limit = params.get("limit") or 20
        try:
            limit = max(1, min(200, int(limit)))
        except (TypeError, ValueError):
            limit = 20
        now = time.time()
        return {"runs": [self.run_view(r, now) for r in self.db.recent_runs(limit)]}

    # -- RPC: status -------------------------------------------------------

    async def rpc_status_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        ident = params.get("id")
        now = time.time()
        if ident is not None and str(ident).strip():
            ident = str(ident).strip()
            run = self.db.get_run(ident)
            if run is not None:
                view = self.run_view(run, now)
                view["answer"] = run.get("answer")
                view["type"] = "run"
                return view
            session = self.db.get_session(ident)
            if session is not None:
                runs = self.db.runs_for_session(ident)
                return {
                    "type": "session",
                    "id": session["id"],
                    "instance": session["instance"],
                    "provider": self._effective_provider(session.get("provider")),
                    "model": session.get("model"),
                    "created_at": iso_time(session.get("created_at")),
                    "updated_at": iso_time(session.get("updated_at")),
                    "has_state": bool(session.get("run_state")),
                    "runs": [self.run_view(r, now) for r in runs],
                    "pending_approvals": [
                        approval_view(a) for a in self.db.pending_approvals_for_session(ident)
                    ],
                }
            inst = self.db.get_instance(ident)
            if inst is not None:
                active = [r for r in self.db.runs_in_status(ACTIVE_STATUSES) if r["instance"] == ident]
                queued = [r for r in self.db.queued_runs() if r["instance"] == ident]
                return {
                    "type": "instance",
                    "name": inst["name"],
                    "dir": inst["dir"],
                    "agent": self._instance_agent(inst),
                    "provider": self._instance_provider(inst),
                    "model": inst.get("model"),
                    "created_at": iso_time(inst.get("created_at")),
                    "active_runs": [self.run_view(r, now) for r in active],
                    "queued_runs": [self.run_view(r, now) for r in queued],
                    "recent_runs": [self.run_view(r, now) for r in self.db.runs_for_instance(ident, limit=10)],
                }
            raise RpcError(f"no run, session or instance with id '{ident}'", EXIT_NOT_FOUND, "not_found")

        instances = []
        for inst in self.db.list_instances():
            active = [r for r in self.db.runs_in_status(ACTIVE_STATUSES) if r["instance"] == inst["name"]]
            queued = [r for r in self.db.queued_runs() if r["instance"] == inst["name"]]
            instances.append(
                {
                    "name": inst["name"],
                    "dir": inst["dir"],
                    "agent": self._instance_agent(inst),
                    "provider": self._instance_provider(inst),
                    "model": inst.get("model"),
                    "created_at": iso_time(inst.get("created_at")),
                    "active_run": self.run_view(active[0], now) if active else None,
                    "active_runs": [self.run_view(r, now) for r in active],
                    "queued": len(queued),
                }
            )
        return {
            "type": "overview",
            "service": self._service_info(),
            "instances": instances,
            "pending_approvals": [approval_view(a) for a in self.db.pending_approvals()],
            "recent_runs": [self.run_view(r, now) for r in self.db.recent_runs(10)],
        }

    # -- RPC: logs / result / wait -----------------------------------------

    async def rpc_logs_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        session_id = self._require_string(params, "session", "session").strip()
        if self.db.get_session(session_id) is None:
            raise RpcError(f"session '{session_id}' not found", EXIT_NOT_FOUND, "not_found")
        follow = bool(params.get("follow"))
        after = params.get("after") or 0
        try:
            after_seq = int(after)
        except (TypeError, ValueError):
            after_seq = 0
        if not follow:
            events = self.db.events_for_session(session_id, after_seq)
            return {"session_id": session_id, "events": events}

        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
        self.session_subs.setdefault(session_id, set()).add(queue)
        streamed = 0
        last_seq = after_seq
        try:
            for ev in self.db.events_for_session(session_id, after_seq):
                last_seq = ev["seq"]
                streamed += 1
                await conn.notify("stream", ev)

            idle_checks = 0
            while True:
                drained = False
                while not queue.empty():
                    ev = queue.get_nowait()
                    if ev["seq"] <= last_seq:
                        continue
                    last_seq = ev["seq"]
                    streamed += 1
                    await conn.notify("stream", ev)
                    drained = True
                if self.db.session_active_count(session_id) == 0:
                    await asyncio.sleep(0.02)
                    if queue.empty() and self.db.session_active_count(session_id) == 0 and not drained:
                        idle_checks += 1
                        if idle_checks >= 2:
                            break
                        continue
                    if not queue.empty() or self.db.session_active_count(session_id) > 0:
                        idle_checks = 0
                        continue
                else:
                    idle_checks = 0
                try:
                    ev = await asyncio.wait_for(queue.get(), timeout=1.0)
                except (asyncio.TimeoutError, TimeoutError):
                    if self.shutting_down:
                        break
                    continue
                if ev["seq"] <= last_seq:
                    continue
                last_seq = ev["seq"]
                streamed += 1
                await conn.notify("stream", ev)
            return {"session_id": session_id, "events": streamed, "followed": True, "last_seq": last_seq}
        finally:
            subs = self.session_subs.get(session_id)
            if subs is not None:
                subs.discard(queue)
                if not subs:
                    self.session_subs.pop(session_id, None)

    async def rpc_result_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        run_id = self._require_string(params, "run", "run").strip()
        run = self.db.get_run(run_id)
        if run is None:
            raise RpcError(f"run '{run_id}' not found", EXIT_NOT_FOUND, "not_found")
        status = run["status"]
        requested_provider = run.get("provider") or self.cfg["default_provider"]
        base = {
            "run_id": run_id,
            "session_id": run["session_id"],
            "instance": run["instance"],
            "status": status,
            "provider": run.get("resolved_provider") or requested_provider,
            "model": run.get("resolved_model") or run.get("model"),
            "provider_requested": requested_provider,
            "model_requested": run.get("model"),
            "changed_files": json.loads(run.get("changed_files") or "[]"),
            "error": run.get("error"),
            "answer": run.get("answer") or "",
        }
        if status == SUCCEEDED:
            return base
        if status in (FAILED, CANCELLED, INTERRUPTED):
            raise RpcError(
                run.get("error") or f"run {status}",
                EXIT_RUN_FAILED,
                "run_failed",
                base,
            )
        raise RpcError(
            f"run '{run_id}' is not finished (status: {status})",
            EXIT_ERROR,
            "not_finished",
            {"run_id": run_id, "status": status, "session_id": run["session_id"]},
        )

    async def rpc_wait_run(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        run_id = self._require_string(params, "run", "run").strip()
        timeout = params.get("timeout")
        deadline: float | None = None
        if timeout is not None:
            try:
                timeout = float(timeout)
            except (TypeError, ValueError) as exc:
                raise RpcError("--timeout must be a number of seconds", EXIT_USAGE, "invalid_params") from exc
            if timeout < 0:
                raise RpcError("--timeout must not be negative", EXIT_USAGE, "invalid_params")
            deadline = asyncio.get_running_loop().time() + timeout

        while True:
            run = self.db.get_run(run_id)
            if run is None:
                raise RpcError(f"run '{run_id}' not found", EXIT_NOT_FOUND, "not_found")
            status = run["status"]
            requested_provider = run.get("provider") or self.cfg["default_provider"]
            if status in TERMINAL_STATUSES:
                return {
                    "run_id": run_id,
                    "session_id": run["session_id"],
                    "instance": run["instance"],
                    "status": status,
                    "provider": run.get("resolved_provider") or requested_provider,
                    "model": run.get("resolved_model") or run.get("model"),
                    "error": run.get("error"),
                    "exit_code": EXIT_OK if status == SUCCEEDED else EXIT_RUN_FAILED,
                }
            if status == WAITING_INPUT:
                pending = self.db.pending_approvals_for_run(run_id)
                approval = approval_view(pending[0]) if pending else None
                return {
                    "run_id": run_id,
                    "session_id": run["session_id"],
                    "instance": run["instance"],
                    "status": status,
                    "approval": approval,
                    "exit_code": EXIT_INPUT_REQUIRED,
                }
            loop = asyncio.get_running_loop()
            remaining: float | None = None
            if deadline is not None:
                remaining = deadline - loop.time()
                if remaining <= 0:
                    raise RpcError(
                        f"timed out waiting for run '{run_id}' (status: {status})",
                        EXIT_TIMEOUT,
                        "timeout",
                        {"run_id": run_id, "status": status},
                    )
            try:
                async with self.cond:
                    wait_for = 1.0 if remaining is None else min(remaining, 1.0)
                    await asyncio.wait_for(self.cond.wait(), timeout=wait_for)
            except (asyncio.TimeoutError, TimeoutError):
                pass

    # -- RPC: approvals ----------------------------------------------------

    async def _resolve_approval_request(
        self,
        req_id: str,
        approved: bool,
        *,
        expired: bool = False,
        soft: bool = False,
    ) -> dict[str, Any] | None:
        appr = self.db.get_approval(req_id)
        if appr is None:
            if soft:
                return None
            raise RpcError(f"request '{req_id}' not found", EXIT_NOT_FOUND, "not_found")
        if appr["status"] != "pending":
            if soft:
                return None
            raise RpcError(f"request '{req_id}' is already {appr['status']}", EXIT_ERROR, "already_decided")
        state = self.active.get(appr["run_id"])
        now = time.time()
        new_status = "approved" if approved else "denied"
        project_future = self.project_approvals.pop(req_id, None)
        if project_future is not None and not project_future.done():
            self.db.update_approval(req_id, new_status, now)
            project_future.set_result(bool(approved))
            if expired:
                self._add_notification(
                    "approval_expired",
                    "Approval expired",
                    f"{appr.get('kind') or 'approval'}: {appr.get('summary') or req_id} expired and was denied.",
                    level="warning",
                    route="approvals",
                    ref=req_id,
                    ts=now,
                )
            await self._notify_state()
            return {"id": req_id, "run_id": appr["run_id"], "status": new_status, "expired": expired}
        if state is None or req_id not in state.pending:
            self.db.update_approval(req_id, new_status, now)
            if soft:
                return None
            raise RpcError(f"run '{appr['run_id']}' is no longer active", EXIT_ERROR, "run_inactive")

        state.pending.pop(req_id, None)
        self.db.update_approval(req_id, new_status, now)
        with suppress(Exception):
            if state.bridge is not None:
                state.bridge.send({"type": "approval_response", "id": req_id, "approved": approved})
        self._record_event(
            state.session_id,
            state.run_id,
            "approval_resolved",
            {"id": req_id, "status": new_status, "expired": expired},
            ts=now,
        )
        if expired:
            self._add_notification(
                "approval_expired",
                "Approval expired",
                f"{appr.get('kind') or 'approval'}: {appr.get('summary') or req_id} expired and was denied.",
                level="warning",
                route="approvals",
                ref=req_id,
                ts=now,
            )
        self.db.update_run(
            state.run_id,
            last_activity_at=now,
            last_activity=f"approval {new_status}" + (" (expired)" if expired else ""),
        )
        if not state.pending and state.waiting_since is not None:
            state.wait_seconds += max(0.0, now - state.waiting_since)
            state.waiting_since = None
            self.db.update_run(
                state.run_id,
                status=RUNNING,
                waiting_since=None,
                wait_seconds=state.wait_seconds,
            )
        await self._notify_state()
        return {"id": req_id, "run_id": appr["run_id"], "status": new_status, "expired": expired}

    async def rpc_approve_request(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        req_id = self._require_string(params, "request", "request").strip()
        result = await self._resolve_approval_request(req_id, True)
        assert result is not None
        return result

    async def rpc_deny_request(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        req_id = self._require_string(params, "request", "request").strip()
        result = await self._resolve_approval_request(req_id, False)
        assert result is not None
        return result

    # -- RPC: models / subagents / delegation ------------------------------

    async def rpc_models_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = params.get("provider")
        if provider is not None and (not isinstance(provider, str) or not provider.strip()):
            raise RpcError("--provider must be a provider id", EXIT_USAGE, "invalid_params")
        requested = str(provider).strip().lower() if isinstance(provider, str) else None
        if requested == "auto":
            requested = None
        if requested and is_agentic_provider(requested):
            view = self._agentic_provider_view(requested)
            return {
                "default_provider": self.cfg.get("default_provider") or DEFAULT_PROVIDER,
                "models": [self._agentic_model_entry(view)],
                "providers": [view],
                "warnings": list(self.registry.warnings),
            }
        refresh = bool(params.get("refresh"))
        try:
            result = await asyncio.to_thread(
                self.registry.list_models,
                requested,
                refresh=refresh,
                timeout=min(6.0, float(self.cfg["provider_timeout"])),
            )
        except ProviderError as exc:
            raise self._provider_rpc_error(exc) from exc
        if requested is None:
            for pid in AGENTIC_PROVIDERS:
                view = self._agentic_provider_view(pid)
                result["providers"].append(view)
                result["models"].append(self._agentic_model_entry(view))
        return result

    async def rpc_subagents_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        try:
            targets = await self._resolve_route("auto", None)
        except RpcError as exc:
            if exc.kind == "no_provider":
                targets = []
            else:
                raise
        roles = [
            {
                "name": name,
                "description": info["description"],
                "default": name == DEFAULT_ROLE,
            }
            for name, info in SUBAGENT_ROLES.items()
        ]
        public = []
        seen_targets: set[tuple[str, str]] = set()
        for target in targets:
            key = (target["provider"], target["model"])
            if key in seen_targets:
                continue
            seen_targets.add(key)
            item = public_target(target)
            item["preferred"] = not public
            public.append(item)
        enabled = sum(
            1 for pid in self.registry.order if (self.registry.get(pid) or {}).get("enabled")
        )
        return {
            "roles": roles,
            "default_role": DEFAULT_ROLE,
            "targets": public,
            "providers_enabled": enabled,
            "warnings": list(self.registry.warnings),
            "agents": self._agent_status_list(),
        }

    @contextlib.asynccontextmanager
    async def _delegate_slot(self, limit_concurrency: bool = True):
        if not limit_concurrency:
            yield
            return
        if self.delegate_sem is None:
            self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
        async with self.delegate_sem:
            yield

    def _bump_delegate_provider(self, provider_id: str, ok: bool) -> None:
        by_provider = self.delegate_stats.setdefault("by_provider", {})
        entry = by_provider.setdefault(provider_id, {"attempts": 0, "successes": 0, "failures": 0})
        entry["attempts"] = int(entry.get("attempts") or 0) + 1
        if ok:
            entry["successes"] = int(entry.get("successes") or 0) + 1
        else:
            entry["failures"] = int(entry.get("failures") or 0) + 1

    async def rpc_delegate_run(
        self,
        params: dict[str, Any],
        conn: Connection,
        *,
        limit_concurrency: bool = True,
        on_target: Any = None,
    ) -> dict[str, Any]:
        prompt = self._require_string(params, "prompt", "prompt")
        role_raw = params.get("role") or DEFAULT_ROLE
        if not isinstance(role_raw, str) or not role_raw.strip():
            raise RpcError("--role must be a role name", EXIT_USAGE, "invalid_params")
        role_name = role_raw.strip().lower()
        if role_name not in SUBAGENT_ROLES:
            raise RpcError(
                f"Unknown subagent role '{role_name}'.",
                EXIT_USAGE,
                "invalid_role",
                {"available": list(SUBAGENT_ROLES)},
            )
        extra_system = params.get("system")
        if extra_system is not None and not isinstance(extra_system, str):
            raise RpcError("--system must be text", EXIT_USAGE, "invalid_params")
        extra_system = (extra_system or "").strip()
        total_timeout: float | None
        if "timeout" in params and params["timeout"] is None:
            total_timeout = None
        else:
            timeout_raw = params.get("timeout")
            if timeout_raw is not None:
                try:
                    total_timeout = float(timeout_raw)
                except (TypeError, ValueError) as exc:
                    raise RpcError("--timeout must be a number of seconds", EXIT_USAGE, "invalid_params") from exc
                if total_timeout <= 0:
                    raise RpcError("--timeout must be greater than zero", EXIT_USAGE, "invalid_params")
            else:
                total_timeout = float(self.cfg["delegate_timeout"])
        provider_override = self._optional_provider(params)
        model_override = self._optional_model(params)
        agent_raw = params.get("agent")
        agent = "freehive"
        if agent_raw is not None:
            if not isinstance(agent_raw, str) or agent_raw.strip().lower() not in AGENT_IDS:
                raise RpcError(
                    "--agent must be one of: " + ", ".join(AGENT_IDS),
                    EXIT_USAGE,
                    "invalid_params",
                )
            agent = agent_raw.strip().lower()
        if provider_override in NON_FREEHIVE_AGENTS:
            if agent != "freehive" and agent != provider_override:
                raise RpcError(
                    f"--provider {provider_override} conflicts with --agent {agent}",
                    EXIT_USAGE,
                    "invalid_params",
                )
            agent = provider_override
        if agent != "freehive":
            if provider_override is not None and provider_override != agent:
                raise RpcError(f"--provider is not used with --agent {agent}", EXIT_USAGE, "invalid_params")
            if model_override is not None and not agent_allows_model(agent):
                raise RpcError(f"--model is not used with the {agent} agent", EXIT_USAGE, "invalid_params")
            cwd_param = params.get("cwd")
            if cwd_param is not None and (not isinstance(cwd_param, str) or not cwd_param.strip()):
                raise RpcError("--cwd must be a directory path", EXIT_USAGE, "invalid_params")
            if agent == "freebuff-tui":
                if on_target is not None:
                    on_target({"provider": "freebuff-tui", "model": "freebuff-tui"})
                return await self._tui_delegate(
                    prompt,
                    role_name=role_name,
                    total_timeout=total_timeout,
                    cwd=cwd_param,
                    limit_concurrency=limit_concurrency,
                    extra_system=extra_system,
                )
            if on_target is not None:
                on_target({"provider": agent, "model": model_override or agent})
            return await self._external_delegate(
                agent,
                prompt,
                role_name=role_name,
                total_timeout=total_timeout,
                cwd=cwd_param,
                model=model_override,
                limit_concurrency=limit_concurrency,
                extra_system=extra_system,
            )
        targets = await self._resolve_route(provider_override, model_override, role=role_name)
        system_prompt = SUBAGENT_ROLES[role_name]["prompt"]
        if extra_system:
            system_prompt += "\n\nAdditional caller instructions:\n" + extra_system

        loop = asyncio.get_running_loop()
        run_started = time.time()
        attempts: list[dict[str, Any]] = []
        last_error: str | None = None
        last_hint: str | None = None
        stats = self.delegate_stats
        timed_out = False
        provider_timeout = float(self.cfg["provider_timeout"])

        async with self._delegate_slot(limit_concurrency):
            stats["total"] = int(stats.get("total") or 0) + 1
            deadline = None if total_timeout is None else loop.time() + total_timeout
            for idx, target in enumerate(targets):
                if deadline is None:
                    call_timeout: float | None = (
                        None if target.get("provider") == "freebuff" else provider_timeout
                    )
                else:
                    remaining = deadline - loop.time()
                    if remaining <= 0.02:
                        timed_out = True
                        break
                    call_timeout = min(provider_timeout, remaining)
                attempt_started = time.time()
                if on_target is not None:
                    on_target(
                        {
                            "provider": target.get("provider"),
                            "model": target.get("model"),
                            "account": target.get("account"),
                        }
                    )
                messages = [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": prompt},
                ]
                try:
                    result = await asyncio.to_thread(chat_completion, target, messages, call_timeout)
                except ModelCallError as exc:
                    elapsed_ms = int(max(0.0, time.time() - attempt_started) * 1000)
                    attempt: dict[str, Any] = {
                        "provider": target["provider"],
                        "model": target["model"],
                        "status": "failed",
                        "error_type": exc.kind,
                        "error": exc.message,
                        "elapsed_ms": elapsed_ms,
                    }
                    if target.get("account"):
                        attempt["account"] = target["account"]
                    if exc.hint:
                        attempt["hint"] = exc.hint
                    rate_limit = getattr(exc, "rate_limit", None)
                    if rate_limit:
                        attempt["rate_limit"] = rate_limit
                        self._record_provider_limits(
                            target["provider"],
                            target["model"],
                            rate_limit,
                            status=exc.status,
                            source="delegate",
                            account=target.get("account"),
                        )
                    attempts.append(attempt)
                    last_error = exc.message
                    last_hint = exc.hint
                    self._record_provider_failure(
                        target["provider"],
                        kind=exc.kind,
                        message=exc.message,
                        model=target["model"],
                        retry_after=exc.retry_after,
                        account=target.get("account"),
                    )
                    self._bump_delegate_provider(target["provider"], False)
                    if deadline is not None and loop.time() >= deadline - 0.02:
                        if idx + 1 < len(targets) or exc.kind == "timeout":
                            timed_out = True
                            break
                    continue
                except Exception as exc:  # defensive
                    elapsed_ms = int(max(0.0, time.time() - attempt_started) * 1000)
                    message = f"Provider '{target['provider']}' call failed: {exc}"
                    internal_attempt: dict[str, Any] = {
                        "provider": target["provider"],
                        "model": target["model"],
                        "status": "failed",
                        "error_type": "internal",
                        "error": message,
                        "elapsed_ms": elapsed_ms,
                    }
                    if target.get("account"):
                        internal_attempt["account"] = target["account"]
                    attempts.append(internal_attempt)
                    last_error = message
                    self._record_provider_failure(
                        target["provider"],
                        kind="provider_error",
                        message=message,
                        model=target["model"],
                        account=target.get("account"),
                    )
                    self._bump_delegate_provider(target["provider"], False)
                    continue

                elapsed_ms = int(max(0.0, time.time() - attempt_started) * 1000)
                succeeded_attempt: dict[str, Any] = {
                    "provider": target["provider"],
                    "model": target["model"],
                    "status": "succeeded",
                    "elapsed_ms": elapsed_ms,
                }
                if target.get("account"):
                    succeeded_attempt["account"] = target["account"]
                attempts.append(succeeded_attempt)
                self._record_provider_success(
                    target["provider"], target["model"], account=target.get("account")
                )
                self._record_provider_limits(
                    target["provider"],
                    target["model"],
                    result.get("rate_limit"),
                    status=200,
                    source="delegate",
                    account=target.get("account"),
                )
                self._bump_delegate_provider(target["provider"], True)
                stats["succeeded"] = int(stats.get("succeeded") or 0) + 1
                return {
                    "status": SUCCEEDED,
                    "role": role_name,
                    "provider": target["provider"],
                    "model": target["model"],
                    "account": target.get("account"),
                    "answer": result["content"],
                    "finish_reason": result.get("finish_reason"),
                    "usage": result.get("usage"),
                    "rate_limit": result.get("rate_limit"),
                    "attempts": attempts,
                    "elapsed_ms": int(max(0.0, time.time() - run_started) * 1000),
                }

            data: dict[str, Any] = {"role": role_name, "attempts": attempts, "timed_out": timed_out}
            if last_hint:
                data["hint"] = last_hint
            if timed_out:
                stats["timed_out"] = int(stats.get("timed_out") or 0) + 1
                message = (
                    f"Delegation timed out after {total_timeout:g}s."
                    if total_timeout is not None
                    else "Delegation timed out."
                )
                if last_error:
                    message += f" Last error: {last_error}"
                raise RpcError(message, EXIT_TIMEOUT, "timeout", data)
            stats["failed"] = int(stats.get("failed") or 0) + 1
            message = "All subagent targets failed."
            if last_error:
                message += f" Last error: {last_error}"
            raise RpcError(message, EXIT_RUN_FAILED, "delegate_failed", data)

    @staticmethod
    def _external_role_prompt(role_name: str) -> str:
        """Role prompt for coding agents that can edit files in their workspace."""
        prompt = SUBAGENT_ROLES[role_name]["prompt"]
        return prompt.replace(
            "You cannot edit the caller's files directly.",
            "You have file tools for the workspace folder. Edit the files in the workspace "
            "directly when the task asks for changes.",
        )

    async def _tui_delegate(
        self,
        prompt: str,
        *,
        role_name: str,
        total_timeout: float | None,
        cwd: str | None = None,
        limit_concurrency: bool = True,
        extra_system: str | None = None,
    ) -> dict[str, Any]:
        """Run one prompt through the Freebuff TUI as a one-shot subagent."""
        temp_dir: str | None = None
        if cwd:
            work_dir = os.path.realpath(os.path.expanduser(cwd.strip()))
            if not os.path.isdir(work_dir):
                raise RpcError(
                    f"workspace directory does not exist: {work_dir}", EXIT_USAGE, "invalid_params"
                )
        else:
            root = data_dir() / "tui-delegate"
            root.mkdir(parents=True, exist_ok=True, mode=0o700)
            with suppress(OSError):
                os.chmod(root, 0o700)
            temp_dir = tempfile.mkdtemp(prefix="del-", dir=str(root))
            work_dir = temp_dir
        stats = self.delegate_stats
        role_prompt = self._external_role_prompt(role_name)
        prompt_parts = [f"[Act as a {role_name} subagent. {role_prompt}]"]
        if isinstance(extra_system, str) and extra_system.strip():
            prompt_parts.append(extra_system.strip())
        prompt_parts.append(prompt)
        composed = "\n\n".join(prompt_parts)
        started = time.time()
        attempts: list[dict[str, Any]] = []
        rows = self._tui_dim("FH_TUI_ROWS", DEFAULT_ROWS, MIN_ROWS, MAX_ROWS)
        cols = self._tui_dim("FH_TUI_COLS", DEFAULT_COLS, MIN_COLS, MAX_COLS)
        async with self._delegate_slot(limit_concurrency):
            stats["total"] = int(stats.get("total") or 0) + 1
            try:
                task = FreebuffTuiTask(
                    self.tui,
                    cwd=work_dir,
                    prompt=composed,
                    rows=rows,
                    cols=cols,
                    name=f"Delegate {role_name}",
                    origin="delegate",
                    log=self.log,
                )
                try:
                    res = await task.run(timeout=total_timeout)
                except asyncio.CancelledError:
                    with suppress(Exception):
                        await task.cancel()
                    raise
            finally:
                if temp_dir:
                    shutil.rmtree(temp_dir, ignore_errors=True)
        elapsed_ms = int((time.time() - started) * 1000)
        status_value = str(res.get("status") or "failed")
        progress_lines: list[str] = []
        messages = res.get("messages")
        if isinstance(messages, list):
            for msg in messages:
                if not isinstance(msg, dict) or msg.get("role") != "assistant":
                    continue
                text = str(msg.get("text") or "").strip()
                if text and not FreebuffTuiTask._is_failure_text(text):
                    progress_lines.append("agent: " + preview(text, 600))
        progress_lines.extend(tool_call_progress(res.get("tools")))
        failure_context = {
            "progress": join_progress(progress_lines),
            "changed_files": [
                str(item)
                for item in (res.get("changed_files") or [])
                if isinstance(item, str) and item
            ],
        }
        attempt: dict[str, Any] = {
            "provider": "freebuff-tui",
            "model": "freebuff-tui",
            "status": "succeeded" if status_value == "succeeded" else "failed",
            "elapsed_ms": elapsed_ms,
        }
        if status_value != "succeeded":
            attempt["error_type"] = "timeout" if status_value == "timeout" else "tui_error"
            attempt["error"] = res.get("error")
        attempts.append(attempt)
        if status_value == "succeeded":
            stats["succeeded"] = int(stats.get("succeeded") or 0) + 1
            self._bump_delegate_provider("freebuff-tui", True)
            return {
                "status": SUCCEEDED,
                "role": role_name,
                "provider": "freebuff-tui",
                "model": "freebuff-tui",
                "answer": res.get("answer") or "",
                "finish_reason": "stop",
                "usage": None,
                "rate_limit": None,
                "attempts": attempts,
                "elapsed_ms": elapsed_ms,
                "tui_session_id": res.get("tui_id"),
                "changed_files": res.get("changed_files") or [],
            }
        self._bump_delegate_provider("freebuff-tui", False)
        data: dict[str, Any] = {
            "role": role_name,
            "attempts": attempts,
            "timed_out": status_value == "timeout",
            "context": failure_context,
        }
        if status_value == "timeout":
            stats["timed_out"] = int(stats.get("timed_out") or 0) + 1
            message = (
                f"Delegation timed out after {total_timeout:g}s."
                if total_timeout is not None
                else "Delegation timed out."
            )
            if res.get("error"):
                message += f" {res['error']}"
            raise RpcError(message, EXIT_TIMEOUT, "timeout", data)
        stats["failed"] = int(stats.get("failed") or 0) + 1
        message = "Freebuff TUI delegation failed."
        if res.get("error"):
            message += f" {res['error']}"
        raise RpcError(message, EXIT_RUN_FAILED, "delegate_failed", data)

    async def _external_delegate(
        self,
        agent: str,
        prompt: str,
        *,
        role_name: str,
        total_timeout: float | None,
        cwd: str | None = None,
        model: str | None = None,
        limit_concurrency: bool = True,
        extra_system: str | None = None,
    ) -> dict[str, Any]:
        """Run one prompt through an external headless CLI agent as a subagent."""
        label = agent_label(agent)
        temp_dir: str | None = None
        if cwd:
            work_dir = os.path.realpath(os.path.expanduser(cwd.strip()))
            if not os.path.isdir(work_dir):
                raise RpcError(
                    f"workspace directory does not exist: {work_dir}", EXIT_USAGE, "invalid_params"
                )
        else:
            root = data_dir() / "agent-delegate"
            root.mkdir(parents=True, exist_ok=True, mode=0o700)
            with suppress(OSError):
                os.chmod(root, 0o700)
            temp_dir = tempfile.mkdtemp(prefix=f"{agent}-", dir=str(root))
            work_dir = temp_dir
        stats = self.delegate_stats
        role_prompt = self._external_role_prompt(role_name)
        prompt_parts = [f"[Act as a {role_name} subagent. {role_prompt}]"]
        if isinstance(extra_system, str) and extra_system.strip():
            prompt_parts.append(extra_system.strip())
        prompt_parts.append(prompt)
        composed = "\n\n".join(prompt_parts)
        started = time.time()
        attempts: list[dict[str, Any]] = []
        async with self._delegate_slot(limit_concurrency):
            stats["total"] = int(stats.get("total") or 0) + 1
            try:
                env, _secrets = agent_env(agent, self.registry)
                task = CliAgentTask(
                    agent,
                    cwd=work_dir,
                    prompt=composed,
                    model=model,
                    env=env,
                    log=self.log,
                )
                try:
                    res = await task.run(timeout=total_timeout)
                except asyncio.CancelledError:
                    with suppress(Exception):
                        await task.cancel()
                    raise
            finally:
                if temp_dir:
                    shutil.rmtree(temp_dir, ignore_errors=True)
        elapsed_ms = int((time.time() - started) * 1000)
        status_value = str(res.get("status") or "failed")
        model_value = str(res.get("model") or model or agent)
        progress_lines = tool_call_progress(res.get("tools"))
        partial = res.get("partial")
        if isinstance(partial, str) and partial.strip():
            progress_lines.append("agent output: " + preview(partial.strip(), 600))
        failure_context = {
            "progress": join_progress(progress_lines),
            "changed_files": [
                str(item)
                for item in (res.get("changed_files") or [])
                if isinstance(item, str) and item
            ],
        }
        attempt: dict[str, Any] = {
            "provider": agent,
            "model": model_value,
            "status": "succeeded" if status_value == "succeeded" else "failed",
            "elapsed_ms": elapsed_ms,
        }
        if status_value != "succeeded":
            attempt["error_type"] = "timeout" if status_value == "timeout" else "agent_error"
            attempt["error"] = res.get("error")
        attempts.append(attempt)
        if status_value == "succeeded":
            stats["succeeded"] = int(stats.get("succeeded") or 0) + 1
            self._bump_delegate_provider(agent, True)
            return {
                "status": SUCCEEDED,
                "role": role_name,
                "provider": agent,
                "model": model_value,
                "answer": res.get("answer") or "",
                "finish_reason": "stop",
                "usage": res.get("usage"),
                "rate_limit": None,
                "attempts": attempts,
                "elapsed_ms": elapsed_ms,
                "changed_files": res.get("changed_files") or [],
            }
        self._bump_delegate_provider(agent, False)
        data: dict[str, Any] = {
            "role": role_name,
            "attempts": attempts,
            "timed_out": status_value == "timeout",
            "context": failure_context,
        }
        if status_value == "timeout":
            stats["timed_out"] = int(stats.get("timed_out") or 0) + 1
            message = (
                f"Delegation timed out after {total_timeout:g}s."
                if total_timeout is not None
                else "Delegation timed out."
            )
            if res.get("error"):
                message += f" {res['error']}"
            raise RpcError(message, EXIT_TIMEOUT, "timeout", data)
        stats["failed"] = int(stats.get("failed") or 0) + 1
        message = f"{label} delegation failed."
        if res.get("error"):
            message += f" {res['error']}"
        raise RpcError(message, EXIT_RUN_FAILED, "delegate_failed", data)

    # -- RPC: sessions -----------------------------------------------------

    async def rpc_session_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        instance = params.get("instance")
        if instance is not None and (not isinstance(instance, str) or not instance.strip()):
            raise RpcError("instance must be an instance name", EXIT_USAGE, "invalid_params")
        limit_raw = params.get("limit") or 100
        try:
            limit = max(1, min(500, int(limit_raw)))
        except (TypeError, ValueError):
            limit = 100
        sessions: list[dict[str, Any]] = []
        for row in self.db.list_sessions(instance.strip() if isinstance(instance, str) else None, limit):
            inst = self.db.get_instance(row["instance"])
            runs = self.db.runs_for_session(row["id"])
            counts: dict[str, int] = {}
            for run in runs:
                status_value = str(run.get("status"))
                counts[status_value] = counts.get(status_value, 0) + 1
            last = row.get("last_run")
            agent = self._instance_agent(inst)
            session_provider = (
                agent
                if agent != "freehive"
                else self._effective_provider(row.get("provider"))
            )
            sessions.append(
                {
                    "id": row["id"],
                    "instance": row["instance"],
                    "agent": agent,
                    "provider": session_provider,
                    "model": row.get("model"),
                    "created_at": iso_time(row.get("created_at")),
                    "updated_at": iso_time(row.get("updated_at")),
                    "runs": len(runs),
                    "runs_by_status": counts,
                    "active_runs": [
                        run["id"]
                        for run in runs
                        if run["status"] in ACTIVE_STATUSES or run["status"] == QUEUED
                    ],
                    "has_state": bool(row.get("run_state")),
                    "last_run": (
                        {
                            "id": last["id"],
                            "status": last["status"],
                            "prompt": preview(last.get("prompt"), 120),
                            "answer": preview(last.get("answer"), 160) if last.get("answer") else None,
                            "finished_at": iso_time(last.get("finished_at")),
                        }
                        if last
                        else None
                    ),
                    "last_activity_at": iso_time(last.get("last_activity_at")) if last else None,
                }
            )
        return {"sessions": sessions}

    # -- RPC: usage --------------------------------------------------------

    async def rpc_usage_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._optional_provider(params)
        if provider == "auto":
            provider = None
        if provider and is_agentic_provider(provider):
            views = [self._agentic_provider_view(provider)]
        else:
            self._validate_provider_id(provider)
            views = await asyncio.to_thread(self.registry.all_views, self.provider_health, self.account_health)
            if provider:
                views = [v for v in views if v["id"] == provider]
        provider_stats = [
            {
                "id": v["id"],
                "label": v["label"],
                "status": v["status"],
                "ready": v["ready"],
                "configured": v["configured"],
                "credential_source": v["credential_source"],
                "key_count": int(v.get("key_count") or 0),
                "accounts": copy.deepcopy(v.get("accounts") or []),
                "cooldown_until": v["cooldown_until"],
                "consecutive_failures": v["consecutive_failures"],
                "last_error": v["last_error"],
                "last_error_type": v["last_error_type"],
                "last_error_at": v["last_error_at"],
                "last_success_at": v["last_success_at"],
                "last_model": v["last_model"],
            }
            for v in views
        ]
        active = self.db.runs_in_status(ACTIVE_STATUSES)
        queued = self.db.queued_runs()
        token_summary = self._empty_usage_bucket()
        tokens_by_provider: dict[str, dict[str, Any]] = {}
        tokens_by_model: dict[str, dict[str, Any]] = {}
        for ev in self.db.events_for_type("model_call"):
            data = ev.get("data") if isinstance(ev.get("data"), dict) else {}
            provider = str(data.get("provider") or "unknown") or "unknown"
            model = str(data.get("model") or "") or None
            ok = data.get("ok") is not False and not data.get("error_type")
            elapsed_raw = data.get("elapsed_ms")
            elapsed_ms = (
                int(elapsed_raw)
                if isinstance(elapsed_raw, (int, float)) and not isinstance(elapsed_raw, bool)
                else 0
            )
            call_usage = data.get("usage") if isinstance(data.get("usage"), dict) else None
            self._bump_usage_bucket(token_summary, call_usage, elapsed_ms, ok)
            self._bump_usage_bucket(
                tokens_by_provider.setdefault(provider, self._empty_usage_bucket()),
                call_usage,
                elapsed_ms,
                ok,
            )
            if model:
                self._bump_usage_bucket(
                    tokens_by_model.setdefault(f"{provider}/{model}", self._empty_usage_bucket()),
                    call_usage,
                    elapsed_ms,
                    ok,
                )
        running_tui = sum(1 for session in self.tui.sessions.values() if session.alive)
        return {
            "service": {
                "active_runs": len(active),
                "queued_runs": len(queued),
                "runs_by_status": self.db.run_status_counts(),
            },
            "delegations": copy.deepcopy(self.delegate_stats),
            "providers": provider_stats,
            "tokens": {
                "summary": token_summary,
                "by_provider": tokens_by_provider,
                "by_model": tokens_by_model,
            },
            "agents": {
                "tui_available": self.tui.available(),
                "tui_binary": self.tui.binary,
                "tui_sessions": len(self.tui.sessions),
                "tui_running": running_tui,
            },
            "note": (
                "Local routing statistics and provider health. Run 'fh limits --json' for "
                "provider quotas, captured rate-limit headers and model context/output limits."
            ),
        }

    # -- RPC: model usage limits -------------------------------------------

    async def rpc_limits_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._optional_provider(params)
        if provider == "auto":
            provider = None
        self._validate_provider_id(provider)
        refresh = bool(params.get("refresh"))
        timeout = min(6.0, float(self.cfg["provider_timeout"]))
        try:
            listing = await asyncio.to_thread(
                self.registry.list_models, provider, refresh=refresh, timeout=timeout
            )
        except ProviderError as exc:
            raise self._provider_rpc_error(exc) from exc
        health_views = await asyncio.to_thread(self.registry.all_views, self.provider_health, self.account_health)
        health_by_id = {v["id"]: v for v in health_views}
        quotas: dict[str, Any] = {}
        for pv in listing.get("providers") or []:
            pid = pv["id"]
            registered = self.registry.get(pid) or {}
            if registered.get("quota_path"):
                quotas[pid] = await asyncio.to_thread(
                    self.registry.fetch_quota, pid, refresh=refresh, timeout=timeout
                )
        providers_out: list[dict[str, Any]] = []
        flat_models: list[dict[str, Any]] = []
        for pv in listing.get("providers") or []:
            pid = pv["id"]
            live = self._provider_limits_view(pid)
            health = health_by_id.get(pid) or {}
            models_out: list[dict[str, Any]] = []
            for entry in listing.get("models") or []:
                if entry.get("provider") != pid:
                    continue
                model_id = entry["id"]
                model_limits = dict(entry.get("limits") or {})
                item: dict[str, Any] = {
                    "id": model_id,
                    "default": bool(entry.get("default")),
                    "roles": list(entry.get("roles") or []),
                    "source": entry.get("source"),
                    "available": bool(entry.get("available")),
                    "context_length": model_limits.get("context_length"),
                    "max_output_tokens": model_limits.get("max_output_tokens"),
                    "limits": model_limits,
                    "rate_limit": live["by_model"].get(model_id),
                }
                if entry.get("rate"):
                    item["rate"] = entry["rate"]
                models_out.append(item)
                flat_item = {
                    "provider": pid,
                    "id": model_id,
                    "default": item["default"],
                    "available": item["available"],
                    "context_length": item["context_length"],
                    "max_output_tokens": item["max_output_tokens"],
                    "limits": model_limits,
                    "rate_limit": item["rate_limit"],
                }
                if item.get("rate"):
                    flat_item["rate"] = item["rate"]
                flat_models.append(flat_item)
            providers_out.append(
                {
                    "id": pid,
                    "label": pv.get("label"),
                    "base_url": pv.get("base_url"),
                    "status": pv.get("status"),
                    "ready": bool(pv.get("ready")),
                    "enabled": bool(pv.get("enabled")),
                    "keyless": bool(pv.get("keyless")),
                    "configured": bool(pv.get("configured")),
                    "credential_source": pv.get("credential_source"),
                    "key_count": int(health.get("key_count") if "key_count" in health else (pv.get("key_count") or 0)),
                    "accounts": copy.deepcopy(health.get("accounts") if "accounts" in health else (pv.get("accounts") or [])),
                    "notes": pv.get("notes"),
                    "roles": list(pv.get("roles") or []),
                    "quota_path": pv.get("quota_path"),
                    "quota": quotas.get(pid),
                    "rate_limits": live,
                    "models": models_out,
                    "health": {
                        "status": health.get("status"),
                        "cooldown_until": health.get("cooldown_until"),
                        "consecutive_failures": health.get("consecutive_failures"),
                        "last_error": health.get("last_error"),
                        "last_error_type": health.get("last_error_type"),
                        "last_error_at": health.get("last_error_at"),
                        "last_success_at": health.get("last_success_at"),
                        "last_model": health.get("last_model"),
                    },
                }
            )
        return {
            "generated_at": iso_time(time.time()),
            "default_provider": self.cfg["default_provider"],
            "providers": providers_out,
            "models": flat_models,
            "warnings": list(self.registry.warnings),
        }

    # -- RPC: session diagnostics ------------------------------------------

    @staticmethod
    def _empty_usage_bucket() -> dict[str, Any]:
        return {
            "calls": 0,
            "failed_calls": 0,
            "elapsed_ms": 0,
            "prompt_tokens": 0,
            "completion_tokens": 0,
            "total_tokens": 0,
            "calls_with_usage": 0,
        }

    @staticmethod
    def _bump_usage_bucket(
        bucket: dict[str, Any],
        call_usage: Any,
        elapsed_ms: int,
        ok: bool,
    ) -> None:
        bucket["calls"] += 1
        if not ok:
            bucket["failed_calls"] += 1
        bucket["elapsed_ms"] += elapsed_ms
        if isinstance(call_usage, dict):
            has_any = False
            for key in ("prompt_tokens", "completion_tokens", "total_tokens"):
                value = call_usage.get(key)
                if isinstance(value, (int, float)) and not isinstance(value, bool):
                    bucket[key] += int(value)
                    has_any = True
            if has_any:
                bucket["calls_with_usage"] += 1

    async def rpc_diagnostics_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        ident = self._require_string(params, "session", "session").strip()
        session = self.db.get_session(ident)
        if session is None:
            run = self.db.get_run(ident)
            if run is not None:
                session = self.db.get_session(run["session_id"])
            if session is None:
                raise RpcError(f"session '{ident}' not found", EXIT_NOT_FOUND, "not_found")
        session_id = session["id"]
        now = time.time()
        inst = self.db.get_instance(session["instance"])
        runs = self.db.runs_for_session(session_id)
        run_views = [self.run_view(r, now) for r in runs]
        events = self.db.events_for_session(session_id)
        approvals = self.db.approvals_for_session(session_id)

        event_counts: dict[str, int] = {}
        first_ts: float | None = None
        last_ts: float | None = None
        for ev in events:
            etype = str(ev.get("type") or "event")
            event_counts[etype] = event_counts.get(etype, 0) + 1
            ts = ev.get("ts")
            if isinstance(ts, (int, float)):
                first_ts = ts if first_ts is None else min(first_ts, ts)
                last_ts = ts if last_ts is None else max(last_ts, ts)

        usage_summary = self._empty_usage_bucket()
        by_provider: dict[str, dict[str, Any]] = {}
        by_model: dict[str, dict[str, Any]] = {}
        by_scope: dict[str, dict[str, Any]] = {}
        tools: dict[str, dict[str, int]] = {}
        errors: list[dict[str, Any]] = []
        fallbacks: list[dict[str, Any]] = []
        used_providers: set[str] = set()

        for ev in events:
            etype = str(ev.get("type") or "")
            data = ev.get("data") if isinstance(ev.get("data"), dict) else {}
            at = iso_time(ev.get("ts"))
            if etype == "model_call":
                provider = str(data.get("provider") or "") or None
                model = str(data.get("model") or "") or None
                scope = str(data.get("scope") or "main")
                ok = data.get("ok") is not False and not data.get("error_type")
                elapsed_raw = data.get("elapsed_ms")
                elapsed_ms = (
                    int(elapsed_raw)
                    if isinstance(elapsed_raw, (int, float)) and not isinstance(elapsed_raw, bool)
                    else 0
                )
                call_usage = data.get("usage") if isinstance(data.get("usage"), dict) else None
                self._bump_usage_bucket(usage_summary, call_usage, elapsed_ms, ok)
                if provider:
                    used_providers.add(provider)
                    self._bump_usage_bucket(
                        by_provider.setdefault(provider, self._empty_usage_bucket()),
                        call_usage,
                        elapsed_ms,
                        ok,
                    )
                if provider and model:
                    model_key = f"{provider}/{model}"
                    self._bump_usage_bucket(
                        by_model.setdefault(model_key, self._empty_usage_bucket()),
                        call_usage,
                        elapsed_ms,
                        ok,
                    )
                self._bump_usage_bucket(
                    by_scope.setdefault(scope, self._empty_usage_bucket()),
                    call_usage,
                    elapsed_ms,
                    ok,
                )
                if not ok:
                    errors.append(
                        {
                            "at": at,
                            "run_id": ev.get("run_id"),
                            "source": "model_call",
                            "provider": provider,
                            "model": model,
                            "error_type": data.get("error_type"),
                            "message": data.get("error")
                            or data.get("error_type")
                            or "Model call failed.",
                        }
                    )
            elif etype == "tool_call":
                name = str(data.get("toolName") or "tool")
                tools.setdefault(name, {"calls": 0, "errors": 0})["calls"] += 1
            elif etype == "tool_result":
                name = str(data.get("toolName") or "tool")
                entry = tools.setdefault(name, {"calls": 0, "errors": 0})
                output = data.get("output")
                is_error = False
                if isinstance(output, list):
                    for out_item in output:
                        if isinstance(out_item, dict):
                            value = out_item.get("value") if isinstance(out_item.get("value"), dict) else out_item
                            if isinstance(value, dict) and value.get("errorMessage"):
                                is_error = True
                elif isinstance(output, dict) and output.get("errorMessage"):
                    is_error = True
                if is_error:
                    entry["errors"] += 1
            elif etype == "provider_error":
                provider = str(data.get("provider") or "") or None
                model = str(data.get("model") or "") or None
                if provider:
                    used_providers.add(provider)
                errors.append(
                    {
                        "at": at,
                        "run_id": ev.get("run_id"),
                        "source": "provider_error",
                        "provider": provider,
                        "model": model,
                        "error_type": data.get("error_type"),
                        "message": data.get("error") or data.get("message") or "Provider error.",
                    }
                )
            elif etype == "error":
                errors.append(
                    {
                        "at": at,
                        "run_id": ev.get("run_id"),
                        "source": "error",
                        "message": str(data.get("message") or "Error."),
                    }
                )
            elif etype == "provider_fallback":
                fallbacks.append(
                    {
                        "at": at,
                        "run_id": ev.get("run_id"),
                        "from_provider": data.get("from_provider"),
                        "from_model": data.get("from_model"),
                        "provider": data.get("provider"),
                        "model": data.get("model"),
                    }
                )
            elif etype == "subagent_finish" and data.get("status") == "failed":
                errors.append(
                    {
                        "at": at,
                        "run_id": ev.get("run_id"),
                        "source": "subagent",
                        "provider": data.get("provider"),
                        "model": data.get("model"),
                        "error_type": data.get("error_type"),
                        "message": data.get("error") or "Subagent call failed.",
                    }
                )

        changed_files: list[str] = []
        run_status_counts: dict[str, int] = {}
        total_elapsed = 0.0
        total_wait = 0.0
        for run in runs:
            run_status = str(run.get("status"))
            run_status_counts[run_status] = run_status_counts.get(run_status, 0) + 1
            total_elapsed += self._run_elapsed(run, now)
            total_wait += float(run.get("wait_seconds") or 0.0)
            run_provider = run.get("resolved_provider") or run.get("provider")
            if isinstance(run_provider, str) and run_provider and run_provider != "auto":
                used_providers.add(run_provider)
            if run_status in (FAILED, INTERRUPTED, CANCELLED) and run.get("error"):
                errors.append(
                    {
                        "at": iso_time(run.get("finished_at")),
                        "run_id": run["id"],
                        "source": "run",
                        "error_type": run_status,
                        "message": str(run.get("error")),
                    }
                )
            try:
                files = json.loads(run.get("changed_files") or "[]")
            except Exception:
                files = []
            if isinstance(files, list):
                for path in files:
                    if isinstance(path, str) and path not in changed_files:
                        changed_files.append(path)

        approval_counts: dict[str, int] = {}
        approval_items: list[dict[str, Any]] = []
        for appr in approvals:
            status_value = str(appr.get("status") or "unknown")
            approval_counts[status_value] = approval_counts.get(status_value, 0) + 1
            approval_items.append(approval_view(appr))
        pending_apprs = [a for a in approvals if a.get("status") == "pending"]

        state_info: dict[str, Any] = {
            "has_state": bool(session.get("run_state") and str(session.get("run_state")).strip()),
            "bytes": 0,
            "messages": 0,
        }
        raw_state = session.get("run_state")
        if raw_state:
            text_state = str(raw_state)
            state_info["bytes"] = len(text_state.encode("utf-8"))
            try:
                parsed_state = json.loads(text_state)
                messages = parsed_state.get("messages") if isinstance(parsed_state, dict) else None
                if isinstance(messages, list):
                    state_info["messages"] = len(messages)
                elif isinstance(parsed_state, dict) and isinstance(parsed_state.get("turns"), list):
                    state_info["messages"] = len(parsed_state["turns"])
            except Exception:
                pass

        health_views = await asyncio.to_thread(self.registry.all_views, self.provider_health, self.account_health)
        providers_out: list[dict[str, Any]] = []
        for view in health_views:
            if view["id"] not in used_providers:
                continue
            item = {
                key: view.get(key)
                for key in (
                    "id",
                    "label",
                    "status",
                    "ready",
                    "cooldown_until",
                    "consecutive_failures",
                    "last_error",
                    "last_error_type",
                    "last_error_at",
                    "last_success_at",
                    "last_model",
                )
            }
            item["rate_limit"] = self._provider_limits_view(view["id"])["latest"]
            providers_out.append(item)

        issues: list[dict[str, Any]] = []
        for run in runs:
            run_status = str(run.get("status"))
            if run_status in (FAILED, INTERRUPTED):
                issues.append(
                    {
                        "severity": "error",
                        "code": "run_failed" if run_status == FAILED else "run_interrupted",
                        "message": f"Run {run['id']} {run_status}: {run.get('error') or ''}".strip(),
                        "run_id": run["id"],
                    }
                )
            elif run_status == CANCELLED:
                issues.append(
                    {
                        "severity": "warning",
                        "code": "run_cancelled",
                        "message": f"Run {run['id']} was cancelled: {run.get('error') or ''}".strip(),
                        "run_id": run["id"],
                    }
                )
            elif run_status in (QUEUED, RUNNING, WAITING_INPUT):
                issues.append(
                    {
                        "severity": "info",
                        "code": f"run_{run_status}",
                        "message": f"Run {run['id']} is {run_status}.",
                        "run_id": run["id"],
                    }
                )
        if pending_apprs:
            issues.append(
                {
                    "severity": "warning",
                    "code": "pending_approvals",
                    "message": f"{len(pending_apprs)} approval request(s) are pending.",
                    "approval_ids": [a["id"] for a in pending_apprs],
                }
            )
        if event_counts.get("approval_expired"):
            issues.append(
                {
                    "severity": "warning",
                    "code": "approval_expired",
                    "message": f"{event_counts['approval_expired']} approval request(s) expired.",
                }
            )
        if event_counts.get("provider_error"):
            issues.append(
                {
                    "severity": "warning",
                    "code": "provider_errors",
                    "message": f"{event_counts['provider_error']} provider error(s) occurred.",
                }
            )
        if fallbacks:
            issues.append(
                {
                    "severity": "info",
                    "code": "provider_fallback",
                    "message": f"Provider fallback happened {len(fallbacks)} time(s).",
                }
            )
        for provider_view in providers_out:
            if provider_view.get("cooldown_until"):
                issues.append(
                    {
                        "severity": "warning",
                        "code": "provider_cooldown",
                        "message": f"Provider {provider_view['id']} is cooling down until {provider_view['cooldown_until']}.",
                    }
                )

        last_run = runs[-1] if runs else None
        return {
            "type": "session_diagnostics",
            "id": session_id,
            "session_id": session_id,
            "instance": session["instance"],
            "dir": inst["dir"] if inst else None,
            "provider": self._effective_provider(session.get("provider")),
            "model": session.get("model"),
            "created_at": iso_time(session.get("created_at")),
            "updated_at": iso_time(session.get("updated_at")),
            "generated_at": iso_time(now),
            "status": {
                "runs_by_status": run_status_counts,
                "active_runs": [r["id"] for r in runs if r["status"] in ACTIVE_STATUSES],
                "queued_runs": [r["id"] for r in runs if r["status"] == QUEUED],
                "waiting_for_input": [r["id"] for r in runs if r["status"] == WAITING_INPUT],
                "last_run_id": last_run["id"] if last_run else None,
                "last_run_status": last_run["status"] if last_run else None,
                "last_activity_at": iso_time(last_run.get("last_activity_at")) if last_run else None,
                "last_activity": last_run.get("last_activity") if last_run else None,
            },
            "timing": {
                "runs_total": len(runs),
                "total_elapsed_s": round(total_elapsed, 2),
                "total_wait_s": round(total_wait, 2),
                "first_run_at": iso_time(runs[0].get("created_at")) if runs else None,
                "last_run_finished_at": iso_time(last_run.get("finished_at")) if last_run else None,
            },
            "runs": run_views,
            "events": {
                "total": len(events),
                "by_type": event_counts,
                "first_at": iso_time(first_ts),
                "last_at": iso_time(last_ts),
            },
            "usage": {
                "summary": usage_summary,
                "by_provider": by_provider,
                "by_model": by_model,
                "by_scope": by_scope,
            },
            "tools": {
                "total_calls": sum(t["calls"] for t in tools.values()),
                "total_errors": sum(t["errors"] for t in tools.values()),
                "by_name": tools,
            },
            "approvals": {
                "pending": len(pending_apprs),
                "by_status": approval_counts,
                "items": approval_items,
            },
            "errors": errors,
            "fallbacks": fallbacks,
            "changed_files": changed_files,
            "state": state_info,
            "providers": providers_out,
            "issues": issues,
            "pending_approvals": [approval_view(a) for a in pending_apprs],
        }

    # -- RPC: Freebuff TUI sessions -----------------------------------------

    @staticmethod
    def _tui_int(params: dict[str, Any], key: str, default: int, lo: int, hi: int) -> int:
        raw = params.get(key, default)
        try:
            value = int(raw)
        except (TypeError, ValueError) as exc:
            raise RpcError(f"{key} must be an integer", EXIT_USAGE, "invalid_params") from exc
        if not (lo <= value <= hi):
            raise RpcError(f"{key} must be between {lo} and {hi}", EXIT_USAGE, "invalid_params")
        return value

    def _tui_rpc_error(self, exc: Exception) -> RpcError:
        if isinstance(exc, KeyError):
            return RpcError(str(exc).strip("'\""), EXIT_NOT_FOUND, "not_found")
        message = str(exc)
        if isinstance(exc, ValueError):
            return RpcError(message, EXIT_USAGE, "invalid_params")
        if "not running" in message:
            return RpcError(message, EXIT_ERROR, "tui_not_running")
        data: dict[str, Any] = {"binary": self.tui.binary, "available": self.tui.available()}
        if not data["available"]:
            data["hint"] = (
                f"Install the Freebuff CLI or set FH_FREEBUFF_BIN (looked for '{self.tui.binary}')."
            )
        return RpcError(f"Freebuff TUI error: {message}", EXIT_ERROR, "tui_error", data)

    async def rpc_tui_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        return {
            "sessions": self.tui.list(),
            "available": self.tui.available(),
            "binary": self.tui.binary,
            "backend": self.tui.backend,
            "tmux_available": bool(tmux_backend.available()),
            "started_at": iso_time(self.started_at),
        }

    async def rpc_tui_create(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        cwd = self._require_string(params, "cwd", "workspace directory")
        name = params.get("name")
        if name is not None and (not isinstance(name, str) or not name.strip()):
            raise RpcError("name must be a non-empty string", EXIT_USAGE, "invalid_params")
        rows = self._tui_int(params, "rows", DEFAULT_ROWS, MIN_ROWS, MAX_ROWS)
        cols = self._tui_int(params, "cols", DEFAULT_COLS, MIN_COLS, MAX_COLS)
        origin_raw = params.get("origin")
        origin = origin_raw.strip()[:20] if isinstance(origin_raw, str) and origin_raw.strip() else "web"
        directory = Path(os.path.expanduser(cwd))
        if not directory.is_absolute():
            directory = Path.cwd() / directory
        resolved = os.path.realpath(str(directory))
        if not os.path.isdir(resolved):
            raise RpcError(f"workspace directory does not exist: {resolved}", EXIT_USAGE, "invalid_params")
        try:
            session = self.tui.create(
                cwd=resolved,
                name=(name or "Freebuff TUI").strip(),
                rows=rows,
                cols=cols,
                origin=origin,
            )
        except Exception as exc:
            raise self._tui_rpc_error(exc) from exc
        return session.view(include_screen=True, include_chat=True)

    async def rpc_tui_get(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        session_id = self._require_string(params, "id", "TUI session id").strip()
        try:
            return self.tui.snapshot(
                session_id,
                include_screen=bool(params.get("screen", True)),
                include_chat=bool(params.get("chat", True)),
            )
        except Exception as exc:
            raise self._tui_rpc_error(exc) from exc

    async def rpc_tui_input(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        session_id = self._require_string(params, "id", "TUI session id").strip()
        text = params.get("text")
        if text is not None and not isinstance(text, str):
            raise RpcError("text must be a string", EXIT_USAGE, "invalid_params")
        keys = params.get("keys")
        if keys is not None and not isinstance(keys, (str, list)):
            raise RpcError("keys must be a key name or a list of key names", EXIT_USAGE, "invalid_params")
        try:
            view = self.tui.input(session_id, text=text, keys=keys, enter=bool(params.get("enter")))
        except Exception as exc:
            raise self._tui_rpc_error(exc) from exc
        return {"ok": True, "session": view}

    async def rpc_tui_resize(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        session_id = self._require_string(params, "id", "TUI session id").strip()
        rows = self._tui_int(params, "rows", DEFAULT_ROWS, MIN_ROWS, MAX_ROWS)
        cols = self._tui_int(params, "cols", DEFAULT_COLS, MIN_COLS, MAX_COLS)
        try:
            view = self.tui.resize(session_id, rows, cols)
        except Exception as exc:
            raise self._tui_rpc_error(exc) from exc
        return {"ok": True, "session": view}

    async def rpc_tui_close(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        session_id = self._require_string(params, "id", "TUI session id").strip()
        try:
            view = await asyncio.to_thread(self.tui.close, session_id)
        except Exception as exc:
            raise self._tui_rpc_error(exc) from exc
        return {"ok": True, "session": view}

    async def rpc_tui_chat(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        session_id = self._require_string(params, "id", "TUI session id").strip()
        try:
            return self.tui.chat(session_id)
        except Exception as exc:
            raise self._tui_rpc_error(exc) from exc

    # -- RPC: schedules ----------------------------------------------------

    async def rpc_schedule_add(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        instance_name = self._require_string(params, "instance", "instance name").strip()
        prompt = self._require_string(params, "prompt", "prompt")
        at_raw = self._require_string(params, "at", "--at")
        model_override = self._optional_model(params)
        provider_override = self._optional_provider(params)
        inst = self.db.get_instance(instance_name)
        if inst is None:
            raise RpcError(f"instance '{instance_name}' not found", EXIT_NOT_FOUND, "not_found")
        now = time.time()
        try:
            at = parse_at(at_raw, now)
        except Exception as exc:
            raise RpcError(
                f"invalid time '{at_raw}': use ISO-8601 (e.g. 2026-12-29T09:00:00Z) or a relative value like +30m",
                EXIT_USAGE,
                "invalid_params",
            ) from exc
        if at <= now:
            raise RpcError("scheduled time must be in the future", EXIT_USAGE, "invalid_params")
        agent = self._instance_agent(inst)
        inst_provider = self._effective_provider(inst.get("provider"))
        if agent == "freehive" and provider_override in NON_FREEHIVE_AGENTS:
            agent = provider_override
        elif agent == "freehive" and provider_override is None and inst_provider in NON_FREEHIVE_AGENTS:
            agent = inst_provider
        if agent != "freehive":
            if provider_override is not None and provider_override != agent:
                raise RpcError(f"--provider is not used with the {agent} agent", EXIT_USAGE, "invalid_params")
            if model_override is not None and not agent_allows_model(agent):
                raise RpcError(f"--model is not used with the {agent} agent", EXIT_USAGE, "invalid_params")
            requested_provider = agent
            if agent_allows_model(agent):
                requested_model = model_override if model_override is not None else inst.get("model")
            else:
                requested_model = None
        else:
            requested_provider = provider_override if provider_override is not None else inst_provider
            if model_override is not None:
                requested_model = model_override
            elif provider_override is not None and provider_override != inst_provider:
                requested_model = None
            else:
                requested_model = inst.get("model")
            await self._resolve_route(requested_provider, requested_model)
        schedule_id = self._unique_id("sch", lambda sid: self.db.get_schedule(sid) is not None)
        sch = self.db.create_schedule(
            schedule_id, instance_name, prompt, requested_provider, requested_model, at, now
        )
        return self.schedule_view(sch)

    def schedule_view(self, sch: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": sch["id"],
            "instance": sch["instance"],
            "prompt": sch["prompt"],
            "provider": sch.get("provider") or self.cfg["default_provider"],
            "model": sch.get("model"),
            "at": iso_time(sch["at"]),
            "at_epoch": sch["at"],
            "created_at": iso_time(sch.get("created_at")),
            "status": sch["status"],
            "run_id": sch.get("run_id"),
            "session_id": sch.get("session_id"),
            "error": sch.get("error"),
        }

    async def rpc_schedule_list(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        return {"schedules": [self.schedule_view(s) for s in self.db.list_schedules()]}

    async def rpc_schedule_remove(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        schedule_id = self._require_string(params, "id", "schedule id").strip()
        sch = self.db.get_schedule(schedule_id)
        if sch is None:
            raise RpcError(f"schedule '{schedule_id}' not found", EXIT_NOT_FOUND, "not_found")
        if sch["status"] != "pending":
            raise RpcError(
                f"schedule '{schedule_id}' already has status {sch['status']}"
                + (f" (run {sch['run_id']})" if sch.get("run_id") else ""),
                EXIT_ERROR,
                "already_fired",
            )
        self.db.delete_schedule(schedule_id)
        return {"removed": schedule_id}

    # -- scheduler ---------------------------------------------------------

    async def _scheduler_loop(self) -> None:
        try:
            while not self.shutting_down:
                try:
                    await self._scheduler_tick()
                except asyncio.CancelledError:
                    raise
                except Exception:
                    self.log.error("scheduler error: %s", traceback.format_exc())
                await asyncio.sleep(0.1)
        except asyncio.CancelledError:
            pass

    async def _promote_schedules(self, now: float) -> None:
        for sch in self.db.due_schedules(now):
            try:
                await self._promote_one_schedule(sch, now)
            except asyncio.CancelledError:
                raise
            except Exception as exc:
                self.log.error("schedule %s failed: %s", sch.get("id"), exc)
                with suppress(Exception):
                    self.db.update_schedule(sch["id"], status="failed", error=str(exc)[:200])
                    self._add_notification(
                        "schedule_failed",
                        "Scheduled run failed",
                        f"{sch.get('instance')} · {preview(str(exc), 100)}",
                        level="error",
                        route="schedules",
                        ref=sch["id"],
                        ts=now,
                    )

    async def _promote_one_schedule(self, sch: dict[str, Any], now: float) -> None:
        inst = self.db.get_instance(sch["instance"])
        if inst is None:
            self.db.update_schedule(sch["id"], status="failed", error="instance not found")
            self.log.warning("schedule %s failed: instance %s not found", sch["id"], sch["instance"])
            self._add_notification(
                "schedule_failed",
                "Scheduled run failed",
                f"{sch['instance']} · instance no longer exists · {preview(sch['prompt'], 100)}",
                level="error",
                route="schedules",
                ref=sch["id"],
                ts=now,
            )
            return
        provider = sch.get("provider") or self._effective_provider(inst.get("provider"))
        model = sch.get("model")
        session_id, run_id = self._new_session_and_run(
            inst, None, sch["prompt"], provider, model, now=now, extra_queued_data={"schedule": sch["id"]}
        )
        self.db.update_schedule(sch["id"], status="queued", run_id=run_id, session_id=session_id)
        self.log.info("schedule %s queued run %s", sch["id"], run_id)

    async def _scheduler_tick(self) -> None:
        if self.shutting_down:
            return
        now = time.time()
        await self._promote_schedules(now)
        queued = self.db.queued_runs()
        if not queued:
            return
        active_rows = self.db.runs_in_status(ACTIVE_STATUSES)
        active_count = len(active_rows)
        active_instances = {r["instance"] for r in active_rows}
        for run in queued:
            if active_count >= int(self.cfg["max_concurrent"]):
                break
            if run["instance"] in active_instances:
                continue
            inst = self.db.get_instance(run["instance"])
            if inst is None:
                now2 = time.time()
                error = f"Instance '{run['instance']}' no longer exists."
                self.db.update_run(
                    run["id"],
                    status=FAILED,
                    finished_at=now2,
                    elapsed_ms=0,
                    error=error,
                    last_activity_at=now2,
                    last_activity="failed",
                )
                self._record_event(
                    run["session_id"],
                    run["id"],
                    "run_finished",
                    {"status": FAILED, "error": error, "elapsed_ms": 0},
                    ts=now2,
                )
                self._notify_run_finished(
                    run_id=run["id"],
                    session_id=run["session_id"],
                    instance=run["instance"],
                    prompt=run["prompt"],
                    status=FAILED,
                    error=error,
                    elapsed_ms=0,
                    provider=run.get("resolved_provider") or run.get("provider"),
                    model=run.get("resolved_model") or run.get("model"),
                    ts=now2,
                )
                await self._notify_state()
                continue
            await self._start_run(run, inst)
            active_count += 1
            active_instances.add(run["instance"])

    async def _start_run(self, run: dict[str, Any], inst: dict[str, Any]) -> None:
        now = time.time()
        timeout = float(run.get("timeout_seconds") or self.cfg["run_timeout"])
        state = ActiveRun(run, inst, timeout)
        state.requested_provider = run.get("provider") or self._effective_provider(inst.get("provider"))
        state.requested_model = run.get("model")
        self.active[run["id"]] = state
        self.db.update_run(
            run["id"],
            status=RUNNING,
            started_at=now,
            last_activity_at=now,
            last_activity="run started",
        )
        self._record_event(
            run["session_id"],
            run["id"],
            "run_started",
            {
                "instance": run["instance"],
                "provider": state.requested_provider,
                "model": state.requested_model,
            },
            ts=now,
        )
        state.task = asyncio.create_task(self._run_worker(state))
        await self._notify_state()

    # -- worker ------------------------------------------------------------

    async def _create_bridge(self, state: ActiveRun) -> Any:
        states = states_dir()
        states.mkdir(parents=True, exist_ok=True, mode=0o700)
        state_in = states / f"{state.session_id}.in.json"
        state_out = states / f"{state.session_id}.out.json"
        for path in (state_in, state_out):
            with suppress(FileNotFoundError):
                path.unlink()
        session = self.db.get_session(state.session_id)
        if session and session.get("run_state"):
            fd = os.open(str(state_in), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            try:
                os.write(fd, session["run_state"].encode("utf-8"))
            finally:
                os.close(fd)
        state.state_in = str(state_in)
        state.state_out = str(state_out)

        inst = self.db.get_instance(state.instance)
        agent = self._instance_agent(inst) if inst is not None else "freehive"
        if agent == "freehive" and state.requested_provider in NON_FREEHIVE_AGENTS:
            agent = state.requested_provider
        if agent == "freebuff-tui":
            state.provider = "freebuff-tui"
            state.model = "freebuff-tui"
            self.db.update_run(
                state.run_id,
                resolved_provider=state.provider,
                resolved_model=state.model,
                last_activity="Freebuff TUI selected",
            )
            return TuiBridge(
                run_id=state.run_id,
                session_id=state.session_id,
                instance=state.instance,
                workspace=state.workspace,
                prompt=state.prompt,
                state_in=str(state_in),
                state_out=str(state_out),
                tui_manager=self.tui,
                timeout=state.timeout,
                rows=self._tui_dim("FH_TUI_ROWS", DEFAULT_ROWS, MIN_ROWS, MAX_ROWS),
                cols=self._tui_dim("FH_TUI_COLS", DEFAULT_COLS, MIN_COLS, MAX_COLS),
                log=self.log,
            )
        if agent in CLI_AGENT_IDS:
            agent_model = state.requested_model if agent_allows_model(agent) else None
            state.provider = agent
            state.model = (agent_model or agent) if agent_allows_model(agent) else agent
            self.db.update_run(
                state.run_id,
                resolved_provider=state.provider,
                resolved_model=state.model,
                last_activity=f"{agent_label(agent)} selected",
            )
            return ExternalAgentBridge(
                run_id=state.run_id,
                session_id=state.session_id,
                instance=state.instance,
                workspace=state.workspace,
                prompt=state.prompt,
                state_in=str(state_in),
                state_out=str(state_out),
                agent=agent,
                model=agent_model,
                registry=self.registry,
                timeout=state.timeout,
                log=self.log,
            )

        try:
            targets = await self._resolve_route(state.requested_provider, state.requested_model)
        except RpcError as exc:
            hint = exc.data.get("hint") if isinstance(exc.data, dict) else None
            raise RuntimeError(exc.message + (f" {hint}" if hint else "")) from exc
        primary = targets[0]
        state.provider = primary["provider"]
        state.model = primary["model"]
        self.db.update_run(
            state.run_id,
            resolved_provider=state.provider,
            resolved_model=state.model,
            last_activity="route selected",
        )

        if self.fake:
            delay_raw = os.environ.get("FH_FAKE_DELAY", "0.25")
            try:
                delay = float(delay_raw)
            except ValueError:
                delay = 0.25
            return FakeBridge(
                run_id=state.run_id,
                session_id=state.session_id,
                workspace=state.workspace,
                prompt=state.prompt,
                provider=state.provider,
                model=state.model,
                state_in=str(state_in),
                state_out=str(state_out),
                delay=delay,
            )

        all_targets: list[dict[str, Any]] = []
        try:
            all_targets = await self._resolve_route("auto", None)
        except RpcError:
            all_targets = []
        subagent_targets: list[dict[str, Any]] = []
        seen: set[tuple[str, str]] = set()
        for target in all_targets + targets:
            key = (
                target["provider"],
                target["model"],
                str(target.get("account_id") or target.get("account") or ""),
            )
            if key in seen:
                continue
            seen.add(key)
            subagent_targets.append(target)
            if len(subagent_targets) >= 12:
                break
        roles = {
            name: {"description": info["description"], "prompt": info["prompt"]}
            for name, info in SUBAGENT_ROLES.items()
        }
        redact_keys = dedupe(
            [str(t["api_key"]) for t in subagent_targets + targets if t.get("api_key")]
        )
        return NodeBridge(
            run_id=state.run_id,
            session_id=state.session_id,
            workspace=state.workspace,
            prompt=state.prompt,
            provider=state.provider,
            model=state.model,
            state_in=str(state_in),
            state_out=str(state_out),
            targets=targets,
            fallback=(len(targets) > 1),
            subagent_targets=subagent_targets,
            roles=roles,
            log=self.log,
            redact_keys=redact_keys,
        )

    @classmethod
    def _redact_event(cls, value: Any, keys: list[str] | tuple[str, ...]) -> Any:
        if isinstance(value, str):
            return redact(value, keys)
        if isinstance(value, list):
            return [cls._redact_event(item, keys) for item in value]
        if isinstance(value, dict):
            return {k: cls._redact_event(v, keys) for k, v in value.items()}
        return value

    @staticmethod
    def _state_elapsed(state: ActiveRun, now: float) -> float:
        wait = state.wait_seconds
        if state.waiting_since is not None:
            wait += max(0.0, now - state.waiting_since)
        return max(0.0, now - state.started_at - wait)

    async def _initiate_cancel(self, state: ActiveRun, reason: str | None) -> None:
        if state.cancel_requested:
            return
        state.cancel_requested = True
        state.cancel_reason = reason
        state.cancel_at = time.time()
        with suppress(Exception):
            if state.bridge is not None:
                state.bridge.send({"type": "cancel"})
        self.log.info("cancel requested for run %s%s", state.run_id, f" ({reason})" if reason else "")

    async def _pump_bridge(self, state: ActiveRun) -> None:
        bridge = state.bridge
        if bridge is None:
            state.result = {"status": "failed", "error": "Backend was not started"}
            return
        try:
            async for msg in bridge.messages():
                mtype = msg.get("type")
                if mtype == "event":
                    ev = msg.get("event")
                    if not isinstance(ev, dict):
                        continue
                    redact_keys = getattr(bridge, "redact_keys", None)
                    if redact_keys:
                        ev = self._redact_event(ev, redact_keys)
                    etype = str(ev.get("type") or "event")
                    self._record_event(state.session_id, state.run_id, etype, ev)
                    now = time.time()
                    for f in extract_changed_files(etype, ev):
                        if f not in state.files:
                            state.files.append(f)
                    if etype == "provider_error":
                        data = ev.get("data") if isinstance(ev.get("data"), dict) else ev
                        self._record_provider_failure(
                            str(data.get("provider") or "") or None,
                            kind=str(data.get("error_type") or "provider_error"),
                            message=str(data.get("error") or ""),
                            model=data.get("model"),
                            retry_after=data.get("retry_after")
                            if isinstance(data.get("retry_after"), (int, float))
                            else None,
                            account=str(data.get("account") or "") or None,
                        )
                    if etype == "model_call":
                        data = ev.get("data") if isinstance(ev.get("data"), dict) else ev
                        status_raw = data.get("status")
                        self._record_provider_limits(
                            str(data.get("provider") or "") or None,
                            str(data.get("model") or "") or None,
                            data.get("rate_limit"),
                            status=status_raw
                            if isinstance(status_raw, int) and not isinstance(status_raw, bool)
                            else None,
                            source="coding",
                            account=str(data.get("account") or "") or None,
                        )
                        if data.get("ok") is True:
                            self._record_provider_success(
                                str(data.get("provider") or "") or None,
                                str(data.get("model") or "") or None,
                                account=str(data.get("account") or "") or None,
                            )
                    self.db.update_run(
                        state.run_id,
                        last_activity_at=now,
                        last_activity=describe_event(etype, ev),
                    )
                elif mtype == "approval_request":
                    req_id = str(msg.get("id") or new_id("req"))
                    kind = str(msg.get("kind") or "permission")
                    summary = str(msg.get("summary") or "Approval required")
                    detail = msg.get("detail")
                    now = time.time()
                    expires_at = now + float(self.cfg["approval_timeout"])
                    appr = self.db.create_approval(
                        req_id, state.run_id, state.session_id, kind, summary, detail, now, expires_at
                    )
                    if self.cfg.get("always_approve") and kind != "shell":
                        self.db.update_approval(req_id, "approved", now)
                        with suppress(Exception):
                            if state.bridge is not None:
                                state.bridge.send(
                                    {"type": "approval_response", "id": req_id, "approved": True}
                                )
                        self._record_event(
                            state.session_id,
                            state.run_id,
                            "approval_request",
                            {"id": req_id, "kind": kind, "summary": summary, "detail": detail},
                            ts=now,
                        )
                        self._record_event(
                            state.session_id,
                            state.run_id,
                            "approval_resolved",
                            {"id": req_id, "status": "approved", "expired": False},
                            ts=now,
                        )
                        self.db.update_run(
                            state.run_id,
                            last_activity_at=now,
                            last_activity=f"approval approved automatically ({kind})",
                        )
                        continue
                    state.pending[req_id] = appr
                    if state.waiting_since is None:
                        state.waiting_since = now
                    self.db.update_run(
                        state.run_id,
                        status=WAITING_INPUT,
                        waiting_since=state.waiting_since,
                        last_activity_at=now,
                        last_activity=f"waiting for approval ({kind})",
                    )
                    self._record_event(
                        state.session_id,
                        state.run_id,
                        "approval_request",
                        {"id": req_id, "kind": kind, "summary": summary, "detail": detail},
                        ts=now,
                    )
                    self._add_notification(
                        "approval_request",
                        "Approval needed",
                        f"{state.instance} · {summary} ({kind}) · run {state.run_id}",
                        level="warning",
                        route="approvals",
                        ref=req_id,
                        ts=now,
                    )
                    await self._notify_state()
                elif mtype == "result":
                    state.result = msg
                    break
                elif mtype == "log":
                    self.log.info("adapter[%s]: %s", state.run_id, preview(msg.get("message"), 300))
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            self.log.warning("bridge read error for %s: %s", state.run_id, exc)
            if state.result is None:
                state.result = {"status": "failed", "error": f"Backend channel error: {exc}"}
        finally:
            if state.result is None:
                if state.cancel_requested:
                    state.result = {
                        "status": "cancelled",
                        "error": state.cancel_reason or "Run cancelled by user.",
                    }
                else:
                    tail = ""
                    if isinstance(bridge, NodeBridge):
                        tail = bridge.stderr_tail()
                    err = "Backend ended without a result"
                    if tail:
                        err += f": {tail.splitlines()[-1][:300]}"
                    state.result = {"status": "failed", "error": err}

    async def _run_worker(self, state: ActiveRun) -> None:
        try:
            try:
                bridge = await self._create_bridge(state)
            except Exception as exc:
                await self._finalize_run(state, {"status": "failed", "error": str(exc)})
                return
            state.bridge = bridge
            if state.cancel_requested:
                with suppress(Exception):
                    await bridge.force_close(grace=0.1)
                await self._finalize_run(
                    state, {"status": "cancelled", "error": state.cancel_reason or "Run cancelled by user."}
                )
                return
            try:
                await bridge.start()
            except Exception as exc:
                await self._finalize_run(state, {"status": "failed", "error": str(exc)})
                return
            reader_task = asyncio.create_task(self._pump_bridge(state))
            try:
                while True:
                    done, _ = await asyncio.wait({reader_task}, timeout=0.2)
                    if reader_task in done:
                        break
                    now = time.time()
                    for req_id, appr in list(state.pending.items()):
                        if now >= float(appr["expires_at"]):
                            with suppress(Exception):
                                resolved = await self._resolve_approval_request(req_id, False, expired=True, soft=True)
                                if resolved is not None:
                                    self._record_event(
                                        state.session_id,
                                        state.run_id,
                                        "approval_expired",
                                        {"id": req_id},
                                        ts=now,
                                    )
                    if not state.cancel_requested:
                        if self._state_elapsed(state, now) >= state.timeout:
                            await self._initiate_cancel(state, reason="time limit exceeded")
                    else:
                        cancel_at = state.cancel_at or now
                        if now - cancel_at >= self.cancel_grace:
                            with suppress(Exception):
                                await bridge.force_close(grace=0.3)
                            try:
                                await asyncio.wait_for(asyncio.shield(reader_task), timeout=1.0)
                            except (asyncio.TimeoutError, TimeoutError):
                                if not reader_task.done():
                                    reader_task.cancel()
                            except Exception:
                                pass
                            if not reader_task.done():
                                reader_task.cancel()
                            with suppress(BaseException):
                                await reader_task
                            break
                if not reader_task.done():
                    with suppress(BaseException):
                        await reader_task
            finally:
                if not reader_task.done():
                    reader_task.cancel()
                    with suppress(BaseException):
                        await reader_task
            await self._finalize_run(state, state.result)
        except asyncio.CancelledError:
            if state.bridge is not None:
                with suppress(Exception):
                    await state.bridge.force_close(grace=0.2)
            raise
        except Exception as exc:
            self.log.error("worker error for %s: %s\n%s", state.run_id, exc, traceback.format_exc())
            with suppress(Exception):
                await self._finalize_run(state, {"status": "failed", "error": f"Internal error: {exc}"})
        finally:
            state.done.set()

    def _derive_answer_from_events(self, run_id: str) -> str:
        parts: list[str] = []
        for ev in self.db.events_for_run(run_id):
            if ev["type"] == "text" and isinstance(ev["data"], dict) and not ev["data"].get("agentId"):
                text = ev["data"].get("text")
                if isinstance(text, str) and text:
                    parts.append(text)
        return "\n\n".join(parts)

    async def _finalize_run(self, state: ActiveRun, res: dict[str, Any] | None) -> None:
        if self.shutting_down:
            return
        res = res or {}
        now = time.time()
        res_status = res.get("status")
        if res_status not in (SUCCEEDED, FAILED, CANCELLED):
            res_status = FAILED
        if res_status == SUCCEEDED:
            status = SUCCEEDED
            error = None
        elif state.cancel_requested:
            status = CANCELLED
            error = state.cancel_reason or res.get("error") or "Run cancelled by user."
        else:
            status = res_status
            error = res.get("error")
        if status == SUCCEEDED:
            error = None

        actual_provider = state.provider
        if isinstance(res.get("provider"), str) and self.registry.get(res["provider"]) is not None:
            actual_provider = res["provider"]
        actual_model = state.model
        if isinstance(res.get("model"), str) and res["model"].strip():
            actual_model = res["model"].strip()
        actual_account = None
        if isinstance(res.get("account"), str) and res["account"].strip():
            actual_account = res["account"].strip()
        redact_keys = getattr(state.bridge, "redact_keys", None) if state.bridge is not None else None
        if error is not None:
            error = redact(str(error), redact_keys)

        if state.waiting_since is not None:
            state.wait_seconds += max(0.0, now - state.waiting_since)
            state.waiting_since = None
        elapsed_ms = int(max(0.0, (now - state.started_at) - state.wait_seconds) * 1000)

        session_state_saved = False
        if state.state_out:
            out_path = Path(state.state_out)
            try:
                if out_path.is_file() and out_path.stat().st_size > 0 and res.get("state_written", True):
                    content = out_path.read_text(encoding="utf-8")
                    if content.strip():
                        self.db.update_session_state(state.session_id, content, now)
                        session_state_saved = True
            except Exception as exc:
                self.log.warning("could not read run state for %s: %s", state.run_id, exc)
        for p in (state.state_in, state.state_out):
            if p:
                with suppress(OSError):
                    Path(p).unlink()

        changed = list(state.files)
        extra_files = res.get("changed_files")
        if isinstance(extra_files, list):
            changed.extend([f for f in extra_files if isinstance(f, str)])
        changed = dedupe([f for f in changed if f])

        answer = res.get("answer") if isinstance(res.get("answer"), str) else ""
        output = res.get("output")
        if status == SUCCEEDED and not answer:
            answer = self._derive_answer_from_events(state.run_id)
        output_json = json.dumps(output, ensure_ascii=False) if output is not None else None
        if output_json is not None:
            output_json = redact(output_json, redact_keys)

        for req_id in list(state.pending):
            with suppress(Exception):
                self.db.update_approval(req_id, "denied", now)
                self._record_event(
                    state.session_id,
                    state.run_id,
                    "approval_resolved",
                    {"id": req_id, "status": "denied", "expired": False, "reason": "run ended"},
                    ts=now,
                )
        state.pending.clear()

        self.db.update_run(
            state.run_id,
            status=status,
            finished_at=now,
            waiting_since=None,
            wait_seconds=state.wait_seconds,
            elapsed_ms=elapsed_ms,
            error=error,
            answer=answer,
            output_json=output_json,
            changed_files=json.dumps(changed, ensure_ascii=False),
            resolved_provider=actual_provider,
            resolved_model=actual_model,
            last_activity_at=now,
            last_activity=f"finished: {status}",
        )
        if status == SUCCEEDED:
            self._record_provider_success(actual_provider, actual_model, account=actual_account)
        self._record_event(
            state.session_id,
            state.run_id,
            "run_finished",
            {
                "status": status,
                "error": error,
                "changed_files": changed,
                "elapsed_ms": elapsed_ms,
                "state_saved": session_state_saved,
                "provider": actual_provider,
                "model": actual_model,
            },
            ts=now,
        )
        self._notify_run_finished(
            run_id=state.run_id,
            session_id=state.session_id,
            instance=state.instance,
            prompt=state.prompt,
            status=status,
            error=error,
            elapsed_ms=elapsed_ms,
            provider=actual_provider,
            model=actual_model,
            ts=now,
        )
        self.active.pop(state.run_id, None)
        if state.bridge is not None:
            with suppress(Exception):
                await state.bridge.force_close(grace=0.3)
        await self._notify_state()
        self.log.info(
            "run %s finished: %s (elapsed %.2fs, provider %s/%s%s)",
            state.run_id,
            status,
            elapsed_ms / 1000.0,
            actual_provider or "-",
            actual_model or "-",
            f", error: {preview(error, 120)}" if error else "",
        )


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


def setup_logging() -> logging.Logger:
    from logging.handlers import RotatingFileHandler

    logger = logging.getLogger("freehive.service")
    level_name = os.environ.get("FH_LOG_LEVEL", "INFO").strip().upper()
    level = getattr(logging, level_name, logging.INFO)
    if not isinstance(level, int):
        level = logging.INFO
    logger.setLevel(level)
    logger.handlers.clear()
    logger.propagate = False
    try:
        data_dir().mkdir(parents=True, exist_ok=True, mode=0o700)
        with suppress(OSError):
            os.chmod(data_dir(), 0o700)
        handler = RotatingFileHandler(
            str(log_path()), maxBytes=5 * 1024 * 1024, backupCount=5, encoding="utf-8"
        )
        with suppress(OSError):
            os.chmod(log_path(), 0o600)
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
        handler.setLevel(level)
        logger.addHandler(handler)
    except OSError:
        logger.addHandler(logging.StreamHandler(sys.stderr))
    return logger


def main(argv: list[str] | None = None) -> int:
    logger = setup_logging()
    data_dir().mkdir(parents=True, exist_ok=True, mode=0o700)
    with suppress(OSError):
        os.chmod(data_dir(), 0o700)
    lock_fd = os.open(str(lock_path()), os.O_RDWR | os.O_CREAT, 0o600)
    try:
        fcntl.flock(lock_fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        logger.info("another service instance already holds the lock; exiting")
        print("FreeHive service is already running", file=sys.stderr)
        with suppress(Exception):
            os.close(lock_fd)
        return 0

    sock = socket_path()
    with suppress(FileNotFoundError, OSError):
        sock.unlink()
    old_umask = os.umask(0o077)
    exit_code = 0
    try:
        cfg = load_config()
        service = Service(cfg, logger)
        service._shutdown_event = asyncio.Event()

        async def runner() -> None:
            loop = asyncio.get_running_loop()
            for sig in (signal.SIGTERM, signal.SIGINT):
                with suppress(NotImplementedError, RuntimeError):
                    loop.add_signal_handler(sig, service._shutdown_event.set)
            service.start_web()
            server = await asyncio.start_unix_server(
                service.handle_client, path=str(sock), limit=MAX_LINE, backlog=64
            )
            with suppress(OSError):
                os.chmod(sock, 0o600)
            service.server = server
            with open(pid_path(), "w", encoding="utf-8") as fh:
                fh.write(f"{os.getpid()}\n")
            with suppress(OSError):
                os.chmod(pid_path(), 0o600)
            service.db.meta_set("service_started_at", str(service.started_at))
            logger.info(
                "service started pid=%d socket=%s backend=%s default_provider=%s max_concurrent=%d run_timeout=%ss",
                os.getpid(),
                sock,
                cfg["backend"],
                cfg["default_provider"],
                cfg["max_concurrent"],
                cfg["run_timeout"],
            )
            await service.serve_forever()

        asyncio.run(runner())
    except Exception:
        logger.error("service crashed: %s", traceback.format_exc())
        exit_code = 1
    finally:
        os.umask(old_umask)
        with suppress(Exception):
            os.close(lock_fd)
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
