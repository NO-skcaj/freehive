"""Tests for strict plan/task requirements and verification."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

from freehive import plandoc, verify
from freehive.common import EXIT_USAGE
from freehive.service import RpcError, Service, project_plan_system_prompt


class VerifyNormalizationTests(unittest.TestCase):
    def test_plan_prompt_requires_requirements_and_tests(self) -> None:
        prompt = project_plan_system_prompt(4, 12)
        self.assertIn("requirements", prompt)
        self.assertIn("tests", prompt)
        self.assertIn("3 times in a row", prompt)
        self.assertIn("restart", prompt)
        self.assertIn('"document"', prompt)
        self.assertIn("detailed markdown plan document", prompt)

    def test_extracts_plan_and_task_requirements_and_tests(self) -> None:
        answer = (
            '{"summary": "Build app", "requirements": ["App runs", "App prints hi"], '
            '"tests": [{"name": "run", "command": "python3 app.py", "requirement": 1}, '
            '{"name": "hi", "command": "python3 app.py | grep hi", "requirement": 2}], '
            '"tasks": [{"title": "Write app", "prompt": "write app.py", "role": "coder", '
            '"fileMode": "write", "files": ["app.py"], '
            '"requirements": ["app.py exists", "prints hi"], '
            '"tests": [{"name": "exists", "command": "test -f app.py", "requirement": 1}, '
            '{"name": "runs", "command": "python3 app.py", "requirement": "R2"}]}]}'
        )
        summary, requirements, tests, tasks = Service._extract_project_plan_full(answer)
        self.assertEqual(summary, "Build app")
        self.assertEqual(requirements, ["App runs", "App prints hi"])
        self.assertEqual(len(tests), 2)
        self.assertEqual(tests[0]["requirement"], 1)
        self.assertEqual(tests[1]["requirement"], 2)
        self.assertEqual(len(tasks), 1)
        task = tasks[0]
        self.assertEqual(task["requirements"], ["app.py exists", "prints hi"])
        self.assertEqual([test["name"] for test in task["tests"]], ["exists", "runs"])
        self.assertEqual([test["requirement"] for test in task["tests"]], [1, 2])
        self.assertEqual(task["tests"][1]["type"], "command")
        self.assertEqual(task["test_failures"], 0)

    def test_missing_task_tests_get_strict_answer_fallback(self) -> None:
        answer = '{"summary": "Old plan", "tasks": [{"title": "Do it", "prompt": "DO"}]}'
        _summary, _requirements, _tests, tasks = Service._extract_project_plan_full(answer)
        self.assertEqual(len(tasks), 1)
        self.assertTrue(tasks[0]["requirements"])
        self.assertEqual(tasks[0]["tests"][0]["type"], "answer")

    def test_answer_test_requires_a_result(self) -> None:
        result = asyncio.run(
            verify.run_tests(
                ".",
                [{"name": "answer complete", "type": "answer"}],
                requirements=["Return an answer"],
                answer="done",
            )
        )
        self.assertTrue(result["passed"])
        empty = asyncio.run(
            verify.run_tests(
                ".",
                [{"name": "answer complete", "type": "answer"}],
                requirements=["Return an answer"],
                answer="",
            )
        )
        self.assertFalse(empty["passed"])
        self.assertEqual(empty["failed"], 1)

    def test_requirement_without_test_fails(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            result = asyncio.run(
                verify.run_tests(
                    tmp,
                    [
                        {"name": "one", "command": "true", "requirement": 1},
                        {"name": "two", "command": "true", "requirement": 1},
                    ],
                    requirements=["first", "second"],
                )
            )
        self.assertFalse(result["passed"])
        self.assertEqual(result["uncovered_requirements"], [2])
        self.assertIn("without a test", result["error"])

    def test_shell_commands_run_in_workspace_and_fail_on_nonzero(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            Path(tmp, "hello.txt").write_text("hi", encoding="utf-8")
            passed = asyncio.run(
                verify.run_tests(
                    tmp,
                    [
                        {"name": "exists", "command": "test -f hello.txt", "requirement": 1},
                        {"name": "content", "command": "grep -q hi hello.txt", "requirement": 2},
                    ],
                    requirements=["file exists", "file says hi"],
                )
            )
            self.assertTrue(passed["passed"], passed)
            failed = asyncio.run(
                verify.run_tests(
                    tmp,
                    [{"name": "missing", "command": "test -f missing.txt", "requirement": 1}],
                    requirements=["missing file exists"],
                )
            )
            self.assertFalse(failed["passed"])
            self.assertEqual(failed["failed"], 1)
            self.assertRegex(failed["error"], r"1 test\(s\) failed")

    def test_task_prompt_includes_requirements_and_tests(self) -> None:
        prompt = verify.task_prompt(
            "Write the greeting",
            ["hello.txt exists"],
            [{"name": "check", "type": "command", "command": "test -f hello.txt", "requirement": 1}],
        )
        self.assertIn("Write the greeting", prompt)
        self.assertIn("hello.txt exists", prompt)
        self.assertIn("test -f hello.txt", prompt)

    def test_complete_reset_clears_context_and_counters(self) -> None:
        task = {
            "id": "task_1",
            "attempt": 2,
            "status": "running",
            "continuation": {"state_file": "/tmp/none.json"},
            "verification": {"passed": False},
            "test_failures": 2,
            "test_restarts": 2,
            "answer": "old",
            "provider": "groq",
            "restarts": 4,
        }
        Service._reset_plan_task(task, complete=True)
        self.assertEqual(task["attempt"], 3)
        self.assertEqual(task["status"], "pending")
        self.assertNotIn("continuation", task)
        self.assertNotIn("answer", task)
        self.assertEqual(task["test_failures"], 2)
        self.assertEqual(task["verification"], {"passed": False})
        fresh = dict(task, verification={"passed": True}, test_failures=0, test_restarts=0)
        Service._reset_plan_task(fresh, complete=True, fresh_counters=True)
        self.assertNotIn("verification", fresh)
        self.assertNotIn("test_failures", fresh)
        self.assertNotIn("test_restarts", fresh)

    def test_manual_reset_keeps_continuation(self) -> None:
        task = {
            "id": "task_1",
            "attempt": 0,
            "status": "failed",
            "continuation": {"error": "prior"},
            "restarts": 3,
        }
        Service._reset_plan_task(task)
        self.assertEqual(task["status"], "pending")
        self.assertEqual(task["attempt"], 1)
        self.assertEqual(task["continuation"], {"error": "prior"})
        self.assertNotIn("restarts", task)

    def test_dependency_and_dependent_closures(self) -> None:
        tasks = [
            {"id": "task_1", "depends_on": []},
            {"id": "task_2", "depends_on": ["task_1"]},
            {"id": "task_3", "depends_on": ["task_2"]},
            {"id": "task_4", "depends_on": []},
        ]
        self.assertEqual(
            Service._plan_dependency_ids(tasks, {"task_3"}),
            {"task_1", "task_2", "task_3"},
        )
        self.assertEqual(
            Service._plan_dependent_ids(tasks, {"task_1"}),
            {"task_1", "task_2", "task_3"},
        )


class _FakeDb:
    def __init__(self, project: dict, workers: list[dict]) -> None:
        self.project = project
        self.workers = workers
        self.saved: dict | None = None

    def get_project(self, name: str):
        return self.project if name == self.project["name"] else None

    def list_project_agents(self, name: str):
        return list(self.workers)

    def set_project_plan(self, name: str, plan: dict, ts: float) -> None:
        self.saved = plan
        self.project["plan"] = json.dumps(plan, default=str)

    def get_notification(self, nid: str):
        return None

    def create_notification(self, *args):
        return None


class PlanTaskVerificationFlowTests(unittest.IsolatedAsyncioTestCase):
    async def test_task_test_failure_restarts_and_three_failures_reset_dependencies(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            workspace = Path(tmp, "workspace")
            workspace.mkdir()
            data_dir = Path(tmp, "data")
            data_dir.mkdir()
            worker = {
                "name": "worker-1",
                "agent": "freehive",
                "role": "coder",
                "provider": "omp",
                "model": None,
            }
            project = {"name": "demo", "directory": str(workspace), "orchestrator": "freebuff"}
            db = _FakeDb(project, [worker])
            plan = {
                "status": "running",
                "goal": "demo",
                "requirements": ["dep and out files exist"],
                "tests": [
                    {
                        "name": "final files",
                        "type": "command",
                        "command": "test -f out.txt",
                        "timeout": 30,
                        "requirement": 1,
                    }
                ],
                "test_failures": 0,
                "test_restarts": 0,
                "verification": None,
                "tasks": [
                    {
                        "id": "task_1",
                        "title": "Dependency",
                        "prompt": "DEP",
                        "role": "coder",
                        "status": "pending",
                        "files": ["dep.txt"],
                        "file_mode": "write",
                        "read_only": False,
                        "depends_on": [],
                        "requirements": ["dep.txt exists"],
                        "tests": [
                            {
                                "name": "dep exists",
                                "type": "command",
                                "command": "test -f dep.txt",
                                "timeout": 30,
                                "requirement": 1,
                            }
                        ],
                        "test_failures": 0,
                        "test_restarts": 0,
                    },
                    {
                        "id": "task_2",
                        "title": "Main task",
                        "prompt": "MAIN",
                        "role": "coder",
                        "status": "pending",
                        "files": ["out.txt"],
                        "file_mode": "write",
                        "read_only": False,
                        "depends_on": ["task_1"],
                        "requirements": ["out.txt has value 4"],
                        "tests": [
                            {
                                "name": "out ready",
                                "type": "command",
                                "command": "python3 -c \"import pathlib,sys; sys.exit(0 if pathlib.Path('out.txt').read_text().strip() == '4' else 1)\"",
                                "timeout": 30,
                                "requirement": 1,
                            }
                        ],
                        "test_failures": 0,
                        "test_restarts": 0,
                    },
                ],
                "max_parallel": None,
                "error": None,
                "hint": None,
                "plan_path": None,
                "plan_file": None,
                "swarm": {},
                "orchestrator": {},
                "started_at": None,
                "finished_at": None,
                "elapsed_ms": None,
            }
            counts = {"task_1": 0, "task_2": 0}
            prompts: list[tuple[str, str]] = []
            continuations: list[object] = []

            async def delegate(
                project_arg,
                attempt_worker,
                task,
                on_target=None,
                *,
                prompt=None,
                context_path=None,
            ):
                tid = task["id"]
                counts[tid] += 1
                prompts.append((tid, prompt or ""))
                continuations.append(task.get("continuation"))
                if tid == "task_1":
                    (workspace / "dep.txt").write_text(
                        str(counts[tid]), encoding="utf-8"
                    )
                else:
                    (workspace / "out.txt").write_text(
                        str(counts[tid]), encoding="utf-8"
                    )
                if on_target is not None:
                    on_target({"provider": "omp", "model": "omp", "account": None})
                return {
                    "status": "succeeded",
                    "provider": "omp",
                    "model": "omp",
                    "answer": f"{tid} done",
                    "changed_files": [],
                }

            svc = Service.__new__(Service)
            svc.db = db
            svc.log = logging.getLogger("test.planning")
            svc.plan_active = {}
            svc.plan_wakeups = {}
            svc.plan_states = {}
            svc._delegate_project_task = delegate
            svc._project_task_provider_candidates = lambda project_arg, w, role: [dict(w)]
            svc._task_timeout = lambda: 3600.0

            with mock.patch.dict(
                os.environ, {"FH_DATA_DIR": str(data_dir)}, clear=False
            ):
                await svc._run_plan_tasks(
                    "demo",
                    plan,
                    "demo",
                    time.time(),
                    workers=[worker],
                )

            tasks = {task["id"]: task for task in plan["tasks"]}
            self.assertEqual(plan["status"], "succeeded", plan)
            self.assertTrue(plan["verification"]["passed"], plan["verification"])
            self.assertEqual(counts["task_2"], 4, prompts)
            self.assertEqual(counts["task_1"], 2, prompts)
            self.assertEqual(tasks["task_2"]["status"], "succeeded")
            self.assertEqual(tasks["task_2"]["attempt"], 3)
            self.assertEqual(tasks["task_2"]["test_restarts"], 3)
            self.assertEqual(tasks["task_2"]["restarted_dependencies"], ["task_1"])
            self.assertEqual(tasks["task_1"]["attempt"], 1)
            self.assertEqual(tasks["task_1"]["status"], "succeeded")
            self.assertEqual(tasks["task_2"]["test_failures"], 0)
            for tid, task_prompt in prompts:
                self.assertIn("Requirements (all must be met):", task_prompt)
                self.assertIn("Tests that must pass", task_prompt)
                self.assertNotIn("Continue the work of the previous worker agent", task_prompt)
            self.assertTrue(all(item is None for item in continuations))

    async def test_plan_test_failure_restarts_all_tasks(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            workspace = Path(tmp, "workspace")
            workspace.mkdir()
            data_dir = Path(tmp, "data")
            data_dir.mkdir()
            worker = {
                "name": "worker-1",
                "agent": "freehive",
                "role": "coder",
                "provider": "omp",
                "model": None,
            }
            project = {"name": "demo", "directory": str(workspace), "orchestrator": "freebuff"}
            db = _FakeDb(project, [worker])
            plan = {
                "status": "running",
                "goal": "demo",
                "requirements": ["marker file exists"],
                "tests": [
                    {
                        "name": "marker",
                        "type": "command",
                        "command": "test -f marker.txt",
                        "timeout": 30,
                        "requirement": 1,
                    }
                ],
                "test_failures": 0,
                "test_restarts": 0,
                "verification": None,
                "tasks": [
                    {
                        "id": "task_1",
                        "title": "Write marker",
                        "prompt": "WRITE",
                        "role": "coder",
                        "status": "pending",
                        "files": ["marker.txt"],
                        "file_mode": "write",
                        "read_only": False,
                        "depends_on": [],
                        "requirements": ["done.txt exists"],
                        "tests": [
                            {
                                "name": "done exists",
                                "type": "command",
                                "command": "test -f done.txt",
                                "timeout": 30,
                                "requirement": 1,
                            }
                        ],
                        "test_failures": 0,
                        "test_restarts": 0,
                    }
                ],
                "max_parallel": None,
                "error": None,
                "hint": None,
                "plan_path": None,
                "plan_file": None,
                "swarm": {},
                "orchestrator": {},
                "started_at": None,
                "finished_at": None,
                "elapsed_ms": None,
            }
            calls = 0

            async def delegate(
                project_arg,
                attempt_worker,
                task,
                on_target=None,
                *,
                prompt=None,
                context_path=None,
            ):
                nonlocal calls
                calls += 1
                (workspace / "done.txt").write_text("ok", encoding="utf-8")
                if calls >= 2:
                    (workspace / "marker.txt").write_text("ok", encoding="utf-8")
                if on_target is not None:
                    on_target({"provider": "omp", "model": "omp", "account": None})
                return {
                    "status": "succeeded",
                    "provider": "omp",
                    "model": "omp",
                    "answer": "done",
                    "changed_files": [],
                }

            svc = Service.__new__(Service)
            svc.db = db
            svc.log = logging.getLogger("test.planning")
            svc.plan_active = {}
            svc.plan_wakeups = {}
            svc.plan_states = {}
            svc._delegate_project_task = delegate
            svc._project_task_provider_candidates = lambda project_arg, w, role: [dict(w)]
            svc._task_timeout = lambda: 3600.0

            with mock.patch.dict(
                os.environ, {"FH_DATA_DIR": str(data_dir)}, clear=False
            ):
                await svc._run_plan_tasks(
                    "demo",
                    plan,
                    "demo",
                    time.time(),
                    workers=[worker],
                )

            self.assertEqual(plan["status"], "succeeded", plan)
            self.assertTrue(plan["verification"]["passed"], plan["verification"])
            self.assertEqual(plan["test_restarts"], 1)
            self.assertEqual(plan["test_failures"], 0)
            self.assertEqual(calls, 2)
            self.assertEqual(plan["tasks"][0]["attempt"], 1)


class PlanDocumentTests(unittest.TestCase):
    def test_fallback_document_outlines_request_and_steps(self) -> None:
        tasks = [
            {
                "id": "task_1",
                "title": "Write app",
                "prompt": "write app.py",
                "role": "coder",
                "file_mode": "write",
                "files": ["app.py"],
                "depends_on": [],
                "requirements": ["app.py exists"],
                "tests": [
                    {
                        "name": "exists",
                        "type": "command",
                        "command": "test -f app.py",
                    }
                ],
            },
            {
                "id": "task_2",
                "title": "Test app",
                "prompt": "test app.py",
                "role": "reviewer",
                "depends_on": ["task_1"],
                "requirements": ["app runs"],
                "tests": [{"name": "answer", "type": "answer"}],
            },
        ]
        document = plandoc.fallback_document(
            "Build a hello app",
            "Hello app",
            ["App runs"],
            [{"name": "runs", "type": "command", "command": "python3 app.py"}],
            tasks,
        )
        self.assertIn("# Plan: Hello app", document)
        self.assertIn("## Request", document)
        self.assertIn("Build a hello app", document)
        self.assertIn("1. **Write app**", document)
        self.assertIn("2. **Test app** — reviewer (after task_1)", document)
        self.assertIn("## Verification", document)

    def test_extract_document_uses_ai_document_or_fallback(self) -> None:
        kwargs = dict(
            request="Build it",
            summary="Build",
            requirements=["Works"],
            tests=[{"name": "ok", "type": "tasks"}],
            tasks=[{"id": "task_1", "title": "Do it", "prompt": "DO"}],
        )
        self.assertEqual(
            plandoc.extract_document({"document": "# My plan\n\n## Request\nBuild it"}, **kwargs),
            "# My plan\n\n## Request\nBuild it",
        )
        fallback = plandoc.extract_document({"summary": "Build"}, **kwargs)
        self.assertIn("# Plan: Build", fallback)
        self.assertIn("Do it", fallback)

    def test_normalize_manual_tasks_rewrites_dependencies_and_rejects_cycles(self) -> None:
        existing = [
            {
                "id": "task_1",
                "title": "First",
                "prompt": "ONE",
                "role": "coder",
                "files": ["a.py"],
                "file_mode": "write",
                "depends_on": [],
                "requirements": ["a exists"],
                "tests": [{"name": "a", "type": "command", "command": "test -f a.py"}],
            },
            {
                "id": "task_2",
                "title": "Second",
                "prompt": "TWO",
                "role": "coder",
                "depends_on": ["task_1"],
                "requirements": ["b exists"],
                "tests": [{"name": "b", "type": "command", "command": "test -f b.py"}],
            },
        ]
        tasks = plandoc.normalize_manual_tasks(
            [
                {
                    "id": "task_2",
                    "title": "Second edited",
                    "dependsOn": ["task_1"],
                },
                {"id": "task_1", "title": "First edited", "dependsOn": []},
            ],
            existing=existing,
        )
        self.assertEqual([t["id"] for t in tasks], ["task_2", "task_1"])
        self.assertEqual(tasks[0]["depends_on"], ["task_1"])
        self.assertEqual(tasks[0]["prompt"], "TWO")
        self.assertEqual(tasks[1]["files"], ["a.py"])
        with self.assertRaisesRegex(ValueError, "cycle"):
            plandoc.normalize_manual_tasks(
                [
                    {"id": "task_1", "title": "A", "dependsOn": ["task_2"]},
                    {"id": "task_2", "title": "B", "dependsOn": ["task_1"]},
                ],
                existing=existing,
            )
        with self.assertRaisesRegex(ValueError, "unknown dependency"):
            plandoc.normalize_manual_tasks(
                [{"id": "task_1", "title": "A", "dependsOn": ["task_9"]}],
                existing=existing,
            )

    def test_apply_edits_and_validate_plan(self) -> None:
        plan = {
            "status": "awaiting_approval",
            "request": "Old request",
            "goal": "Old request",
            "document": "# Old",
            "requirements": ["Old requirement"],
            "tests": [{"name": "old", "type": "tasks"}],
            "tasks": [
                {
                    "id": "task_1",
                    "title": "One",
                    "prompt": "ONE",
                    "role": "coder",
                    "status": "succeeded",
                    "attempt": 2,
                    "files": ["a.py"],
                    "file_mode": "write",
                    "depends_on": [],
                    "requirements": ["a exists"],
                    "tests": [{"name": "a", "type": "answer"}],
                }
            ],
        }
        edited = plandoc.apply_plan_edits(
            plan,
            {
                "document": "# New plan\n\n## Request\nNew request",
                "request": "New request",
                "requirements": ["New requirement"],
                "tests": [{"name": "done", "command": "true"}],
                "tasks": [
                    {
                        "id": "task_1",
                        "title": "One edited",
                        "prompt": "ONE edited",
                        "role": "coder",
                        "fileMode": "read",
                        "files": ["a.py"],
                        "dependsOn": [],
                        "requirements": ["a edited"],
                        "tests": [{"name": "a", "command": "test -f a.py"}],
                    }
                ],
            },
        )
        self.assertEqual(edited["document"], "# New plan\n\n## Request\nNew request")
        self.assertEqual(edited["request"], "New request")
        self.assertEqual(edited["goal"], "New request")
        self.assertEqual(edited["requirements"], ["New requirement"])
        self.assertEqual(edited["tasks"][0]["title"], "One edited")
        self.assertEqual(edited["tasks"][0]["file_mode"], "read")
        self.assertEqual(edited["tasks"][0]["status"], "pending")
        approved = plandoc.validate_plan(edited)
        self.assertEqual(approved["tasks"][0]["status"], "pending")
        self.assertNotIn("attempt", approved["tasks"][0])
        with self.assertRaisesRegex(ValueError, "document is required"):
            plandoc.validate_plan({**edited, "document": ""})
        with self.assertRaisesRegex(ValueError, "at least one task"):
            plandoc.validate_plan({**edited, "tasks": []})


class PlanApprovalFlowTests(unittest.IsolatedAsyncioTestCase):
    def _service(self, project: dict, workers: list[dict], orchestrator=None):
        db = _FakeDb(project, workers)
        svc = Service.__new__(Service)
        svc.db = db
        svc.log = logging.getLogger("test.planning")
        svc.cfg = {"swarm_min_agents": 1, "swarm_max_agents": 4}
        svc.plan_active = {}
        svc.plan_wakeups = {}
        svc.plan_states = {}
        svc.plan_tasks = {}
        svc.project_approvals = {}
        if orchestrator is not None:
            svc._call_project_orchestrator = orchestrator
        return svc, db

    async def test_plan_waits_for_approval_then_starts_after_approve(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            workspace = Path(tmp, "workspace")
            workspace.mkdir()
            worker = {
                "name": "worker-1",
                "agent": "freehive",
                "role": "coder",
                "provider": "omp",
                "model": None,
            }
            project = {
                "name": "demo",
                "directory": str(workspace),
                "orchestrator": "freebuff",
                "plan": None,
            }
            answer = json.dumps(
                {
                    "document": "# Plan\n\n## Request\nBuild app\n\n## Steps\n1. Write app",
                    "summary": "Build app",
                    "requirements": ["app exists"],
                    "tests": [{"name": "all", "type": "tasks"}],
                    "tasks": [
                        {
                            "title": "Write app",
                            "prompt": "write app.py",
                            "role": "coder",
                            "fileMode": "write",
                            "files": ["app.py"],
                            "dependsOn": [],
                            "requirements": ["app exists"],
                            "tests": [{"name": "a", "command": "test -f app.py"}],
                        }
                    ],
                }
            )

            async def orch(project_arg, system_prompt, prompt):
                return {
                    "answer": answer,
                    "provider": "freebuff",
                    "model": "test-model",
                    "account": None,
                }

            svc, db = self._service(project, [worker], orch)
            plan = {
                "status": "planning",
                "request": "Build app",
                "goal": "Build app",
                "revisions": 0,
                "updated_at": None,
            }
            await svc._run_project_plan("demo", "Build app", plan)
            self.assertEqual(plan["status"], "awaiting_approval")
            self.assertEqual(plan["document"], "# Plan\n\n## Request\nBuild app\n\n## Steps\n1. Write app")
            self.assertEqual(len(plan["tasks"]), 1)
            self.assertEqual(plan["tasks"][0]["status"], "pending")
            self.assertIs(db.saved, plan)

            resumed = []

            async def fake_resume(project_name, approved_plan, goal, now):
                resumed.append((project_name, approved_plan, goal))

            svc._resume_project_plan = fake_resume
            plan["tasks"][0]["status"] = "succeeded"
            plan["tasks"][0]["attempt"] = 1
            with self.assertRaises(RpcError):
                await svc.rpc_project_plan_approve({"project": "demo"}, None)
            result = await svc.rpc_project_plan_approve(
                {"project": "demo", "reviewed_shell_tests": True}, None
            )
            await asyncio.sleep(0)
            self.assertTrue(result["approved"])
            self.assertEqual(len(resumed), 1)
            approved = resumed[0][1]
            self.assertEqual(approved["request"], "Build app")
            self.assertEqual(approved["status"], "running")
            self.assertTrue(approved["approved_at"])
            self.assertEqual(approved["tasks"][0]["status"], "pending")
            self.assertNotIn("attempt", approved["tasks"][0])

    async def test_update_and_revise_plan(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            workspace = Path(tmp, "workspace")
            workspace.mkdir()
            worker = {
                "name": "worker-1",
                "agent": "freehive",
                "role": "coder",
                "provider": "omp",
                "model": None,
            }
            plan = {
                "status": "awaiting_approval",
                "request": "Build app",
                "goal": "Build app",
                "document": "# Plan\n\n## Request\nBuild app",
                "summary": "Build app",
                "requirements": ["app exists"],
                "tests": [{"name": "all", "type": "tasks"}],
                "tasks": [
                    {
                        "id": "task_1",
                        "title": "Write app",
                        "prompt": "write app.py",
                        "role": "coder",
                        "status": "pending",
                        "files": ["app.py"],
                        "file_mode": "write",
                        "depends_on": [],
                        "requirements": ["app exists"],
                        "tests": [{"name": "a", "type": "command", "command": "test -f app.py"}],
                    }
                ],
                "revisions": 0,
            }
            project = {
                "name": "demo",
                "directory": str(workspace),
                "orchestrator": "freebuff",
                "plan": json.dumps(plan),
            }
            revised_answer = json.dumps(
                {
                    "document": "# Revised plan\n\n## Request\nBuild app\n\n## Steps\n1. Write app v2",
                    "summary": "Revised app",
                    "requirements": ["app works"],
                    "tests": [{"name": "all", "type": "tasks"}],
                    "tasks": [
                        {
                            "title": "Write app v2",
                            "prompt": "write app2.py",
                            "role": "coder",
                            "files": ["app2.py"],
                            "requirements": ["app2 exists"],
                            "tests": [{"name": "a2", "command": "test -f app2.py"}],
                        }
                    ],
                }
            )
            prompts = []

            async def orch(project_arg, system_prompt, prompt):
                prompts.append(prompt)
                return {
                    "answer": revised_answer,
                    "provider": "freebuff",
                    "model": "test-model",
                    "account": None,
                }

            svc, db = self._service(project, [worker], orch)
            updated = await svc.rpc_project_plan_update(
                {
                    "project": "demo",
                    "document": "# Edited\n\n## Request\nBuild app",
                    "request": "Build app v2",
                    "tasks": [
                        {
                            "id": "task_1",
                            "title": "Edited task",
                            "prompt": "edit app",
                            "role": "coder",
                            "dependsOn": [],
                            "requirements": ["app edited"],
                            "tests": [{"name": "a", "command": "test -f app.py"}],
                        }
                    ],
                },
                None,
            )
            self.assertTrue(updated["saved"])
            saved = json.loads(db.project["plan"])
            self.assertEqual(saved["document"], "# Edited\n\n## Request\nBuild app")
            self.assertEqual(saved["request"], "Build app v2")
            self.assertEqual(saved["tasks"][0]["title"], "Edited task")

            bad = await self._assert_invalid_update(svc)
            self.assertIn("cycle", bad)

            started = await svc.rpc_project_plan_revise(
                {"project": "demo", "feedback": "Make the task clearer"}, None
            )
            self.assertTrue(started["revising"])
            task = svc.plan_tasks.get("demo")
            if task is not None:
                await task
            revised = json.loads(db.project["plan"])
            self.assertEqual(revised["status"], "awaiting_approval")
            self.assertEqual(revised["revisions"], 1)
            self.assertIn("Make the task clearer", prompts[-1])
            self.assertIn("Build app v2", prompts[-1])
            self.assertIn("Edited task", prompts[-1])
            self.assertTrue(revised["document"].startswith("# Revised plan"))
            self.assertEqual(revised["tasks"][0]["title"], "Write app v2")

    async def _assert_invalid_update(self, svc) -> str:
        with self.assertRaises(RpcError) as ctx:
            await svc.rpc_project_plan_update(
                {
                    "project": "demo",
                    "tasks": [
                        {
                            "id": "task_1",
                            "title": "One",
                            "prompt": "ONE",
                            "dependsOn": ["task_2"],
                        },
                        {
                            "id": "task_2",
                            "title": "Two",
                            "prompt": "TWO",
                            "dependsOn": ["task_1"],
                        },
                    ],
                },
                None,
            )
        self.assertEqual(ctx.exception.exit_code, EXIT_USAGE)
        self.assertEqual(ctx.exception.kind, "invalid_params")
        self.assertIn("cycle", ctx.exception.message)
        return ctx.exception.message


if __name__ == "__main__":
    unittest.main()
