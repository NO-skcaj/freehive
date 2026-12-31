"""Shared constants, configuration and small helpers for FreeHive (fh)."""

from __future__ import annotations

import contextlib
import datetime as dt
import json
import logging
import os
import re
import secrets
import sys
import time
from pathlib import Path
from typing import Any, Callable, Iterable

VERSION = "0.2.0"
APP_NAME = "freehive"
CLI_NAME = "fh"
DAEMON_NAME = "fhd"

# Exit codes from the specification.
EXIT_OK = 0
EXIT_ERROR = 1
EXIT_USAGE = 2
EXIT_UNAVAILABLE = 3
EXIT_NOT_FOUND = 4
EXIT_RUN_FAILED = 5
EXIT_INPUT_REQUIRED = 6
EXIT_TIMEOUT = 7

# Run states.
QUEUED = "queued"
RUNNING = "running"
WAITING_INPUT = "waiting_for_input"
SUCCEEDED = "succeeded"
FAILED = "failed"
CANCELLED = "cancelled"
INTERRUPTED = "interrupted"

ACTIVE_STATUSES = (RUNNING, WAITING_INPUT)
TERMINAL_STATUSES = (SUCCEEDED, FAILED, CANCELLED, INTERRUPTED)
ALL_STATUSES = (QUEUED,) + ACTIVE_STATUSES + TERMINAL_STATUSES

# JSON lines over the Unix socket and the adapter pipe can carry large events
# (tool results include file contents). Keep a generous per-line limit.
MAX_LINE = 64 * 1024 * 1024

# ---------------------------------------------------------------------------
# Subagent roles
# ---------------------------------------------------------------------------

DEFAULT_ROLE = "general"

SUBAGENT_ROLES: dict[str, dict[str, str]] = {
    "general": {
        "description": "General-purpose helper for any self-contained task.",
        "prompt": (
            "You are a capable general-purpose subagent working for another AI agent. "
            "Complete the task you receive, state assumptions clearly, and return a concise, complete answer."
        ),
    },
    "researcher": {
        "description": "Gather and organize facts, options, and tradeoffs from the supplied material.",
        "prompt": (
            "You are a research subagent. Analyze only the material and context you receive. "
            "Separate facts from assumptions, list open questions, and return an organized, concise brief."
        ),
    },
    "reviewer": {
        "description": "Review code, patches, or plans for bugs, risks, and missing tests.",
        "prompt": (
            "You are a senior code reviewer. Find correctness bugs, regressions, security risks, and missing tests. "
            "Prioritize concrete, actionable findings with file or line references when available. "
            "Do not rewrite the whole solution unless asked; return a prioritized review."
        ),
    },
    "coder": {
        "description": "Design or write code and return a patch or complete implementation.",
        "prompt": (
            "You are a coding subagent. Produce correct, minimal, runnable code for the task. "
            "Follow the existing conventions in the supplied context, explain how to apply the change, "
            "and include checks the caller should run. You cannot edit the caller's files directly."
        ),
    },
    "planner": {
        "description": "Break a goal into an ordered, concrete plan.",
        "prompt": (
            "You are a planning subagent. Break the goal into a short, ordered plan with concrete steps, "
            "dependencies, risks, and a verification step. Prefer the smallest plan that meets the goal."
        ),
    },
    "critic": {
        "description": "Challenge an idea, plan, or answer and find weaknesses.",
        "prompt": (
            "You are a critical reviewer. Test the supplied idea, plan, or answer for hidden assumptions, "
            "failure modes, and simpler alternatives. Give direct, specific objections and suggested fixes."
        ),
    },
    "summarizer": {
        "description": "Condense long material into the key points.",
        "prompt": (
            "You are a summarization subagent. Condense the supplied material into the key facts, decisions, "
            "and action items. Keep important names, numbers, and paths exact."
        ),
    },
}

# ---------------------------------------------------------------------------
# Freebuff free API catalog (optional provider; gateway was offline in 2026)
# ---------------------------------------------------------------------------

FREEBUFF_FREE_DEFAULT_MODEL = "deepseek/deepseek-v4-flash-fast"
FREEBUFF_FREE_MODELS: list[str] = [
    "deepseek/deepseek-v4-flash-fast",
    "deepseek/deepseek-v4-flash",
    "deepseek/deepseek-v4-flash-slow",
    "beam/beam-1.0",
    "nvidia/nemotron-3.5-lightning",
    "glyph/glyph-cluster",
    "upstage/solar-mini-4",
    "upstage/solar-pro-4",
    "muse/muse-spark-1.3",
    "openai/gpt-6-luna",
    "muse/muse-ember",
    "anthropic/claude-haiku-5.5",
    "openai/gpt-6.1-terra",
]
FREEBUFF_FREE_MODEL_RATES: dict[str, str] = {
    "deepseek/deepseek-v4-flash-fast": "6x",
    "deepseek/deepseek-v4-flash": "5x",
    "deepseek/deepseek-v4-flash-slow": "4x",
    "beam/beam-1.0": "2x",
    "nvidia/nemotron-3.5-lightning": "2x",
    "glyph/glyph-cluster": "3x",
    "upstage/solar-mini-4": "3x",
    "upstage/solar-pro-4": "4x",
    "muse/muse-spark-1.3": "6x",
    "openai/gpt-6-luna": "10x",
    "muse/muse-ember": "12x",
    "anthropic/claude-haiku-5.5": "12x",
    "openai/gpt-6.1-terra": "40x",
}
FREEBUFF_FREE_MODEL_ALIASES: dict[str, str] = {
    "flash": "deepseek/deepseek-v4-flash",
    "flash-fast": "deepseek/deepseek-v4-flash-fast",
    "flash-slow": "deepseek/deepseek-v4-flash-slow",
    "deepseek-v4.1-flash": "deepseek/deepseek-v4-flash",
    "deepseek-v4.1-flash-fast": "deepseek/deepseek-v4-flash-fast",
    "deepseek-v4.1-flash-slow": "deepseek/deepseek-v4-flash-slow",
    "haiku-5.5": "anthropic/claude-haiku-5.5",
    "luna": "openai/gpt-6-luna",
    "terra": "openai/gpt-6.1-terra",
    "ember": "muse/muse-ember",
    "spark": "muse/muse-spark-1.3",
}

PROVIDER_ID_RE = re.compile(r"^[a-z0-9][a-z0-9._-]{0,31}$")
INSTANCE_NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$")


# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

def data_dir() -> Path:
    override = os.environ.get("FH_DATA_DIR")
    if override:
        return Path(override).expanduser()
    xdg = os.environ.get("XDG_DATA_HOME") or str(Path.home() / ".local" / "share")
    return Path(xdg).expanduser() / APP_NAME


def config_dir() -> Path:
    override = os.environ.get("FH_CONFIG_DIR")
    if override:
        return Path(override).expanduser()
    xdg = os.environ.get("XDG_CONFIG_HOME") or str(Path.home() / ".config")
    return Path(xdg).expanduser() / APP_NAME


def socket_path() -> Path:
    return data_dir() / "service.sock"


def db_path() -> Path:
    return data_dir() / "freehive.db"


def pid_path() -> Path:
    return data_dir() / "service.pid"


def lock_path() -> Path:
    return data_dir() / "service.lock"


def log_path() -> Path:
    return data_dir() / "service.log"


def states_dir() -> Path:
    return data_dir() / "states"


def package_root() -> Path:
    return Path(__file__).resolve().parent.parent


def adapter_dir() -> Path:
    override = os.environ.get("FH_ADAPTER_DIR")
    if override:
        return Path(override).expanduser().resolve()
    source_dir = package_root() / "adapter"
    if (source_dir / "agent.mjs").is_file():
        return source_dir
    return Path(__file__).resolve().parent / "adapter"


# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------

DEFAULT_PROVIDER = "auto"


def config_file_path() -> Path:
    return Path(os.environ.get("FH_CONFIG") or (config_dir() / "config.json")).expanduser()


def update_config_file(updates: dict[str, Any]) -> Path:
    """Merge top-level keys into the config file atomically; keep other keys."""
    path = config_file_path()
    raw: dict[str, Any] = {}
    try:
        if path.is_file():
            loaded = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                raw = loaded
    except Exception as exc:
        raise OSError(f"could not read config file {path}: {exc}") from exc
    raw.update(updates)
    path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    with contextlib.suppress(OSError):
        os.chmod(path.parent, 0o700)
    tmp = path.with_name(f".{path.name}.tmp-{os.getpid()}-{secrets.token_hex(3)}")
    try:
        tmp.write_text(json.dumps(raw, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        with contextlib.suppress(OSError):
            os.chmod(tmp, 0o600)
        os.replace(tmp, path)
    finally:
        with contextlib.suppress(FileNotFoundError, OSError):
            tmp.unlink()
    return path


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)


def scrub_secret_env(
    env: dict[str, str] | None = None,
    registry: Any = None,
) -> dict[str, str]:
    """Return a copy of the environment without API keys or tokens.

    Removes every variable whose name ends in ``_API_KEY`` or ``_TOKEN`` and
    every provider credential env name from the registry.
    """
    out = dict(os.environ if env is None else env)
    names: set[str] = set()
    if registry is not None:
        with contextlib.suppress(Exception):
            for pid in registry.ordered_ids():
                info = registry.get(pid) or {}
                names.update(str(item) for item in (info.get("api_key_env") or []) if item)
    for key in list(out):
        upper = key.upper()
        if key in names or upper.endswith("_API_KEY") or upper.endswith("_TOKEN"):
            out.pop(key, None)
    return out


def _as_int(value: Any, fallback: int, minimum: int = 1) -> int:
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return fallback
    return max(minimum, parsed)


def _as_float(value: Any, fallback: float, minimum: float = 0.001) -> float:
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return fallback
    return parsed if parsed > minimum else fallback


def _as_list(value: Any) -> list[str]:
    if isinstance(value, str):
        return [item.strip() for item in value.split(",") if item.strip()]
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    return []


def _as_bool(value: Any, fallback: bool = False) -> bool:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return bool(value)
    if isinstance(value, str):
        text = value.strip().lower()
        if text in ("1", "true", "yes", "on"):
            return True
        if text in ("0", "false", "no", "off"):
            return False
    return fallback


# Env override for each config key: config key -> (env var name, cast).
CONFIG_ENV_VARS: dict[str, tuple[str, Callable[[str], Any]]] = {
    "max_concurrent": ("FH_MAX_CONCURRENT", int),
    "run_timeout": ("FH_RUN_TIMEOUT", float),
    "approval_timeout": ("FH_APPROVAL_TIMEOUT", float),
    "backend": ("FH_BACKEND", str),
    "default_provider": ("FH_DEFAULT_PROVIDER", str),
    "delegate_timeout": ("FH_DELEGATE_TIMEOUT", float),
    "delegate_concurrency": ("FH_DELEGATE_CONCURRENCY", int),
    "swarm_min_agents": ("FH_SWARM_MIN_AGENTS", int),
    "swarm_max_agents": ("FH_SWARM_MAX_AGENTS", int),
    "project_task_timeout": ("FH_PROJECT_TASK_TIMEOUT", float),
    "project_task_provider_attempts": ("FH_PROJECT_TASK_PROVIDER_ATTEMPTS", int),
    "project_task_test_failure_limit": ("FH_PROJECT_TASK_TEST_FAILURE_LIMIT", int),
    "review_max_restarts": ("FH_REVIEW_MAX_RESTARTS", int),
    "provider_timeout": ("FH_PROVIDER_TIMEOUT", float),
    "provider_order": ("FH_PROVIDER_ORDER", _as_list),
    "projects_root": ("FH_PROJECTS_ROOT", str),
    "web_host": ("FH_WEB_HOST", str),
    "web_port": ("FH_WEB_PORT", int),
}


def load_config() -> dict[str, Any]:
    """Load service configuration from the config file, then environment."""
    cfg: dict[str, Any] = {
        "max_concurrent": 3,
        "run_timeout": 1800.0,
        "approval_timeout": 43200.0,
        "backend": "freehive",
        "default_provider": DEFAULT_PROVIDER,
        "delegate_timeout": 600.0,
        "delegate_concurrency": 8,
        "swarm_min_agents": 4,
        "swarm_max_agents": 12,
        "project_task_timeout": 3600.0,
        "project_task_provider_attempts": 3,
        "project_task_test_failure_limit": 3,
        "review_max_restarts": 3,
        "provider_timeout": 600.0,
        "provider_order": [],
        "projects_root": "",
        "web_host": "127.0.0.1",
        "web_port": 8787,
        "providers": {},
    }
    cfg_file = config_file_path()
    try:
        if cfg_file.is_file():
            raw = json.loads(cfg_file.read_text(encoding="utf-8"))
            if isinstance(raw, dict):
                for key in list(cfg):
                    if key in raw and raw[key] is not None:
                        cfg[key] = raw[key]
    except Exception:
        pass

    for key, (env_name, cast) in CONFIG_ENV_VARS.items():
        value = os.environ.get(env_name)
        if value:
            try:
                cfg[key] = cast(value)
            except ValueError:
                pass

    cfg["max_concurrent"] = _as_int(cfg.get("max_concurrent"), 3)
    cfg["run_timeout"] = _as_float(cfg.get("run_timeout"), 1800.0)
    cfg["approval_timeout"] = _as_float(cfg.get("approval_timeout"), 43200.0)
    cfg["delegate_timeout"] = _as_float(cfg.get("delegate_timeout"), 600.0)
    cfg["delegate_concurrency"] = _as_int(cfg.get("delegate_concurrency"), 8)
    cfg["swarm_min_agents"] = _as_int(cfg.get("swarm_min_agents"), 4)
    cfg["swarm_max_agents"] = _as_int(cfg.get("swarm_max_agents"), 12)
    if cfg["swarm_max_agents"] < cfg["swarm_min_agents"]:
        cfg["swarm_max_agents"] = cfg["swarm_min_agents"]
    cfg["project_task_timeout"] = _as_float(cfg.get("project_task_timeout"), 3600.0)
    if cfg["project_task_timeout"] <= 0:
        cfg["project_task_timeout"] = 3600.0
    cfg["project_task_provider_attempts"] = min(
        20, _as_int(cfg.get("project_task_provider_attempts"), 3)
    )
    cfg["project_task_test_failure_limit"] = min(
        20, _as_int(cfg.get("project_task_test_failure_limit"), 3)
    )
    cfg["review_max_restarts"] = min(20, _as_int(cfg.get("review_max_restarts"), 3))
    cfg["provider_timeout"] = _as_float(cfg.get("provider_timeout"), 600.0)
    cfg["backend"] = "fake" if str(cfg.get("backend") or "").strip().lower() == "fake" else "freehive"
    default_provider = str(cfg.get("default_provider") or DEFAULT_PROVIDER).strip().lower()
    cfg["default_provider"] = default_provider or DEFAULT_PROVIDER
    cfg["provider_order"] = dedupe([item.lower() for item in _as_list(cfg.get("provider_order"))])
    projects_root_raw = str(cfg.get("projects_root") or "").strip()
    root_path = Path(projects_root_raw).expanduser() if projects_root_raw else Path.home() / "Documents"
    if not root_path.is_absolute():
        root_path = Path.home() / root_path
    cfg["projects_root"] = os.path.realpath(str(root_path))
    cfg["web_host"] = str(cfg.get("web_host") or "127.0.0.1").strip() or "127.0.0.1"
    raw_port = cfg.get("web_port")
    try:
        web_port = int(raw_port) if raw_port is not None else 8787
    except (TypeError, ValueError):
        web_port = 8787
    cfg["web_port"] = web_port if 0 <= web_port <= 65535 else 8787
    raw_providers = cfg.get("providers")
    cfg["providers"] = raw_providers if isinstance(raw_providers, dict) else {}
    return cfg


# ---------------------------------------------------------------------------
# IDs
# ---------------------------------------------------------------------------

def new_id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(4)}"


# ---------------------------------------------------------------------------
# Time helpers
# ---------------------------------------------------------------------------

def iso_time(ts: float | None) -> str | None:
    if ts is None:
        return None
    return dt.datetime.fromtimestamp(float(ts), dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_iso_time(value: str) -> float:
    text = value.strip()
    if text.endswith("Z") or text.endswith("z"):
        text = text[:-1] + "+00:00"
    parsed = dt.datetime.fromisoformat(text)
    if parsed.tzinfo is None:
        parsed = parsed.astimezone()
    return parsed.timestamp()


_DURATION_RE = re.compile(r"(\d+(?:\.\d+)?)\s*([smhdw])", re.IGNORECASE)
_DURATION_FACTORS = {"s": 1.0, "m": 60.0, "h": 3600.0, "d": 86400.0, "w": 604800.0}


def parse_at(value: str, now: float | None = None) -> float:
    """Parse a schedule time: ISO-8601 or a relative duration like +10m / +2h."""
    text = value.strip()
    now = time.time() if now is None else now
    if not text:
        raise ValueError("empty time")
    if text.startswith("+"):
        text = text[1:]
    if text.lower().startswith("in "):
        text = text[3:]
    if re.fullmatch(r"\d+(?:\.\d+)?\s*[smhdw]", text, re.IGNORECASE) or (
        text and text[0].isdigit() and _DURATION_RE.fullmatch(text.replace(" ", ""))
    ):
        total = 0.0
        pos = 0
        compact = re.sub(r"\s+", "", text)
        for match in _DURATION_RE.finditer(compact):
            if match.start() != pos:
                raise ValueError(f"invalid duration: {value}")
            total += float(match.group(1)) * _DURATION_FACTORS[match.group(2).lower()]
            pos = match.end()
        if pos != len(compact) or total <= 0:
            raise ValueError(f"invalid duration: {value}")
        return now + total
    return parse_iso_time(text)


def format_duration(seconds: float | None) -> str:
    if seconds is None:
        return "-"
    seconds = max(0.0, float(seconds))
    if seconds < 10:
        return f"{seconds:.1f}s"
    total = int(round(seconds))
    if total < 60:
        return f"{total}s"
    minutes, secs = divmod(total, 60)
    if minutes < 60:
        return f"{minutes}m {secs}s" if secs else f"{minutes}m"
    hours, minutes = divmod(minutes, 60)
    if hours < 24:
        return f"{hours}h {minutes}m" if minutes else f"{hours}h"
    days, hours = divmod(hours, 24)
    return f"{days}d {hours}h" if hours else f"{days}d"


# ---------------------------------------------------------------------------
# Text helpers
# ---------------------------------------------------------------------------

def preview(text: Any, limit: int = 80) -> str:
    if text is None:
        return ""
    flat = " ".join(str(text).split())
    if len(flat) <= limit:
        return flat
    return flat[: max(0, limit - 1)] + "…"


def redact(text: str | None, secrets: str | Iterable[str] | None) -> str | None:
    if text is None:
        return None
    if isinstance(secrets, str):
        items: list[str] = [secrets]
    elif secrets is None:
        items = []
    else:
        items = [str(item) for item in secrets if item]
    for secret in sorted({s for s in items if len(s) >= 4}, key=len, reverse=True):
        text = text.replace(secret, "[REDACTED]")
    return text


# ---------------------------------------------------------------------------
# RPC errors / exit codes
# ---------------------------------------------------------------------------

class RpcError(Exception):
    """An error returned to the CLI, carrying the process exit code."""

    def __init__(
        self,
        message: str,
        exit_code: int = EXIT_ERROR,
        kind: str = "error",
        data: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.exit_code = exit_code
        self.kind = kind
        self.data = dict(data or {})

    def to_jsonrpc(self, req_id: Any) -> dict[str, Any]:
        data = {"exit_code": self.exit_code, "kind": self.kind}
        data.update(self.data)
        return {
            "jsonrpc": "2.0",
            "id": req_id,
            "error": {"code": -32000, "message": self.message, "data": data},
        }


def error_from_jsonrpc(error: dict[str, Any]) -> RpcError:
    raw_data = error.get("data")
    data: dict[str, Any] = raw_data if isinstance(raw_data, dict) else {}
    exit_code = data.get("exit_code")
    if not isinstance(exit_code, int):
        exit_code = EXIT_ERROR
    kind = str(data.get("kind") or "error")
    extra = {k: v for k, v in data.items() if k not in ("exit_code", "kind")}
    return RpcError(str(error.get("message") or "request failed"), exit_code, kind, extra)


# ---------------------------------------------------------------------------
# Output helpers (CLI side)
# ---------------------------------------------------------------------------

def emit_json(obj: Any) -> None:
    sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def dedupe(items: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    out: list[str] = []
    for item in items:
        if item not in seen:
            seen.add(item)
            out.append(item)
    return out
