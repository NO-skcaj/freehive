#!/usr/bin/env python3
"""Fake headless omp CLI for deterministic FreeHive tests."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path


def emit(obj: dict) -> None:
    print(json.dumps(obj), flush=True)


def main() -> int:
    args = sys.argv[1:]
    model = None
    for index, arg in enumerate(args):
        if arg == "--model" and index + 1 < len(args):
            model = args[index + 1]
    if os.environ.get("FAKE_OMP_FAIL") == "1":
        emit({"type": "notice", "level": "error", "message": "fake omp failure"})
        return 1
    prompt = sys.stdin.read()
    if "SLEEP" in prompt:
        import time

        time.sleep(5)
    cwd = os.getcwd()
    emit({"type": "session", "id": "omp-fake-session", "cwd": cwd})
    if "NO_TOOLS" not in prompt:
        emit(
            {
                "type": "tool_execution_start",
                "toolCallId": "call_1",
                "toolName": "write",
                "args": {"path": "fake_omp_note.txt", "content": "written by fake omp\n"},
            }
        )
        try:
            (Path(cwd) / "fake_omp_note.txt").write_text("written by fake omp\n", encoding="utf-8")
        except OSError:
            pass
        emit(
            {
                "type": "tool_execution_end",
                "toolCallId": "call_1",
                "toolName": "write",
                "result": {"ok": True},
            }
        )
    key_status = "yes" if os.environ.get("STENCIL_API_KEY") else "no"
    history_status = "yes" if "Context from earlier turns" in prompt else "no"
    display_prompt = prompt.split("Current task:", 1)[-1].strip()
    cleaned = display_prompt.replace("\n", " ")[:180]
    answer = (
        f"OMP reply: {cleaned} | model={model or 'default'} "
        f"| key_present={key_status} | history={history_status}"
    )
    message = {
        "role": "assistant",
        "content": [{"type": "text", "text": answer}],
        "api": "openai-completions",
        "provider": "stencil",
        "model": model or "stencil/meta/muse-glimmer-1.5",
        "usage": {"input": 12, "output": 5, "cacheRead": 2, "cacheWrite": 0, "totalTokens": 19, "cost": {"total": 0}},
        "stopReason": "stop",
        "duration": 42,
    }
    emit({"type": "message_update", "message": message})
    emit({"type": "message_end", "message": message})
    emit({"type": "agent_end", "messages": [message], "isTerminal": True})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
