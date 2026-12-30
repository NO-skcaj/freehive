"""PTY terminal manager and Freebuff TUI helpers for FreeHive.

This module uses only the Python standard library:

* ``TerminalScreen`` is a small VT100/xterm screen emulator. It renders the
  text and colors of a full-screen terminal program.
* ``TuiSession`` runs one program in a pseudo-terminal, keeps the rendered
  screen, and accepts input, keys, resizes and close requests.
* ``TuiManager`` tracks live and recent TUI sessions.
* ``FreebuffTuiTask`` drives one Freebuff TUI prompt for a FreeHive run or a
  one-shot delegate call. It reads the TUI chat log written by Freebuff under
  ``~/.config/manicode/projects/<workspace>/chats/<timestamp>/`` to find the
  completed answer.
"""

from __future__ import annotations

import asyncio
import codecs
import contextlib
import fcntl
import html
import json
import os
import pty
import re
import select
import shutil
import signal
import struct
import termios
import threading
import time
import unicodedata
from pathlib import Path
from typing import Any, Awaitable, Callable

from .common import dedupe, iso_time, new_id, preview

DEFAULT_ROWS = 36
DEFAULT_COLS = 110
MIN_ROWS, MAX_ROWS = 8, 120
MIN_COLS, MAX_COLS = 40, 400

# Keyboard names accepted by TuiSession.send_keys / TuiManager.input.
KEY_SEQUENCES: dict[str, str] = {
    "enter": "\r",
    "return": "\r",
    "esc": "\x1b",
    "escape": "\x1b",
    "tab": "\t",
    "shift+tab": "\x1b[Z",
    "backspace": "\x7f",
    "delete": "\x1b[3~",
    "insert": "\x1b[2~",
    "up": "\x1b[A",
    "down": "\x1b[B",
    "right": "\x1b[C",
    "left": "\x1b[D",
    "home": "\x1b[H",
    "end": "\x1b[F",
    "pageup": "\x1b[5~",
    "pagedown": "\x1b[6~",
    "space": " ",
    "ctrl+a": "\x01",
    "ctrl+b": "\x02",
    "ctrl+c": "\x03",
    "ctrl+d": "\x04",
    "ctrl+e": "\x05",
    "ctrl+f": "\x06",
    "ctrl+g": "\x07",
    "ctrl+k": "\x0b",
    "ctrl+l": "\x0c",
    "ctrl+n": "\x0e",
    "ctrl+o": "\x0f",
    "ctrl+p": "\x10",
    "ctrl+q": "\x11",
    "ctrl+r": "\x12",
    "ctrl+s": "\x13",
    "ctrl+t": "\x14",
    "ctrl+u": "\x15",
    "ctrl+v": "\x16",
    "ctrl+w": "\x17",
    "ctrl+x": "\x18",
    "ctrl+y": "\x19",
    "ctrl+z": "\x1a",
}
_KEY_ALIASES = {
    "ctrl-c": "ctrl+c",
    "ctrl-d": "ctrl+d",
    "ctrl-l": "ctrl+l",
    "ctrl-u": "ctrl+u",
    "ctrl-a": "ctrl+a",
    "ctrl-e": "ctrl+e",
    "ctrl-z": "ctrl+z",
    "return": "enter",
    "escape": "esc",
    "del": "delete",
    "pgup": "pageup",
    "pgdn": "pagedown",
    "arrowup": "up",
    "arrowdown": "down",
    "arrowleft": "left",
    "arrowright": "right",
}

_FREEBUFF_ENV_KEY_PREFIXES = (
    "FH_",
    "FREEHIVE_",
    "KILO_",
    "GROQ_",
    "CEREBRAS_",
    "ZAI_",
    "COMMAND_",
    "COMMANDCODE_",
    "QWEN_",
    "DASHSCOPE_",
    "OPENROUTER_",
    "STENCIL_",
    "VENICE_",
    "GEMINI_",
    "GOOGLE_",
    "COHERE_",
    "NVIDIA_",
    "SAMBANOVA_",
    "AMP_",
    "OLLAMA_",
    "FREEBUFF_",
)


def key_sequence(name: str) -> str:
    """Return the terminal byte sequence for a named key."""
    raw = str(name or "").strip().lower()
    if not raw:
        raise ValueError("empty key name")
    raw = _KEY_ALIASES.get(raw, raw)
    if raw in KEY_SEQUENCES:
        return KEY_SEQUENCES[raw]
    raise ValueError(
        f"unknown key '{name}' (known: {', '.join(sorted(k for k in KEY_SEQUENCES if k != 'return'))})"
    )


# ---------------------------------------------------------------------------
# Terminal screen emulator
# ---------------------------------------------------------------------------

ANSI_PALETTE = [
    "#000000",
    "#cd3131",
    "#0dbc79",
    "#e5e510",
    "#2472c8",
    "#bc3fbc",
    "#11a8cd",
    "#e5e5e5",
    "#666666",
    "#f14c4c",
    "#23d18b",
    "#f5f543",
    "#3b8eea",
    "#d670d6",
    "#29b8db",
    "#ffffff",
]
DEFAULT_FG = "#d8dee9"
DEFAULT_BG = "transparent"


class Cell:
    __slots__ = ("ch", "fg", "bg", "bold", "dim", "reverse", "italic", "underline")

    def __init__(
        self,
        ch: str = " ",
        fg: str | None = None,
        bg: str | None = None,
        bold: bool = False,
        dim: bool = False,
        reverse: bool = False,
        italic: bool = False,
        underline: bool = False,
    ) -> None:
        self.ch = ch
        self.fg = fg
        self.bg = bg
        self.bold = bold
        self.dim = dim
        self.reverse = reverse
        self.italic = italic
        self.underline = underline

    def style_key(self) -> tuple[Any, ...]:
        return (self.fg, self.bg, self.bold, self.dim, self.reverse, self.italic, self.underline)


def _color_css(value: str | None) -> str | None:
    if value is None:
        return None
    if value.startswith("#"):
        return value
    if value.startswith("rgb:"):
        return "rgb(" + value[4:] + ")"
    if value.startswith("i"):
        try:
            index = int(value[1:])
        except ValueError:
            return None
        if index < 16:
            return ANSI_PALETTE[index]
        if index < 232:
            index -= 16
            levels = (0, 95, 135, 175, 215, 255)
            r = levels[index // 36]
            g = levels[(index % 36) // 6]
            b = levels[index % 6]
            return f"#{r:02x}{g:02x}{b:02x}"
        gray = 8 + 10 * min(23, index - 232)
        return f"#{gray:02x}{gray:02x}{gray:02x}"
    try:
        n = int(value)
    except ValueError:
        return None
    if 0 <= n < 16:
        return ANSI_PALETTE[n]
    return None


class TerminalScreen:
    """A grid of character cells driven by ANSI/VT escape sequences."""

    def __init__(self, rows: int = DEFAULT_ROWS, cols: int = DEFAULT_COLS) -> None:
        self.rows = rows
        self.cols = cols
        self._decoder = codecs.getincrementaldecoder("utf-8")("replace")
        self._state = "ground"
        self._buf = ""
        self._saved_cursor = (0, 0)
        self._scroll_top = 0
        self._scroll_bottom = rows - 1
        self.reset()

    def reset(self) -> None:
        self.grid: list[list[Cell]] = [[Cell() for _ in range(self.cols)] for _ in range(self.rows)]
        self.r = 0
        self.c = 0
        self.fg: str | None = None
        self.bg: str | None = None
        self.bold = False
        self.dim = False
        self.reverse = False
        self.italic = False
        self.underline = False
        self.cursor_visible = True
        self.alt_screen = False
        self._scroll_top = 0
        self._scroll_bottom = self.rows - 1

    def resize(self, rows: int, cols: int) -> None:
        new_grid = [[Cell() for _ in range(cols)] for _ in range(rows)]
        for r in range(min(rows, self.rows)):
            for c in range(min(cols, self.cols)):
                new_grid[r][c] = self.grid[r][c]
        self.grid = new_grid
        self.rows = rows
        self.cols = cols
        self.r = min(self.r, rows - 1)
        self.c = min(self.c, cols - 1)
        self._scroll_top = 0
        self._scroll_bottom = rows - 1

    def feed(self, data: bytes) -> None:
        text = self._decoder.decode(data)
        for ch in text:
            self._feed_char(ch)

    # -- internals ---------------------------------------------------------

    def _put(self, ch: str) -> None:
        width = 1
        if unicodedata.combining(ch):
            width = 0
        elif unicodedata.east_asian_width(ch) in ("W", "F"):
            width = 2
        if width == 0:
            prev_c = max(0, self.c - 1)
            if prev_c < self.cols and self.grid[self.r][prev_c].ch:
                self.grid[self.r][prev_c].ch += ch
            return
        if self.c + width > self.cols:
            self.c = 0
            self._newline()
        cell = Cell(ch, self.fg, self.bg, self.bold, self.dim, self.reverse, self.italic, self.underline)
        self.grid[self.r][self.c] = cell
        if width == 2 and self.c + 1 < self.cols:
            self.grid[self.r][self.c + 1] = Cell("", self.fg, self.bg, self.bold, self.dim, self.reverse, self.italic, self.underline)
        self.c += width

    def _newline(self) -> None:
        if self.r == self._scroll_bottom:
            self._scroll_up(1)
        elif self.r < self.rows - 1:
            self.r += 1

    def _scroll_up(self, n: int = 1) -> None:
        top, bottom = self._scroll_top, self._scroll_bottom
        if bottom < top:
            top, bottom = 0, self.rows - 1
        for _ in range(n):
            self.grid[top:bottom] = self.grid[top + 1 : bottom + 1]
            self.grid[bottom] = [Cell() for _ in range(self.cols)]

    def _scroll_down(self, n: int = 1) -> None:
        top, bottom = self._scroll_top, self._scroll_bottom
        if bottom < top:
            top, bottom = 0, self.rows - 1
        for _ in range(n):
            self.grid[top + 1 : bottom + 1] = self.grid[top:bottom]
            self.grid[top] = [Cell() for _ in range(self.cols)]

    def _feed_char(self, ch: str) -> None:
        state = self._state
        if state == "ground":
            if ch == "\x1b":
                self._state = "esc"
                self._buf = ""
            elif ch == "\r":
                self.c = 0
            elif ch == "\n":
                self._newline()
            elif ch == "\b":
                self.c = max(0, self.c - 1)
            elif ch == "\t":
                self.c = min(self.cols - 1, (self.c // 8 + 1) * 8)
            elif ord(ch) < 32 or ch == "\x7f":
                pass
            else:
                self._put(ch)
            return
        if state == "esc":
            if ch == "[":
                self._state = "csi"
                self._buf = ""
            elif ch == "]":
                self._state = "osc"
                self._buf = ""
            elif ch in "P_^X":
                self._state = "str"
            elif ch == "(":
                self._state = "charset"
            elif ch in ">=<78":
                self._state = "ground"
            elif ch == "M":
                if self.r == self._scroll_top:
                    self._scroll_down(1)
                elif self.r > 0:
                    self.r -= 1
                self._state = "ground"
            elif ch == "D":
                self._newline()
                self._state = "ground"
            elif ch == "E":
                self.c = 0
                self._newline()
                self._state = "ground"
            elif ch == "7":
                self._saved_cursor = (self.r, self.c)
                self._state = "ground"
            elif ch == "8":
                self.r, self.c = self._saved_cursor
                self.r = min(self.r, self.rows - 1)
                self.c = min(self.c, self.cols - 1)
                self._state = "ground"
            elif ch == "c":
                self.reset()
                self._state = "ground"
            else:
                self._state = "ground"
            return
        if state == "charset":
            self._state = "ground"
            return
        if state == "osc":
            if ch == "\x07":
                self._state = "ground"
            elif ch == "\x1b":
                self._state = "osc_esc"
            return
        if state == "osc_esc":
            if ch == "\\":
                self._state = "ground"
            else:
                self._state = "osc"
            return
        if state == "str":
            if ch == "\x1b":
                self._state = "str_esc"
            return
        if state == "str_esc":
            if ch == "\\":
                self._state = "ground"
            else:
                self._state = "str"
            return
        if state == "csi":
            if "@" <= ch <= "~":
                self._handle_csi(self._buf, ch)
                self._state = "ground"
            elif len(self._buf) < 256:
                self._buf += ch
            return

    def _handle_csi(self, buf: str, final: str) -> None:
        private = ""
        params_s = buf
        if params_s and params_s[0] in "?>=<!":
            private = params_s[0]
            params_s = params_s[1:]
        params_s = re.sub(r"[ -/]", "", params_s)
        try:
            params = [int(p) if p else 0 for p in params_s.split(";")] if params_s else []
        except ValueError:
            return

        def p(index: int, default: int = 0) -> int:
            value = params[index] if index < len(params) else 0
            return value if value else default

        def p0(index: int, default: int = 0) -> int:
            value = params[index] if index < len(params) else default
            return value

        if private == "?":
            if final in "hl":
                for mode in params:
                    on = final == "h"
                    if mode in (1049, 47, 1047):
                        self.alt_screen = on
                        self.grid = [[Cell() for _ in range(self.cols)] for _ in range(self.rows)]
                        self.r = self.c = 0
                        self._scroll_top, self._scroll_bottom = 0, self.rows - 1
                    elif mode == 25:
                        self.cursor_visible = on
            return
        if private:
            return

        if final in ("H", "f"):
            self.r = min(self.rows - 1, max(0, p(0, 1) - 1))
            self.c = min(self.cols - 1, max(0, p(1, 1) - 1))
        elif final == "A":
            self.r = max(0, self.r - p(0, 1))
        elif final == "B":
            self.r = min(self.rows - 1, self.r + p(0, 1))
        elif final == "C":
            self.c = min(self.cols - 1, self.c + p(0, 1))
        elif final == "D":
            self.c = max(0, self.c - p(0, 1))
        elif final == "E":
            self.r = min(self.rows - 1, self.r + p(0, 1))
            self.c = 0
        elif final == "F":
            self.r = max(0, self.r - p(0, 1))
            self.c = 0
        elif final in ("G", "`"):
            self.c = min(self.cols - 1, max(0, p(0, 1) - 1))
        elif final == "d":
            self.r = min(self.rows - 1, max(0, p(0, 1) - 1))
        elif final == "J":
            mode = p0(0, 0)
            if mode == 0:
                for col in range(self.c, self.cols):
                    self.grid[self.r][col] = Cell()
                for row in range(self.r + 1, self.rows):
                    self.grid[row] = [Cell() for _ in range(self.cols)]
            elif mode == 1:
                for row in range(0, self.r):
                    self.grid[row] = [Cell() for _ in range(self.cols)]
                for col in range(0, self.c + 1):
                    self.grid[self.r][col] = Cell()
            elif mode in (2, 3):
                self.grid = [[Cell() for _ in range(self.cols)] for _ in range(self.rows)]
        elif final == "K":
            mode = p0(0, 0)
            if mode == 0:
                for col in range(self.c, self.cols):
                    self.grid[self.r][col] = Cell()
            elif mode == 1:
                for col in range(0, self.c + 1):
                    self.grid[self.r][col] = Cell()
            elif mode == 2:
                self.grid[self.r] = [Cell() for _ in range(self.cols)]
        elif final == "X":
            for col in range(self.c, min(self.cols, self.c + p(0, 1))):
                self.grid[self.r][col] = Cell()
        elif final == "L":
            if self._scroll_top <= self.r <= self._scroll_bottom:
                n = min(p(0, 1), self._scroll_bottom - self.r + 1)
                for _ in range(n):
                    self.grid.insert(self.r, [Cell() for _ in range(self.cols)])
                    self.grid.pop(self._scroll_bottom + 1)
        elif final == "M":
            if self._scroll_top <= self.r <= self._scroll_bottom:
                n = min(p(0, 1), self._scroll_bottom - self.r + 1)
                for _ in range(n):
                    self.grid.pop(self.r)
                    self.grid.insert(self._scroll_bottom, [Cell() for _ in range(self.cols)])
        elif final == "P":
            row = self.grid[self.r]
            n = min(p(0, 1), self.cols - self.c)
            del row[self.c : self.c + n]
            row.extend(Cell() for _ in range(n))
        elif final == "@":
            row = self.grid[self.r]
            n = min(p(0, 1), self.cols - self.c)
            for _ in range(n):
                row.insert(self.c, Cell())
                row.pop()
        elif final == "S":
            self._scroll_up(p(0, 1))
        elif final == "T":
            self._scroll_down(p(0, 1))
        elif final == "r":
            top = max(1, p(0, 1)) - 1
            bottom = min(self.rows, p(1, self.rows)) - 1
            if top < bottom:
                self._scroll_top, self._scroll_bottom = top, bottom
                self.r = self.c = 0
        elif final == "s":
            self._saved_cursor = (self.r, self.c)
        elif final == "u":
            self.r, self.c = self._saved_cursor
            self.r = min(self.r, self.rows - 1)
            self.c = min(self.c, self.cols - 1)
        elif final == "m":
            self._handle_sgr(params or [0])

    def _handle_sgr(self, codes: list[int]) -> None:
        i = 0
        while i < len(codes):
            code = codes[i]
            if code == 0:
                self.fg = self.bg = None
                self.bold = self.dim = self.reverse = self.italic = self.underline = False
            elif code == 1:
                self.bold = True
            elif code == 2:
                self.dim = True
            elif code == 3:
                self.italic = True
            elif code == 4:
                self.underline = True
            elif code == 7:
                self.reverse = True
            elif code == 22:
                self.bold = self.dim = False
            elif code == 23:
                self.italic = False
            elif code == 24:
                self.underline = False
            elif code == 27:
                self.reverse = False
            elif 30 <= code <= 37:
                self.fg = str(code - 30)
            elif code == 39:
                self.fg = None
            elif 40 <= code <= 47:
                self.bg = str(code - 40)
            elif code == 49:
                self.bg = None
            elif 90 <= code <= 97:
                self.fg = str(code - 90 + 8)
            elif 100 <= code <= 107:
                self.bg = str(code - 100 + 8)
            elif code in (38, 48):
                target = "fg" if code == 38 else "bg"
                if i + 1 < len(codes) and codes[i + 1] == 5 and i + 2 < len(codes):
                    value = codes[i + 2]
                    setattr(self, target, str(value) if value < 16 else f"i{value}")
                    i += 2
                elif i + 1 < len(codes) and codes[i + 1] == 2 and i + 4 < len(codes):
                    rgb = (codes[i + 2], codes[i + 3], codes[i + 4])
                    setattr(self, target, "#%02x%02x%02x" % tuple(max(0, min(255, v)) for v in rgb))
                    i += 4
            i += 1

    # -- rendering ---------------------------------------------------------

    def text(self) -> str:
        lines = ["".join(cell.ch for cell in row).rstrip() for row in self.grid]
        while lines and not lines[-1]:
            lines.pop()
        return "\n".join(lines)

    def full_text(self) -> str:
        return "\n".join("".join(cell.ch for cell in row).rstrip() for row in self.grid)

    def html(self) -> str:
        lines: list[str] = []
        for row in self.grid:
            last = len(row) - 1
            while last >= 0:
                cell = row[last]
                if cell.ch.strip() or (cell.bg is not None) or cell.reverse:
                    break
                last -= 1
            if last < 0:
                lines.append("")
                continue
            parts: list[str] = []
            run_style: tuple[Any, ...] | None = None
            run_chars: list[str] = []

            def flush() -> None:
                nonlocal run_style, run_chars
                if not run_chars:
                    return
                chunk = html.escape("".join(run_chars))
                css = _style_css(run_style) if run_style is not None else ""
                if css:
                    parts.append(f'<span style="{css}">{chunk}</span>')
                else:
                    parts.append(chunk)
                run_chars = []

            for cell in row[: last + 1]:
                if cell.bg is not None:
                    key: tuple[Any, ...] | None = cell.style_key()
                elif cell.reverse:
                    key = cell.style_key()
                else:
                    key = cell.style_key() if (cell.fg is not None or cell.bold or cell.dim or cell.italic or cell.underline) else None
                if key != run_style:
                    flush()
                    run_style = key
                run_chars.append(cell.ch)
            flush()
            lines.append("".join(parts))
        return "\n".join(lines)

    def cursor(self) -> dict[str, Any]:
        return {"row": self.r, "col": self.c, "visible": self.cursor_visible}


def _style_css(style: tuple[Any, ...] | None) -> str:
    if style is None:
        return ""
    fg, bg, bold, dim, reverse, italic, underline = style
    fg_css = _color_css(fg)
    bg_css = _color_css(bg)
    if reverse:
        fg_css, bg_css = (bg_css or DEFAULT_BG), (fg_css or DEFAULT_FG)
        if fg_css == DEFAULT_BG:
            fg_css = "#0b0f14"
    css = []
    if fg_css:
        css.append(f"color:{fg_css}")
    if bg_css:
        css.append(f"background:{bg_css}")
    if bold:
        css.append("font-weight:700")
    if dim:
        css.append("opacity:.65")
    if italic:
        css.append("font-style:italic")
    if underline:
        css.append("text-decoration:underline")
    return ";".join(css)


# ---------------------------------------------------------------------------
# Freebuff chat log helpers
# ---------------------------------------------------------------------------


def freebuff_config_dir() -> Path:
    override = os.environ.get("FH_FREEBUFF_CONFIG_DIR")
    if override:
        return Path(override).expanduser()
    xdg = os.environ.get("XDG_CONFIG_HOME")
    base = Path(xdg).expanduser() if xdg else Path.home() / ".config"
    return base / "manicode"


def freebuff_binary() -> str:
    return os.environ.get("FH_FREEBUFF_BIN") or "freebuff"


def freebuff_available() -> bool:
    binary = freebuff_binary()
    if os.path.sep in binary:
        return Path(binary).is_file()
    return shutil.which(binary) is not None


def freebuff_chats_root(cwd: str | Path) -> Path:
    try:
        real = os.path.realpath(str(cwd))
    except OSError:
        real = str(cwd)
    name = Path(real).name or "root"
    return freebuff_config_dir() / "projects" / name / "chats"


def list_chat_dirs(cwd: str | Path) -> list[Path]:
    root = freebuff_chats_root(cwd)
    try:
        if not root.is_dir():
            return []
        dirs = [entry for entry in root.iterdir() if entry.is_dir()]
    except OSError:
        return []
    return sorted(dirs, key=lambda entry: entry.name)


def _chat_meta_count(chat_dir: Path) -> int | None:
    try:
        meta = json.loads((chat_dir / "chat-meta.json").read_text(encoding="utf-8"))
        if isinstance(meta, dict) and isinstance(meta.get("messageCount"), int):
            return int(meta["messageCount"])
    except Exception:
        pass
    return None


def normalize_chat_message(msg: dict[str, Any]) -> dict[str, Any]:
    variant = str(msg.get("variant") or "")
    role = "user" if variant == "user" else ("assistant" if variant == "ai" else (variant or "message"))
    blocks = msg.get("blocks") if isinstance(msg.get("blocks"), list) else []
    texts: list[str] = []
    reasoning_parts: list[str] = []
    tools: list[dict[str, Any]] = []
    for block in blocks:
        if not isinstance(block, dict):
            continue
        if block.get("type") == "text":
            content = str(block.get("content") or "")
            if block.get("textType") == "reasoning":
                reasoning_parts.append(content)
            else:
                texts.append(content)
        elif block.get("type") == "tool":
            tools.append(
                {
                    "id": block.get("toolCallId"),
                    "name": str(block.get("toolName") or "tool"),
                    "input": block.get("input") if isinstance(block.get("input"), (dict, list, str)) else None,
                    "output": block.get("output") if isinstance(block.get("output"), (dict, list, str)) else None,
                }
            )
    content = msg.get("content")
    if role == "user":
        text = str(content if content is not None else "".join(texts))
    else:
        text = "".join(texts).strip()
        if not text and isinstance(content, str):
            text = content.strip()
    return {
        "role": role,
        "id": msg.get("id"),
        "text": text,
        "reasoning": "\n\n".join(part for part in reasoning_parts if part.strip()) or None,
        "tools": tools,
        "is_complete": msg.get("isComplete") if "isComplete" in msg else None,
        "credits": msg.get("credits"),
        "completion_time": msg.get("completionTime"),
        "timestamp": msg.get("timestamp"),
    }


def read_chat_dir(chat_dir: str | Path) -> dict[str, Any]:
    path = Path(chat_dir)
    result: dict[str, Any] = {
        "chat_id": path.name,
        "path": str(path),
        "exists": False,
        "messages": [],
        "raw": [],
        "message_count": 0,
        "updated_at": None,
        "latest_answer": None,
    }
    messages_path = path / "chat-messages.json"
    try:
        raw = json.loads(messages_path.read_text(encoding="utf-8"))
    except Exception:
        return result
    if not isinstance(raw, list):
        return result
    entries = [entry for entry in raw if isinstance(entry, dict)]
    result["exists"] = True
    result["raw"] = entries
    result["messages"] = [normalize_chat_message(entry) for entry in entries]
    result["message_count"] = len(entries)
    with contextlib.suppress(OSError):
        result["updated_at"] = iso_time(messages_path.stat().st_mtime)
    for message in reversed(result["messages"]):
        if message["role"] == "assistant" and message.get("is_complete") is not False and message.get("text"):
            result["latest_answer"] = message["text"]
            break
    return result


# ---------------------------------------------------------------------------
# PTY session
# ---------------------------------------------------------------------------


def _strip_provider_env(env: dict[str, str]) -> None:
    for name in list(env):
        if name.endswith("_API_KEY") and name.startswith(_FREEBUFF_ENV_KEY_PREFIXES):
            env.pop(name, None)


class TuiSession:
    """One program running in a PTY with a rendered screen."""

    def __init__(
        self,
        session_id: str,
        name: str,
        cwd: str,
        argv: list[str],
        rows: int = DEFAULT_ROWS,
        cols: int = DEFAULT_COLS,
        *,
        env: dict[str, str] | None = None,
        origin: str = "web",
        run_id: str | None = None,
        agent_session_id: str | None = None,
        instance: str | None = None,
        meta: dict[str, Any] | None = None,
        log: Callable[..., None] | None = None,
    ) -> None:
        self.id = session_id
        self.name = name
        self.cwd = cwd
        self.argv = list(argv)
        self.rows = rows
        self.cols = cols
        self.extra_env = dict(env or {})
        self.origin = origin
        self.run_id = run_id
        self.agent_session_id = agent_session_id
        self.instance = instance
        self.meta = dict(meta or {})
        self.log = log
        self.screen = TerminalScreen(rows, cols)
        self.lock = threading.RLock()
        self.created_at = time.time()
        self.updated_at = self.created_at
        self.last_output_at: float | None = None
        self.revision = 0
        self.pid: int | None = None
        self.fd: int | None = None
        self.alive = False
        self.exit_code: int | None = None
        self.started = False
        self._reader: threading.Thread | None = None
        self._chat_before: set[str] = set()
        self._error: str | None = None

    # -- lifecycle ---------------------------------------------------------

    def start(self) -> None:
        if self.started:
            raise RuntimeError("TUI session was already started")
        self.started = True
        self._chat_before = {path.name for path in list_chat_dirs(self.cwd)}
        try:
            pid, fd = pty.fork()
        except OSError as exc:
            self._error = f"could not create a PTY: {exc}"
            raise RuntimeError(self._error) from exc
        if pid == 0:  # child
            try:
                os.chdir(self.cwd)
                env = dict(os.environ)
                _strip_provider_env(env)
                env.setdefault("TERM", "xterm-256color")
                env.setdefault("COLORTERM", "truecolor")
                lang = env.get("LANG") or env.get("LC_ALL") or ""
                if "UTF-8" not in lang.upper() and "UTF8" not in lang.upper():
                    env["LANG"] = "C.UTF-8"
                env.update(self.extra_env)
                for sig in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP, signal.SIGQUIT, signal.SIGPIPE):
                    with contextlib.suppress(Exception):
                        signal.signal(sig, signal.SIG_DFL)
                with contextlib.suppress(Exception):
                    fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", self.rows, self.cols, 0, 0))
                os.execvpe(self.argv[0], self.argv, env)
            except BaseException as exc:  # pragma: no cover - child path
                with contextlib.suppress(Exception):
                    os.write(2, f"could not start {self.argv[0]}: {exc}\r\n".encode("utf-8", "replace"))
                os._exit(127)
        self.pid = pid
        self.fd = fd
        self.alive = True
        with contextlib.suppress(OSError):
            fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", self.rows, self.cols, 0, 0))
        self._reader = threading.Thread(target=self._read_loop, name=f"fh-tui-{self.id}", daemon=True)
        self._reader.start()

    def _read_loop(self) -> None:
        fd = self.fd
        if fd is None:
            return
        try:
            while True:
                try:
                    ready, _, _ = select.select([fd], [], [], 0.1)
                except (OSError, ValueError):
                    break
                if not ready:
                    if not self.alive:
                        break
                    continue
                try:
                    data = os.read(fd, 65536)
                except OSError:
                    break
                if not data:
                    break
                with self.lock:
                    self.screen.feed(data)
                    self.revision += 1
                    self.updated_at = time.time()
                    self.last_output_at = self.updated_at
        finally:
            code: int | None = None
            pid = self.pid
            if pid is not None:
                try:
                    _, status = os.waitpid(pid, 0)
                    code = os.waitstatus_to_exitcode(status)
                except (ChildProcessError, OSError):
                    code = self.exit_code
            with self.lock:
                self.alive = False
                self.exit_code = code
                self.updated_at = time.time()
            if fd is not None:
                with contextlib.suppress(OSError, ValueError):
                    os.close(fd)
            self.fd = None
            if self.log is not None:
                with contextlib.suppress(Exception):
                    self.log.info("tui session %s exited with code %s", self.id, code)

    @property
    def exit_reason(self) -> str | None:
        with self.lock:
            return self._error

    def write(self, data: str | bytes) -> None:
        raw = data.encode("utf-8") if isinstance(data, str) else data
        with self.lock:
            fd = self.fd
            if fd is None or not self.alive:
                raise RuntimeError("TUI session is not running")
            view = memoryview(raw)
            deadline = time.time() + 2.0
            while view:
                try:
                    written = os.write(fd, view)
                except BlockingIOError:
                    if time.time() > deadline:
                        raise RuntimeError("TUI session input timed out")
                    with contextlib.suppress(Exception):
                        select.select([], [fd], [], 0.05)
                    continue
                except OSError as exc:
                    raise RuntimeError(f"could not write to TUI session: {exc}") from exc
                view = view[written:]
            self.updated_at = time.time()

    def send_text(self, text: str, enter: bool = False) -> None:
        data = str(text)
        if enter:
            data += "\r"
        self.write(data)

    def send_prompt(self, text: str) -> None:
        """Type a prompt into the Freebuff input box and submit it."""
        body = str(text).replace("\r\n", "\n").replace("\r", "\n")
        if "\n" in body:
            # Bracketed paste keeps newlines inside the input box.
            self.write("\x1b[200~" + body + "\x1b[201~\r")
        else:
            self.write(body + "\r")

    def send_keys(self, names: list[str]) -> None:
        sequences = [key_sequence(name) for name in names]
        for sequence in sequences:
            self.write(sequence)

    def resize(self, rows: int, cols: int) -> None:
        with self.lock:
            self.rows = rows
            self.cols = cols
            self.screen.resize(rows, cols)
            self.revision += 1
            self.updated_at = time.time()
            fd = self.fd
            if fd is not None and self.alive:
                with contextlib.suppress(OSError):
                    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))

    def close(self, grace: float = 0.8) -> None:
        pid = self.pid
        fd = self.fd
        was_alive = self.alive
        if pid is not None and was_alive:
            for sig, wait in ((signal.SIGTERM, grace), (signal.SIGKILL, 0.4)):
                if not self.alive:
                    break
                try:
                    os.killpg(os.getpgid(pid), sig)
                except (ProcessLookupError, PermissionError, OSError):
                    with contextlib.suppress(OSError):
                        os.kill(pid, sig)
                deadline = time.time() + wait
                while self.alive and time.time() < deadline:
                    time.sleep(0.02)
        if fd is not None and not self.alive:
            with contextlib.suppress(OSError, ValueError):
                os.close(fd)
            self.fd = None
        reader = self._reader
        if reader is not None and reader.is_alive() and threading.current_thread() is not reader:
            reader.join(timeout=0.8)

    # -- views -------------------------------------------------------------

    def screen_snapshot(self) -> dict[str, Any]:
        with self.lock:
            return {
                "text": self.screen.text(),
                "full_text": self.screen.full_text(),
                "html": self.screen.html(),
                "cursor": self.screen.cursor(),
                "cols": self.cols,
                "rows": self.rows,
                "alt_screen": self.screen.alt_screen,
            }

    def screen_text(self) -> str:
        with self.lock:
            return self.screen.text()

    def current_chat_dir(self) -> Path | None:
        dirs = list_chat_dirs(self.cwd)
        new_dirs = [d for d in dirs if d.name not in self._chat_before]
        if new_dirs:
            return new_dirs[-1]
        return None

    def chat(self) -> dict[str, Any]:
        chat_dir = self.current_chat_dir()
        if chat_dir is None:
            return {
                "chat_id": None,
                "path": None,
                "exists": False,
                "messages": [],
                "message_count": 0,
                "updated_at": None,
                "latest_answer": None,
            }
        data = read_chat_dir(chat_dir)
        data.pop("raw", None)
        return data

    def view(self, *, include_screen: bool = False, include_chat: bool = False) -> dict[str, Any]:
        with self.lock:
            data: dict[str, Any] = {
                "id": self.id,
                "name": self.name,
                "cwd": self.cwd,
                "command": list(self.argv),
                "origin": self.origin,
                "run_id": self.run_id,
                "session_id": self.agent_session_id,
                "instance": self.instance,
                "rows": self.rows,
                "cols": self.cols,
                "alive": self.alive,
                "state": "running" if self.alive else "exited",
                "exit_code": self.exit_code,
                "pid": self.pid,
                "revision": self.revision,
                "created_at": iso_time(self.created_at),
                "created_epoch": self.created_at,
                "updated_at": iso_time(self.updated_at),
                "updated_epoch": self.updated_at,
                "last_output_at": iso_time(self.last_output_at),
                "meta": dict(self.meta),
            }
            if self._error:
                data["error"] = self._error
        chat_dir = self.current_chat_dir()
        if chat_dir is not None:
            data["chat_id"] = chat_dir.name
        else:
            data["chat_id"] = None
        if include_screen:
            data["screen"] = self.screen_snapshot()
        if include_chat:
            data["chat"] = self.chat()
        return data


class TuiManager:
    """Owns the live Freebuff TUI sessions of one service process."""

    closed_keep = 20

    def __init__(self, log: Callable[..., None] | None = None) -> None:
        self.log = log
        self.sessions: dict[str, TuiSession] = {}

    @property
    def binary(self) -> str:
        return freebuff_binary()

    def available(self) -> bool:
        return freebuff_available()

    def _new_id(self) -> str:
        for _ in range(20):
            candidate = new_id("tui")
            if candidate not in self.sessions:
                return candidate
        return f"tui_{int(time.time() * 1000):x}"

    def create(
        self,
        *,
        cwd: str,
        name: str | None = None,
        rows: int = DEFAULT_ROWS,
        cols: int = DEFAULT_COLS,
        argv: list[str] | None = None,
        env: dict[str, str] | None = None,
        origin: str = "web",
        run_id: str | None = None,
        session_id: str | None = None,
        instance: str | None = None,
        meta: dict[str, Any] | None = None,
    ) -> TuiSession:
        directory = Path(os.path.expanduser(str(cwd)))
        if not directory.is_absolute():
            directory = Path.cwd() / directory
        resolved = os.path.realpath(str(directory))
        if not os.path.isdir(resolved):
            raise ValueError(f"workspace directory does not exist: {resolved}")
        rows = int(rows)
        cols = int(cols)
        if not (MIN_ROWS <= rows <= MAX_ROWS):
            raise ValueError(f"rows must be between {MIN_ROWS} and {MAX_ROWS}")
        if not (MIN_COLS <= cols <= MAX_COLS):
            raise ValueError(f"cols must be between {MIN_COLS} and {MAX_COLS}")
        command = list(argv) if argv else [self.binary, "--cwd", resolved]
        session_id_new = self._new_id()
        session = TuiSession(
            session_id_new,
            name or "Freebuff TUI",
            resolved,
            command,
            rows,
            cols,
            env=env,
            origin=origin,
            run_id=run_id,
            agent_session_id=session_id,
            instance=instance,
            meta=meta,
            log=self.log,
        )
        try:
            session.start()
        except Exception as exc:
            if self.log is not None:
                with contextlib.suppress(Exception):
                    self.log.warning("could not start TUI session: %s", exc)
            raise
        # Give fast programs a moment to draw their first frame so the create
        # response (and `fh tui start`) already shows the initial screen.
        initial_deadline = time.time() + 0.75
        while session.alive and session.revision == 0 and time.time() < initial_deadline:
            time.sleep(0.02)
        self.sessions[session.id] = session
        self._prune()
        return session

    def _prune(self) -> None:
        closed = [sid for sid, sess in self.sessions.items() if not sess.alive]
        excess = len(closed) - self.closed_keep
        for sid in closed[: max(0, excess)]:
            self.sessions.pop(sid, None)

    def get(self, session_id: str) -> TuiSession | None:
        return self.sessions.get(str(session_id))

    def require(self, session_id: str) -> TuiSession:
        session = self.get(session_id)
        if session is None:
            raise KeyError(f"TUI session '{session_id}' not found")
        return session

    def list(self, *, include_screen: bool = False) -> list[dict[str, Any]]:
        return [session.view(include_screen=include_screen) for session in self.sessions.values()]

    def snapshot(self, session_id: str, *, include_screen: bool = True, include_chat: bool = True) -> dict[str, Any]:
        return self.require(session_id).view(include_screen=include_screen, include_chat=include_chat)

    def input(
        self,
        session_id: str,
        *,
        text: str | None = None,
        keys: Any = None,
        enter: bool = False,
    ) -> dict[str, Any]:
        session = self.require(session_id)
        key_list: list[str] = []
        if keys is not None:
            if isinstance(keys, str):
                key_list = [keys]
            elif isinstance(keys, list) and all(isinstance(k, str) for k in keys):
                key_list = list(keys)
            else:
                raise ValueError("keys must be a key name or a list of key names")
        sequences = [(name, key_sequence(name)) for name in key_list]
        if text is not None and not isinstance(text, str):
            raise ValueError("text must be a string")
        if text is not None and text:
            session.write(text)
        for _name, sequence in sequences:
            session.write(sequence)
        if enter:
            session.write("\r")
        return session.view(include_screen=False)

    def resize(self, session_id: str, rows: Any, cols: Any) -> dict[str, Any]:
        session = self.require(session_id)
        try:
            rows_i = int(rows)
            cols_i = int(cols)
        except (TypeError, ValueError) as exc:
            raise ValueError("rows and cols must be integers") from exc
        if not (MIN_ROWS <= rows_i <= MAX_ROWS):
            raise ValueError(f"rows must be between {MIN_ROWS} and {MAX_ROWS}")
        if not (MIN_COLS <= cols_i <= MAX_COLS):
            raise ValueError(f"cols must be between {MIN_COLS} and {MAX_COLS}")
        session.resize(rows_i, cols_i)
        return session.view(include_screen=False)

    def close(self, session_id: str) -> dict[str, Any]:
        session = self.require(session_id)
        session.close()
        return session.view(include_screen=False)

    def chat(self, session_id: str) -> dict[str, Any]:
        session = self.require(session_id)
        data = session.chat()
        data["session_id"] = session.id
        return data

    def close_all(self) -> None:
        for session in list(self.sessions.values()):
            with contextlib.suppress(Exception):
                session.close(grace=0.3)


# ---------------------------------------------------------------------------
# Driving the Freebuff TUI for one prompt
# ---------------------------------------------------------------------------


def freebuff_turns_from_state(state_path: str | None) -> list[dict[str, str]]:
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
            out.append({"prompt": str(item.get("prompt") or ""), "answer": str(item.get("answer") or "")})
    return out


def _compose_prompt(prompt: str, history: list[dict[str, str]] | None) -> str:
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


_TOOL_WRITE_NAMES = {
    "write_file",
    "create_file",
    "edit_file",
    "str_replace",
    "apply_patch",
    "delete_file",
    "move_file",
}


def extract_tui_changed_files(tools: list[dict[str, Any]]) -> list[str]:
    files: list[str] = []
    for tool in tools:
        name = str(tool.get("name") or "")
        if name not in _TOOL_WRITE_NAMES:
            continue
        inp = tool.get("input")
        if isinstance(inp, str):
            with contextlib.suppress(Exception):
                inp = json.loads(inp)
        if not isinstance(inp, dict):
            continue
        for key in ("path", "file_path", "target_file", "file"):
            value = inp.get(key)
            if isinstance(value, str) and value:
                files.append(value)
                break
        paths = inp.get("filePaths") or inp.get("paths") or inp.get("files")
        if isinstance(paths, list):
            for value in paths:
                if isinstance(value, str) and value:
                    files.append(value)
    return dedupe(files)


class FreebuffTuiTask:
    """Drive one prompt through a Freebuff TUI session and collect the answer."""

    def __init__(
        self,
        manager: TuiManager,
        *,
        cwd: str,
        prompt: str,
        rows: int = DEFAULT_ROWS,
        cols: int = DEFAULT_COLS,
        name: str | None = None,
        origin: str = "run",
        run_id: str | None = None,
        session_id: str | None = None,
        instance: str | None = None,
        history: list[dict[str, str]] | None = None,
        ready_timeout: float = 30.0,
        poll_interval: float = 0.25,
        log: Callable[..., None] | None = None,
    ) -> None:
        self.manager = manager
        self.cwd = cwd
        self.prompt = prompt
        self.sent_prompt = _compose_prompt(prompt, history)
        self.rows = rows
        self.cols = cols
        self.name = name or "Freebuff TUI"
        self.origin = origin
        self.run_id = run_id
        self.session_id = session_id
        self.instance = instance
        self.ready_timeout = ready_timeout
        self.poll_interval = poll_interval
        self.log = log
        self.session: TuiSession | None = None
        self.tui_id: str | None = None
        self._baseline: dict[str, int] = {}
        self._closed = False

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
        except Exception:  # pragma: no cover - progress callbacks must not break the run
            pass

    def _ready_screen(self, text: str) -> bool:
        low = text.lower()
        return (
            "enter a coding task" in low
            or "for commands" in low
            or ("/help" in low and "model" in low)
        )

    def _find_progress(self) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
        """Return (chat_data, completed_ai_message) for our prompt."""
        dirs = list_chat_dirs(self.cwd)
        candidates: list[Path] = []
        for directory in reversed(dirs):
            name = directory.name
            if name in self._baseline:
                meta_count = _chat_meta_count(directory)
                if meta_count is None:
                    try:
                        raw = json.loads((directory / "chat-messages.json").read_text(encoding="utf-8"))
                        meta_count = len(raw) if isinstance(raw, list) else 0
                    except Exception:
                        meta_count = 0
                if meta_count <= self._baseline.get(name, 0):
                    continue
            candidates.append(directory)
        for directory in candidates:
            data = read_chat_dir(directory)
            raw_messages = data.get("raw") or []
            normalized = data.get("messages") or []
            if not raw_messages:
                continue
            user_index: int | None = None
            for idx in range(len(raw_messages) - 1, -1, -1):
                msg = normalized[idx]
                if msg.get("role") != "user":
                    continue
                if msg.get("text") == self.sent_prompt or self.sent_prompt in (msg.get("text") or ""):
                    user_index = idx
                    break
            if user_index is None:
                continue
            for idx in range(user_index + 1, len(raw_messages)):
                msg = normalized[idx]
                if msg.get("role") != "assistant":
                    continue
                raw = raw_messages[idx]
                if raw.get("isComplete") is True:
                    return data, msg
                # Some Freebuff versions omit isComplete on older chats.
                if "isComplete" not in raw and isinstance(msg.get("text"), str) and msg["text"].strip():
                    return data, msg
            return data, None
        return None, None

    async def run(
        self,
        *,
        timeout: float,
        on_event: Callable[[str, dict[str, Any]], Any] | None = None,
        cancel_check: Callable[[], bool] | None = None,
    ) -> dict[str, Any]:
        started = time.time()
        deadline = time.time() + max(0.1, float(timeout))
        for path in list_chat_dirs(self.cwd):
            count = _chat_meta_count(path)
            if count is None:
                try:
                    raw = json.loads((path / "chat-messages.json").read_text(encoding="utf-8"))
                    count = len(raw) if isinstance(raw, list) else 0
                except Exception:
                    count = 0
            self._baseline[path.name] = count
        try:
            session = self.manager.create(
                cwd=self.cwd,
                name=self.name,
                rows=self.rows,
                cols=self.cols,
                origin=self.origin,
                run_id=self.run_id,
                session_id=self.session_id,
                instance=self.instance,
                meta={"purpose": "freehive"},
            )
        except Exception as exc:
            return {
                "status": "failed",
                "error": f"Could not start the Freebuff TUI: {exc}",
                "answer": "",
                "tools": [],
                "changed_files": [],
                "elapsed_ms": int((time.time() - started) * 1000),
                "tui_id": None,
            }
        self.session = session
        self.tui_id = session.id
        await self._emit(
            on_event,
            "tui_session",
            {
                "tui_id": session.id,
                "cwd": self.cwd,
                "rows": self.rows,
                "cols": self.cols,
                "provider": "freebuff-tui",
                "model": "freebuff-tui",
            },
        )
        await self._emit(
            on_event,
            "start",
            {"agentId": "main", "provider": "freebuff-tui", "model": "freebuff-tui", "messageHistoryLength": 0},
        )
        try:
            # 1. Wait for the prompt box to appear.
            ready_deadline = time.time() + max(1.0, self.ready_timeout)
            ready = False
            while time.time() < ready_deadline:
                if cancel_check is not None and cancel_check():
                    return self._finish("cancelled", "Run cancelled by user.", started)
                if not session.alive:
                    return self._finish(
                        "failed",
                        f"Freebuff TUI exited during startup (exit code {session.exit_code}). {self._screen_tail(session)}",
                        started,
                    )
                if self._ready_screen(session.screen_text()):
                    ready = True
                    break
                if time.time() > deadline:
                    return self._finish("timeout", "Freebuff TUI did not become ready before the timeout.", started)
                await asyncio.sleep(0.15)
            if not ready and session.alive and session.screen_text().strip():
                # Unknown wording in a newer Freebuff: try to proceed anyway.
                ready = True
            if not ready:
                return self._finish(
                    "failed",
                    f"Freebuff TUI did not show its prompt box. Is Freebuff logged in? {self._screen_tail(session)}",
                    started,
                )
            if cancel_check is not None and cancel_check():
                return self._finish("cancelled", "Run cancelled by user.", started)
            # 2. Send the prompt.
            try:
                screen_low = session.screen_text().lower()
                if "waiting for login" in screen_low or "open this url in your browser to log in" in screen_low:
                    return self._finish("failed", "Freebuff is not logged in. Run 'freebuff login' first.", started)
                session.send_prompt(self.sent_prompt)
            except Exception as exc:
                return self._finish("failed", f"Could not type into the Freebuff TUI: {exc}", started)
            self._sent_at = time.time()
            emitted_tools: set[str] = set()
            last_chat: dict[str, Any] | None = None
            while True:
                if cancel_check is not None and cancel_check():
                    return self._finish("cancelled", "Run cancelled by user.", started)
                chat_data, done_msg = self._find_progress()
                if chat_data is not None and chat_data.get("chat_id") != (last_chat or {}).get("chat_id"):
                    last_chat = chat_data
                # Emit tool activity as soon as it appears.
                if chat_data is not None:
                    for msg in chat_data.get("messages") or []:
                        if msg.get("role") != "assistant":
                            continue
                        for tool in msg.get("tools") or []:
                            tool_id = str(tool.get("id") or f"{tool.get('name')}:{len(emitted_tools)}")
                            if tool_id in emitted_tools:
                                continue
                            emitted_tools.add(tool_id)
                            await self._emit(
                                on_event,
                                "tool_call",
                                {
                                    "toolCallId": tool_id,
                                    "toolName": tool.get("name") or "tool",
                                    "input": tool.get("input"),
                                },
                            )
                            await self._emit(
                                on_event,
                                "tool_result",
                                {
                                    "toolCallId": tool_id,
                                    "toolName": tool.get("name") or "tool",
                                    "output": [{"type": "text", "value": tool.get("output")}],
                                },
                            )
                if done_msg is not None and chat_data is not None:
                    answer = str(done_msg.get("text") or "").strip()
                    tools: list[dict[str, Any]] = []
                    for msg in chat_data.get("messages") or []:
                        if msg.get("role") == "assistant":
                            tools.extend(msg.get("tools") or [])
                    changed = extract_tui_changed_files(tools)
                    elapsed_ms = int((time.time() - started) * 1000)
                    await self._emit(
                        on_event,
                        "model_call",
                        {
                            "scope": "main",
                            "provider": "freebuff-tui",
                            "model": "freebuff-tui",
                            "status": None,
                            "ok": True,
                            "elapsed_ms": elapsed_ms,
                            "usage": None,
                            "rate_limit": None,
                        },
                    )
                    if answer:
                        await self._emit(on_event, "text", {"text": answer})
                    return {
                        "status": "succeeded",
                        "answer": answer,
                        "error": None,
                        "tools": tools,
                        "changed_files": changed,
                        "chat_id": chat_data.get("chat_id"),
                        "chat_dir": chat_data.get("path"),
                        "messages": chat_data.get("messages") or [],
                        "elapsed_ms": elapsed_ms,
                        "tui_id": session.id,
                    }
                if not session.alive:
                    # One final check in case the answer was written just before exit.
                    chat_data, done_msg = self._find_progress()
                    if done_msg is not None and chat_data is not None:
                        answer = str(done_msg.get("text") or "").strip()
                        return {
                            "status": "succeeded",
                            "answer": answer,
                            "error": None,
                            "tools": [],
                            "changed_files": extract_tui_changed_files(
                                [t for m in chat_data.get("messages") or [] if m.get("role") == "assistant" for t in (m.get("tools") or [])]
                            ),
                            "chat_id": chat_data.get("chat_id"),
                            "chat_dir": chat_data.get("path"),
                            "messages": chat_data.get("messages") or [],
                            "elapsed_ms": int((time.time() - started) * 1000),
                            "tui_id": session.id,
                        }
                    return self._finish(
                        "failed",
                        f"Freebuff TUI exited before the task finished (exit code {session.exit_code}). {self._screen_tail(session)}",
                        started,
                    )
                if time.time() >= deadline:
                    return self._finish(
                        "timeout",
                        f"Freebuff TUI did not finish within {timeout:g}s. {self._screen_tail(session)}",
                        started,
                    )
                await asyncio.sleep(self.poll_interval)
        finally:
            await self._close_session()

    def _screen_tail(self, session: TuiSession) -> str:
        text = session.screen_text().strip()
        if not text:
            return ""
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        return "Last screen: " + preview(" | ".join(lines[-3:]), 240)

    def _finish(self, status: str, error: str, started: float) -> dict[str, Any]:
        return {
            "status": status,
            "answer": "",
            "error": error,
            "tools": [],
            "changed_files": [],
            "elapsed_ms": int((time.time() - started) * 1000),
            "tui_id": self.tui_id,
        }

    async def _close_session(self) -> None:
        if self._closed:
            return
        self._closed = True
        session = self.session
        if session is not None:
            await asyncio.to_thread(session.close, 0.5)

    async def cancel(self) -> None:
        await self._close_session()
