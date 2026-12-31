"""Small tmux wrapper for persistent FreeHive TUI sessions.

SuperCode-inspired design: tmux is the source of truth for live sessions.
Each FreeHive TUI session gets its own detached tmux session named
``fh_<tui_id>`` with ``remain-on-exit`` so the pane (and its output) stays
available after the program exits. All tmux commands drop any inherited
``TMUX``/``TMUX_PANE`` variables so a service started inside tmux can still
create and control its own sessions.
"""

from __future__ import annotations

import os
import re
import shlex
import shutil
import subprocess
import time

NAME_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_ENV_NAME_RE = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")
_ENV_KEY_PREFIXES = (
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

_KEY_NAMES = {
    "enter": "Enter",
    "return": "Enter",
    "esc": "Escape",
    "escape": "Escape",
    "tab": "Tab",
    "shift+tab": "BTab",
    "backspace": "BSpace",
    "delete": "DC",
    "del": "DC",
    "insert": "IC",
    "up": "Up",
    "down": "Down",
    "right": "Right",
    "left": "Left",
    "home": "Home",
    "end": "End",
    "pageup": "PPage",
    "pgup": "PPage",
    "pagedown": "NPage",
    "pgdn": "NPage",
    "space": "Space",
}
_CTRL_RE = re.compile(r"^ctrl\+([a-z])$")


class TmuxError(RuntimeError):
    """A tmux command failed or tmux is not available."""


def _clean_env() -> dict[str, str]:
    env = dict(os.environ)
    env.pop("TMUX", None)
    env.pop("TMUX_PANE", None)
    # The tmux server inherits the environment of the client that starts it.
    # Never let provider/agent API keys reach that server or its panes.
    for name in list(env):
        if (name.endswith("_API_KEY") or name.endswith("_TOKEN")) and name.startswith(_ENV_KEY_PREFIXES):
            env.pop(name, None)
    return env


def binary() -> str | None:
    return shutil.which("tmux")


def available() -> str | None:
    """Return the tmux version string, or None when tmux is missing/broken."""
    exe = binary()
    if not exe:
        return None
    try:
        result = subprocess.run(
            [exe, "-V"], capture_output=True, text=True, timeout=5.0, env=_clean_env()
        )
    except Exception:
        return None
    version = (result.stdout or "").strip()
    return version if result.returncode == 0 and version else None


def _exe() -> str:
    exe = binary()
    if not exe:
        raise TmuxError("tmux is not installed")
    return exe


def _run(args: list[str], timeout: float = 10.0) -> str:
    try:
        result = subprocess.run(
            [_exe(), *args],
            capture_output=True,
            text=True,
            timeout=timeout,
            env=_clean_env(),
        )
    except subprocess.TimeoutExpired as exc:
        raise TmuxError(f"tmux {args[0]} timed out") from exc
    except OSError as exc:
        raise TmuxError(str(exc)) from exc
    if result.returncode != 0:
        message = (result.stderr or result.stdout or "").strip()
        if re.search(r"no server running|no current server|failed to connect", message, re.I):
            return ""
        raise TmuxError(message or f"tmux {args[0]} failed")
    return result.stdout or ""


def _check_name(name: str) -> None:
    if not NAME_RE.match(str(name or "")):
        raise TmuxError(f"bad tmux session name: {name!r}")


def _target(name: str) -> str:
    _check_name(name)
    return str(name)


def list_sessions() -> dict[str, dict[str, object]]:
    """Return all tmux sessions on this server as a dict keyed by name."""
    out = _run(
        [
            "list-sessions",
            "-F",
            "#{session_name}|#{session_attached}|#{session_windows}|#{session_created}",
        ]
    )
    rows: dict[str, dict[str, object]] = {}
    for line in out.splitlines():
        parts = line.split("|")
        if len(parts) < 4 or not parts[0]:
            continue
        try:
            attached = int(parts[1])
            windows = int(parts[2])
            created = int(parts[3])
        except ValueError:
            continue
        rows[parts[0]] = {
            "name": parts[0],
            "attached": attached > 0,
            "windows": windows,
            "created": created,
        }
    return rows


def has_session(name: str) -> bool:
    _check_name(name)
    return name in list_sessions()


def create_session(
    name: str,
    cwd: str,
    argv: list[str],
    rows: int,
    cols: int,
    env: dict[str, str] | None = None,
) -> None:
    """Create a detached session with a fixed size and remain-on-exit."""
    _check_name(name)
    if not argv:
        raise TmuxError("empty command")
    args = [
        "new-session",
        "-d",
        "-s",
        name,
        "-c",
        str(cwd),
        "-x",
        str(int(cols)),
        "-y",
        str(int(rows)),
    ]
    clean_env = {
        str(key): str(value)
        for key, value in (env or {}).items()
        if value is not None and _ENV_NAME_RE.match(str(key))
    }
    env_exe = shutil.which("env") or "/usr/bin/env"
    if os.path.exists(env_exe):
        # Start the pane with an explicit environment. A tmux server may be
        # shared or reused across services and keep a stale (or sensitive)
        # environment from the client that started it (HOME, config dirs, keys).
        runner = [env_exe, "-i"]
        runner.extend(f"{key}={value}" for key, value in sorted(clean_env.items()))
        runner.extend(str(part) for part in argv)
        args.append(shlex.join(runner))
    else:
        for key, value in sorted(clean_env.items()):
            args.extend(["-e", f"{key}={value}"])
        args.append(shlex.join([str(part) for part in argv]))
    _run(args)
    target = _target(name)
    _run(["set-option", "-t", target, "status", "off"])
    _run(["set-window-option", "-t", target, "remain-on-exit", "on"])
    _run(["set-window-option", "-t", target, "window-size", "manual"])


def kill_session(name: str) -> None:
    out = _run(["kill-session", "-t", _target(name)])
    _ = out


def capture(name: str, lines: int | None = None) -> str:
    """Capture the visible pane text (or the last N lines)."""
    args = ["capture-pane", "-p", "-t", _target(name)]
    if lines is not None:
        args.extend(["-S", str(-abs(int(lines)))])
    return _run(args)


def pane_info(name: str) -> dict[str, object]:
    out = _run(
        [
            "display-message",
            "-p",
            "-t",
            _target(name),
            "#{pane_dead}|#{pane_dead_status}|#{pane_dead_signal}|#{pane_pid}",
        ]
    )
    parts = (out.strip().split("|") + ["", "", "", ""])[:4]

    def _int(value: str) -> int | None:
        try:
            return int(value)
        except (TypeError, ValueError):
            return None

    return {
        "dead": parts[0].strip() == "1",
        "status": _int(parts[1].strip()),
        "signal": _int(parts[2].strip()),
        "pid": _int(parts[3].strip()),
    }


def send_literal(name: str, text: str) -> None:
    text = str(text)
    if not text:
        return
    _run(["send-keys", "-t", _target(name), "-l", "--", text])


def send_key(name: str, key: str) -> None:
    raw = str(key or "").strip().lower()
    tmux_key = _KEY_NAMES.get(raw)
    if tmux_key is None:
        match = _CTRL_RE.match(raw)
        if match:
            tmux_key = f"C-{match.group(1)}"
    if tmux_key is None:
        raise ValueError(f"tmux does not support key '{key}'")
    _run(["send-keys", "-t", _target(name), tmux_key])


def paste_text(name: str, text: str, *, bracketed: bool = True) -> None:
    """Type text into a pane, using explicit bracketed-paste markers for newlines.

    tmux's ``paste-buffer -p`` only emits bracketed-paste markers when the
    program inside the pane has enabled bracketed paste mode. Some TUIs never
    do, and then every newline submits a separate prompt line. Sending the
    start/end markers explicitly makes multi-line prompts arrive as one paste
    in every TUI (and in plain shells).
    """
    body = str(text).replace("\r\n", "\n").replace("\r", "\n")
    if not body:
        return
    if "\n" not in body and not bracketed:
        send_literal(name, body)
        return
    target = _target(name)
    payload = "\x1b[200~" + body + "\x1b[201~" if (bracketed or "\n" in body) else body
    _run(["send-keys", "-t", target, "-l", "--", payload])


def send_prompt(name: str, text: str) -> None:
    """Paste a prompt into a pane and press Enter, like a person would."""
    body = str(text).replace("\r\n", "\n").replace("\r", "\n")
    if "\n" in body:
        paste_text(name, body, bracketed=True)
    else:
        send_literal(name, body)
    time.sleep(0.02)
    send_key(name, "enter")


def resize(name: str, rows: int, cols: int) -> None:
    _run(
        [
            "resize-window",
            "-t",
            _target(name),
            "-x",
            str(int(cols)),
            "-y",
            str(int(rows)),
        ]
    )
