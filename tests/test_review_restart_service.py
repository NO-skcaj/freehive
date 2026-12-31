"""Service-level tests for reviewer restart directives and review RPC checks."""

from __future__ import annotations

import asyncio
import json
import logging
import unittest
from unittest.mock import AsyncMock, MagicMock

from freehive.common import RpcError
from freehive.review_restart import DEFAULT_MAX_RESTARTS
from freehive.service import Service


def _plan(status: str = "running") -> dict:
    return {
        "status": status,
        "goal": "Build app",
        "request": "Build app",
        "tasks": [
            {
                "id": "task_1",
                "title": "Root",
                "prompt": "root",
                "status": "succeeded",
                "attempt": 1,
                "depends_on": [],
                "requirements": ["root works"],
                "tests": [{"name": "root", "type": "command", "command": "true", "requirement": 1}],
                "review_feedback": [],
                "review_feedback_history": [],
                "review_restarts": 0,
            },
            {
                "id": "task_2",
                "title": "Child",
                "prompt": "child",
                "status": "succeeded",
                "attempt": 1,
                "depends_on": ["task_1"],
                "requirements": ["child works"],
                "tests": [{"name": "child", "type": "command", "command": "true", "requirement": 1}],
                "review_feedback": [],
                "review_feedback_history": [],
                "review_restarts": 0,
            },
        ],
    }


class TestReviewRestartService(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.svc = Service.__new__(Service)
        self.svc.db = MagicMock()
        self.svc.log = logging.getLogger("test.review_restart_service")
        self.svc.cfg = {}
        self.svc.plan_active = {}
        self.svc.plan_wakeups = {}
        self.svc.plan_states = {}
        self.svc.plan_tasks = {}
        self.svc._remove_plan_context_files = MagicMock()
        self.svc._activity_update = MagicMock()
        self.svc._activity_event = MagicMock()
        self.svc._reset_plan_task = Service._reset_plan_task

    async def test_restart_apply(self) -> None:
        plan = _plan("running")
        self.svc.plan_states["demo"] = plan
        self.svc.plan_active["demo"] = {}
        wake = asyncio.Event()
        self.svc.plan_wakeups["demo"] = wake

        result = await self.svc._apply_review_restarts(
            "demo",
            plan,
            [{"task": "task_1", "feedback": "fix root", "dependents": True}],
            review_id="rev_1",
        )

        self.assertEqual(result["restarted"], ["task_1", "task_2"])
        self.assertEqual(result["rejected"], [])
        self.assertEqual(result["review_id"], "rev_1")
        self.assertFalse(result["reopened"])
        self.assertTrue(wake.is_set())
        self.assertEqual(plan["status"], "running")
        for task in plan["tasks"]:
            self.assertEqual(task["status"], "pending")
            self.assertTrue(task["restarted_by_review"])
        root, child = plan["tasks"]
        self.assertEqual(root["review_restarts"], 1)
        self.assertEqual(root["review_feedback"], ["fix root"])
        self.assertEqual(child["review_restarts"], 0)
        self.svc.db.set_project_plan.assert_called_once()
        self.svc._remove_plan_context_files.assert_called()

    async def test_reopen_plan(self) -> None:
        plan = _plan("succeeded")
        self.svc.plan_states["demo"] = plan
        self.svc.db.get_project.return_value = {"name": "demo"}
        launched: list[str] = []

        def fake_launch(name: str, coro: object) -> None:
            if asyncio.iscoroutine(coro):
                coro.close()
            launched.append(name)
            return None

        self.svc._launch_plan_task = fake_launch
        self.svc._resume_project_plan = AsyncMock()

        result = await self.svc._apply_review_restarts(
            "demo",
            plan,
            [{"task": "task_2", "feedback": "fix child", "dependents": False}],
        )

        self.assertTrue(result["reopened"])
        self.assertEqual(result["restarted"], ["task_2"])
        self.assertEqual(launched, ["demo"])
        self.assertEqual(self.svc._resume_project_plan.call_count, 1)
        self.assertEqual(plan["status"], "running")
        self.assertIsNone(plan["finished_at"])

    async def test_restart_limit_is_enforced(self) -> None:
        plan = _plan("running")
        plan["tasks"][0]["review_restarts"] = DEFAULT_MAX_RESTARTS
        self.svc.plan_active["demo"] = {}
        result = await self.svc._apply_review_restarts(
            "demo",
            plan,
            [{"task": "task_1", "feedback": "again"}],
        )
        self.assertEqual(result["restarted"], [])
        self.assertEqual(result["rejected"][0]["reason"], "restart limit reached")

    async def test_review_rpc_runs_review_and_applies_restarts(self) -> None:
        plan = _plan("succeeded")
        plan["tasks"][0].update({"provider": "worker-provider", "model": "worker-model", "account": None})
        self.svc.plan_states["demo"] = plan
        self.svc.db.get_project.return_value = {"name": "demo", "plan": json.dumps(plan)}
        self.svc.metrics = MagicMock()
        self.svc.metrics.create_review.return_value = {"id": "rev_1", "status": "pending"}
        self.svc.metrics.finish_review.return_value = {"id": "rev_1", "status": "completed", "overall": 4.0}
        review_answer = json.dumps(
            {
                "correctness": 4,
                "completeness": 4,
                "instruction_following": 4,
                "verdict": "pass",
                "summary": "Good",
                "issues": [],
                "restarts": [{"task": "task_1", "feedback": "tighten root"}],
            }
        )
        self.svc.rpc_delegate_run = AsyncMock(
            return_value={
                "answer": review_answer,
                "provider": "reviewer-provider",
                "model": "reviewer-model",
                "account": None,
            }
        )
        self.svc._resolve_route = AsyncMock(
            return_value=[
                {"provider": "reviewer-provider", "model": "reviewer-model", "account": None},
            ]
        )
        self.svc._apply_review_restarts = AsyncMock(
            return_value={"restarted": ["task_1"], "accepted": [], "feedback": {}, "rejected": [], "reopened": False}
        )

        result = await self.svc.rpc_project_task_review(
            {"project": "demo", "task": "task_1", "run": True}, None
        )

        self.assertEqual(result["review"]["status"], "completed")
        self.assertEqual(result["restarts"]["restarted"], ["task_1"])
        self.svc.metrics.finish_review.assert_called_once()
        delegate_params = self.svc.rpc_delegate_run.call_args.args[0]
        self.assertEqual(delegate_params["role"], "reviewer")
        self.assertEqual(delegate_params["provider"], "reviewer-provider")
        self.svc._apply_review_restarts.assert_awaited_once()

    async def test_review_rpc_rejects_same_worker_route(self) -> None:
        plan = _plan("succeeded")
        plan["tasks"][0].update({"provider": "same", "model": "same-model", "account": None})
        self.svc.plan_states["demo"] = plan
        self.svc.db.get_project.return_value = {"name": "demo"}
        self.svc.metrics = MagicMock()
        with self.assertRaises(RpcError) as ctx:
            await self.svc.rpc_project_task_review(
                {
                    "project": "demo",
                    "task": "task_1",
                    "run": True,
                    "provider": "same",
                    "model": "same-model",
                },
                None,
            )
        self.assertEqual(ctx.exception.kind, "invalid_params")


if __name__ == "__main__":
    unittest.main()
