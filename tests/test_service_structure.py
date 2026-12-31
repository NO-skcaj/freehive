"""Call-graph guards for the service plan runners."""

from __future__ import annotations

import ast
import inspect
import unittest

from freehive.service import Service


class ServiceStructureTests(unittest.TestCase):
    def test_legacy_plan_helpers_removed(self) -> None:
        for name in (
            "_extract_project_plan",
            "_extract_project_plan_legacy",
            "_run_project_plan_legacy",
            "_run_plan_tasks_legacy",
        ):
            self.assertFalse(hasattr(Service, name), name)

    def test_only_resume_calls_run_plan_tasks(self) -> None:
        tree = ast.parse(inspect.getsource(Service))
        callers: set[str] = set()
        for node in ast.walk(tree):
            if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                continue
            for child in ast.walk(node):
                if isinstance(child, ast.Call) and isinstance(child.func, ast.Attribute):
                    if child.func.attr == "_run_plan_tasks":
                        callers.add(node.name)
        # Planning stops for approval; only the approved/resumed plan runs tasks.
        self.assertEqual(callers, {"_resume_project_plan"})


if __name__ == "__main__":
    unittest.main()
