"""Tests for review-agent restart directives and feedback application."""

from __future__ import annotations

import copy
import unittest

from freehive.review_restart import (
    DEFAULT_MAX_RESTARTS,
    MAX_FEEDBACK_CHARS,
    MAX_FEEDBACK_HISTORY,
    MAX_PENDING_FEEDBACK,
    apply_review_feedback,
    clean_feedback,
    feedback_for_prompt,
    prepare_review_restarts,
    restart_closure,
)


def make_tasks() -> list[dict]:
    return [
        {
            "id": "task_1",
            "title": "Root",
            "prompt": "root prompt",
            "requirements": ["root requirement"],
            "tests": [{"name": "root", "command": "true"}],
            "role": "coder",
            "files": ["root.py"],
            "file_mode": "write",
            "depends_on": [],
            "status": "succeeded",
            "review_feedback": [],
            "review_feedback_history": [],
            "review_restarts": 0,
        },
        {
            "id": "task_2",
            "title": "Branch A",
            "prompt": "branch a prompt",
            "requirements": ["branch a requirement"],
            "tests": [{"name": "a", "command": "true"}],
            "role": "coder",
            "files": ["a.py"],
            "file_mode": "write",
            "depends_on": ["task_1"],
            "status": "succeeded",
            "review_feedback": [],
            "review_feedback_history": [],
            "review_restarts": 0,
        },
        {
            "id": "task_3",
            "title": "Branch B",
            "prompt": "branch b prompt",
            "requirements": ["branch b requirement"],
            "tests": [{"name": "b", "command": "true"}],
            "role": "coder",
            "files": ["b.py"],
            "file_mode": "write",
            "depends_on": ["task_1"],
            "status": "succeeded",
            "review_feedback": [],
            "review_feedback_history": [],
            "review_restarts": 0,
        },
        {
            "id": "task_4",
            "title": "Leaf A",
            "prompt": "leaf a prompt",
            "requirements": ["leaf a requirement"],
            "tests": [{"name": "la", "command": "true"}],
            "role": "coder",
            "files": ["leaf_a.py"],
            "file_mode": "write",
            "depends_on": ["task_2"],
            "status": "succeeded",
            "review_feedback": [],
            "review_feedback_history": [],
            "review_restarts": 0,
        },
        {
            "id": "task_5",
            "title": "Leaf B",
            "prompt": "leaf b prompt",
            "requirements": ["leaf b requirement"],
            "tests": [{"name": "lb", "command": "true"}],
            "role": "coder",
            "files": ["leaf_b.py"],
            "file_mode": "write",
            "depends_on": ["task_3"],
            "status": "succeeded",
            "review_feedback": [],
            "review_feedback_history": [],
            "review_restarts": 0,
        },
        {
            "id": "task_6",
            "title": "Independent",
            "prompt": "independent prompt",
            "requirements": ["independent requirement"],
            "tests": [{"name": "ind", "command": "true"}],
            "role": "coder",
            "files": ["ind.py"],
            "file_mode": "write",
            "depends_on": [],
            "status": "succeeded",
            "review_feedback": [],
            "review_feedback_history": [],
            "review_restarts": 0,
        },
    ]


class ClosureTests(unittest.TestCase):
    def test_restart_closure_with_dependents(self) -> None:
        tasks = make_tasks()
        self.assertEqual(restart_closure(tasks, "task_2", True), ["task_2", "task_4"])
        self.assertEqual(restart_closure(tasks, "task_2"), ["task_2", "task_4"])
        self.assertEqual(restart_closure(tasks, "task_4", True), ["task_4"])
        self.assertEqual(restart_closure(tasks, "task_6", True), ["task_6"])

    def test_restart_root_includes_branch_and_excludes_independent(self) -> None:
        tasks = make_tasks()
        self.assertEqual(
            restart_closure(tasks, "task_1", True),
            ["task_1", "task_2", "task_3", "task_4", "task_5"],
        )

    def test_restart_closure_without_dependents(self) -> None:
        tasks = make_tasks()
        self.assertEqual(restart_closure(tasks, "task_2", False), ["task_2"])
        self.assertEqual(restart_closure(tasks, "task_1", False), ["task_1"])

    def test_unknown_target_returns_empty(self) -> None:
        tasks = make_tasks()
        self.assertEqual(restart_closure(tasks, "missing", True), [])
        self.assertEqual(restart_closure(tasks, "missing", False), [])

    def test_clean_feedback_collapses_and_truncates(self) -> None:
        self.assertEqual(clean_feedback("  fix\n\tthis   now  "), "fix this now")
        long_text = "x" * (MAX_FEEDBACK_CHARS + 50)
        cleaned = clean_feedback(long_text)
        self.assertLessEqual(len(cleaned), MAX_FEEDBACK_CHARS)
        self.assertTrue(cleaned.endswith("\u2026"))
        with self.assertRaises(ValueError):
            clean_feedback("   \n\t ")
        with self.assertRaises(ValueError):
            clean_feedback(None)
        with self.assertRaises(ValueError):
            clean_feedback(123)

    def test_rejects_unknown_task_and_empty_feedback(self) -> None:
        tasks = make_tasks()
        result = prepare_review_restarts(
            tasks,
            [
                {"task": "missing", "feedback": "fix it"},
                {"task": "task_2", "feedback": "   "},
                {"task": "task_2", "feedback": 42},
                {"task": "task_2", "feedback": "valid", "dependents": "yes"},
                {"task": "task_2", "feedback": "valid", "dependents": False},
            ],
        )
        self.assertEqual(
            result["accepted"],
            [{"task": "task_2", "feedback": "valid", "dependents": False}],
        )
        self.assertEqual(result["targets"], ["task_2"])
        self.assertEqual(result["feedback"], {"task_2": ["valid"]})
        self.assertEqual(len(result["rejected"]), 4)
        self.assertTrue(all(item["reason"] for item in result["rejected"]))
        self.assertEqual(result["rejected"][0]["task"], "missing")

    def test_non_list_restarts_is_rejected(self) -> None:
        tasks = make_tasks()
        result = prepare_review_restarts(tasks, {"task": "task_2", "feedback": "x"})
        self.assertEqual(result["accepted"], [])
        self.assertEqual(result["targets"], [])
        self.assertEqual(result["rejected"], [{"task": "", "reason": "restarts must be a list"}])

    def test_restart_limit_rejects_fourth_directive(self) -> None:
        tasks = make_tasks()
        directives = [
            {"task": "task_2", "feedback": f"fix {index}"} for index in range(4)
        ]
        result = prepare_review_restarts(tasks, directives)
        self.assertEqual(len(result["accepted"]), DEFAULT_MAX_RESTARTS)
        self.assertEqual(len(result["rejected"]), 1)
        self.assertEqual(result["rejected"][0]["task"], "task_2")
        self.assertEqual(result["rejected"][0]["reason"], "restart limit reached")

    def test_existing_restart_count_counts_toward_limit(self) -> None:
        tasks = make_tasks()
        tasks[1]["review_restarts"] = 3
        result = prepare_review_restarts(
            tasks, [{"task": "task_2", "feedback": "try again"}]
        )
        self.assertEqual(result["accepted"], [])
        self.assertEqual(result["rejected"], [{"task": "task_2", "reason": "restart limit reached"}])

    def test_multiple_directives_union_targets_and_merge_feedback(self) -> None:
        tasks = make_tasks()
        result = prepare_review_restarts(
            tasks,
            [
                {"task": "task_2", "feedback": "first pass", "dependents": True},
                {"task": "task_2", "task_id": "task_2", "feedback": "second pass", "dependents": False},
                {"task": "task_5", "feedback": "fix leaf b"},
            ],
        )
        self.assertEqual(len(result["accepted"]), 3)
        self.assertEqual(result["rejected"], [])
        self.assertEqual(
            result["targets"],
            ["task_2", "task_4", "task_5"],
        )
        self.assertEqual(
            result["feedback"],
            {"task_2": ["first pass", "second pass"], "task_5": ["fix leaf b"]},
        )

    def test_prepare_review_restarts_does_not_mutate_tasks(self) -> None:
        tasks = make_tasks()
        before = copy.deepcopy(tasks)
        prepare_review_restarts(
            tasks,
            [{"task": "task_1", "feedback": "redo root"}],
        )
        self.assertEqual(tasks, before)


class FeedbackTests(unittest.TestCase):
    def test_apply_feedback_records_pending_and_history(self) -> None:
        tasks = make_tasks()
        result = apply_review_feedback(
            tasks,
            {"task_2": ["fix the parser", "add a test"]},
            source="reviewer",
        )
        self.assertEqual(result, {"applied": {"task_2": 2}})
        task = {item["id"]: item for item in tasks}["task_2"]
        self.assertEqual(task["review_feedback"], ["fix the parser", "add a test"])
        history = task["review_feedback_history"]
        self.assertEqual(len(history), 2)
        self.assertEqual(history[0]["source"], "reviewer")
        self.assertEqual(history[0]["feedback"], "fix the parser")
        self.assertTrue(history[0]["ts"])
        self.assertEqual(history[1]["feedback"], "add a test")
        self.assertEqual(task["review_restarts"], 2)

    def test_apply_feedback_existing_string_is_converted(self) -> None:
        tasks = make_tasks()
        tasks[1]["review_feedback"] = "older feedback"
        apply_review_feedback(tasks, {"task_2": ["new feedback"]}, count_restart=False)
        self.assertEqual(
            tasks[1]["review_feedback"], ["older feedback", "new feedback"]
        )

    def test_count_restart_flag_and_custom_source(self) -> None:
        tasks = make_tasks()
        before = copy.deepcopy(tasks)
        apply_review_feedback(
            tasks,
            {"task_3": ["one item"]},
            source="human",
            count_restart=False,
        )
        task = tasks[2]
        self.assertEqual(task["review_feedback"], ["one item"])
        self.assertEqual(task["review_feedback_history"][0]["source"], "human")
        self.assertEqual(task["review_restarts"], 0)
        self.assertEqual(before[2]["review_restarts"], 0)

        apply_review_feedback(
            tasks,
            {"task_3": ["two items"]},
            source="human",
            count_restart=True,
        )
        self.assertEqual(task["review_restarts"], 1)

    def test_caps_pending_feedback_and_history_lengths(self) -> None:
        tasks = make_tasks()
        apply_review_feedback(
            tasks,
            {"task_2": [f"pending {index}" for index in range(MAX_PENDING_FEEDBACK + 3)]},
            count_restart=False,
        )
        apply_review_feedback(
            tasks,
            {"task_2": [f"history {index}" for index in range(MAX_FEEDBACK_HISTORY + 5)]},
            count_restart=False,
        )
        task = tasks[1]
        self.assertEqual(len(task["review_feedback"]), MAX_PENDING_FEEDBACK)
        self.assertEqual(task["review_feedback"][-1], f"history {MAX_FEEDBACK_HISTORY + 4}")
        self.assertEqual(len(task["review_feedback_history"]), MAX_FEEDBACK_HISTORY)
        self.assertEqual(
            task["review_feedback_history"][-1]["feedback"],
            f"history {MAX_FEEDBACK_HISTORY + 4}",
        )

    def test_apply_feedback_preserves_protected_fields(self) -> None:
        tasks = make_tasks()
        protected = ("prompt", "requirements", "tests", "role", "files", "file_mode", "depends_on", "title")
        before = {
            task["id"]: {key: copy.deepcopy(task[key]) for key in protected}
            for task in tasks
        }
        apply_review_feedback(tasks, {"task_1": ["adjust behavior"]})
        for task in tasks:
            for key in protected:
                self.assertEqual(task[key], before[task["id"]][key])
        self.assertEqual(tasks[5]["review_feedback"], [])
        self.assertEqual(tasks[5]["review_feedback_history"], [])
        self.assertEqual(tasks[5]["review_restarts"], 0)

    def test_feedback_for_prompt_includes_feedback_and_requirements(self) -> None:
        tasks = make_tasks()
        apply_review_feedback(tasks, {"task_2": ["fix the parser", "add a test"]})
        prompt = feedback_for_prompt(
            tasks[1],
            ["App runs", "Tests pass"],
        )
        self.assertTrue(
            prompt.startswith(
                "Reviewer feedback from the review agent (you MUST address every point):"
            )
        )
        self.assertIn("- fix the parser", prompt)
        self.assertIn("- add a test", prompt)
        self.assertIn("Original plan requirements (must still be met):", prompt)
        self.assertIn("1. App runs", prompt)
        self.assertIn("2. Tests pass", prompt)

    def test_feedback_for_prompt_empty_without_feedback(self) -> None:
        tasks = make_tasks()
        self.assertEqual(feedback_for_prompt(tasks[1], ["App runs"]), "")
        tasks[1]["review_feedback"] = ["  ", ""]
        self.assertEqual(feedback_for_prompt(tasks[1], ["App runs"]), "")
        self.assertEqual(feedback_for_prompt({}, ["App runs"]), "")

    def test_feedback_for_prompt_accepts_string_feedback(self) -> None:
        prompt = feedback_for_prompt(
            {"review_feedback": "single item"}, ["App runs"]
        )
        self.assertIn("- single item", prompt)
        self.assertIn("1. App runs", prompt)


if __name__ == "__main__":
    unittest.main()
