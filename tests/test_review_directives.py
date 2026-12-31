"""Tests for review prompt plan context and restart directives."""

from __future__ import annotations

import json
import unittest

from freehive import reviews
from freehive.reviews import (
    MAX_FEEDBACK_CHARS,
    MAX_RESTARTS,
    ReviewParseError,
    ReviewValidationError,
    build_review_messages,
    build_review_prompt,
    format_task_tree,
    parse_review_response,
)


def _review_payload(**overrides):
    payload = {
        "correctness": 4,
        "completeness": 4,
        "instruction_following": 4,
        "verdict": "pass",
        "summary": "Looks good",
        "issues": [],
    }
    payload.update(overrides)
    return json.dumps(payload)


class PromptTreeTests(unittest.TestCase):
    def test_prompt_includes_plan_requirements_document_tree_and_restarts(self) -> None:
        tasks = [
            {
                "id": "task_1",
                "status": "succeeded",
                "role": "coder",
                "title": "Write app",
                "depends_on": [],
                "requirements": ["app.py exists", "prints hi"],
            },
            {
                "id": "task_2",
                "status": "pending",
                "role": "tester",
                "title": "Test app",
                "depends_on": ["task_1"],
                "requirements": ["tests pass"],
            },
        ]
        prompt = build_review_prompt(
            "Build the greeting app",
            "Write app",
            "Write app.py",
            "I wrote app.py",
            changed_files=["app.py"],
            attempt_info={"attempt": 1},
            plan_requirements=["App prints hi", "Tests pass"],
            plan_document="# Plan\n\nDetailed markdown plan body.",
            tasks=tasks,
            boundary="TEST_BOUNDARY",
        )
        self.assertIn("App prints hi", prompt)
        self.assertIn("Detailed markdown plan body.", prompt)
        self.assertIn(
            "- task_1 [succeeded] (coder) Write app | depends_on: none "
            "| requirements: app.py exists; prints hi",
            prompt,
        )
        self.assertIn(
            "- task_2 [pending] (tester) Test app | depends_on: task_1 "
            "| requirements: tests pass",
            prompt,
        )
        self.assertIn("restarts", prompt)
        self.assertIn("restart any task", prompt)
        self.assertIn('"restarts"', reviews.REVIEW_SYSTEM_PROMPT)
        self.assertIn("restart any task", reviews.REVIEW_SYSTEM_PROMPT)
        self.assertIn("dependents", reviews.REVIEW_SYSTEM_PROMPT)

    def test_messages_forward_plan_context(self) -> None:
        messages = build_review_messages(
            "Goal",
            "Title",
            "Prompt",
            "Answer",
            plan_requirements=["Req A"],
            plan_document="Doc B",
            tasks=[{"id": "task_9", "title": "Nine"}],
            boundary="TOKEN_X",
        )
        user = messages[1]["content"]
        self.assertIn("Req A", user)
        self.assertIn("Doc B", user)
        self.assertIn("task_9", user)

    def test_format_task_tree_empty_and_defaults(self) -> None:
        self.assertEqual(format_task_tree([]), "(no tasks)")
        self.assertEqual(format_task_tree(None), "(no tasks)")
        self.assertEqual(format_task_tree("nope"), "(no tasks)")
        tree = format_task_tree([{}])
        self.assertEqual(
            tree,
            "- task_1 [pending] (general)  | depends_on: none | requirements: none",
        )


class RestartParsingTests(unittest.TestCase):
    def test_restarts_default_and_explicit_dependents(self) -> None:
        result = parse_review_response(
            _review_payload(
                restarts=[
                    {"task": " task_1 ", "feedback": "  Fix   the   output  "},
                    {"task": "task_2", "feedback": "Add tests", "dependents": False},
                ]
            )
        )
        self.assertEqual(
            result["restarts"],
            [
                {"task": "task_1", "feedback": "Fix the output", "dependents": True},
                {"task": "task_2", "feedback": "Add tests", "dependents": False},
            ],
        )
        self.assertEqual(result["overall"], 4.0)

    def test_old_response_without_restarts_is_valid(self) -> None:
        result = parse_review_response(_review_payload())
        self.assertEqual(result["restarts"], [])
        null_result = parse_review_response(_review_payload(restarts=None))
        self.assertEqual(null_result["restarts"], [])

    def test_long_feedback_is_truncated(self) -> None:
        long_feedback = "x" * (MAX_FEEDBACK_CHARS + 500)
        result = parse_review_response(
            _review_payload(restarts=[{"task": "task_1", "feedback": long_feedback}])
        )
        feedback = result["restarts"][0]["feedback"]
        self.assertLessEqual(len(feedback), MAX_FEEDBACK_CHARS)
        self.assertTrue(feedback.endswith("…"))

    def test_invalid_restarts_raise_validation_error(self) -> None:
        bad_payloads = [
            {"restarts": "task_1"},
            {"restarts": ["task_1"]},
            {"restarts": [{"task": "task_1", "feedback": ""}]},
            {"restarts": [{"task": "", "feedback": "Fix it"}]},
            {"restarts": [{"feedback": "Fix it"}]},
            {"restarts": [{"task": "task_1", "feedback": "   "}]},
            {"restarts": [{"task": "task_1"}]},
            {"restarts": [{"task": "task_1", "feedback": "Fix", "dependents": "yes"}]},
            {"restarts": [{"task": "task_1", "feedback": "Fix", "dependents": 1}]},
            {
                "restarts": [
                    {"task": f"task_{i}", "feedback": "Fix it"}
                    for i in range(MAX_RESTARTS + 1)
                ]
            },
        ]
        for payload in bad_payloads:
            data = json.loads(_review_payload(**payload))
            with self.assertRaises(ReviewValidationError, msg=payload):
                reviews.validate_review(data)

    def test_existing_score_validation_still_works(self) -> None:
        bad_payloads = [
            {"correctness": 0},
            {"completeness": 6},
            {"instruction_following": True},
            {"correctness": "4"},
            {"verdict": "maybe"},
            {"summary": "  "},
            {"issues": "none"},
            {"issues": [1]},
        ]
        for payload in bad_payloads:
            text = _review_payload(**payload)
            with self.assertRaises(ReviewValidationError, msg=payload):
                parse_review_response(text)
        with self.assertRaises(ReviewParseError):
            parse_review_response("not json")


if __name__ == "__main__":
    unittest.main()
