"""FreeHive web dashboard and JSON API.

A small HTTP server built on ``http.server`` (Python standard library only).
It is a client of the FreeHive service: every API route forwards to the
service's Unix-socket JSON-RPC methods. It also serves the single-page
dashboard from ``freehive.webui``.

By default the server listens on 127.0.0.1 and requires an access token. The
token comes from ``--token``, ``FH_WEB_TOKEN``, or ``<data_dir>/web.token``
(created with mode 0600 on first use). ``fh web`` prints a URL that includes
the token. The token only protects this local dashboard; provider API keys are
never stored in or sent to the browser.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import hmac
import json
import logging
import os
import secrets
import signal
import sys
import time
import urllib.parse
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
from .webui import INDEX_HTML

log = logging.getLogger(__name__)

MAX_BODY = 4 * 1024 * 1024
TERMINAL_RUN_STATUSES = ("succeeded", "failed", "cancelled", "interrupted")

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
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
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
    target = (root / rel).resolve()
    try:
        inside = os.path.commonpath([str(root), str(target)]) == str(root)
    except ValueError:
        inside = False
    if not inside or not target.is_file():
        raise ApiError(404, "not found", kind="not_found")
    try:
        body = target.read_bytes()
    except OSError as exc:
        raise ApiError(500, f"could not read Hive 3D asset: {exc}") from exc
    return body, HIVE3D_TYPES.get(target.suffix.lower(), "application/octet-stream")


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


def build_web_url(host: str, port: int, token: str | None = None) -> str:
    display = (host or "127.0.0.1").strip()
    if display in ("0.0.0.0", "::", ""):
        display = "127.0.0.1"
    if ":" in display and not display.startswith("["):
        display = f"[{display}]"
    url = f"http://{display}:{int(port)}/"
    if token:
        url += f"?token={token}"
    return url


def rpc(method: str, params: dict[str, Any] | None = None, timeout: float | None = 60.0) -> Any:
    """Call one FreeHive service RPC from a request thread."""
    from .cli import ServiceUnavailable, rpc_call

    try:
        return asyncio.run(rpc_call(method, params or {}, timeout=timeout, ensure=False))
    except RpcError as exc:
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
        raise ApiError(status, exc.message, exc.data, exc.kind) from exc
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


def _clean_runs_for_instance(instance: dict[str, Any]) -> dict[str, Any]:
    return instance


class WebServer:
    def __init__(
        self,
        host: str = "127.0.0.1",
        port: int = 8787,
        token: str | None = None,
        verbose: bool = False,
        restart_handler: Callable[[], Any] | None = None,
    ) -> None:
        self.host = (host or "127.0.0.1").strip()
        self.token = load_or_create_token(token)
        self.verbose = bool(verbose)
        self.restart_handler = restart_handler
        handler = make_handler(self)
        self.httpd = ThreadingHTTPServer((self.host, int(port)), handler)
        self.httpd.daemon_threads = True
        self.port = int(self.httpd.server_address[1])

    def url(self) -> str:
        return build_web_url(self.host, self.port, self.token)

    def serve_forever(self) -> None:
        self.httpd.serve_forever(poll_interval=0.2)

    def shutdown(self) -> None:
        with contextlib.suppress(Exception):
            self.httpd.shutdown()
        with contextlib.suppress(Exception):
            self.httpd.server_close()


# ---------------------------------------------------------------------------
# Route handlers
# ---------------------------------------------------------------------------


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


def handle_get(app: WebServer, segs: list[str], query: dict[str, list[str]]) -> Any:
    if segs == ["api", "health"]:
        return health_payload()
    if segs == ["api", "service"]:
        return rpc("service.status", {})
    if segs == ["api", "overview"]:
        service = rpc("service.status")
        overview = rpc("status.get", {})
        runs = rpc("run.list", {"limit": 50}).get("runs") or []
        instances = rpc("instance.list", {}).get("instances") or []
        providers_list = rpc("providers.list", {})
        usage = rpc("usage.get", {})
        schedules = rpc("schedule.list", {}).get("schedules") or []
        tui = rpc("tui.list", {})
        subagents = rpc("subagents.list", {})
        providers = providers_list.get("providers") or []
        return {
            "generated_at": iso_time(time.time()),
            "service": service,
            "status": overview,
            "runs": runs,
            "instances": instances,
            "providers": providers,
            "providers_ready": providers_list.get("ready", 0),
            "providers_total": len(providers),
            "usage": usage,
            "schedules": schedules,
            "tui": tui,
            "agents": subagents.get("agents") or [],
            "roles": subagents.get("roles") or [],
            "pending_approvals": overview.get("pending_approvals") or [],
        }
    if segs == ["api", "sessions"]:
        params: dict[str, Any] = {}
        if query.get("instance"):
            params["instance"] = query["instance"][0]
        if query.get("limit"):
            params["limit"] = query["limit"][0]
        return rpc("session.list", params)
    if len(segs) == 3 and segs[:2] == ["api", "sessions"]:
        session_id = segs[2]
        status_value = rpc("status.get", {"id": session_id})
        if status_value.get("type") != "session":
            raise ApiError(404, f"session '{session_id}' not found", kind="not_found")
        diagnostics = rpc("diagnostics.get", {"session": session_id})
        logs = rpc("logs.get", {"session": session_id})
        events = logs.get("events") or []
        try:
            limit = max(1, min(5000, int((query.get("event_limit") or ["400"])[0])))
        except ValueError:
            limit = 400
        return {
            "status": status_value,
            "diagnostics": diagnostics,
            "events": events[-limit:],
            "events_total": len(events),
        }
    if segs == ["api", "runs"]:
        params = {}
        if query.get("limit"):
            params["limit"] = query["limit"][0]
        return rpc("run.list", params)
    if len(segs) == 3 and segs[:2] == ["api", "runs"]:
        run_id = segs[2]
        run_data = rpc("status.get", {"id": run_id})
        if run_data.get("type") != "run":
            raise ApiError(404, f"run '{run_id}' not found", kind="not_found")
        session_id = run_data.get("session_id")
        events: list[dict[str, Any]] = []
        if session_id:
            with contextlib.suppress(ApiError):
                all_events = rpc("logs.get", {"session": session_id}).get("events") or []
                events = [ev for ev in all_events if ev.get("run_id") == run_id]
        result = None
        if run_data.get("status") in TERMINAL_RUN_STATUSES:
            with contextlib.suppress(ApiError):
                result = rpc("result.get", {"run": run_id})
        return {"run": run_data, "events": events, "result": result}
    if segs == ["api", "settings"]:
        return rpc("settings.get", {})
    if segs == ["api", "notifications"]:
        params: dict[str, Any] = {}
        if query.get("limit"):
            params["limit"] = query["limit"][0]
        if (query.get("unread") or ["0"])[0] in ("1", "true", "yes"):
            params["unread"] = True
        return rpc("notification.list", params)
    if segs == ["api", "projects"]:
        return rpc("project.list", {})
    if segs in (["api", "projects", "folders"], ["api", "folders"]):
        folder_params: dict[str, Any] = {}
        if query.get("path"):
            folder_params["path"] = query["path"][0]
        return rpc("project.folders", folder_params)
    if len(segs) == 4 and segs[:2] == ["api", "projects"] and segs[3] == "plans":
        return rpc("project.plans", {"project": segs[2]})
    if len(segs) == 4 and segs[:2] == ["api", "projects"] and segs[3] == "reviews":
        params = {"project": segs[2]}
        if query.get("task"):
            params["task"] = query["task"][0]
        if query.get("status"):
            params["status"] = query["status"][0]
        if query.get("limit"):
            params["limit"] = query["limit"][0]
        return rpc("project.task.review", params)
    if len(segs) == 3 and segs[:2] == ["api", "projects"]:
        return rpc("project.get", {"name": segs[2]})
    if segs == ["api", "instances"]:
        return rpc("instance.list", {})
    if segs == ["api", "schedules"]:
        return rpc("schedule.list", {})
    if segs == ["api", "approvals"]:
        overview = rpc("status.get", {})
        service = overview.get("service") if isinstance(overview.get("service"), dict) else {}
        config = service.get("config") if isinstance(service.get("config"), dict) else {}
        return {
            "approvals": overview.get("pending_approvals") or [],
            "always_approve": bool(config.get("always_approve")),
        }
    if segs == ["api", "providers"]:
        return rpc("providers.list", {})
    if segs == ["api", "auth"]:
        params: dict[str, Any] = {}
        if query.get("provider"):
            params["provider"] = query["provider"][0]
        return rpc("auth.status", params)
    if segs == ["api", "limits"]:
        params = {}
        if query.get("provider"):
            params["provider"] = query["provider"][0]
        if (query.get("refresh") or ["0"])[0] in ("1", "true", "yes"):
            params["refresh"] = True
        return rpc("limits.get", params, timeout=120.0)
    if segs == ["api", "models"]:
        params = {}
        if query.get("provider"):
            params["provider"] = query["provider"][0]
        if (query.get("refresh") or ["0"])[0] in ("1", "true", "yes"):
            params["refresh"] = True
        return rpc("models.get", params, timeout=120.0)
    if segs == ["api", "usage"]:
        return rpc("usage.get", {})
    if segs == ["api", "subagents"]:
        return rpc("subagents.list", {})
    if segs == ["api", "tui"]:
        return rpc("tui.list", {})
    if len(segs) == 3 and segs[:2] == ["api", "tui"]:
        params = {"id": segs[2]}
        if (query.get("chat") or ["1"])[0] in ("0", "false", "no"):
            params["chat"] = False
        return rpc("tui.get", params)
    if len(segs) == 4 and segs[:2] == ["api", "tui"] and segs[3] == "chat":
        return rpc("tui.chat", {"id": segs[2]})
    raise ApiError(404, "not found", kind="not_found")


def handle_post(app: WebServer, segs: list[str], body: dict[str, Any]) -> Any:
    if segs == ["api", "service", "restart"]:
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
    if segs == ["api", "settings"] or (
        len(segs) == 3 and segs[:2] == ["api", "settings"] and segs[2] == "update"
    ):
        return rpc("settings.update", dict(body))
    if segs == ["api", "notifications", "read"] or (
        len(segs) == 4 and segs[:2] == ["api", "notifications"] and segs[3] == "read"
    ):
        if len(segs) == 4:
            params = {"id": segs[2]}
        elif body.get("all"):
            return rpc("notification.read_all", {})
        else:
            params = {"id": _require(body, "id")}
        return rpc("notification.read", params)
    if segs == ["api", "notifications", "read-all"]:
        return rpc("notification.read_all", {})
    if segs == ["api", "notifications", "clear"]:
        return rpc("notification.clear", {})
    if segs == ["api", "projects"]:
        params = _optional(
            body,
            ("name", "description", "orchestrator", "model", "directory", "folder", "existing_folder"),
        )
        params["name"] = _require(body, "name")
        return rpc("project.create", params)
    if len(segs) == 4 and segs[:2] == ["api", "projects"] and segs[3] == "update":
        params = {"name": segs[2]}
        for key in ("description", "orchestrator", "model"):
            if key in body:
                params[key] = body[key]
        return rpc("project.update", params)
    if len(segs) == 4 and segs[:2] == ["api", "projects"] and segs[3] == "agents":
        params = _optional(body, ("agent", "role", "provider", "model"))
        params["project"] = segs[2]
        params["name"] = _require(body, "name")
        return rpc("project.agent.add", params)
    if len(segs) == 4 and segs[:2] == ["api", "projects"] and segs[3] == "plan":
        params = {"project": segs[2]}
        if body.get("goal") is not None:
            params["goal"] = body["goal"]
        if body.get("plan_path") is not None:
            params["plan_path"] = body["plan_path"]
        return rpc("project.plan", params)
    if len(segs) == 5 and segs[:2] == ["api", "projects"] and segs[3] == "plan" and segs[4] == "cancel":
        return rpc("project.plan.cancel", {"project": segs[2]})
    if len(segs) == 5 and segs[:2] == ["api", "projects"] and segs[3] == "plan" and segs[4] == "update":
        params = {"project": segs[2]}
        for key in (
            "document",
            "tasks",
            "request",
            "goal",
            "summary",
            "requirements",
            "tests",
        ):
            if body.get(key) is not None:
                params[key] = body[key]
        return rpc("project.plan.update", params)
    if len(segs) == 5 and segs[:2] == ["api", "projects"] and segs[3] == "plan" and segs[4] == "revise":
        params = {"project": segs[2]}
        for key in (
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
        ):
            if body.get(key) is not None:
                params[key] = body[key]
        return rpc("project.plan.revise", params)
    if len(segs) == 5 and segs[:2] == ["api", "projects"] and segs[3] == "plan" and segs[4] == "approve":
        params = {"project": segs[2]}
        for key in ("reviewed_shell_tests", "confirm_shell_tests"):
            if body.get(key) is not None:
                params[key] = body[key]
        return rpc("project.plan.approve", params)
    if len(segs) == 5 and segs[:2] == ["api", "projects"] and segs[3] == "tasks" and segs[4] == "restart":
        params = {"project": segs[2]}
        task = body.get("task") if body.get("task") is not None else body.get("task_id")
        if task is not None:
            params["task"] = task
        for key in ("dependents", "include_dependents", "failed", "all", "feedback"):
            if body.get(key) is not None:
                params[key] = body[key]
        return rpc("project.task.restart", params)
    if len(segs) == 6 and segs[:2] == ["api", "projects"] and segs[3] == "tasks" and segs[5] == "review":
        params = {"project": segs[2], "task": segs[4], "run": True}
        for key in ("provider", "model", "reviewer_provider", "reviewer_model", "timeout"):
            if body.get(key) is not None:
                params[key] = body[key]
        return rpc("project.task.review", params, timeout=300.0)
    if len(segs) == 5 and segs[:2] == ["api", "projects"] and segs[3] == "tasks" and segs[4] == "cancel":
        params = {"project": segs[2], "task": _require(body, "task")}
        return rpc("project.task.cancel", params)
    if len(segs) == 4 and segs[:2] == ["api", "projects"] and segs[3] == "terminal":
        params = {"project": segs[2]}
        for key in ("rows", "cols"):
            if body.get(key) is not None:
                params[key] = body[key]
        return rpc("project.terminal", params)
    if segs == ["api", "instances"]:
        params = _optional(body, ("name", "dir", "provider", "model", "agent"))
        params["name"] = _require(body, "name")
        params["dir"] = _require(body, "dir")
        return rpc("instance.create", params)
    if segs == ["api", "runs"]:
        params = _optional(body, ("instance", "prompt", "provider", "model"))
        params["instance"] = _require(body, "instance")
        params["prompt"] = _require(body, "prompt")
        return rpc("run.create", params)
    if len(segs) == 4 and segs[:2] == ["api", "runs"] and segs[3] == "cancel":
        return rpc("run.cancel", {"run": segs[2]})
    if len(segs) == 4 and segs[:2] == ["api", "sessions"] and segs[3] == "send":
        params = _optional(body, ("prompt", "provider", "model"))
        params["prompt"] = _require(body, "prompt")
        params["session"] = segs[2]
        return rpc("run.send", params)
    if len(segs) == 4 and segs[:2] == ["api", "sessions"] and segs[3] == "cancel":
        session_id = segs[2]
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
    if len(segs) == 4 and segs[:2] == ["api", "approvals"] and segs[3] in ("approve", "deny"):
        method = "approve.request" if segs[3] == "approve" else "deny.request"
        return rpc(method, {"request": segs[2]})
    if segs == ["api", "schedules"]:
        params = _optional(body, ("instance", "prompt", "at", "provider", "model"))
        params["instance"] = _require(body, "instance")
        params["prompt"] = _require(body, "prompt")
        params["at"] = _require(body, "at")
        return rpc("schedule.add", params)
    if segs == ["api", "providers", "test"]:
        return rpc("providers.test", _optional(body, ("provider", "mode")), timeout=600.0)
    if segs == ["api", "providers", "reset"]:
        return rpc("providers.reset", _optional(body, ("provider",)))
    if segs == ["api", "auth", "set"]:
        params = {"provider": _require(body, "provider"), "key": _require(body, "key")}
        if body.get("name") not in (None, ""):
            params["name"] = body["name"]
        return rpc("auth.set", params)
    if segs == ["api", "auth", "remove"]:
        params = {"provider": _require(body, "provider")}
        if body.get("name") not in (None, ""):
            params["name"] = body["name"]
        return rpc("auth.remove", params)
    if segs == ["api", "delegate"]:
        params = _optional(body, ("prompt", "role", "provider", "model", "agent", "cwd", "system", "timeout"))
        params["prompt"] = _require(body, "prompt")
        return rpc("delegate.run", params, timeout=3600.0)
    if segs == ["api", "tui"]:
        params = _optional(body, ("cwd", "name", "rows", "cols", "origin"))
        params["cwd"] = _require(body, "cwd")
        params.setdefault("origin", "web")
        return rpc("tui.create", params, timeout=30.0)
    if len(segs) == 4 and segs[:2] == ["api", "tui"] and segs[3] == "input":
        params = {"id": segs[2]}
        if "text" in body and body["text"] is not None:
            params["text"] = body["text"]
        if "keys" in body and body["keys"] is not None:
            params["keys"] = body["keys"]
        if body.get("enter"):
            params["enter"] = True
        return rpc("tui.input", params)
    if len(segs) == 4 and segs[:2] == ["api", "tui"] and segs[3] == "resize":
        return rpc("tui.resize", {"id": segs[2], "rows": _require(body, "rows"), "cols": _require(body, "cols")})
    if len(segs) == 4 and segs[:2] == ["api", "tui"] and segs[3] == "close":
        return rpc("tui.close", {"id": segs[2]}, timeout=30.0)
    raise ApiError(404, "not found", kind="not_found")


def handle_delete(app: WebServer, segs: list[str]) -> Any:
    if segs == ["api", "notifications"]:
        return rpc("notification.clear", {})
    if len(segs) == 3 and segs[:2] == ["api", "projects"]:
        return rpc("project.remove", {"name": segs[2]})
    if len(segs) == 5 and segs[:2] == ["api", "projects"] and segs[3] == "agents":
        return rpc("project.agent.remove", {"project": segs[2], "name": segs[4]})
    if len(segs) == 3 and segs[:2] == ["api", "instances"]:
        return rpc("instance.remove", {"name": segs[2]})
    if len(segs) == 3 and segs[:2] == ["api", "schedules"]:
        return rpc("schedule.remove", {"id": segs[2]})
    if len(segs) == 3 and segs[:2] == ["api", "tui"]:
        return rpc("tui.close", {"id": segs[2]}, timeout=30.0)
    raise ApiError(404, "not found", kind="not_found")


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

        def _send(self, status: int, body: bytes, content_type: str, extra: dict[str, str] | None = None) -> None:
            self.send_response(status)
            if status != 204:
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Connection", "close")
            for key, value in (extra or {}).items():
                self.send_header(key, value)
            self.end_headers()
            self.close_connection = True
            if status == 204:
                return
            try:
                self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError):
                pass

        def _send_json(self, status: int, obj: Any) -> None:
            body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
            self._send(status, body, "application/json; charset=utf-8")

        def _parse(self) -> tuple[list[str], dict[str, list[str]]]:
            parsed = urllib.parse.urlsplit(self.path)
            segs = [urllib.parse.unquote(part) for part in parsed.path.split("/") if part]
            query = urllib.parse.parse_qs(parsed.query, keep_blank_values=True)
            return segs, query

        def _authorized(self, query: dict[str, list[str]]) -> bool:
            candidates = [
                self.headers.get("X-FH-Token"),
                query.get("token", [None])[0],
            ]
            auth = self.headers.get("Authorization") or ""
            if auth.lower().startswith("bearer "):
                candidates.append(auth[7:].strip())
            for candidate in candidates:
                if candidate and hmac.compare_digest(str(candidate), app.token):
                    return True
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

        def _dispatch(self, method: str) -> None:
            segs, query = self._parse()
            if method == "GET" and not segs:
                self._send(
                    200,
                    INDEX_HTML.encode("utf-8"),
                    "text/html; charset=utf-8",
                    {"Content-Security-Policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-src 'self'"},
                )
                return
            if method == "GET" and segs == ["favicon.ico"]:
                self._send(204, b"", "image/x-icon")
                return
            if method == "GET" and segs[:1] == ["hive3d"]:
                asset, content_type = load_hive3d_asset(segs)
                self._send(200, asset, content_type, {"Content-Security-Policy": HIVE3D_CSP})
                return
            body: dict[str, Any] | None = None
            if method == "POST":
                # Always consume the body first so an early error cannot leave
                # unread bytes on the connection.
                body = self._read_body()
            if segs[:1] != ["api"]:
                raise ApiError(404, "not found", kind="not_found")
            if segs != ["api", "health"] and not self._authorized(query):
                raise ApiError(401, "missing or invalid token (open the URL printed by 'fh web')", kind="unauthorized")
            if method == "GET":
                result = handle_get(app, segs, query)
                if segs == ["api", "health"]:
                    self._send_json(200 if isinstance(result, dict) and result.get("ok") else 503, result)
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
    parser.add_argument("--verbose", action="store_true")
    args = parser.parse_args(argv)
    try:
        server = WebServer(host=args.host, port=args.port, token=args.token, verbose=args.verbose)
    except OSError as exc:
        sys.stderr.write(f"error: could not start the web server on {args.host}:{args.port}: {exc}\n")
        return 1
    print(f"FreeHive web dashboard: {server.url()}", flush=True)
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
