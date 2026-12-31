import unittest
from unittest.mock import AsyncMock, MagicMock, patch
from freehive.service import Service
from freehive.review_restart import DEFAULT_MAX_RESTARTS

class TestReviewRestartService(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.svc = Service.__new__(Service)
        self.svc.db = MagicMock()
        self.svc.log = MagicMock()
        self.svc.plan_active = {}
        self.svc.plan_wakeups = {}
        self.svc.plan_states = {}
        self.svc._remove_plan_context_files = MagicMock()
        self.svc._reset_plan_task = MagicMock()
        self.svc._launch_plan_task = AsyncMock()
        self.svc._resume_project_plan = AsyncMock()

    async def test_restart_apply(self):
        # ... (implement RestartApplyTests)
        pass

    async def test_reopen_plan(self):
        # ... (implement ReopenPlanTests)
        pass

    async def test_prompt_and_rpc(self):
        # ... (implement PromptAndRpcTests)
        pass

if __name__ == '__main__':
    unittest.main()
