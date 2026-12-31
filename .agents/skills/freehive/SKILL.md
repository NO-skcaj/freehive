---
name: freehive
description: "Use the FreeHive `fh` CLI to aggregate free-tier LLM APIs and use them as subagents. Call `fh delegate` for one-shot text subagent work (roles: general, researcher, reviewer, coder, planner, critic, summarizer), inspect ready providers with `fh providers` and `fh subagents`, check model quotas and limits with `fh limits`, run background coding-agent tasks in a workspace with `fh run`, `fh wait`, approvals, `fh result` and `fh send`, and inspect sessions with `fh diagnostics`. Installed coding agents can be used directly: the Freebuff TUI (`--agent freebuff-tui`), `omp`, `amp` and `interpreter`; live Freebuff TUI sessions are controlled with `fh tui`. The background service runs a local dashboard and JSON API for all agents, approvals, limits, API key management and TUI sessions; `fh web` prints its URL. Coding agents can call other free providers with a nested `subagent` tool."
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

## Preflight

1. Find the CLI: `command -v fh`. In the FreeHive repository, `./bin/fh` works
   too. Run `fh guide --json` once to load the current concepts, commands,
   roles, exit codes, and approval policy.
2. Check providers: `fh providers list --json`. Each entry in `providers[]`
   has `ready`, `status`, and `hint`. Top-level `ready` is the count of ready
   providers. If no provider is ready, report the `hint` values to the user;
   do not ask for API keys in chat. The user can run
   `fh auth set --provider <id>` for a default key and
   `fh auth set --provider <id> --name <account>` to add more accounts for the
   same provider (keys rotate automatically), or store keys in the Providers
   tab of `fh web`, or edit the FreeHive config. Provider API keys and the
   `amp` agent token are managed the same way.
3. Optionally probe endpoints: `fh providers test <id> --json` (or omit the
   id to test all enabled providers). This also updates provider health.
4. Check roles and ready provider/model targets: `fh subagents --json`.
   `fh models --json` (or `--refresh`) lists all provider/model pairs.
5. Snapshots of the providers can become stale: cooldowns change during a
   session. Re-run `fh providers list --json` after a failure with `429`,
   `401`, `402`, or `5xx`.

## Pick the right tool

| Need | Use |
| --- | --- |
| Text answer, review, plan, summary, critique, research, or second opinion | `fh delegate` |
| Edit files, run commands, inspect a repository, continue a coding session | `fh run` / `fh send` |
| One-shot work with workspace tools and its own subagents | `fh run` |
| Find available roles and default provider/model targets | `fh subagents --json` |
| Check provider keys, health, and cooldowns | `fh providers list --json` |
| Use the installed Freebuff TUI as the coding agent | `fh instance create ... --agent freebuff-tui` or `fh delegate --agent freebuff-tui` |
| Use an installed CLI agent (`omp`, `amp`, `interpreter`) | `fh instance create ... --agent omp|amp|interpreter` or `fh delegate --agent ...` |
| View or control a live Freebuff TUI session | `fh tui ...` or `fh web` |
| Browse agents, runs, sessions, approvals, limits and TUI in a browser | `fh web` |

`fh delegate` does not create a session or run, so it has no `wait`, `status`,
or `approve` step. It returns the answer or an error directly.

## Use a subagent with `fh delegate`

Best for text-only work that does not need the workspace tools.

```sh
fh delegate --role reviewer - --json <<'PROMPT'
Review this function for correctness bugs and missing tests:
...
PROMPT
```

- Flags: `--role R`, `--provider P`, `--model M`,
  `--agent freehive|freebuff-tui|omp|amp|interpreter`, `--cwd DIR`,
  `--system "extra rules"`, `--timeout S`. The prompt is an argument, `-`, or
  stdin when omitted.
- With `--agent freebuff-tui` (or `--provider freebuff-tui`), the prompt is sent
  to the installed Freebuff TUI in `--cwd` (default: a temporary directory) and
  the answer is read from the Freebuff chat log. The result reports
  `provider: "freebuff-tui"`, `model: "freebuff-tui"`, `tui_session_id` and
  `changed_files`; `--model` is rejected (exit `2`).
- With `--agent omp|amp|interpreter` (or `--provider omp|amp|interpreter`),
  FreeHive runs that headless CLI agent in `--cwd` (default: temporary
  directory) and returns its text. `omp` accepts `--model` (an omp selector such
  as `stencil/meta/muse-glimmer-1.5`); `amp` and `interpreter` reject `--model`.
  The result reports `provider` and `model` equal to the agent id (or the omp
  model) and includes `changed_files` when the agent reports file writes.
- Roles: `general` (default), `researcher`, `reviewer`, `coder`, `planner`,
  `critic`, `summarizer`.
- Default routing is `auto`: ready providers in configured order, with
  automatic fallback to the next target on failure. Passing `--provider <id>`
  uses only that provider and disables fallback.
- On success stdout is one JSON object with `status`, `role`, `provider`,
  `model`, `answer`, `attempts`, `usage`, `elapsed_ms`.
- Exit `0` = answer returned. Exit `5` = all attempts failed (read `error` and
  `attempts`). Exit `7` = timed out. Exit `2` = usage/provider/model error
  (read `hint` and `reasons`).
- You can run several `fh delegate` calls in parallel (for example, one
  `reviewer` and one `critic` on the same plan) if your tool allows parallel
  shell calls.
- `--provider auto` (default) orders targets with providers that support the
  role first. `--model` with `auto` only uses providers that list that model.
  `--provider <id>` uses that provider alone and does not fall back.
- For large context, pipe it on stdin to avoid shell quoting limits.
- Never include secrets, tokens, or private credentials in the prompt.

## Background coding runs

### 1. Get an instance for the workspace

An instance is a named binding to one workspace directory. Reuse an existing
instance only if no other task uses its workspace.

```sh
fh instance list --json
fh instance create parser-fix --dir /abs/path/to/repo --json
```

`--dir` must be an existing directory. Optional flags: `--provider <id|auto>`
and `--model <id>` for the provider adapter, or `--agent
freebuff-tui|omp|amp|interpreter` to run that installed TUI/CLI agent in the
workspace (then `--provider` is not used; only `omp` accepts `--model`). Do not
edit files in a workspace while a run is active there.

### 2. Submit a run

```sh
fh run parser-fix - --json <<'PROMPT'
Fix the failing test in tests/test_parser.py. Run pytest after the fix.
Do not change unrelated files.
PROMPT
```

`-` (or omitting the prompt) reads from stdin. `run` exits `0` once queued.
Parse stdout: `{"session_id":"ses_...","run_id":"run_...","instance":"...",
"status":"queued","provider":"...","model":"...","provider_requested":"auto",
"fallbacks":[{"provider":"...","model":"..."}]}`. Keep `session_id` and
`run_id`. State the goal, relevant paths, constraints, and the check to run.
In the prompt you may tell the coding agent to consult a subagent, for example:
"Before editing, use the subagent tool with role reviewer to review your
patch." The coding agent calls the subagent itself by writing a JSON tool
block such as:

````
```json
{"tool": "subagent", "role": "reviewer", "prompt": "Review this patch for bugs."}
```
````

Optional selectors are `provider`, `model`, or `agent` (`"provider/model"`).
Subagents receive only the prompt in that block and have no workspace, file,
or shell access. They use the run's `auto` targets or its explicit route, with
the same fallback rules.

### 3. Wait and handle approvals

```sh
fh wait run_1234abcd --json --timeout 280
```

| Exit | Meaning | Action |
| --- | --- | --- |
| `0` | succeeded | Read the result (step 4). |
| `6` | waiting for approval | Read `.approval`, then approve or deny and wait again. |
| `5` | failed, cancelled or interrupted | Read `.error`; do not blindly retry. `fh result` also exits `5`. |
| `7` | wait timed out; still active or queued | Call `fh wait` again or check `fh status <run-id> --json`. Do not resubmit. |
| `3` | service unavailable | Run `fh service start --json`, then retry. |
| `4` | run not found | Check the ID with `fh status --json`. |

On exit `6`, stdout has `.status = "waiting_for_input"` and an `approval`
object with `id`, `kind`, `summary`, `detail`, `expires_at`.

- Inspect `approval.kind`, `summary`, and `detail` before deciding. `shell`
  means a shell command; file kinds (for example `file_write`, `file_read`)
  mean access outside the workspace.
- Answer with `fh approve <approval-id> --json` or
  `fh deny <approval-id> --json`. The run resumes; call `fh wait <run-id>
  --json` again.
- Approve only actions that are safe and needed for the task. Deny destructive
  or unclear commands. Never auto-approve shell commands without checking them.
- A run can request approval more than once. Repeat the wait/decide loop until
  exit `0` or `5`.
- Unanswered approvals expire and are denied (default 12 hours).

### 4. Read the result

```sh
fh result run_1234abcd --json
```

Success output includes `run_id`, `session_id`, `instance`, `status`,
`answer`, `changed_files`, `provider`, `provider_requested`, `model`,
`error`. Verify the workspace yourself when it matters (inspect the diff, run
tests). `changed_files` lists only files written by `write_file`; files changed
by shell commands are not listed.

### 5. Follow up in the same session

```sh
fh send ses_1234abcd - --json <<'PROMPT'
Add a regression test for empty input and run the test suite again.
PROMPT
```

`send` queues a new run with the session history and returns a new `run_id`.
It keeps the session route unless `--provider` or `--model` is given. Use
`fh run` again for an unrelated task.

### 6. Cancel or clean up

```sh
fh cancel run_1234abcd --json
fh instance remove parser-fix --json
```

`cancel` stops a queued or active run. `instance remove` works only when the
instance has no queued or active run and never deletes workspace files. Remove
only instances you created.

## Freebuff TUI agent, interactive TUI and web dashboard

### Use the Freebuff TUI as an agent

```sh
fh instance create tui-work --dir /abs/path/to/repo --agent freebuff-tui --json
fh run tui-work - --json <<'PROMPT'
Create hello.txt with a short greeting.
PROMPT
fh wait run_1234abcd --json --timeout 280
fh result run_1234abcd --json
```

-   Runs on a `freebuff-tui` instance or with `--provider freebuff-tui` open a real Freebuff TUI process in the
  workspace, wait for its prompt box, type the prompt, and read the completed
  answer from `~/.config/manicode/projects/<workspace>/chats/<timestamp>/`
  (`chat-messages.json`). Tool blocks become `tool_call` / `tool_result`
  events and `write_file` paths become `changed_files`.
- Events include `tui_session` with the live `tui_id`. The session is also
  listed by `fh tui list`.
- `fh send` on a TUI session starts a new TUI process and includes earlier
  turns in the prompt context. `fh diagnostics <session>` reports
  `freebuff-tui` in `usage.by_provider` and counts saved turns in `state`.
- Freebuff TUI is a keyless agentic provider (`id`/`model` `freebuff-tui`,
  `kind: "agentic"`). `fh providers list`, `fh auth status`, `fh models
  --provider freebuff-tui` and the web Providers tab show it as ready/keyless;
  `fh auth set`/`remove --provider freebuff-tui` are rejected because it needs
  no key. `fh delegate --agent freebuff-tui [--cwd DIR] - --json` does a
  one-shot subagent call through the TUI (temporary workspace unless `--cwd` is
  set). On a normal `freehive` instance, use `fh run <instance> --provider
  freebuff-tui` (and `fh send` keeps that route); `instance create --provider
  freebuff-tui` is also accepted.
- Set `FH_FREEBUFF_BIN` if `freebuff` is not on PATH; set
  `FH_FREEBUFF_CONFIG_DIR` to relocate Freebuff's config directory. Freebuff
  must already be logged in.

### View and control a live TUI: `fh tui`

```sh
fh tui start /abs/path/to/repo --name demo --json
fh tui view tui_1234abcd --json
fh tui send tui_1234abcd --enter "write a hello world script"
fh tui key tui_1234abcd esc tab up down ctrl+c
fh tui resize tui_1234abcd --rows 40 --cols 120
fh tui chat tui_1234abcd --json
fh tui stop tui_1234abcd --json
```

- `fh tui start <dir>` launches the installed Freebuff TUI owned by the
  service. `origin` is `cli` (or `web`). If `tmux` is on PATH, the process
  runs in a detached tmux session (`backend: "tmux"`, `tmux_session`);
  otherwise it uses a service PTY (`backend: "pty"`). Set `FH_TMUX=0` to force
  PTY. With tmux, a graceful service stop/restart keeps the session alive and
  restores its screen and chat; `fh tui stop` closes it and kills the tmux
  session.
- `fh tui view <id>` prints the session and the current rendered screen text;
  `--json` includes `screen.text`, `screen.html`, `screen.cursor`, `cols`,
  `rows`, `revision` and `chat`.
- `fh tui send <id> [text] [--enter]` types text (or reads stdin with `-`).
  `fh tui key <id> <key...>` sends named keys (`enter`, `esc`, `tab`,
  `shift+tab`, `backspace`, `delete`, arrows, `pageup`, `pagedown`, `home`,
  `end`, `space`, `ctrl+a`..`ctrl+z`; `ctrl-c`/`ctrl-l`/`ctrl-u` aliases).
- `fh tui resize` accepts rows 8-120 and cols 40-400. `fh tui chat` prints the
  Freebuff chat messages read from the TUI chat log. `fh tui stop` closes the
  process; the final screen and chat stay available.
- Live TUI sessions do not consume a run slot. Do not use two agents (a run or
  another TUI prompt) in the same workspace at the same time.

### External CLI agents: `omp`, `amp` and `interpreter`

```sh
fh instance create omp-work --dir /abs/path/to/repo --agent omp --model stencil/meta/muse-glimmer-1.5 --json
fh run omp-work "Summarize the files in this repo."
fh delegate --agent omp --model stencil/meta/muse-glimmer-1.5 "Review this plan."
fh delegate --agent amp [--cwd DIR] "Fix the failing test."
fh delegate --agent interpreter [--cwd DIR] "Run a small Python task."
```

- `omp` runs headless in JSON event mode and passes FreeHive-managed provider
  keys to `omp` as standard environment variables. It reports token usage and
  tool calls; its stdin receives the prompt.
- `amp` runs `amp -x <prompt>` and uses the `AMP_API_KEY` agent credential when
  configured (`fh auth set --provider amp`, or the Providers tab in `fh web`,
  or the `AMP_API_KEY` environment variable). Users select Amp Free mode
  inside Amp. `fh auth status --json` includes an `amp` entry with
  `kind: "agent"`.
- `interpreter` runs `interpreter exec <prompt>` (or `i`) and passes managed
  provider keys as environment variables.
- `fh send` on a CLI-agent session includes earlier turns as context in the
  new prompt (up to 6 recent turns are included by the agent runner).
- Set `FH_OMP_BIN`, `FH_AMP_BIN` or `FH_INTERPRETER_BIN` when the binary is not
  on PATH. Check `fh subagents --json` for `agents[]` availability. If a binary
  is missing, runs fail with a clear error; install it or set the env var.
- Do not put keys in prompts. The agents receive managed keys through their
  child environment, and FreeHive redacts stored events and errors.

### Web dashboard and JSON API: `fh web`

```sh
fh web                      # prints http://127.0.0.1:8787/?token=<token>
fh service restart          # restart the service and web dashboard
```

- The background service runs the local web server (Python standard library
  only) in a background thread. `fh web` starts the service if needed and
  prints the URL. The server serves
  a single-page dashboard and a JSON API covering overview, instances, runs,
  projects (create folders in the projects root, default `~/Documents`, or
  choose existing folders inside it, plan from an optional markdown plan file
  or goal with the default FreeBuff orchestrator, parallel scoped tasks with
  dependencies, manage project agents and open project shell terminals),
  sessions, approvals, schedules, providers/limits, usage,
  delegation, settings (default projects root and global settings) and
  Freebuff TUI sessions (view screen, type text, send keys, resize, chat,
  close). It calls the FreeHive service over its Unix socket; no provider keys
  reach the browser.
- Access requires a token: `FH_WEB_TOKEN`, or the persistent
  `<data_dir>/web.token` (created mode `0600`). Open the printed URL, which
  includes `?token=...`; the page remembers it in browser storage. API clients
  send `X-FH-Token: <token>`, `Authorization: Bearer <token>`, or `?token=`.
  `GET /` and `GET /api/health` are public.
- Defaults: host `127.0.0.1` (`FH_WEB_HOST` or config `web_host`), port `8787`
  (`FH_WEB_PORT` or config `web_port`). The web server stops and restarts with
  the service (`fh service stop`, `fh service restart`, or the **Restart
  service** button). Change host or port in the config file or environment,
  then run `fh service restart`.
- Key API routes:   `GET /api/overview`, `GET /api/instances`, `POST /api/instances`,
  `GET|POST /api/projects`, `GET /api/projects/folders?path=`,
  `GET|DELETE /api/projects/<name>`,
  `GET /api/projects/<name>/plans`,
  `POST /api/projects/<name>/update|agents|plan|terminal`,
  `POST /api/projects/<name>/tasks/restart|cancel`,
  `POST /api/projects/<name>/plan/cancel`,
  `DELETE /api/projects/<name>/agents/<agent>`, `GET|POST /api/settings`,
  `GET /api/notifications`, `POST /api/notifications/<id>/read|read-all|clear`,
  `DELETE /api/notifications`, `GET /api/runs`, `POST /api/runs`, `GET /api/runs/<id>`,
  `POST /api/runs/<id>/cancel`, `GET /api/sessions`,
  `GET /api/sessions/<id>`, `POST /api/sessions/<id>/send`, `POST /api/sessions/<id>/cancel`,
  `GET /api/approvals`, `POST /api/approvals/<id>/approve|deny`,
  `GET|POST /api/schedules`, `DELETE /api/schedules/<id>`, `GET /api/providers`,
  `POST /api/providers/test|reset`, `GET /api/auth` (credential status, never
  key values, including `key_count` and `accounts`), `POST /api/auth/set`
  (`{provider, key, name?}`), `POST /api/auth/remove` (`{provider, name?}`),
  `GET /api/limits`, `GET /api/usage`, `POST /api/delegate`,
  `GET|POST /api/tui`, `GET /api/tui/<id>`, `GET /api/tui/<id>/chat`,
  `POST /api/tui/<id>/input|resize|close`, `DELETE /api/tui/<id>`. Errors are
  JSON `{error, kind, ...}` with 400/401/404/409/500/502/503/504 status codes.
- **Projects** are in the Projects tab: a project creates a new folder in the
  projects root (default `~/Documents`) or uses an existing folder inside it
  selected from the folder list. Its orchestrator defaults to FreeBuff
  (FreeBuff API with its strongest model when configured, otherwise the
  installed Freebuff TUI) and can be changed per project. Plan & delegate asks
  the orchestrator for a JSON plan, adds project agents automatically for task
  roles without a worker, and runs tasks with no task count or parallel limit
  (only dependencies and overlapping write scopes wait). Each task shows its
  project agent, agent type and provider/model while running and after it
  finishes. A failed task is retried automatically with other ready providers
  until at least 3 different providers have tried it (or every available
  provider when fewer than 3 are ready), and each retry continues the prior
  attempt with its context (saved conversation state or progress, changed
  files, and last error) instead of restarting the work; it rotates providers
  starting with the agent's configured provider (role-matched providers first,
  the orchestrator provider last) and stops after 3 distinct providers fail.
  If all tries fail, the plan stops with a fatal project error and sends a
  notification. Tasks can
  be restarted with their dependents or alone, cancelled, retried when
  failed/skipped, restarted all at once, and a running plan can be stopped. Project agents can also be managed per project, and the terminal
  button opens a shell in the project folder in the shared TUI view.
- **Settings** are in the Settings tab: the default projects root folder
  (`projects_root`) and global settings (`max_concurrent`, `run_timeout`,
  `approval_timeout`, `always_approve`, `default_provider`, `provider_order`,
  `delegate_timeout`, `delegate_concurrency`, `provider_timeout`) are saved to
  the config file and applied live. Provider, model and provider-order fields
  are dropdowns populated from the provider and model APIs: model choices
  follow the selected provider or agent, and provider order uses a
  multiple-choice list. The **Always approve** button in Settings and the
  **Always auto-approve** button in the Approvals tab turn automatic approval
  on or off (`always_approve`). The choice is saved in the config file and
  persists across reloads and service restarts. `backend` needs a service
  restart; the Service card has a **Restart service** button.
- **Notifications**: the header bell shows unread notifications and recent
  history. Notifications are created for finished runs (`run_succeeded`,
  `run_failed`, `run_cancelled`, `run_interrupted`), approval requests and
  expirations, project plan completion/failure, fatal project errors after 3
  different providers fail a task, schedule failures, standalone TUI session exits and
  required service restarts. The Settings tab has browser
  notification permission, browser alert, pop-up alert and sound preferences
  stored in the browser.
- **API key management** is in the Providers tab: credential source, named
  accounts with per-account Remove buttons, `Get key` links (`key_url`), and
  Add/Replace/Remove-all buttons with a password field and an optional account
  name field for every provider, plus the `amp` agent token. `Save & test` also
  probes the provider's `/models` endpoint for each account. Keys are stored
  server-side in the local keystore file (`<data_dir>/keystore.json` or
  `FH_KEYSTORE_FILE`) and are never returned to the browser.

## Parallelism and background runs

- One run is active per instance. Extra runs on the same instance queue in
  order.
- Different instances run in parallel up to `max_concurrent` (default 3). Use
  a separate workspace and instance for each parallel coding task.
- To work in the background, submit with `fh run`, save `run_id` and
  `session_id`, and poll `fh status <run-id> --json` or call `fh wait` later.
  If your tool call times out, the run keeps going in the service; call
  `fh wait` again instead of submitting a duplicate.
- Run statuses: `queued`, `running`, `waiting_for_input`, `succeeded`,
  `failed`, `cancelled`, `interrupted`.

## Progress and debugging

- `fh status <run-id> --json`: status, requested and resolved provider/model,
  elapsed time, last activity, pending approvals, answer preview, changed
  files, error.
- `fh status <session-id|instance> --json` and `fh status --json`: session
  runs, instance state, or overall service state.
- `fh diagnostics <session-id> --json`: full session diagnostics in one
  object: run status counts, timing, token usage totals and breakdowns by
  provider/model/scope, tool call/error counts, approvals, errors, fallbacks,
  changed files, saved state summary, relevant provider health and `issues`.
  A run ID also works and resolves to its session.
- `fh logs <session-id> --json`: session events, one JSON object per line.
  Add `--follow` to stream until the session is idle. Provider fallback and
  nested subagent calls appear as `provider_error`, `provider_fallback`,
  `subagent_start`, `subagent_finish` and `model_call` events. `model_call`
  events include latency, token `usage` and captured rate-limit headers.
  Runs on a `freebuff-tui` instance also emit `tui_session` with `tui_id`;
  read the TUI's conversation with `fh tui chat <tui_id> --json`.
- `fh subagents --json` includes `agents[]` (`freehive`, `freebuff-tui`, `omp`,
  `amp`, `interpreter`) with an `available` flag; `fh usage --json` includes
  `tokens` breakdowns and `agents` counts (`tui_running`, `tui_sessions`).
- `fh providers list --json`: provider status, credential source (never key
  values), cooldowns, last error and latest captured `rate_limit`.
- `fh limits --json [--provider P] [--refresh]`: full model usage limits:
  live provider quota (`quota_path`, for example OpenRouter `/key`), captured
  rate-limit headers per provider/model, and context/output limits from
  `/models` metadata. `null` means the provider does not publish that limit.
- `fh usage --json`: local delegation statistics and provider health. Use
  `fh limits --json` for provider-reported limits and quotas.

## Safety and correctness rules

- Always pass `--json`. JSON errors are on stdout and include `error` and
  `exit_code`.
- Never put secrets, tokens, or keys in prompts. Prompts are stored in the
  service database and shown in logs.
- Do not run `fh service stop` or `fh service restart` unless the user asks.
  These commands also stop or restart the web dashboard.
  Stopping or restarting the service marks active runs `interrupted`; they do
  not restart. Queued runs stay queued.
- Do not remove or change instances, schedules, providers, or credentials you
  did not create or the user did not ask you to change.
- Approval policy: edits inside the workspace need no approval; every shell
  command needs approval; file access outside the workspace needs approval;
  subagents have no workspace, file, or shell access.
- If a run exits `5`, read `.error`, `.attempts` (for delegate) and the logs
  before deciding whether to retry. If providers are cooling down, use
  `fh providers list --json` and either wait, use another provider, or ask the
  user before resetting.
- Do not run two tasks in the same workspace at once.

## Minimal Python driver

```python
import json, subprocess

def fh(*args, prompt=None):
    p = subprocess.run(["fh", *args, "--json"], input=prompt, text=True, capture_output=True)
    data = json.loads(p.stdout) if p.stdout.strip() else {}
    return p.returncode, data

# One-shot subagent.
rc, res = fh("delegate", "--role", "reviewer", "-", prompt="Review this patch: ...")
assert rc == 0, res
print(res["answer"])

# Background coding run with approvals.
rc, run = fh("run", "parser-fix", "-", prompt="Fix the failing test. Run pytest.")
assert rc == 0, run
while True:
    rc, state = fh("wait", run["run_id"], "--timeout", "280")
    if rc == 0:
        rc, result = fh("result", run["run_id"])
        print(json.dumps(result, indent=2))
        break
    if rc == 6:
        approval = state["approval"]
        print("APPROVAL REQUIRED:", json.dumps(approval, indent=2))
        # Decide, then: fh("approve", approval["id"]) or fh("deny", approval["id"])
        break
    if rc == 7:
        continue  # still running; wait again
    print("RUN ENDED:", rc, json.dumps(state, indent=2))
    break
```

Set the calling tool's timeout above the `wait --timeout` value. On exit `6`,
approve or deny and start the wait loop again for the same `run_id`.

## Command quick reference

| Command | Purpose |
| --- | --- |
| `fh guide --json` | Machine-readable usage guide. |
| `fh providers list --json` | Providers, status, credential source, cooldowns. |
| `fh providers test [id] --json` | Probe provider endpoints and models. |
| `fh providers reset [id] --json` | Clear provider cooldowns. |
| `fh subagents --json` | Roles and ready provider/model targets. |
| `fh delegate --role R - --json` | Blocking one-shot subagent call (prompt on stdin). |
| `fh delegate --agent freebuff-tui [--cwd DIR] - --json` | One-shot subagent call through the installed Freebuff TUI. |
| `fh delegate --agent omp [--model M] [--cwd DIR] - --json` | One-shot call through the installed omp CLI agent. |
| `fh delegate --agent amp|interpreter [--cwd DIR] - --json` | One-shot call through the installed Amp or Open Interpreter CLI. |
| `fh models --json` | All free provider/model pairs. |
| `fh limits --json [--provider P] [--refresh]` | Provider quotas, captured rate limits and model context/output limits. |
| `fh diagnostics <session> --json` | Full diagnostics for a session or run. |
| `fh instance list --json` | List instances and workspace directories. |
| `fh instance create <name> --dir <path> [--provider P] [--model M] [--agent freebuff-tui|omp|amp|interpreter] --json` | Register a workspace (optionally with the Freebuff TUI or a CLI agent as its agent; `omp` accepts `--model`). |
| `fh run <instance> - --json` | Queue a coding run (prompt on stdin). |
| `fh send <session> - --json` | Queue a follow-up run in the same session. |
| `fh wait <run> --json [--timeout <s>]` | Block until done or approval needed. |
| `fh status [<id>] --json` | Run, session, instance, or service state. |
| `fh result <run> --json` | Final answer and changed files. |
| `fh approve <request> --json` / `fh deny <request> --json` | Answer an approval request. |
| `fh cancel <run> --json` | Stop a queued or active run. |
| `fh logs <session> --json [--follow]` | Session events (JSON Lines). |
| `fh instance remove <name> --json` | Remove an idle instance (files stay). |
| `fh schedule add <instance> - --at +30m --json` | Queue a later run (prompt on stdin). |
| `fh schedule list --json` | List schedules and any resulting run IDs. |
| `fh schedule remove <id> --json` | Remove a pending schedule. |
| `fh tui list --json` | List live and recent Freebuff TUI sessions. |
| `fh tui start <dir> [--name N] [--rows R] [--cols C] --json` | Start a Freebuff TUI session in a workspace. |
| `fh tui view <id> --json` | Session state plus the rendered screen text/HTML. |
| `fh tui send <id> [text] [--enter] --json` | Type text (or stdin with `-`) into the TUI. |
| `fh tui key <id> <key...> --json` | Send named keys (enter, esc, tab, arrows, ctrl+c, ...). |
| `fh tui resize <id> --rows R --cols C --json` | Resize the TUI terminal. |
| `fh tui chat <id> --json` | Freebuff chat messages read from the TUI chat log. |
| `fh tui stop <id> --json` | Close the TUI process (screen and chat stay visible). |
| `fh web --json` | Print the URL of the local web dashboard and JSON API run by the service (token-protected). |
| `fh service status --json` | Service state, web dashboard state, provider counts, TUI counts, and active config. |
| `fh service restart --json` | Restart the background service (and web dashboard) and return the new service state. |
| `fh auth status --json` | Show provider credential status, named accounts and key counts without key values. |
| `fh usage --json` | Local routing/delegation statistics and provider health. |
| `fh limits --json` | Full provider/model usage limits and quotas. |
| `fh diagnostics <session> --json` | Full session diagnostics and issues. |
| `fh version --json` | Print the version. |

Read `references/reference.md` for the full command table, JSON fields,
provider configuration, roles, nested subagent protocol, schedules, and
troubleshooting.
