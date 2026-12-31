"""Tests for the CLI parser, numeric validation, JSON errors and small helpers."""

from __future__ import annotations

import argparse
import contextlib
import io
import json
import os
import unittest
from unittest.mock import AsyncMock, patch

from freehive import cli
from freehive.common import EXIT_UNAVAILABLE, EXIT_USAGE, VERSION


class ParserTests(unittest.TestCase):
    def setUp(self) -> None:
        self.parser = cli.build_parser()

    def test_json_flag_after_and_before_command(self) -> None:
        self.assertTrue(self.parser.parse_args(["providers", "list", "--json"]).json)
        self.assertTrue(self.parser.parse_args(["--json", "providers", "list"]).json)
        self.assertFalse(getattr(self.parser.parse_args(["providers", "list"]), "json", False))

    def test_json_after_double_dash_is_prompt_text(self) -> None:
        args = self.parser.parse_args(["delegate", "--", "--json"])
        self.assertEqual(args.prompt, "--json")
        self.assertFalse(getattr(args, "json", False))

    def test_numeric_validation_rejects_inf_nan_zero_negative(self) -> None:
        for bad in ("inf", "-inf", "nan", "0", "-5", "abc"):
            with self.assertRaises(cli.UsageError, msg=bad):
                self.parser.parse_args(["delegate", "--timeout", bad, "hi"])
        args = self.parser.parse_args(["delegate", "--timeout", "12.5", "hi"])
        self.assertEqual(args.timeout, 12.5)

    def test_tui_dimensions_must_be_positive_ints(self) -> None:
        for bad in ("0", "-3", "abc"):
            with self.assertRaises(cli.UsageError, msg=bad):
                self.parser.parse_args(["tui", "resize", "t1", "--rows", bad, "--cols", "80"])
        args = self.parser.parse_args(["tui", "resize", "t1", "--rows", "24", "--cols", "80"])
        self.assertEqual((args.rows, args.cols), (24, 80))

    def test_positive_helpers(self) -> None:
        self.assertEqual(cli.positive_finite_float("2.5"), 2.5)
        self.assertEqual(cli.positive_int("3"), 3)
        for bad in ("nan", "inf"):
            with self.assertRaises(argparse.ArgumentTypeError):
                cli.positive_finite_float(bad)
        with self.assertRaises(argparse.ArgumentTypeError):
            cli.positive_int("0")


class MainOutputTests(unittest.TestCase):
    def test_version_flag_and_command_share_output(self) -> None:
        for argv in (["--version"], ["version"]):
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = cli.main(argv)
            self.assertEqual(rc, 0)
            self.assertIn(VERSION, out.getvalue())

    def test_missing_command_is_usage_error(self) -> None:
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            rc = cli.main([])
        self.assertEqual(rc, EXIT_USAGE)
        self.assertIn("command is required", err.getvalue())

    def test_json_error_goes_to_stderr_not_stdout(self) -> None:
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            cli.print_error("bad thing", True, {"hint": "try again"}, exit_code=EXIT_USAGE)
        self.assertEqual(out.getvalue(), "")
        payload = json.loads(err.getvalue())
        self.assertEqual(payload["error"], "bad thing")
        self.assertEqual(payload["exit_code"], EXIT_USAGE)
        self.assertEqual(payload["hint"], "try again")

    def test_json_parse_error_uses_env_flag(self) -> None:
        err = io.StringIO()
        with patch.dict(os.environ, {"FH_JSON": "1"}), contextlib.redirect_stderr(err), contextlib.redirect_stdout(io.StringIO()):
            rc = cli.main(["delegate", "--timeout", "inf", "hi"])
        self.assertEqual(rc, EXIT_USAGE)
        payload = json.loads(err.getvalue())
        self.assertEqual(payload["exit_code"], EXIT_USAGE)


class StdinHelperTests(unittest.TestCase):
    def test_read_prompt_reads_stdin_and_strips_final_newline(self) -> None:
        with patch("sys.stdin", io.StringIO("hello\n")):
            self.assertEqual(cli.read_prompt("-"), "hello")
        with patch("sys.stdin", io.StringIO("  \n")):
            with self.assertRaises(cli.UsageError):
                cli.read_prompt("-")

    def test_read_prompt_rejects_blank_argument(self) -> None:
        with self.assertRaises(cli.UsageError):
            cli.read_prompt("   ")


class ServiceCommandTests(unittest.IsolatedAsyncioTestCase):
    async def test_service_stop_human_output_branches_on_result(self) -> None:
        args = argparse.Namespace()
        with patch.object(cli, "is_service_up", AsyncMock(return_value=True)), patch.object(
            cli, "_stop_service_daemon", AsyncMock(return_value=False)
        ):
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = await cli.cmd_service_stop(args, False)
            self.assertEqual(rc, EXIT_UNAVAILABLE)
            self.assertIn("did not stop", out.getvalue())
        with patch.object(cli, "is_service_up", AsyncMock(return_value=True)), patch.object(
            cli, "_stop_service_daemon", AsyncMock(return_value=True)
        ):
            out = io.StringIO()
            with contextlib.redirect_stdout(out):
                rc = await cli.cmd_service_stop(args, False)
            self.assertEqual(rc, 0)
            self.assertIn("service: stopped", out.getvalue())

    async def test_web_json_omits_bare_token(self) -> None:
        args = argparse.Namespace()
        info = {"web": {"running": True, "host": "127.0.0.1", "port": 8787}}
        out = io.StringIO()
        with patch.object(cli, "rpc_call", AsyncMock(return_value=info)), patch(
            "freehive.web.load_or_create_token", return_value="secret-token"
        ), patch("freehive.web.build_web_url", return_value="http://127.0.0.1:8787/"):
            with contextlib.redirect_stdout(out):
                rc = await cli.cmd_web(args, True)
        self.assertEqual(rc, 0)
        payload = json.loads(out.getvalue())
        self.assertNotIn("token", payload)
        self.assertEqual(payload["url"], "http://127.0.0.1:8787/")


if __name__ == "__main__":
    unittest.main()
