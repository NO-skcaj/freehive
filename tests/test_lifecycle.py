"""Lifecycle safety tests for TUI sessions, tmux cleanup and HTTP timeouts."""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from freehive import providers, tmux, tui


class TimeoutTests(unittest.TestCase):
    def test_http_json_rejects_missing_timeout(self) -> None:
        with self.assertRaises(providers.ModelCallError) as ctx:
            providers._http_json("GET", "https://example.invalid", {}, None, None, "test")
        self.assertEqual(ctx.exception.kind, "config")


class PseudoTerminalTests(unittest.TestCase):
    def test_double_close_is_safe(self) -> None:
        session = tui.TuiSession(
            "tui_close_test",
            "close test",
            os.getcwd(),
            [sys.executable, "-c", "import time; time.sleep(30)"],
            rows=10,
            cols=40,
            backend="pty",
        )
        session.start()
        self.assertTrue(session.alive)
        self.assertEqual(session.state, "running")
        session.close(grace=0.2)
        session.close(grace=0.2)
        self.assertEqual(session.state, "exited")
        self.assertFalse(session.alive)
        self.assertIsNone(session.fd)
        if session._reader is not None:
            self.assertFalse(session._reader.is_alive())


class TmuxLifecycleTests(unittest.TestCase):
    def test_create_session_cleans_up_on_setup_failure(self) -> None:
        calls: list[list[str]] = []

        def fake_run(args: list[str]) -> str:
            calls.append(args)
            if args and args[0] == "set-option":
                raise tmux.TmuxError("option failed")
            return ""

        with patch.object(tmux, "_run", side_effect=fake_run), patch.object(
            tmux, "kill_session"
        ) as kill:
            with self.assertRaises(tmux.TmuxError):
                tmux.create_session("fh_test_cleanup", os.getcwd(), ["true"], 10, 40)
        kill.assert_called_once_with("fh_test_cleanup")
        self.assertTrue(any(args and args[0] == "new-session" for args in calls))

    def test_restore_sweeps_orphan_tmux_sessions(self) -> None:
        killed: list[str] = []
        with tempfile.TemporaryDirectory() as tmp:
            state_path = Path(tmp) / "tui_sessions.json"
            with patch.object(
                tui.tmux_backend, "list_sessions", return_value={"fh_orphan": {}}
            ), patch.object(
                tui.tmux_backend,
                "kill_session",
                side_effect=lambda name: killed.append(name),
            ):
                manager = tui.TuiManager(backend="tmux", state_path=state_path)
        self.assertEqual(killed, ["fh_orphan"])
        self.assertEqual(manager.sessions, {})


if __name__ == "__main__":
    unittest.main()
