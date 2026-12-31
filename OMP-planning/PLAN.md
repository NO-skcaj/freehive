# FreeHive Comprehensive Remediation Plan

- **Status:** Draft — for approval. No code changed by this document.
- **Date:** 2026-12-31
- **Source:** 12 parallel reviews (service, CLI, providers, web, lifecycle, data/metrics, Hive3D, JS adapter/supercode, security, tests/reliability, docs/packaging, perf/concurrency), verified against the tree at `08ee007` (branch `remediation`).
- **Baseline (verified 2026-12-31, after Phase 0 + part of Phase 1 landed):**

  | Check | Result |
  |---|---|
  | `python3 -m unittest discover -s tests` | **68 tests, OK** (was 76 tests, 3 failures, 2 errors — all in `test_metrics_routing.py`, deleted with the routing stubs) |
  | `python3 -m unittest discover -s tests/e2e` | **45 tests: 18 failures, 9 errors, 0 pass guarantee** — 183 s wall time. The restored suite has bit-rotted against the current code. |
  | `tests/test_e2e.py` | deleted; suite restored at `tests/e2e/test_e2e.py` from `test_e2e.py.new.bak` (45 tests) |
  | `freehive/webui.py.bak` | staged for deletion; both `*.bak` test files gone |
  | `git ls-files hive3d/` | **25 files committed** (was 0) |
  | `supercode-main/` | deleted in the snapshot commit |
  | `.github/workflows/` | exists, **empty** — no CI yet |
  | `docs/remediation-baseline.md` | exists (baseline record) |
  | `verify.py` shell fix | **landed** — `shlex.split` + `create_subprocess_exec` + 4-var allowlist env (`verify.py:218-250`) |
  | Python / Node | 3.14.10 / v26.15.1 |

## How to read this plan

- ✅ = done (verified in tree). ⬜ = still open. Every task has: **what**, **where** (file:line), **acceptance** (a test or command that proves it). No task is "improve X" without a falsifiable check.
- Phases are sequential gates except where marked parallel. **No phase merges red.** One commit per task, or per coherent subtask; never one giant commit.
- Constraints decided up front: **zero runtime dependencies** (`pyproject.toml: dependencies = []`), **single-process single-user local daemon** (no process split / Postgres / event sourcing), **keep SQLite** (fix the access layer), **keep stdlib** `argparse`/`http.server`/vanilla Three.js, **resume plans on restart** (don't fail them), **`supercode-main` stays deleted**.
- The "obvious improvements" batch from the review are consolidated as **Phase 1 (quick wins)** — all P0/P1, all small-to-medium, all testable without restructuring. Phase 2 is then the structural work. Do not start Phase 2 until Phase 1 is green.

---

## Phase 0 — Baseline freeze ✅ (done, commit `08ee007`)

- ✅ Branch `remediation`, snapshot commit, `docs/remediation-baseline.md`, `hive3d/` committed, `supercode-main/` deleted, `webui.py.bak` staged for deletion.
- **Remaining (finish before Phase 1):** commit the staged `webui.py.bak` deletion; confirm `git status` shows only the Phase-1 edits already in flight. Do not squash.

## Phase 1 — Quick wins (the obvious fixes) ⬜

Goal: kill the P0/P1 defects that need no restructuring. Target: **2–3 days**, each task independently testable and independently committable.

### 1.1 Make the restored e2e suite green — the gate for everything else

The suite was restored but 27 of 45 tests fail/error (183 s). Until this is green, no later phase can be verified.

- [ ] Run `python3 -m unittest discover -s tests/e2e -v` and triage every failure into: (a) test rotted (expectation stale vs. intended behaviour), (b) real regression introduced since the `.bak` was taken, (c) environment/timing flake. Record the triage in `OMP-planning/e2e-triage.md` (one line per test: name → class → fix location).
- [ ] Fix real regressions in code; fix stale expectations in tests. **Do not** delete or skip tests to reach green — a skip requires a `TODO` with a phase reference and a follow-up task in this plan.
- [ ] Reduce wall time: if tests are serialised on a shared service/daemon, add per-test isolation (temp `FH_DATA_DIR`, unique socket path) so `discover` can run in < 60 s, or split into `tests/e2e/fast` + `tests/e2e/slow` with a CI job per split. Keep `FH_BACKEND=fake` where possible.
- [ ] Wire it into CI (Phase 1.6): initially `continue-on-error: true`; flip to blocking after 3 consecutive green runs.
- **Acceptance:** `python3 -m unittest discover -s tests/e2e` → 45/45 pass, < 60 s, twice in a row; triage file committed.

### 1.2 Restore test coverage for the modules that have none

`providers.py` (2,141 lines, owns auth/retry/quota/routing) and `cli.py` (2,408 lines) have **zero** test imports. `web.py`, `keychain.py`, `backend.py`, `verify.py`, `plans.py`, `orchestrate.py`, `tmux.py` likewise.

- [ ] `tests/test_providers.py`: inject a transport callable into `_http_json` (default `urllib.request.urlopen`). Table tests: `_classify_http_error` (401/402/404/429/5xx/timeout), `parse_rate_limit_headers`, `_parse_reset_seconds` (epoch `1767225600` → seconds-from-now, not 56 years; `PT1H30M` → 5400), `chat_completion` response shapes (list content, `error` on 200, empty content), `_build_provider` override semantics.
- [ ] `tests/test_cli.py`: `build_parser()`/`main()` — `--json` placement (after `--`, as an option value, `--json=1`), exit-code table (`common.py:15-23`), numeric validation (1.7). No test currently imports `freehive.cli`.
- [ ] `tests/test_web.py`: path jail (`web.py:92-117`), `hmac.compare_digest` token compare, error-response shape, negative `Content-Length` → 400 (1.5).
- [ ] `tests/test_verify.py`: shell-expansion test — a test command containing `$(cat ~/.local/share/freehive/keystore.json)` must run **without** expansion (proves the 1.0 fix); env allowlist asserted (no `*_API_KEY` visible).
- [ ] Fix the 3 vacuous `pass` tests in `tests/test_review_restart_service.py:19-29` with real tests (pattern: `tests/test_planning.py` `Service.__new__` + fake DB), or delete the file if `test_review_restart.py` covers it (check first).
- **Acceptance:** each new test file fails against a deliberate regression (e.g. revert the `HTTPException` catch) and passes on current code; coverage for `providers.py`/`cli.py` > 0 (measure with `coverage` once, not a gate yet).

### 1.3 Dead-code purge (pure deletion, behaviour-neutral)

- [ ] Delete legacy plan code, zero callers verified: `_run_project_plan_legacy` (`service.py:5239`), `_run_plan_tasks_legacy` (`service.py:6095`, ~545 lines), `_extract_project_plan_legacy` (`service.py:2466`), `_extract_project_plan` (only called from the legacy path). Add a call-graph test asserting `_run_project_plan → _run_plan_tasks` is the only entry.
- [ ] Delete dead helpers: `providers.fetch_model_ids` (`providers.py:1108`), `keychain.resolve_key` (`keychain.py:179`), `keychain.credential_source` (`keychain.py:188`), `plandoc.parse_plan_document` (test-only), `plandoc.normalize_task_runtime` (`plandoc.py:437-440`), `reviews.is_independent`/`choose_reviewer_target` **only if** 1.8 does not wire them first — otherwise wire them (preferred, see 1.8).
- [ ] Delete duplicated coercion helpers: `providers._as_bool` / `providers._as_str_list` → use `common.py:278, 270`.
- [ ] Delete the already-removed routing stubs' leftovers: confirm `route_call` and `get_provider_targets` are gone (verified: not present); confirm `tests/test_metrics_routing.py` deleted.
- **Acceptance:** `grep -rn "_legacy\|fetch_model_ids\|resolve_key\|credential_source" freehive/ tests/` returns only intentional hits; suite stays green; diff is deletion-only (no behaviour change).

### 1.4 Cancellation and timeout safety (P0)

Delegates currently cannot be cancelled, and `freebuff` calls can hang forever.

- [ ] `service.py:7644` (`_tui_delegate`) and `:7768` (`_external_delegate`): wrap `await task.run(...)` in `try/except asyncio.CancelledError: await task.cancel(); raise` — the cancel primitives exist (`tui.py:2218`, `agents.py:398`) but are unreachable from these paths.
- [ ] Finite timeout floor everywhere: `service.py:7451, 4149` `call_timeout=None` for freebuff → `min(provider_timeout, remaining)` (default 600 s, `common.py:337`); `providers._http_json` rejects `timeout=None` with `ValueError`; `web.py` `/api/delegate` gets a finite server-side cap (was `timeout=None`, `web.py:~580`).
- [ ] `TuiSession.close()` (`tui.py:1228-1272`): single-owner, lock-guarded state machine `RUNNING → CLOSING → EXITED`; only the reader thread closes the fd (today the reader's `finally` at `tui.py:1100-1130` and `close()` race on the same fd); mark tmux session dead only after `kill_session` succeeds.
- [ ] `tmux.create_session` (`tmux.py:200-235`): wrap post-creation `set-option` calls in `try/except` → `kill_session` before re-raising (today a partial failure leaves an orphan `fh_<id>` session). Startup orphan sweep in `TuiManager._restore` (`tui.py:1425-1548`): kill `fh_*` sessions not in the restored set.
- [ ] `CliAgentTask` (`agents.py:~560`): if `returncode is None` after reader cancellation, `killpg(SIGKILL)` + reap; cap stderr (copy the bounded-tail pattern from `backend.py:171-188`).
- **Acceptance:** kill `fh delegate` mid-flight → child process group dead within 2 s (test with `fake_freebuff_tui.py`); cancel during TUI create → no orphan `fh_*` session (`tmux ls` clean); double `close()` safe; `timeout=None` rejected at `_http_json`.

### 1.5 Execution-safety completion (2A leftovers)

- ✅ `verify.py` argv-only execution + allowlist env (landed, `verify.py:218-250`). **Remaining:** `shlex.split` still parses LLM strings — a `;`/`&&` in the command is split as separate argv words (safe, fails harmlessly) but add a regression test; add resource limits (CPU/time already via `timeout`; add output cap — already present via clipping, verify).
- [ ] Plan approval is a real gate: expand every shell `command` test in the approval diff, require an explicit "I reviewed the shell test commands" checkbox before `rpc_project_plan_approve` (`service.py:3403`); record reviewed state server-side; treat `PLAN.md` content as untrusted, delimited data in the orchestrator prompt (`service.py:3270-3280`, 18,000 chars injected verbatim).
- [ ] Remove persistent `always_approve` (`service.py:4620-4628`, `1297-1299`, `webui.py:2960-2993`): replace with session-scoped "approve all for this run", never auto-approves `shell` kind.
- [ ] Adapter `runShell` (`adapter/agent.mjs:359`): explicit env allowlist instead of `process.env` inheritance (safe today only because `backend.py:101-135` scrubs).
- [ ] Provider HTTP redirects (`providers.py:833-849`, `agent.mjs:929`): disable redirects or same-host only, strip `Authorization` on cross-host redirect; require `https://` except loopback.
- [ ] `web.py:686-694`: reject negative `Content-Length` (today `rfile.read(-1)` = read-until-EOF).
- **Acceptance:** approve blocked without checkbox; `shell` approval still waits in session-approve-all mode; stub-transport test: redirect to another host drops the header; negative length → 400.

### 1.6 Web XSS + auth (the one security fix that needs a UI rewrite)

`webui.py` is one 203 KB Python string; ~69 inline `onclick` handlers embed `esc()` output inside JS string literals (HTML-decode breaks out of the JS string — stored XSS from unvalidated task ids, `plandoc.py:234`).

- [ ] Externalize `INDEX_HTML` (`webui.py:3`) into `freehive/static/app.css` + `app.js`; replace all `onclick="…(' + esc(x) + "')"` with `data-action`/`data-id` attributes + one delegated listener; serve assets with ETags; pre-encode `INDEX_HTML` once at import.
- [ ] Then CSP `script-src 'self'` (drop `'unsafe-inline'`, `web.py:711`).
- [ ] Auth: exchange URL token → `HttpOnly; SameSite=Lax` session cookie, short TTL, revocable; remove `?token=` acceptance (`web.py:671-681`) and `localStorage` token (`webui.py:214`); `fh web` prints token separately, not embedded in URL/JSON (`cli.py:1615-1646`). Keep `hmac.compare_digest`, `X-FH-Token` header, `0600` files, `esc()` in text contexts, path jail (`web.py:92-117`).
- [ ] Non-loopback bind: explicit opt-in flag; auth-failure throttling (backoff per remote address) in `Handler._authorized`.
- [ ] Route table in `web.py` (method, segments, body schema, timeout) replacing the 400-line `if` chains (`web.py:258-631`); `overview` uses `asyncio.gather` instead of eight sequential `asyncio.run` calls; `hive3d` assets get `Cache-Control: public, max-age=31536000, immutable` + `ETag`.
- **Acceptance:** `grep -c "onclick=" freehive/static/` = 0; CSP header has no `unsafe-inline`; `?token=` rejected; XSS payload test (task id `');alert(1)//`) renders inert; generic 500 + request id, logged server-side.

### 1.7 Provider correctness (small, high-value)

- [ ] `_http_json` (`providers.py:833-884`): catch `http.client.HTTPException` (`BadStatusLine`, `IncompleteRead`, `RemoteDisconnected`) → `ModelCallError(kind="network")`. Today it propagates past failover and health recording.
- [ ] `_call_project_orchestrator` (`service.py:4143`): loop over `targets` with failover + per-attempt health recording (today only `targets[0]`; one 429 kills planning despite 20 fallbacks).
- [ ] `adapter/agent.mjs:1164-1193` `validateTargets()` / `906-932` `callModel`: carry `sessionHeader`/`extraHeaders`/`flavor`; auth header wins on collision. Python↔JS target-shape test.
- [ ] `_parse_reset_seconds` (`providers.py:752-773`): epoch seconds (`> 1e9` → subtract `time.time()`), ISO-8601 durations (`PT1H30M`); keep raw `reset` for display.
- [ ] Retry transient kinds (`network`, `timeout`, `server`, `rate_limit` with `Retry-After`) in-place with jittered backoff before moving to the next target; jitter in `_cooldown_seconds` (`service.py:883-895`).
- [ ] `_build_provider` (`providers.py:635-636`): merge override `models` with built-ins unless `models_replace: true`.
- [ ] Keystore atomicity (`keychain.py:76-93`): temp file + `fsync` + `os.replace` + `flock` around `set_key`/`delete_key`; `_read_store` distinguishes "missing" from "unparseable" instead of returning `{}` for both (today a concurrent `auth set` or a crash silently drops other providers' keys).
- **Acceptance:** stub-transport tests for `IncompleteRead`/`BadStatusLine` → `ModelCallError`; orchestrator fails over to second target on 429; `sessionHeader` survives the Node path; two concurrent `auth set` calls both persist.

### 1.8 Data correctness (light — full layer is Phase 2)

- [ ] `finish_review` (`metrics.py:585-675`): single validator via `reviews.validate_review` (integer scores 1–5, `overall` recomputed); transitions `pending → completed|failed` only; clear `error` on completion.
- [ ] Reviewer independence: `rpc_project_task_review` resolves via `reviews.choose_reviewer_target` / `is_independent` (`reviews.py:484-551`, currently zero callers); reject same provider/model/account as worker.
- [ ] `verify.run_tests` (`verify.py:317-318`): drop the `if linked` guard so unlinked requirements report `uncovered` (today a non-empty-answer test passes any plan).
- [ ] `plandoc._resolve_dependency` (`plandoc.py:180-213`): build `old_ids` from **all** existing ids; identity-first resolution (today a renamed task silently binds a dependency to `assigned_ids[0]`); explicit `null` clears inherited fields.
- [ ] `plandoc.normalize_manual_tasks` (`plandoc.py:310-328`): preserve runtime keys (`review_feedback`, `review_restarts`, `continuation`, `verification`) on edit/approval; split definition normalization from runtime reset.
- [ ] `_apply_review_restarts` (`service.py:3571-3660`): gate `rpc_project_task_review` on runnable plan status, or launch resume for any old status flipped to `running` (zombie-plan fix).
- [ ] `_promote_schedules` (`service.py:8725-8746`): per-schedule `try/except` (one bad schedule currently starves the tick); idempotency guard lands in Phase 2.
- **Acceptance:** each fix has a failing-before / passing-after test (reviewer-same-as-worker rejected; renamed-task dependency errors instead of retargeting; unlinked requirements fail verification).

### 1.9 CLI correctness

- [ ] `--json` becomes a real flag on a shared parent parser attached to every subparser (`cli.py:2367-2377` pre-scan deleted); `fh --version` routes through the same code path as `fh version`.
- [ ] Typed numeric args: `positive_finite_float` / `positive_int` for `--timeout`, `--rows`, `--cols` (reject `inf`/`nan` client-side; add `math.isfinite` server-side, reusing `_setting_float` pattern `service.py:1220`).
- [ ] `fh service stop` human output branches on `stopped` (`cli.py:1670-1682` — currently prints "stopped" unconditionally).
- [ ] JSON errors → stderr (deprecation note in `guide`/`README`; exit codes unchanged). `fh web --json`: drop the bare `token` field.
- [ ] Extract `read_stdin_text(what)` used by `read_prompt` and `cmd_tui_send` (`cli.py:1554-1575`).
- [ ] Single auth-status builder shared by CLI and service (`cli.py:1698-1908` vs `service.py:1828-1974` — response shapes already differ); CLI keeps local no-autostart behaviour via the shared builder. `guide_data()` generates the provider list from `ProviderRegistry` instead of a hardcoded string.
- **Acceptance:** `fh run demo -- --json` treats `--json` as the prompt; `fh delegate --timeout inf hi` rejected client-side; `fh service stop` output matches reality.

### 1.10 Packaging + Hive3D leak (obvious, small)

- [ ] Bundle `adapter/agent.mjs` inside the package (`freehive/adapter/` + `package_data`, or `data_files` + `MANIFEST.in`) so `pip install .` works without `FH_ADAPTER_DIR`; `pyproject.toml` gains `readme`/`license`/`authors`/`classifiers`.
- [ ] Hive3D: per-worker `dispose()` on removal (`world.js:1883-1890` — today leaks 6 materials, unique geometries, 2 `CanvasTexture`s per departing agent); `apiRequest` `AbortController` 10 s timeout (`api.js:41-57`).
- **Acceptance:** clean venv `pip install .` → `fh --help` and `FH_BACKEND=fake fh providers list` work with no `FH_ADAPTER_DIR`; worker add/remove cycles keep GPU memory flat (screenshot harness `?t=N`).

### 1.11 CI (`.github/workflows/` exists, empty)

- [ ] `ci.yml`: Python 3.10 / 3.12 / 3.13 matrix → `python3 -m unittest discover -s tests -v`; separate e2e job (blocking once 3 green runs); `hive3d`: `npm ci && npm test && npm run build`; `node --check adapter/agent.mjs`; `ruff check` (minimal `[tool.ruff]` config); `mypy freehive` with `service.py` excluded initially; `git ls-files '*.bak'` guard.
- **Acceptance:** CI green on `remediation`; a planted `*.bak` file fails the guard.

**Phase 1 milestone: v0.2.1.** Exit criteria: unit + e2e green, CI green, all 1.3–1.10 acceptance tests pass.

---

## Phase 2 — Data layer (1.5–2 weeks)

Goal: make SQLite a transactional store, and make restart recovery total. Prerequisite: Phase 1 green.

1. **Transaction API + writer lock.** `Database.transaction()` context manager (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`); one `threading.RLock` owned by `Database`; `MetricsStore` routes through it (kill `db.py:273-277` commit-per-statement for multi-statement ops). Fixes: `delete_project` orphaning `project_agents`, `MetricsStore.register_key` (`metrics.py:372-397`) leaving zero active keys mid-crash, `create_notification` prune race.
2. **Versioned migrations.** `migrations.py` with explicit `v1→…→vN` steps, `PRAGMA table_info` guards, fail loudly, stamp `meta.schema_version` only after all migrations commit. Replace `db.py:254-264` `_migrate()` (handles one column, swallows all exceptions, stamps `"6"` unconditionally).
3. **Constraints.** `PRAGMA foreign_keys = ON` per connection; `CHECK (status IN …)` on status columns; FKs with `ON DELETE CASCADE`/`SET NULL`. Add `plan_version INTEGER` + optimistic `WHERE version = ?` in `set_project_plan` (today ~35 read-modify-write call sites against the shared `plan_states` dict, last-writer-wins).
4. **Unified startup recovery.** One pass over: runs, plans in `running` **or** `planning` (today `fail_running_plans`, `db.py:693-707`, misses `planning` → stuck "Planning…" forever), pending `task_reviews`, pending schedules (promote with `schedules.run_id` uniqueness guard / `INSERT … ON CONFLICT`). Prefer **resuming** unfinished plans via `_resume_project_plan` for plans with pending/running tasks.
5. **Plan storage split.** `plans` + `plan_tasks` tables (one row per task; `depends_on` as JSON array; `review_feedback` as child table). Dual-read shim for one release, then migrate `set_project_plan` call sites. Removes the JSON-blob race and makes `fail_running_plans`/resume plain `UPDATE`s.
6. **Metrics wiring, async.** Queue model-call events → writer task, batched inserts, cached `key_id` resolution (today `_handle_metric_event`/`_record_model_call_metric`, `service.py:2308-2395`, have no callers and `metric_calls` stays empty; wiring them naively would add 2 commits/call under a global lock). Batch the review→worker-call join in `usage_report` (`metrics.py:769`) into one query; partial unique index on `task_reviews(project, task_id, task_attempt) WHERE status='completed'`. `_handle_metric_event` `ok` becomes tri-state (today missing `ok`/`error_type` counts as success).
7. **Retention.** Prune `events`/`metric_calls`/`task_reviews` (older than N days / per-session cap); pre-aggregated daily rollups (`metric_rollups`) for `usage_report`/`rpc_usage_get`. Add `CHECK (json_valid(...))` on JSON columns + one shared decode helper (today several bare `json.loads(run["changed_files"] or "[]")` raise on corrupt rows).
8. **Centralize validation.** One dependency-graph utility for `review_restart.restart_closure`, `Service._plan_dependent_ids`, `Service._plan_dependency_ids`; enforce `max_restarts` inside `apply_review_feedback` (today dead parameter); single `MAX_FEEDBACK_CHARS` and single restart-limit constant.

**Acceptance:** crash-injection tests (`kill -9` mid-multi-statement op → no partial state; restart → every plan/review/schedule resolved, no duplicates); migration from a v1 DB fixture succeeds and fails loudly on corrupt input; `usage_report` credits the correct attempt after a retry.

## Phase 3 — Split `service.py` (2–3 weeks)

Prerequisite: Phases 1–2 green. `service.py` is 9,475 lines, `Service` has 193 methods / 62 `rpc_*` handlers; tests pin its shape via `Service.__new__` hacks (`test_planning.py:340, 472, 678`).

1. **Characterization first.** `make_service()` fixture (temp dir + fake backend) used by all service tests; golden RPC tests for `service_status`, `run_list`, `project_list`, `diagnostics_get` (fake backend). Delete `__new__` hacks before refactoring, not during.
2. **Pure extraction:** `views.py` (`*_view`, formatters), prompt builders, `_extract_project_plan_full` → `plans.py` helpers. Zero behaviour change.
3. **Leaf state:** `settings.py` (atomic config, immutable snapshot, `delegate_sem` reads limit at acquisition instead of being swapped mid-flight — `service.py:1433`), `health.py` (provider/account health, cooldowns, limits), `notifications.py`.
4. **Transport:** `rpc.py` — replace `getattr(self, "rpc_" + method.replace(".", "_"))` dispatch (`service.py:691-696`) with an explicit `{method: handler}` registry; generic 500 + correlation id logged server-side; per-handler timeout.
5. **Run engine:** `runs.py` + `delegates.py`; introduce `async def db_call(...)` → `asyncio.to_thread` and apply to this module's DB calls only. Break the `plans ↔ runs` cycle by putting task-execution core in `runs.py`; `plans.py` calls it.
6. **Projects/plans:** `projects.py`, `plans.py`; delete the legacy runners in the same commit as the move (1.3 already removes them — if 1.3 lands first, this step is only the move); add a call-graph test asserting `_run_project_plan → _run_plan_tasks` is the only entry.
7. **Collapse:** `Service` → thin composition root (construct collaborators, register handlers, own `serve_forever`/`_shutdown`); `web_thread.join(timeout=2)` after shutdown (today fire-and-forget); `_shutdown` gathers tracked connection tasks with a deadline before `db.close()`.

**Invariants per extraction:** RPC method names + JSON shapes unchanged (golden fixtures); plan state machine create → approve → run → review → restart/cancel, asserting DB blob and runtime state agree; `delegate_concurrency` respected under parallel `rpc_delegate_run`; `kill -9` mid-run → `recover_after_restart` marks interrupted, socket gone; grep-lint test: no `self.db.` calls on the event loop after step 5.

**Acceptance:** `service.py` < 700 lines; all 62 RPC names/shapes unchanged; e2e green; no `Service.__new__` hacks remain.

**Rejected alternative:** splitting into separate processes/services — would need an IPC layer for `plan_states`/`active`/`session_subs`/`delegate_sem` and reintroduce the races the single-loop design avoids. Keep one process; split modules.

## Phase 4 — Performance and routing (1–2 weeks)

1. **Single-writer DB + batched event ingestion.** One writer task owns the SQLite connection; `_pump_bridge` enqueues events; writer flushes in transactions (50 ms / 32 events), coalesces `update_run` activity writes (today 2 commits/event, `service.py:9007-9070`; at 60 events/s that's 120 commits/s on the loop).
2. **Event-driven scheduler.** Due-time heap + `asyncio.Event` set on enqueue; replace 100 ms `_scheduler_loop` poll (`service.py:8712-8721`) doing ~30 idle DB queries/s.
3. **Parallel, single-flight provider HTTP.** `asyncio.gather` over providers with a bounded executor; in-flight futures coalesce duplicate fetches; `mtime`-keyed keystore cache (today `credentials()` re-reads + parses the whole keystore per call, `providers.py:1273-1296`). Parallelize `rpc_providers_test` with a bounded semaphore; stop caching error results for the full 60 s TTL.
4. **Scored routing.** `resolve()` orders by `route_score` + `MetricsStore` history (success rate, latency, quota), static `BUILTIN_ORDER` as tie-breaker; keep role as a soft sort. Rewrite routing tests against a real registry + temp-DB `MetricsStore` (pattern from `tests/test_metrics.py:21-50`).
5. **N+1 fixes.** `rpc_status_get`/`rpc_session_list`: fetch once, bucket by instance; `latest_run_for_session` → single `LEFT JOIN` / window query.
6. **Bounds.** Plan-task semaphore (today unbounded, `service.py:476`/`3456`); `max_tui_sessions` cap; bounded deques for `plain_chunks`/`stderr_chunks` (`agents.py:475-476` — today whole stdout/stderr accumulates); trim `output_parts` by bytes (today O(n²) re-join, `service.py:2763-2768`); `session_subs` queues get `maxsize` + drop-oldest.
7. **Hive3D perf.** Merge static props by material (`BufferGeometryUtils.mergeGeometries`), `InstancedMesh` for repeated props (~3.8k draw calls at 100-worker cap → target < 1k); cap point lights to 2 (rest → emissive); change-hash skip in `applyData` (today 2.5 s full rebuild); prefilter by 2D distance before raycast (`world.js:2228`); adaptive DPR/shadow by rolling FPS. Keep pure modules (`model`/`movement`/`layout`/`mapview`) and the `?t=N` frozen-frame harness as-is — **no R3F migration** (no React in repo; pointer-lock custom loop is exactly what R3F would not simplify).

**Acceptance (measured, not asserted):** cold `fh models` latency = slowest provider, not sum; event pump ≤ 1 batched commit per flush window; scheduler idle DB queries = 0; Hive3D draw calls at 100 workers < 1k; worker add/remove cycles keep GPU memory flat.

**Deferred gate:** tmux control mode (`-C`) / `pipe-pane` replacing the 150 ms `pane_info`+`capture` fork pair (~13 forks/s/session) and SSE push replacing web/Hive3D polling — only if load is measured after 1–2 land; both are 2–5 day items with regression risk.

## Phase 5 — Surface completion and docs (1 week)

1. **CLI surface.** `fh project …` / `fh plan …` thin wrappers over the 17 existing `project_*` RPCs (today web-only; `plans.py`/`orchestrate.py` have no CLI surface at all); `fh runs [--limit N]`, `fh sessions [--instance NAME]`; `fh config get|set|list|check` over `settings.get`/`settings.update`; `load_config` warns on unknown keys / unparseable file instead of silent `except: pass` (`common.py:348-349`); `fh completion bash|zsh|fish` generated from `build_parser()` (stdlib only — no `argcomplete`).
2. **Versioning.** Single source — generate `pyproject.toml` + `adapter/package.json` versions from `common.VERSION` in a release script (today hand-synced in 3 places); document that the Python package version is the product version (`hive3d` 0.5.0 / `supercode` 0.1.0 have no stated relationship).
3. **Docs.** README 64 KB → landing page (install/quick start/links) + `docs/` (`providers`, `cli`, `web-api`, `projects`, `metrics-and-reviews`, `development`); spec updated for `metrics`/`reviews`/`verify`/`plandoc`/`review_restart` (today zero mentions) and §5 flags (`--provider`/`--model`); generate CLI command/flag table and provider table from code, CI-fails on drift; fix `.agents/skills/freehive/SKILL.md` bare commands (`fh providers` → `fh providers list`, `fh instance` → …) and complete the truncated frontmatter description; `CONTRIBUTING.md` (dev setup, fake-backend smoke test, provider-adding checklist, zero-dep constraint); `LICENSE` + `CHANGELOG.md` seeded from `hive3d/PLAN.md` §§13–17.

**Acceptance:** every command in `SKILL.md`/`README` runs; docs-drift CI green; `hive3d/` stays committed (already 25 files) and `dist/` build reproducible from `npm run build`.

## Phase 6 — Observability and hardening (1 week; parallelizable with Phase 5)

1. **Central logging.** `common.get_logger(__name__)` + `FH_LOG_LEVEL` + `RotatingFileHandler` (5 MB × 5) on `service.log`; replace `except …: pass` swallows (`common.py:348`, `db.py:261, 557`, `backend.py:178, 198`, `service.py:5955, 6550, 8348, 9208`) with `log.debug(..., exc_info=True)` / `log.exception`; `web.py` 500s log server-side with request id (today only returns exception text, never logs).
2. **Real health.** `/api/health` probes `rpc("service.status")` + DB ping with 1 s timeout, returns `503` with component status on failure (today static `{"ok": true}`); add `GET /api/metrics` Prometheus text from `usage_report()`.
3. **Shutdown races.** Track connection tasks; cancel → `asyncio.gather(..., return_exceptions=True)` with deadline → `web_thread.join(timeout=2)` → `db.close()`; second `SIGTERM`/`SIGINT` forces exit (`service.py:9439`).
4. **Fault-injection harness** (tests, `FH_BACKEND=fake`): provider 429 with `Retry-After`, 500 storm, slow-loris timeout, `kill -9` mid-run, corrupt config/DB, port-busy web start.
5. **Typing/lint gates.** `py.typed`; incremental `mypy` on new modules first; `ruff` in CI; coverage gate ≥ 60% on `metrics`/`providers`/`db` first.
6. **SSE decision gate** (from Phase 4): if polling load is still dominant after Phases 1–2 web changes, implement `GET /api/events` SSE (stdlib `asyncio` + chunked response) with polling fallback; otherwise leave polling.

**Acceptance:** corrupt config produces a visible warning, not silent defaults; `/api/health` returns 503 when the daemon is dead; forced shutdown exits within 5 s; fault-injection suite green in CI.

---

## Finding → phase map

| Review finding | Phase |
|---|---|
| `test_e2e.py` stubbed; `.bak` suites; 3F/2E baseline | Phase 0 ✅, 1.1 |
| Restored e2e suite red (18 failures, 9 errors) | 1.1 |
| Routing stubs (`route_call` 0.5, `get_provider_targets`) | Phase 1 ✅ (deleted), 4.4 (implement scored) |
| `service.py` god-class; 206 sync DB calls on loop | 2.1, 3 |
| Dead legacy plan code (~800 lines) | 1.3 |
| No transactions; broken migrations; no FK/CHECK; restart recovery gaps | 2.1–2.4 |
| `plan_states` vs DB blob dual truth | 2.5, 3.6 |
| LLM shell tests, no approval gate; `always_approve` | 1.5 |
| Stored XSS in `webui.py`; token in URL/`localStorage`; CSP | 1.6 |
| Uncancelable delegates; `timeout=None` freebuff | 1.4 |
| `TuiSession.close` fd race; tmux orphan; no orphan sweep | 1.4 |
| `HTTPException` escapes `_http_json`; orchestrator no failover; adapter drops headers; reset parsing | 1.7 |
| `finish_review` validation; reviewer independence; verify coverage bug; dependency retarget | 1.8 |
| `--json` pre-scan; no `fh project`/`config`; `inf`/`nan` timeouts; keystore non-atomic | 1.9, 1.7, 5.1 |
| Hive3D GPU leak; draw calls; point lights; polling | 1.10, 4.7 |
| `supercode-main` orphan + preview-proxy bypass | Phase 0 ✅ (deleted) |
| Hot paths: double commit/event, scheduler poll, N+1, unbounded buffers | 4.1, 4.2, 4.5, 4.6 |
| No logging outside `service.py`; static health; shutdown races | 6.1–6.3 |
| Packaging: adapter not in wheel; docs drift; `hive3d` untracked | 1.10, 5.2, 5.3 |
| No CI | 1.11 |

## Definition of done (global)

- Each phase: all its acceptance tests pass, `python3 -m unittest discover -s tests` + e2e green, diff reviewed, committed on `remediation` before the next phase starts.
- Milestones: **v0.2.1** after Phase 1 (net + quick wins), **v0.3.0** after Phases 2–3 (data + split), **v0.4.0** after Phases 4–6.
- No phase introduces a runtime dependency, a new process, or a behaviour change without a test that would fail on the old code.
