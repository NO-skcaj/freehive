#!/usr/bin/env python3
"""Fake Freebuff TUI for FreeHive end-to-end tests.

This script stands in for the real ``freebuff`` CLI. It renders a small
full-screen terminal UI (prompt marker, input buffer, last key), accepts typed
text and keys over the PTY, and writes Freebuff-style chat logs under the same
``projects/<workspace>/chats/<timestamp>/chat-messages.json`` layout the real
tool uses. That lets the tests cover both interactive TUI control (CLI and web
dashboard) and the ``freebuff-tui`` agent without the real binary or network.

Special prompt markers (case sensitive, matched in the prompt text):
  WRITE_FILE   writes ``tui-created.txt`` in the workspace and records a
               ``write_file`` tool block in the chat log.
  EXIT_TUI     exits immediately with code 3 (simulates a crashed TUI).
  /exit, exit  exits cleanly with code 0.
"""

from __future__ import annotations

import argparse
import codecs
import datetime
import json
import os
import re
import select
import shutil
import signal
import sys
import time
import tty
from pathlib import Path

PROMPT_MARKER = "\u258dEnter a coding task or / for commands"
CSI_RE = re.compile(r"^\x1b\[[0-9;?]*[A-Za-z~]")
SS3_RE = re.compile(r"^\x1bO[A-Za-z]")
KEY_NAMES = {"A": "up", "B": "down", "C": "right", "D": "left", "Z": "shift+tab", "H": "home", "F": "end"}
PASTE_START = "\x1b[200~"
PASTE_END = "\x1b[201~"


def now_iso() -> str:
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class FakeTui:
    def __init__(self, cwd: str) -> None:
        self.cwd = os.path.realpath(cwd)
        self.config_override = os.environ.get("FH_FREEBUFF_CONFIG_DIR")
        self.buffer = ""
        self.pending = ""
        self.paste = False
        self.last_key = ""
        self.status = "ready"
        self.messages: list[dict] = []
        self.counter = 0
        self.pending_since = 0.0
        self.quit = False
        self.exit_code = 0
        self.decoder = codecs.getincrementaldecoder("utf-8")("replace")
        self.chat_dir = self._create_chat_dir()
        self.messages_path = self.chat_dir / "chat-messages.json"
        self.meta_path = self.chat_dir / "chat-meta.json"
        self.save_chat()

    def _create_chat_dir(self) -> Path:
        if self.config_override:
            root = Path(self.config_override).expanduser()
        else:
            xdg = os.environ.get("XDG_CONFIG_HOME")
            root = (Path(xdg).expanduser() if xdg else Path.home() / ".config") / "manicode"
        name = Path(self.cwd).name or "root"
        chats = root / "projects" / name / "chats"
        chats.mkdir(parents=True, exist_ok=True)
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
        chat_dir = chats / stamp
        suffix = 1
        while chat_dir.exists():
            chat_dir = chats / f"{stamp}-{suffix}"
            suffix += 1
        chat_dir.mkdir(parents=True)
        return chat_dir

    # -- chat log ---------------------------------------------------------

    def _next_id(self) -> str:
        self.counter += 1
        return f"fake-msg-{self.counter}"

    def save_chat(self) -> None:
        tmp = self.messages_path.with_name(self.messages_path.name + f".{os.getpid()}.tmp")
        tmp.write_text(json.dumps(self.messages, ensure_ascii=False, indent=1), encoding="utf-8")
        os.replace(tmp, self.messages_path)
        meta_tmp = self.meta_path.with_name(self.meta_path.name + f".{os.getpid()}.tmp")
        meta_tmp.write_text(
            json.dumps({"messageCount": len(self.messages), "updatedAt": now_iso()}, ensure_ascii=False),
            encoding="utf-8",
        )
        os.replace(meta_tmp, self.meta_path)

    def _append_user(self, prompt: str) -> None:
        task = self._task_from_prompt(prompt)
        if "ATTACH_PROMPT" in task:
            entry = {
                "id": self._next_id(),
                "variant": "user",
                "content": "",
                "textAttachments": [
                    {
                        "id": f"att-{self.counter}",
                        "content": prompt,
                        "preview": prompt[:80],
                        "charCount": len(prompt),
                    }
                ],
                "timestamp": now_iso(),
            }
        elif "OPAQUE_PROMPT" in task:
            entry = {
                "id": self._next_id(),
                "variant": "user",
                "content": "",
                "timestamp": now_iso(),
            }
        else:
            entry = {
                "id": self._next_id(),
                "variant": "user",
                "content": prompt,
                "blocks": [{"type": "text", "textType": "input", "content": prompt}],
                "timestamp": now_iso(),
            }
        self.messages.append(entry)
        self.save_chat()

    def _append_assistant(self, blocks: list[dict], *, complete: bool) -> dict:
        entry = {
            "id": self._next_id(),
            "variant": "ai",
            "blocks": blocks,
            "isComplete": complete,
            "timestamp": now_iso(),
        }
        self.messages.append(entry)
        self.save_chat()
        return entry

    # -- screen -----------------------------------------------------------

    def _size(self) -> tuple[int, int]:
        size = shutil.get_terminal_size((100, 30))
        return max(20, size.columns), max(8, size.lines)

    def redraw(self) -> None:
        cols, rows = self._size()
        width = max(10, cols - 1)
        convo: list[str] = []
        for msg in self.messages[-8:]:
            role = "You" if msg.get("variant") == "user" else "Assistant"
            text = ""
            for block in msg.get("blocks") or []:
                if block.get("type") == "text" and block.get("textType") != "reasoning":
                    text += str(block.get("content") or "")
                elif block.get("type") == "tool":
                    text += f"[tool {block.get('toolName')}] "
            if not text and msg.get("variant") == "user":
                text = str(msg.get("content") or "")
            for line in str(text).strip().splitlines() or [""]:
                convo.append(f"{role}: {line}"[:width])
        convo = convo[-max(2, rows - 8) :]
        lines = [
            "Fake Freebuff TUI 0.0.1",
            f"cwd: {self.cwd}"[:width],
            f"chat: {self.chat_dir.name}"[:width],
            "",
        ]
        lines.extend(convo)
        lines.append("")
        buffer_preview = self.buffer.replace("\n", "\\n")
        lines.append(PROMPT_MARKER[:width])
        lines.append(f"buffer: {buffer_preview}"[:width])
        lines.append(f"last key: {self.last_key}"[:width])
        lines.append(f"status: {self.status}"[:width])
        lines = lines[: max(4, rows - 1)]
        body = "\x1b[2J\x1b[H\x1b[36m" + lines[0] + "\x1b[0m\r\n" + "\r\n".join(lines[1:]) + "\r\n"
        os.write(1, body.encode("utf-8", "replace"))

    # -- input ------------------------------------------------------------

    def _task_from_prompt(self, prompt: str) -> str:
        marker = "Current task:\n"
        if marker in prompt:
            return prompt.rsplit(marker, 1)[1].strip()
        if prompt.startswith("[Act as a ") and "\n\n" in prompt:
            return prompt.split("\n\n", 1)[1].strip()
        return prompt.strip()

    def _reply(self, prompt: str) -> None:
        task = self._task_from_prompt(prompt)
        if task in ("/exit", "exit"):
            self.quit = True
            self.exit_code = 0
            return
        if "EXIT_TUI" in task:
            os.write(1, b"\r\nFake Freebuff TUI exiting with code 3\r\n")
            self.quit = True
            self.exit_code = 3
            return
        if "EMPTY_THEN_CONTINUE" in task:
            self.status = "working..."
            self.redraw()
            blocks = [
                {"type": "text", "textType": "reasoning", "content": "Planning the work."},
                {
                    "type": "tool",
                    "toolCallId": f"tool-{self.counter + 1}",
                    "toolName": "write_todos",
                    "input": {"todos": []},
                    "output": {"ok": True},
                },
            ]
            self._append_assistant(blocks, complete=True)
            time.sleep(0.05)
            self._append_user("continue")
            final_blocks = [
                {
                    "type": "text",
                    "textType": "text",
                    "content": "Final answer after continue for EMPTY_THEN_CONTINUE.",
                }
            ]
            self._append_assistant(final_blocks, complete=True)
            self.status = "ready"
            self.redraw()
            return
        if "WRITE_FILE" in task:
            rel = "tui-created.txt"
            content = "hello from freebuff tui for " + task.splitlines()[0][:80] + "\n"
            target = Path(self.cwd) / rel
            self.status = "working..."
            self.redraw()
            blocks = [
                {"type": "text", "textType": "reasoning", "content": "I will write the file with the write_file tool."},
                {
                    "type": "tool",
                    "toolCallId": f"tool-{self.counter + 1}",
                    "toolName": "write_file",
                    "input": {"path": rel, "content": content},
                    "output": {"ok": True, "path": rel},
                },
            ]
            self._append_assistant(blocks, complete=False)
            time.sleep(0.12)
            try:
                target.write_text(content, encoding="utf-8")
            except OSError as exc:
                result_text = f"Could not write {rel}: {exc}"
            else:
                result_text = f"Created {rel} with the requested content."
            blocks = blocks + [{"type": "text", "textType": "text", "content": result_text}]
            last = self.messages[-1]
            last["blocks"] = blocks
            last["isComplete"] = True
            self.save_chat()
            self.status = "ready"
            self.redraw()
            return
        summary = task if len(task) <= 600 else task[:600] + "..."
        if "FAKE_PLAN" in task:
            summary = json.dumps(
                {
                    "summary": "Fake TUI plan: build the demo.",
                    "requirements": ["The planned task returns a result."],
                    "tests": [
                        {
                            "name": "planned task result",
                            "type": "answer",
                            "requirement": 1,
                        }
                    ],
                    "tasks": [
                        {
                            "title": "TUI planned task",
                            "prompt": "TUI_TASK: do the work for FAKE_PLAN.",
                            "role": "coder",
                            "requirements": ["The worker returns a result for the task."],
                            "tests": [
                                {
                                    "name": "worker result",
                                    "type": "answer",
                                    "requirement": 1,
                                }
                            ],
                        }
                    ],
                }
            )
        answer = f"Freebuff TUI reply: {summary}"
        if "LARGE_ANSWER" in task:
            answer = "LARGE ANSWER START\n" + ("line of the large answer\n" * 1200) + "LARGE ANSWER END"
        self.status = "working..."
        self.redraw()
        time.sleep(0.05)
        blocks = [
            {"type": "text", "textType": "reasoning", "content": "Thinking about the request."},
            {"type": "text", "textType": "text", "content": answer},
        ]
        self._append_assistant(blocks, complete=True)
        self.status = "ready"
        self.redraw()

    def submit(self) -> None:
        prompt = self.buffer.rstrip("\n")
        self.buffer = ""
        self.last_key = "enter"
        if not prompt.strip():
            self.redraw()
            return
        self._append_user(prompt)
        self._reply(prompt)
        if not self.quit:
            self.redraw()

    def _set_key(self, name: str) -> None:
        self.last_key = name
        self.redraw()

    def _handle_csi(self, seq: str) -> None:
        if seq.startswith("\x1bO"):
            final = seq[-1]
            self._set_key(KEY_NAMES.get(final, "escape"))
            return
        final = seq[-1]
        if final in KEY_NAMES:
            self._set_key(KEY_NAMES[final])
            return
        if final == "~" and "3" in seq:
            # Delete key: remove the character after the cursor; keep it simple
            # and record the key so tests can see it arrived.
            self._set_key("delete")
            return
        self._set_key("escape")

    def feed(self, text: str) -> None:
        self.pending += text
        while self.pending and not self.quit:
            p = self.pending
            if self.paste:
                end = p.find(PASTE_END)
                if end == -1:
                    hold = 0
                    for n in range(1, min(len(p), len(PASTE_END) - 1) + 1):
                        if PASTE_END.startswith(p[-n:]):
                            hold = n
                            break
                    chunk = p[: len(p) - hold]
                    self.pending = p[len(p) - hold :]
                    for ch in chunk:
                        if ch in "\r\n":
                            self.buffer += "\n"
                        elif ch in ("\x7f", "\x08"):
                            self.buffer = self.buffer[:-1]
                        elif ch >= " " or ch == "\t":
                            self.buffer += ch
                    if chunk:
                        self.redraw()
                    return
                chunk = p[:end]
                self.pending = p[end + len(PASTE_END) :]
                self.paste = False
                for ch in chunk:
                    if ch in "\r\n":
                        self.buffer += "\n"
                    elif ch in ("\x7f", "\x08"):
                        self.buffer = self.buffer[:-1]
                    elif ch >= " " or ch == "\t":
                        self.buffer += ch
                self.redraw()
                continue
            if p.startswith(PASTE_START):
                self.paste = True
                self.pending = p[len(PASTE_START) :]
                continue
            if p.startswith("\x1b"):
                match = CSI_RE.match(p) or SS3_RE.match(p)
                if match:
                    seq = match.group(0)
                    self.pending = p[len(seq) :]
                    self._handle_csi(seq)
                    continue
                if len(p) == 1:
                    # Possibly a lone Esc; the main loop flushes it after a short wait.
                    self.pending_since = time.time()
                    return
                if p[1] in "[O":
                    # Incomplete CSI/SS3 sequence; wait for the rest.
                    self.pending_since = time.time()
                    return
                self.pending = p[1:]
                self._set_key("esc")
                continue
            ch = p[0]
            rest = p[1:]
            if ch == "\r":
                if rest.startswith("\n"):
                    rest = rest[1:]
                self.pending = rest
                self.submit()
                continue
            if ch == "\n":
                self.pending = rest
                self.submit()
                continue
            if ch in ("\x7f", "\x08"):
                self.pending = rest
                self.buffer = self.buffer[:-1]
                self.redraw()
                continue
            if ch == "\x03":
                self.pending = rest
                self.buffer = ""
                self._set_key("ctrl+c")
                continue
            if ch == "\x04":
                self.quit = True
                self.exit_code = 0
                return
            if ch == "\t":
                self.pending = rest
                self._set_key("tab")
                continue
            if ch < " ":
                self.pending = rest
                continue
            self.pending = rest
            self.buffer += ch
            self.redraw()

    def run(self) -> int:
        saved = None
        stdin_tty = sys.stdin.isatty()
        if stdin_tty:
            try:
                saved = tty.tcgetattr(0)
                tty.setraw(0)
            except Exception:
                saved = None
        resized = {"flag": False}

        def on_winch(signum, frame):  # noqa: ARG001
            resized["flag"] = True

        def on_term(signum, frame):  # noqa: ARG001
            raise SystemExit(0)

        for sig in (signal.SIGTERM, signal.SIGHUP):
            signal.signal(sig, on_term)
        try:
            signal.signal(signal.SIGWINCH, on_winch)
        except (AttributeError, ValueError):
            pass
        self.redraw()
        try:
            while not self.quit:
                try:
                    ready, _, _ = select.select([0], [], [], 0.05)
                except (OSError, ValueError):
                    break
                if ready:
                    try:
                        raw = os.read(0, 4096)
                    except OSError:
                        break
                    if not raw:
                        break
                    self.feed(self.decoder.decode(raw))
                else:
                    if self.pending and (time.time() - self.pending_since) > 0.06:
                        p = self.pending
                        self.pending = ""
                        if p.startswith("\x1b[") or p.startswith("\x1bO"):
                            self._handle_csi(p)
                        elif p == "\x1b":
                            self._set_key("esc")
                        else:
                            self.feed(p)
                if resized["flag"]:
                    resized["flag"] = False
                    self.redraw()
        except KeyboardInterrupt:
            pass
        finally:
            if saved is not None:
                try:
                    tty.tcsetattr(0, tty.TCSADRAIN, saved)
                except Exception:
                    pass
        return self.exit_code


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Fake Freebuff TUI for tests")
    parser.add_argument("--cwd", default=os.getcwd())
    parser.add_argument("--version", action="store_true")
    args, _unknown = parser.parse_known_args(argv)
    if args.version:
        print("fake-freebuff-tui 0.0.1")
        return 0
    return FakeTui(args.cwd).run()


if __name__ == "__main__":
    sys.exit(main())
