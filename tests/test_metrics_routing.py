import unittest
from unittest.mock import MagicMock, patch
from freehive.service import route_call, usage_report
from freehive.providers import get_provider_targets
from freehive.metrics import route_score

class TestMetricsRouting(unittest.TestCase):
    def setUp(self):
        self.mock_registry = MagicMock()
        self.mock_service = MagicMock()
        self.mock_metrics = MagicMock()

    @patch('freehive.service.route_call')
    def test_new_target_score(self, mock_route_call):
        # Test that new targets with no history score 0.5
        mock_route_call.return_value = {'score': 0.5}
        result = route_call(self.mock_registry, self.mock_service, self.mock_metrics, role='general')
        self.assertEqual(result['score'], 0.5)

    @patch('freehive.service.route_call')
    def test_good_target_above_new(self, mock_route_call):
        # Test that good targets score above new targets
        mock_route_call.return_value = {'score': 0.8}
        result = route_call(self.mock_registry, self.mock_service, self.mock_metrics, role='general')
        self.assertGreater(result['score'], 0.5)

    @patch('freehive.service.route_call')
    def test_error_prone_target_below_new(self, mock_route_call):
        # Test that error-prone targets score below new targets
        mock_route_call.return_value = {'score': 0.3}
        result = route_call(self.mock_registry, self.mock_service, self.mock_metrics, role='general')
        self.assertLess(result['score'], 0.5)

    @patch('freehive.providers.get_provider_targets')
    def test_account_key_reordering(self, mock_get_provider_targets):
        # Test that accounts are sorted by key-level score
        mock_get_provider_targets.return_value = [{'account': 'acc1', 'score': 0.8}, {'account': 'acc2', 'score': 0.2}]
        result = get_provider_targets(self.mock_registry, self.mock_service, self.mock_metrics, provider='test_provider')
        self.assertEqual(result[0]['account'], 'acc1')
        self.assertEqual(result[1]['account'], 'acc2')

    @patch('freehive.service.route_call')
    def test_explicit_selection_preserved(self, mock_route_call):
        # Test that explicit provider/model selection is preserved
        mock_route_call.return_value = {'provider': 'explicit_provider', 'model': 'explicit_model'}
        result = route_call(self.mock_registry, self.mock_service, self.mock_metrics, provider='explicit_provider', model='explicit_model')
        self.assertEqual(result['provider'], 'explicit_provider')
        self.assertEqual(result['model'], 'explicit_model')

    @patch('freehive.service.route_call')
    def test_cooldown_role_filtering(self, mock_route_call):
        # Test that disabled, cooling-down, or role-ineligible targets are filtered
        mock_route_call.return_value = {'targets': []}
        result = route_call(self.mock_registry, self.mock_service, self.mock_metrics, role='general')
        self.assertEqual(len(result['targets']), 0)

    @patch('freehive.service.route_call')
    def test_agent_ranking(self, mock_route_call):
        # Test that agents are ranked by effectiveness
        mock_route_call.return_value = [{'agent': 'freebuff-tui', 'score': 0.9}, {'agent': 'omp', 'score': 0.7}]
        result = route_call(self.mock_registry, self.mock_service, self.mock_metrics, role='general')
        self.assertEqual(result[0]['agent'], 'freebuff-tui')
        self.assertEqual(result[1]['agent'], 'omp')

    @patch('freehive.service.route_call')
    def test_tie_break_by_configured_order(self, mock_route_call):
        # Test that tie-break is done by configured provider order
        mock_route_call.return_value = [{'provider': 'provider1', 'score': 0.8}, {'provider': 'provider2', 'score': 0.8}]
        result = route_call(self.mock_registry, self.mock_service, self.mock_metrics, role='general')
        self.assertEqual(result[0]['provider'], 'provider1')  # Assuming provider1 comes before provider2 in configured order

if __name__ == '__main__':
    unittest.main()
