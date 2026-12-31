"""Orchestrator provider failover tests."""

from __future__ import annotations

import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch

from freehive import service
from freehive.providers import ModelCallError
from freehive.service import Service


class OrchestratorFailoverTests(unittest.IsolatedAsyncioTestCase):
    async def test_rate_limited_target_fails_over_to_next_target(self) -> None:
        svc = Service.__new__(Service)
        svc.cfg = {"provider_timeout": 5.0}
        svc.registry = MagicMock()
        svc._resolve_route = AsyncMock(
            return_value=[
                {"provider": "p1", "model": "m1", "base_url": "https://one.example/v1"},
                {"provider": "p2", "model": "m2", "base_url": "https://two.example/v1"},
            ]
        )
        svc._record_provider_limits = MagicMock()
        svc._record_provider_failure = MagicMock()
        svc._record_provider_success = MagicMock()
        rate_error = ModelCallError(
            "rate limited", kind="rate_limit", provider="p1", model="m1"
        )
        success = {"content": "plan answer", "rate_limit": None}
        with tempfile.TemporaryDirectory() as tmp:
            project = {
                "name": "demo",
                "directory": tmp,
                "orchestrator": "kilo",
                "orchestrator_model": "km",
            }
            with patch.object(
                service, "chat_completion", side_effect=[rate_error, rate_error, success]
            ) as chat, patch.object(service.random, "uniform", return_value=0.0):
                result = await svc._call_project_orchestrator(project, "sys", "prompt")
        self.assertEqual(result["provider"], "p2")
        self.assertEqual(result["model"], "m2")
        self.assertEqual(result["answer"], "plan answer")
        self.assertEqual(chat.call_count, 3)
        self.assertEqual(svc._record_provider_failure.call_count, 2)


if __name__ == "__main__":
    unittest.main()
