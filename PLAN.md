# FreeHive Remediation Plan

- **Status:** Draft — for approval. No code changed by this plan.
- **Date:** 2026-12-31
- **Source:** 12 parallel reviews (service, CLI, providers, web, lifecycle, data/metrics, Hive3D, JS adapter/supercode, security, tests/reliability, docs/packaging, perf/concurrency).
- **Baseline (verified 2026-12-31):** HEAD `f2e65f5` + 72 uncommitted paths; Python 3.14.10, Node v26.15.1; `python3 -m unittest discover -s tests` → **76 tests, 3 failures, 2 errors** in 0.67s; `tests/test_e2e.py` is 3 bytes; `git ls-files hive3d/` = 0 files; `supercode-main/` already deleted in the working tree (uncommitted).

## Principles (constraints, decided up front)

| Decision | Rationale |
|---|---|
| Zero runtime dependencies (`pyproject.toml: dependencies = []`) | `bin/fh` works from a bare checkout; every proposed framework (FastAPI, Click, httpx, R3F) was rejected for this reason. |
| Single-process, single-user, local daemon | One SQLite connection, in-memory `plan_states`/`active`, one `asyncio` loop, `fcntl` single-instance lock. Process split / Postgres / event sourcing rejected: would need IPC for every shared structure and reintroduce the races the design avoids. |
| Keep SQLite, fix the access layer | WAL + `busy_timeout` is right; missing transactions/migrations/constraints are the problem. |
| Keep stdlib `argparse`, `http.server`, vanilla Three.js | Behaviour fixes, not framework migrations, are what the reviews found. |
| `supercode-main/`: delete (commit the working-tree deletion) | Orphaned predecessor; nothing imports it; its preview proxy is an unauthenticated auth bypass. Only ideas worth porting: Issues markdown board, plan auto-follow. |
| Implement scored routing, don't just delete the stubs | `metrics.py` scoring exists and is tested; the stub `route_call`/`get_provider_targets` are unused — delete them now, wire `route_score` into `resolve()` later. |
| Resume plans on restart, don't fail them | Queued runs already resume via the scheduler; plans should get the same guarantee. |
| Every phase independently shippable; suite green before the next phase starts | The current repo has no safety net, so no phase may merge red. |

## Phase 0 — Freeze the baseline (0.5 day)

Goal: a reproducible starting point so later diffs are reviewable.

1. Branch `remediation` off current HEAD.
2. Commit the working tree as `wip: pre-remediation snapshot (unreviewed)` — including the `supercode-main/` deletion. (Do not squash; later commits are real changes.)
3. Record baseline: `python3 -m unittest discover -s tests` output, `git status --short`, `wc -l freehive/*.py` — save as `docs/remediation-baseline.md` (or just commit the log).
4. Add `*.bak` / `*.new.bak` to `.gitignore` (do not delete `.bak` files yet — Phase 1 restores one).

**Acceptance:** clean tree on `remediation`; baseline failure list (3F/2E, all in `test_metrics_routing.py`) recorded.

## Phase 1 — Restore the safety net (2–4 days)

Goal: green suite + CI, before any behaviour change. This is the gate for everything else.

### 1.1 Restore the e2e suite

- Diff `tests/test_e2e.py.bak` (4,951 lines, 45 tests) vs `tests/test_e2e.py.new.bak` (5,016 lines, 45 tests) — reviewers found a 65-line delta; read it, pick the newer/correct version, do **not** blindly restore.
- Restore into `tests/e2e/test_e2e.py` (separate from unit tests; it needs tmux/fakes). Keep fakes at `tests/` top level (`fake_cli.py`, `fake_freebuff_tui.py`, `fake_omp.py` — note `fake_cli`/`fake_freebuff_tui` are currently unreferenced by any live test).
- Delete both `.bak` files. Add a CI guard: `test -z "$(git ls-files '*.bak')"`.
- Restore the 3 vacuous `pass` tests in `tests/test_review_restart_service.py:19-29` with real tests using the `Service.__new__` + fake-DB pattern from `tests/test_planning.py`, or delete the file if `test_review_restart.py` covers it (check first).

### 1.2 Remove the routing stubs (not a feature change — they're dead)

- Delete `freehive/service.py:358-396` `route_call()` and `:343-356` `usage_report()` (no production callers; real routing is `registry.resolve` via `_resolve_route`, `service.py:1674`).
- Delete `freehive/providers.py:2100-2141` `get_provider_targets()` (fabricates `{"name": "default"}` accounts, hard-codes `score: 0.5`).
- Delete `tests/test_metrics_routing.py` (patches the module attribute, then calls the directly-imported name — tests nothing; the 3 failures + 2 errors in the baseline are all here).
- Real scored routing is Phase 5.4. No production behaviour changes.

### 1.3 Add the missing test harnesses (prerequisite for Phase 2 fixes)

- `tests/test_cli.py`: `build_parser()` / `main()` — `--json` placement (after `--`, as an option value, `--json=1`), exit codes, numeric validation (`inf`/`nan` rejection, Phase 2.6). Currently no test imports `freehive.cli` at all.
- `tests/test_providers.py`: inject a transport callable into `_http_json` (default `urllib.request.urlopen`); table tests for `_classify_http_error` (401/402/404/429/5xx/timeout), `parse_rate_limit_headers`, `_parse_reset_seconds`, `chat_completion` response shapes. Currently `providers.py` has **zero** test imports.
- `tests/test_web.py`: path jail (`web.py:92-117`), token compare, error-response shape.

### 1.4 CI

- `.github/workflows/ci.yml`: Python 3.10 / 3.12 / 3.13 matrix → `python3 -m unittest discover -s tests -v`; separate e2e job (`discover -s tests/e2e`, initially `continue-on-error: true`, flip after 3 green runs); `hive3d`: `npm ci && npm test && npm run build`; `node --check adapter/agent.mjs`; `ruff check` (add minimal `[tool.ruff]` config); `mypy freehive` with `service.py` excluded initially; `git ls-files '*.bak'` guard.
- Add `[tool.pytest]`-free config only if needed — unittest is the runner; do not adopt pytest mid-remediation.

**Acceptance:** `python3 -m unittest discover -s tests` green; CI green; e2e restored and running; no `*.bak` tracked.

**Risks:** e2e flake from tmux/subprocess timing — mitigate with `FH_BACKEND=fake` and the existing `IsolatedAsyncioTestCase` pattern (no `time.sleep` in current suite).

## Phase 2 — Security and correctness (P0/P1) (1.5–2.5 weeks)

Order inside the phase: 2A (RCE/cancellation) → 2C (lifecycle) → 2B (web) → 2D/2E/2F.

### 2A. Execution safety

| # | Fix | Evidence | Acceptance test |
|---|---|---|---|
| 2A-1 | `verify._run_command` (`verify.py:228-236`): argv-only execution, **no `create_subprocess_shell`**, secret-free env allowlist (`PATH`, scoped `HOME`, `FH_PROJECT_DIR` only), resource limits | LLM-authored test strings from `service.py:2435`/`3270` currently run with `env=os.environ.copy()` | Test: test command containing `$(cat ~/.local/share/freehive/keystore.json)` runs without shell expansion; env has no `*_API_KEY` |
| 2A-2 | Plan approval is a real gate: expand every shell `command` test in the approval diff, require explicit "I reviewed the shell test commands" checkbox before `rpc_project_plan_approve` (`service.py:3403`); treat `PLAN.md` content as untrusted, delimited data in orchestrator prompt | `webui.py:1540-1546` hides tests in collapsed `<details>`; button always visible | UI test: approve blocked without checkbox; approval payload records reviewed state server-side |
| 2A-3 | Remove persistent `always_approve` (`service.py:4620-4628`, `1297-1299`, `webui.py:2960-2993`): replace with session-scoped "approve all for this run", never auto-approves `shell` kind | One click = permanent shell access for all future agents | Test: `shell` approval still waits even in session-approve-all mode |
| 2A-4 | Adapter `runShell` (`adapter/agent.mjs:359`): explicit env allowlist instead of `process.env` inheritance | Safe today only because `backend.py:101-135` scrubs; direct runs leak | Node test: shell child cannot see `*_API_KEY` |
| 2A-5 | Provider HTTP redirect policy (`providers.py:833-849`, `agent.mjs:929`): disable redirects or allow same-host only, strip `Authorization` on cross-host redirect; require `https://` except loopback (`127.0.0.1`/`localhost`) | Key can be carried to attacker host via 3xx | Stub-transport test: redirect to other host drops header |
| 2A-6 | `web.py:686-694`: reject negative `Content-Length` (currently `rfile.read(-1)` = read-until-EOF); `/api/delegate` gets a finite server-side cap (was `timeout=None`) | DoS / thread pin | Test: negative length → 400 |

### 2B. Web / auth

- Externalize `webui.py`'s single 203 KB `INDEX_HTML` string (`webui.py:3`) into `freehive/static/app.css` + `app.js`; replace all ~72 `onclick="…(' + esc(x) + "')"` with `data-action`/`data-id` attributes + one delegated listener; then CSP `script-src 'self'` (drop `'unsafe-inline'`). This fixes the stored-XSS class (HTML-decode breaks out of JS string literal; task ids from `plandoc.py:234` are unvalidated) and makes the JS lintable/testable.
- Auth: token exchange → `HttpOnly; SameSite=Lax` session cookie, short TTL, revocable; remove `?token=` acceptance (`web.py:671-681`) and `localStorage` token (`webui.py:214`); `fh web` prints token separately, not embedded in URL/JSON (`cli.py:1615-1646`).
- Non-loopback bind: require explicit opt-in flag; add auth-failure throttling (backoff per remote address) in `Handler._authorized`.
- Route table in `web.py` (method, segments, body schema, timeout) replacing 400-line `if` chains (`web.py:258-631`); every route gets a finite timeout; `overview` uses `asyncio.gather` instead of eight sequential `asyncio.run` calls; pre-encode `INDEX_HTML` once; `hive3d` assets get `Cache-Control: public, max-age=31536000, immutable` + `ETag` (hash filenames already guarantee correctness).
- Keep: path jail (`web.py:92-117`), `hmac.compare_digest`, `X-FH-Token` custom header, `0600` socket/token files, `esc()` discipline in text contexts.

**Acceptance:** grep finds zero inline `onclick` in served assets; CSP header has no `unsafe-inline`; `?token=` rejected; XSS payload test (task id `');alert(1)//`) renders inert; `web.py` handler errors return generic 500 + request id, logged server-side.

### 2C. Lifecycle / cancellation

- **Delegates cancellable:** `service.py:7644` (`_tui_delegate`) and `:7768` (`_external_delegate`): wrap `await task.run(...)` in `try/except asyncio.CancelledError: await task.cancel(); raise`. Finite timeout floor everywhere: `service.py:7451, 4149` `call_timeout=None` for freebuff → `min(provider_timeout, remaining)`; `_http_json` rejects `timeout=None`.
- `TuiSession.close()` (`tui.py:1228-1272`): single-owner, lock-guarded state machine `RUNNING → CLOSING → EXITED`; only the reader thread closes the fd; mark tmux session dead only after `kill_session` succeeds.
- `tmux.create_session` (`tmux.py:200-235`): `try/except` around post-create config → `kill_session` before re-raising. Startup orphan sweep in `TuiManager._restore`: kill `fh_*` sessions not in the restored set.
- `_tmux_loop` (`tui.py:1027-1060`): transient `pane_info`/`capture` errors retry a few times before declaring pane death.
- `CliAgentTask` (`agents.py:~560`): if `returncode is None` after reader cancellation, `killpg(SIGKILL)` + reap; cap stderr (copy `backend.py:171-188` bounded-tail pattern).
- `NodeBridge.send` (`backend.py:154-164`): report liveness, don't swallow closed-stdin; `FakeBridge.force_close` (`backend.py:340-348`) enqueues terminal `cancelled` result before cancelling.
- Unify secret scrubbing: one `common.scrub_secret_env(env, registry=None)` deriving names from the registry + `*_API_KEY`/`*_TOKEN` rule; replace the 3 identical 27-prefix copies (`tmux.py:22`, `tui.py:113`, `backend.py:93`) and the divergent `agents.py:201-248` version.
- Caps: `TuiManager` max live sessions (e.g. 8); align `freebuff_available()` (`tui.py:724`) with `agents.binary_available` `os.X_OK` check.

**Acceptance:** kill `fh delegate` mid-flight → child process group dead within 2s; cancel during TUI create → no orphan `fh_*` tmux session; double `close()` safe; `TuiManager.create` failure leaves no session.

### 2D. Provider correctness

- `_http_json` (`providers.py:833-884`): catch `http.client.HTTPException` (`BadStatusLine`, `IncompleteRead`, `RemoteDisconnected`) → `ModelCallError(kind="network")`. Currently propagates past failover and health recording.
- `_call_project_orchestrator` (`service.py:4143`): loop over `targets` with failover + per-attempt health recording (today only `targets[0]`).
- `adapter/agent.mjs:1164-1193` `validateTargets()` / `906-932` `callModel`: carry `sessionHeader`/`extraHeaders`/`flavor`; auth header wins on collision. Add Python↔JS target-shape test.
- `_parse_reset_seconds` (`providers.py:752-773`): epoch seconds (`> 1e9` → subtract `time.time()`), ISO-8601 durations (`PT1H30M`); keep raw `reset` for display.
- Retry transient kinds (`network`, `timeout`, `server`, `rate_limit` with `Retry-After`) in-place with jittered backoff, before moving to the next target; add jitter to `_cooldown_seconds` (`service.py:883-895`). Keep cooldown as circuit breaker.
- `_build_provider` (`providers.py:635-636`): merge override `models` with built-ins unless `models_replace: true`.
- Delete dead helpers: `providers.fetch_model_ids` (`:1108`), `keychain.resolve_key` (`:179`), `keychain.credential_source` (`:188`); delete duplicated coercion helpers `providers._as_bool`/`_as_str_list` (use `common.py:278, 270`).

### 2E. Data correctness (light — full layer is Phase 3)

- `finish_review` (`metrics.py:585-675`): validate via single `reviews.validate_review` rules (integer scores 1–5, `overall` recomputed); transitions `pending → completed|failed` only; clear `error` on completion.
- Reviewer independence: `rpc_project_task_review` resolves reviewer via `reviews.choose_reviewer_target` / `is_independent` (`reviews.py:484-551`, currently zero callers); reject same provider/model/account as worker.
- `verify.run_tests` (`verify.py:317-318`): drop the `if linked` guard so unlinked requirements report `uncovered` (today a non-empty-answer test passes any plan).
- `plandoc._resolve_dependency` (`plandoc.py:180-213`): build `old_ids` from **all** existing ids; identity-first resolution (today a renamed task silently binds a dependency to `assigned_ids[0]`); allow explicit `null` to clear inherited fields.
- `plandoc.normalize_manual_tasks` (`plandoc.py:310-328`): preserve runtime keys (`review_feedback`, `review_restarts`, `continuation`, `verification`) on edit/approval; split definition normalization from runtime reset.
- `_apply_review_restarts` (`service.py:3571-3660`): gate `rpc_project_task_review` on runnable plan status, or launch resume for any old status flipped to `running` (zombie-plan fix).
- `_promote_schedules` (`service.py:8725-8746`): per-schedule `try/except` (one bad schedule currently starves the tick); idempotency guard lands in Phase 3.

### 2F. CLI correctness

- `--json` becomes a real flag on a shared parent parser attached to every subparser (`cli.py:2367-2377` pre-scan deleted); `fh --version` routes through the same code path as `fh version`.
- Typed numeric args: `positive_finite_float` / `positive_int` for `--timeout`, `--rows`, `--cols` (reject `inf`/`nan` client-side; add `math.isfinite` server-side, reusing `_setting_float` pattern `service.py:1220`).
- `fh service stop` human output branches on `stopped` (`cli.py:1670-1682` — currently prints "stopped" unconditionally).
- JSON errors → stderr (stdout→stderr is a deprecation note in `guide`/`README`; exit codes unchanged).
- `fh web --json`: drop the bare `token` field (URL is sufficient).
- Extract `read_stdin_text(what)` used by `read_prompt` and `cmd_tui_send` (`cli.py:1554-1575`).
- Single auth-status builder shared by CLI and service (`cli.py:1698-1908` vs `service.py:1828-1974` — response shapes already differ); CLI keeps local no-autostart behaviour via the shared builder.
- `guide_data()` (`cli.py:1919-2016`): generate provider list from `ProviderRegistry` instead of a hardcoded string.

**Acceptance (Phase 2):** all 2A–2F acceptance tests pass; `python3 -m unittest discover -s tests` + e2e green; security review re-run on changed files (no shell from LLM input, no inline handlers, no `?token=`, no unbounded freebuff call).

## Phase 3 — Data layer (1.5–2 weeks)

Goal: make SQLite a transactional store, and make restart recovery total.

1. **Transaction API + writer lock.** `Database.transaction()` context manager issuing `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`; one `threading.RLock` owned by `Database`; `MetricsStore` routes through it (kill `db.py:273-277` commit-per-statement for multi-statement ops). Fixes: `delete_project` orphaning `project_agents`, `MetricsStore.register_key` (`metrics.py:372-397`) leaving zero active keys mid-crash, `create_notification` prune race.
2. **Versioned migrations.** `migrations.py` with explicit `v1→…→vN` steps, `PRAGMA table_info` guards, fail loudly, stamp `meta.schema_version` only after all migrations commit. Replace `db.py:254-264` `_migrate()` (handles one column, swallows all exceptions, stamps `"6"` unconditionally).
3. **Constraints.** `PRAGMA foreign_keys = ON` per connection; `CHECK (status IN …)` on status columns; FKs with `ON DELETE CASCADE`/`SET NULL`. Add `plan_version INTEGER` + optimistic `WHERE version = ?` in `set_project_plan` (today ~35 read-modify-write call sites against the shared `plan_states` dict, last-writer-wins).
4. **Unified startup recovery.** One pass over: runs, plans in `running` **or** `planning` (today `fail_running_plans`, `db.py:693-707`, misses `planning` → stuck "Planning…" forever), pending `task_reviews`, pending schedules (promote with `schedules.run_id` uniqueness guard / `INSERT … ON CONFLICT`). Prefer **resuming** unfinished plans via `_resume_project_plan` for plans with pending/running tasks.
5. **Plan storage split.** `plans` + `plan_tasks` tables (one row per task; `depends_on` as JSON array; `review_feedback` as child table). Dual-read shim for one release, then migrate `set_project_plan` call sites. Removes the JSON-blob race and makes `fail_running_plans`/resume plain `UPDATE`s.
6. **Metrics wiring, async.** Queue model-call events → writer task, batched inserts, cached `key_id` resolution (today `_handle_metric_event`/`_record_model_call_metric`, `service.py:2308-2395`, have no callers and `metric_calls` stays empty; wiring them naively would add 2 commits/call under a global lock). Batch the review→worker-call join in `usage_report` (`metrics.py:769`) into one query; partial unique index on `task_reviews(project, task_id, task_attempt) WHERE status='completed'`. `_handle_metric_event` `ok` becomes tri-state (today missing `ok`/`error_type` counts as success).
7. **Retention.** Prune `events`/`metric_calls`/`task_reviews` (older than N days / per-session cap); pre-aggregated daily rollups (`metric_rollups`) for `usage_report`/`rpc_usage_get`. Add `CHECK (json_valid(...))` on JSON columns + one shared decode helper (today several bare `json.loads(run["changed_files"] or "[]")` raise on corrupt rows).
8. **Centralize validation.** One dependency-graph utility for `review_restart.restart_closure`, `Service._plan_dependent_ids`, `Service._plan_dependency_ids`; enforce `max_restarts` inside `apply_review_feedback` (today dead parameter); single `MAX_FEEDBACK_CHARS` and single restart-limit constant.

**Acceptance:** crash-injection tests (`kill -9` mid-multi-statement op → no partial state; restart → every plan/review/schedule resolved, no duplicates); migration from a v1 DB fixture succeeds and fails loudly on corrupt input; `usage_report` credits the correct attempt after a retry.

## Phase 4 — Split `service.py` (2–3 weeks)

Prerequisite: Phases 1–3 green. `service.py` is 9,475 lines, `Service` has 193 methods / 62 `rpc_*` handlers; tests pin its shape via `Service.__new__` hacks (`test_planning.py:340, 472, 678`).

1. **Characterization first.** `make_service()` fixture (temp dir + fake backend) used by all service tests; golden RPC tests for `service_status`, `run_list`, `project_list`, `diagnostics_get` (fake backend). Delete `__new__` hacks before refactoring, not during.
2. **Pure extraction:** `views.py` (`*_view`, formatters), prompt builders, `_extract_project_plan_full` → `plans.py` helpers. Zero behaviour change.
3. **Leaf state:** `settings.py` (atomic config, immutable snapshot, `delegate_sem` reads limit at acquisition instead of being swapped mid-flight — `service.py:1433`), `health.py` (provider/account health, cooldowns, limits), `notifications.py`.
4. **Transport:** `rpc.py` — replace `getattr(self, "rpc_" + method.replace(".", "_"))` dispatch (`service.py:691-696`) with an explicit `{method: handler}` registry; generic 500 + correlation id logged server-side; per-handler timeout.
5. **Run engine:** `runs.py` + `delegates.py`; introduce `async def db_call(...)` → `asyncio.to_thread` and apply to this module's DB calls only. Break the `plans ↔ runs` cycle by putting task-execution core in `runs.py`; `plans.py` calls it.
6. **Projects/plans:** `projects.py`, `plans.py`; delete the legacy runners (`_run_project_plan_legacy` 5255–5329, `_run_plan_tasks_legacy` 6111–6655, `_extract_project_plan_legacy` 2519–2599, `_extract_project_plan` 2514–2516 — zero callers) in the same commit as the move; add a call-graph test asserting `_run_project_plan → _run_plan_tasks` is the only entry.
7. **Collapse:** `Service` → thin composition root (construct collaborators, register handlers, own `serve_forever`/`_shutdown`); `web_thread.join(timeout=2)` after shutdown (today fire-and-forget); `_shutdown` gathers tracked connection tasks with a deadline before `db.close()`.

**Invariants per extraction:** RPC method names + JSON shapes unchanged (golden fixtures); plan state machine create → approve → run → review → restart/cancel, asserting DB blob and runtime state agree; `delegate_concurrency` respected under parallel `rpc_delegate_run`; `kill -9` mid-run → `recover_after_restart` marks interrupted, socket gone; grep-lint test: no `self.db.` calls on the event loop after step 5.

**Acceptance:** `service.py` < 700 lines; all 62 RPC names/shapes unchanged; e2e green; no `Service.__new__` hacks remain.

**Rejected alternative:** splitting into separate processes/services — would need an IPC layer for `plan_states`/`active`/`session_subs`/`delegate_sem` and reintroduce the races the single-loop design avoids. Keep one process; split modules.

## Phase 5 — Performance and routing (1–2 weeks)

1. **Single-writer DB + batched event ingestion.** One writer task owns the SQLite connection; `_pump_bridge` enqueues events; writer flushes in transactions (50 ms / 32 events), coalesces `update_run` activity writes (today 2 commits/event, `service.py:9007-9070`; at 60 events/s that's 120 commits/s on the loop).
2. **Event-driven scheduler.** Due-time heap + `asyncio.Event` set on enqueue; replace 100 ms `_scheduler_loop` poll (`service.py:8712-8721`) doing ~30 idle DB queries/s.
3. **Parallel, single-flight provider HTTP.** `asyncio.gather` over providers with a bounded executor; in-flight futures coalesce duplicate fetches; `mtime`-keyed keystore cache (today `credentials()` re-reads + parses the whole keystore per call, `providers.py:1273-1296`). Parallelize `rpc_providers_test` with a bounded semaphore; stop caching error results for the full 60 s TTL.
4. **Scored routing.** `resolve()` orders by `route_score` + `MetricsStore` history (success rate, latency, quota), static `BUILTIN_ORDER` as tie-breaker; keep role as a soft sort. Rewrite routing tests against a real registry + temp-DB `MetricsStore` (pattern from `tests/test_metrics.py:21-50`).
5. **N+1 fixes.** `rpc_status_get`/`rpc_session_list`: fetch once, bucket by instance; `latest_run_for_session` → single `LEFT JOIN` / window query.
6. **Bounds.** Plan-task semaphore (today unbounded, `service.py:476`/`3456`); `max_tui_sessions` cap; bounded deques for `plain_chunks`/`stderr_chunks` (`agents.py:475-476` — today whole stdout/stderr accumulates); trim `output_parts` by bytes (today O(n²) re-join, `service.py:2763-2768`); `session_subs` queues get `maxsize` + drop-oldest.
7. **Hive3D perf.** Per-worker `dispose()` on removal (`world.js:1883-1890` — today leaks 6 materials, unique geometries, 2 `CanvasTexture`s per departing agent); merge static props by material (`BufferGeometryUtils.mergeGeometries`), `InstancedMesh` for repeated props (~3.8k draw calls at 100-worker cap → target < 1k); cap point lights to 2 (rest → emissive); change-hash skip in `applyData` (today 2.5 s full rebuild); `apiRequest` `AbortController` 10 s timeout (`api.js:41-57`); prefilter by 2D distance before raycast (`world.js:2228`); adaptive DPR/shadow by rolling FPS. Keep pure modules (`model`/`movement`/`layout`/`mapview`) and the `?t=N` frozen-frame harness as-is — **no R3F migration** (no React in repo; pointer-lock custom loop is exactly what R3F would not simplify).

**Acceptance (measured, not asserted):** cold `fh models` latency = slowest provider, not sum; event pump ≤ 1 batched commit per flush window; scheduler idle DB queries = 0; Hive3D draw calls at 100 workers < 1k; worker add/remove cycles keep GPU memory flat.

**Deferred gate:** tmux control mode (`-C`) / `pipe-pane` replacing the 150 ms `pane_info`+`capture` fork pair (~13 forks/s/session) and SSE push replacing web/Hive3D polling — only if load is measured after 1–2 land; both are 2–5 day items with regression risk.

## Phase 6 — Surface completion and docs (1 week)

1. **CLI surface.** `fh project …` / `fh plan …` thin wrappers over the 17 existing `project_*` RPCs (today web-only; `plans.py`/`orchestrate.py` have no CLI surface at all); `fh runs [--limit N]`, `fh sessions [--instance NAME]`; `fh config get|set|list|check` over `settings.get`/`settings.update`; `load_config` warns on unknown keys / unparseable file instead of silent `except: pass` (`common.py:348-349`); `fh completion bash|zsh|fish` generated from `build_parser()` (stdlib only — no `argcomplete`).
2. **Packaging.** Bundle `adapter/agent.mjs` inside the package (`freehive/adapter/` + `package_data`, or `data_files` + `MANIFEST.in`) so `pip install .` works without `FH_ADAPTER_DIR`; `pyproject.toml` gains `readme`/`license`/`authors`/`classifiers`; single version source — generate `pyproject.toml` + `adapter/package.json` versions from `common.VERSION` in a release script (today hand-synced in 3 places; `hive3d` at 0.5.0 and `supercode` at 0.1.0 have no stated relationship — document that Python package version is the product version); commit `hive3d/` (dist included, as `.gitignore:34-36` intends) or remove the exception and document the build step.
3. **Docs.** README 64 KB → landing page (install/quick start/links) + `docs/` (`providers`, `cli`, `web-api`, `projects`, `metrics-and-reviews`, `development`); spec updated for `metrics`/`reviews`/`verify`/`plandoc`/`review_restart` (today zero mentions) and §5 flags (`--provider`/`--model`); generate CLI command/flag table and provider table from code, CI-fails on drift; fix `.agents/skills/freehive/SKILL.md` bare commands (`fh providers` → `fh providers list`, `fh instance` → …) and complete the truncated frontmatter description; `CONTRIBUTING.md` (dev setup, fake-backend smoke test, provider-adding checklist, zero-dep constraint); `LICENSE` + `CHANGELOG.md` seeded from `hive3d/PLAN.md` §§13–17; archive `supercode-main` docs are gone with the deletion — no fiction to fix.

**Acceptance:** clean venv `pip install .` → `fh --help` and `FH_BACKEND=fake fh providers list` work with no `FH_ADAPTER_DIR`; every command in `SKILL.md`/`README` runs; docs-drift CI green.

## Phase 7 — Observability and hardening (1 week; parallelizable with Phase 6)

1. **Central logging.** `common.get_logger(__name__)` + `FH_LOG_LEVEL` + `RotatingFileHandler` (5 MB × 5) on `service.log`; replace `except …: pass` swallows (`common.py:348`, `db.py:261, 557`, `backend.py:178, 198`, `service.py:5955, 6550, 8348, 9208`) with `log.debug(..., exc_info=True)` / `log.exception`; `web.py` 500s log server-side with request id (today only returns exception text, never logs).
2. **Real health.** `/api/health` probes `rpc("service.status")` + DB ping with 1 s timeout, returns `503` with component status on failure (today static `{"ok": true}`); add `GET /api/metrics` Prometheus text from `usage_report()`.
3. **Shutdown races.** Track connection tasks; cancel → `asyncio.gather(..., return_exceptions=True)` with deadline → `web_thread.join(timeout=2)` → `db.close()`; second `SIGTERM`/`SIGINT` forces exit (`service.py:9439`).
4. **Fault-injection harness** (tests, `FH_BACKEND=fake`): provider 429 with `Retry-After`, 500 storm, slow-loris timeout, `kill -9` mid-run, corrupt config/DB, port-busy web start.
5. **Typing/lint gates.** `py.typed`; incremental `mypy` on new modules first; `ruff` in CI; coverage gate ≥ 60% on `metrics`/`providers`/`db` first.
6. **SSE decision gate** (from Phase 5): if polling load is still dominant after Phases 1–2 web changes, implement `GET /api/events` SSE (stdlib `asyncio` + chunked response) with polling fallback; otherwise leave polling.

**Acceptance:** corrupt config produces a visible warning, not silent defaults; `/api/health` returns 503 when the daemon is dead; forced shutdown exits within 5 s; fault-injection suite green in CI.

## Finding → phase map

| Review finding | Phase |
|---|---|
| `test_e2e.py` stubbed; `.bak` suites; 3F/2E baseline | 1.1, 1.2 |
| Routing stubs (`route_call` 0.5, `get_provider_targets`) | 1.2 (delete), 5.4 (implement) |
| `service.py` god-class; 206 sync DB calls on loop | 3.1, 4 |
| Dead legacy plan code (~800 lines) | 4.6 |
| No transactions; broken migrations; no FK/CHECK; restart recovery gaps | 3.1–3.4 |
| `plan_states` vs DB blob dual truth | 3.5, 4.6 |
| LLM shell tests, no approval gate; `always_approve` | 2A-1, 2A-2, 2A-3 |
| Stored XSS in `webui.py`; token in URL/`localStorage`; CSP | 2B |
| Uncancelable delegates; `timeout=None` freebuff | 2C |
| `TuiSession.close` fd race; tmux orphan; no orphan sweep | 2C |
| `HTTPException` escapes `_http_json`; orchestrator no failover; adapter drops headers; reset parsing | 2D |
| `finish_review` validation; reviewer independence; verify coverage bug; dependency retarget | 2E |
| `--json` pre-scan; no `fh project`/`config`; `inf`/`nan` timeouts; keystore non-atomic | 2F, 6.1 |
| Hive3D GPU leak; draw calls; point lights; polling | 5.7 |
| `supercode-main` orphan + preview-proxy bypass | Phase 0 (deletion) |
| Hot paths: double commit/event, scheduler poll, N+1, unbounded buffers | 5.1, 5.2, 5.5, 5.6 |
| No logging outside `service.py`; static health; shutdown races | 7.1–7.3 |
| Packaging: adapter not in wheel; `hive3d` untracked; docs drift | 6.2, 6.3 |

## Definition of done (global)

- Each phase: all its acceptance tests pass, `python3 -m unittest discover -s tests` + e2e green, diff reviewed, committed on `remediation` before the next phase starts.
- Milestones: **v0.2.1** after Phases 0–2 (net + security), **v0.3.0** after Phases 3–4 (data + split), **v0.4.0** after Phases 5–7.
- No phase introduces a runtime dependency, a new process, or a behaviour change without a test that would fail on the old code.
