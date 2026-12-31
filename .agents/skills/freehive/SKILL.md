---
name: freehive
description: "Use the FreeHive `fh` CLI to aggregate free-tier LLM APIs and use them as subagents. Call `fh delegate` for one-shot text subagent work (roles: general, researcher, reviewer, coder, planner, critic, summarizer), inspect ready providers with `fh providers` and `fh subagents`, check model quotas and limits with `fh limits`, run background coding-agent tasks in a workspace with `fh run`, `fh wait`, approvals, `fh result` and `fh send`, and inspect sessions with `fh diagnostics`. Installed coding agents can be used directly: the Freebuff TUI (`--agent freebuff-tui`), `omp`, `amp` and `interpreter`; live Freebuff TUI sessions are controlled with `fh tui` and the web dashboard (`fh web`). The background service runs a local dashboard and JSON API for all agents, approvals, limits, API key management and TUI sessions; `fh web` prints its URL. Coding agents can call other free providers with a nested `subagent` tool."
compatibility: Requires Linux, Python 3.10+, Node.js 18+, and the FreeHive `fh` CLI on PATH (or ./bin/fh in the repository). Requires a local per-user background service and at least one ready free or local provider.
metadata:
  version: "2.0"
---

# FreeHive (`fh`)

`fh` turns free-tier OpenAI-compatible LLM APIs into subagents for another AI
agent. There are three ways to use it:

- **`fh delegate`** — blocking, one-shot subagent call. Returns text directly.
  No workspace, file, or shell access. Best for research, review, planning,
  summarization, critique, or a second opinion.
- **`fh run`** — non-blocking background coding-agent run in a workspace
  instance. The coding agent can edit files, run approved shell commands, and
  call other free providers with a nested `subagent` tool.
- **Freebuff TUI** — the installed `freebuff` CLI can act as the coding agent
  instead of the provider adapter: create an instance with
  `fh instance create <name> --dir <path> --agent freebuff-tui`, or call it
  one-shot with `fh delegate --agent freebuff-tui`. Live TUI sessions can be
  viewed and controlled with `fh tui` and the web dashboard (`fh web`).
- **External CLI agents** — the installed `omp`, `amp` and Open Interpreter
  (`interpreter`) CLIs can also act as the coding agent for runs and one-shot
  delegation with `--agent omp|amp|interpreter`. Only `omp` accepts `--model`.
  FreeHive passes its managed provider keys to these agents as environment
  variables where needed; `amp` uses its own `AMP_API_KEY` credential.

**Always pass `--json` in automation** (or set `FH_JSON=1`). JSON goes to
stdout. Errors are JSON objects with `error`, `exit_code` and often `hint` on
stdout. Do not parse human output.

## Project and API Overview

The FreeHive API allows managing projects, tasks, and reviews. The reviewer can restart any task in the plan tree with feedback and task restarts accept `feedback` text. Reviewers can provide feedback during restarts, which is included in the next worker prompt. The reviewer can restart any task in the plan tree, not just the task under review. The API fields include `review_feedback`, `review_restarts`, and `review_feedback_history`, and the `dependents` flag controls whether to reset transitive dependents during a restart. Routes include `GET /api/projects/<name>/reviews` and `POST /api/projects/<name>/tasks/<task>/review`.

## CLI commands

- `fh providers list` / `fh providers test [provider]` / `fh providers reset [provider]`
- `fh models`, `fh limits`, `fh subagents`
- `fh delegate`, `fh run`, `fh send`, `fh wait`, `fh result`
- `fh approve`, `fh deny`, `fh status`, `fh logs`, `fh cancel`
- `fh instance create|list|remove`
- `fh schedule add|list|remove`
- `fh service start|stop|restart|status`
- `fh auth set|status|remove`
- `fh usage`, `fh diagnostics`
- `fh tui list|start|view|send|key|resize|chat|stop`
- `fh web`, `fh guide`, `fh version`

The background service is `fhd` (normally started by `fh`). Errors in `--json`
mode are one JSON object on stderr with `error` and `exit_code`.

Coding agents can call other free providers with a nested tool block:

```json
{"tool": "subagent", "role": "reviewer", "prompt": "Review the patch."}
```
