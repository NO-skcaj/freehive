# E2E triage (2026-12-31)

Baseline before fixes: 45 tests, 17 failures, 2 errors, 189 s.
After fixes: 45 tests pass, 57.5 s (two consecutive runs under 60 s).

Classes: **stale** = test expectation rotted against intended current
behaviour; **bug** = real code regression found and fixed; **env** = test
isolation or timing issue.

| Test | Class | Cause and fix |
|---|---|---|
| test_14_exit_codes_and_validation | stale / bug | `fh bogus --json` printed plain argparse text on stderr. CLI now formats parse errors as JSON when `--json` appears before `--`. |
| test_17_providers_list_models_and_probe | bug | `rpc_providers_test` ignored the `mode` parameter and did not return `mode`. It now validates and passes `mode` to `ProviderRegistry.probe` and returns it. |
| test_18_dynamic_models_and_subagents_listing | stale | Test's `BUILTIN_IDS` list was old and left new keyless providers enabled. Updated to the current 21 built-ins. |
| test_20_delegate_requires_key_and_auto_fallback | stale | Same old built-in provider list leaked keyless OVHcloud/Pollinations into fallback; fixed by test config update. |
| test_22_coding_run_mock_provider_tools_approvals_and_hygiene | stale | Same old built-in provider list; fixed by test config update. |
| test_23_coding_run_auto_fallback_redacts_all_keys | stale | Same old built-in provider list; fixed by test config update. |
| test_24_coding_agent_uses_another_free_provider_as_subagent | stale | Same old built-in provider list; fixed by test config update. |
| test_27_model_limits_and_session_diagnostics | stale | Same old built-in provider list; fixed by test config update. |
| test_30_tui_cli_control | stale | `fh web --help` no longer takes `--port`/`--token`; it shows the service dashboard URL. Expectation now checks `--json` and web usage. |
| test_31_agent_cli_integrations_and_web_key_management | bug / stale | `agents.py` used `scrub_secret_env` without importing it, breaking agent delegation. Import added. Provider list expectations updated (SambaNova removed, OVHcloud/Pollinations/AI Horde added). |
| test_33_projects_plan_delegate_and_terminal | stale / bug | Plans now stop at `awaiting_approval`, so the test approves them. TUI-plan plan test got an empty answer and looped forever; plan verification now uses the combined task answers and caps plan test restarts. |
| test_34_plan_files_parallel_scopes_and_dependencies | stale | Added plan approval step. |
| test_36_project_task_controls | stale | Added plan approval step. |
| test_38_project_tasks_apply_file_changes | stale | Added plan approval step before waiting for the shell approval. |
| test_39_orchestrator_delegation_has_no_time_limit | bug | `_provider_rpc_error` assumed `ProviderError` only; `ModelCallError` crashed on `.data`. It now handles both. Orchestrator call timeout now uses `provider_timeout`, not `delegate_timeout`. |
| test_42_provider_model_dropdowns | stale | Removed web selects (`sc-*`, `us-*`) no longer exist. Expected list now matches current dashboard selects. |
| test_43_project_task_failsafe_retries | stale | Added plan approval step. |
| test_44_always_auto_approve_button_persists | stale | Shell commands intentionally wait even with `always_approve` on. Test now approves the shell request explicitly. |
| test_45_project_task_retry_continues_prior_context | stale | Added plan approval step. |

## Notes

- No tests were deleted or skipped.
- Most plan tests previously waited 15–25 s each for a final state; approving
  the plan cut them to about 1–2 s.
- Per-test timings are recorded in the remediation progress notes.
