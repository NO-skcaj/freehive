#!/usr/bin/env python3
"""Fake Amp CLI (-x) and Open Interpreter CLI (exec) for FreeHive tests."""

from __future__ import annotations

import os
import sys


def main() -> int:
    argv = sys.argv[1:]
    if not argv:
        print("usage: fake_cli [-x PROMPT | exec PROMPT]", file=sys.stderr)
        return 2
    mode = argv[0]
    if mode == "exec":
        # The real interpreter accepts options before the prompt. Ignore the
        # flags FreeHive passes so tests still see only the prompt text.
        prompt_args = []
        skip_next = False
        for arg in argv[1:]:
            if skip_next:
                skip_next = False
                continue
            if arg in ("-s", "--sandbox", "-c", "--config", "-m", "--model", "-C", "--cd"):
                skip_next = True
                continue
            if arg in ("--skip-git-repo-check", "--ephemeral"):
                continue
            prompt_args.append(arg)
        prompt = " ".join(prompt_args).strip()
    else:
        prompt = " ".join(argv[1:]).strip()
    if os.environ.get("FAKE_CLI_FAIL") == "1":
        print("fake cli failure", file=sys.stderr)
        return 1
    if mode == "-x":
        key_status = "yes" if os.environ.get("AMP_API_KEY") else "no"
        print(f"AMP reply: {prompt[:180]} | key_present={key_status}")
        return 0
    if mode == "exec":
        print(f"Interpreter reply: {prompt[:180]}")
        return 0
    print(f"unknown mode: {mode}", file=sys.stderr)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
