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
import re
import shutil
import signal
import sys
import tempfile
import time
import traceback
from contextlib import suppress
from pathlib import Path
from typing import Any

from . import keychain
from .agents import (
    AGENT_CREDENTIALS,
    AGENT_IDS,
    AGENT_META,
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
    binary_for,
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

PROJECT_PLAN_SYSTEM_PROMPT = (
    "You are the orchestrator for a software project. Turn the user's goal into a short, "
    "concrete plan and a list of small, self-contained tasks. Each task will be delegated "
    "to a lower-effort worker model that cannot see this conversation, so put all needed "
    "context in the task prompt. Prefer 1-5 tasks. Use roles from: general, researcher, "
    "reviewer, coder, planner, critic, summarizer. Reply with only a JSON object in this "
    'shape: {"summary": "short plan overview", "tasks": [{"title": "short task title", '
    '"prompt": "complete instructions for the worker", "role": "coder"}]}'
)

PROJECT_TASK_SYSTEM_NOTE = (
    "You are a worker agent for a project orchestrated by FreeHive. Complete the assigned "
    "task and return a concise, complete result."
)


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
        self.registry = ProviderRegistry(cfg)
        for warning in self.registry.warnings:
            self.log.warning("provider config: %s", warning)
        self.tui = TuiManager(self.log)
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
        self.restart_required: list[str] = []
        self._shutdown_event: asyncio.Event | None = None

    # -- lifecycle ---------------------------------------------------------

    async def serve_forever(self) -> None:
        assert self._shutdown_event is not None
        interrupted = self.db.recover_after_restart(time.time())
        if interrupted:
            self.log.info("marked %d active run(s) as interrupted after restart", len(interrupted))
        stale_plans = self.db.fail_running_plans(
            time.time(), "Service stopped while the plan was running."
        )
        if stale_plans:
            self.log.info("marked %d project plan(s) as failed after restart", stale_plans)
        self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
        self.scheduler_task = asyncio.create_task(self._scheduler_loop())
        await self._shutdown_event.wait()
        await self._shutdown()

    async def _shutdown(self) -> None:
        self.log.info("service stopping")
        self.shutting_down = True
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
        with suppress(Exception):
            self.db.recover_after_restart(time.time())
        self.active.clear()
        with suppress(Exception):
            self.tui.close_all()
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
            "backend": self.cfg["backend"],
            "default_provider": self.cfg["default_provider"],
            "provider_order": list(self.cfg.get("provider_order") or []),
            "delegate_timeout": self.cfg["delegate_timeout"],
            "delegate_concurrency": self.cfg["delegate_concurrency"],
            "provider_timeout": self.cfg["provider_timeout"],
            "projects_root": str(self._projects_root()),
        }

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
                "default_provider": self.cfg["default_provider"],
                "provider_order": list(self.cfg.get("provider_order") or []),
                "delegate_timeout": float(self.cfg["delegate_timeout"]),
                "delegate_concurrency": int(self.cfg["delegate_concurrency"]),
                "provider_timeout": float(self.cfg["provider_timeout"]),
                "backend": self.cfg["backend"],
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

    async def rpc_settings_update(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        editable = (
            "projects_root",
            "max_concurrent",
            "run_timeout",
            "approval_timeout",
            "default_provider",
            "provider_order",
            "delegate_timeout",
            "delegate_concurrency",
            "provider_timeout",
            "backend",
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
        if "delegate_timeout" in raw:
            updates["delegate_timeout"] = self._setting_float(
                raw.get("delegate_timeout"), "delegate_timeout"
            )
        if "delegate_concurrency" in raw:
            updates["delegate_concurrency"] = self._setting_int(
                raw.get("delegate_concurrency"), "delegate_concurrency", 1
            )
        if "provider_timeout" in raw:
            updates["provider_timeout"] = self._setting_float(
                raw.get("provider_timeout"), "provider_timeout"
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
            if "delegate_concurrency" in updates:
                self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
            if "provider_order" in updates:
                self.registry.refresh_order()
        view = self._settings_view()
        view["saved"] = True
        view["saved_config"] = saved_config
        view["restart_required"] = sorted(set(list(view.get("restart_required") or []) + restart_required))
        view["needs_restart"] = bool(view["restart_required"])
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
            "providers_total": len(self.registry.order),
            "providers_enabled": enabled_providers,
            "active_runs": len(active),
            "queued_runs": len(queued),
            "pending_approvals": len(self.db.pending_approvals()),
            "tui_available": self.tui.available(),
            "tui_binary": self.tui.binary,
            "tui_sessions": sum(1 for session in self.tui.sessions.values() if session.alive),
            "agents": self._agent_status_list(),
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
    def _provider_rpc_error(exc: ProviderError) -> RpcError:
        data = dict(exc.data)
        if exc.hint:
            data.setdefault("hint", exc.hint)
        return RpcError(exc.message, exc.exit_code, exc.kind, data)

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
        return {
            "default_provider": self.cfg["default_provider"],
            "order": self.registry.ordered_ids(),
            "ready": sum(1 for v in views if v["ready"]),
            "providers": views,
            "agent_credentials": [self._auth_status_item(pid) for pid in AGENT_CREDENTIALS],
            "warnings": list(self.registry.warnings),
        }

    async def rpc_providers_test(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._optional_provider(params)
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
                result = await asyncio.to_thread(self.registry.probe, pid, timeout)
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
        return {"ok": ok, "results": results}

    async def rpc_providers_reset(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._optional_provider(params)
        if provider == "auto":
            provider = None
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
        meta = agent_credential(provider_id)
        if meta is None:
            raise RpcError(
                f"Unknown provider '{provider_id}'.",
                EXIT_USAGE,
                "unknown_provider",
                {"available": self.registry.ordered_ids() + list(AGENT_CREDENTIALS)},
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
        if self.registry.get(provider) is None and agent_credential(provider) is None:
            raise RpcError(
                f"Unknown provider '{provider}'.",
                EXIT_USAGE,
                "unknown_provider",
                {"available": self.registry.ordered_ids() + list(AGENT_CREDENTIALS)},
            )

    async def rpc_auth_status(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = params.get("provider")
        if provider is not None and (not isinstance(provider, str) or not provider.strip()):
            raise RpcError("provider must be a provider id", EXIT_USAGE, "invalid_params")
        pid = provider.strip().lower() if isinstance(provider, str) else None
        if pid:
            self._validate_auth_target(pid)
            if self.registry.get(pid) is not None:
                return {"providers": [self._auth_status_item(pid)], "agent_credentials": []}
            return {"providers": [], "agent_credentials": [self._auth_status_item(pid)]}
        providers = [self._auth_status_item(pid) for pid in self.registry.ordered_ids()]
        agents = [self._auth_status_item(pid) for pid in AGENT_CREDENTIALS]
        return {"providers": providers, "agent_credentials": agents}

    async def rpc_auth_set(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        provider = self._require_string(params, "provider", "provider").strip().lower()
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
            raise RpcError(str(exc), EXIT_ERROR, "keychain_error") from exc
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
            raise RpcError(str(exc), EXIT_ERROR, "keychain_error") from exc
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
                    "kind": "agent",
                    "available": available,
                    "note": meta.get("description") or "",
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
    def _extract_project_plan(answer: str) -> tuple[str, list[dict[str, Any]]]:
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
        tasks: list[dict[str, Any]] = []
        for index, item in enumerate((data.get("tasks") or [])[:8], start=1):
            if isinstance(item, str):
                prompt = item.strip()
                title = prompt[:60] or f"Task {index}"
                role = DEFAULT_ROLE
            elif isinstance(item, dict):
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
            tasks.append(
                {
                    "id": f"task_{index}",
                    "title": title[:200],
                    "prompt": prompt,
                    "role": role,
                    "status": "pending",
                    "agent": None,
                }
            )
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

    async def rpc_project_plan(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
        project_name = self._require_string(params, "project", "project name").strip()
        project = self.db.get_project(project_name)
        if project is None:
            raise RpcError(f"project '{project_name}' not found", EXIT_NOT_FOUND, "not_found")
        goal_raw = params.get("goal") if params.get("goal") is not None else params.get("prompt")
        if not isinstance(goal_raw, str) or not goal_raw.strip():
            raise RpcError("project goal is required", EXIT_USAGE, "invalid_params")
        goal = goal_raw.strip()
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
        now = time.time()
        plan: dict[str, Any] = {
            "status": "running",
            "goal": goal,
            "summary": "",
            "tasks": [],
            "error": None,
            "hint": None,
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
        run_task = asyncio.create_task(self._run_project_plan(project_name, goal, plan))
        self.plan_tasks[project_name] = run_task

        def _done(done_task: asyncio.Task[None], key: str = project_name) -> None:
            if self.plan_tasks.get(key) is done_task:
                self.plan_tasks.pop(key, None)

        run_task.add_done_callback(_done)
        return {
            "project": self._project_view(self.db.get_project(project_name) or project),
            "started": True,
        }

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
        timeout = float(self.cfg["delegate_timeout"])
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
                    total_timeout=timeout,
                    cwd=cwd,
                )
            else:
                res = await self._external_delegate(
                    orch,
                    full_prompt,
                    role_name="planner",
                    total_timeout=timeout,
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
        target = targets[0]
        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt},
        ]
        try:
            result = await asyncio.to_thread(
                chat_completion, target, messages, float(self.cfg["provider_timeout"])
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
            raise self._provider_rpc_error(exc) from exc
        self._record_provider_success(target["provider"], target["model"], account=target.get("account"))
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

    async def _delegate_project_task(
        self, project: dict[str, Any], worker: dict[str, Any], task: dict[str, Any]
    ) -> dict[str, Any]:
        role = task.get("role") if task.get("role") in SUBAGENT_ROLES else None
        if not role:
            role = worker.get("role") if worker.get("role") in SUBAGENT_ROLES else DEFAULT_ROLE
        agent = str(worker.get("agent") or "freehive").strip().lower()
        system_note = (
            PROJECT_TASK_SYSTEM_NOTE
            + f"\nProject: {project['name']}\nWorkspace directory: {project['directory']}"
        )
        params: dict[str, Any] = {
            "prompt": task["prompt"],
            "role": role,
            "system": system_note,
            "timeout": float(self.cfg["delegate_timeout"]),
        }
        if agent == "freehive":
            params["provider"] = worker.get("provider") or "auto"
            if worker.get("model"):
                params["model"] = worker["model"]
        else:
            params["agent"] = agent
            params["cwd"] = project["directory"]
            if agent_allows_model(agent) and worker.get("model"):
                params["model"] = worker["model"]
        return await self.rpc_delegate_run(params, None)  # type: ignore[arg-type]

    def _fail_project_plan(
        self,
        project_name: str,
        plan: dict[str, Any],
        error: str,
        *,
        hint: str | None = None,
        started: float,
    ) -> None:
        plan["status"] = "failed"
        plan["error"] = error
        plan["hint"] = hint
        plan["finished_at"] = iso_time(time.time())
        plan["elapsed_ms"] = int(max(0.0, time.time() - started) * 1000)
        with suppress(Exception):
            self.db.set_project_plan(project_name, plan, time.time())

    async def _run_project_plan(
        self, project_name: str, goal: str, plan: dict[str, Any]
    ) -> None:
        started = time.time()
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
            prompt_lines.append(f"Goal and instructions:\n{goal}")
            if worker_text:
                prompt_lines.append(f"Available worker agents:\n{worker_text}")
            else:
                prompt_lines.append("Worker agents: use the automatic free-model pool.")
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
            self.db.set_project_plan(project_name, plan, time.time())
            for index, task in enumerate(tasks):
                task_started = time.time()
                worker = self._pick_project_worker(workers, str(task.get("role") or DEFAULT_ROLE), index)
                task["agent"] = worker.get("name")
                task["worker"] = (
                    f"{worker.get('agent') or 'freehive'}"
                    + (f"/{worker.get('provider')}" if worker.get("provider") else "")
                )
                task["status"] = "running"
                self.db.set_project_plan(project_name, plan, time.time())
                try:
                    res = await self._delegate_project_task(project, worker, task)
                    task["status"] = "succeeded"
                    task["answer"] = res.get("answer") or ""
                    task["provider"] = res.get("provider")
                    task["model"] = res.get("model")
                    if res.get("account"):
                        task["account"] = res.get("account")
                    if res.get("changed_files"):
                        task["changed_files"] = res.get("changed_files")
                except RpcError as exc:
                    task["status"] = "failed"
                    task["error"] = exc.message
                    if isinstance(exc.data, dict) and exc.data.get("hint"):
                        task["hint"] = exc.data.get("hint")
                except Exception as exc:  # defensive
                    task["status"] = "failed"
                    task["error"] = str(exc)
                task["elapsed_ms"] = int(max(0.0, time.time() - task_started) * 1000)
                self.db.set_project_plan(project_name, plan, time.time())
            plan["status"] = "succeeded"
            plan["error"] = None
            plan["hint"] = None
            plan["finished_at"] = iso_time(time.time())
            plan["elapsed_ms"] = int(max(0.0, time.time() - started) * 1000)
            self.db.set_project_plan(project_name, plan, time.time())
        except asyncio.CancelledError:
            self._fail_project_plan(project_name, plan, "Plan was interrupted.", started=started)
            raise
        except RpcError as exc:
            hint = exc.data.get("hint") if isinstance(exc.data, dict) else None
            self._fail_project_plan(project_name, plan, exc.message, hint=hint, started=started)
        except Exception as exc:  # defensive
            self._fail_project_plan(project_name, plan, f"Plan failed: {exc}", started=started)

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
        refresh = bool(params.get("refresh"))
        try:
            return await asyncio.to_thread(
                self.registry.list_models,
                requested,
                refresh=refresh,
                timeout=min(6.0, float(self.cfg["provider_timeout"])),
            )
        except ProviderError as exc:
            raise self._provider_rpc_error(exc) from exc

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

    def _bump_delegate_provider(self, provider_id: str, ok: bool) -> None:
        by_provider = self.delegate_stats.setdefault("by_provider", {})
        entry = by_provider.setdefault(provider_id, {"attempts": 0, "successes": 0, "failures": 0})
        entry["attempts"] = int(entry.get("attempts") or 0) + 1
        if ok:
            entry["successes"] = int(entry.get("successes") or 0) + 1
        else:
            entry["failures"] = int(entry.get("failures") or 0) + 1

    async def rpc_delegate_run(self, params: dict[str, Any], conn: Connection) -> dict[str, Any]:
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
                return await self._tui_delegate(
                    prompt,
                    role_name=role_name,
                    total_timeout=total_timeout,
                    cwd=cwd_param,
                )
            return await self._external_delegate(
                agent,
                prompt,
                role_name=role_name,
                total_timeout=total_timeout,
                cwd=cwd_param,
                model=model_override,
            )
        targets = await self._resolve_route(provider_override, model_override, role=role_name)
        system_prompt = SUBAGENT_ROLES[role_name]["prompt"]
        if extra_system:
            system_prompt += "\n\nAdditional caller instructions:\n" + extra_system

        if self.delegate_sem is None:
            self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
        loop = asyncio.get_running_loop()
        run_started = time.time()
        attempts: list[dict[str, Any]] = []
        last_error: str | None = None
        last_hint: str | None = None
        stats = self.delegate_stats
        timed_out = False
        provider_timeout = float(self.cfg["provider_timeout"])

        async with self.delegate_sem:
            stats["total"] = int(stats.get("total") or 0) + 1
            deadline = loop.time() + total_timeout
            for idx, target in enumerate(targets):
                remaining = deadline - loop.time()
                if remaining <= 0.02:
                    timed_out = True
                    break
                call_timeout = min(provider_timeout, remaining)
                attempt_started = time.time()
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
                    if loop.time() >= deadline - 0.02:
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
                message = f"Delegation timed out after {total_timeout:g}s."
                if last_error:
                    message += f" Last error: {last_error}"
                raise RpcError(message, EXIT_TIMEOUT, "timeout", data)
            stats["failed"] = int(stats.get("failed") or 0) + 1
            message = "All subagent targets failed."
            if last_error:
                message += f" Last error: {last_error}"
            raise RpcError(message, EXIT_RUN_FAILED, "delegate_failed", data)

    async def _tui_delegate(
        self,
        prompt: str,
        *,
        role_name: str,
        total_timeout: float,
        cwd: str | None = None,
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
        if self.delegate_sem is None:
            self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
        stats = self.delegate_stats
        role_prompt = SUBAGENT_ROLES[role_name]["prompt"]
        composed = f"[Act as a {role_name} subagent. {role_prompt}]\n\n{prompt}"
        started = time.time()
        attempts: list[dict[str, Any]] = []
        rows = self._tui_dim("FH_TUI_ROWS", DEFAULT_ROWS, MIN_ROWS, MAX_ROWS)
        cols = self._tui_dim("FH_TUI_COLS", DEFAULT_COLS, MIN_COLS, MAX_COLS)
        async with self.delegate_sem:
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
                res = await task.run(timeout=total_timeout)
            finally:
                if temp_dir:
                    shutil.rmtree(temp_dir, ignore_errors=True)
        elapsed_ms = int((time.time() - started) * 1000)
        status_value = str(res.get("status") or "failed")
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
        }
        if status_value == "timeout":
            stats["timed_out"] = int(stats.get("timed_out") or 0) + 1
            message = f"Delegation timed out after {total_timeout:g}s."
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
        total_timeout: float,
        cwd: str | None = None,
        model: str | None = None,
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
        if self.delegate_sem is None:
            self.delegate_sem = asyncio.Semaphore(max(1, int(self.cfg["delegate_concurrency"])))
        stats = self.delegate_stats
        role_prompt = SUBAGENT_ROLES[role_name]["prompt"]
        composed = f"[Act as a {role_name} subagent. {role_prompt}]\n\n{prompt}"
        started = time.time()
        attempts: list[dict[str, Any]] = []
        async with self.delegate_sem:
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
                res = await task.run(timeout=total_timeout)
            finally:
                if temp_dir:
                    shutil.rmtree(temp_dir, ignore_errors=True)
        elapsed_ms = int((time.time() - started) * 1000)
        status_value = str(res.get("status") or "failed")
        model_value = str(res.get("model") or model or agent)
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
        }
        if status_value == "timeout":
            stats["timed_out"] = int(stats.get("timed_out") or 0) + 1
            message = f"Delegation timed out after {total_timeout:g}s."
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
            inst_provider = self._effective_provider(inst.get("provider"))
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
            inst = self.db.get_instance(sch["instance"])
            if inst is None:
                self.db.update_schedule(sch["id"], status="failed", error="instance not found")
                self.log.warning("schedule %s failed: instance %s not found", sch["id"], sch["instance"])
                continue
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
    logger = logging.getLogger("freehive.service")
    logger.setLevel(logging.INFO)
    logger.handlers.clear()
    logger.propagate = False
    try:
        data_dir().mkdir(parents=True, exist_ok=True, mode=0o700)
        with suppress(OSError):
            os.chmod(data_dir(), 0o700)
        fd = os.open(str(log_path()), os.O_WRONLY | os.O_CREAT | os.O_APPEND, 0o600)
        with suppress(OSError):
            os.chmod(log_path(), 0o600)
        handler = logging.StreamHandler(os.fdopen(fd, "a", buffering=1, encoding="utf-8"))
        handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(message)s"))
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
