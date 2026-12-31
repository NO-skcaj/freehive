"""fh - command-line client for FreeHive.

FreeHive aggregates free-tier LLM APIs and exposes them as subagents. This
client parses one command, sends one JSON-RPC request over the service's Unix
domain socket, prints the response and exits. It never runs an agent itself.
The service (fhd) starts automatically when it is not running.
"""

from __future__ import annotations

import argparse
import asyncio
import contextlib
import copy
import getpass
import json
import math
import os
import signal
import subprocess
import sys
import time
from pathlib import Path
from typing import Any

from . import keychain
from .agents import (
    AGENT_CREDENTIALS,
    AGENT_IDS,
    AGENTIC_PROVIDERS,
    CLI_AGENT_IDS,
    NON_FREEHIVE_AGENTS,
    agent_credential,
    agentic_provider,
    agentic_provider_available,
    is_agentic_provider,
)
from .common import (
    CLI_NAME,
    DAEMON_NAME,
    DEFAULT_ROLE,
    EXIT_ERROR,
    EXIT_INPUT_REQUIRED,
    EXIT_NOT_FOUND,
    EXIT_OK,
    EXIT_RUN_FAILED,
    EXIT_TIMEOUT,
    EXIT_UNAVAILABLE,
    EXIT_USAGE,
    MAX_LINE,
    SUBAGENT_ROLES,
    VERSION,
    RpcError,
    data_dir,
    emit_json,
    error_from_jsonrpc,
    format_duration,
    iso_time,
    load_config,
    log_path,
    pid_path,
    preview,
    socket_path,
)
from .providers import ProviderRegistry


class UsageError(Exception):
    pass


class ServiceUnavailable(Exception):
    pass


class Parser(argparse.ArgumentParser):
    def error(self, message: str) -> None:  # type: ignore[override]
        raise UsageError(message)


def positive_finite_float(text: str) -> float:
    try:
        value = float(text)
    except (TypeError, ValueError) as exc:
        raise argparse.ArgumentTypeError("must be a number") from exc
    if not math.isfinite(value) or value <= 0:
        raise argparse.ArgumentTypeError("must be a positive finite number")
    return value


def positive_int(text: str) -> int:
    try:
        value = int(text)
    except (TypeError, ValueError) as exc:
        raise argparse.ArgumentTypeError("must be an integer") from exc
    if value < 1:
        raise argparse.ArgumentTypeError("must be a positive integer")
    return value


# ---------------------------------------------------------------------------
# Service connection helpers
# ---------------------------------------------------------------------------


async def _connect(timeout: float = 5.0) -> tuple[asyncio.StreamReader, asyncio.StreamWriter]:
    return await asyncio.wait_for(
        asyncio.open_unix_connection(str(socket_path()), limit=MAX_LINE), timeout=timeout
    )


async def is_service_up(timeout: float = 0.4) -> bool:
    try:
        reader, writer = await _connect(timeout=timeout)
    except Exception:
        return False
    with contextlib.suppress(Exception):
        writer.close()
        await writer.wait_closed()
    return True


def start_service_daemon() -> None:
    pkg_parent = str(Path(__file__).resolve().parent.parent)
    env = dict(os.environ)
    existing = env.get("PYTHONPATH")
    env["PYTHONPATH"] = pkg_parent + ((os.pathsep + existing) if existing else "")
    data_dir().mkdir(parents=True, exist_ok=True, mode=0o700)
    with contextlib.suppress(OSError):
        os.chmod(data_dir(), 0o700)
    try:
        subprocess.Popen(
            [sys.executable, "-m", "freehive.service"],
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
            close_fds=True,
        )
    except OSError as exc:
        raise ServiceUnavailable(f"could not start the service: {exc}") from exc


async def wait_service_up(seconds: float = 8.0) -> bool:
    deadline = time.time() + seconds
    while time.time() < deadline:
        if await is_service_up(timeout=0.5):
            return True
        await asyncio.sleep(0.04)
    return False


async def ensure_service() -> None:
    if await is_service_up():
        return
    start_service_daemon()
    if await wait_service_up(8.0):
        return
    raise ServiceUnavailable(f"service unavailable: could not start {DAEMON_NAME} (see {log_path()})")


async def rpc_call(
    method: str,
    params: dict[str, Any] | None = None,
    *,
    stream_cb: Any = None,
    timeout: float | None = 60.0,
    ensure: bool = True,
    _retry_stale: bool = True,
) -> Any:
    if ensure:
        await ensure_service()
    try:
        reader, writer = await _connect(timeout=5.0)
    except Exception as exc:
        raise ServiceUnavailable(f"service unavailable: {exc}") from exc
    req_id = 1
    payload = {"jsonrpc": "2.0", "id": req_id, "method": method, "params": params or {}}
    stale = False
    try:
        writer.write((json.dumps(payload, ensure_ascii=False) + "\n").encode("utf-8"))
        await writer.drain()
        while True:
            try:
                if timeout is not None:
                    line = await asyncio.wait_for(reader.readline(), timeout=timeout)
                else:
                    line = await reader.readline()
            except (asyncio.TimeoutError, TimeoutError) as exc:
                raise ServiceUnavailable("service unavailable: request timed out") from exc
            if not line:
                raise ServiceUnavailable("service unavailable: connection closed")
            try:
                msg = json.loads(line.decode("utf-8"))
            except Exception as exc:
                raise RpcError("invalid response from service") from exc
            if isinstance(msg, dict) and "id" in msg and msg.get("id") == req_id:
                if "error" in msg:
                    err = error_from_jsonrpc(msg["error"])
                    if (
                        ensure
                        and _retry_stale
                        and err.kind == "method_not_found"
                        and _client_knows_method(method)
                    ):
                        stale = True
                        break
                    raise err
                return msg.get("result")
            if isinstance(msg, dict) and msg.get("method") == "stream" and stream_cb is not None:
                result = stream_cb(msg.get("params"))
                if asyncio.iscoroutine(result):
                    await result
    finally:
        with contextlib.suppress(Exception):
            writer.close()
            await writer.wait_closed()
    if stale:
        await _restart_stale_service()
        return await rpc_call(
            method,
            params,
            stream_cb=stream_cb,
            timeout=timeout,
            ensure=False,
            _retry_stale=False,
        )
    raise ServiceUnavailable("service unavailable: connection closed")


def _client_knows_method(method: str) -> bool:
    from .service import Service

    return hasattr(Service, "rpc_" + method.replace(".", "_"))


async def _stop_service_daemon() -> bool:
    if not await is_service_up():
        return True
    with contextlib.suppress(RpcError, ServiceUnavailable):
        await rpc_call("service.stop", ensure=False, timeout=10.0)
    deadline = time.time() + 6.0
    stopped = False
    while time.time() < deadline:
        if not await is_service_up(timeout=0.3):
            stopped = True
            break
        await asyncio.sleep(0.02)
    if not stopped:
        with contextlib.suppress(Exception):
            pid = int(pid_path().read_text().strip())
            os.kill(pid, signal.SIGTERM)
        deadline = time.time() + 3.0
        while time.time() < deadline:
            if not await is_service_up(timeout=0.3):
                stopped = True
                break
            await asyncio.sleep(0.02)
        if not stopped:
            with contextlib.suppress(Exception):
                pid = int(pid_path().read_text().strip())
                os.kill(pid, signal.SIGKILL)
            await asyncio.sleep(0.2)
            stopped = not await is_service_up(timeout=0.3)
    return stopped


async def _restart_stale_service() -> None:
    if not await _stop_service_daemon():
        raise ServiceUnavailable("service unavailable: could not stop the stale service")
    start_service_daemon()
    if not await wait_service_up(8.0):
        raise ServiceUnavailable(f"service unavailable: could not start {DAEMON_NAME} (see {log_path()})")


def spawn_service_restart(delay: float = 0.35) -> None:
    """Start a detached helper that restarts the service after a short delay."""
    pkg_parent = str(Path(__file__).resolve().parent.parent)
    env = dict(os.environ)
    existing = env.get("PYTHONPATH")
    env["PYTHONPATH"] = pkg_parent + ((os.pathsep + existing) if existing else "")
    env["FH_SERVICE_RESTART_DELAY"] = str(max(0.0, float(delay)))
    try:
        subprocess.Popen(
            [sys.executable, "-m", "freehive.cli", "service", "restart", "--json"],
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
            close_fds=True,
        )
    except OSError as exc:
        raise ServiceUnavailable(f"could not schedule the service restart: {exc}") from exc


async def restart_service_daemon() -> dict[str, Any]:
    """Stop the running service (if any), start a fresh one, and return its status."""
    delay_raw = os.environ.pop("FH_SERVICE_RESTART_DELAY", None)
    if delay_raw:
        try:
            delay = min(max(float(delay_raw), 0.0), 5.0)
        except ValueError:
            delay = 0.0
        if delay:
            await asyncio.sleep(delay)
    was_running = await is_service_up()
    if was_running:
        stopped = await _stop_service_daemon()
        if not stopped:
            raise ServiceUnavailable("service unavailable: could not stop the service")
        deadline = time.time() + 3.0
        while time.time() < deadline:
            try:
                pid = int(pid_path().read_text().strip())
            except Exception:
                break
            try:
                os.kill(pid, 0)
            except (ProcessLookupError, PermissionError):
                break
            await asyncio.sleep(0.05)
    start_service_daemon()
    up = await wait_service_up(8.0)
    if not up:
        await asyncio.sleep(0.3)
        start_service_daemon()
        up = await wait_service_up(8.0)
    if not up:
        raise ServiceUnavailable(f"service unavailable: could not start {DAEMON_NAME} (see {log_path()})")
    try:
        info = await rpc_call("service.status", ensure=False)
    except Exception as exc:
        raise ServiceUnavailable(f"service unavailable: {exc}") from exc
    out = dict(info)
    out["restarted"] = True
    out["was_running"] = was_running
    return out


# ---------------------------------------------------------------------------
# Small formatting helpers
# ---------------------------------------------------------------------------


def human(text: str = "") -> None:
    sys.stdout.write(text + "\n")
    sys.stdout.flush()


def fmt_num(value: Any) -> str:
    if isinstance(value, bool) or value is None:
        return str(value)
    if isinstance(value, (int, float)):
        number = float(value)
        if number == int(number):
            return str(int(number))
        return f"{number:.2f}".rstrip("0").rstrip(".")
    return str(value)


def print_error(message: str, json_mode: bool, data: dict[str, Any] | None = None, exit_code: int = EXIT_ERROR) -> None:
    if json_mode:
        obj: dict[str, Any] = {"error": message, "exit_code": exit_code}
        if data:
            for k, v in data.items():
                if k not in ("exit_code", "kind"):
                    obj[k] = v
        sys.stderr.write(json.dumps(obj, ensure_ascii=False) + "\n")
        sys.stderr.flush()
    else:
        sys.stderr.write(f"error: {message}\n")


def format_event_human(ev: dict[str, Any]) -> str | None:
    ts = iso_time(ev.get("ts"))
    run_id = ev.get("run_id") or "-"
    etype = ev.get("type") or "event"
    data = ev.get("data") if isinstance(ev.get("data"), dict) else {}
    if etype == "reasoning_delta":
        return None
    detail = ""
    if etype == "text":
        detail = str(data.get("text") or "")
    elif etype == "tool_call":
        tool = data.get("toolName") or "tool"
        detail = f"{tool} {preview(json.dumps(data.get('input') or {}, ensure_ascii=False), 240)}"
    elif etype == "tool_result":
        tool = data.get("toolName") or "tool"
        detail = f"{tool} {preview(json.dumps(data.get('output') or {}, ensure_ascii=False), 240)}"
    elif etype == "finish":
        detail = ""
    elif etype == "start":
        provider = data.get("provider")
        model = data.get("model")
        detail = f"{provider or ''}/{model or ''}".strip("/") or "agent"
    elif etype == "error":
        detail = str(data.get("message") or "")
    elif etype == "approval_request":
        rid = data.get("id")
        detail = f"[{rid}] {data.get('kind')}: {data.get('summary')}  ({CLI_NAME} approve {rid} | {CLI_NAME} deny {rid})"
    elif etype == "approval_resolved":
        detail = f"[{data.get('id')}] {data.get('status')}"
        if data.get("expired"):
            detail += " (expired)"
        if data.get("reason"):
            detail += f" ({data.get('reason')})"
    elif etype == "approval_expired":
        detail = f"[{data.get('id')}] expired and denied after timeout"
    elif etype == "run_queued":
        detail = f"instance={data.get('instance')} provider={data.get('provider') or 'auto'} prompt={preview(data.get('prompt'))}"
    elif etype == "run_started":
        detail = f"instance={data.get('instance')} provider={data.get('provider') or 'auto'}"
        if data.get("model"):
            detail += f" model={data.get('model')}"
    elif etype == "run_finished":
        detail = f"status={data.get('status')}"
        if data.get("provider"):
            detail += f" provider={data.get('provider')}"
        if data.get("model"):
            detail += f" model={data.get('model')}"
        if data.get("error"):
            detail += f" error={preview(data.get('error'), 160)}"
        if data.get("elapsed_ms") is not None:
            detail += f" elapsed={format_duration(float(data.get('elapsed_ms')) / 1000.0)}"
    elif etype == "subagent_start":
        detail = f"{data.get('role') or 'subagent'} -> {data.get('provider') or '?'}/{data.get('model') or '?'}"
    elif etype == "subagent_finish":
        detail = f"{data.get('role') or 'subagent'} {data.get('status') or ''}".strip()
        if data.get("provider"):
            detail += f" ({data.get('provider')}/{data.get('model') or '?'})"
        if data.get("elapsed_ms") is not None:
            detail += f" {format_duration(float(data.get('elapsed_ms')) / 1000.0)}"
        if data.get("error"):
            detail += f" error={preview(data.get('error'), 160)}"
    elif etype == "tui_session":
        detail = f"{data.get('tui_id') or '?'} cwd={data.get('cwd') or '?'}"
    elif etype == "provider_error":
        detail = f"{data.get('provider') or '?'} {data.get('error_type') or 'error'}: {preview(data.get('error'), 200)}"
    elif etype == "model_call":
        detail = (
            f"{data.get('scope') or 'main'} {data.get('provider') or '?'}/{data.get('model') or '?'} "
            f"status={data.get('status') if data.get('status') is not None else '-'} "
            f"{format_duration(float(data.get('elapsed_ms') or 0) / 1000.0)}"
        )
        call_usage = data.get("usage") if isinstance(data.get("usage"), dict) else {}
        if call_usage.get("total_tokens") is not None:
            detail += f" tokens={call_usage.get('total_tokens')}"
        if data.get("ok") is False:
            detail += f" error={data.get('error_type') or 'failed'}: {preview(data.get('error'), 160)}"
    else:
        detail = preview(json.dumps(data, ensure_ascii=False), 240)

    base = f"[{ts}] {run_id} {etype}"
    if detail:
        return f"{base}: {detail}"
    return base


def approval_lines(approvals: list[dict[str, Any]]) -> list[str]:
    lines: list[str] = []
    for appr in approvals:
        lines.append(f"  {appr.get('id')}  {appr.get('kind')}  {appr.get('summary')}")
        lines.append(
            f"      approve: {CLI_NAME} approve {appr.get('id')}    deny: {CLI_NAME} deny {appr.get('id')}"
        )
    return lines


def format_status_overview(data: dict[str, Any]) -> str:
    svc = data.get("service") or {}
    cfg = svc.get("config") or {}
    lines: list[str] = []
    state = "running" if svc.get("running") else "stopped"
    lines.append(
        f"service: {state} (pid {svc.get('pid')}, backend {svc.get('backend')}, "
        f"default provider {cfg.get('default_provider') or 'auto'}, v{svc.get('version')})"
    )
    lines.append(
        f"queue: {svc.get('active_runs', 0)} active, {svc.get('queued_runs', 0)} queued; "
        f"max concurrent {cfg.get('max_concurrent')}; run timeout {format_duration(cfg.get('run_timeout'))}"
    )
    approvals = data.get("pending_approvals") or []
    lines.append(f"pending approvals: {len(approvals)}")
    lines.extend(approval_lines(approvals))
    instances = data.get("instances") or []
    if instances:
        lines.append("instances:")
        width = max(len(str(i.get("name"))) for i in instances)
        for inst in instances:
            active = inst.get("active_run")
            active_text = f"{active['id']} ({active['status']})" if active else "-"
            route = f"{inst.get('provider') or 'auto'}"
            if inst.get("model"):
                route += f"/{inst.get('model')}"
            lines.append(
                f"  {str(inst.get('name')).ljust(width)}  {route}  {active_text}  queued={inst.get('queued', 0)}  {inst.get('dir')}"
            )
    else:
        lines.append(f"instances: none (create one with: {CLI_NAME} instance create <name> --dir <path>)")
    runs = data.get("recent_runs") or []
    if runs:
        lines.append("recent runs:")
        for run in runs:
            route = run.get("provider") or "auto"
            if run.get("model"):
                route += f"/{run.get('model')}"
            lines.append(
                f"  {run['id']}  {run['status']}  {run['instance']}  {route}  {format_duration(run.get('elapsed_s'))}  "
                f"{preview(run.get('prompt'), 60)}"
            )
    return "\n".join(lines)


def format_run_status(run: dict[str, Any]) -> str:
    lines = [
        f"Run:       {run['id']}",
        f"Session:   {run['session_id']}",
        f"Instance:  {run['instance']}",
        f"Status:    {run['status']}",
        f"Elapsed:   {format_duration(run.get('elapsed_s'))}",
        f"Provider:  {run.get('provider') or 'auto'}",
        f"Model:     {run.get('model') or 'provider default'}",
        f"Created:   {run.get('created_at')}",
    ]
    req_provider = run.get("provider_requested")
    req_model = run.get("model_requested")
    if req_provider != run.get("provider") or (req_model and req_model != run.get("model")):
        req_parts = [str(req_provider or "auto")]
        if req_model:
            req_parts.append(str(req_model))
        lines.append("Requested: " + "/".join(req_parts))
    if run.get("started_at"):
        lines.append(f"Started:   {run.get('started_at')}")
    if run.get("finished_at"):
        lines.append(f"Finished:  {run.get('finished_at')}")
    last_at = run.get("last_activity_at")
    if last_at:
        lines.append(f"Last activity: {last_at} ({run.get('last_activity') or '-'})")
    lines.append(f"Prompt:    {preview(run.get('prompt'), 200)}")
    pending = run.get("pending_approvals") or []
    if pending:
        lines.append("Pending approvals:")
        lines.extend(approval_lines(pending))
    if run.get("error"):
        lines.append(f"Error:     {run.get('error')}")
    files = run.get("changed_files") or []
    if files:
        lines.append("Changed files: " + ", ".join(files))
    if run.get("answer_preview"):
        lines.append(f"Answer:    {run.get('answer_preview')}")
    return "\n".join(lines)


def format_session_status(data: dict[str, Any]) -> str:
    lines = [
        f"Session:   {data['id']}",
        f"Instance:  {data['instance']}",
        f"Provider:  {data.get('provider') or 'auto'}",
        f"Model:     {data.get('model') or 'provider default'}",
        f"Created:   {data.get('created_at')}",
        f"Updated:   {data.get('updated_at')}",
        f"Runs:      {len(data.get('runs') or [])}",
    ]
    runs = data.get("runs") or []
    if runs:
        lines.append("")
        for run in runs:
            lines.append(
                f"  {run['id']}  {run['status']}  {run.get('provider') or 'auto'}/{run.get('model') or '-'}  "
                f"{format_duration(run.get('elapsed_s'))}  {preview(run.get('prompt'), 60)}"
            )
    approvals = data.get("pending_approvals") or []
    if approvals:
        lines.append("Pending approvals:")
        lines.extend(approval_lines(approvals))
    return "\n".join(lines)


def format_instance_status(data: dict[str, Any]) -> str:
    lines = [
        f"Instance:  {data['name']}",
        f"Directory: {data['dir']}",
        f"Provider:  {data.get('provider') or 'auto'}",
        f"Model:     {data.get('model') or 'provider default'}",
        f"Created:   {data.get('created_at')}",
    ]
    active = data.get("active_runs") or []
    queued = data.get("queued_runs") or []
    lines.append(f"Active runs: {len(active)}")
    for run in active:
        lines.append(
            f"  {run['id']}  {run['status']}  {run.get('provider') or 'auto'}/{run.get('model') or '-'}  "
            f"{format_duration(run.get('elapsed_s'))}  {preview(run.get('prompt'), 60)}"
        )
    lines.append(f"Queued runs: {len(queued)}")
    for run in queued:
        lines.append(f"  {run['id']}  {run['status']}  {preview(run.get('prompt'), 60)}")
    recent = data.get("recent_runs") or []
    if recent:
        lines.append("Recent runs:")
        for run in recent:
            lines.append(
                f"  {run['id']}  {run['status']}  {format_duration(run.get('elapsed_s'))}  {preview(run.get('prompt'), 60)}"
            )
    return "\n".join(lines)


def _format_web_status(info: dict[str, Any]) -> str:
    web = info.get("web") if isinstance(info.get("web"), dict) else {}
    if web.get("running"):
        return f"web:     {web.get('url') or ''}".rstrip()
    error = web.get("error")
    return "web:     not running" + (f" ({error})" if error else "")


def format_service_status(info: dict[str, Any]) -> str:
    cfg = info.get("config") or {}
    lines = [
        f"service: running (pid {info.get('pid')})",
        f"version: {info.get('version')}",
        f"socket:  {info.get('socket')}",
        f"data:    {info.get('data_dir')}",
        f"backend: {info.get('backend')}",
        _format_web_status(info),
        f"config:  default_provider={cfg.get('default_provider') or 'auto'} "
        f"max_concurrent={cfg.get('max_concurrent')} "
        f"run_timeout={format_duration(cfg.get('run_timeout'))} "
        f"approval_timeout={format_duration(cfg.get('approval_timeout'))} "
        f"delegate_timeout={format_duration(cfg.get('delegate_timeout'))}",
        f"providers: {info.get('providers_enabled', 0)} enabled of {info.get('providers_total', 0)} "
        f"(run '{CLI_NAME} providers list' for status)",
        f"runs:    {info.get('active_runs', 0)} active, {info.get('queued_runs', 0)} queued",
    ]
    return "\n".join(lines)


def credential_label(provider: dict[str, Any]) -> str:
    source = provider.get("credential_source")
    if source == "keystore":
        return "keystore"
    if source == "environment":
        return "environment"
    if provider.get("keyless"):
        return "keyless"
    return "missing"


def format_providers_human(res: dict[str, Any]) -> str:
    providers = res.get("providers") or []
    if not providers:
        return "No providers configured."
    rows = [("PROVIDER", "STATUS", "CREDENTIAL", "DEFAULT MODEL", "BASE URL")]
    for p in providers:
        rows.append(
            (
                str(p.get("id")),
                str(p.get("status")),
                credential_label(p),
                str(p.get("default_model") or "-"),
                str(p.get("base_url") or "-"),
            )
        )
    widths = [max(len(row[i]) for row in rows) for i in range(len(rows[0]))]
    lines = ["  ".join(cell.ljust(widths[i]) for i, cell in enumerate(row)).rstrip() for row in rows]
    hints = [f"  {p['id']}: {p['hint']}" for p in providers if p.get("hint") and p.get("status") != "ready"]
    if hints:
        lines.append("")
        lines.append("Setup hints:")
        lines.extend(hints)
    if res.get("warnings"):
        lines.append("")
        lines.extend(f"warning: {w}" for w in res["warnings"])
    return "\n".join(lines)


def format_models_human(res: dict[str, Any]) -> str:
    lines: list[str] = []
    for p in res.get("providers") or []:
        lines.append(
            f"{p['id']} ({p.get('label') or p['id']})  status={p.get('status')}  base={p.get('base_url')}"
        )
        models = p.get("models") or []
        if not models:
            if p.get("warning"):
                lines.append(f"  warning: {p['warning']}")
            elif p.get("hint"):
                lines.append(f"  {p['hint']}")
            else:
                lines.append("  (no models)")
            continue
        for model_id in models:
            flags: list[str] = []
            if model_id == p.get("default_model"):
                flags.append("default")
            rate = (p.get("rates") or {}).get(model_id)
            if rate:
                flags.append(f"rate {rate}")
            suffix = f"  ({', '.join(flags)})" if flags else ""
            lines.append(f"  {model_id}{suffix}")
        if p.get("aliases"):
            pairs = ", ".join(f"{k}={v}" for k, v in p["aliases"].items())
            lines.append(f"  aliases: {pairs}")
        if p.get("warning"):
            lines.append(f"  warning: {p['warning']}")
    if res.get("warnings"):
        lines.extend(f"warning: {w}" for w in res["warnings"])
    return "\n".join(lines) if lines else "No enabled providers."


def _format_rate_limit_groups(rl: dict[str, Any], indent: str = "    ") -> list[str]:
    lines: list[str] = []
    for bucket, values in (rl.get("groups") or {}).items():
        if not isinstance(values, dict):
            continue
        parts: list[str] = []
        if "limit" in values:
            parts.append(f"limit={fmt_num(values['limit'])}")
        if "remaining" in values:
            parts.append(f"remaining={fmt_num(values['remaining'])}")
        if "reset" in values:
            parts.append(f"reset={values['reset']}")
        if parts:
            lines.append(f"{indent}{bucket}: " + ", ".join(parts))
    if rl.get("retry_after_s") is not None:
        lines.append(f"{indent}retry_after={fmt_num(rl['retry_after_s'])}s")
    return lines


def _format_quota_data(data: Any) -> str:
    if isinstance(data, dict):
        preferred = (
            "limit",
            "usage",
            "limit_remaining",
            "limit_reset",
            "is_free_tier",
            "total_credits",
            "total_usage",
            "rate_limit",
        )
        keys = [key for key in preferred if key in data and data[key] is not None]
        if not keys:
            keys = list(data.keys())
        parts: list[str] = []
        for key in keys:
            value = data[key]
            if isinstance(value, (dict, list)):
                parts.append(f"{key}={json.dumps(value, ensure_ascii=False)}")
            elif isinstance(value, bool):
                parts.append(f"{key}={str(value).lower()}")
            elif value is None:
                parts.append(f"{key}=null")
            else:
                parts.append(f"{key}={fmt_num(value)}")
        return " ".join(parts)
    if isinstance(data, list):
        return json.dumps(data, ensure_ascii=False)
    return str(data)


def format_limits_human(res: dict[str, Any]) -> str:
    providers = res.get("providers") or []
    if not providers:
        return "No enabled providers."
    lines: list[str] = []
    for p in providers:
        lines.append(
            f"{p.get('id')} ({p.get('label') or p.get('id')})  status={p.get('status')}  "
            f"credential={credential_label(p)}  base={p.get('base_url')}"
        )
        quota = p.get("quota")
        if p.get("quota_path"):
            if isinstance(quota, dict):
                if quota.get("ok"):
                    lines.append(f"  quota ({quota.get('path')}): {_format_quota_data(quota.get('data'))}")
                else:
                    lines.append(f"  quota ({quota.get('path')}): unavailable - {quota.get('error')}")
            else:
                lines.append(f"  quota ({p.get('quota_path')}): not fetched")
        latest = (p.get("rate_limits") or {}).get("latest")
        if latest:
            meta = (
                f"model={latest.get('model') or '-'} status={latest.get('status') or '-'} "
                f"source={latest.get('source') or '-'}"
            )
            lines.append(f"  rate limits ({latest.get('captured_at')}, {meta}):")
            group_lines = _format_rate_limit_groups(latest, "    ")
            lines.extend(group_lines if group_lines else ["    (raw headers only)"])
        else:
            lines.append("  rate limits: none captured yet (run a delegate call or coding run)")
        if p.get("notes"):
            lines.append(f"  notes: {p.get('notes')}")
        models = p.get("models") or []
        if models:
            lines.append("  models:")
            for m in models:
                flags: list[str] = []
                if m.get("default"):
                    flags.append("default")
                if m.get("rate"):
                    flags.append(f"rate {m['rate']}")
                if m.get("context_length"):
                    flags.append(f"context {m['context_length']}")
                if m.get("max_output_tokens"):
                    flags.append(f"max output {m['max_output_tokens']}")
                if not m.get("available"):
                    flags.append("unavailable")
                suffix = f"  ({', '.join(flags)})" if flags else ""
                lines.append(f"    {m['id']}{suffix}")
                model_rl = m.get("rate_limit")
                if model_rl:
                    group_lines = _format_rate_limit_groups(model_rl, "      ")
                    if group_lines:
                        lines.append("      last rate limit:")
                        lines.extend(group_lines)
        health = p.get("health") or {}
        if health.get("cooldown_until"):
            lines.append(f"  cooldown until {health.get('cooldown_until')}")
        if health.get("last_error"):
            lines.append(f"  last error: {preview(health.get('last_error'), 160)}")
    if res.get("warnings"):
        lines.append("")
        lines.extend(f"warning: {w}" for w in res["warnings"])
    return "\n".join(lines)


def format_diagnostics_human(data: dict[str, Any]) -> str:
    lines = [
        f"Session:   {data.get('id') or data.get('session_id')}",
        f"Instance:  {data.get('instance')}" + (f" ({data.get('dir')})" if data.get("dir") else ""),
        f"Provider:  {data.get('provider') or 'auto'}",
        f"Model:     {data.get('model') or 'provider default'}",
        f"Created:   {data.get('created_at')}",
        f"Updated:   {data.get('updated_at')}",
    ]
    status = data.get("status") or {}
    counts = status.get("runs_by_status") or {}
    count_text = ", ".join(f"{key}={value}" for key, value in sorted(counts.items())) or "no runs"
    lines.append(
        f"Runs:      {len(data.get('runs') or [])} ({count_text}); "
        f"{len(status.get('active_runs') or [])} active, {len(status.get('queued_runs') or [])} queued"
    )
    if status.get("last_run_id"):
        lines.append(
            f"Last run:  {status.get('last_run_id')} ({status.get('last_run_status')}) "
            f"{status.get('last_activity_at') or ''}"
        )
    timing = data.get("timing") or {}
    lines.append(
        f"Timing:    total {format_duration(timing.get('total_elapsed_s'))} active, "
        f"{format_duration(timing.get('total_wait_s'))} waiting for approval"
    )
    runs = data.get("runs") or []
    if runs:
        lines.append("")
        lines.append("Runs:")
        for run in runs:
            line = (
                f"  {run.get('id')}  {run.get('status')}  "
                f"{run.get('provider') or 'auto'}/{run.get('model') or '-'}  "
                f"{format_duration(run.get('elapsed_s'))}  {preview(run.get('prompt'), 60)}"
            )
            if run.get("error"):
                line += f"  error={preview(run.get('error'), 120)}"
            lines.append(line)
    usage = data.get("usage") or {}
    summary = usage.get("summary") or {}
    lines.append("")
    lines.append(
        f"Model calls: {summary.get('calls', 0)} ({summary.get('failed_calls', 0)} failed); "
        f"tokens: {summary.get('prompt_tokens', 0)} prompt + {summary.get('completion_tokens', 0)} completion "
        f"= {summary.get('total_tokens', 0)} total "
        f"({summary.get('calls_with_usage', 0)} calls reported usage)"
    )
    for key, bucket in sorted((usage.get("by_model") or {}).items()):
        lines.append(
            f"  {key}: {bucket.get('calls', 0)} calls, {bucket.get('total_tokens', 0)} tokens, "
            f"{format_duration(float(bucket.get('elapsed_ms') or 0) / 1000.0)}"
        )
    for scope, bucket in sorted((usage.get("by_scope") or {}).items()):
        lines.append(
            f"  scope {scope}: {bucket.get('calls', 0)} calls, {bucket.get('total_tokens', 0)} tokens"
        )
    tools = data.get("tools") or {}
    by_tool = tools.get("by_name") or {}
    if by_tool:
        tool_text = ", ".join(
            f"{name} {info.get('calls', 0)}" + (f" ({info.get('errors', 0)} errors)" if info.get("errors") else "")
            for name, info in sorted(by_tool.items())
        )
        lines.append(f"Tools:     {tool_text}")
    else:
        lines.append("Tools:     none")
    approvals = data.get("approvals") or {}
    approval_text = ", ".join(
        f"{key}={value}" for key, value in sorted((approvals.get("by_status") or {}).items())
    ) or "none"
    lines.append(f"Approvals: {approval_text}")
    events = data.get("events") or {}
    lines.append(f"Events:    {events.get('total', 0)} total")
    state = data.get("state") or {}
    state_text = "saved" if state.get("has_state") else "none"
    if state.get("has_state"):
        state_text += f" ({state.get('messages', 0)} messages, {state.get('bytes', 0)} bytes)"
    lines.append(f"State:     {state_text}")
    files = data.get("changed_files") or []
    lines.append("Changed files: " + (", ".join(files) if files else "none"))
    providers = data.get("providers") or []
    if providers:
        lines.append("")
        lines.append("Providers:")
        for provider in providers:
            text = f"  {provider.get('id')}: {provider.get('status')}"
            if provider.get("cooldown_until"):
                text += f" (cooldown until {provider.get('cooldown_until')})"
            if provider.get("last_error"):
                text += f" - last error: {preview(provider.get('last_error'), 120)}"
            lines.append(text)
    errors = data.get("errors") or []
    if errors:
        lines.append("")
        lines.append(f"Errors ({len(errors)}):")
        for err in errors:
            where = str(err.get("provider") or "")
            if err.get("model"):
                where += f"/{err.get('model')}"
            if where:
                where = f" {where}"
            etype = f" [{err.get('error_type')}]" if err.get("error_type") else ""
            lines.append(
                f"  [{err.get('at') or '-'}] {err.get('source') or 'error'}{where}{etype}: "
                f"{preview(err.get('message'), 200)}"
            )
    issues = data.get("issues") or []
    if issues:
        lines.append("")
        lines.append(f"Issues ({len(issues)}):")
        for issue in issues:
            lines.append(f"  - [{issue.get('severity') or 'info'}] {issue.get('code')}: {issue.get('message')}")
    return "\n".join(lines)


def format_subagents_human(res: dict[str, Any]) -> str:
    lines = ["roles:"]
    width = max(len(str(r["name"])) for r in res.get("roles") or [{"name": "general"}])
    for role in res.get("roles") or []:
        default = " (default)" if role.get("default") else ""
        lines.append(f"  {str(role['name']).ljust(width)}  {role.get('description')}{default}")
    targets = res.get("targets") or []
    lines.append("")
    if targets:
        lines.append("ready targets:")
        for target in targets:
            roles = ",".join(target.get("roles") or [])
            pref = "  preferred" if target.get("preferred") else ""
            lines.append(
                f"  {target.get('provider')}/{target.get('model')}  [{roles}]{pref}"
            )
    else:
        lines.append(
            f"ready targets: none (run '{CLI_NAME} providers list' and '{CLI_NAME} auth set --provider <id>')"
        )
    agents = res.get("agents") or []
    if agents:
        lines.append("")
        lines.append("agents:")
        for agent in agents:
            state_text = "available" if agent.get("available") else "unavailable"
            lines.append(f"  {agent.get('id')}  {agent.get('label')}  ({state_text}) - {agent.get('description')}")
    return "\n".join(lines)


def format_delegate_human(res: dict[str, Any]) -> str:
    lines = [
        f"Role:     {res.get('role')}",
        f"Provider: {res.get('provider')}",
        f"Model:    {res.get('model')}",
        f"Elapsed:  {format_duration((res.get('elapsed_ms') or 0) / 1000.0)}",
        "",
        str(res.get("answer") or ""),
    ]
    attempts = res.get("attempts") or []
    failed = [a for a in attempts if a.get("status") != "succeeded"]
    if failed:
        lines.append("")
        lines.append("Failed attempts before success:")
        for a in failed:
            lines.append(
                f"  {a.get('provider')}/{a.get('model')}: {a.get('error_type')} - {preview(a.get('error'), 160)}"
            )
    return "\n".join(lines)


# ---------------------------------------------------------------------------
# Command handlers
# ---------------------------------------------------------------------------


def read_stdin_text(what: str) -> str:
    if sys.stdin.isatty():
        raise UsageError(f"{what} is required (pass it as an argument or pipe it on standard input)")
    data = sys.stdin.read()
    text = data.rstrip("\n") if data.strip() else ""
    if not text.strip():
        raise UsageError(f"{what} is empty")
    return text


def read_prompt(arg: str | None) -> str:
    if arg is None or arg == "-":
        return read_stdin_text("prompt")
    if not arg.strip():
        raise UsageError("prompt is empty")
    return arg


async def cmd_instance_create(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {"name": args.name, "dir": args.dir, "model": args.model}
    if args.provider:
        params["provider"] = args.provider
    if getattr(args, "agent", None):
        params["agent"] = args.agent
    res = await rpc_call("instance.create", params)
    if json_mode:
        emit_json(res)
    else:
        if res.get("agent") in NON_FREEHIVE_AGENTS:
            suffix = f" (agent {res.get('agent')}"
            if res.get("agent") == "freebuff-tui":
                if not res.get("tui_available", True):
                    suffix += f", binary '{res.get('tui_binary') or 'freebuff'}' not found"
            elif res.get("agent_available") is False:
                suffix += f", binary '{res.get('agent_binary') or res.get('agent')}' not found"
            if res.get("model"):
                suffix += f", model {res['model']}"
            suffix += ")"
        else:
            suffix = f" (provider {res.get('provider') or 'auto'}"
            if res.get("model"):
                suffix += f", model {res['model']}"
            suffix += ")"
        human(f"Instance '{res['name']}' created at {res['dir']}{suffix}")
    return EXIT_OK


async def cmd_instance_list(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("instance.list")
    if json_mode:
        emit_json(res)
        return EXIT_OK
    instances = res.get("instances") or []
    if not instances:
        human(f"No instances. Create one with: {CLI_NAME} instance create <name> --dir <path>")
        return EXIT_OK
    rows = [("NAME", "DIR", "AGENT", "PROVIDER", "MODEL", "SESSIONS", "ACTIVE", "QUEUED")]
    for inst in instances:
        active = inst.get("active_run")
        rows.append(
            (
                str(inst.get("name")),
                str(inst.get("dir")),
                str(inst.get("agent") or "freehive"),
                str(inst.get("provider") or "auto"),
                str(inst.get("model") or "-"),
                str(inst.get("sessions", 0)),
                f"{active['id']} ({active['status']})" if active else "-",
                str(inst.get("queued", 0)),
            )
        )
    widths = [max(len(row[i]) for row in rows) for i in range(len(rows[0]))]
    for row in rows:
        human("  ".join(cell.ljust(widths[i]) for i, cell in enumerate(row)).rstrip())
    return EXIT_OK


async def cmd_instance_remove(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("instance.remove", {"name": args.name})
    if json_mode:
        emit_json(res)
    else:
        human(f"Instance '{res['removed']}' removed. Workspace files were not touched.")
    return EXIT_OK


def human_run_queued(res: dict[str, Any]) -> None:
    human(f"Session: {res['session_id']}")
    human(f"Run: {res['run_id']}")
    human(f"Instance: {res['instance']}")
    human(f"Status: {res['status']}")
    human(f"Provider: {res.get('provider')}")
    if res.get("model"):
        human(f"Model: {res['model']}")
    if res.get("provider_requested") and res.get("provider_requested") != res.get("provider"):
        human(f"Requested provider: {res.get('provider_requested')}")
    fallbacks = res.get("fallbacks") or []
    if fallbacks:
        human("Fallbacks: " + ", ".join(f"{f['provider']}/{f['model']}" for f in fallbacks))


async def cmd_run(args: argparse.Namespace, json_mode: bool) -> int:
    prompt = read_prompt(args.prompt)
    params: dict[str, Any] = {"instance": args.instance, "prompt": prompt}
    if args.model:
        params["model"] = args.model
    if args.provider:
        params["provider"] = args.provider
    res = await rpc_call("run.create", params)
    if json_mode:
        emit_json(res)
    else:
        human_run_queued(res)
    return EXIT_OK


async def cmd_send(args: argparse.Namespace, json_mode: bool) -> int:
    prompt = read_prompt(args.prompt)
    params: dict[str, Any] = {"session": args.session, "prompt": prompt}
    if args.model:
        params["model"] = args.model
    if args.provider:
        params["provider"] = args.provider
    res = await rpc_call("run.send", params)
    if json_mode:
        emit_json(res)
    else:
        human_run_queued(res)
    return EXIT_OK


async def cmd_delegate(args: argparse.Namespace, json_mode: bool) -> int:
    prompt = read_prompt(args.prompt)
    params: dict[str, Any] = {"prompt": prompt}
    if args.role:
        params["role"] = args.role
    if args.provider:
        params["provider"] = args.provider
    if args.model:
        params["model"] = args.model
    if args.system:
        params["system"] = args.system
    if args.timeout is not None:
        params["timeout"] = args.timeout
    if getattr(args, "agent", None):
        params["agent"] = args.agent
    if getattr(args, "cwd", None):
        params["cwd"] = args.cwd
    res = await rpc_call("delegate.run", params, timeout=None)
    if json_mode:
        emit_json(res)
    else:
        human(format_delegate_human(res))
    return EXIT_OK


async def cmd_subagents(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("subagents.list")
    if json_mode:
        emit_json(res)
    else:
        human(format_subagents_human(res))
    return EXIT_OK


async def cmd_providers_list(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("providers.list")
    if json_mode:
        emit_json(res)
    else:
        human(format_providers_human(res))
    return EXIT_OK


async def cmd_providers_test(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {"mode": getattr(args, "mode", "health")}
    if args.provider:
        params["provider"] = args.provider
    res = await rpc_call("providers.test", params, timeout=600.0)
    results = res.get("results") or []
    if json_mode:
        if res.get("ok"):
            emit_json(res)
            return EXIT_OK
        failed = [r.get("provider") for r in results if not r.get("ok")]
        print_error(
            "Provider test failed for: " + ", ".join(str(p) for p in failed),
            True,
            {"ok": False, "results": results},
            EXIT_RUN_FAILED,
        )
        return EXIT_RUN_FAILED
    for r in results:
        line = f"{r.get('provider')}: {r.get('status')}"
        if r.get("ok"):
            line += f" ({r.get('model_count', len(r.get('models') or []))} models, {r.get('latency_ms')} ms"
            if r.get("tested_model"):
                line += f", prompt: {r['tested_model']}"
            line += ")"
        elif r.get("error"):
            line += f" - {r.get('error')}"
        human(line)
        if r.get("hint") and not r.get("ok"):
            human(f"  hint: {r['hint']}")
    if not res.get("ok"):
        sys.stderr.write("error: one or more provider tests failed\n")
        return EXIT_RUN_FAILED
    return EXIT_OK


async def cmd_providers_reset(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {}
    if args.provider:
        params["provider"] = args.provider
    res = await rpc_call("providers.reset", params)
    if json_mode:
        emit_json(res)
    else:
        reset = res.get("reset") or []
        if reset:
            human("Reset provider cooldowns: " + ", ".join(reset))
        else:
            human("No provider cooldowns to reset.")
    return EXIT_OK


async def cmd_models(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {}
    if args.provider:
        params["provider"] = args.provider
    if args.refresh:
        params["refresh"] = True
    res = await rpc_call("models.get", params, timeout=60.0)
    if json_mode:
        emit_json(res)
    else:
        human(format_models_human(res))
    return EXIT_OK


async def cmd_limits(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {}
    if args.provider:
        params["provider"] = args.provider
    if args.refresh:
        params["refresh"] = True
    res = await rpc_call("limits.get", params, timeout=120.0)
    if json_mode:
        emit_json(res)
    else:
        human(format_limits_human(res))
    return EXIT_OK


async def cmd_diagnostics(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("diagnostics.get", {"session": args.session})
    if json_mode:
        emit_json(res)
    else:
        human(format_diagnostics_human(res))
    return EXIT_OK


async def cmd_usage(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {}
    if args.provider:
        params["provider"] = args.provider
    res = await rpc_call("usage.get", params)
    if json_mode:
        emit_json(res)
        return EXIT_OK
    lines: list[str] = []
    svc = res.get("service") or {}
    lines.append(
        f"runs: {svc.get('active_runs', 0)} active, {svc.get('queued_runs', 0)} queued"
    )
    delegations = res.get("delegations") or {}
    lines.append(
        f"delegations: {delegations.get('total', 0)} total, {delegations.get('succeeded', 0)} succeeded, "
        f"{delegations.get('failed', 0)} failed, {delegations.get('timed_out', 0)} timed out"
    )
    for pid, stat in sorted((delegations.get("by_provider") or {}).items()):
        lines.append(
            f"  {pid}: {stat.get('attempts', 0)} attempts, {stat.get('successes', 0)} succeeded, {stat.get('failures', 0)} failed"
        )
    providers = res.get("providers") or []
    if providers:
        lines.append("providers:")
        for p in providers:
            text = f"  {p['id']}: {p['status']}"
            if p.get("cooldown_until"):
                text += f" (cooldown until {p['cooldown_until']})"
            if p.get("last_error"):
                text += f" - last error: {preview(p['last_error'], 120)}"
            lines.append(text)
    tokens = (res.get("tokens") or {}).get("summary") or {}
    if tokens:
        lines.append(
            f"tokens: {tokens.get('total_tokens', 0)} total ({tokens.get('prompt_tokens', 0)} prompt, "
            f"{tokens.get('completion_tokens', 0)} completion) across {tokens.get('calls', 0)} model call(s)"
        )
    agents = res.get("agents") or {}
    if agents:
        lines.append(
            f"agents: {agents.get('tui_running', 0)} running Freebuff TUI session(s), "
            f"{agents.get('tui_sessions', 0)} known (available={agents.get('tui_available')})"
        )
    if res.get("note"):
        lines.append(str(res["note"]))
    human("\n".join(lines))
    return EXIT_OK


async def cmd_status(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {}
    if args.id:
        params["id"] = args.id
    data = await rpc_call("status.get", params)
    if json_mode:
        emit_json(data)
        return EXIT_OK
    kind = data.get("type")
    if kind == "run":
        human(format_run_status(data))
    elif kind == "session":
        human(format_session_status(data))
    elif kind == "instance":
        human(format_instance_status(data))
    else:
        human(format_status_overview(data))
    return EXIT_OK


async def cmd_logs(args: argparse.Namespace, json_mode: bool) -> int:
    def on_event(ev: dict[str, Any]) -> None:
        if json_mode:
            emit_json(ev)
        else:
            line = format_event_human(ev)
            if line is not None:
                human(line)

    if args.follow:
        await rpc_call("logs.get", {"session": args.session, "follow": True}, stream_cb=on_event, timeout=None)
    else:
        res = await rpc_call("logs.get", {"session": args.session})
        for ev in res.get("events") or []:
            on_event(ev)
    return EXIT_OK


async def cmd_result(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("result.get", {"run": args.run})
    if json_mode:
        emit_json(res)
        return EXIT_OK
    human(res.get("answer") or "")
    files = res.get("changed_files") or []
    human("")
    if files:
        human("Changed files:")
        for path in files:
            human(f"  - {path}")
    else:
        human("Changed files: none")
    return EXIT_OK


async def cmd_wait(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {"run": args.run}
    if args.timeout is not None:
        params["timeout"] = args.timeout
    res = await rpc_call("wait.run", params, timeout=None)
    status = res.get("status")
    code = int(res.get("exit_code") or EXIT_OK)
    if json_mode:
        emit_json(res)
    else:
        if status == "succeeded":
            route = f" ({res.get('provider')}/{res.get('model')})" if res.get("provider") else ""
            human(f"Run {res['run_id']} finished: succeeded{route}")
        elif status == "waiting_for_input":
            approval = res.get("approval") or {}
            human(f"Run {res['run_id']} needs input: approval {approval.get('id')} - {approval.get('summary')}")
            if approval.get("id"):
                human(
                    f"Approve: {CLI_NAME} approve {approval.get('id')}    Deny: {CLI_NAME} deny {approval.get('id')}"
                )
        else:
            line = f"Run {res['run_id']} finished: {status}"
            if res.get("error"):
                line += f" - {res.get('error')}"
            human(line)
    return code


async def cmd_approve(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("approve.request", {"request": args.request})
    if json_mode:
        emit_json(res)
    else:
        human(f"Approved {res['id']}. Run {res['run_id']} continues.")
    return EXIT_OK


async def cmd_deny(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("deny.request", {"request": args.request})
    if json_mode:
        emit_json(res)
    else:
        human(f"Denied {res['id']}. Run {res['run_id']} continues.")
    return EXIT_OK


async def cmd_cancel(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("run.cancel", {"run": args.run})
    if json_mode:
        emit_json(res)
    else:
        msg = f"Run {res['run_id']} is {res['status']}"
        if res.get("error"):
            msg += f" ({res['error']})"
        human(msg)
    return EXIT_OK


async def cmd_schedule_add(args: argparse.Namespace, json_mode: bool) -> int:
    prompt = read_prompt(args.prompt)
    params: dict[str, Any] = {"instance": args.instance, "prompt": prompt, "at": args.at}
    if args.model:
        params["model"] = args.model
    if args.provider:
        params["provider"] = args.provider
    res = await rpc_call("schedule.add", params)
    if json_mode:
        emit_json(res)
    else:
        human(f"Scheduled {res['id']} for {res['at']} on instance '{res['instance']}'")
    return EXIT_OK


async def cmd_schedule_list(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("schedule.list", {})
    if json_mode:
        emit_json(res)
        return EXIT_OK
    schedules = res.get("schedules") or []
    if not schedules:
        human("No scheduled runs.")
        return EXIT_OK
    for sch in schedules:
        line = (
            f"{sch['id']}  {sch['status']}  {sch['at']}  {sch['instance']}  "
            f"{sch.get('provider') or 'auto'}/{sch.get('model') or '-'}  {preview(sch.get('prompt'), 50)}"
        )
        if sch.get("run_id"):
            line += f"  run={sch['run_id']}"
        if sch.get("error"):
            line += f"  error={sch.get('error')}"
        human(line)
    return EXIT_OK


async def cmd_schedule_remove(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("schedule.remove", {"id": args.id})
    if json_mode:
        emit_json(res)
    else:
        human(f"Schedule {res['removed']} removed")
    return EXIT_OK


# -- Freebuff TUI sessions ------------------------------------------------


def format_tui_session_human(sess: dict[str, Any]) -> str:
    lines = [
        f"TUI session: {sess.get('id')}",
        f"Name:     {sess.get('name')}",
        f"State:    {sess.get('state')}"
        + (f" (exit code {sess.get('exit_code')})" if sess.get("exit_code") is not None else ""),
        f"Dir:      {sess.get('cwd')}",
        f"Size:     {sess.get('cols')}x{sess.get('rows')}",
    ]
    if sess.get("origin"):
        lines.append(f"Origin:   {sess.get('origin')}")
    if sess.get("run_id"):
        lines.append(f"Run:      {sess.get('run_id')}")
    if sess.get("session_id"):
        lines.append(f"Session:  {sess.get('session_id')}")
    if sess.get("instance"):
        lines.append(f"Instance: {sess.get('instance')}")
    if sess.get("chat_id"):
        lines.append(f"Chat:     {sess.get('chat_id')}")
    return "\n".join(lines)


def format_tui_chat_human(chat: dict[str, Any]) -> str:
    messages = chat.get("messages") or []
    if not messages:
        return "No Freebuff chat messages found for this TUI session yet."
    lines: list[str] = []
    for msg in messages:
        lines.append(f"[{msg.get('role') or 'message'}]")
        text = str(msg.get("text") or "").strip()
        if text:
            lines.append(text)
        for tool in msg.get("tools") or []:
            lines.append(
                f"  tool: {tool.get('name')} {preview(json.dumps(tool.get('input') or {}, ensure_ascii=False), 160)}"
            )
        lines.append("")
    return "\n".join(lines).rstrip()


async def cmd_tui_list(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("tui.list", {})
    if json_mode:
        emit_json(res)
        return EXIT_OK
    sessions = res.get("sessions") or []
    if not sessions:
        human(f"No Freebuff TUI sessions. Start one with: {CLI_NAME} tui start <dir>")
        if not res.get("available", True):
            human(f"Freebuff binary not found ('{res.get('binary')}'); set FH_FREEBUFF_BIN or install Freebuff.")
        return EXIT_OK
    rows = [("ID", "STATE", "NAME", "DIR", "ORIGIN", "RUN")]
    for sess in sessions:
        rows.append(
            (
                str(sess.get("id")),
                str(sess.get("state")),
                str(sess.get("name") or ""),
                str(sess.get("cwd") or ""),
                str(sess.get("origin") or ""),
                str(sess.get("run_id") or "-"),
            )
        )
    widths = [max(len(row[i]) for row in rows) for i in range(len(rows[0]))]
    for row in rows:
        human("  ".join(cell.ljust(widths[i]) for i, cell in enumerate(row)).rstrip())
    if not res.get("available", True):
        human(f"Freebuff binary not found ('{res.get('binary')}'); set FH_FREEBUFF_BIN or install Freebuff.")
    return EXIT_OK


async def cmd_tui_start(args: argparse.Namespace, json_mode: bool) -> int:
    params: dict[str, Any] = {"cwd": args.cwd, "origin": "cli"}
    if args.name:
        params["name"] = args.name
    if args.rows is not None:
        params["rows"] = args.rows
    if args.cols is not None:
        params["cols"] = args.cols
    res = await rpc_call("tui.create", params, timeout=30.0)
    if json_mode:
        emit_json(res)
        return EXIT_OK
    human(format_tui_session_human(res))
    human("")
    screen = res.get("screen") or {}
    human(str(screen.get("text") or ""))
    human("")
    human(f"Control it with: {CLI_NAME} tui send {res['id']} --enter <text> | {CLI_NAME} tui key {res['id']} <key> | {CLI_NAME} web")
    return EXIT_OK


async def cmd_tui_view(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("tui.get", {"id": args.id})
    if json_mode:
        emit_json(res)
        return EXIT_OK
    human(format_tui_session_human(res))
    human("")
    screen = res.get("screen") or {}
    human(str(screen.get("text") or ""))
    return EXIT_OK


async def cmd_tui_send(args: argparse.Namespace, json_mode: bool) -> int:
    text = args.text
    if text is None or text == "-":
        text = read_stdin_text("text")
    params: dict[str, Any] = {"id": args.id, "text": text}
    if args.enter:
        params["enter"] = True
    res = await rpc_call("tui.input", params)
    if json_mode:
        emit_json(res)
        return EXIT_OK
    human(
        f"Sent {len(text)} character(s) to TUI session {args.id}"
        + (" and pressed Enter." if args.enter else ".")
    )
    return EXIT_OK


async def cmd_tui_key(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("tui.input", {"id": args.id, "keys": list(args.key)})
    if json_mode:
        emit_json(res)
        return EXIT_OK
    human(f"Sent keys to TUI session {args.id}: {', '.join(args.key)}")
    return EXIT_OK


async def cmd_tui_resize(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("tui.resize", {"id": args.id, "rows": args.rows, "cols": args.cols})
    if json_mode:
        emit_json(res)
        return EXIT_OK
    human(f"Resized TUI session {args.id} to {args.cols}x{args.rows}")
    return EXIT_OK


async def cmd_tui_stop(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("tui.close", {"id": args.id}, timeout=30.0)
    if json_mode:
        emit_json(res)
        return EXIT_OK
    sess = res.get("session") or {}
    human(f"Closed TUI session {args.id} (state: {sess.get('state')}, exit code: {sess.get('exit_code')})")
    return EXIT_OK


async def cmd_tui_chat(args: argparse.Namespace, json_mode: bool) -> int:
    res = await rpc_call("tui.chat", {"id": args.id})
    if json_mode:
        emit_json(res)
        return EXIT_OK
    human(format_tui_chat_human(res))
    return EXIT_OK


async def cmd_web(args: argparse.Namespace, json_mode: bool) -> int:
    from .web import build_web_url, load_or_create_token

    info = await rpc_call("service.status")
    web = info.get("web") if isinstance(info.get("web"), dict) else {}
    if not web.get("running"):
        message = web.get("error") or "the web dashboard is not running in the service"
        raise RpcError(message, EXIT_ERROR, "web_error")
    host = str(web.get("host") or "127.0.0.1")
    port = int(web.get("port") or 0)
    token = load_or_create_token(None)
    url = build_web_url(host, port, token)
    if json_mode:
        emit_json({"url": url, "host": host, "port": port, "running": True})
    else:
        human(f"FreeHive web dashboard: {url}")
    return EXIT_OK


async def cmd_service_status(args: argparse.Namespace, json_mode: bool) -> int:
    if not await is_service_up():
        if json_mode:
            emit_json({"running": False})
        else:
            human("service: stopped")
        return EXIT_UNAVAILABLE
    info = await rpc_call("service.status", ensure=False)
    if json_mode:
        emit_json(info)
    else:
        human(format_service_status(info))
    return EXIT_OK


async def cmd_service_start(args: argparse.Namespace, json_mode: bool) -> int:
    already = await is_service_up()
    if not already:
        start_service_daemon()
        if not await wait_service_up(8.0):
            raise ServiceUnavailable(f"service unavailable: could not start {DAEMON_NAME} (see {log_path()})")
    try:
        info = await rpc_call("service.status", ensure=False)
    except Exception as exc:
        raise ServiceUnavailable(f"service unavailable: {exc}") from exc
    if json_mode:
        out = dict(info)
        out["already_running"] = already
        emit_json(out)
    else:
        human(format_service_status(info))
        if already:
            human("(service was already running)")
    return EXIT_OK


async def cmd_service_stop(args: argparse.Namespace, json_mode: bool) -> int:
    if not await is_service_up():
        if json_mode:
            emit_json({"stopping": False, "running": False, "message": "service is not running"})
        else:
            human("service: stopped (was not running)")
        return EXIT_OK
    stopped = await _stop_service_daemon()
    if json_mode:
        emit_json({"stopping": True, "running": not stopped, "stopped": stopped})
    else:
        human("service: stopped" if stopped else "service: did not stop")
    return EXIT_OK if stopped else EXIT_UNAVAILABLE


async def cmd_service_restart(args: argparse.Namespace, json_mode: bool) -> int:
    info = await restart_service_daemon()
    if json_mode:
        emit_json(info)
    else:
        human(format_service_status(info))
        human("service: restarted")
    return EXIT_OK


# -- auth (local, no service needed) --------------------------------------


def _local_registry() -> ProviderRegistry:
    return ProviderRegistry(load_config())


def _require_auth_target(registry: ProviderRegistry, provider_id: str) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    p = registry.get(provider_id)
    if p is not None:
        return p, None
    meta = agent_credential(provider_id)
    if meta is not None:
        return None, meta
    available = list(registry.ordered_ids()) + list(AGENT_CREDENTIALS)
    raise UsageError(f"unknown provider '{provider_id}' (available: {', '.join(available)})")


def _require_known_provider(registry: ProviderRegistry, provider_id: str) -> dict[str, Any]:
    p, _meta = _require_auth_target(registry, provider_id)
    if p is None:
        raise UsageError(f"provider '{provider_id}' is an agent credential, not an LLM provider")
    return p


def _store_label() -> str:
    return "local keystore"


def cmd_auth_set(args: argparse.Namespace, json_mode: bool) -> int:
    registry = _local_registry()
    provider_id = str(args.provider).strip().lower()
    if is_agentic_provider(provider_id):
        raise UsageError(f"provider '{provider_id}' is keyless and does not use an API key")
    p, meta = _require_auth_target(registry, provider_id)
    label = p["label"] if p is not None else str((meta or {}).get("label") or provider_id)
    raw_name = getattr(args, "name", None)
    name_given = bool(isinstance(raw_name, str) and raw_name.strip())
    if name_given and meta is not None:
        raise UsageError("--name is only used for provider API keys")
    account: str | None = None
    if name_given:
        try:
            account = keychain.check_account_name(raw_name)
        except keychain.KeychainError as exc:
            raise UsageError(str(exc)) from exc
    if sys.stdin.isatty():
        suffix = f" [{account}]" if account else ""
        prompt = f"API key for {label} ({provider_id}){suffix}: "
        try:
            key = getpass.getpass(prompt)
        except (EOFError, KeyboardInterrupt) as exc:
            raise UsageError("no API key was entered") from exc
    else:
        key = sys.stdin.read().strip()
    if not key:
        raise UsageError("API key is empty (pipe it on standard input or type it at the prompt)")
    try:
        keychain.set_key(provider_id, key, account)
    except keychain.KeychainError as exc:
        raise RpcError(str(exc), EXIT_ERROR, "keystore_error") from exc
    out = {"provider": provider_id, "stored": True, "source": keychain.stored_source()}
    if name_given:
        out["name"] = account
        out["key_count"] = len(keychain.list_stored_keys(provider_id))
    if json_mode:
        emit_json(out)
    else:
        where = _store_label()
        if name_given:
            count = len(keychain.list_stored_keys(provider_id))
            human(
                f"API key for credential '{provider_id}' account '{account}' stored in the {where} "
                f"({count} key(s) total)."
            )
        else:
            human(f"API key for credential '{provider_id}' stored in the {where}.")
    return EXIT_OK


def _auth_status_item(registry: ProviderRegistry, provider_id: str) -> dict[str, Any]:
    p = registry.get(provider_id)
    if p is None and is_agentic_provider(provider_id):
        meta = agentic_provider(provider_id) or {}
        available = agentic_provider_available(provider_id)
        return {
            "provider": provider_id,
            "label": meta.get("label") or provider_id,
            "kind": "agentic",
            "configured": True,
            "source": None,
            "key_count": 0,
            "accounts": [],
            "keyless": True,
            "env_vars": [],
            "status": "ready" if available else "unavailable",
            "key_url": None,
            "notes": meta.get("notes") or "",
        }
    if p is None:
        meta = agent_credential(provider_id)
        assert meta is not None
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
        }
    creds = registry.credentials(provider_id)
    credential = creds[0] if creds else {"key": None, "source": None, "env_var": None, "name": None, "id": None}
    source = credential["source"]
    accounts = [
        {"name": c["name"], "source": c["source"], "env_var": c["env_var"]}
        for c in creds
    ]
    return {
        "provider": provider_id,
        "label": p["label"],
        "kind": "provider",
        "configured": bool(p["keyless"] or source is not None),
        "source": source,
        "key_count": len(creds),
        "accounts": accounts,
        "keyless": bool(p["keyless"]),
        "env_vars": list(p["api_key_env"]),
        "status": registry.provider_view(provider_id)["status"],
        "key_url": p.get("key_url"),
    }


def cmd_auth_status(args: argparse.Namespace, json_mode: bool) -> int:
    registry = _local_registry()
    if args.provider:
        provider_id = str(args.provider).strip().lower()
        if not is_agentic_provider(provider_id):
            _require_auth_target(registry, provider_id)
        ids = [provider_id]
    else:
        ids = registry.ordered_ids() + list(AGENTIC_PROVIDERS) + list(AGENT_CREDENTIALS)
    items = [_auth_status_item(registry, pid) for pid in ids]
    if json_mode:
        emit_json({"providers": items})
        return EXIT_OK
    for item in items:
        provider_id = item["provider"]
        names = [a["name"] for a in (item.get("accounts") or [])]
        if item["source"] == "keystore":
            source_label = "local keystore"
            if len(names) > 1:
                text = f"configured ({len(names)} keys: {', '.join(names)}; {source_label})"
            elif names and names[0] != "default":
                text = f"configured (account '{names[0]}'; {source_label})"
            else:
                text = f"configured ({source_label})"
        elif item["source"] == "environment":
            text = "configured (environment)"
        elif item.get("kind") == "agentic":
            text = "agentic provider (keyless, no key required)"
            if item.get("status") == "unavailable":
                text = "agentic provider (keyless; Freebuff CLI not found)"
        elif item["keyless"]:
            text = "keyless (no key required)"
        else:
            envs = " or ".join(item["env_vars"][:-1]) if len(item["env_vars"]) > 1 else ""
            env_name = item["env_vars"][0] if item["env_vars"] else "an environment variable"
            env_text = f"{envs} / {env_name}" if envs else env_name
            text = f"not configured (run: {CLI_NAME} auth set --provider {provider_id}, or set {env_text})"
        human(f"{provider_id}: {text}")
    return EXIT_OK


def cmd_auth_remove(args: argparse.Namespace, json_mode: bool) -> int:
    registry = _local_registry()
    provider_id = str(args.provider).strip().lower()
    if is_agentic_provider(provider_id):
        raise UsageError(f"provider '{provider_id}' is keyless and does not use an API key")
    _require_auth_target(registry, provider_id)
    raw_name = getattr(args, "name", None)
    name_given = bool(isinstance(raw_name, str) and raw_name.strip())
    if name_given and agent_credential(provider_id) is not None:
        raise UsageError("--name is only used for provider API keys")
    account: str | None = None
    if name_given:
        try:
            account = keychain.check_account_name(raw_name)
        except keychain.KeychainError as exc:
            raise UsageError(str(exc)) from exc
    try:
        removed = keychain.delete_key(provider_id, account)
    except keychain.KeychainError as exc:
        raise RpcError(str(exc), EXIT_ERROR, "keystore_error") from exc
    out = {"provider": provider_id, "removed": removed}
    if name_given:
        out["name"] = account
    if json_mode:
        emit_json(out)
    else:
        target_label = f"account '{account}' of credential '{provider_id}'" if account else f"credential '{provider_id}'"
        if removed:
            human(f"API key for {target_label} removed from the {_store_label()}.")
        else:
            human(f"No API key for {target_label} was stored in the {_store_label()}.")
    return EXIT_OK


async def cmd_version(args: argparse.Namespace, json_mode: bool) -> int:
    if json_mode:
        emit_json({"name": "freehive", "cli": CLI_NAME, "version": VERSION})
    else:
        human(f"FreeHive ({CLI_NAME}) {VERSION}")
    return EXIT_OK


def guide_data() -> dict[str, Any]:
    return {
        "name": "FreeHive",
        "cli": CLI_NAME,
        "daemon": DAEMON_NAME,
        "version": VERSION,
        "purpose": "Aggregate free-tier OpenAI-compatible LLM APIs and expose them as subagents for AI agents.",
        "concepts": {
            "provider": "A free LLM API endpoint or a keyless agentic provider. Built-ins: kilo, groq, zai, qwen-portal, openrouter, stencil, gemini, cohere, nvidia, cloudflare, sea-lion, typhoon, freeinference, ovhcloud, mixlayer, pollinations, ai-horde, databricks, novai, ollama, freebuff, and freebuff-tui (agentic, installed Freebuff TUI, no key). Custom providers come from the FreeHive config. API keys are managed with fh auth or the web dashboard (fh web).",
            "agentic_provider": "A keyless installed agent exposed as a provider. Freebuff TUI (freebuff-tui) is the built-in agentic provider: it uses its own Freebuff login, needs no API key, and runs through fh run, fh send or fh delegate with --provider freebuff-tui or --agent freebuff-tui.",
            "target": "One provider plus model. Use it directly or as a subagent.",
            "delegate": "One-shot blocking subagent call. Returns the answer directly. No workspace tools.",
            "run": "Background coding-agent run in a workspace instance. Queues work and returns IDs. The agent can call other free providers with its nested subagent tool.",
            "instance": "A named binding to one workspace directory.",
            "session": "A persistent conversation. Follow up with fh send.",
            "agent": "The worker that executes a run: freehive (provider adapter, default), freebuff-tui (installed Freebuff TUI), omp (installed omp CLI), amp (installed Amp CLI), or interpreter (installed Open Interpreter CLI).",
            "tui": "A live Freebuff TUI process in a PTY. View and control it with fh tui or the web dashboard (fh web).",
            "web": "Local web dashboard and JSON API to view and manage all agents, runs, sessions, approvals, providers, API keys and Freebuff TUI sessions.",
        },
        "workflow": [
            f"{CLI_NAME} providers list --json",
            f"{CLI_NAME} subagents --json",
            f"{CLI_NAME} delegate --role reviewer - --json <<'PROMPT'",
            "...task and context...",
            "PROMPT",
            f"{CLI_NAME} instance create demo --dir /abs/path --json",
            f"{CLI_NAME} run demo - --json <<'PROMPT'",
            "...coding task...",
            "PROMPT",
            f"{CLI_NAME} wait <run_id> --json --timeout 280",
            f"{CLI_NAME} result <run_id> --json",
            f"{CLI_NAME} tui start /abs/path --json",
            f"{CLI_NAME} web",
        ],
        "commands": [
            {"command": f"{CLI_NAME} providers list", "purpose": "Show provider status, keys, and cooldowns."},
            {"command": f"{CLI_NAME} providers test [provider] [--mode health|full]", "purpose": "Probe provider endpoints and models. health checks GET /models only; full also sends a test prompt to one model."},
            {"command": f"{CLI_NAME} providers reset [provider]", "purpose": "Clear provider cooldowns."},
            {"command": f"{CLI_NAME} models [--provider P] [--refresh]", "purpose": "List free models across providers."},
            {"command": f"{CLI_NAME} limits [--provider P] [--refresh]", "purpose": "Show full model usage limits: provider quotas, captured rate-limit headers and model context/output limits."},
            {"command": f"{CLI_NAME} diagnostics <session>", "purpose": "Show full session diagnostics: runs, token usage, tools, approvals, errors and issues."},
            {"command": f"{CLI_NAME} subagents", "purpose": "List subagent roles and ready provider/model targets."},
            {"command": f"{CLI_NAME} delegate [--role R] [--provider P] [--model M] [--agent {'|'.join(AGENT_IDS)}] [--cwd DIR] [--system TEXT] [--timeout S] [prompt]", "purpose": "Run a one-shot subagent task. Prompt from argument or stdin. Supports automatic fallback for auto. Use --agent freebuff-tui, omp, amp or interpreter to ask that installed agent."},
            {"command": f"{CLI_NAME} instance create <name> --dir <path> [--provider P] [--model M] [--agent {'|'.join(AGENT_IDS)}]", "purpose": "Register a workspace. Use --agent freebuff-tui, omp, amp or interpreter to run that agent as the coding agent. omp accepts --model <omp-model>."},
            {"command": f"{CLI_NAME} instance list | remove <name>", "purpose": "List or remove instances (never deletes workspace files)."},
            {"command": f"{CLI_NAME} run <instance> [prompt] [--provider P] [--model M]", "purpose": "Queue a background coding run and return session_id and run_id."},
            {"command": f"{CLI_NAME} send <session> [prompt] [--provider P] [--model M]", "purpose": "Queue a follow-up run in a session."},
            {"command": f"{CLI_NAME} wait <run> [--timeout S]", "purpose": "Block until done (exit 0/5), approval needed (exit 6), or timeout (exit 7)."},
            {"command": f"{CLI_NAME} result <run>", "purpose": "Return final answer and changed files."},
            {"command": f"{CLI_NAME} approve <request> | deny <request>", "purpose": "Answer a pending approval."},
            {"command": f"{CLI_NAME} status [id]", "purpose": "Show run, session, instance, or service state."},
            {"command": f"{CLI_NAME} logs <session> [--follow]", "purpose": "Print or stream session events (JSON Lines with --json)."},
            {"command": f"{CLI_NAME} cancel <run>", "purpose": "Stop a queued or active run."},
            {"command": f"{CLI_NAME} schedule add <instance> [prompt] --at <time> [--provider P] [--model M]", "purpose": "Queue a later run."},
            {"command": f"{CLI_NAME} schedule list | remove <id>", "purpose": "Manage schedules."},
            {"command": f"{CLI_NAME} service start | stop | restart | status", "purpose": "Control the local background service (and its web dashboard)."},
            {"command": f"{CLI_NAME} tui list | start <dir> [--name N] [--rows R] [--cols C] | view <id> | send <id> [text] [--enter] | key <id> <key...> | resize <id> --rows R --cols C | chat <id> | stop <id>", "purpose": "View and control live Freebuff TUI sessions. They also appear in the web dashboard."},
            {"command": f"{CLI_NAME} web", "purpose": "Print the URL of the local web dashboard and JSON API run by the service to view and manage all agents, approvals, provider limits, API keys and Freebuff TUI sessions."},
            {"command": f"{CLI_NAME} auth set --provider <id> [--name NAME]", "purpose": "Store a provider or agent API key in the local keystore (reads stdin). Use --name to add an extra account key for a provider; all accounts rotate automatically."},
            {"command": f"{CLI_NAME} auth status [--provider <id>]", "purpose": "Show credential configuration, accounts and sources without revealing keys."},
            {"command": f"{CLI_NAME} auth remove --provider <id> [--name NAME]", "purpose": "Remove one named account key, or all keys for a provider/agent credential from the credential store."},
            {"command": f"{CLI_NAME} usage [--provider P]", "purpose": "Show local routing and delegation statistics."},
            {"command": f"{CLI_NAME} guide", "purpose": "Print this guide."},
            {"command": f"{CLI_NAME} version", "purpose": "Print the version."},
        ],
        "subagent_roles": [
            {"name": name, "description": info["description"]}
            for name, info in SUBAGENT_ROLES.items()
        ],
        "nested_subagent_tool": {
            "description": "A coding agent run can call another free provider as a subagent with a JSON tool block. Subagents return text and cannot touch the workspace.",
            "example": '```json\\n{"tool": "subagent", "role": "reviewer", "prompt": "Review the patch for bugs."}\\n```',
            "optional_selectors": ["role", "provider", "model", "agent"],
        },
        "exit_codes": {
            "0": "success (queueing commands return 0 once accepted)",
            "1": "general error",
            "2": "invalid usage",
            "3": "service unavailable",
            "4": "not found",
            "5": "run or delegation failed, cancelled, or interrupted",
            "6": "run waits for approval (wait command)",
            "7": "wait or delegation timed out",
        },
        "json_rules": "Pass --json anywhere. Successful output is one JSON object on stdout (logs --json is JSON Lines). Errors are one JSON object on stderr with error and exit_code. Set FH_JSON=1 to make JSON the default.",
        "approval_policy": [
            "File edits inside the workspace need no approval.",
            "Every shell command needs approval.",
            "File access outside the workspace needs approval.",
            "Subagents have no workspace, shell, or file access.",
        ],
        "safety": [
            "Never put secrets in prompts.",
            "Only approve shell commands and outside-workspace access that are safe and needed.",
            "Do not stop the service unless the user asks; active runs become interrupted.",
            "Do not manage credentials unless the user asks.",
        ],
    }


async def cmd_guide(args: argparse.Namespace, json_mode: bool) -> int:
    data = guide_data()
    if json_mode:
        emit_json(data)
        return EXIT_OK
    lines = [
        f"FreeHive ({CLI_NAME}) {VERSION} - {data['purpose']}",
        "",
        "Quick workflow:",
        f"  1. {CLI_NAME} providers list --json      # check free providers",
        f"  2. {CLI_NAME} subagents --json           # see roles and ready models",
        f"  3. {CLI_NAME} delegate --role reviewer - --json   # one-shot subagent",
        f"  4. {CLI_NAME} run <instance> - --json    # workspace coding agent",
        "",
        "Key rules:",
        f"  - Always pass --json (or set FH_JSON=1) when another program reads output.",
        "  - delegate is blocking. run is non-blocking; use wait, approve/deny, result.",
        "  - Coding agents can call other free providers with the nested `subagent` tool.",
        "  - Shell commands and access outside the workspace need approval.",
        "",
        f"Run '{CLI_NAME} guide --json' for the full machine-readable command list.",
    ]
    human("\n".join(lines))
    return EXIT_OK


# ---------------------------------------------------------------------------
# Argument parsing
# ---------------------------------------------------------------------------


def build_parser() -> Parser:
    epilog = (
        f"Examples:\n"
        f"  {CLI_NAME} subagents --json\n"
        f"  {CLI_NAME} delegate --role reviewer - --json <<'PROMPT'\n"
        f"  Review src/parser.py for bugs.\n"
        f"  PROMPT\n"
        f"  {CLI_NAME} instance create demo --dir /abs/path --json\n"
        f"  {CLI_NAME} run demo - --json <<'PROMPT'\n"
        f"  Fix the failing test and run pytest.\n"
        f"  PROMPT\n"
        f"  {CLI_NAME} wait run_abcd1234 --json --timeout 280\n"
        f"  {CLI_NAME} result run_abcd1234 --json\n\n"
        f"Run '{CLI_NAME} guide --json' for a compact guide made for AI agents."
    )
    json_parent = argparse.ArgumentParser(add_help=False)
    json_parent.add_argument(
        "--json",
        action="store_true",
        default=argparse.SUPPRESS,
        help="Print one JSON object (errors go to stderr)",
    )
    parser = Parser(
        prog=CLI_NAME,
        description="FreeHive: aggregate free-tier LLM APIs and use them as subagents.",
        epilog=epilog,
        formatter_class=argparse.RawDescriptionHelpFormatter,
        parents=[json_parent],
    )
    parser.add_argument("--version", action="store_true", help="Show version")
    sub = parser.add_subparsers(dest="command", metavar="<command>")
    sub.required = False

    # instance
    p_instance = sub.add_parser("instance", parents=[json_parent], help="Manage workspace instances")
    sub_i = p_instance.add_subparsers(dest="instance_command", metavar="<action>")
    sub_i.required = True
    p = sub_i.add_parser("create", parents=[json_parent], help="Register a workspace")
    p.add_argument("name")
    p.add_argument("--dir", required=True)
    p.add_argument("--provider", help="Free provider id or 'auto' (default: service default)")
    p.add_argument("--model")
    p.add_argument(
        "--agent",
        choices=list(AGENT_IDS),
        default="freehive",
        help="Agent backend: freehive (provider adapter, default), freebuff-tui, omp, amp or interpreter",
    )
    sub_i.add_parser("list", parents=[json_parent], help="List instances")
    p = sub_i.add_parser("remove", parents=[json_parent], help="Remove an instance (never deletes workspace files)")
    p.add_argument("name")

    # run
    p = sub.add_parser("run", parents=[json_parent], help="Queue a background coding-agent run in an instance")
    p.add_argument("instance")
    p.add_argument("prompt", nargs="?", help="Prompt text, or '-' / omit to read stdin")
    p.add_argument("--provider", help="Free provider id or 'auto' (default: instance or service default)")
    p.add_argument("--model", help="Model ID from 'fh models'")

    # send
    p = sub.add_parser("send", parents=[json_parent], help="Queue a follow-up run in a session")
    p.add_argument("session")
    p.add_argument("prompt", nargs="?", help="Prompt text, or '-' / omit to read stdin")
    p.add_argument("--provider", help="Free provider id or 'auto' (default: session route)")
    p.add_argument("--model", help="Model ID (default: session route)")

    # delegate
    p = sub.add_parser("delegate", parents=[json_parent],
        help="Run a one-shot subagent task and print its answer",
        description="Send one prompt to a free model through the provider pool. Blocks until the answer arrives. No workspace tools. Uses automatic fallback for provider 'auto'.",
    )
    p.add_argument("prompt", nargs="?", help="Prompt text, or '-' / omit to read stdin")
    p.add_argument("--role", help="Subagent role: " + ", ".join(SUBAGENT_ROLES) + f" (default: {DEFAULT_ROLE})")
    p.add_argument("--provider", help="Free provider id or 'auto' (default: service default)")
    p.add_argument("--model", help="Model ID (use with --provider for non-default models)")
    p.add_argument("--system", help="Extra instructions added to the role system prompt")
    p.add_argument("--timeout", type=positive_finite_float, help="Total seconds to wait for an answer (default: service delegate_timeout)")
    p.add_argument(
        "--agent",
        choices=list(AGENT_IDS),
        help="Agent to use: freehive (provider, default), freebuff-tui, omp, amp or interpreter",
    )
    p.add_argument("--cwd", help="Working directory for freebuff-tui, omp, amp or interpreter (default: a temporary directory)")

    # subagents
    sub.add_parser("subagents", parents=[json_parent], help="List subagent roles and ready free provider/model targets")

    # providers
    p_prov = sub.add_parser("providers", parents=[json_parent], help="Inspect and test free providers")
    sub_p = p_prov.add_subparsers(dest="providers_command", metavar="<action>")
    sub_p.required = True
    sub_p.add_parser("list", parents=[json_parent], help="List providers with status, credentials and cooldowns")
    p = sub_p.add_parser("test", parents=[json_parent], help="Test provider health or send a test prompt")
    p.add_argument("provider", nargs="?")
    p.add_argument(
        "--mode",
        choices=("health", "full"),
        default="health",
        help="health checks GET /models only; full also sends a test prompt to one model (default: health)",
    )
    p = sub_p.add_parser("reset", parents=[json_parent], help="Clear provider cooldowns")
    p.add_argument("provider", nargs="?")

    # models
    p = sub.add_parser("models", parents=[json_parent], help="List free models across providers")
    p.add_argument("--provider", help="Show models for one provider")
    p.add_argument("--refresh", action="store_true", help="Refresh live model lists")

    # limits
    p = sub.add_parser("limits", parents=[json_parent], help="Show model usage limits, provider quotas and rate-limit headers")
    p.add_argument("--provider", help="Show limits for one provider")
    p.add_argument("--refresh", action="store_true", help="Refresh model metadata and quota endpoints")

    # diagnostics
    p = sub.add_parser("diagnostics", parents=[json_parent], help="Show full diagnostics for a session or run")
    p.add_argument("session", help="Session ID (or run ID)")

    # usage
    p = sub.add_parser("usage", parents=[json_parent], help="Show local routing and delegation statistics")
    p.add_argument("--provider", help="Limit provider health to one provider")

    # status
    p = sub.add_parser("status", parents=[json_parent], help="Show run, session, instance or service state")
    p.add_argument("id", nargs="?")

    # logs
    p = sub.add_parser("logs", parents=[json_parent], help="Print or stream session events")
    p.add_argument("session")
    p.add_argument("--follow", action="store_true")

    # result
    p = sub.add_parser("result", parents=[json_parent], help="Print the final answer and changed files")
    p.add_argument("run")

    # wait
    p = sub.add_parser("wait", parents=[json_parent], help="Block until the run finishes or needs approval")
    p.add_argument("run")
    p.add_argument("--timeout", type=positive_finite_float)

    # approve / deny
    p = sub.add_parser("approve", parents=[json_parent], help="Approve a pending permission request")
    p.add_argument("request")
    p = sub.add_parser("deny", parents=[json_parent], help="Deny a pending permission request")
    p.add_argument("request")

    # cancel
    p = sub.add_parser("cancel", parents=[json_parent], help="Stop a queued or active run")
    p.add_argument("run")

    # service
    p_service = sub.add_parser("service", parents=[json_parent], help="Control the background service")
    sub_s = p_service.add_subparsers(dest="service_command", metavar="<action>")
    sub_s.required = True
    sub_s.add_parser("start", parents=[json_parent], help="Start the service")
    sub_s.add_parser("stop", parents=[json_parent], help="Stop the service")
    sub_s.add_parser("restart", parents=[json_parent], help="Restart the service and its web dashboard")
    sub_s.add_parser("status", parents=[json_parent], help="Show service status")

    # schedule
    p_sched = sub.add_parser("schedule", parents=[json_parent], help="Manage scheduled runs")
    sub_sc = p_sched.add_subparsers(dest="schedule_command", metavar="<action>")
    sub_sc.required = True
    p = sub_sc.add_parser("add", parents=[json_parent], help="Queue a later run")
    p.add_argument("instance")
    p.add_argument("prompt", nargs="?")
    p.add_argument("--at", required=True, help="ISO-8601 time or relative time like +30m")
    p.add_argument("--provider", help="Free provider id or 'auto'")
    p.add_argument("--model")
    sub_sc.add_parser("list", parents=[json_parent], help="List scheduled runs")
    p = sub_sc.add_parser("remove", parents=[json_parent], help="Remove a pending scheduled run")
    p.add_argument("id")

    # tui
    p_tui = sub.add_parser("tui", parents=[json_parent], help="View and control live Freebuff TUI sessions")
    sub_tui = p_tui.add_subparsers(dest="tui_command", metavar="<action>")
    sub_tui.required = True
    sub_tui.add_parser("list", parents=[json_parent], help="List Freebuff TUI sessions")
    p = sub_tui.add_parser("start", parents=[json_parent], help="Start a Freebuff TUI session in a workspace")
    p.add_argument("cwd", help="Workspace directory for the TUI")
    p.add_argument("--name", help="Display name for the session")
    p.add_argument("--rows", type=positive_int, help="Terminal rows (default 36)")
    p.add_argument("--cols", type=positive_int, help="Terminal columns (default 110)")
    p = sub_tui.add_parser("view", parents=[json_parent], help="Show a TUI session and its rendered screen")
    p.add_argument("id", help="TUI session ID")
    p = sub_tui.add_parser("send", parents=[json_parent], help="Send text to a TUI session")
    p.add_argument("id", help="TUI session ID")
    p.add_argument("text", nargs="?", help="Text to type, or '-' / omit to read stdin")
    p.add_argument("--enter", action="store_true", help="Press Enter after the text")
    p = sub_tui.add_parser("key", parents=[json_parent], help="Send named keys (enter, esc, tab, up, down, ctrl+c, ...)")
    p.add_argument("id", help="TUI session ID")
    p.add_argument("key", nargs="+", help="Key names")
    p = sub_tui.add_parser("resize", parents=[json_parent], help="Resize the TUI terminal")
    p.add_argument("id", help="TUI session ID")
    p.add_argument("--rows", type=positive_int, required=True)
    p.add_argument("--cols", type=positive_int, required=True)
    p = sub_tui.add_parser("chat", parents=[json_parent], help="Show the Freebuff chat messages read from the TUI chat log")
    p.add_argument("id", help="TUI session ID")
    p = sub_tui.add_parser("stop", parents=[json_parent], help="Close a TUI session")
    p.add_argument("id", help="TUI session ID")

    # web
    sub.add_parser("web", parents=[json_parent], help="Show the URL of the local web dashboard run by the service")

    # auth
    p_auth = sub.add_parser("auth", parents=[json_parent], help="Manage provider API keys in the local keystore")
    sub_a = p_auth.add_subparsers(dest="auth_command", metavar="<action>")
    sub_a.required = True
    p = sub_a.add_parser("set", parents=[json_parent], help="Store a provider API key in the local keystore (reads stdin)")
    p.add_argument("--provider", required=True, help="Provider id, e.g. openrouter, groq, freebuff")
    p.add_argument("--name", help="Account name for an extra key (default: replace the default key)")
    p = sub_a.add_parser("status", parents=[json_parent], help="Show whether provider credentials are configured (no key values)")
    p.add_argument("--provider", help="Show only one provider")
    p = sub_a.add_parser("remove", parents=[json_parent], help="Remove a provider API key from the local keystore")
    p.add_argument("--provider", required=True, help="Provider id")
    p.add_argument("--name", help="Remove only this named account (default: remove all keys for the provider)")

    # guide / version
    sub.add_parser("guide", parents=[json_parent], help="Print a compact usage guide for AI agents")
    sub.add_parser("version", parents=[json_parent], help="Show version")

    return parser


async def run_command(args: argparse.Namespace, json_mode: bool) -> int:
    cmd = args.command
    if cmd == "instance":
        action = args.instance_command
        if action == "create":
            return await cmd_instance_create(args, json_mode)
        if action == "list":
            return await cmd_instance_list(args, json_mode)
        if action == "remove":
            return await cmd_instance_remove(args, json_mode)
    elif cmd == "run":
        return await cmd_run(args, json_mode)
    elif cmd == "send":
        return await cmd_send(args, json_mode)
    elif cmd == "delegate":
        return await cmd_delegate(args, json_mode)
    elif cmd == "subagents":
        return await cmd_subagents(args, json_mode)
    elif cmd == "providers":
        action = args.providers_command
        if action == "list":
            return await cmd_providers_list(args, json_mode)
        if action == "test":
            return await cmd_providers_test(args, json_mode)
        if action == "reset":
            return await cmd_providers_reset(args, json_mode)
    elif cmd == "models":
        return await cmd_models(args, json_mode)
    elif cmd == "limits":
        return await cmd_limits(args, json_mode)
    elif cmd == "diagnostics":
        return await cmd_diagnostics(args, json_mode)
    elif cmd == "usage":
        return await cmd_usage(args, json_mode)
    elif cmd == "status":
        return await cmd_status(args, json_mode)
    elif cmd == "logs":
        return await cmd_logs(args, json_mode)
    elif cmd == "result":
        return await cmd_result(args, json_mode)
    elif cmd == "wait":
        return await cmd_wait(args, json_mode)
    elif cmd == "approve":
        return await cmd_approve(args, json_mode)
    elif cmd == "deny":
        return await cmd_deny(args, json_mode)
    elif cmd == "cancel":
        return await cmd_cancel(args, json_mode)
    elif cmd == "schedule":
        action = args.schedule_command
        if action == "add":
            return await cmd_schedule_add(args, json_mode)
        if action == "list":
            return await cmd_schedule_list(args, json_mode)
        if action == "remove":
            return await cmd_schedule_remove(args, json_mode)
    elif cmd == "service":
        action = args.service_command
        if action == "start":
            return await cmd_service_start(args, json_mode)
        if action == "stop":
            return await cmd_service_stop(args, json_mode)
        if action == "restart":
            return await cmd_service_restart(args, json_mode)
        if action == "status":
            return await cmd_service_status(args, json_mode)
    elif cmd == "auth":
        action = args.auth_command
        if action == "set":
            return cmd_auth_set(args, json_mode)
        if action == "status":
            return cmd_auth_status(args, json_mode)
        if action == "remove":
            return cmd_auth_remove(args, json_mode)
    elif cmd == "tui":
        action = args.tui_command
        if action == "list":
            return await cmd_tui_list(args, json_mode)
        if action == "start":
            return await cmd_tui_start(args, json_mode)
        if action == "view":
            return await cmd_tui_view(args, json_mode)
        if action == "send":
            return await cmd_tui_send(args, json_mode)
        if action == "key":
            return await cmd_tui_key(args, json_mode)
        if action == "resize":
            return await cmd_tui_resize(args, json_mode)
        if action == "chat":
            return await cmd_tui_chat(args, json_mode)
        if action == "stop":
            return await cmd_tui_stop(args, json_mode)
    elif cmd == "web":
        return await cmd_web(args, json_mode)
    elif cmd == "guide":
        return await cmd_guide(args, json_mode)
    elif cmd == "version":
        return await cmd_version(args, json_mode)
    raise UsageError("unknown command")


def main(argv: list[str] | None = None) -> int:
    raw = list(sys.argv[1:] if argv is None else argv)
    env_json = os.environ.get("FH_JSON", "").strip().lower() in ("1", "true", "yes", "on")
    # Parse errors happen before argparse returns the --json flag. Use it only
    # to choose the error format, and ignore anything after the "--" separator.
    before_sep = raw[: raw.index("--")] if "--" in raw else raw
    parse_json = env_json or "--json" in before_sep
    parser = build_parser()
    try:
        args = parser.parse_args(raw)
    except UsageError as exc:
        print_error(str(exc), parse_json, exit_code=EXIT_USAGE)
        return EXIT_USAGE
    except SystemExit as exc:  # --help
        return int(exc.code or 0)
    if not getattr(args, "command", None):
        if getattr(args, "version", False):
            args.command = "version"
        else:
            print_error("a command is required", parse_json, exit_code=EXIT_USAGE)
            return EXIT_USAGE
    json_mode = bool(getattr(args, "json", False)) or env_json

    try:
        code = asyncio.run(run_command(args, json_mode))
        return int(code or 0)
    except UsageError as exc:
        print_error(str(exc), json_mode, exit_code=EXIT_USAGE)
        return EXIT_USAGE
    except RpcError as err:
        print_error(err.message, json_mode, err.data, exit_code=err.exit_code)
        return err.exit_code
    except ServiceUnavailable as exc:
        print_error(str(exc), json_mode, exit_code=EXIT_UNAVAILABLE)
        return EXIT_UNAVAILABLE
    except KeyboardInterrupt:
        return 130
    except BrokenPipeError:
        return EXIT_OK
    except Exception as exc:  # pragma: no cover - defensive
        print_error(f"unexpected error: {exc}", json_mode, exit_code=EXIT_ERROR)
        return EXIT_ERROR


if __name__ == "__main__":
    sys.exit(main())
