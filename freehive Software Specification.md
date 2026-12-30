# FreeHive: Software Specification

Version 0.2 · December 28, 2026

## 1. Purpose

FreeHive aggregates free-tier, OpenAI-compatible LLM APIs and exposes them as
subagents for AI agents. Agents can call one model directly with `fh delegate`,
inspect ready provider/model targets with `fh subagents`, or start background
coding-agent runs in a workspace with `fh run`. A coding-agent run can also call
other free providers as text-only subagents with its nested `subagent` tool.
FreeHive can also use the installed Freebuff TUI (`--agent freebuff-tui`) or
installed CLI agents (`omp`, `amp`, `interpreter`) as coding agents, let users
view and control live Freebuff TUI sessions (`fh tui`), manage provider and
agent API keys, manage projects with an orchestrator that plans and delegates
tasks to lower-effort worker agents, and serve a local web dashboard with a
JSON API (`fh web`).

It replaces `freebuff-cli` (`fbc`). The paid API tier and Codebuff SDK path are
removed.

## 2. Scope

**In scope:** Linux; built-in and custom OpenAI-compatible free providers;
one-shot delegation; persistent workspace coding sessions; queued, concurrent
and scheduled runs; the installed Freebuff TUI and installed CLI agents (`omp`,
`amp`, `interpreter`) as coding agents; viewing and controlling live Freebuff
TUI sessions over a pseudo-terminal; project folders, per-project orchestrator
planning and task delegation, project agent management and project shell
terminals; a local single-page web dashboard and JSON API; provider and agent
API key management; human-readable and JSON output; secure local state.

**Out of scope for version 1:** Windows, remote or multi-user web hosting and
TLS termination, locally computed provider quota accounting, and
provider-native tool calling. FreeHive SHALL report provider-published limits
(quota endpoints, response headers and `/models` metadata) without estimating
them.

The key words SHALL, SHALL NOT and MAY indicate requirements, prohibitions and
options.

## 3. Terms

| Term | Meaning |
| --- | --- |
| Provider | A free LLM API endpoint with its key requirements and model catalog |
| Target | One provider plus one model |
| Service | The per-user background process (`fhd`) that runs all agents and delegations |
| Instance | A named configuration bound to one workspace directory |
| Session | One persistent conversation within an instance |
| Run | One prompt and the coding agent's work in response to it |
| Delegate | A blocking, one-shot text-only subagent call |
| Nested subagent | A text-only call from a coding run to another free target |
| Agent | The worker that executes a run: `freehive` (provider adapter, default), `freebuff-tui` (installed Freebuff TUI), `omp`, `amp`, or `interpreter` (installed CLI agents) |
| TUI session | One live or recent Freebuff TUI process in a pseudo-terminal, with a rendered screen and chat log |
| Project | A named workspace folder under the projects root (default `~/Documents`) with an orchestrator, project agents and the latest plan and task results |

## 4. Architecture

The system has these parts:

1. **CLI (`fh`)**: parses a command, sends one JSON-RPC 2.0 request to the
   service over a Unix domain socket, prints the response and exits. It never
   runs an agent. It starts the service automatically when it is not running.
2. **Service (`fhd`)**: owns provider health, instances, sessions, runs, queue,
   schedules, approvals, delegation, projects and the event log. State lives in SQLite
   under `${XDG_DATA_HOME:-~/.local/share}/freehive/`.
3. **Agent adapter (`adapter/agent.mjs`)**: one Node.js process per active run.
   Speaks OpenAI-compatible chat completions through a prompt-based JSON tool
   block protocol and enforces workspace permissions.
4. **Fake backend**: deterministic in-process backend for tests and demos
   (`FH_BACKEND=fake`).
5. **TUI manager (`freehive/tui.py`)**: owns Freebuff TUI processes in
   pseudo-terminals using `pty` and `select`, renders their output with a
   built-in VT100/xterm screen emulator (text, colors, HTML, cursor), tracks
   live and recent TUI sessions, reads Freebuff chat logs, and drives one
   prompt at a time for `freebuff-tui` runs and delegation. It SHALL NOT
   require third-party terminal packages (`pexpect`, `pyte`) or `tmux`.
6. **Web dashboard (`fh web`, `freehive/web.py`, `freehive/webui.py`)**: a
   separate local HTTP server, built on `http.server`, that serves a
   single-page dashboard and a JSON API and forwards each API call to the
   service over the Unix socket. It SHALL bind `127.0.0.1` by default and
   require an access token (except the static page and `/api/health`).
7. **External CLI agents (`freehive/agents.py`)**: runs installed `omp`, `amp`
   and `interpreter` binaries headless for runs and delegation, maps `omp` JSON
   events to FreeHive events, passes managed credentials through the child
   environment, and records agent metadata and the `amp` agent credential.

The CLI and service SHALL use only the Python standard library; the adapter
SHALL have no third-party dependencies. The service itself SHALL NOT listen on
a network port; only the explicit `fh web` foreground process opens a local
HTTP port.

### Providers

Built-in providers, in default auto-routing order:

| id | Base URL | Key | Env fallbacks | Models |
| --- | --- | --- | --- | --- |
| `kilo` | `https://ai-gateway.kilo.ai/api/v1` | keyless (optional key) | `KILO_API_KEY` | static; default `nvidia/nemotron-3.5-lightning:free` |
| `groq` | `https://api.groq.com/openai/v1` | required | `GROQ_API_KEY` | default `openai/gpt-oss-120b`; free tier limits |
| `cerebras` | `https://api.cerebras.ai/v1` | required | `CEREBRAS_API_KEY` | default `gpt-oss-120b`; trial credit, payment method required |
| `zai` | `https://api.z.ai/api/paas/v4` | required | `ZAI_API_KEY`, `ZAI_GLM_API_KEY` | free `glm-4.7-flash` (default), `glm-4.5-flash`, `glm-4.6v-flash` |
| `commandcode` | `https://api.commandcode.ai/provider/v1` | required | `COMMAND_CODE_API_KEY`, `COMMANDCODE_API_KEY` | free `glyph-cluster:free` (default), `crux-alpha:free`, `flint-v1.1:free`; sends `CommandCode-Session-Id` header |
| `qwen-portal` | `https://portal.qwen.ai/v1` | required | `QWEN_PORTAL_API_KEY`, `QWEN_API_KEY` | `coder-model` (default), `vision-model`; free OAuth ended 2026-04-15 |
| `qwencloud` | `https://maas.qwencloudapi.com/compatible-mode/v1` | required | `QWENCLOUD_API_KEY`, `DASHSCOPE_API_KEY` | dynamic; default `qwen-plus`; 90-day free quota |
| `openrouter` | `https://openrouter.ai/api/v1` | required | `OPENROUTER_API_KEY` | dynamic, filtered to `:free`; quota `/key` |
| `stencil` | `https://cloud.stencil.so/v1` | required | `STENCIL_API_KEY` | default free `meta/muse-glimmer-1.5` |
| `venice` | `https://api.venice.ai/api/v1` | required | `VENICE_API_KEY` | dynamic; no unmetered free tier (credits or DIEM) |
| `gemini` | `https://generativelanguage.googleapis.com/v1beta/openai` | required | `GEMINI_API_KEY`, `GOOGLE_API_KEY` | Google AI Studio free tier |
| `cohere` | `https://api.cohere.ai/compatibility/v1` | required | `COHERE_API_KEY` | trial key: 1,000 calls/month |
| `nvidia` | `https://integrate.api.nvidia.com/v1` | required | `NVIDIA_API_KEY`, `NVIDIA_NIM_API_KEY` | NVIDIA NIM free developer credits |
| `sambanova` | `https://api.sambanova.ai/v1` | required | `SAMBANOVA_API_KEY` | free tier; payment method may be required |
| `ollama` | `http://127.0.0.1:11434/v1` | keyless | `OLLAMA_API_KEY` | dynamic local models |
| `freebuff` | `https://api.freebuff.page/v1` | required | `FREEBUFF_FREE_API_KEY` | static catalog with aliases; gateway returned HTTP 404 in December 2026 |

Every provider also checks `FH_<ID>_API_KEY`. The user MAY define custom
providers and override built-ins in `providers` in the config file. A provider
SHALL have a `base_url`; custom providers MAY set `keyless`, `api_key_env`,
static `models`, `default_model`, `dynamic_models`, `model_filter`, `roles`,
`key_url`, `session_header`, `extra_headers`, and `enabled`. Invalid entries
SHALL be skipped with a warning.

Credentials SHALL be resolved from the OS keychain first (service `freehive`,
username `provider-<id>` for the default key and `provider-<id>@<account>` for
named accounts), or from a mode-`0600` local JSON keystore when
`FH_KEYSTORE_FILE` is set (keys `<id>` and `<id>@<account>`), then environment
variables when no stored key exists. A provider MAY have multiple stored keys
(accounts). Account names SHALL be lowercase letters, digits, `.`, `_` or `-`
(max 32 chars). `fh auth status` SHALL report each account name and source and
SHALL NOT print key values. The `amp` agent credential SHALL use the same store
under id `amp` and environment fallback `AMP_API_KEY` and SHALL have only one
key. Credential values SHALL NOT be stored in the database, logs, events, web
responses, or the Freebuff TUI environment. In system keychain mode an
account-name index (names only) MAY be kept under the data directory.

### Routing and provider health

- `--provider auto` (default) SHALL build ordered targets from
  `provider_order`, then the built-in order, then remaining custom providers,
  skipping disabled, missing-key, cooling-down, and model-less providers, and
  SHALL report skip reasons when no target remains. Each provider SHALL emit
  one target per stored account, ordered default first then named accounts.
- `--provider <id>` SHALL build one target per account for that provider, ignore
  cooldown, try the accounts in order, and disable fallback to other providers.
- `--model <id>` with `auto` SHALL keep only providers that list that model.
  Without `--model`, a provider uses its default or first available model.
- `fh delegate` and coding runs SHALL fail over across the targets from `auto`
  (and across accounts of an explicit provider) on model-call errors before
  reporting failure. `fh providers test` SHALL probe every account.
- The service SHALL track provider health in memory, per account for
  rate-limit/auth/quota errors and per provider for network/timeout/server
  errors: HTTP 429 uses `Retry-After` or exponential backoff; auth/quota errors
  cool down for 300 s; network/timeout/server errors back off exponentially;
  success clears cooldown. Auto routing SHALL skip only cooling accounts while
  other accounts of the provider remain usable. `fh providers reset` SHALL
  clear cooldowns for the provider and all of its accounts.

## 5. Commands

| Command | Behavior |
| --- | --- |
| `fh providers list` / `test [id]` / `reset [id]` | Inspect providers, probe endpoints and live models, clear cooldowns |
| `fh models [--provider P] [--refresh]` | List provider/model pairs |
| `fh limits [--provider P] [--refresh]` | Show provider quotas, captured rate-limit headers and model context/output limits |
| `fh diagnostics <session>` | Show full diagnostics for a session or run |
| `fh subagents` | List subagent roles and ready targets (no credentials) |
| `fh delegate [--role R] [--provider P] [--model M] [--agent freehive\|freebuff-tui\|omp\|amp\|interpreter] [--cwd DIR] [--system TEXT] [--timeout S] [prompt]` | Blocking one-shot subagent call (the TUI and CLI agents are also accepted via matching `--provider`; only `omp` accepts `--model`) |
| `fh instance create <name> --dir <path> [--provider P] [--model M] [--agent freehive\|freebuff-tui\|omp\|amp\|interpreter]` / `list` / `remove <name>` | Manage workspace instances; non-`freehive` agents run through the installed TUI/CLI agent (`omp` accepts `--model`); removal never deletes files |
| `fh run <instance> [prompt]` | Create a session, queue a run, print IDs and exit |
| `fh send <session> [prompt]` | Queue a follow-up run in a session |
| `fh status [<id>]` | Show state, route, elapsed time and last activity |
| `fh logs <session> [--follow]` | Print or stream events |
| `fh result <run>` | Print the final answer and changed files |
| `fh wait <run> [--timeout <s>]` | Block until the run finishes or needs input |
| `fh approve <request>` / `deny <request>` | Answer a pending approval |
| `fh cancel <run>` | Stop a queued or active run |
| `fh schedule add <instance> [prompt] --at <time>` / `list` / `remove <id>` | Manage scheduled runs |
| `fh tui list` / `start <dir> [--name N] [--rows R] [--cols C]` / `view <id>` / `send <id> [text] [--enter]` / `key <id> <key...>` / `resize <id> --rows R --cols C` / `chat <id>` / `stop <id>` | View and control live Freebuff TUI sessions |
| `fh web [--host HOST] [--port PORT] [--token TOKEN] [--verbose]` | Run the local web dashboard and JSON API |
| `fh service start` / `stop` / `status` | Control the background service |
| `fh auth set --provider <id> [--name NAME]` / `status [--provider <id>]` / `remove --provider <id> [--name NAME]` | Manage provider keys (multiple named accounts per provider) and the `amp` agent token in the system keychain or local keystore (`FH_KEYSTORE_FILE`) |
| `fh usage [--provider P]` | Local routing and delegation statistics plus provider health (see `fh limits` for provider-reported limits) |
| `fh guide` | Compact guide for LLM callers (`--json` for full structured data) |
| `fh version` | Print the version |

Every command SHALL accept `--json` anywhere on the command line; `FH_JSON=1`
SHALL make JSON the default. Successful output SHALL be one JSON object, except
`logs --json`, which prints JSON Lines. Errors SHALL be one JSON object on
stdout with `error`, `exit_code`, and usually `hint` plus structured detail.
`run`, `send`, `schedule add`, and `delegate` SHALL accept the prompt as `-` or
on standard input when omitted.

**Exit codes:** 0 success; 1 general error; 2 invalid usage; 3 service
unavailable; 4 not found; 5 run/delegation failed, cancelled or interrupted (or
provider test failed); 6 input required; 7 wait or delegation timed out.
Commands that only queue work return 0 once accepted.

### Usage limits and session diagnostics

`fh limits [--provider P] [--refresh]` SHALL report, per enabled provider and
model: live quota data from a configured provider quota endpoint
(`quota_path`), rate-limit headers captured from delegate calls, coding-run
model calls or probes, model context/output limits from `/models` metadata,
static `rates`, and current health. Missing provider data SHALL be reported
as null or empty, never estimated. `--refresh` SHALL bypass the 60 s cache.

`fh diagnostics <session>` SHALL accept a session ID or run ID and return one
JSON object with run status counts, timing, runs, event counts, token usage
from `model_call` events (totals and breakdowns by provider, model and
scope), tool call and error counts, approvals, errors, fallbacks, changed
files, saved state summary, relevant provider health and an `issues` list.
The adapter SHALL emit a `model_call` event for every model call with
provider, model, scope, HTTP status, latency, token usage and normalized
rate-limit headers, and headers SHALL NOT include credentials.

### Freebuff TUI and web dashboard

- An instance created with `--agent freebuff-tui` SHALL execute runs through
  the installed `freebuff` CLI in the workspace. The service SHALL start the
  TUI in a PTY, wait for its prompt box, type the prompt, poll Freebuff's chat
  log (`projects/<workspace>/chats/<timestamp>/chat-messages.json`) until an
  assistant message is marked complete, and return that text as the answer.
  `tool` blocks in the chat SHALL become `tool_call` / `tool_result` events, and
  `write_file`-style input paths SHALL become `changed_files`. `tui_session`
  events SHALL identify the live session. Provider/model overrides SHALL be
  rejected for `freebuff-tui` instances. `fh send` SHALL include earlier turns
  (up to 12) as context in the new prompt. `fh delegate --agent freebuff-tui`
  SHALL run one prompt in a temporary workspace unless `--cwd` is given.
- Instances created with `--agent omp`, `--agent amp` or `--agent interpreter`
  SHALL execute runs and `fh delegate --agent ...` calls through the matching
  headless CLI binary. `omp` SHALL run JSON event mode with the prompt on stdin,
  accept an optional `--model` selector, map token usage/tool events, and
  report changed files; `amp` SHALL run `amp -x <prompt>` and receive only its
  own `AMP_API_KEY`; `interpreter` SHALL run `interpreter exec <prompt>`.
  Managed provider keys SHALL be passed to `omp`/`interpreter` through the
  child environment and redacted from stored events and errors. Binary
  overrides SHALL be `FH_OMP_BIN`, `FH_AMP_BIN`, `FH_INTERPRETER_BIN`.
- `fh tui` SHALL list sessions, start a standalone TUI in a workspace, return
  the rendered screen (`text`, `html`, cursor, dimensions), accept text input
  and named keys, resize the PTY, read chat messages, and close the process.
  Sessions SHALL survive client exit (they live in the service) and the last
  20 closed sessions SHALL remain viewable. Resize limits: rows 8-120, columns
  40-400. Unknown keys or invalid sizes SHALL be usage errors (exit 2).
- Projects SHALL create a new directory `<projects-root>/<project-name>` on
  create (failing if the folder or record already exists) and SHALL keep that
  folder when the project record is removed. `projects_root` SHALL default to
  `<home>/Documents` and SHALL be configurable in Settings. Project creation
  SHALL also accept an existing folder inside the projects root (selected from
  listed existing folders or given as a relative/absolute path) and SHALL
  reject folders outside the projects root. Project listing SHALL include the
  projects root and existing folders inside it. The orchestrator SHALL default to
  `freebuff` (FreeBuff, the most powerful available LLM: the FreeBuff API with
  its highest-rated model when ready, otherwise the installed Freebuff TUI) and
  SHALL be configurable per project with an optional model. Starting a plan
  SHALL be non-blocking, record `running` then `succeeded`/`failed`, parse the
  orchestrator JSON plan (`summary` and `tasks[]`), delegate each task to a
  project agent (matching role first) or to the automatic free-model pool when
  no project agents exist, and store task status, answer and errors. Project
  agents SHALL be manageable per project (name, agent, role, optional
  provider/model). A project terminal SHALL start a shell (`/bin/bash`,
  `/bin/sh` or `$SHELL`) in the project folder in the shared PTY manager with
  `origin: "project"` and `meta.project`.
- The web server SHALL serve `GET /` (dashboard) and `GET /api/health`
  publicly, and SHALL require the access token (`X-FH-Token`,
  `Authorization: Bearer`, or `?token=`) on every other `/api/*` route. The
  token SHALL come from `--token`, `FH_WEB_TOKEN`, or `<data_dir>/web.token`
  (created mode 0600). Default bind: `127.0.0.1:8787` (`FH_WEB_HOST`,
  `FH_WEB_PORT`).
- The API SHALL expose overview, instances, runs (create, list, view, cancel),
  sessions (list, view with events and diagnostics, send, cancel), approvals
  (list, approve, deny), schedules (list, add, remove), providers (list, test,
  reset), credentials (`GET /api/auth`, `POST /api/auth/set`,
  `POST /api/auth/remove`), projects (list, folders, create, view, update,
  remove, agents add/remove, plan, terminal), settings (get, update),
  limits, models, usage, subagents, delegation, and Freebuff TUI (list,
  create, view screen and chat, input, resize, close).
  Errors SHALL be JSON `{error, kind, ...}` with 400/401/404/409/500/502/503/504
  status codes (including `keychain_error` -> 503).
- The dashboard SHALL be a single self-contained HTML page (no external CDN)
  with tabs for Overview, Agents & runs, Projects, Sessions, Freebuff TUI,
  Approvals, Schedules, Providers & limits, Usage & delegate, and Settings.
  The Projects tab SHALL create projects (new folder or existing folder inside
  the projects root), edit the orchestrator, start planning/delegation,
  show plan tasks and results, manage project agents, and open project shell
  terminals. The Settings tab SHALL edit the default projects root folder and
  global settings (`projects_root`, `max_concurrent`, `run_timeout`,
  `approval_timeout`, `default_provider`, `provider_order`,
  `delegate_timeout`, `delegate_concurrency`, `provider_timeout`), save them
  to the config file and apply them to the running service. The TUI tab SHALL show
  the live rendered screen, text input, key buttons, resize controls, session
  close, and the Freebuff chat panel.   The Providers tab SHALL show credential
  source, per-account names and Remove controls, key-page links, and
  Add/Replace/Remove-all controls with a password field and an optional account
  name field for every provider, plus Set/Replace/Remove controls for the `amp`
  agent credential; saving SHALL NOT return or display the key value.
  `/api/auth` SHALL include `key_count` and `accounts`; `/api/auth/set` and
  `/api/auth/remove` SHALL accept an optional `name` account.
- Provider keys and agent tokens SHALL NOT be sent to the browser or embedded
  in the page. They SHALL NOT be passed to the Freebuff TUI child environment
  (FreeHive/provider/agent `*_API_KEY` variables are removed before starting
  the TUI). CLI agents SHALL receive only the credentials they need through
  their child environment (`omp`/`interpreter`: managed provider keys; `amp`:
  `AMP_API_KEY` only).

## 6. Subagents

Roles: `general` (default), `researcher`, `reviewer`, `coder`, `planner`,
`critic`, `summarizer`. Each role defines a system prompt.

- `fh delegate` SHALL be blocking and text-only. It SHALL return `status`,
  `role`, `provider`, `model`, `answer`, `attempts`, `usage` and `elapsed_ms`.
  With `auto`, targets preferring the requested role SHOULD come first. Each
  failed attempt SHALL be recorded in `attempts`. Total time SHALL be bounded by
  `--timeout` or `delegate_timeout` (default 240 s); timeout exits 7.
- A coding run SHALL receive `subagent` targets derived from its `auto` pool (or
  its explicit provider/model), de-duplicated by provider. The adapter SHALL
  expose a `subagent` JSON tool accepting a prompt and optional `role`,
  `provider`, `model`, or `agent` (`provider/model`) selector. Without a
  selector it rotates across matching targets and prefers providers whose
  `roles` contain the role. Child calls SHALL use the role prompt, receive only
  the supplied prompt, have no workspace/file/shell access, and use the run's
  fallback rules. The adapter SHALL emit `subagent_start`, `subagent_finish`
  and `provider_error` events.

## 7. Run lifecycle

`queued` → `running` → `succeeded`, `failed` or `cancelled`

A run moves from `running` to `waiting_for_input` while it needs approval and
back to `running` once answered. A run that was active when the service
stopped SHALL be marked `interrupted` on the next start and SHALL NOT restart
automatically.

Only one run SHALL be active per instance, to prevent conflicting edits. Runs
in different instances MAY execute in parallel, up to `max_concurrent` (default
3). A run exceeding `run_timeout` (default 30 minutes, excluding approval wait
time) SHALL be cancelled. A pending approval not answered within
`approval_timeout` (default 12 hours) SHALL be denied.

A coding run SHALL use a prompt-based JSON tool block protocol with tools
`list_dir`, `read_file`, `write_file`, `shell`, and `subagent`, and SHALL save
conversation history as plain chat messages after success so `fh send`
continues the session. The adapter SHALL enforce `FH_AGENT_MAX_STEPS` (default
24), `FH_REQUEST_TIMEOUT` (default 180 s), `FH_SHELL_TIMEOUT` (default 120 s)
and `FH_HISTORY_MESSAGES` (default 40).

## 8. Security and permissions

- The socket and data directory SHALL be accessible only to the owning user
  (modes 0600 and 0700). The service SHALL NOT listen on a network port.
- Provider keys SHALL NOT appear in the database, service logs, events, JSON
  output, command lines or the adapter's child environment. Keys travel to the
  adapter over stdin only and SHALL be redacted from logs and errors. The web
  API SHALL never return provider key values, and TUI child processes SHALL
  not inherit FreeHive/provider `*_API_KEY` variables.
- The web access token SHALL be stored with mode 0600 when generated, compared
  in constant time, and never embedded in the served HTML. The web server has
  no TLS and SHALL bind loopback by default.
- By default, shell commands and file access outside the workspace (including
  resolved symlink targets) require approval. File edits inside the workspace
  are allowed without approval. Subagents have no workspace, file or shell
  access.
- If the adapter cannot enforce these rules on a tool, that tool SHALL be
  disabled.

## 9. Reliability and performance

- Commands other than `wait`, `logs --follow` and `delegate` SHOULD return
  within 500 ms when the service is already running.
- Events SHALL be saved as they arrive, so logs survive a service restart.
- Closing the CLI or terminal SHALL NOT affect a run.

## 10. Configuration

Service settings live in `${XDG_CONFIG_HOME:-~/.config}/freehive/config.json`
(or `FH_CONFIG`) and MAY be overridden by `FH_*` environment variables:
`max_concurrent`, `run_timeout`, `approval_timeout`, `backend`,
`default_provider`, `projects_root`, `delegate_timeout`, `delegate_concurrency`,
`provider_timeout`, `provider_order`, and `providers`. The web Settings tab
SHALL write these keys to the config file and apply them live; changing
`backend` SHALL require a service restart.

The web and TUI components read: `FH_WEB_HOST` (default `127.0.0.1`),
`FH_WEB_PORT` (default 8787), `FH_WEB_TOKEN` (else `<data_dir>/web.token`),
`FH_KEYSTORE_FILE` (optional local JSON keystore file, mode `0600`),
`FH_FREEBUFF_BIN` (default `freebuff`), `FH_FREEBUFF_CONFIG_DIR` (default
`${XDG_CONFIG_HOME:-~/.config}/manicode`), `FH_OMP_BIN`, `FH_AMP_BIN`,
`FH_INTERPRETER_BIN`, and `FH_TUI_ROWS` / `FH_TUI_COLS` (default 36 / 110).

## 11. Acceptance criteria

1. `fh providers list --json` and `fh subagents --json` report provider
   readiness without revealing keys, and `fh delegate` returns a subagent
   answer through the selected role and provider, with auto fallback.
2. `fh run` returns IDs while the agent is still working.
3. After closing the terminal, the run completes and `fh result` returns its
   output from a new terminal.
4. `fh send` continues the session with the earlier context.
5. A shell command request pauses the run until approved or denied.
6. Two runs in one instance execute in order; runs in two instances execute
   concurrently.
7. Killing the service leaves stored history intact and marks active runs
   `interrupted`.
8. A coding run can call another free provider as a nested subagent, receives
   its text-only answer, and leaks no provider keys into logs, events or the
   database.
9. An instance created with `--agent freebuff-tui` runs a prompt through the
   installed Freebuff TUI, records the answer, tool events and changed files,
   and continues the session with `fh send`; `fh delegate --agent
   freebuff-tui` returns a one-shot answer.
10. `fh tui` and the `fh web` Freebuff TUI tab can view a live TUI screen,
    type text, send keys, resize and close the session; the web API rejects
    requests without the access token and serves the dashboard with it.
11. `fh delegate --agent omp|amp|interpreter` and matching instances run the
    installed CLI agents, map events/answers/changed files, and reject invalid
    `--provider`/`--model` combinations (only `omp` accepts `--model`).
12. Provider keys and the `amp` agent token can be set, tested and removed in
    the `fh web` Providers tab (and via `/api/auth`, `/api/auth/set`,
    `/api/auth/remove`), are stored in the keychain or `FH_KEYSTORE_FILE`
    keystore, never return to the browser, and never appear in the database,
    logs, events, or Freebuff TUI child environment.
13. A provider can have multiple named API keys (accounts). When one account is
    rate-limited, `fh delegate` and coding runs use the next account; auto
    routing skips only the cooling account, and no key value appears in output,
    events, logs or the database.
14. The `fh web` Projects tab creates a project folder in the projects root
    (default `~/Documents`) or uses an existing folder inside it, defaults the
    orchestrator to FreeBuff, plans with the orchestrator (using the strongest
    FreeBuff model when the API is configured, or the Freebuff TUI), delegates
    the plan tasks to lower-effort project agents, manages project agents, and
    opens a shell terminal in the project folder.
15. The `fh web` Settings tab saves the default projects root folder and global
    settings to the config file; new projects use the saved root and existing
    folders inside it can be selected for projects.
