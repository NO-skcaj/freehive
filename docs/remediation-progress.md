# Remediation progress (2026-12-31)

Branch: `remediation` (from `f2e65f5` + `wip: pre-remediation snapshot`).

## Completed

### Phase 0 — Baseline
- Branch `remediation`, snapshot commit, `.gitignore` covers `*.bak` / `*.new.bak`,
  baseline recorded in `docs/remediation-baseline.md`.

### Phase 1 — Safety net
- Restored e2e suite at `tests/e2e/test_e2e.py` from the newer `.bak` (45 tests);
  removed both `.bak` files and the tracked `freehive/webui.py.bak`.
- Deleted dead routing stubs (`service.route_call`, `service.usage_report`,
  `providers.get_provider_targets`) and `tests/test_metrics_routing.py`.
- Deleted other dead helpers: `providers.fetch_model_ids`,
  `providers._as_bool`, `providers._as_str_list`,
  `keychain.resolve_key`, `keychain.credential_source`.
- Replaced the empty `tests/test_review_restart_service.py` with real tests.
- Added test harnesses: `tests/test_cli.py`, `tests/test_providers.py`,
  `tests/test_web.py`, `tests/test_security.py`.
- Added `.github/workflows/ci.yml` (unit matrix, compile, adapter syntax,
  hive3d install/test/build, e2e job with `continue-on-error`).

### Phase 2 — Security and correctness (partial)
- 2A-1: `verify._run_command` runs argv-only with `create_subprocess_exec`,
  no shell; env allowlist (`PATH`, `HOME`=workspace, `FH_PROJECT_DIR`, `LANG`).
- 2A-2: plan approval requires `reviewed_shell_tests: true` when the plan has
  shell test commands; web UI adds a checkbox; approval records the flag.
- 2A-3: `always_approve` never auto-approves `shell` requests (new or pending).
- 2A-4: adapter `runShell` gets an explicit env allowlist.
- 2A-5: provider HTTP requires `https://` except loopback; cross-host
  redirects drop auth headers; unsafe redirects blocked.
- 2A-6: web rejects negative `Content-Length`; `/api/delegate` has a finite
  3600 s wait cap; unexpected 500s are logged with a request id and hidden
  from the response.
- 2C: delegates cancel their task on `asyncio.CancelledError`;
  unified `common.scrub_secret_env` used by tmux, tui, backend, agents.
- 2D: `_http_json` catches `http.client.HTTPException`, rejects missing
  timeout; orchestrator routes fail over over all targets with transient retry
  and finite timeout; `_parse_reset_seconds` handles epoch and ISO-8601
  durations; provider model overrides merge with built-ins unless
  `models_replace: true`; adapter carries extra headers, session header, flavor.
- 2E: `finish_review` validates scores 1-5, recomputes overall, only transitions
  `pending -> completed|failed`, clears error on completion; reviewer must be
  independent of worker and auto-picks a different target; unlinked
  requirements report uncovered; dependency resolution no longer silently binds
  renamed/missing explicit ids; manual edits keep runtime keys.
- 2F: `--json` is a real flag on every parser; `--version` shares the version
  command path; numeric args reject `inf`/`nan`/non-positive values; JSON errors
  go to stderr; `fh service stop` reports failure; `fh web --json` drops the
  bare token; shared `read_stdin_text`.
- Phase 3.4 (partial): startup recovery resumes interrupted running plans with
  tasks and marks stale `planning` plans failed instead of leaving them stuck.
- Phase 7.1 (partial): rotating service log (`5 MB x 5`), `FH_LOG_LEVEL`.
- Phase 7.2 (partial): `/api/health` probes `service.status` with 1 s timeout and
  returns 503 when the daemon is down.
- Phase 6.3 (partial): `.agents/skills/freehive/SKILL.md` and
  `references/reference.md` restored frontmatter and command lists.

### PLAN v2 Phase 1.1 — e2e suite green
- Triage recorded in `OMP-planning/e2e-triage.md`. The restored suite now runs
  45/45 in ~57 s (was 189 s with 17 failures and 2 errors).
- Real code bugs fixed by the triage:
  - `agents.agent_env` used `scrub_secret_env` without importing it.
  - `_provider_rpc_error` crashed on `ModelCallError` (no `.data`); it now
    handles both `ProviderError` and `ModelCallError`.
  - `rpc_providers_test` ignored `mode`; it now validates, forwards and returns
    `mode`.
  - Plan verification now uses the combined task answers for plan-level
    answer tests, and plan test restarts are capped instead of looping.
  - Orchestrator calls use `provider_timeout` (finite) instead of
    `delegate_timeout`; `fh` parse errors print JSON when `--json` is before
    `--`.
- Stale test expectations updated: current built-in provider list, current web
  dashboard select ids, plan approval step before polling plans, `fh web` help,
  and shell requests wait for a person even with `always_approve` on.
- Test speed: default fake delay 0.03 s, faster service start/stop polling, TUI
  poll interval 0.05 s, faster cleanup (direct SIGTERM in test teardown).
- Hive3D: per-worker GPU resource disposal on removal; API fetch 10 s timeout.

### PLAN v2 Phase 1 — remaining tasks
- 1.3/1.4/1.5/1.7/1.8/1.9/1.10/1.11: dead code removed, lifecycle hardening
  (TUI close state machine, tmux orphan sweep, delegate task cancellation),
  approval gate for shell tests with UI command list, atomic keystore,
  provider redirect/HTTPS rules, adapter env allowlist and target headers,
  data-correctness fixes for reviews/plans/tests, CLI validation/JSON errors,
  bundled adapter packaging, and CI lint/type gates.
- 1.6: web dashboard assets moved to `freehive/static/`, inline handlers and
  styles removed, strict CSP, cookie-only browser session auth (query token
  rejected), failed-auth throttling, non-loopback opt-in, ETag caching and
  parallel overview loading. Full e2e suite passes 45/45 twice in under 60 s.

## Phase 1 gate
- Unit suite: 144+ tests pass. Ruff and mypy pass. E2E: 45/45 in ~58 s
  (repeat run ~59 s). CI workflow exists; GitHub run is pending.
- Ready for Phase 2.

## Still open / later phases
- Phase 2C remaining: bounded output buffers, `send` liveness.
- Phase 3: transactions/writer lock, versioned migrations, constraints, plan
  storage split, metrics wiring/retention, validation centralization.
- Phase 4: split `service.py`.
- Phase 5: performance work (single-writer DB, event scheduler, scored routing,
  N+1 fixes, Hive3D draw calls/GPU cleanup).
- Phase 6: `fh project`/`fh plan`/`fh config` CLI, packaging bundle, docs split.
- Phase 7 remaining: central logging adoption in all modules, `/api/metrics`,
  shutdown races, fault-injection suite.
