# FreeHive reference

Detailed notes for agents that drive `fh`. The main workflow is in
`../SKILL.md`.

## Install check

`fh` is a Python 3.10+ CLI. It talks to a local per-user service (`fhd`) over
a Unix socket; no network port is opened. The CLI starts the service
automatically when needed. Runs need Node.js 18+ for `adapter/agent.mjs`.

- From the repository: `export PATH="$PWD/bin:$PATH"` or use `./bin/fh`.
- Installed package: `pip install -e .` (from the repository) provides `fh`
  and `fhd` on PATH.
- Data directory: `~/.local/share/freehive` (override with `FH_DATA_DIR`). It
  holds the SQLite database (`freehive.db`), `service.sock`, `service.log` and
  `tui_sessions.json` (metadata for restoring live tmux TUI sessions). Do not
  edit these files directly; use `fh`.
- Config: `~/.config/freehive/config.json` (or `FH_CONFIG`; config directory
  override `FH_CONFIG_DIR`). The web Settings tab writes this file and applies
  settings live; restart the service after changing `backend`.
- `fh guide --json` returns the concepts, workflow, commands, roles, approval
  policy, exit codes and safety rules in machine-readable form.

## Command reference

Every command accepts `--json` anywhere on the command line (`FH_JSON=1` sets
JSON as default). In JSON mode, successful output is one JSON object on stdout
(`logs --json` prints one JSON object per line). Errors are one JSON object on
stdout with `error`, `exit_code`, usually `hint`, and sometimes extra fields
(`reasons`, `attempts`, `available`, `env_vars`, `ok`, `results`). Human output
is not stable for parsing.

| Command | Flags and behavior | JSON result |
| --- | --- | --- |
| `fh providers list` | Lists providers in routing order with status, key source and cooldowns. Includes the keyless agentic provider `freebuff-tui` (`kind: "agentic"`, `keyless: true`, status `ready` or `unavailable` from its binary). | `default_provider`, `order[]`, `ready`, `providers[]`, `warnings[]` |
| `fh providers test [provider]` | Probes one provider or all enabled providers (`GET /models`). Static providers report their configured models only (paid or unsupported live models are excluded); dynamic providers report filtered live models. Updates health. Exits `5` if any result fails. | `ok`, `results[]` (`provider`, `ok`, `status`, `models`, `model_count`, `latency_ms`, `error`, `error_type`, `hint`) |
| `fh providers reset [provider]` | Clears cooldowns and failure counts. No id clears all providers with health state. | `reset[]` |
| `fh models [--provider P] [--refresh]` | Lists models across enabled providers or one provider. Dynamic providers use live `/models` (60 s cache; `--refresh` bypasses it). Entries include model `limits` metadata when provided. | `default_provider`, `models[]` (`provider`, `id`, `default`, `roles`, `source`, `available`, `limits`, optional `rate`), `providers[]`, `warnings[]` |
| `fh limits [--provider P] [--refresh]` | Shows full model usage limits: provider quota endpoint, captured rate-limit headers, model context/output limits and provider health. Quota/model data is cached for 60 s; `--refresh` bypasses it. | `generated_at`, `default_provider`, `providers[]` (`id`, `label`, `status`, `ready`, `credential_source`, `quota_path`, `quota`, `rate_limits` (`latest`, `by_model`), `models[]` with `context_length`, `max_output_tokens`, `limits`, optional `rate`, `rate_limit`, `health`), flat `models[]`, `warnings[]` |
| `fh diagnostics <session>` | Full diagnostics for a session (or a run ID, resolved to its session). | `type: "session_diagnostics"`, `session_id`, `instance`, `dir`, route, `status` (`runs_by_status`, active/queued/waiting, last run), `timing`, `runs[]`, `events` (`total`, `by_type`, first/last), `usage` (`summary`, `by_provider`, `by_model`, `by_scope`), `tools` (`total_calls`, `total_errors`, `by_name`), `approvals` (`pending`, `by_status`, `items`), `errors[]`, `fallbacks[]`, `changed_files[]`, `state`, `providers[]`, `issues[]`, `pending_approvals[]` |
| `fh subagents` | Lists roles, ready targets and agents. Targets omit credentials. | `roles[]` (`name`, `description`), `default_role`, `targets[]` (`provider`, `label`, `model`, `roles`, `preferred`), `providers_enabled`, `agents[]` (`id`: `freehive`, `freebuff-tui`, `omp`, `amp`, or `interpreter`; `label`, `kind` (`adapter`, `agentic`, `cli`), `available`, `description`, `binary` for TUI/CLI agents, `keyless` for `freebuff-tui`, `requires_key`/`credential_env_vars`/`key_url` for `amp`) |
| `fh delegate [prompt]` | Flags `--role R`, `--provider P`, `--model M`, `--agent freehive\|freebuff-tui\|omp\|amp\|interpreter`, `--cwd DIR`, `--system TEXT`, `--timeout S`. Omit prompt or use `-` for stdin. Blocking. With `--agent freebuff-tui` (or `--provider freebuff-tui`) the prompt goes to the installed Freebuff TUI; `--model` is rejected. With `--agent omp|amp|interpreter` (or the matching `--provider`) FreeHive runs that headless CLI agent in `--cwd` (default: temporary directory); only `omp` accepts `--model`. | Success: `status: "succeeded"`, `role`, `provider`, `model`, `answer`, `attempts[]`, `usage`, `elapsed_ms`; TUI calls add `tui_session_id` and `changed_files`, with `provider`/`model` both `freebuff-tui`. CLI agent calls use the agent id as `provider` (and `model` equal to the agent id, or the omp model), add `changed_files`, and return token usage from omp when reported |
| `fh instance create <name> --dir <path>` | `--provider <id\|auto>` (including keyless agentic `freebuff-tui`), `--model <m>`, `--agent freehive\|freebuff-tui\|omp\|amp\|interpreter` (default `freehive`). Registers an existing workspace directory. Non-`freehive` instances run the installed TUI/CLI agent (no `--provider`; only `omp` accepts `--model`). Name: letters, digits, `.`, `_`, `-`, max 64. | `name`, `dir`, `agent`, `provider`, `model`, `created_at`; TUI instances add `tui_available`, `tui_binary`; CLI instances add `agent_available`, `agent_binary` |
| `fh instance list` | Lists instances. | `instances[]`: `name`, `dir`, `agent`, `provider`, `model`, `created_at`, `sessions`, `active_run`, `queued` |
| `fh instance remove <name>` | Fails (exit `1`) while runs are queued or active. Never deletes workspace files. | `removed` |
| `fh run <instance> [prompt]` | `--provider P`, `--model M`. Omit prompt or use `-` for stdin. Creates a session and queues a run; returns immediately. On a `freebuff-tui` instance the route is `freebuff-tui`/`freebuff-tui` and `--provider`/`--model` (other than `freebuff-tui`) are rejected. On `omp`/`amp`/`interpreter` instances the route provider is the agent id; `--provider` must not differ, `--model` is accepted only for `omp`. | `session_id`, `run_id`, `instance`, `status` (`queued`), `provider`, `provider_requested`, `model`, `fallbacks[]` |
| `fh send <session> [prompt]` | `--provider P`, `--model M`. Prompt from stdin with `-` or omitted. Keeps session history; route defaults to the session route. | Same shape as `run`, with a new `run_id` |
| `fh wait <run>` | `--timeout <seconds>` (float). Blocks until terminal state or approval. See exit codes. | Terminal: `run_id`, `session_id`, `instance`, `status`, `provider`, `provider_requested`, `model`, `error`, `exit_code`. Waiting: same plus `approval`, `exit_code: 6`. |
| `fh status [<id>]` | No id: service overview. Run id, session id, or instance name: that object. | `type` is `overview`, `run`, `session`, or `instance` |
| `fh result <run>` | Final answer and changed files. Exit `5` if the run failed, cancelled, or interrupted. Exit `1` if not finished. | `run_id`, `session_id`, `instance`, `status`, `answer`, `changed_files`, `provider`, `provider_requested`, `model`, `error` |
| `fh approve <request>` / `fh deny <request>` | Answers a pending approval; the run resumes. | decision fields include `id`, `run_id`, `status` |
| `fh cancel <run>` | Stops a queued or active run. | `run_id`, `status`, `error` |
| `fh logs <session>` | `--follow` streams until the session has no active or queued runs. | Without follow: `{session_id, events[]}`. With `--json`, events are JSON Lines. |
| `fh service start\|stop\|restart\|status` | Start, stop, restart, or inspect the background service. `restart` returns service status plus `restarted: true` and `was_running`. | Status includes `pid`, `version`, `config` (with `default_provider`, timeouts, `provider_order`), provider/run counts, `tui_available`, `tui_binary`, `tui_backend`, `tmux_available`, `tui_sessions` |
| `fh usage [--provider P]` | Local delegation statistics and provider health. For provider-reported limits and quotas, use `fh limits`. | `service`, `delegations` (`total`, `succeeded`, `failed`, `timed_out`, `by_provider`), `providers[]`, `tokens` (`summary`, `by_provider`, `by_model` from `model_call` events), `agents` (`tui_available`, `tui_binary`, `tui_sessions`, `tui_running`), optional `note` |
| `fh schedule add <instance> [prompt] --at <time>` | `--at` takes ISO-8601 (`2026-12-29T09:00:00Z`) or relative time (`+30m`, `+2h`). Optional `--provider`, `--model`. Prompt from stdin with `-`. | `id`, `instance`, `prompt`, `provider`, `model`, `at`, `status` (`pending`), `run_id`, `session_id`, `error` |
| `fh schedule list` | Lists schedules. | `schedules[]` |
| `fh schedule remove <id>` | Only `pending` schedules can be removed; otherwise exit `1`. | `removed` |
| `fh tui list` | Lists live and recent (last 20 closed) Freebuff TUI sessions. | `sessions[]` (see below), `available`, `binary`, `backend` (`tmux` or `pty`), `tmux_available`, `started_at` |
| `fh tui start <dir>` | `--name N`, `--rows R` (8-120, default 36), `--cols C` (40-400, default 110). Starts the installed `freebuff` CLI in a detached tmux session when tmux is available (or a service-owned PTY otherwise; `FH_TMUX=0` forces PTY). `origin` is `cli`. | Session view with `screen` and `chat` included |
| `fh tui view <id>` | Shows session fields and the rendered screen. | Session view with `screen.text`, `screen.full_text`, `screen.html`, `screen.cursor`, `screen.cols`, `screen.rows`, `screen.alt_screen` and `chat` |
| `fh tui send <id> [text]` | `--enter` appends Enter. Omit text or use `-` to read stdin; empty stdin is an error (exit `2`). | `ok: true`, `session` (view without screen) |
| `fh tui key <id> <key...>` | Sends named keys. Known names: `enter`/`return`, `esc`/`escape`, `tab`, `shift+tab`, `backspace`, `delete`/`del`, `insert`, `up`, `down`, `left`, `right`, `home`, `end`, `pageup`/`pgup`, `pagedown`/`pgdn`, `space`, `ctrl+a`..`ctrl+z` (`ctrl-c`, `ctrl-d`, `ctrl-l`, `ctrl-u`, `ctrl-a`, `ctrl-e`, `ctrl-z` aliases). Unknown key = exit `2`. | `ok: true`, `session` |
| `fh tui resize <id> --rows R --cols C` | Resizes the PTY and screen (rows 8-120, cols 40-400). | `ok: true`, `session` (`rows`, `cols`) |
| `fh tui chat <id>` | Freebuff chat messages read from the TUI's chat log (`chat-messages.json`). | `session_id`, `chat_id`, `path`, `exists`, `messages[]` (`role`, `id`, `text`, `reasoning`, `tools[]` with `id`/`name`/`input`/`output`, `is_complete`, `credits`, `completion_time`, `timestamp`), `message_count`, `updated_at`, `latest_answer` |
| `fh tui stop <id>` | Closes the TUI process (SIGTERM then SIGKILL). Final screen and chat remain viewable. | `ok: true`, `session` (`alive: false`, `state: "exited"`, `exit_code`) |
| `fh web` | Starts the service if needed and prints the URL of the local web dashboard and JSON API run by the service. Defaults: host `127.0.0.1` (`FH_WEB_HOST` or config `web_host`), port `8787` (`FH_WEB_PORT` or config `web_port`), token from `FH_WEB_TOKEN` or `<data_dir>/web.token` (created mode `0600`). | Prints the URL with `?token=...`; with `--json`, `{url, host, port, token, running}`. HTTP API described below |
| `fh auth set --provider <id> [--name NAME]` | Stores a key from stdin (or a TTY prompt) in the local keystore file (`<data_dir>/keystore.json` or `FH_KEYSTORE_FILE`). Accepts provider ids and agent credential ids (`amp`). Rejects keyless agentic provider `freebuff-tui` (exit `2`). Without `--name` it sets the default key; `--name` adds an extra account for the same provider (multiple free-tier keys rotate automatically). Account names: lowercase letters, digits, `.`, `_`, `-` (max 32). | `provider`, `stored: true`, `source: "keystore"`, plus `name` and `key_count` when `--name` is used |
| `fh auth status [--provider <id>]` | Shows whether credentials are configured, their named accounts and sources; never prints key values. All providers, the keyless agentic provider `freebuff-tui` (`kind: "agentic"`), plus agent credentials (`amp`, `kind: "agent"`) are included. | `providers[]` (`provider`, `label`, `kind`, `configured`, `source`, `key_count`, `accounts[]` with `name`/`source`/`env_var`, `keyless`, `env_vars`, `status`, `key_url`) |
| `fh auth remove --provider <id> [--name NAME]` | Removes one named account, or all stored keys for the provider/`amp` when `--name` is omitted. Rejects keyless agentic provider `freebuff-tui` (exit `2`). | `provider`, `removed`, plus `name` when `--name` is used |
| `fh guide` | Prints the compact agent guide; `--json` returns full structured data. | `name`, `cli`, `daemon`, `version`, `purpose`, `concepts`, `workflow`, `commands`, `subagent_roles`, `nested_subagent_tool`, `exit_codes`, `json_rules`, `approval_policy`, `safety` |
| `fh version` | Prints the CLI version. | `name`, `cli`, `version` |

Agents should not set, read, or remove keys unless the user explicitly asks.
Never ask for a key in chat or print a key value.

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success. `run`/`send`/`schedule add` return `0` once accepted, not when work finishes. |
| `1` | General error (for example: removing an instance with active runs, removing a fired schedule, reading a result that is not ready, no ready provider with `auto`). |
| `2` | Invalid usage (bad flags, empty prompt, invalid name/dir/time, unknown provider, disabled provider, unsupported model with `auto`). |
| `3` | Service unavailable (socket missing or not answering). |
| `4` | Not found (unknown run, session, instance, schedule, or approval). |
| `5` | Run or delegation failed, cancelled, or interrupted; also a failed provider test. `result` uses this for those run states. |
| `6` | Run is waiting for input (pending approval); emitted by `wait`. |
| `7` | `wait --timeout` expired while the run is still queued/running/waiting; `delegate --timeout` expired. |

For `delegate`, provider errors carry `error` and `attempts`; unexpected
provider failures return exit `5` with kind `delegate_failed`, and a timeout
returns exit `7` with kind `timeout`. Routing/config failures return exit `2`
(unknown provider, missing key, model not found) or exit `1` (no ready
provider).

## Providers and readiness

Built-in providers in default auto order: `kilo`, `groq`, `cerebras`, `zai`,
`commandcode`, `qwen-portal`, `qwencloud`, `openrouter`, `stencil`, `venice`,
`gemini`, `cohere`, `nvidia`, `sambanova`, `ollama`, `freebuff`.

| Provider | Base URL | Keyless | Environment fallback | Default / discovery |
| --- | --- | --- | --- | --- |
| `kilo` | `https://ai-gateway.kilo.ai/api/v1` | yes (optional key) | `KILO_API_KEY` | default `nvidia/nemotron-3.5-lightning:free`; static list also has `kilo-auto/free` |
| `groq` | `https://api.groq.com/openai/v1` | no | `GROQ_API_KEY` | default `openai/gpt-oss-120b`; free tier 10 RPM / 100 RPD / 200K TPD per model |
| `cerebras` | `https://api.cerebras.ai/v1` | no | `CEREBRAS_API_KEY` | default `gpt-oss-120b`; $5 trial credit, payment method required |
| `zai` | `https://api.z.ai/api/paas/v4` | no | `ZAI_API_KEY`, `ZAI_GLM_API_KEY` | static free models `glm-4.7-flash`, `glm-4.5-flash`, `glm-4.6v-flash`; default `glm-4.7-flash` |
| `commandcode` | `https://api.commandcode.ai/provider/v1` | no | `COMMAND_CODE_API_KEY`, `COMMANDCODE_API_KEY` | no built-in models: its free models fail with HTTP 400 `not supported on this endpoint`, and `glyph-cluster:free` is blocked; add `providers.commandcode.models` to opt in; sends required `CommandCode-Session-Id` header |
| `qwen-portal` | `https://portal.qwen.ai/v1` | no | `QWEN_PORTAL_API_KEY`, `QWEN_API_KEY` | static `coder-model` (default), `vision-model`; Qwen Code free OAuth ended 2026-04-15 |
| `qwencloud` | `https://maas.qwencloudapi.com/compatible-mode/v1` | no | `QWENCLOUD_API_KEY`, `DASHSCOPE_API_KEY` | dynamic models; default `qwen-plus`; 90-day free quota after payment info |
| `openrouter` | `https://openrouter.ai/api/v1` | no | `OPENROUTER_API_KEY` | dynamic `/models`, keeps IDs ending `:free`; quota `/key` |
| `stencil` | `https://cloud.stencil.so/v1` | no | `STENCIL_API_KEY` | default free `meta/muse-glimmer-1.5`; keys start `sk-omp-` |
| `venice` | `https://api.venice.ai/api/v1` | no | `VENICE_API_KEY` | dynamic models; no unmetered free tier (USD credits or DIEM, 1 DIEM = $1/day) |
| `gemini` | `https://generativelanguage.googleapis.com/v1beta/openai` | no | `GEMINI_API_KEY`, `GOOGLE_API_KEY` | Google AI Studio free tier; OpenAI-compatible endpoint |
| `cohere` | `https://api.cohere.ai/compatibility/v1` | no | `COHERE_API_KEY` | trial key: 1,000 calls/month |
| `nvidia` | `https://integrate.api.nvidia.com/v1` | no | `NVIDIA_API_KEY`, `NVIDIA_NIM_API_KEY` | NVIDIA NIM free developer credits |
| `sambanova` | `https://api.sambanova.ai/v1` | no | `SAMBANOVA_API_KEY` | free tier; provider docs may require a payment method |
| `ollama` | `http://127.0.0.1:11434/v1` | yes | `OLLAMA_API_KEY` | dynamic `/models`, first pulled model is default |
| `freebuff` | `https://api.freebuff.page/v1` | no | `FREEBUFF_FREE_API_KEY` | default `deepseek/deepseek-v4-flash-fast`; static catalog and aliases; endpoint returned HTTP 404 in December 2026 |

Every provider also checks `FH_<ID>_API_KEY` (non-alphanumeric characters
become `_`). Credentials are resolved from the local keystore first, then the
provider's environment variables in order.

Provider `status` in `fh providers list --json` is one of:

- `ready` — enabled, has a key (or keyless), not cooling down, and has a model
  or dynamic discovery.
- `needs_key` — missing required credential; `hint` gives the auth command and
  env var.
- `cooldown` — recent failures (see health below); `cooldown_until` is set.
- `disabled` — `enabled: false` in config.
- `no_model` — no default/static model and dynamic discovery is off.

Credential fields: `configured`, `keyless`, `credential_source` (`keystore`,
`environment`, or null), `credential_env_var`, `env_vars[]`, `key_count`, and
`accounts[]` (`name`, `source`, `env_var`, plus cooldown/error fields in
`providers list`). Key values are
never returned by any command or event.

Provider health is in-memory in the service and exposed by `fh providers list`
and `fh usage`. Failure handling:

- `rate_limit` (HTTP 429): honors `Retry-After`, else 20/40/80/160 s
  exponential backoff (capped at 300 s).
- `auth` / `quota` (401, 403, 402): 300 s cooldown.
- `network` / `timeout` / `server` (5xx): 15/30/60/120 s backoff (capped at
  120 s).
- Any success clears the provider's cooldown and failure count. Cooldowns are
  capped at 900 s. `fh providers reset [id]` clears them immediately.

Routing: `--provider auto` (default, or the config `default_provider`) tries
ready providers in `provider_order`, built-in order, then remaining custom
providers, skipping disabled / missing-key / cooling providers and reporting
skips as `reasons` if no target is left. `--model M` with `auto` keeps only
providers that list `M` (aliases resolved per provider). Explicit
`--provider P` builds exactly one target, ignores cooldown, and disables
fallback. `fh delegate` and coding runs fail over across auto targets on model
call errors.

## Custom provider configuration

Config file: `~/.config/freehive/config.json` or `FH_CONFIG`. Top-level keys:
`max_concurrent`, `run_timeout`, `approval_timeout`, `always_approve`,
`backend` (`freehive` or `fake`), `default_provider`, `projects_root` (default `~/Documents`),
`delegate_timeout`, `delegate_concurrency`, `provider_timeout`,
`provider_order`, `providers`. The web Settings tab saves these keys and
applies them live (except `backend`, which needs a service restart).

Each `providers.<id>` object accepts:

| Key | Meaning |
| --- | --- |
| `base_url` | Required for custom providers. `http://` or `https://`, no trailing slash needed. |
| `label` | Display name. |
| `keyless` | No key required and no Authorization header sent. |
| `models` | Static model IDs. |
| `default_model` | Default model; otherwise first static/discovered model. |
| `dynamic_models` | Discover via `GET <base_url>/models` (default true for a custom provider with no `models`). |
| `model_filter` | Keep only IDs ending with this string. |
| `api_key_env` | Extra env var names checked after the local keystore and before `FH_<ID>_API_KEY`. |
| `roles` | Roles the provider is preferred for (default `["general"]`). |
| `enabled` | `false` disables the provider. |
| `quota_path` | Optional path appended to `base_url` for a quota endpoint (for example `/key`). |
| `key_url` | Optional link to the provider's key page. |
| `session_header` | Optional header name that receives a per-conversation session id (for example `CommandCode-Session-Id`). |
| `extra_headers` | Optional object of extra headers sent with provider requests. |
| `aliases`, `rates`, `flavor`, `notes` | Optional metadata; `flavor: "freebuff"` preserves alias handling. |

Built-ins can be overridden by adding `providers.<builtin-id>`; custom
provider IDs must match `^[a-z0-9][a-z0-9._-]{0,31}$`. Invalid entries are
skipped with a warning shown in `fh providers list --json` (`warnings[]`) and
`fh models --json`.

Restart the service after config changes (`fh service restart`, or the
**Restart service** button in the web Settings tab).

## Model usage limits (`fh limits`)

`fh limits --json [--provider P] [--refresh]` reports what providers expose
about their limits:

- `quota`: result of `GET <base_url><quota_path>` when `quota_path` is set.
  Built-in OpenRouter uses `/key`, which returns `limit`, `usage`,
  `limit_remaining`, `limit_reset`, `is_free_tier` and `rate_limit`. Result
  shape: `ok`, `source: "endpoint"`, `path`, `fetched_at`, `latency_ms`,
  `http_status`, `data` (or `error`, `error_type`, `hint` when `ok` is false).
- `rate_limits.latest` and `rate_limits.by_model`: normalized headers from the
  most recent delegate call, coding-run model call, or probe. Shape:
  `captured_at`, `provider`, `model`, `status`, `source` (`delegate`,
  `coding`, `probe`), `groups` (`requests`, `tokens`, `credits`, with window
  suffixes such as `tokens_minute` and `requests_day`; fields `limit`,
  `remaining`, `reset`, `reset_seconds`), `headers` (raw lowercase header
  values) and `retry_after_s`.
- `models[].limits`: `context_length`, `max_output_tokens` and `pricing` from
  the provider's `/models` metadata, and top-level `context_length` and
  `max_output_tokens` for convenience. `rates` (Freebuff multipliers) appear
  as `rate`.
- `health`: provider status, cooldown, consecutive failures and last
  error/success timestamps.

`fh providers list --json` includes the latest captured `rate_limit` for each
provider. A null/empty value means no limit data has been reported yet.

## External CLI agents (`omp`, `amp`, `interpreter`)

- `fh instance create <name> --dir <path> --agent omp [--model <omp-model>]`
  creates a workspace instance executed by the installed `omp` CLI. `amp` and
  `interpreter` work the same way (without `--model`). `fh delegate --agent
  <agent> [--cwd DIR]` runs one prompt in a temporary workspace unless `--cwd`
  is set. `--provider omp|amp|interpreter` is accepted as an alias on
  `fh delegate`.
- `omp` runs `omp --mode json --no-session [--model M] -p` with the prompt on
  stdin. It parses JSON lines (`session`, `message_end`, `tool_execution_start`,
  `tool_execution_end`, `agent_end`), records tool calls/results, extracts
  changed files from write/edit tool arguments, and maps usage (`prompt_tokens`,
  `completion_tokens`, `total_tokens`). The returned `model` is the model
  reported by omp (or `--model`).
- `amp` runs `amp -x <prompt>`. Its access token (`sgamp_...`) is managed as
  agent credential `amp`: `fh auth set --provider amp`, the web Providers tab,
  or `AMP_API_KEY`. The `amp` child receives `AMP_API_KEY` but not other
  provider keys. Amp Free mode is selected inside Amp.
- `interpreter` runs `interpreter exec <prompt>` (fallback binary `i`).
- Provider keys managed by FreeHive are passed to `omp`/`interpreter` under
  their standard provider environment names, and removed from the inherited
  environment first. `amp` receives only its own token. Stored events, answers
  and errors redact those secrets.
- Binary overrides: `FH_OMP_BIN`, `FH_AMP_BIN`, `FH_INTERPRETER_BIN`. Missing
  binaries fail the run/delegation with a clear error. `fh subagents --json`
  shows `available` and `binary` for each agent; instance create adds
  `agent_available` and `agent_binary` for CLI agents.
- `fh send` on a CLI-agent session prefixes earlier turns (up to 6) as context.

## Freebuff TUI agent and live TUI sessions (`fh tui`)

- `--agent freebuff-tui` on `instance create` stores `instances.agent =
  "freebuff-tui"`. Runs and `send` calls on that instance are executed by
  `TuiBridge`: the service starts the installed Freebuff CLI in the workspace
  (PTY), waits for its prompt box ("Enter a coding task or / for commands"),
  types the prompt, and polls the Freebuff chat log under
  `${FH_FREEBUFF_CONFIG_DIR:-${XDG_CONFIG_HOME:-~/.config}/manicode}/projects/
  <workspace-basename>/chats/<timestamp>/chat-messages.json`. An AI message
  with `isComplete: true` after the user message ends the run. `FH_TUI_ROWS`
  and `FH_TUI_COLS` set the TUI size.
- Events for TUI runs: `tui_session` (`tui_id`, `cwd`, `rows`, `cols`,
  `provider`, `model`), `start`, `tool_call`, `tool_result`, `model_call`
  (`provider`/`model` `freebuff-tui`), `text`, `run_finished`. Chat `tool`
  blocks produce `tool_call`/`tool_result`; `write_file`/`create_file`/
  `edit_file`/`str_replace`/`apply_patch`/`delete_file`/`move_file` input
  paths become `changed_files`. Saved session state holds `{"turns":
  [{prompt, answer}]}` (max 12) and `fh send` prefixes earlier turns as
  context for the new TUI prompt.
- `fh delegate --agent freebuff-tui [--cwd DIR]` (alias `--provider
  freebuff-tui`) runs one prompt in a temporary workspace directory (deleted
  after) unless `--cwd` is given, with the same `delegate_concurrency` limit.
  The result includes `tui_session_id` and `changed_files`; `--model` is an
  exit `2` error. Freebuff TUI is also a keyless agentic provider (`kind:
  "agentic"`, `id`/`model` `freebuff-tui`): provider/auth/models listings and
  the web Providers tab show it as keyless (never offer key storage for it),
  `fh providers test freebuff-tui` checks the binary, and `--provider
  freebuff-tui` works on `fh run`/`fh send`/schedules for a normal `freehive`
  instance, `--provider freebuff-tui` on `instance create`, and project agents. Freebuff not logged in, missing binary or TUI exit before
  completion fails with exit `5`; timeout exits `7`.
- `fh tui start` launches a standalone interactive TUI session (not attached
  to a run). `fh tui list --json` returns all sessions; session views include:
  `id` (`tui_...`), `name`, `cwd`, `command[]`, `origin` (`web`, `cli`, `run`,
  `delegate`), `run_id`, `session_id`, `instance`, `rows`, `cols`, `alive`,
  `state` (`running` or `exited`), `exit_code`, `pid`, `revision`,
  `created_at`, `updated_at`, `last_output_at`, `chat_id`, `backend` (`tmux` or
  `pty`), `tmux_session`, optional `error`, `screen`, `chat`. The screen is
  rendered by a built-in VT100/xterm emulator (`screen.text`, `full_text`,
  `html`, `cursor`, `cols`, `rows`, `alt_screen`).
- Backend: when `tmux` is on PATH, sessions start as detached tmux sessions
  named `fh_<tui_id>` with `remain-on-exit` and are restored by a new service
  after a graceful `fh service stop`/restart (except `run` and `delegate`
  sessions). Without tmux, or with `FH_TMUX=0|false|no|off`, the service PTY
  backend is used. `fh tui stop` kills the process/tmux session; closed views
  remain available. Multi-line prompts driven by FreeHive use explicit
  bracketed paste.
- `fh tui send --enter` types text then `\r`. Multi-line text sent by the
  agent driver uses bracketed paste; `tui send` writes text exactly as given
  (use `fh tui key <id> enter` to submit multi-line text).
- Unknown TUI session IDs exit `4`; bad rows/cols/keys exit `2`; a missing
  directory exits `2`; a closed TUI exits `1` (`tui_not_running`) for input.
- Environment: `FH_FREEBUFF_BIN` overrides the `freebuff` binary (default:
  `freebuff` on PATH); `FH_FREEBUFF_CONFIG_DIR` overrides the Freebuff config
  root (default: `${XDG_CONFIG_HOME:-~/.config}/manicode`); `FH_TMUX=0`
  disables the tmux backend. The TUI child
  environment strips `*_API_KEY` variables with prefixes `FH_`, `FREEHIVE_`,
  `KILO_`, `GROQ_`, `CEREBRAS_`, `OPENROUTER_`, `OLLAMA_`, `FREEBUFF_`, and
  the new provider/agent prefixes (`ZAI_`, `COMMAND_`, `COMMANDCODE_`,
  `QWEN_`, `DASHSCOPE_`, `STENCIL_`, `VENICE_`, `GEMINI_`, `GOOGLE_`, `COHERE_`,
  `NVIDIA_`, `SAMBANOVA_`, `AMP_`).

## Web dashboard and API (run by the service; `fh web` prints the URL)

The background service runs the web server in a background thread. It serves
the dashboard at `GET /` and a JSON API at `/api/*` and calls the service over
its Unix-socket JSON-RPC. `fh web` starts the service if needed and prints the
URL. The web server stops and restarts with the service (`fh service stop`,
`fh service restart`, or `POST /api/service/restart`).

- Auth: `GET /` and `GET /api/health` are public. Every other `/api/*` request
  needs the token via `X-FH-Token: <token>`, `Authorization: Bearer <token>`,
  or `?token=<token>`. Missing/wrong token returns HTTP `401` with JSON
  `{error, kind: "unauthorized"}`. The token comes from `FH_WEB_TOKEN` or
  `<data_dir>/web.token` (created with mode `0600`).
  The dashboard reads `?token=` from the URL, stores it in browser
  `localStorage`, and removes it from the address bar.
- Bind defaults: host `127.0.0.1` (`FH_WEB_HOST` or config `web_host`), port
  `8787` (`FH_WEB_PORT` or config `web_port`). Change them in the config file or
  environment, then run `fh service restart`.
- Errors: JSON `{error, kind, ...}`; status `400` invalid params/JSON, `401`
  unauthorized, `404` not found, `409` conflict/already finished/already
  decided/already exists/run failed result, `405` method not allowed, `413`
  body too large (4 MB), `500` internal, `502` provider/delegation failure,
  `503` service unavailable, `504` timeout.
- Routes (all JSON; `POST` bodies are JSON objects):

| Method and path | Action |
| --- | --- |
| `GET /` | Single-page dashboard (Overview, Agents & runs, Projects, Sessions, Freebuff TUI, Approvals, Schedules, Providers & limits, Usage & delegate, Settings) with a header notification bell (unread count, history) and browser/pop-up/sound notification preferences in Settings. Provider/model fields are dropdowns populated from `/api/providers` and `/api/models`; model options follow the selected provider or agent. Provider order is a multiple-choice selector. The Providers tab includes full API key management for every provider and the `amp` agent token. The Projects tab creates folders in the projects root or uses existing folders inside it, runs the default FreeBuff orchestrator plan, delegates tasks to project agents and opens project shell terminals. The Settings tab edits the default projects root and global settings. |
| `GET /api/health` | Public `{ok: true, name: "freehive-web", version}`. |
| `GET /api/service` | `service.status`, including `web` (`running`, `host`, `port`, `url`, or `error`). |
| `POST /api/service/restart` | Schedule a service restart (`{restarting: true}`). The service and web dashboard restart; poll `GET /api/service` for the new PID. Active runs become interrupted. |
| `GET /api/overview` | Combined snapshot: `service`, `status`, `runs` (50), `instances`, `providers`, `usage`, `schedules`, `tui`, `agents`, `roles`, `pending_approvals`. |
| `GET /api/instances` | `instance.list`. |
| `POST /api/instances` | `{name, dir, agent?, provider?, model?}` -> `instance.create`. |
| `DELETE /api/instances/<name>` | `instance.remove`. |
| `GET /api/projects` | `project.list`: `projects[]`, `documents_dir`, `projects_root`, `folders[]` (`name`, `path`, `relative_path`), `orchestrators[]`, `default_orchestrator` (`freebuff`). |
| `GET /api/projects/folders?path=` (or `GET /api/folders?path=`) | `project.folders`: list existing folders inside the projects root for a relative or absolute path; returns `root`, `path`, `relative_path`, `parent`, `exists`, `folders[]`. Paths outside the projects root are rejected. |
| `POST /api/projects` | `{name, description?, orchestrator?, model?, directory?}` -> `project.create`; creates `<projects-root>/<name>`, or uses an existing folder inside the projects root when `directory` (or `folder`) is given. Folders outside the projects root are rejected. |
| `GET /api/projects/<name>` / `DELETE /api/projects/<name>` | `project.get` / `project.remove` (keeps the folder). |
| `POST /api/projects/<name>/update` | `{description?, orchestrator?, model?}` -> `project.update`. |
| `POST /api/projects/<name>/agents` / `DELETE /api/projects/<name>/agents/<agent>` | `project.agent.add` (`{name, agent?, role?, provider?, model?}`) / `project.agent.remove`. |
| `GET /api/projects/<name>/plans` | `project.plans`: discovered markdown plan files (`PLAN.md`, `*plan*.md`, `plans/*.md`, recursive) with `path`, `title`, `steps` (checkboxes), `done`, `current`, `updated_at`. Paths are relative to the project folder. |
| `POST /api/projects/<name>/plan` | `{goal?, plan_path?}` (at least one required) -> `project.plan`; reads the path-jailed plan file when given, includes it in the orchestrator prompt, adds project agents automatically for each task role without a worker, and runs all ready tasks in the background with no task count or parallel limit (project tasks bypass `delegate_concurrency`). Tasks accept `fileMode` (`write`/`read`/`none`), `files` and `dependsOn` (1-based task indexes); overlapping write scopes serialize, failed dependencies skip dependents, and cycles fail the plan before any task starts. A failed task is retried automatically with a different ready provider until at least 3 different providers have tried it (or every available provider if fewer than 3 are ready); providers start with the agent's configured provider (or the first ready provider for `auto`), prefer providers that serve the task role, and use the orchestrator provider last. Each retry continues the prior attempt with its context (saved conversation state for the FreeHive adapter, or progress/tool calls for other agents, plus changed files and the last error) instead of redoing the task. If all 3 providers fail (or all available providers when fewer than 3 exist), the plan stops with a fatal project error, remaining pending tasks become skipped, and one `project_fatal_error` notification is sent. The stored plan includes `plan_path`, `plan_file` and `max_parallel` (null when unlimited). Each task includes `agent` (project agent name), `agent_type`, `provider`, `model`, optional `account`, `attempt`, `retries`, `status`, `answer`, `error` and `elapsed_ms`; running tasks show these fields while they run; failed tasks keep a `continuation` object (last error, changed files, progress and adapter state file) for the next retry. Poll `GET /api/projects/<name>` for `project.plan`. |
| `POST /api/projects/<name>/tasks/restart` | `{task, dependents?}` restarts one task and, by default, all transitive dependent tasks; `{task, dependents: false}` restarts only that task; `{failed: true}` retries failed/skipped/cancelled tasks; `{all: true}` restarts all tasks. Keeps prompts, roles, files, dependencies and any saved continuation context (so retrying a failed task continues its prior work), clears old results/errors and reruns without re-planning. Returns `project` and `restarted[]`. |
| `POST /api/projects/<name>/tasks/cancel` | `{task}` cancels a pending or running task (`status: "cancelled"`); pending dependents become `skipped`. Returns `project` and `cancelled`. |
| `POST /api/projects/<name>/plan/cancel` | Cancels a running plan for the project (running tasks become `failed`, pending tasks `skipped`). Returns `project` and `stopping: true`. |
| `POST /api/projects/<name>/terminal` | `project.terminal`; starts `/bin/bash` (or `/bin/sh`) in the project folder and returns the TUI session (`origin: "project"`). |
| `GET /api/settings` | `settings.get`: `settings` (`projects_root`, `max_concurrent`, `run_timeout`, `approval_timeout`, `always_approve`, `default_provider`, `provider_order`, `delegate_timeout`, `delegate_concurrency`, `provider_timeout`, `backend`), `config_file`, `data_dir`, `documents_dir`, `env_overrides`, `restart_required`, `needs_restart`. |
| `POST /api/settings` (or `/api/settings/update`) | `settings.update`: save any editable setting (`projects_root`, `max_concurrent`, `run_timeout`, `approval_timeout`, `always_approve`, `default_provider`, `provider_order`, `delegate_timeout`, `delegate_concurrency`, `provider_timeout`, `backend`) to the config file and apply it live; `backend` needs a restart. Turning `always_approve` on approves pending and new approval requests automatically. Invalid values return 400. |
| `GET /api/notifications?limit=&unread=` | `notification.list`: `notifications[]` (`seq`, `id`, `kind`, `level`, `title`, `body`, `route`, `ref`, `created_at`, `created_epoch`, `read`, `read_at`), `unread`, `total`, `max_seq`, `pending_approvals`, `active_runs`. Notifications are created for finished runs (`run_succeeded`, `run_failed`, `run_cancelled`, `run_interrupted`), approval requests/expirations, project plan finish/failure, fatal project errors after 3 different providers fail a task (`project_fatal_error`), schedule failures, standalone TUI session exits and service restarts. |
| `POST /api/notifications/<id>/read` (or `/api/notifications/read` with `{id}` or `{all: true}`) / `POST /api/notifications/read-all` / `POST /api/notifications/clear` or `DELETE /api/notifications` | `notification.read` / `notification.read_all` / `notification.clear`. |
| `GET /api/runs?limit=N` | `run.list`. |
| `POST /api/runs` | `{instance, prompt, provider?, model?}` -> `run.create`. |
| `GET /api/runs/<id>` | `{run, events, result}` (result when succeeded). |
| `POST /api/runs/<id>/cancel` | `run.cancel`. |
| `GET /api/sessions?instance=&limit=` | `session.list` (adds `agent`, `runs`, `active_runs`, `last_run`). |
| `GET /api/sessions/<id>` | `{status, diagnostics, events, events_total}` (last 400 events unless `event_limit`). |
| `POST /api/sessions/<id>/send` | `{prompt, provider?, model?}` -> `run.send`. |
| `POST /api/sessions/<id>/cancel` | Cancels queued/active runs in the session. |
| `GET /api/approvals` | `approvals[]` (pending approvals) and `always_approve` (the saved persistent auto-approve preference). The Approvals tab has an **Always auto-approve** button that toggles it through `/api/settings`. |
| `POST /api/approvals/<id>/approve` or `/deny` | Resolve an approval. |
| `GET /api/schedules` / `POST /api/schedules` / `DELETE /api/schedules/<id>` | `schedule.list`, `schedule.add` (`{instance, prompt, at, provider?, model?}`), `schedule.remove`. |
| `GET /api/providers` | `providers.list` (includes `agent_credentials[]`). |
| `POST /api/providers/test` / `POST /api/providers/reset` | `providers.test` / `providers.reset` (optional `{provider}`). |
| `GET /api/auth?provider=` | `auth.status`. Returns `providers[]` and `agent_credentials[]` (`amp`) with `configured`, `source` (`keystore`, `environment`, or null), `key_count`, `accounts[]`, `key_url`, and `status`; never key values. A provider query for `amp` returns it in `agent_credentials[]`. |
| `POST /api/auth/set` | `{provider, key, name?}` -> `auth.set`. Stores the default key, or a named extra account when `name` is given, in the local keystore (`<data_dir>/keystore.json` or `FH_KEYSTORE_FILE`); returns `{provider, stored: true, source, key_count}` plus `name` when named. Never returns the key value. |
| `POST /api/auth/remove` | `{provider, name?}` -> `auth.remove`. Removes one named account, or all keys for the provider when `name` is omitted. Returns `{provider, removed}` plus `name` when named. |
| `GET /api/limits?provider=&refresh=1` | `limits.get` (provider quota, captured rate limits, model limits). |
| `GET /api/models?provider=&refresh=1` | `models.get`. |
| `GET /api/usage` / `GET /api/subagents` | `usage.get` / `subagents.list`. |
| `POST /api/delegate` | `{prompt, role?, provider?, model?, agent?, cwd?, system?, timeout?}` -> `delegate.run` (no client timeout). |
| `GET /api/tui` | `tui.list`. |
| `POST /api/tui` | `{cwd, name?, rows?, cols?}` -> `tui.create` with `origin: "web"`. |
| `GET /api/tui/<id>?chat=0` | `tui.get` with `screen` and `chat`. |
| `GET /api/tui/<id>/chat` | `tui.chat`. |
| `POST /api/tui/<id>/input` | `{text?, keys?, enter?}` -> `tui.input`. |
| `POST /api/tui/<id>/resize` | `{rows, cols}` -> `tui.resize`. |
| `POST /api/tui/<id>/close` / `DELETE /api/tui/<id>` | `tui.close`. |

## Session diagnostics (`fh diagnostics`)

`fh diagnostics <session-or-run> --json` aggregates stored runs and events:

- `usage.summary`: `calls`, `failed_calls`, `elapsed_ms`, `prompt_tokens`,
  `completion_tokens`, `total_tokens`, `calls_with_usage`. Breakouts:
  `by_provider`, `by_model` (`"provider/model"`), `by_scope` (`main`,
  `subagent`). Source is `model_call` events.
- `tools`: `total_calls`, `total_errors`, `by_name` (from `tool_call` and
  `tool_result` events, where a tool result with `errorMessage` counts as an
  error).
- `approvals`: all approval requests for the session with counts by status,
  plus top-level `pending_approvals`.
- `errors`: chronological list from failed `model_call`, `provider_error`,
  `error`, `subagent_finish` failures and failed/cancelled/interrupted runs.
- `issues`: structured findings with `severity` (`error`, `warning`, `info`)
  and `code` (`run_failed`, `run_cancelled`, `run_interrupted`, active run,
  `pending_approvals`, `approval_expired`, `provider_errors`,
  `provider_fallback`, `provider_cooldown`).
- `state`: `has_state`, `bytes`, `messages` from the saved session history
  (for `freebuff-tui` sessions, `messages` is the number of saved turns).
- `events`: `total`, `by_type`, `first_at`, `last_at`.

## Delegation (`fh delegate`) details

- Roles: `general`, `researcher`, `reviewer`, `coder`, `planner`, `critic`,
  `summarizer`. An unknown role is an exit `2` usage error. `role` is optional
  (default `general`).
- `--system TEXT` is appended to the role's system prompt. The final system
  prompt tells the subagent it has no workspace, file, or shell access.
- With `auto`, targets are ordered with providers whose `roles` include the
  requested role first. With `--provider P`, only that provider is used and
  no fallback happens.
- Each attempt is returned in `attempts[]` with `provider`, `model`, `ok`,
  and on failure `error_type` and `error`. `usage` is the provider's token
  usage object when supplied (`prompt_tokens`, `completion_tokens`,
  `total_tokens`), else null.
- `--timeout S` bounds the total waiting time across all fallback attempts.
  Without it, the service uses `delegate_timeout` (default 600 s).
- Up to `delegate_concurrency` (default 8) delegate calls run concurrently in
  the service.
- Success also includes `rate_limit` (normalized response headers or null),
  and failed attempts include `rate_limit` when the provider returned
  rate-limit headers.

## Nested subagent tool (coding runs)

The coding adapter `adapter/agent.mjs` runs one process per active run and
talks to providers with `POST /chat/completions` (`model`, `messages`,
`stream: false`). It uses a prompt-based JSON block protocol for tools:
`list_dir`, `read_file`, `write_file`, `shell`, and `subagent`. Multiple tool
calls can be sent as a JSON array. Tool results come back as user messages
starting with `TOOL RESULT`.

Subagent tool block example:

````
```json
{"tool": "subagent", "role": "reviewer", "provider": "groq", "model": "openai/gpt-oss-120b", "prompt": "Review the patch below..."}
```
````

- `role` defaults to `general`; unknown roles return an error tool result.
- `provider`, `model`, and `agent` (`"provider/model"`) are optional selectors.
  Selectors must match an available subagent target; otherwise the tool returns
  a list of available targets.
- Available subagent targets are the run's own `auto` candidates (or its
  explicit provider/model), de-duplicated by provider. They travel in the
  adapter start message with keys, never in prompts or events.
- Without selectors, the adapter rotates across matching targets, preferring
  providers that list the requested role.
- The child call gets the role's system prompt plus a notice that it is a
  subagent with no workspace, file, or shell access. It receives only the
  prompt text passed in the tool call; history is not shared.
- Failed child calls emit `provider_error` and `subagent_finish`; with auto,
  the adapter tries other candidates. Events: `subagent_start` (`role`,
  `provider`, `model`, `scope: "subagent"`), `subagent_finish` (same plus
  `ok`, `elapsed_ms`, optional `error_type`, `error`), and `tool_call` /
  `tool_result` for the `subagent` tool.
- `FH_AGENT_MAX_STEPS` default 24 limits model calls per run;
  `FH_REQUEST_TIMEOUT` default 180 s limits one model reply.

## Approval JSON and behavior

Pending approval object (in `wait` exit `6`, `status <run-id>.pending_approvals`,
session `pending_approvals`, or overview `pending_approvals`):

```json
{
  "id": "apr_...",
  "run_id": "run_...",
  "session_id": "ses_...",
  "kind": "shell",
  "summary": "pytest tests/test_parser.py",
  "detail": { "command": "pytest tests/test_parser.py", "cwd": "/repo" },
  "status": "pending",
  "created_at": "...",
  "expires_at": "...",
  "decided_at": null
}
```

- `kind` is `shell` for shell commands, `file_write` or `file_read` for file
  access outside the workspace (including resolved symlink targets), and
  directory kinds for outside-workspace listings.
- `approve` and `deny` both exit `0` when the request is resolved. The run
  resumes; call `fh wait <run-id> --json` again.
- If the approval already expired or was answered, the command reports an
  error; check `fh status <run-id> --json`.
- Default approval timeout is 12 hours. Pending approval time does not count
  against the run's active timeout.

## Result JSON and failed runs

Successful `fh result <run> --json`:

```json
{
  "run_id": "run_...",
  "session_id": "ses_...",
  "instance": "demo",
  "status": "succeeded",
  "answer": "Final answer text.",
  "changed_files": ["src/file.py"],
  "provider": "kilo",
  "provider_requested": "auto",
  "model": "nvidia/nemotron-3.5-lightning:free",
  "error": null
}
```

Failed, cancelled, or interrupted runs make `result` exit `5`. The error JSON
has `error` and `exit_code: 5` plus the run fields. Read `error` and inspect
`fh logs <session-id> --json` before retrying or reporting. Provider failures
during an auto run are visible as `provider_error` events; failover to the
next target emits `provider_fallback` with `from_provider`, `from_model`,
`provider` and `model`. `run_finished` includes the final `provider` and
`model`.

`changed_files` comes from `write_file` tool calls. Files changed indirectly by
shell commands are not listed, so verify with your own checks when needed.

## Sessions, routes, and models

- `fh run` creates a new session. `fh send` adds a run to an existing session
  and keeps its conversation history (plain chat messages, trimmed to
  `FH_HISTORY_MESSAGES`, default 40) and its route. `--provider`/`--model` on
  `send` override the route for that run.
- Instance `--provider`/`--model` set defaults for new sessions; otherwise the
  service `default_provider` (`auto`) applies. `fh service status --json` shows
  `.config.default_provider`.
- With `auto`, a run records `provider_requested: "auto"` and the adapter may
  resolve a different final provider/model after fallback. `wait` and `result`
  report both the resolved and requested route.
- Models: `fh models --json` lists valid provider/model pairs. `--model <id>`
  works on `instance create`, `run`, `send`, `schedule add`, and `delegate`.
  With `auto`, the model must be listed by a ready provider; with an explicit
  `--provider`, any model ID is sent unchanged (aliases still resolve where
  the provider defines them).
- Credentials: the user manages them with `fh auth`. Never ask for keys in
  chat, put keys in prompts, or print key values. If a provider fails with an
  HTTP 401/403 error, report the provider and `hint` to the user; do not retry
  with the same key.

## Service behavior and limits

- One active run per instance. Extra runs on the same instance queue in order.
  Different instances run in parallel up to `max_concurrent` (default 3).
- Active run timeout defaults to 30 minutes (`run_timeout`), measured without
  approval wait time. Approval timeout defaults to 12 hours.
- Stopping the service marks active runs `interrupted` on the next start; they
  never restart automatically. Queued runs stay queued.
- `fh logs <session-id> --json` events have `seq`, `session_id`, `run_id`,
  `ts`, `type`, `data`. Typical event types: `run_queued`, `run_started`,
  `text`, `reasoning_delta`, `tool_call`, `tool_result`, `approval_requested`,
  `approval_resolved`, `subagent_start`, `subagent_finish`, `model_call`,
  `provider_error`, `provider_fallback`, `finish`, `run_finished`. Each
  `model_call` event has `scope` (`main` or `subagent`), `provider`, `model`,
  HTTP `status`, `ok`, `elapsed_ms`, `usage` (`prompt_tokens`,
  `completion_tokens`, `total_tokens` or null), `rate_limit` (same shape as
  `fh limits`) and `error_type`/`error` on failure.
- Schedules fire in the background. After firing, the schedule is no longer
  removable; use `schedule list --json` to get its `run_id`, then `wait` and
  `result` as usual.
- The fake backend (`FH_BACKEND=fake`) simulates runs without network access:
  prompts with `WRITE: <path>` write a file; prompts with `SHELL: <command>`
  request shell approval; follow-up prompts include earlier context.
  `FH_FAKE_DELAY` sets the per-step delay (default 0.25 s).

## Troubleshooting

| Symptom | Check / action |
| --- | --- |
| `fh` not found | Use `./bin/fh` from the repository, or add `<repo>/bin` to `PATH`. |
| Exit `3` service unavailable | `fh service start --json`; if it still fails, check `fh service status --json` and the service log path from `service status` or the README. |
| `delegate` exits `2` with `unknown_provider` | Read `available`; run `fh providers list --json`. |
| `delegate` or `run` fails with `needs_key` | The user must run `fh auth set --provider <id>` or set the listed env var. Do not ask for the key in chat. |
| `delegate` exits `1` with `no_provider` | Read `reasons`; all providers are disabled, missing keys, cooling down, or have no model. Fix keys/config or `fh providers reset`. |
| `delegate` exits `5` | Read `error` and `attempts`; check `fh providers list --json` for cooldowns. Wait or choose another provider. |
| `delegate` exits `7` | Total timeout expired. Increase `--timeout` or use a faster provider/model. |
| Provider status `cooldown` | A recent 429/auth/quota/server/network error. Wait until `cooldown_until`, use another provider, or run `fh providers reset <id>`. |
| `--model` with `auto` fails `model_not_found` | `reasons` lists each provider's skip reason. Run `fh models --json`, or pass `--provider <id> --model <id>` to send it directly. |
| Need quotas, rate limits or context/output limits | Run `fh limits --json [--provider P] [--refresh]`. Empty `rate_limits` means no headers captured yet; null model limits mean the provider does not publish them. |
| Need to find why a session failed | Run `fh diagnostics <session-id> --json`; read `issues`, `errors`, `usage`, `approvals` and `providers`. |
| Wait exits `7` | The run is still queued/running/waiting. Call `fh wait` again with a longer `--timeout`; never resubmit the same task. |
| Wait exits `6` repeatedly | Each exit `6` is a new approval request. Inspect `.approval.summary`/`.detail`, then `approve` or `deny` with its `id` and wait again. |
| Run exits `5` with an HTTP `401`/`403` | Credential problem. Report the provider and hint to the user; do not retry with the same key. |
| Run exits `5` with HTTP `402` | Provider quota is exhausted. Report it and ask the user whether to use another provider. |
| Run exits `5` with HTTP `429` | Provider rate limit. Auto routing cools it down; for explicit providers, wait or choose another provider. |
| "instance ... has N queued or active run(s)" | Wait for or cancel those runs before `instance remove`. |
| Run is `interrupted` | The service stopped while it was active. It will not resume; submit a new run if the user wants to retry. |
| Result says "run ... is not finished" | Use `fh wait <run-id> --json` first, or poll `fh status <run-id> --json`. |
| Custom provider skipped with a warning | Check `warnings[]` in `fh providers list --json`: invalid provider id, non-object config, or a `base_url` that does not start with `http://` or `https://`. |
| `fh tui start` or a TUI run fails with `tui_error` | The `freebuff` CLI is missing or not logged in. Install it or set `FH_FREEBUFF_BIN`; run `freebuff` once to log in. `fh tui list --json` reports `available` and `binary`. |
| TUI run fails with "exited before the task finished" | The Freebuff TUI closed or crashed. Read the error (it includes the exit code and last screen lines) and `fh tui view <tui_id> --json`. |
| `fh web` returns 401 | Use the exact URL printed by `fh web` (it includes `?token=...`), or send `X-FH-Token` / `Authorization: Bearer`. The token is in `<data_dir>/web.token` unless `FH_WEB_TOKEN` is set. |
| The web dashboard cannot bind the port | Another process uses port 8787. Stop it, or set `FH_WEB_PORT` or config `web_port` and run `fh service restart`. `fh service status` shows the web error. |

For installation, configuration, provider setup, and limits, see the
repository `README.md`. Run `fh guide --json` for the current machine-readable
command list.
