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
5. **TUI manager (`freehive/tui.py`, `freehive/tmux.py`)**: owns Freebuff TUI
   processes in pseudo-terminals using `pty` and `select` (or in detached `tmux`
   sessions when `tmux` is on PATH; `FH_TMUX=0` forces PTY), renders their
   output with a built-in VT100/xterm screen emulator (text, colors, HTML,
   cursor), tracks live and recent TUI sessions, persists metadata in
   `<data_dir>/tui_sessions.json` to restore live tmux sessions after a
   graceful service restart, reads Freebuff chat logs, and drives one prompt
   at a time for `freebuff-tui` runs and delegation. It SHALL NOT require
   third-party terminal packages (`pexpect`, `pyte`) or `tmux`.
6. **Web dashboard (`fh web`, `freehive/web.py`, `freehive/webui.py`)**: a
   local HTTP server, built on `http.server` and run inside the background
   service in a background thread, that serves a single-page dashboard and a
   JSON API and forwards each API call to the service over the Unix socket.
   It SHALL bind `127.0.0.1` by default and require an access token (except
   the static page and `/api/health`). `fh web` starts the service if needed
   and prints the dashboard URL. The web server SHALL stop and restart with
   the service (`fh service restart`, the web **Restart service** button, or
   `POST /api/service/restart`).
7. **External CLI agents (`freehive/agents.py`)**: runs installed `omp`, `amp`
   and `interpreter` binaries headless for runs and delegation, maps `omp` JSON
   events to FreeHive events, passes managed credentials through the child
   environment, and records agent metadata and the `amp` agent credential.

The CLI and service SHALL use only the Python standard library; the adapter
SHALL have no third-party dependencies. The service SHALL listen on no network
port except the local web dashboard, which SHALL bind loopback by default and
require the access token. `fh service restart` SHALL stop the running service
and start a fresh one, including the web dashboard.

### Providers

Built-in providers, in default auto-routing order:

| id | Base URL | Key | Env fallbacks | Models |
| --- | --- | --- | --- | --- |
| `kilo` | `https://ai-gateway.kilo.ai/api/v1` | keyless (optional key) | `KILO_API_KEY` | static; default `nvidia/nemotron-3.5-lightning:free` |
| `groq` | `https://api.groq.com/openai/v1` | required | `GROQ_API_KEY` | default `openai/gpt-oss-120b`; free tier limits |
| `zai` | `https://api.z.ai/api/paas/v4` | required | `ZAI_API_KEY`, `ZAI_GLM_API_KEY` | free `glm-4.7-flash` (default), `glm-4.5-flash`, `glm-4.6v-flash` |
| `qwen-portal` | `https://portal.qwen.ai/v1` | required | `QWEN_PORTAL_API_KEY`, `QWEN_API_KEY` | `coder-model` (default), `vision-model`; free OAuth ended 2026-04-15 |
| `openrouter` | `https://openrouter.ai/api/v1` | required | `OPENROUTER_API_KEY` | dynamic, filtered to `:free`; quota `/key` |
| `stencil` | `https://cloud.stencil.so/v1` | required | `STENCIL_API_KEY` | default free `meta/muse-glimmer-1.5` |
| `gemini` | `https://generativelanguage.googleapis.com/v1beta/openai` | required | `GEMINI_API_KEY`, `GOOGLE_API_KEY` | Google AI Studio free tier |
| `cohere` | `https://api.cohere.ai/compatibility/v1` | required | `COHERE_API_KEY` | trial key: 1,000 calls/month |
| `nvidia` | `https://integrate.api.nvidia.com/v1` | required | `NVIDIA_API_KEY`, `NVIDIA_NIM_API_KEY` | NVIDIA NIM free developer credits |
| `cloudflare` | `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/v1` | required | `CLOUDFLARE_API_TOKEN` | static free models; default `@cf/openai/gpt-oss-120b`; set `CLOUDFLARE_ACCOUNT_ID`; 10,000 Neurons/day |
| `sea-lion` | `https://api.sea-lion.ai/v1` | required | `SEA_LION_API_KEY` | dynamic; default `aisingapore/Qwen-SEA-LION-v5-27B`; free POC key 10 RPM |
| `typhoon` | `https://api.opentyphoon.ai/v1` | required | `TYPHOON_API_KEY`, `OPENTYPHOON_API_KEY` | default `typhoon-v2.5-30b-a3b-instruct`; free research showcase |
| `freeinference` | `https://freeinference.org/v1` | required | `FREEINFERENCE_API_KEY` | free `glm-5.3-flash` (default), `deepseek-v4-flash`, `qwen3.6-35b`; email signup; logged for research |
| `ovhcloud` | `https://oai.endpoints.kepler.ai.cloud.ovh.net/v1` | keyless (optional key) | `OVHCLOUD_AI_API_KEY` | anonymous 2 requests/min per model; default `Qwen3.8-27B`; curated text models |
| `mixlayer` | `https://mixlayer.ai/v1` | required | `MIXLAYER_API_KEY` | free `qwen/qwen3.5-4b-free` (default) |
| `pollinations` | `https://text.pollinations.ai` | keyless | `POLLINATIONS_API_KEY` | Classic endpoint; `openai-fast` (default); `chat_path=/openai`; 45 s gap, 100 replies/day/IP |
| `ai-horde` | `https://oai.aihorde.net/v1` | keyless (optional key) | `AI_HORDE_API_KEY` | dynamic anonymous volunteer models; default `Qwen/Qwen3.8-Flash-Next` |
| `databricks` | `https://${DATABRICKS_HOST}/ai-gateway/mlflow/v1` | required | `DATABRICKS_TOKEN`, `DATABRICKS_API_TOKEN` | Free Edition, non-commercial, daily fair-use limits, data may train models; set `DATABRICKS_HOST`; model availability varies |
| `novai` | `https://aiapi-pro.com/v1` | required | `NOVAI_API_KEY` | free `glm-4.7-flash` (default), `glm-4.6v-flash`, `glm-4.1v-thinking-flash`; email signup; 10 calls/day, 5 RPM |
| `ollama` | `http://127.0.0.1:11434/v1` | keyless | `OLLAMA_API_KEY` | dynamic local models |
| `freebuff` | `https://api.freebuff.page/v1` | required | `FREEBUFF_FREE_API_KEY` | static catalog with aliases; gateway returned HTTP 404 in December 2026 |
| `freebuff-tui` | agentic (local Freebuff TUI) | keyless | — | installed Freebuff TUI; uses its own Freebuff login and no API key |

Every HTTP provider also checks `FH_<ID>_API_KEY`. `freebuff-tui` SHALL be
exposed as a keyless agentic provider (`kind: "agentic"`, `keyless: true`) in
`fh providers list`, `fh auth status`, `fh models`, the web Providers tab and
project orchestrators. It SHALL NOT need or store an API key; `fh auth set` and
`fh auth remove` SHALL reject it (exit `2`). Explicit `--provider
freebuff-tui` SHALL route delegate, run, send, schedule, instance and
project-agent work through the installed Freebuff TUI. `--provider auto` SHALL
continue to use HTTP providers only. The user MAY define custom
providers and override built-ins in `providers` in the config file. A provider
SHALL have a `base_url`; custom providers MAY set `keyless`, `api_key_env`,
static `models`, `default_model`, `dynamic_models`, `model_filter`, `roles`,
`key_url`, `session_header`, `extra_headers`, `chat_path`, `models_path`, and
`enabled`. `base_url` MAY contain `${VAR}` placeholders expanded from the
environment; a missing variable SHALL set the provider status to
`needs_config`. Invalid entries SHALL be skipped with a warning.

Credentials SHALL be resolved from a mode-`0600` local JSON keystore file
under the data directory (`<data_dir>/keystore.json`, or `FH_KEYSTORE_FILE`;
keys `<id>` for the default key and `<id>@<account>` for named accounts), then
environment variables when no stored key exists. An OS keychain or desktop
wallet SHALL NOT be required. A provider MAY have multiple stored keys
(accounts). Account names SHALL be lowercase letters, digits, `.`, `_` or `-`
(max 32 chars). `fh auth status` SHALL report each account name and source and
SHALL NOT print key values. The `amp` agent credential SHALL use the same store
under id `amp` and environment fallback `AMP_API_KEY` and SHALL have only one
key. Credential values SHALL NOT be stored in the database, logs, events, web
responses, or the Freebuff TUI environment.

### Routing and provider health

- `--provider auto` (default) SHALL build ordered targets from
  `provider_order`, then the built-in order, then remaining custom providers,
  skipping disabled, missing-key, missing-config, cooling-down, and model-less
  providers, and SHALL report skip reasons when no target remains. Each provider SHALL emit
  one target per stored account, ordered default first then named accounts.
- `--provider <id>` SHALL build one target per account for that provider, ignore
  cooldown, try the accounts in order, and disable fallback to other providers.
- `--model <id>` with `auto` SHALL keep only providers that list that model.
  Without `--model`, a provider uses its default or first available model.
- `fh delegate` and coding runs SHALL fail over across the targets from `auto`
  (and across accounts of an explicit provider) on model-call errors before
  reporting failure. `fh providers test` SHALL probe every account and SHALL
  support two modes. `health` (the default) checks the provider model list
  endpoint (`models_path`, default `/models`) only. `full` checks that endpoint
  and also sends a short prompt request to at least one model per account (the
  default model, or the first available model). A full test SHALL fail with
  `no_model` when no usable model exists.
  For a static provider, the test result model list SHALL contain the
  provider's configured models only, excluding paid or unsupported models from
  the live list; dynamic providers SHALL report their filtered live models.
  Model lists MAY be a JSON array or an object with a `data` array; model IDs
  SHALL come from `id` or `name`. Chat requests SHALL use `chat_path` (default
  `/chat/completions`) appended to `base_url`.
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
| `fh providers list` / `test [id] [--mode health\|full]` / `reset [id]` | Inspect providers, test endpoints (`health` checks the model list path, default `/models`; `full` also sends a test prompt to one model) and live models, clear cooldowns |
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
| `fh web` | Print the URL of the local web dashboard and JSON API run by the service |
| `fh service start` / `stop` / `restart` / `status` | Control the background service (and its web dashboard) |
| `fh auth set --provider <id> [--name NAME]` / `status [--provider <id>]` / `remove --provider <id> [--name NAME]` | Manage provider keys (multiple named accounts per provider) and the `amp` agent token in the local keystore (`<data_dir>/keystore.json` or `FH_KEYSTORE_FILE`). `freebuff-tui` appears in status as keyless (kind `agentic`); setting or removing a key for it is rejected |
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

- `freebuff-tui` SHALL also be available as a keyless agentic provider: a
  normal `freehive` instance SHALL accept `--provider freebuff-tui` on `fh run`,
  `fh send` and schedules (and on `instance create` / project agents), and
  `fh providers test freebuff-tui` SHALL check the installed binary instead of
  an HTTP endpoint in either mode. Runs started this way SHALL use the same
  TUI pipeline as
  `--agent freebuff-tui` and keep no API key requirement.
- An instance created with `--agent freebuff-tui` SHALL execute runs through
  the installed `freebuff` CLI in the workspace. The service SHALL start the
  TUI in a PTY, wait for its prompt box, type the prompt, poll Freebuff's chat
  log (`projects/<workspace>/chats/<timestamp>/chat-messages.json`) until an
  assistant message is marked complete, and return that text as the answer.
  Each TUI task SHALL read only the chat log created after its own session
  started, SHALL claim that chat while active, and SHALL ignore existing chats
  and chats claimed by parallel tasks. Interrupted messages SHALL NOT be
  accepted as final answers. `tool` blocks in the chat SHALL become
  `tool_call` / `tool_result` events, and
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
  own `AMP_API_KEY`; `interpreter` SHALL run `interpreter exec --skip-git-repo-check -s workspace-write <prompt>` so it can run in project folders that are not Git repositories and write inside the workspace.
  External agents SHALL run with the selected workspace folder as their
  working directory, including project workers configured with `agent:
  freehive` and an external provider such as `freebuff-tui`. Project task
  prompts for external agents SHALL include the workspace note and allow direct
  file edits.
  Managed provider keys SHALL be passed to `omp`/`interpreter` through the
  child environment and redacted from stored events and errors. Binary
  overrides SHALL be `FH_OMP_BIN`, `FH_AMP_BIN`, `FH_INTERPRETER_BIN`.
- `fh tui` SHALL list sessions, start a standalone TUI in a workspace, return
  the rendered screen (`text`, `html`, cursor, dimensions), accept text input
  and named keys, resize the PTY, read chat messages, and close the process.
  Sessions SHALL survive client exit (they live in the service) and the last
  20 closed sessions SHALL remain viewable. Resize limits: rows 8-120, columns
  40-400. Unknown keys or invalid sizes SHALL be usage errors (exit 2).
- When `tmux` is available, `fh tui` and TUI runs SHALL use detached tmux
  sessions (`fh_<tui_id>`, `remain-on-exit`) and the PTY backend otherwise;
  `FH_TMUX=0|false|no|off` SHALL force PTY. Session views SHALL include
  `backend` (`tmux` or `pty`) and `tmux_session`. A graceful service stop SHALL
  keep live tmux sessions alive, and the next service start SHALL restore them
  with their screen and chat (except `run` and `delegate` sessions). `fh tui
  stop` SHALL close the process and kill its tmux session. Multi-line prompts
  driven by FreeHive SHALL use bracketed paste so they arrive as one prompt.
  Tmux panes SHALL start with an explicit cleaned child environment from the
  service, not the tmux server environment, so provider keys and stale
  HOME/config values do not enter the TUI.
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
  SHALL be non-blocking: it SHALL record `planning` while the orchestrator
  writes the plan, parse the orchestrator JSON plan (`summary`, required
  markdown `document`, `requirements`, `tests` and `tasks[]`), and stop at
  `awaiting_approval` with no tasks running. The plan document SHALL restate
  the request and list the ordered steps the orchestrator will take, with
  task order, file scopes, dependencies, requirements and tests. A fallback
  markdown document SHALL be generated when the orchestrator omits it. While
  the plan is awaiting approval, users SHALL be able to edit the plan
  document, request, requirements, tests and tasks, or re-prompt the
  orchestrator with feedback to revise the plan; manual edits SHALL be
  normalized and invalid tasks, unknown dependencies and dependency cycles
  SHALL be rejected. Approval SHALL validate the plan, reset tasks to
  `pending`, set the status to `running` and start execution; only then do
  tasks run. After approval the plan SHALL record `running` then
  `succeeded`/`failed`. The plan SHALL automatically add a
  project agent for each task role that has no matching worker yet, delegate
  tasks subject to the orchestration rules below to a project agent (matching
  role first), and store task status, answer and errors. The orchestrator prompt SHALL use a swarm strategy and SHALL tell the orchestrator to aim for a configurable range (`swarm_min_agents` to `swarm_max_agents`, default 4 to 12) of worker agents running in parallel. Project plan files SHALL be discovered from
  `PLAN.md`, `*plan*.md` (case-insensitive) and `plans/*.md` (recursively,
  skipping hidden/build directories), with checklist progress (`steps`,
  `done`, `current`) and a title; `plan_path` SHALL be path-jailed to the
  project folder. Starting a plan SHALL accept a `goal`, a `plan_path`, or
  both, and SHALL include plan-file text in the orchestrator prompt. Task
  objects SHALL accept `fileMode` (`write`/`read`/`none`), `files` and
  `dependsOn` (1-based task indexes). Plan execution SHALL reject dependency
  cycles, run all ready tasks concurrently with no task count or parallel
  limit (project plan tasks SHALL NOT wait on the `delegate_concurrency`
  cap), never run two write-scope tasks with equal or parent/child overlapping
  files at the same time, treat write tasks with no files as owning the whole
  project, ignore write locks for read/none tasks, and mark tasks that depend
  on a failed task `skipped` (counted as failed). A failed task SHALL be retried
  automatically with a different provider until at least 3 different providers
  have attempted the task. Each retry SHALL use a distinct ready provider,
  starting with the project agent's configured provider (or the first ready
  provider for `auto`), skipping providers already tried for the task and
  preferring providers that serve the task role; the project orchestrator's
  provider SHALL be used only when more providers are needed. Each retry SHALL
  continue the work of the prior attempt instead of restarting it: the retrying
  agent SHALL receive the prior attempt's context (saved conversation state for
  the FreeHive adapter, or the prior progress and tool calls for other agents),
  the last error, files already changed, and a prompt that tells it to continue
  from where the previous attempt stopped and not redo finished work. Every task
  SHALL have a time limit (`project_task_timeout`, default 3600 seconds = one
  hour). If a task does not finish within the time limit, it SHALL stop and
  restart automatically on the next agent. The next agent SHALL receive the
  prior agent's context (saved conversation state for the FreeHive adapter, or
  the prior progress and tool calls for other agents), files already changed,
  the last error, and a prompt that tells it to continue from where the previous
  attempt stopped. Automatic time-limit restarts SHALL NOT count as provider
  failures and SHALL continue until the task finishes or is cancelled. Only after
  3 different providers have failed SHALL the plan stop with a fatal project
  error, mark remaining pending tasks `skipped` and stop running tasks, and send
  one `project_fatal_error` notification (instead of a plan-finished notification).
  If fewer than 3 ready providers are available, failure SHALL occur after every
  available provider has been tried. Each task SHALL record `retries`, the number
  of automatic retries used, and `restarts`, the number of automatic time-limit
  restarts used, and its current `provider`/`model` SHALL reflect the provider
  used by the current attempt. Restarting a failed task SHALL keep its
  saved continuation context when available.
  The plan and every task SHALL carry strict `requirements` (non-empty checkable
  statements) and `tests`. A test SHALL be a shell command run in the project
  folder (exit code 0 = pass), or a built-in `answer` check that passes only for
  a non-empty worker result; a plan fallback test of type `tasks` passes only
  when all tasks succeeded. Tests SHALL record `name`, `type`, `command`,
  `timeout`, and optional 1-based `requirement`; every requirement SHALL be
  covered by a test when requirement links are present. The orchestrator prompt
  SHALL require plan-level and task-level requirements and tests, with at least
  one requirement and one test for each, and SHALL tell the orchestrator that
  every requirement needs a test. The worker prompt SHALL include the task
  requirements and tests. Task tests SHALL run automatically after the worker
  returns; plan tests SHALL run after all tasks succeed. The result SHALL be
  stored in `verification` (`passed`, `requirements_met`, `tests[]`, `total`,
  `failed`, `error`, `ran_at`). If a task's requirements or tests do not pass,
  the task SHALL restart completely: its continuation context and saved state
  file SHALL be cleared, its answer/error/runtime fields SHALL be cleared, its
  attempt counter SHALL increase, and it SHALL run again with the original
  prompt. After 3 consecutive test failures for a task (provider failures SHALL
  NOT count as test failures and SHALL NOT trigger this restart), the task and
  all tasks it depends on (transitive `dependsOn` prerequisites) SHALL also
  restart completely. The task SHALL record `test_failures` (consecutive test
  failures, reset to 0 on a pass), `test_restarts` (test-failure restarts), and
  `restarted_dependencies` (dependency ids reset when the limit was reached). If
  plan tests fail, all tasks SHALL restart completely and the plan SHALL run
  again; the plan SHALL record `requirements`, `tests`, `test_failures`,
  `test_restarts`, and `verification`. The stored plan SHALL include
  `plan_path`, `plan_file` and `max_parallel` (null when unlimited). Each task
  SHALL include its selected project agent (`agent`), agent type
  (`agent_type`), and current provider/model (`provider`, `model`, optional
  `account`), including while the task is running. Users SHALL be able to
  restart a task with its transitive dependents or alone, retry failed,
  skipped or cancelled tasks, restart all tasks, cancel a pending or running
  task (pending dependents become `skipped`), and cancel a running plan.
  Restarting a task SHALL keep its prompt, title, role, files,
  dependencies and any saved continuation context, clear its old result/error
  and runtime fields, increment its attempt counter, and rerun it without
  calling the orchestrator again.
  Cancelling a running plan SHALL mark running tasks `failed` and pending
  tasks `skipped` with a cancellation reason. Project
  agents SHALL be added automatically for task roles without a worker and
  SHALL also be manageable per project (name, agent, role, optional
  provider/model). A
  project terminal SHALL start a shell (`/bin/bash`, `/bin/sh` or `$SHELL`) in
  the project folder in the shared PTY manager with
  `origin: "project"` and `meta.project`.
- The web server SHALL serve `GET /` (dashboard) and `GET /api/health`
  publicly, and SHALL require the access token (`X-FH-Token`,
  `Authorization: Bearer`, or `?token=`) on every other `/api/*` route. The
  token SHALL come from `FH_WEB_TOKEN` or `<data_dir>/web.token`
  (created mode 0600). Default bind: `127.0.0.1:8787` (`FH_WEB_HOST`,
  `FH_WEB_PORT`, or config keys `web_host`, `web_port`).
- The API SHALL expose overview, instances, runs (create, list, view, cancel),
  sessions (list, view with events and diagnostics, send, cancel), approvals
  (list, approve, deny), schedules (list, add, remove), providers (list, test,
  reset), credentials (`GET /api/auth`, `POST /api/auth/set`,
  `POST /api/auth/remove`), projects (list, folders, create, view, update,
  remove, agents add/remove, plan, terminal), settings (get, update),
  notifications (list, mark read, mark all read, clear), limits, models, usage,
  subagents, delegation, and Freebuff TUI (list,
  create, view screen and chat, input, resize, close).
  Errors SHALL be JSON `{error, kind, ...}` with 400/401/404/409/500/502/503/504
  status codes (including `keystore_error` -> 503).
-   The dashboard SHALL be a single self-contained HTML page (no external CDN)
  with tabs for Overview, Agents & runs, Projects, Sessions, Freebuff TUI,
  Approvals, Providers & limits, and Settings.
  Provider, model and provider-order fields SHALL be dropdown/select controls
  populated from provider and model metadata; model options SHALL follow the
  selected provider or agent and SHALL be disabled when that agent does not
  support model selection. Provider order SHALL use a multiple-choice selector.
  The Projects tab SHALL create projects (new folder or existing folder inside
  the projects root),   edit the orchestrator, start planning/delegation,
  auto-add and manage project agents, show the plan document, an approval
  editor for manual edits and AI revision feedback, a task dependency tree,
  and plan tasks and results with no task limit, show each plan's and task's
  requirements, tests and verification result, and open project shell
  terminals. The Settings tab SHALL edit the default projects root folder and
  global settings (`projects_root`, `max_concurrent`, `run_timeout`,
  `approval_timeout`, `always_approve`, `default_provider`, `provider_order`,
  `delegate_timeout`, `delegate_concurrency`, `swarm_min_agents`,
  `swarm_max_agents`, `project_task_timeout`, `provider_timeout`), save them
  to the config file and apply them to the running service. The Settings tab
  SHALL include an **Always approve** button that sets `always_approve`, and a
  **Restart service** button that restarts the background service. The
  Approvals tab SHALL include an **Always auto-approve** button that toggles the
  same `always_approve` preference, saves it to the config file so it persists
  across reloads and service restarts, and shows its current on/off state.
  `GET /api/approvals` SHALL include `always_approve`. The TUI tab SHALL show
  the live rendered screen, text input, key buttons, resize controls, session
  close, and the Freebuff chat panel.   The Providers tab SHALL show credential
  source, per-account names and Remove controls, key-page links, and
  Add/Replace/Remove-all controls with a password field and an optional account
  name field for every provider, plus Set/Replace/Remove controls for the `amp`
  agent credential; saving SHALL NOT return or display the key value.
  `/api/auth` SHALL include `key_count` and `accounts`; `/api/auth/set` and
  `/api/auth/remove` SHALL accept an optional `name` account.
- The dashboard SHALL have a header notification bell with an unread count and
  recent history linking to the related run, session, project, approval,
  schedule or TUI view. The service SHALL record notifications when runs finish
  (succeeded, failed, cancelled or interrupted), approval requests arrive or
  expire, project plans finish or fail (including a fatal project error after 3
  different providers fail a task), schedules fail, standalone TUI sessions exit and
  settings need a service restart. The Settings tab SHALL let the user
  enable browser notifications, in-dashboard pop-up alerts and sound, stored in
  the browser.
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
  `--timeout` or `delegate_timeout` (default 600 s); timeout exits 7.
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
`approval_timeout` (default 12 hours) SHALL be denied. When `always_approve` is
on, new and pending approval requests SHALL be approved automatically and the
choice SHALL persist in the config file across service restarts.

A coding run SHALL use a prompt-based JSON tool block protocol with tools
`list_dir`, `read_file`, `write_file`, `shell`, and `subagent`, and SHALL save
conversation history as plain chat messages after success so `fh send`
continues the session. The adapter SHALL enforce `FH_AGENT_MAX_STEPS` (default
24), `FH_REQUEST_TIMEOUT` (default 180 s), `FH_SHELL_TIMEOUT` (default 120 s)
and `FH_HISTORY_MESSAGES` (default 40).

## 8. Security and permissions

- The socket and data directory SHALL be accessible only to the owning user
  (modes 0600 and 0700). The service SHALL listen on no network port except
  the local web dashboard, which SHALL bind loopback by default.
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
`max_concurrent`, `run_timeout`, `approval_timeout`, `always_approve`, `backend`,
`default_provider`, `projects_root`, `delegate_timeout`, `delegate_concurrency`,
`swarm_min_agents`, `swarm_max_agents`, `project_task_timeout`,
`provider_timeout`, `provider_order`, `providers`, `web_host`, and `web_port`.
The web Settings tab SHALL write the editable settings to the config file and
apply them live; changing `backend`, `web_host` or `web_port` SHALL require a
service restart. `FH_WEB_HOST` (default `127.0.0.1`), `FH_WEB_PORT` (default
8787) and `FH_WEB_TOKEN` (else `<data_dir>/web.token`) configure the service
web dashboard.

The TUI components also read:
`FH_KEYSTORE_FILE` (optional local JSON keystore file, mode `0600`, default
`<data_dir>/keystore.json`),
`FH_FREEBUFF_BIN` (default `freebuff`), `FH_FREEBUFF_CONFIG_DIR` (default
`${XDG_CONFIG_HOME:-~/.config}/manicode`), `FH_OMP_BIN`, `FH_AMP_BIN`,
`FH_INTERPRETER_BIN`, `FH_TUI_ROWS` / `FH_TUI_COLS` (default 36 / 110), and
`FH_TMUX` (set `0`, `false`, `no` or `off` to force the PTY backend when tmux
is installed).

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
    `/api/auth/remove`), are stored in the local keystore (`<data_dir>/keystore.json`
    or `FH_KEYSTORE_FILE`), never return to the browser, and never appear in the database,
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
16. The `fh web` dashboard shows notifications for finished requests and other
    events that need user attention (approvals, project plans, failed schedules,
    TUI session exits and required service restarts) in a header bell with an
    unread count and optional browser notifications, pop-ups and sound.
17. Project plans can use a discovered markdown plan file (with checklist
    progress), accept `goal`, `plan_path` or both, run independent
    read/write-scoped tasks in parallel with dependency and write-scope
    locking, reject dependency cycles, skip dependents of failed tasks, and
    store the plan file metadata. Plans are detailed documents with an ordered
    step list; after generation users can manually edit the plan or ask the AI
    to revise it, and nothing runs until the user approves the plan. The
    project view shows tasks as a dependency tree. Every plan and task has
    strict requirements and tests; failing tests restart the task from scratch,
    and 3 consecutive test failures restart the task and its dependencies
    (provider failures are not counted as test failures).
18. With tmux installed, live TUI sessions use detached tmux sessions, survive
    a graceful service stop and restart with their screen and chat, and close
    when stopped; without tmux (or with `FH_TMUX=0`) the PTY backend remains.
