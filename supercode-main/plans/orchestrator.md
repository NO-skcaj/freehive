# Multi-agent orchestrator — plan

## Goal

Give SuperCode a "task → many agents working in parallel" flow:

1. You type one task.
2. It is split into focused subtasks.
3. Each subtask is dispatched to a different agent session at once.
4. Overlapping files are handled safely.
5. Prompts are typed into each TUI like a human would (no CLI flags/API
   injection), so tools that misbehave when prompted programmatically still work.

---

## 1. UI: new **Orchestrate** tab

- Task box + **Split task** button.
- Plan preview: editable list of subtasks, each with:
  - title, instructions/prompt, files/likely scope, assigned agent,
    status (queued / needs approval / running / done / failed / conflict).
- Run controls: concurrency limit (e.g. max 4), **Start**, **Pause**,
  **Cancel**, **Retry failed**.
- Live view: subtask cards with the session it spawned, status dot,
  session link, and output summary.
- History of past orchestrator runs.

## 2. Task splitting

- Default: a **planner step** generates a structured task list (JSON/markdown),
  not free prose.
- The planner prompt asks for: id, title, prompt, expected files, dependencies,
  `can-run-in-parallel` flag.
- The plan is shown for approval before any worker starts. Manual editing
  always allowed.
- Fallback: if the planner fails, the user can paste their own subtasks or
  point it at an existing `PLAN.md`.

## 3. Dispatch + human-like typing

New server module `src/orchestrator.js`:

- Create tmux sessions through the existing `tmux.create`.
- New `tmux.typeHuman(name, text)`:
  - sends prompts line-by-line in small chunks,
  - randomized jitter (e.g. 25–70ms), occasional short pauses,
  - uses `send-keys` for Enter instead of bracketed paste for multi-line prompts,
  - never uses another agent's API/CLI prompt flags.
- Track active run/subtask → tmux session name so the UI can open any terminal.

*Why this is a separate layer:* it lets us add per-agent typing styles later
(some TUIs submit on newline differently) without changing the orchestrator logic.

## 4. Same-file conflict handling

Two modes, chosen per run:

### A. Git worktree mode (recommended when repo is clean)

- Each worker gets its own branch/worktree under `.supercode/worktrees/<run>/<task>`.
- Workers operate independently.
- On completion, merge branches back in a safe order; conflicts go to a
  **Conflict** state for the user (or a merge-specialist agent), never silently
  overwritten.

### B. Shared-folder mode

- Planner declares files/paths each subtask will touch.
- Overlapping subtasks are:
  - sequenced with dependencies, or
  - combined into one worker, or
  - blocked at preview time with a warning.
- File lock registry prevents two workers starting on the same scope; coarse
  fallback lock if unknown.

Also: refuse overlapping write scopes in parallel by default. Read-only tasks
can run anywhere in parallel.

## 5. Completion / monitoring

- Reuse the existing server-side activity monitor.
- A worker is considered **done** when:
  - it returns to idle after being busy, and
  - its summary/result marker exists (instructed in prompt, e.g. a per-task
    result file), and
  - optionally a bounded "no activity" timeout.
- Capture the final output summary (existing `summarizeSession`-like helper,
  improved for structured result files).
- Transition to next dependent subtask automatically.
- Failures/timeouts show in UI with a Retry button.

## 6. Persistence & API

- Run state under `.supercode/orchestrator/<runId>.json` (safe to inspect/delete).
- API routes:
  - `POST /api/orchestrate/plan` — task → proposed plan
  - `POST /api/orchestrate/runs` — start/approve a plan
  - `GET /api/orchestrate/runs/:id` — statuses
  - `POST /api/orchestrate/runs/:id/actions` — pause/cancel/retry
- Reuse tmux list + capture. No new DB.

## 7. Safety / guardrails

- No automatic commits from workers; merges only produce worktrees/branches.
- Concurrency cap (default 3–4), per-project toggle.
- Preview step is mandatory before spawning sessions.
- Each worker gets explicit instructions on scope and when to stop.
- If a repo is dirty / not git, force shared-folder mode and warn.

## 8. Build order

1. **Phase 1 — manual parallel dispatch:** UI to create multiple subtasks,
   assign agents, spawn sessions, humanized typing, status view. No auto-split,
   no worktrees.
2. **Phase 2 — file scopes + conflicts:** path locks / dependency ordering /
   shared-folder safety.
3. **Phase 3 — auto planner:** split task into structured subtasks with
   approval screen.
4. **Phase 4 — git worktrees + merge flow**, failure retry, run history.
5. **Phase 5 — polish:** agent-specific typing profiles, notifications on run
   completion, resume runs.

### Main risks

- Prompt delivery quirks per TUI (needs per-agent typing profiles; we design
  for that).
- Merge conflicts need a clear user decision UI, not automatic resolution.
- Task splitting quality depends on planner prompt; approval step keeps it safe.
- Long-running agents can drift; status/result-file contract helps.

**Next step:** if this looks right, start with Phase 1 (manual parallel dispatch
+ humanized typing + status board). It proves the riskiest part
(dispatch/detection) before adding auto-splitting and worktree merging.
