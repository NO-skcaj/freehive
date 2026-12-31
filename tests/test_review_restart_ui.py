"""Tests for reviewer feedback and restart-with-feedback in the dashboard."""

from __future__ import annotations

import unittest

from pathlib import Path

from freehive.webui import INDEX_HTML

APP_JS = (Path(__file__).resolve().parent.parent / "freehive" / "static" / "app.js").read_text(encoding="utf-8")
INDEX_HTML = INDEX_HTML + "\n" + APP_JS


class FeedbackControlTests(unittest.TestCase):
    def test_feedback_controls_exist(self) -> None:
        self.assertIn("restartProjectTaskWithFeedback", INDEX_HTML)
        self.assertIn("Reviewer feedback", INDEX_HTML)
        self.assertIn("review_feedback", INDEX_HTML)
        self.assertIn("review_restarts", INDEX_HTML)
        self.assertIn("Restart + feedback", INDEX_HTML)
        self.assertIn("feedback: feedback.trim()", INDEX_HTML)
        self.assertIn("/tasks/restart", INDEX_HTML)
        self.assertIn("esc(", INDEX_HTML)
        self.assertIn("shellTestCommands", INDEX_HTML)
        self.assertIn("plan-shell-tests", INDEX_HTML)


class ExistingControlsTests(unittest.TestCase):
    def test_existing_controls_remain(self) -> None:
        self.assertIn("restartProjectTask(", INDEX_HTML)
        self.assertIn("restartProjectFailedTasks", INDEX_HTML)
        self.assertIn("restartAllProjectTasks", INDEX_HTML)
        self.assertIn("cancelProjectTask", INDEX_HTML)
        self.assertIn("/tasks/restart", INDEX_HTML)

    def test_retry_failed_button_shows_on_failed_plan(self) -> None:
        self.assertIn("const failed = status === 'failed';", INDEX_HTML)
        self.assertIn("if (!busy && (!canEdit || failed)) {", INDEX_HTML)


if __name__ == "__main__":
    unittest.main()
