"""FreeHive web dashboard and JSON API.

A small HTTP server built on ``http.server`` (Python standard library only).
It is a client of the FreeHive service: every API route forwards to the
service's Unix-socket JSON-RPC methods. It also serves the single-page
dashboard from ``freehive.static``.

By default the server listens on 127.0.0.1. Browsers exchange the access token
for an HttpOnly, SameSite=Lax session cookie; API clients can also send the
token in the ``X-FH-Token`` header. The token comes from ``--token``,
``FH_WEB_TOKEN``, or ``<data_dir>/web.token`` (created with mode 0600 on first
use). Provider API keys are never stored in or sent to the browser.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import hashlib
import hmac
import ipaddress
import json
import logging
import os
import secrets
import signal
import sys
import threading
import time
import urllib.parse
from dataclasses import dataclass
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable

from .common import (
    EXIT_NOT_FOUND,
    EXIT_USAGE,
    VERSION,
    RpcError,
    data_dir,
    iso_time,
)
from .webui import INDEX_HTML_BYTES

log = logging.getLogger(__name__)

MAX_BODY = 4 * 1024 * 1024
TERMINAL_RUN_STATUSES = ("succeeded", "failed", "cancelled", "interrupted")
SESSION_COOKIE = "fh_session"
SESSION_TTL = 8 * 3600
AUTH_FAILURE_LIMIT = 10
AUTH_BACKOFF_BASE = 1.0
AUTH_BACKOFF_MAX = 30.0

STATIC_DIR = Path(__file__).resolve().parent / "static"
STATIC_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon",
}

INDEX_CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self'; "
    "img-src 'self' data:; connect-src 'self'; frame-src 'self'; "
    "frame-ancestors 'self'; base-uri 'none'; form-action 'self'"
)

# Hive 3D: a separate Vite + Three.js project served locally at /hive3d/.
HIVE3D_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm",
    ".txt": "text/plain; charset=utf-8",
}
HIVE3D_CSP = (
    "default-src 'self'; script-src 'self'; style-src 'self'; "
    "connect-src 'self'; img-src 'self' data:; frame-ancestors 'self'"
)


class ApiError(Exception):
    def __init__(self, status: int, message: str, data: dict[str, Any] | None = None, kind: str | None = None) -> None:
        super().__init__(message)
        self.status = status
        self.message = message
        self.data = dict(data or {})
        self.kind = kind or str(self.data.get("kind") or "api_error")

    def payload(self) -> dict[str, Any]:
        body: dict[str, Any] = {"error": self.message, "kind": self.kind}
        for key, value in self.data.items():
            if key not in ("exit_code", "kind", "error"):
                body[key] = value
        return body


def hive3d_dist_dir() -> Path:
    """Folder with the built Hive 3D bundle (override with FH_HIVE3D_DIR)."""
    override = os.environ.get("FH_HIVE3D_DIR")
    base = Path(override).expanduser() if override else Path(__file__).resolve().parent.parent / "hive3d" / "dist"
    return base.resolve()


def _read_jailed(root: Path, rel: str) -> Path:
    target = (root / rel).resolve()
    try:
        inside = os.path.commonpath([str(root), str(target)]) == str(root)
    except ValueError:
        inside = False
    if not inside or not target.is_file():
        raise ApiError(404, "not found", kind="not_found")
    return target


def load_static_asset(segs: list[str]) -> tuple[bytes, str]:
    """Read one dashboard static file behind a path jail."""
    if segs[:1] != ["static"]:
        raise ApiError(404, "not found", kind="not_found")
    target = _read_jailed(STATIC_DIR, "/".join(segs[1:]))
    try:
        body = target.read_bytes()
    except OSError as exc:
        raise ApiError(500, f"could not read static asset: {exc}") from exc
    return body, STATIC_TYPES.get(target.suffix.lower(), "application/octet-stream")


def load_hive3d_asset(segs: list[str]) -> tuple[bytes, str]:
    """Read one static Hive 3D file behind a path jail. Raises ApiError."""
    root = hive3d_dist_dir()
    if not (root / "index.html").is_file():
        raise ApiError(
            503,
            "Hive 3D is not built",
            {
                "hint": "Run 'npm install' and 'npm run build' in the hive3d folder, "
                "or set FH_HIVE3D_DIR to a built folder."
            },
            kind="hive3d_not_built",
        )
    rel = "index.html" if segs == ["hive3d"] else "/".join(segs[1:])
    target = _read_jailed(root, rel)
    try:
        body = target.read_bytes()
    except OSError as exc:
        raise ApiError(500, f"could not read Hive 3D asset: {exc}") from exc
    return body, HIVE3D_TYPES.get(target.suffix.lower(), "application/octet-stream")


def etag_for_bytes(body: bytes) -> str:
    return '"' + hashlib.sha256(body).hexdigest()[:16] + '"'


def _etag_matches(header: str | None, etag: str) -> bool:
    if not header:
        return False
    for item in header.split(","):
        value = item.strip()
        if value in ("*", etag) or value == "W/" + etag:
            return True
    return False


def load_or_create_token(explicit: str | None = None) -> str:
    if explicit and explicit.strip():
        return explicit.strip()
    env_token = os.environ.get("FH_WEB_TOKEN")
    if env_token and env_token.strip():
        return env_token.strip()
    path = data_dir() / "web.token"
    try:
        if path.is_file():
            token = path.read_text(encoding="utf-8").strip()
            if token:
                return token
    except OSError:
        pass
    token = secrets.token_urlsafe(24)
    try:
        data_dir().mkdir(parents=True, exist_ok=True, mode=0o700)
        fd = os.open(str(path), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        try:
            os.write(fd, (token + "\n").encode("utf-8"))
        finally:
            os.close(fd)
    except OSError:
        pass
    return token


def build_web_url(host: str, port: int) -> str:
    display = (host or "127.0.0.1").strip()
    if display in ("0.0.0.0", "::", ""):
        display = "127.0.0.1"
    if ":" in display and not display.startswith("["):
        display = f"[{display}]"
    return f"http://{display}:{int(port)}/"


def is_loopback_host(host: str) -> bool:
    text = (host or "").strip().strip("[]")
    if text.lower() == "localhost":
        return True
    try:
        return ipaddress.ip_address(text).is_loopback
    except ValueError:
        return False


def _rpc_error_to_api(exc: RpcError) -> ApiError:
    status = 500
    if exc.exit_code == EXIT_NOT_FOUND or exc.kind == "not_found":
        status = 404
    elif exc.exit_code == EXIT_USAGE or exc.kind in (
        "invalid_params",
        "unknown_provider",
        "invalid_role",
    ):
        status = 400
    elif exc.kind in (
        "already_exists",
        "instance_busy",
        "run_inactive",
        "already_finished",
        "already_decided",
        "already_fired",
        "run_failed",
    ):
        status = 409
    elif exc.kind == "timeout":
        status = 504
    elif exc.kind in ("delegate_failed", "no_provider", "needs_key", "needs_config", "provider_disabled"):
        status = 502
    elif exc.kind == "keystore_error":
        status = 503
    return ApiError(status, exc.message, exc.data, exc.kind)


def rpc(method: str, params: dict[str, Any] | None = None, timeout: float | None = 60.0) -> Any:
    """Call one FreeHive service RPC from a request thread."""
    from .cli import ServiceUnavailable, rpc_call

    try:
        return asyncio.run(rpc_call(method, params or {}, timeout=timeout, ensure=False))
    except RpcError as exc:
        raise _rpc_error_to_api(exc) from exc
    except ServiceUnavailable as exc:
        raise ApiError(503, str(exc), kind="service_unavailable") from exc
    except ApiError:
        raise
    except Exception as exc:
        raise ApiError(500, f"internal error: {exc}") from exc


def rpc_many(calls: list[tuple[str, dict[str, Any], float | None]]) -> list[Any]:
    """Call several service RPCs in parallel on one event loop."""
    from .cli import ServiceUnavailable, rpc_call

    async def _gather() -> list[Any]:
        return await asyncio.gather(
            *(rpc_call(method, params, timeout=timeout, ensure=False) for method, params, timeout in calls)
        )

    try:
        return list(asyncio.run(_gather()))
    except RpcError as exc:
        raise _rpc_error_to_api(exc) from exc
    except ServiceUnavailable as exc:
        raise ApiError(503, str(exc), kind="service_unavailable") from exc
    except ApiError:
        raise
    except Exception as exc:
        raise ApiError(500, f"internal error: {exc}") from exc


def _require(body: dict[str, Any], key: str) -> Any:
    if key not in body or body[key] is None or body[key] == "":
        raise ApiError(400, f"'{key}' is required", kind="invalid_params")
    return body[key]


def _optional(body: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for key in keys:
        value = body.get(key)
        if value is None:
            continue
        if isinstance(value, str) and not value.strip():
            continue
        out[key] = value
    return out


class WebServer:
    def __init__(
        self,
        host: str = "127.0.0.1",
        port: int = 8787,
        token: str | None = None,
        verbose: bool = False,
        restart_handler: Callable[[], Any] | None = None,
        allow_remote: bool = False,
    ) -> None:
        self.host = (host or "127.0.0.1").strip()
        env_remote = os.environ.get("FH_WEB_ALLOW_REMOTE", "").strip().lower() in ("1", "true", "yes")
        self.allow_remote = bool(allow_remote or env_remote)
        if not is_loopback_host(self.host) and not self.allow_remote:
            raise ValueError(
                f"refusing to bind to non-loopback address '{self.host}' without --allow-remote"
            )
        self.token = load_or_create_token(token)
        self.verbose = bool(verbose)
        self.restart_handler = restart_handler
        self._sessions: dict[str, float] = {}
        self._sessions_lock = threading.Lock()
        self._auth_lock = threading.Lock()
        self._auth_failures: dict[str, tuple[int, float]] = {}
        handler = make_handler(self)
        self.httpd = ThreadingHTTPServer((self.host, int(port)), handler)
        self.httpd.daemon_threads = True
        self.port = int(self.httpd.server_address[1])

    def url(self) -> str:
        return build_web_url(self.host, self.port)

    def create_session(self) -> tuple[str, int]:
        sid = secrets.token_urlsafe(32)
        now = time.time()
        expiry = now + SESSION_TTL
        with self._sessions_lock:
            self._sessions = {key: exp for key, exp in self._sessions.items() if exp > now}
            if len(self._sessions) >= 64:
                oldest = min(self._sessions, key=lambda key: self._sessions[key])
                self._sessions.pop(oldest, None)
            self._sessions[sid] = expiry
        return sid, int(SESSION_TTL)

    def validate_session(self, sid: str | None) -> bool:
        if not sid:
            return False
        now = time.time()
        with self._sessions_lock:
            expiry = self._sessions.get(sid)
            if expiry is None:
                return False
            if expiry <= now:
                self._sessions.pop(sid, None)
                return False
            return True

    def revoke_session(self, sid: str | None) -> None:
        if not sid:
            return
        with self._sessions_lock:
            self._sessions.pop(sid, None)

    def auth_blocked(self, remote: str) -> float:
        with self._auth_lock:
            record = self._auth_failures.get(remote)
            if record is None:
                return 0.0
            remaining = record[1] - time.time()
            return remaining if remaining > 0 else 0.0

    def note_auth_failure(self, remote: str) -> None:
        now = time.time()
        with self._auth_lock:
            failures, _until = self._auth_failures.get(remote, (0, 0.0))
            failures += 1
            until = 0.0
            if failures >= AUTH_FAILURE_LIMIT:
                backoff = min(AUTH_BACKOFF_MAX, AUTH_BACKOFF_BASE * (2 ** (failures - AUTH_FAILURE_LIMIT)))
                until = now + backoff
            self._auth_failures[remote] = (failures, until)

    def note_auth_success(self, remote: str) -> None:
        with self._auth_lock:
            self._auth_failures.pop(remote, None)

    def serve_forever(self) -> None:
        self.httpd.serve_forever(poll_interval=0.2)

    def shutdown(self) -> None:
        with contextlib.suppress(Exception):
            self.httpd.shutdown()
        with contextlib.suppress(Exception):
            self.httpd.server_close()


# ---------------------------------------------------------------------------
# Route table and handlers
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class Route:
    method: str
    pattern: tuple[str, ...]
    rpc_method: str | None = None
    handler: Callable[["RouteContext"], Any] | None = None
    required: tuple[str, ...] = ()
    optional: tuple[str, ...] = ()
    query: tuple[str, ...] = ()
    flags: tuple[str, ...] = ()
    path_map: tuple[tuple[str, str], ...] = ()
    fixed: tuple[tuple[str, Any], ...] = ()
    defaults: tuple[tuple[str, Any], ...] = ()
    body_passthrough: bool = False
    timeout: float = 60.0


@dataclass
class RouteContext:
    app: WebServer
    path: dict[str, str]
    query: dict[str, list[str]]
    body: dict[str, Any]


def health_payload() -> dict[str, Any]:
    payload: dict[str, Any] = {
        "ok": True,
        "name": "freehive-web",
        "version": VERSION,
        "service": "ok",
    }
    try:
        rpc("service.status", {}, timeout=1.0)
    except Exception:
        payload["ok"] = False
        payload["service"] = "unavailable"
    return payload


def _overview(ctx: RouteContext) -> dict[str, Any]:
    results = rpc_many(
        [
            ("service.status", {}, 60.0),
            ("status.get", {}, 60.0),
            ("run.list", {"limit": 50}, 60.0),
            ("instance.list", {}, 60.0),
            ("providers.list", {}, 60.0),
            ("usage.get", {}, 60.0),
            ("schedule.list", {}, 60.0),
            ("tui.list", {}, 60.0),
            ("subagents.list", {}, 60.0),
        ]
    )
    service, overview, runs_res, instances_res, providers_list, usage, schedules_res, tui, subagents = results
    providers = providers_list.get("providers") or []
    return {
        "generated_at": iso_time(time.time()),
        "service": service,
        "status": overview,
        "runs": runs_res.get("runs") or [],
        "instances": instances_res.get("instances") or [],
        "providers": providers,
        "providers_ready": providers_list.get("ready", 0),
        "providers_total": len(providers),
        "usage": usage,
        "schedules": schedules_res.get("schedules") or [],
        "tui": tui,
        "agents": subagents.get("agents") or [],
        "roles": subagents.get("roles") or [],
        "pending_approvals": overview.get("pending_approvals") or [],
    }


def _session_detail(ctx: RouteContext) -> dict[str, Any]:
    session_id = ctx.path["session_id"]
    status_value = rpc("status.get", {"id": session_id})
    if status_value.get("type") != "session":
        raise ApiError(404, f"session '{session_id}' not found", kind="not_found")
    diagnostics = rpc("diagnostics.get", {"session": session_id})
    logs = rpc("logs.get", {"session": session_id})
    events = logs.get("events") or []
    try:
        limit = max(1, min(5000, int((ctx.query.get("event_limit") or ["400"])[0])))
    except ValueError:
        limit = 400
    return {
        "status": status_value,
        "diagnostics": diagnostics,
        "events": events[-limit:],
        "events_total": len(events),
    }


def _run_detail(ctx: RouteContext) -> dict[str, Any]:
    run_id = ctx.path["run_id"]
    run_data = rpc("status.get", {"id": run_id})
    if run_data.get("type") != "run":
        raise ApiError(404, f"run '{run_id}' not found", kind="not_found")
    session_id = run_data.get("session_id")
    run_events: list[dict[str, Any]] = []
    if session_id:
        with contextlib.suppress(ApiError):
            all_events = rpc("logs.get", {"session": session_id}).get("events") or []
            run_events = [ev for ev in all_events if ev.get("run_id") == run_id]
    result = None
    if run_data.get("status") in TERMINAL_RUN_STATUSES:
        with contextlib.suppress(ApiError):
            result = rpc("result.get", {"run": run_id})
    return {"run": run_data, "events": run_events, "result": result}


def _approvals(ctx: RouteContext) -> dict[str, Any]:
    overview = rpc("status.get", {})
    return {"approvals": overview.get("pending_approvals") or []}


def _tui_detail(ctx: RouteContext) -> Any:
    params: dict[str, Any] = {"id": ctx.path["id"]}
    if (ctx.query.get("chat") or ["1"])[0] in ("0", "false", "no"):
        params["chat"] = False
    return rpc("tui.get", params)


def _restart(ctx: RouteContext) -> Any:
    app = ctx.app
    if app.restart_handler is not None:
        try:
            result = app.restart_handler()
        except Exception as exc:
            raise ApiError(
                503, str(exc) or "could not restart the service", kind="service_unavailable"
            ) from exc
        return result if isinstance(result, dict) else {"restarting": True}
    from .cli import ServiceUnavailable, restart_service_daemon

    try:
        info = asyncio.run(restart_service_daemon())
    except ServiceUnavailable as exc:
        raise ApiError(503, str(exc), kind="service_unavailable") from exc
    return {"restarted": True, "service": info}


def _notification_read(ctx: RouteContext) -> Any:
    if ctx.body.get("all"):
        return rpc("notification.read_all", {})
    return rpc("notification.read", {"id": _require(ctx.body, "id")})


def _plan_approve(ctx: RouteContext) -> Any:
    params: dict[str, Any] = {"project": ctx.path["project"]}
    if ctx.body.get("reviewed_shell_tests") is not None:
        params["reviewed_shell_tests"] = ctx.body["reviewed_shell_tests"]
    return rpc("project.plan.approve", params)


def _task_restart(ctx: RouteContext) -> Any:
    params: dict[str, Any] = {"project": ctx.path["project"]}
    task = ctx.body.get("task") if ctx.body.get("task") is not None else ctx.body.get("task_id")
    if task is not None:
        params["task"] = task
    for key in ("dependents", "include_dependents", "failed", "all", "feedback"):
        if ctx.body.get(key) is not None:
            params[key] = ctx.body[key]
    return rpc("project.task.restart", params)


def _session_cancel(ctx: RouteContext) -> dict[str, Any]:
    session_id = ctx.path["session_id"]
    status_value = rpc("status.get", {"id": session_id})
    if status_value.get("type") != "session":
        raise ApiError(404, f"session '{session_id}' not found", kind="not_found")
    cancelled: list[dict[str, Any]] = []
    for run in status_value.get("runs") or []:
        if run.get("status") in ("queued", "running", "waiting_for_input"):
            try:
                cancelled.append(rpc("run.cancel", {"run": run["id"]}))
            except ApiError as exc:
                cancelled.append({"run_id": run["id"], "status": "error", "error": exc.message})
    return {"session_id": session_id, "cancelled": cancelled}


def _approval_approve(ctx: RouteContext) -> Any:
    params: dict[str, Any] = {"request": ctx.path["id"]}
    if ctx.body.get("for_run") is True or ctx.body.get("approve_all") is True:
        params["for_run"] = True
    return rpc("approve.request", params)


def _tui_input(ctx: RouteContext) -> Any:
    params: dict[str, Any] = {"id": ctx.path["id"]}
    if "text" in ctx.body and ctx.body["text"] is not None:
        params["text"] = ctx.body["text"]
    if "keys" in ctx.body and ctx.body["keys"] is not None:
        params["keys"] = ctx.body["keys"]
    if ctx.body.get("enter"):
        params["enter"] = True
    return rpc("tui.input", params)


ROUTES: list[Route] = [
    # GET
    Route("GET", ("api", "health"), handler=lambda ctx: health_payload()),
    Route("GET", ("api", "service"), rpc_method="service.status"),
    Route("GET", ("api", "overview"), handler=_overview),
    Route("GET", ("api", "sessions"), rpc_method="session.list", query=("instance", "limit")),
    Route("GET", ("api", "sessions", "{session_id}"), handler=_session_detail),
    Route("GET", ("api", "runs"), rpc_method="run.list", query=("limit",)),
    Route("GET", ("api", "runs", "{run_id}"), handler=_run_detail),
    Route("GET", ("api", "settings"), rpc_method="settings.get"),
    Route("GET", ("api", "notifications"), rpc_method="notification.list", query=("limit",), flags=("unread",)),
    Route("GET", ("api", "projects", "folders"), rpc_method="project.folders", query=("path",)),
    Route("GET", ("api", "folders"), rpc_method="project.folders", query=("path",)),
    Route("GET", ("api", "projects"), rpc_method="project.list"),
    Route("GET", ("api", "projects", "{project}", "plans"), rpc_method="project.plans"),
    Route(
        "GET",
        ("api", "projects", "{project}", "reviews"),
        rpc_method="project.task.review",
        query=("task", "status", "limit"),
    ),
    Route("GET", ("api", "projects", "{name}"), rpc_method="project.get"),
    Route("GET", ("api", "instances"), rpc_method="instance.list"),
    Route("GET", ("api", "schedules"), rpc_method="schedule.list"),
    Route("GET", ("api", "approvals"), handler=_approvals),
    Route("GET", ("api", "providers"), rpc_method="providers.list"),
    Route("GET", ("api", "auth"), rpc_method="auth.status", query=("provider",)),
    Route("GET", ("api", "limits"), rpc_method="limits.get", query=("provider",), flags=("refresh",), timeout=120.0),
    Route("GET", ("api", "models"), rpc_method="models.get", query=("provider",), flags=("refresh",), timeout=120.0),
    Route("GET", ("api", "usage"), rpc_method="usage.get"),
    Route("GET", ("api", "subagents"), rpc_method="subagents.list"),
    Route("GET", ("api", "tui"), rpc_method="tui.list"),
    Route("GET", ("api", "tui", "{id}"), handler=_tui_detail),
    Route("GET", ("api", "tui", "{id}", "chat"), rpc_method="tui.chat"),
    # POST
    Route("POST", ("api", "service", "restart"), handler=_restart),
    Route(
        "POST",
        ("api", "settings"),
        rpc_method="settings.update",
        body_passthrough=True,
    ),
    Route(
        "POST",
        ("api", "settings", "update"),
        rpc_method="settings.update",
        body_passthrough=True,
    ),
    Route("POST", ("api", "notifications", "read"), handler=_notification_read),
    Route("POST", ("api", "notifications", "read-all"), rpc_method="notification.read_all"),
    Route("POST", ("api", "notifications", "clear"), rpc_method="notification.clear"),
    Route("POST", ("api", "notifications", "{id}", "read"), rpc_method="notification.read"),
    Route(
        "POST",
        ("api", "projects"),
        rpc_method="project.create",
        required=("name",),
        optional=("description", "orchestrator", "model", "directory", "folder", "existing_folder"),
    ),
    Route(
        "POST",
        ("api", "projects", "{project}", "update"),
        rpc_method="project.update",
        path_map=(("project", "name"),),
        optional=("description", "orchestrator", "model"),
    ),
    Route(
        "POST",
        ("api", "projects", "{project}", "agents"),
        rpc_method="project.agent.add",
        required=("name",),
        optional=("agent", "role", "provider", "model"),
    ),
    Route(
        "POST",
        ("api", "projects", "{project}", "plan"),
        rpc_method="project.plan",
        optional=("goal", "plan_path"),
    ),
    Route(
        "POST", ("api", "projects", "{project}", "plan", "cancel"), rpc_method="project.plan.cancel"
    ),
    Route(
        "POST",
        ("api", "projects", "{project}", "plan", "update"),
        rpc_method="project.plan.update",
        optional=("document", "tasks", "request", "goal", "summary", "requirements", "tests"),
    ),
    Route(
        "POST",
        ("api", "projects", "{project}", "plan", "revise"),
        rpc_method="project.plan.revise",
        optional=(
            "feedback",
            "instructions",
            "message",
            "document",
            "tasks",
            "request",
            "goal",
            "summary",
            "requirements",
            "tests",
        ),
    ),
    Route("POST", ("api", "projects", "{project}", "plan", "approve"), handler=_plan_approve),
    Route("POST", ("api", "projects", "{project}", "tasks", "restart"), handler=_task_restart),
    Route(
        "POST",
        ("api", "projects", "{project}", "tasks", "{task}", "review"),
        rpc_method="project.task.review",
        fixed=(("run", True),),
        optional=("provider", "model", "reviewer_provider", "reviewer_model", "timeout"),
        timeout=300.0,
    ),
    Route(
        "POST",
        ("api", "projects", "{project}", "tasks", "cancel"),
        rpc_method="project.task.cancel",
        required=("task",),
    ),
    Route(
        "POST",
        ("api", "projects", "{project}", "terminal"),
        rpc_method="project.terminal",
        optional=("rows", "cols"),
    ),
    Route(
        "POST",
        ("api", "instances"),
        rpc_method="instance.create",
        required=("name", "dir"),
        optional=("provider", "model", "agent"),
    ),
    Route(
        "POST",
        ("api", "runs"),
        rpc_method="run.create",
        required=("instance", "prompt"),
        optional=("provider", "model"),
    ),
    Route(
        "POST",
        ("api", "runs", "{run_id}", "cancel"),
        rpc_method="run.cancel",
        path_map=(("run_id", "run"),),
    ),
    Route(
        "POST",
        ("api", "sessions", "{session_id}", "send"),
        rpc_method="run.send",
        path_map=(("session_id", "session"),),
        required=("prompt",),
        optional=("provider", "model"),
    ),
    Route("POST", ("api", "sessions", "{session_id}", "cancel"), handler=_session_cancel),
    Route("POST", ("api", "approvals", "{id}", "approve"), handler=_approval_approve),
    Route(
        "POST",
        ("api", "approvals", "{id}", "deny"),
        rpc_method="deny.request",
        path_map=(("id", "request"),),
    ),
    Route(
        "POST",
        ("api", "schedules"),
        rpc_method="schedule.add",
        required=("instance", "prompt", "at"),
        optional=("provider", "model"),
    ),
    Route(
        "POST",
        ("api", "providers", "test"),
        rpc_method="providers.test",
        optional=("provider", "mode"),
        timeout=600.0,
    ),
    Route("POST", ("api", "providers", "reset"), rpc_method="providers.reset", optional=("provider",)),
    Route(
        "POST",
        ("api", "auth", "set"),
        rpc_method="auth.set",
        required=("provider", "key"),
        optional=("name",),
    ),
    Route(
        "POST",
        ("api", "auth", "remove"),
        rpc_method="auth.remove",
        required=("provider",),
        optional=("name",),
    ),
    Route(
        "POST",
        ("api", "delegate"),
        rpc_method="delegate.run",
        required=("prompt",),
        optional=("role", "provider", "model", "agent", "cwd", "system", "timeout"),
        timeout=3600.0,
    ),
    Route(
        "POST",
        ("api", "tui"),
        rpc_method="tui.create",
        required=("cwd",),
        optional=("name", "rows", "cols", "origin"),
        defaults=(("origin", "web"),),
        timeout=30.0,
    ),
    Route("POST", ("api", "tui", "{id}", "input"), handler=_tui_input),
    Route("POST", ("api", "tui", "{id}", "resize"), rpc_method="tui.resize", required=("rows", "cols")),
    Route("POST", ("api", "tui", "{id}", "close"), rpc_method="tui.close", timeout=30.0),
    # DELETE
    Route("DELETE", ("api", "notifications"), rpc_method="notification.clear"),
    Route("DELETE", ("api", "projects", "{name}"), rpc_method="project.remove"),
    Route(
        "DELETE",
        ("api", "projects", "{project}", "agents", "{name}"),
        rpc_method="project.agent.remove",
    ),
    Route("DELETE", ("api", "instances", "{name}"), rpc_method="instance.remove"),
    Route("DELETE", ("api", "schedules", "{id}"), rpc_method="schedule.remove"),
    Route("DELETE", ("api", "tui", "{id}"), rpc_method="tui.close", timeout=30.0),
]


def _match_route(method: str, segs: list[str]) -> tuple[Route, dict[str, str]] | None:
    for route in ROUTES:
        if route.method != method or len(route.pattern) != len(segs):
            continue
        path: dict[str, str] = {}
        matched = True
        for pattern, value in zip(route.pattern, segs):
            if pattern.startswith("{") and pattern.endswith("}"):
                path[pattern[1:-1]] = value
            elif pattern != value:
                matched = False
                break
        if matched:
            return route, path
    return None


def _route_handler(route: Route) -> Callable[[RouteContext], Any]:
    if route.handler is not None:
        return route.handler
    assert route.rpc_method is not None
    rpc_method = route.rpc_method
    path_map = dict(route.path_map)

    def handler(ctx: RouteContext) -> Any:
        params: dict[str, Any] = dict(route.fixed)
        for name, value in ctx.path.items():
            params[path_map.get(name, name)] = value
        for key, default_value in route.defaults:
            params.setdefault(key, default_value)
        for key in route.query:
            if ctx.query.get(key):
                params[key] = ctx.query[key][0]
        for key in route.flags:
            if (ctx.query.get(key) or ["0"])[0] in ("1", "true", "yes"):
                params[key] = True
        for key in route.required:
            params[key] = _require(ctx.body, key)
        for key in route.optional:
            opt_value = ctx.body.get(key)
            if opt_value is None:
                continue
            if isinstance(opt_value, str) and not opt_value.strip():
                continue
            params[key] = opt_value
        if route.body_passthrough:
            params.update(ctx.body)
        return rpc(rpc_method, params, timeout=route.timeout)

    return handler


def _dispatch_route(
    method: str, app: WebServer, segs: list[str], query: dict[str, list[str]], body: dict[str, Any]
) -> Any:
    found = _match_route(method, segs)
    if found is None:
        raise ApiError(404, "not found", kind="not_found")
    route, path = found
    ctx = RouteContext(app=app, path=path, query=query, body=body)
    return _route_handler(route)(ctx)


def handle_get(app: WebServer, segs: list[str], query: dict[str, list[str]]) -> Any:
    return _dispatch_route("GET", app, segs, query, {})


def handle_post(app: WebServer, segs: list[str], body: dict[str, Any]) -> Any:
    return _dispatch_route("POST", app, segs, {}, body)


def handle_delete(app: WebServer, segs: list[str]) -> Any:
    return _dispatch_route("DELETE", app, segs, {}, {})


# ---------------------------------------------------------------------------
# HTTP handler
# ---------------------------------------------------------------------------


def make_handler(app: WebServer) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version = f"FreeHiveWeb/{VERSION}"

        def log_message(self, fmt: str, *args: Any) -> None:  # noqa: A003
            if app.verbose:
                sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

        def _send(
            self,
            status: int,
            body: bytes,
            content_type: str,
            extra: dict[str, str] | None = None,
        ) -> None:
            headers = dict(extra or {})
            self.send_response(status)
            if status not in (204, 304):
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
            if not any(key.lower() == "cache-control" for key in headers):
                self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Connection", "close")
            for key, value in headers.items():
                self.send_header(key, value)
            self.end_headers()
            self.close_connection = True
            if status in (204, 304):
                return
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def _send_json(self, status: int, obj: Any, extra: dict[str, str] | None = None) -> None:
            body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self._send(status, body, "application/json; charset=utf-8", extra)

        def _remote(self) -> str:
            return str(self.client_address[0]) if self.client_address else "unknown"

        def _session_id(self) -> str | None:
            raw = self.headers.get("Cookie") or ""
            if not raw:
                return None
            cookie = SimpleCookie()
            with contextlib.suppress(Exception):
                cookie.load(raw)
            morsel = cookie.get(SESSION_COOKIE)
            return morsel.value if morsel is not None else None

        def _parse(self) -> tuple[list[str], dict[str, list[str]]]:
            parsed = urllib.parse.urlsplit(self.path)
            segs = [urllib.parse.unquote(part) for part in parsed.path.split("/") if part]
            query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
            return segs, query

        def _authorized(self) -> bool:
            remote = self._remote()
            if app.auth_blocked(remote) > 0:
                raise ApiError(
                    429,
                    "too many failed authentication attempts",
                    {"retry_after": int(app.auth_blocked(remote)) + 1},
                    kind="rate_limited",
                )
            bearer = ""
            auth = self.headers.get("Authorization") or ""
            if auth.lower().startswith("bearer "):
                bearer = auth[7:].strip()
            candidates = [self.headers.get("X-FH-Token"), bearer]
            saw_credential = False
            for candidate in candidates:
                if not candidate:
                    continue
                saw_credential = True
                if hmac.compare_digest(str(candidate), app.token):
                    app.note_auth_success(remote)
                    return True
            sid = self._session_id()
            if sid:
                saw_credential = True
                if app.validate_session(sid):
                    app.note_auth_success(remote)
                    return True
            if saw_credential:
                app.note_auth_failure(remote)
            return False

        def _read_body(self) -> dict[str, Any]:
            try:
                length = int(self.headers.get("Content-Length") or 0)
            except ValueError:
                raise ApiError(400, "invalid Content-Length", kind="invalid_params")
            if length < 0:
                raise ApiError(400, "invalid Content-Length", kind="invalid_params")
            if length > MAX_BODY:
                raise ApiError(413, "request body is too large", kind="too_large")
            raw = self.rfile.read(length) if length else b""
            if not raw.strip():
                return {}
            try:
                data = json.loads(raw.decode("utf-8"))
            except Exception as exc:
                raise ApiError(400, "invalid JSON body", kind="invalid_params") from exc
            if not isinstance(data, dict):
                raise ApiError(400, "JSON body must be an object", kind="invalid_params")
            return data

        def _login(self, body: dict[str, Any]) -> tuple[dict[str, Any], dict[str, str]]:
            remote = self._remote()
            blocked = app.auth_blocked(remote)
            if blocked > 0:
                raise ApiError(
                    429,
                    "too many failed authentication attempts",
                    {"retry_after": int(blocked) + 1},
                    kind="rate_limited",
                )
            token = body.get("token")
            candidate = token.strip() if isinstance(token, str) else ""
            if not candidate or not hmac.compare_digest(candidate, app.token):
                if candidate:
                    app.note_auth_failure(remote)
                raise ApiError(401, "invalid access token", kind="unauthorized")
            app.note_auth_success(remote)
            sid, ttl = app.create_session()
            cookie = f"{SESSION_COOKIE}={sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age={ttl}"
            return {"ok": True, "expires_in": ttl}, {"Set-Cookie": cookie}

        def _dispatch(self, method: str) -> None:
            segs, query = self._parse()
            if method == "GET" and not segs:
                self._send(
                    200,
                    INDEX_HTML_BYTES,
                    "text/html; charset=utf-8",
                    {"Content-Security-Policy": INDEX_CSP},
                )
                return
            if method == "GET" and segs == ["favicon.ico"]:
                self._send(204, b"", "image/x-icon")
                return
            if method == "GET" and segs[:1] == ["static"]:
                asset, content_type = load_static_asset(segs)
                etag = etag_for_bytes(asset)
                headers = {"ETag": etag, "Cache-Control": "no-cache"}
                status = 304 if _etag_matches(self.headers.get("If-None-Match"), etag) else 200
                self._send(status, b"" if status == 304 else asset, content_type, headers)
                return
            if method == "GET" and segs[:1] == ["hive3d"]:
                asset, content_type = load_hive3d_asset(segs)
                etag = etag_for_bytes(asset)
                headers = {
                    "ETag": etag,
                    "Cache-Control": "public, max-age=31536000, immutable",
                    "Content-Security-Policy": HIVE3D_CSP,
                }
                status = 304 if _etag_matches(self.headers.get("If-None-Match"), etag) else 200
                self._send(status, b"" if status == 304 else asset, content_type, headers)
                return
            body: dict[str, Any] | None = None
            if method == "POST":
                # Always consume the body first so an early error cannot leave
                # unread bytes on the connection.
                body = self._read_body()
            if segs[:1] != ["api"]:
                raise ApiError(404, "not found", kind="not_found")
            if method == "POST" and segs == ["api", "session"]:
                assert body is not None
                result, headers = self._login(body)
                self._send_json(200, result, headers)
                return
            if segs != ["api", "health"]:
                if not self._authorized():
                    raise ApiError(401, "missing or invalid token (run 'fh web' and paste the access token)", kind="unauthorized")
            if method == "DELETE" and segs == ["api", "session"]:
                app.revoke_session(self._session_id())
                clear = f"{SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
                self._send_json(200, {"ok": True}, {"Set-Cookie": clear})
                return
            if method == "GET":
                result = handle_get(app, segs, query)
                if segs == ["api", "health"]:
                    status = 200 if isinstance(result, dict) and result.get("ok") else 503
                    self._send_json(status, result)
                    return
            elif method == "POST":
                assert body is not None
                result = handle_post(app, segs, body)
            elif method == "DELETE":
                result = handle_delete(app, segs)
            else:
                raise ApiError(405, "method not allowed", kind="method_not_allowed")
            self._send_json(200, result)

        def _handle(self, method: str) -> None:
            try:
                self._dispatch(method)
            except ApiError as exc:
                self._send_json(exc.status, exc.payload())
            except (BrokenPipeError, ConnectionResetError):
                pass
            except Exception:  # pragma: no cover - defensive
                request_id = secrets.token_hex(6)
                log.exception("web request failed [%s] %s %s", request_id, method, self.path)
                self._send_json(
                    500,
                    {"error": "internal error", "kind": "internal_error", "request_id": request_id},
                )

        def do_GET(self) -> None:  # noqa: N802
            self._handle("GET")

        def do_POST(self) -> None:  # noqa: N802
            self._handle("POST")

        def do_DELETE(self) -> None:  # noqa: N802
            self._handle("DELETE")

        def do_PUT(self) -> None:  # noqa: N802
            self._handle("PUT")

        def do_PATCH(self) -> None:  # noqa: N802
            self._handle("PATCH")

        def do_OPTIONS(self) -> None:  # noqa: N802
            self._send(204, b"", "text/plain", {"Allow": "GET, POST, DELETE, OPTIONS"})

    return Handler


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="python -m freehive.web",
        description="Run the FreeHive web dashboard and JSON API.",
    )
    parser.add_argument("--host", default=os.environ.get("FH_WEB_HOST") or "127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.environ.get("FH_WEB_PORT") or 8787))
    parser.add_argument("--token", default=os.environ.get("FH_WEB_TOKEN") or None)
    parser.add_argument(
        "--allow-remote",
        action="store_true",
        help="Allow binding to a non-loopback address (use with care).",
    )
    parser.add_argument("--verbose", action="store_true")
    args = parser.parse_args(argv)
    try:
        server = WebServer(
            host=args.host,
            port=args.port,
            token=args.token,
            verbose=args.verbose,
            allow_remote=args.allow_remote,
        )
    except (OSError, ValueError) as exc:
        sys.stderr.write(f"error: could not start the web server on {args.host}:{args.port}: {exc}\n")
        return 1
    print(f"FreeHive web dashboard: {server.url()}", flush=True)
    print(f"Access token: {server.token}", flush=True)
    print("Press Ctrl+C to stop.", flush=True)

    def _stop(signum: int, frame: Any) -> None:
        raise KeyboardInterrupt

    for sig in (signal.SIGTERM, signal.SIGINT):
        with contextlib.suppress(NotImplementedError, ValueError):
            signal.signal(sig, _stop)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.shutdown()
    return 0


if __name__ == "__main__":
    sys.exit(main())
