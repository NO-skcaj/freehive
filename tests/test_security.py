"""Security and data-correctness tests for verify, plandoc, metrics and reviews."""

from __future__ import annotations

import asyncio
import os
import tempfile
import unittest
from pathlib import Path

from freehive import plandoc, verify
from freehive.common import scrub_secret_env
from freehive.common import data_dir
from freehive.db import Database
import json
from freehive.metrics import MetricsStore
from freehive.reviews import choose_reviewer_target, is_independent


class ScrubEnvTests(unittest.TestCase):
    def test_removes_api_keys_and_tokens(self) -> None:
        env = {
            "PATH": "/bin",
            "OPENROUTER_API_KEY": "sk-x",
            "AMP_TOKEN": "tok",
            "FH_CONFIG": "/tmp/c.json",
            "AUTHOR": "me",
        }
        cleaned = scrub_secret_env(env)
        self.assertEqual(
            cleaned,
            {"PATH": "/bin", "FH_CONFIG": "/tmp/c.json", "AUTHOR": "me"},
        )


class PlanRecoveryTests(unittest.TestCase):
    def test_startup_recovery_resumes_running_and_fails_planning(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            db = Database(str(Path(tmp) / "freehive.db"))
            try:
                db.create_project("run", str(Path(tmp)), "", "auto", None, 1.0)
                db.create_project("plan", str(Path(tmp)), "", "auto", None, 1.0)
                db.set_project_plan("run", {"status": "running", "tasks": [{"id": "task_1", "status": "running"}]}, 1.0)
                db.set_project_plan("plan", {"status": "planning"}, 1.0)
                resumable, failed = db.recover_stale_plans(2.0, "stopped")
                self.assertEqual([name for name, _plan in resumable], ["run"])
                self.assertEqual(failed, ["plan"])
                saved = db.get_project("plan")
                self.assertIn("failed", json.dumps(saved))
            finally:
                db.close()


class VerifySandboxTests(unittest.TestCase):
    def test_test_command_has_no_shell_expansion_or_secret_env(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp, "echo_args.py")
            script.write_text("import os, sys\nprint(sys.argv[1:])\nprint(os.environ.get('OPENROUTER_API_KEY', 'MISSING'))\n", encoding="utf-8")
            env_backup = os.environ.get("OPENROUTER_API_KEY")
            os.environ["OPENROUTER_API_KEY"] = "sk-secret-value"
            try:
                result = asyncio.run(
                    verify._run_command(
                        tmp,
                        'python3 echo_args.py "$(cat ~/.local/share/freehive/keystore.json)"',
                        10.0,
                    )
                )
            finally:
                if env_backup is None:
                    os.environ.pop("OPENROUTER_API_KEY", None)
                else:
                    os.environ["OPENROUTER_API_KEY"] = env_backup
            self.assertTrue(result["passed"], result)
            self.assertIn("$(cat ~/.local/share/freehive/keystore.json)", result["output"])
            self.assertIn("MISSING", result["output"])
            self.assertNotIn("sk-secret-value", result["output"])
            self.assertNotIn("/home/", result["output"])

    def test_shell_operators_are_not_executed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            result = asyncio.run(verify._run_command(tmp, "echo hi && echo hacked", 10.0))
            self.assertTrue(result["passed"], result)
            self.assertEqual(result["output"].strip(), "hi && echo hacked")

    def test_env_home_scoped_to_workspace(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            result = asyncio.run(
                verify._run_command(
                    tmp,
                    'python3 -c "import os; print(os.environ.get(\'HOME\')); print(os.environ.get(\'FH_PROJECT_DIR\'))"',
                    10.0,
                )
            )
            self.assertTrue(result["passed"], result)
            self.assertIn(os.path.realpath(tmp), result["output"])

    def test_unlinked_requirements_are_uncovered(self) -> None:
        result = asyncio.run(
            verify.run_tests(
                ".",
                [{"name": "one", "command": "true", "requirement": 1}],
                requirements=["first", "second"],
            )
        )
        self.assertFalse(result["passed"])
        self.assertEqual(result["uncovered_requirements"], [2])


class PlanDocTests(unittest.TestCase):
    def test_missing_explicit_dependency_does_not_bind_to_first_task(self) -> None:
        existing = [
            {"id": "task_1", "title": "A"},
            {"id": "task_2", "title": "B"},
        ]
        raw = [
            {"id": "renamed", "title": "A"},
            {"title": "B", "depends_on": ["task_1"]},
        ]
        with self.assertRaises(ValueError):
            plandoc.normalize_manual_tasks(raw, existing=existing)

    def test_numeric_dependency_still_resolves_by_index(self) -> None:
        tasks = plandoc.normalize_manual_tasks(
            [
                {"title": "A"},
                {"title": "B", "depends_on": ["1"]},
            ]
        )
        self.assertEqual(tasks[1]["depends_on"], ["task_1"])

    def test_runtime_keys_survive_manual_edit(self) -> None:
        existing = [
            {
                "id": "task_1",
                "title": "A",
                "prompt": "a",
                "review_feedback": ["fix it"],
                "review_restarts": 2,
                "continuation": {"state_file": "/tmp/x"},
                "verification": {"passed": False},
            }
        ]
        tasks = plandoc.normalize_manual_tasks(
            [{"id": "task_1", "title": "A edited", "prompt": "a"}], existing=existing
        )
        self.assertEqual(tasks[0]["review_feedback"], ["fix it"])
        self.assertEqual(tasks[0]["review_restarts"], 2)
        self.assertEqual(tasks[0]["continuation"], {"state_file": "/tmp/x"})
        self.assertEqual(tasks[0]["verification"], {"passed": False})
        self.assertEqual(tasks[0]["status"], "pending")


class ReviewStoreTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self._old = os.environ.get("FH_DATA_DIR")
        os.environ["FH_DATA_DIR"] = self._tmp.name
        self.db = Database(str(data_dir() / "freehive.db"))
        self.store = MetricsStore(self.db)
        self.addCleanup(self._cleanup)

    def _cleanup(self) -> None:
        self.db.close()
        if self._old is None:
            os.environ.pop("FH_DATA_DIR", None)
        else:
            os.environ["FH_DATA_DIR"] = self._old
        self._tmp.cleanup()

    def test_invalid_scores_do_not_complete_review(self) -> None:
        review = self.store.create_review(project="p", task_id="t1")
        for bad in (0, 6, True, "4", 2.5):
            row = self.store.finish_review(review["id"], correctness=bad)
            self.assertEqual(row["status"], "pending", bad)
        row = self.store.finish_review(review["id"], overall=0.5, status="completed")
        self.assertEqual(row["status"], "pending")

    def test_overall_is_recomputed_and_error_cleared(self) -> None:
        review = self.store.create_review(project="p", task_id="t1")
        row = self.store.finish_review(
            review["id"],
            correctness=5,
            completeness=4,
            instruction_following=5,
            overall=1.0,
            verdict="PASS",
            summary="ok",
            issues=[],
            status="completed",
        )
        self.assertEqual(row["status"], "completed")
        self.assertEqual(row["overall"], 4.7)
        self.assertEqual(row["verdict"], "pass")
        self.assertIsNone(row["error"])
        # Completed reviews cannot change again.
        again = self.store.finish_review(review["id"], status="failed", error="late error")
        self.assertEqual(again["status"], "completed")
        self.assertIsNone(again["error"])

    def test_invalid_transition_status_raises(self) -> None:
        review = self.store.create_review(project="p", task_id="t1")
        with self.assertRaises(ValueError):
            self.store.finish_review(review["id"], status="running")


class ReviewerIndependenceTests(unittest.TestCase):
    def test_is_independent(self) -> None:
        self.assertFalse(is_independent("p", "m", None, "p", "m", None))
        self.assertTrue(is_independent("p", "m", None, "p", "other", None))
        self.assertTrue(is_independent("p", "m", None, "other", "m", None))
        self.assertTrue(is_independent("p", "m", "a", "p", "m", "b"))

    def test_choose_reviewer_target_prefers_different_provider_and_model(self) -> None:
        targets = [
            {"provider": "p", "model": "m", "account": "a"},
            {"provider": "p", "model": "m2", "account": "a"},
            {"provider": "q", "model": "x", "account": "a"},
        ]
        picked = choose_reviewer_target(targets, "p", "m", "a")
        self.assertEqual(picked["provider"], "q")
        self.assertIsNone(choose_reviewer_target([], "p", "m"))


if __name__ == "__main__":
    unittest.main()
