# FreeHive (`fh`)

FreeHive is a local CLI and background service that aggregates free-tier,
OpenAI-compatible LLM APIs and exposes them as subagents for AI agents. Agents
can call one model directly with `fh delegate`, list ready targets with
`fh subagents`, or start a background coding-agent run whose model can call
other free providers with a nested `subagent` tool.

It replaces `freebuff-cli` (`fbc`). The old paid Developer API tier and
`@codebuff/sdk` path are removed; every provider is an OpenAI-compatible
free-tier or local endpoint.

## Parts

| Part | Where | Purpose |
| --- | --- | --- |
| CLI (`fh`) | `bin/fh`, `freehive/cli.py` | Parses one command, sends one JSON-RPC 2.0 request over the Unix domain socket, prints the result and exits. Auto-starts the service. |
| Service (`fhd`) | `bin/fhd`, `freehive/service.py` | Per-user background process. Owns provider health, instances, sessions, runs, queue, schedules, approvals, projects, the event log and the local web dashboard. State is in SQLite. The Unix socket is local only; the web dashboard binds `127.0.0.1` by default. |
| Agent adapter | `adapter/agent.mjs` | One Node.js process per active run. Runs the coding-agent loop with `list_dir`, `read_file`, `write_file`, `shell` and a nested `subagent` tool. |
| Freebuff TUI manager | `freehive/tui.py`, `freehive/tmux.py` | Owns live Freebuff TUI processes in pseudo-terminals (or detached tmux sessions when tmux is available) with a built-in VT100/xterm screen emulator, drives the TUI for `freebuff-tui` runs/delegation, and reads Freebuff chat logs. |
| Project plans and orchestration | `freehive/plans.py`, `freehive/orchestrate.py` | Finds and reads markdown plan files in project folders and computes task dependencies and read/write file-scope locks for parallel project plans. |
| External CLI agents | `freehive/agents.py` | Runs installed headless CLI agents (`omp`, `amp`, `interpreter`) for runs and delegation, passes FreeHive-managed provider keys as environment variables, and records agent metadata and credentials. |
| Web dashboard (`fh web`) | `freehive/web.py`, `freehive/webui.py` | Local HTTP server run by the background service (default `127.0.0.1:8787`, token-protected). It serves a single-page dashboard and JSON API for agents, runs, sessions, approvals, provider limits, API key management, Freebuff TUI control and projects (planning, delegation and terminals). `fh web` prints its URL. |
| Fake backend | `freehive/backend.py` | Deterministic in-process backend for tests and demos without credentials or network access (`FH_BACKEND=fake`). Includes `TuiBridge` for `freebuff-tui` instances. |

The CLI and service use only the Python standard library. The adapter is one
dependency-free Node.js script. The Freebuff TUI control (`freehive/tui.py`)
needs no `pexpect` or `pyte`; it uses `pty`, `select` and a small VT emulator.
When `tmux` is available, the same manager can keep TUI sessions in detached
tmux sessions instead; without tmux it falls back to PTYs with no loss of
control features.

## Requirements

- Linux
- Python 3.10 or newer
- Node.js 18 or newer (for `adapter/agent.mjs`; built-in `fetch` is used)
- No desktop keyring is required: provider keys are stored in a mode-`0600`
  local JSON keystore file under the data directory (override the path with
  `FH_KEYSTORE_FILE`)
- Freebuff CLI (`freebuff`, logged in) only for the `freebuff-tui` agent,
  `fh delegate --agent freebuff-tui` and interactive `fh tui` sessions. Set
  `FH_FREEBUFF_BIN` if it is not on PATH.
- `omp` (installed), `amp` (Amp CLI) and `interpreter` (Open Interpreter CLI)
  only for the matching `--agent` runs and delegation. Set `FH_OMP_BIN`,
  `FH_AMP_BIN` or `FH_INTERPRETER_BIN` to override the binary path.
- `tmux` (optional) for persistent TUI sessions that survive a service
  restart. Without it, FreeHive uses its built-in PTY backend.

## Install

Run from the repository:

```sh
export PATH="$PWD/bin:$PATH"
fh --help
fh guide
```

Or install the `fh` and `fhd` entry points in editable mode:

```sh
pip install -e .
```

The service finds the adapter at `<repository>/adapter`. If the package is
installed elsewhere, set `FH_ADAPTER_DIR` to the adapter directory.

## Quick start

```sh
# 1. Check which free providers are ready and how to fix the others.
fh providers list --json
fh auth set --provider groq        # reads the key from stdin or a TTY prompt
fh providers test groq --json

# 2. See subagent roles and ready provider/model targets.
fh subagents --json

# 3. One-shot blocking subagent call (any role, any ready provider).
fh delegate --role reviewer - --json <<'PROMPT'
Review src/parser.py for correctness bugs and missing tests.
PROMPT

# Explicit provider/model (disables automatic fallback).
fh delegate --provider groq --model openai/gpt-oss-120b "Summarize this error: ..."

# 4. Background coding run in a workspace. The coding agent can also call
#    other free providers with its nested subagent tool.
fh instance create demo --dir /abs/path/to/repo --json
fh run demo - --json <<'PROMPT'
Fix the failing test in tests/test_parser.py and run pytest.
PROMPT
fh wait run_abcd1234 --json --timeout 280
fh result run_abcd1234 --json

# 5. Optional: use the installed Freebuff TUI as a coding agent.
fh instance create tui-demo --dir /abs/path/to/repo --agent freebuff-tui --json
fh run tui-demo "Create hello.txt with a short greeting."
fh wait <run_id> --json --timeout 280
fh result <run_id> --json

# 6. Optional: control a live Freebuff TUI or open the web dashboard.
fh tui start /abs/path/to/repo --name demo
fh tui view <tui_id>
fh tui send <tui_id> --enter "explain this repository"
fh web        # print the http://127.0.0.1:8787/?token=... URL of the service-hosted dashboard
```

`fh guide --json` returns a machine-readable guide for LLM callers, including
concepts, commands, roles, exit codes, approval policy and safety rules.

## Free providers

Built-in providers, in default auto-routing order:

| Provider | Endpoint | Key | Environment fallback | Notes |
| --- | --- | --- | --- | --- |
| `kilo` | `https://ai-gateway.kilo.ai/api/v1` | keyless (optional key) | `KILO_API_KEY` | Free models, rate-limited per IP. Default `nvidia/nemotron-3.5-lightning:free`. Optional key from `https://app.kilo.ai/profile`. |
| `groq` | `https://api.groq.com/openai/v1` | required | `GROQ_API_KEY` | Free-tier request limits (10 RPM / 100 RPD / 200K TPD per model). Key page `https://console.groq.com/keys`. Default `openai/gpt-oss-120b`. |
| `cerebras` | `https://api.cerebras.ai/v1` | required | `CEREBRAS_API_KEY` | $5 trial credit for 30 days; a payment method is required. Default `gpt-oss-120b`. |
| `zai` | `https://api.z.ai/api/paas/v4` | required | `ZAI_API_KEY`, `ZAI_GLM_API_KEY` | Free `glm-4.7-flash`, `glm-4.5-flash`, `glm-4.6v-flash`. Key page `https://z.ai/manage-apikey/apikey-list`. |
| `commandcode` | `https://api.commandcode.ai/provider/v1` | required | `COMMAND_CODE_API_KEY`, `COMMANDCODE_API_KEY` | No built-in models: the chat endpoint returns HTTP 400 `not supported on this endpoint` for its free models, and `glyph-cluster:free` is blocked. Add `providers.commandcode.models` to opt in. Sends the required `CommandCode-Session-Id` header. Key page `https://commandcode.ai/studio/`. |
| `qwen-portal` | `https://portal.qwen.ai/v1` | required | `QWEN_PORTAL_API_KEY`, `QWEN_API_KEY` | `coder-model` and `vision-model`. Qwen Code free OAuth ended 2026-04-15. |
| `qwencloud` | `https://maas.qwencloudapi.com/compatible-mode/v1` | required | `QWENCLOUD_API_KEY`, `DASHSCOPE_API_KEY` | 90-day free quota after adding payment information. Key page `https://home.qwencloud.com/`. |
| `openrouter` | `https://openrouter.ai/api/v1` | required | `OPENROUTER_API_KEY` | Discovers models ending in `:free`. Quota endpoint `/key`. Key page `https://openrouter.ai/keys`. |
| `stencil` | `https://cloud.stencil.so/v1` | required | `STENCIL_API_KEY` | Free `meta/muse-glimmer-1.5`; keys start `sk-omp-`. Key page `https://stencil.so/`. |
| `venice` | `https://api.venice.ai/api/v1` | required | `VENICE_API_KEY` | OpenAI-compatible. No unmetered free tier: add USD credits or stake DIEM (1 DIEM = $1/day of API credit). Key page `https://venice.ai/settings/api?create_key=true`. |
| `gemini` | `https://generativelanguage.googleapis.com/v1beta/openai` | required | `GEMINI_API_KEY`, `GOOGLE_API_KEY` | Google AI Studio free tier through the OpenAI-compatible endpoint. Keys: `https://aistudio.google.com/apikey`. |
| `cohere` | `https://api.cohere.ai/compatibility/v1` | required | `COHERE_API_KEY` | Trial key: 1,000 calls/month. Key page `https://dashboard.cohere.com/api-keys`. |
| `nvidia` | `https://integrate.api.nvidia.com/v1` | required | `NVIDIA_API_KEY`, `NVIDIA_NIM_API_KEY` | NVIDIA NIM free developer credits. Keys: `https://build.nvidia.com/`. |
| `sambanova` | `https://api.sambanova.ai/v1` | required | `SAMBANOVA_API_KEY` | Free tier; provider docs may require a payment method. Keys: `https://cloud.sambanova.ai/apis`. |
| `ollama` | `http://127.0.0.1:11434/v1` | keyless | `OLLAMA_API_KEY` | Discovers pulled local models. No network or key. |
| `freebuff` | `https://api.freebuff.page/v1` | required | `FREEBUFF_FREE_API_KEY` | Freebuff free gateway with short model aliases. The endpoint returned HTTP 404 in December 2026. |
| `freebuff-tui` | agentic (local Freebuff TUI) | keyless (no key) | — | Agentic provider backed by the installed Freebuff TUI (`freebuff` CLI). Uses its own Freebuff login; no API key is needed. |

Every HTTP provider also accepts `FH_<ID>_API_KEY` (for example
`FH_GROQ_API_KEY`), where non-alphanumeric characters in the id become `_`.
`freebuff-tui` is an **agentic provider**: it has `kind: "agentic"` and
`keyless: true`, appears in `fh providers list`, `fh auth status`, `fh models`
and the web Providers tab, and rejects `fh auth set/remove` because it needs no
key. It is not part of `auto` HTTP routing; use it explicitly with
`--provider freebuff-tui` on `fh delegate`, `fh run`, `fh send`, schedules,
instances and project agents (or with `--agent freebuff-tui`).

### Multiple accounts (API keys)

One provider can use several API keys from separate accounts, so their free-tier
limits add up. Add the default key with `fh auth set --provider groq` and extra
named keys with `fh auth set --provider groq --name work` (use a different name
for each account: lowercase letters, digits, `.`, `_` or `-`, max 32 chars).
Repeat `--name` to add more accounts. Without `--name`, `set` replaces the
default key. `fh auth status --provider groq` lists account names and sources
but never key values. Remove one account with
`fh auth remove --provider groq --name work`; omit `--name` to remove all keys
for the provider. The web Providers tab offers the same named-account controls.

Each stored account becomes a separate routing target (default first, then named
accounts alphabetically). The environment variable fallback is used only when
no stored key exists. With `auto`, a 429, auth or quota error cools down only
that account; other accounts of the same provider stay usable. With an explicit
`--provider`, all accounts of that provider are tried in order before the call
fails. `fh providers list` and `fh auth status` report `key_count` and per-account
`accounts` (source, cooldown, last error) without revealing keys.

`fh providers list` shows each provider's status (`ready`, `needs_key`,
`cooldown`, `disabled`, `no_model`), credential source (never the key value),
roles, models and cooldown. `fh providers test [id]` probes `GET /models` and reports the provider's supported models. Static providers return their configured models only, so paid or unsupported live models are not shown.
`fh providers reset [id]` clears cooldowns. `fh models [--provider P]
[--refresh]` lists provider/model pairs, including live lists for dynamic
providers.

### Custom providers and overrides

Service settings and custom providers live in
`${XDG_CONFIG_HOME:-~/.config}/freehive/config.json` (or `FH_CONFIG`). A custom
provider needs `base_url`; everything else has defaults. A built-in provider can
be overridden with the same `providers.<id>` key, or disabled with
`{"enabled": false}`.

```json
{
  "default_provider": "auto",
  "provider_order": ["groq", "cerebras", "openrouter", "kilo", "ollama"],
  "providers": {
    "cerebras": { "enabled": false },
    "together": {
      "label": "Together AI",
      "base_url": "https://api.together.xyz/v1",
      "keyless": false,
      "models": ["meta-llama/Llama-3.3-70B-Instruct-Turbo-Free"],
      "default_model": "meta-llama/Llama-3.3-70B-Instruct-Turbo-Free",
      "api_key_env": ["TOGETHER_API_KEY"],
      "roles": ["general", "coder", "reviewer", "critic"],
      "enabled": true
    }
  }
}
```

Useful custom-provider fields:

| Field | Meaning |
| --- | --- |
| `base_url` | Required. OpenAI-compatible base URL (`.../v1` style). |
| `keyless` | `true` sends no Authorization header and needs no key. Default `false`. |
| `api_key_env` | Extra environment variable names checked after the local keystore and before `FH_<ID>_API_KEY`. |
| `models` | Static model IDs. |
| `default_model` | Default model; falls back to the first static model. |
| `dynamic_models` | Fetch IDs from `GET <base_url>/models`. Defaults to `true` when `models` is empty for a custom provider. |
| `model_filter` | Only keep discovered IDs ending with this suffix (for example `:free`). |
| `roles` | Subagent roles this provider should be preferred for. Default `["general"]`. |
| `enabled` | `false` removes the provider from routing. |
| `quota_path` | Optional path appended to `base_url` for a quota endpoint (for example `/key` on OpenRouter). |
| `key_url` | Optional link to the provider's API key page (shown in `fh providers list --json` and the web dashboard). |
| `session_header` | Optional header name that receives a per-conversation session id (CommandCode uses `CommandCode-Session-Id`). |
| `extra_headers` | Optional object of extra HTTP headers sent with provider requests. |
| `aliases`, `rates`, `flavor`, `label`, `notes` | Optional display/compatibility fields; `flavor: "freebuff"` keeps Freebuff aliases. |

Restart the service after config changes (`fh service restart`, or the
**Restart service** button in the web Settings tab).

### Routing, fallback and health

- `--provider auto` (the default) builds an ordered list of ready targets from
  `provider_order`, then the built-in order, then remaining custom providers.
  Providers that are disabled, missing a key, cooling down or missing a model
  are skipped with a reason.
- `--provider <id>` uses only that provider and disables fallback. Explicit
  requests ignore cooldown, but failures still update provider health.
- `fh delegate` and coding runs use the first ready target, and with `auto`
  fail over to the next target when a model call fails. Explicit providers do
  not fail over.
- The service tracks health in memory: HTTP 429 uses `Retry-After` (or
  exponential backoff up to 300 s), auth/quota errors cool down for 300 s, and
  network/timeout/server errors back off exponentially up to 120 s. A success
  clears the cooldown. `fh providers reset` clears it manually.
- When `--model` is given with `auto`, only providers that list that model are
  tried. Without `--model`, each provider uses its default or first discovered
  model. A freebuff alias such as `luna` resolves only on providers that define
  it.

### Usage limits: `fh limits`

`fh limits [--provider P] [--refresh]` returns three kinds of limit data for
each model:

- `quota`: the live account quota from a provider quota endpoint when one is
  configured with `quota_path` (built-in OpenRouter uses `/key`). Results are
  cached for 60 s; `--refresh` bypasses the cache. Failures are reported in
  `quota.ok = false` and do not fail the command.
- `rate_limits`: normalized `x-ratelimit-*` / `ratelimit-*` and `retry-after`
  response headers captured from the last delegate call, coding-run model call,
  or provider probe. Each provider has `latest` plus `by_model`, with values
  grouped into `requests`, `tokens`, `credits` and window buckets (for
  example `tokens_minute` or `requests_day`) and `reset_seconds`.
- `models[].limits`: `context_length`, `max_output_tokens` and `pricing` when
  the provider's `GET /models` response supplies them, plus static `rates`
  metadata (for example Freebuff multipliers).

If a provider publishes no limits, `rate_limits.latest` is null until a call
returns headers, and model limit fields are null. `fh providers list` also
includes the latest captured `rate_limit` per provider.

## Subagents

### Roles

`fh subagents --json` lists the roles and ready targets. `--role` on
`fh delegate` defaults to `general`.

| Role | Purpose |
| --- | --- |
| `general` | General-purpose helper for a self-contained task. |
| `researcher` | Organize facts, options and tradeoffs from the supplied material. |
| `reviewer` | Find bugs, regressions, security risks and missing tests. |
| `coder` | Write code or a patch (text only; cannot edit files directly). |
| `planner` | Break a goal into an ordered, concrete plan. |
| `critic` | Challenge an idea, plan or answer and find weaknesses. |
| `summarizer` | Condense long material into key points. |

### Direct delegation: `fh delegate`

`fh delegate` is a blocking, one-shot call. It sends the role system prompt
plus the prompt to one provider and returns text. It has no workspace, file or
shell access.

```sh
fh delegate --role researcher - --json <<'PROMPT'
Compare these two migration options and list the risks...
PROMPT
```

Flags: `--role R`, `--provider P`, `--model M`, `--system TEXT` (extra system
instructions), `--timeout S` (total seconds; default `delegate_timeout`, 600).
The prompt is an argument, `-`, or stdin when omitted.

On success the JSON result contains `status`, `role`, `provider`, `model`,
`answer`, `attempts` (each attempted provider/model and error, if any),
`usage` and `elapsed_ms`. Failure returns exit `5` (`delegate_failed`) with
`attempts`; a timeout returns exit `7` (`timeout`). With `auto`, rate limits,
server errors, bad responses and network errors move on to the next target.

### Nested subagents in coding runs

A coding run can call another free provider from inside its agent loop.
Targets are the run's own `auto` candidates (or its explicit provider/model),
de-duplicated across providers. The model emits a JSON tool block:

````
```json
{"tool": "subagent", "role": "reviewer", "prompt": "Review this patch for bugs: ..."}
```
````

Optional selectors: `provider`, `model`, or `agent` (`"provider/model"`).
Without a selector, the adapter rotates across matching targets and prefers
providers whose `roles` include the requested role. Subagents return text
only; they cannot read or write workspace files or run shell commands. The
nested call uses the run's fallback rules and emits `subagent_start`,
`subagent_finish` and `provider_error` events.

## Freebuff TUI agent

The installed Freebuff CLI can be used as the coding agent instead of the
provider adapter. Create an instance with `--agent freebuff-tui`:

```sh
fh instance create tui-demo --dir /abs/path/to/repo --agent freebuff-tui --json
fh run tui-demo "Create hello.txt and run the tests."
fh wait <run_id> --json --timeout 280
fh result <run_id> --json
fh send <session_id> "Now add a test for the new file."
```

- The service starts `freebuff --cwd <workspace>` in a pseudo-terminal, waits
  for its prompt box, types the prompt, and reads the completed answer from
  Freebuff's chat log (`~/.config/manicode/projects/<workspace>/chats/<timestamp>/chat-messages.json`).
- Events include `tui_session` (with the live `tui_id`), `tool_call`,
  `tool_result`, `model_call` and `text`. `write_file` tool blocks become
  `changed_files`.
- `fh send` starts a new TUI process and adds earlier turns of the session as
  context. `fh delegate --agent freebuff-tui [--cwd DIR] "prompt"` runs the TUI
  once as a subagent in a temporary workspace (or `DIR`); the result reports
  `provider`/`model` `freebuff-tui`, `tui_session_id` and `changed_files`.
- `--provider`/`--model` do not apply to `freebuff-tui` instances or
  `--agent freebuff-tui` delegation. Use `--model` only with agents that
  support model selection (`omp`).
- Freebuff TUI is also a keyless agentic provider: `fh providers list` and
  `fh auth status` report it as ready/keyless (when the binary exists), and
  `fh providers test freebuff-tui` checks the binary. A normal `freehive`
  instance can run through it with `fh run <instance> --provider freebuff-tui`
  (and `fh send` keeps using it); `fh instance create <name> --dir <path>
  --provider freebuff-tui` is also accepted. No key is stored or needed.
- Freebuff must already be logged in (`freebuff` once interactively). The
  binary is `freebuff` on PATH or `FH_FREEBUFF_BIN`; the config directory is
  `${XDG_CONFIG_HOME:-~/.config}/manicode` or `FH_FREEBUFF_CONFIG_DIR`.
- The TUI child environment does not receive FreeHive/provider `*_API_KEY`
  variables.

## External CLI agents: `omp`, Amp and Open Interpreter

The service can use installed CLI agents as the worker for runs and delegation.
These CLI agents are not LLM providers; they are external programs that FreeHive
starts headless, with FreeHive-managed provider keys passed as environment
variables where the agent expects them. (The Freebuff TUI is different: it is
also exposed as the keyless agentic provider `freebuff-tui`.)

| Agent | Command | Credential | Notes |
| --- | --- | --- | --- |
| `omp` | `omp --mode json --no-session [--model M] -p` (prompt on stdin) | uses managed provider keys | Installed oh-my-pi CLI/TUI. Reads JSON events (`message_end`, tool calls) and returns the answer, model, token usage and changed files. `--model` accepts an omp selector such as `stencil/meta/muse-glimmer-1.5`. |
| `amp` | `amp -x <prompt>` | `AMP_API_KEY` (agent credential) | Amp CLI in execute mode. Token starts with `sgamp_` and is managed with `fh auth set --provider amp` or the web dashboard. Select Amp Free mode inside Amp. |
| `interpreter` | `interpreter exec <prompt>` (fallback binary `i`) | uses managed provider keys | Open Interpreter CLI. |

```sh
# One-shot delegation through omp with an explicit omp model.
fh delegate --agent omp --model stencil/meta/muse-glimmer-1.5 "Summarize this repo."

# Workspace instance using omp or Amp as the coding agent.
fh instance create omp-demo --dir /abs/path/to/repo --agent omp --model stencil/meta/muse-glimmer-1.5 --json
fh instance create amp-demo --dir /abs/path/to/repo --agent amp --json
fh run omp-demo "Create hello.txt and run the tests."
```

- `--agent` accepts `freehive` (default), `freebuff-tui`, `omp`, `amp` or
  `interpreter`. `--provider omp|amp|interpreter|freebuff-tui` on `fh delegate`
  is an alias for the same agent.
- Only `omp` accepts `--model` among the external agents; `--provider` and
  `--model` other than the agent id are rejected for CLI agents (exit `2`).
- `fh delegate --agent <cli> [--cwd DIR]` runs in a temporary workspace unless
  `--cwd` is given. Idle instances use their workspace directory. `fh send`
  includes earlier turns as context in the new prompt.
- Binary overrides: `FH_OMP_BIN`, `FH_AMP_BIN`, `FH_INTERPRETER_BIN`.
- `fh auth set --provider amp` stores the Amp access token (or use
  `AMP_API_KEY`). Provider keys are read from the local keystore and passed
  to `omp`/`interpreter` under their standard environment names (`GROQ_API_KEY`,
  `STENCIL_API_KEY`, ...). `amp` receives only `AMP_API_KEY`. Secrets are
  redacted from stored events and errors.

## Interactive Freebuff TUI (`fh tui`)

`fh tui` views and controls live Freebuff TUI sessions. These sessions are
separate from runs (they do not use a run slot) and remain visible after exit.

| Command | Behavior |
| --- | --- |
| `fh tui list` | List live and recent (last 20 closed) TUI sessions: state, name, dir, origin, run. |
| `fh tui start <dir> [--name N] [--rows R] [--cols C]` | Start `freebuff --cwd <dir>` in the selected backend (default 36x110; rows 8-120, cols 40-400). |
| `fh tui view <id>` | Print session details and the rendered screen. `--json` adds `screen.text`, `screen.html`, `screen.cursor`, `cols`, `rows`, `revision` and `chat`. |
| `fh tui send <id> [text] [--enter]` | Type text into the TUI; `--enter` presses Enter. Omit text or use `-` to pipe stdin. |
| `fh tui key <id> <key...>` | Send named keys: `enter`, `esc`, `tab`, `shift+tab`, `backspace`, `delete`, `up`, `down`, `left`, `right`, `home`, `end`, `pageup`, `pagedown`, `space`, `ctrl+a`..`ctrl+z`. |
| `fh tui resize <id> --rows R --cols C` | Resize the terminal (sends `SIGWINCH` through the PTY). |
| `fh tui chat <id>` | Print the Freebuff chat messages read from the TUI chat log (text, reasoning, tool calls). |
| `fh tui stop <id>` | Close the TUI process; the final screen and chat stay available. |

The screen is rendered by a built-in VT100/xterm emulator with 16 colors,
256-color/RGB SGR, cursor movement, scrolling regions, alternate screen and
line wrap. `fh tui` works over the same service socket as `fh run`, so a
session started in one terminal can be viewed and controlled from another or
from the web dashboard.

TUI sessions use **tmux** when `tmux` is on the service's PATH, and otherwise
use the built-in PTY backend. Set `FH_TMUX=0` (or `false`/`no`/`off`) to force
the PTY backend even when tmux exists. With tmux, each session is a detached
tmux session named `fh_<tui_id>` with `remain-on-exit` enabled; the service
records live sessions in `<data_dir>/tui_sessions.json`. A graceful service
stop (`fh service stop` or service restart) pauses the mirrors but leaves
those tmux processes alive, and the new service restores them with their
screen and chat. `fh tui stop` closes the process and removes the tmux
session; `fh tui view` includes `backend` (`tmux` or `pty`) and `tmux_session`.
Sessions with origin `run` or `delegate` are never restored. Multi-line prompts
sent by the agent driver use explicit bracketed-paste markers so they arrive
as one paste in every TUI. Each tmux pane starts with a clean explicit
environment from the service (provider API keys stripped), so a reused tmux
server cannot leak stale HOME/config values or secrets into the TUI.

## Project plans and orchestration

Project planning can use a markdown plan file when the project has one.
Discovery scans `PLAN.md`, `*plan*.md` (case-insensitive) and `plans/*.md`
(including files in nested `plans/` folders), skipping hidden and build
directories. The Projects tab lists each file with checklist progress
(`- [ ]` / `- [x]`). Choosing a plan file sends its text to the orchestrator
as the plan context; a goal can also be given alone.

The orchestrator prompt asks for JSON tasks with `title`, `prompt`, `role`,
`fileMode` (`write`, `read` or `none`), `files` (workspace-relative paths) and
`dependsOn` (1-based task indexes that must finish first). `freehive/orchestrate.py`
normalizes those fields, detects dependency cycles, and computes locks:

- Write tasks claim the listed files; a write task with an empty file list
  claims the whole project (`*`), so plans without scopes stay serial.
- Paths overlap when they are equal or one is a parent folder of the other.
- Two tasks with overlapping write scopes never run at the same time.
- `read` and `none` tasks take no write locks.
- A task starts only after all of its dependencies succeed. A failed task is
  retried with other ready providers until at least 3 different providers have
  tried it (or every available provider when fewer than 3 are ready); each
  retry continues the prior attempt's context, and the plan stops with a fatal
  project error only after 3 distinct providers fail (its pending tasks become
  `skipped`, and one fatal project error notification is sent).
- Ready tasks run in parallel with no task limit (project plan tasks do not use the `delegate_concurrency` cap).
- Project agents are added automatically for each task role that has no worker yet.
- Each task shows its project agent, agent type and the provider/model running it, including while it runs.
- Tasks can be managed from the Projects tab: restart a task with all dependent tasks (or restart it alone), retry failed/skipped/cancelled tasks, restart all tasks, cancel a pending or running task (its pending dependents become skipped), and stop a running plan. Restarting keeps the task prompt, role, files and dependencies, clears the old result/error, and reruns it without asking the orchestrator for a new plan. Each task stores `retries`, the number of automatic retries used.

This is inspired by SuperCode's `plans/orchestrator.md` workflow and file
ownership rules. FreeHive does not yet adopt its git worktrees and merge flow,
automatic plan following, markdown issues board, read-only file browser,
preview proxy or human-paced typing profiles.

## Web dashboard (`fh web`)

The background service runs a local web server (Python standard library only)
in a background thread, with a dark single-page dashboard and a JSON API.
`fh web` starts the service if needed and prints the URL:

```sh
fh web                                   # http://127.0.0.1:8787/?token=<generated>
```

- Open the printed URL. It includes `?token=...`; the page saves the token in
  browser storage and removes it from the address bar. The dashboard stops and
  restarts with the service (`fh service stop`, `fh service restart`, or the
  web **Restart service** button).
- The dashboard has tabs for **Overview** (counts, active runs, new run form,
  instances, TUI quick list, approvals), **Agents & runs** (create instance,
  queue runs, run details with events/result/approvals), **Projects** (create
  a project folder in the projects root or choose an existing folder, instruct
  the orchestrator to plan and delegate tasks, view each task's agent and
  model, restart/cancel/retry tasks, stop a running plan, manage project
  agents, open a shell terminal in the project folder), **Sessions** (session
  list, runs, events, diagnostics, follow-up prompt, cancel), **Freebuff TUI**
  (start sessions, live rendered terminal, text input, key buttons, resize,
  chat panel, close), **Approvals** (pending decisions and an **Always
  auto-approve** button), **Schedules**, **Providers & limits**
  (status, test/reset, API key management, quotas, captured rate limits, model
  context/output limits), **Usage & delegate** (token totals, delegations,
  provider health, one-shot delegate form with role/agent selection) and
  **Settings** (default projects root folder and global service settings).
  Provider, model and provider-order fields are dropdown controls populated
  from the configured providers and model list; model choices follow the
  selected provider or agent, and are disabled when that agent does not use a
  model.
- **Projects** create a new directory `<projects-root>/<project-name>` (the
  projects root defaults to `~/Documents`), or use an existing folder inside
  the projects root selected from the folder list. The project orchestrator
  defaults to **FreeBuff** (the most powerful available
  LLM): the FreeBuff API with its highest-rated model when configured,
  otherwise the installed Freebuff TUI. You can change the orchestrator and
  optional model per project. **Plan & delegate** can take a goal, a discovered
  markdown plan file (with checklist progress), or both; it asks the
  orchestrator for a JSON plan of tasks, then runs tasks with parallelism,
  dependency and write-scope rules (see **Project plans and orchestration**)
  on the project agents. Agents are added automatically for task roles that
  have no worker yet, and the plan stores the tasks, file metadata, results,
  selected agent and agent type, and provider/model (shown while running and
  after completion). Each task has **Restart + dependents**, **Restart only**,
  and **Cancel** controls. The plan also has **Retry failed tasks**, **Restart
  all tasks**, and **Stop plan** when running. The project **agents** card can also add, override or remove
  workers per project (`freehive`, `freebuff-tui`, `omp`, `amp`,
  `interpreter`, with a role and optional provider/model). **Open terminal** starts a shell in the project folder in
  the shared PTY terminal view. Removing a project keeps its folder and files.
- **Settings** saves global settings to the config file and applies them to
  the running service: `projects_root`, `max_concurrent`, `run_timeout`,
  `approval_timeout`, `always_approve`, `default_provider`, `provider_order`,
  `delegate_timeout`, `delegate_concurrency` and `provider_timeout`. The
  **Always approve** button turns automatic approval on or off; when on, new
  approval requests are approved without waiting, and pending requests are
  approved when it is turned on. The **Approvals** tab also has an **Always
  auto-approve** button that toggles the same `always_approve` setting. This
  preference is saved in the config file, so it persists across page reloads
  and service restarts. `backend` is shown read-only
  because it needs a service restart. The **Restart service** button in the
  Service card restarts the background service; active runs become interrupted.
  The tab also shows the config file, data
  directory and any active environment overrides, and notification preferences.
- **Notifications** appear for finished runs (succeeded, failed, cancelled or
  interrupted), approval requests and expirations, finished or failed project
  plans (including a fatal project error after 3 different providers fail a task), failed
  schedules, TUI session exits and service restarts. The header
  bell shows an unread count and keeps the recent notification history; click
  an item to open its related view. The Settings tab can enable browser
  notifications (Web Notifications API), in-dashboard pop-up alerts and an
  optional sound. These preferences are stored in the browser.
- **API key management** is in the Providers tab. Each provider row shows its
  credential source, its named accounts (default and extra accounts, with a
  Remove button per account), a link to the provider's key page (`key_url`),
  and Add/Replace and Remove all key buttons. The key dialog has an optional
  account name field for adding another account to the same provider. The Agent
  credentials card manages the Amp access token. Keys are typed into a password
  field, sent once to the local service, stored in the local keystore file, and
  never returned to the browser. `Save & test` also probes the
  provider's `/models` endpoint for every account.
- API access needs the token via `X-FH-Token`, `Authorization: Bearer`, or
  `?token=`. `GET /` and `GET /api/health` are public. Main routes:
  `/api/overview`, `/api/service` (+ `/restart`), `/api/instances`, `/api/runs`,
  `/api/projects` (+ `/folders`, `/<name>` and `/<name>/update`, `/agents`,
  `/plans`, `/plan`, `/plan/cancel`, `/tasks/restart`, `/tasks/cancel`,
  `/terminal`), `/api/folders?path=`, `/api/settings`,
  `/api/notifications` (+ `/<id>/read`, `/read-all`, `/clear`),
  `/api/runs/<id>` (+ `/cancel`), `/api/sessions`, `/api/sessions/<id>`
  (+ `/send`, `/cancel`), `/api/approvals` (+ `/approve`, `/deny`),
  `/api/schedules`, `/api/providers` (+ `/test`, `/reset`),
  `GET /api/auth` (provider and agent credential status with `key_count` and
  `accounts`, never key values), `POST /api/auth/set` (`{provider, key, name?}`),
  `POST /api/auth/remove` (`{provider, name?}`), `/api/limits`, `/api/models`,
  `/api/usage`, `/api/subagents`,
  `/api/delegate`, `/api/tui` (+ `/<id>`, `/chat`, `/input`, `/resize`, `/close`).
- The web server runs inside the background service and calls the service
  over its Unix socket; it does not expose the service or provider keys to the
  browser. Provider keys and TUI child environments never reach the web page.
- Authentication defaults: token from `FH_WEB_TOKEN`, or
  `<data_dir>/web.token` (generated mode `0600`). The server binds `127.0.0.1`
  by default (`FH_WEB_HOST`, `FH_WEB_PORT`, or config keys `web_host`,
  `web_port`). Change the bind address or port in the config file or
  environment, then run `fh service restart`. It has no TLS; do not expose it
  to untrusted networks.

## Commands

Every command accepts `--json` anywhere on the command line; `FH_JSON=1` makes
JSON the default. Successful output is one JSON object (`logs --json` prints
JSON Lines). Errors print one JSON object on stdout with `error`, `exit_code`
and usually `hint` (and extra fields such as `reasons` or `attempts`).

| Command | Behavior |
| --- | --- |
| `fh providers list` | List provider status, credentials source, roles, models and cooldowns. |
| `fh providers test [provider]` | Probe one or all enabled providers and list supported models. Static providers return their configured models; dynamic providers return live models. Exits `5` if any test fails. |
| `fh providers reset [provider]` | Clear provider cooldowns. |
| `fh models [--provider P] [--refresh]` | List free models across providers (live lists for dynamic providers). |
| `fh limits [--provider P] [--refresh]` | Show full model usage limits: provider quotas, captured rate-limit headers and model context/output limits. |
| `fh diagnostics <session>` | Show full diagnostics for a session or run: runs, token usage, tools, approvals, errors and issues. |
| `fh subagents` | List subagent roles and ready provider/model targets. |
| `fh delegate [--role R] [--provider P] [--model M] [--agent freehive\|freebuff-tui\|omp\|amp\|interpreter] [--cwd DIR] [--system TEXT] [--timeout S] [prompt]` | Blocking one-shot subagent call. `--agent freebuff-tui`, `omp`, `amp` or `interpreter` asks that installed agent; `omp` accepts `--model`. |
| `fh instance create <name> --dir <path> [--provider P] [--model M] [--agent freehive\|freebuff-tui\|omp\|amp\|interpreter]` | Register a workspace. Non-`freehive` agents run through the installed TUI/CLI agent; `omp` accepts `--model`. |
| `fh instance list` / `remove <name>` | List or remove instances. Removal never deletes workspace files and refuses while runs are queued/active. |
| `fh run <instance> [prompt] [--provider P] [--model M]` | Create a session, queue a run and return IDs. Prompt may come from stdin. |
| `fh send <session> [prompt] [--provider P] [--model M]` | Queue a follow-up run in the session with its history. |
| `fh wait <run> [--timeout S]` | Block until the run finishes or needs approval. |
| `fh result <run>` | Print the final answer and changed files. |
| `fh approve <request>` / `fh deny <request>` | Answer a pending permission request. |
| `fh status [<id>]` | Overview, or the state of a run, session or instance. |
| `fh logs <session> [--follow]` | Print or stream session events. `--follow` ends when the session is idle. |
| `fh cancel <run>` | Stop a queued or active run. |
| `fh schedule add <instance> [prompt] --at <time> [--provider P] [--model M]` | Queue a later run. `<time>` is ISO-8601 (`2026-12-29T09:00:00Z`) or relative (`+30m`, `+2h`). |
| `fh schedule list` / `remove <id>` | Manage scheduled runs. Only pending schedules can be removed. |
| `fh tui list` / `start <dir> [--name N] [--rows R] [--cols C]` / `view <id>` / `send <id> [text] [--enter]` / `key <id> <key...>` / `resize <id> --rows R --cols C` / `chat <id>` / `stop <id>` | View and control live Freebuff TUI sessions. |
| `fh web` | Print the URL of the local web dashboard and JSON API run by the service. |
| `fh service start` / `stop` / `restart` / `status` | Control the background service. `restart` stops the running service and starts a fresh one, including the web dashboard. |
| `fh auth set --provider <id> [--name NAME]` / `status [--provider <id>]` / `remove --provider <id> [--name NAME]` | Manage provider keys (including multiple named accounts per provider) and the `amp` agent token in the local keystore (`<data_dir>/keystore.json` or `FH_KEYSTORE_FILE`). `set` reads stdin. `status` shows accounts and never prints key values. The web dashboard offers the same management with buttons and password fields. |
| `fh usage [--provider P]` | Local routing and delegation statistics plus provider health. For provider-reported limits, use `fh limits`. |
| `fh guide` | Compact guide made for AI agents (`--json` for full machine-readable data). |
| `fh version` | Print the version. |

Exit codes: `0` success, `1` general error, `2` invalid usage, `3` service
unavailable, `4` not found, `5` run/delegation failed, cancelled or
interrupted (also a failed provider test), `6` input required (run waits for
approval), `7` wait or delegation timed out. Commands that only queue work
return `0` once accepted.

## Run lifecycle

`queued` → `running` → `succeeded` | `failed` | `cancelled`

- A run moves `running` → `waiting_for_input` while it waits for an approval
  and back to `running` once answered.
- A run active when the service stopped is marked `interrupted` on the next
  service start and is not restarted. Queued runs stay queued.
- One run is active per instance. Runs in different instances execute in
  parallel up to `max_concurrent` (default 3).
- A run that exceeds `run_timeout` (default 30 minutes) is cancelled. Approval
  wait time does not count.
- A pending approval not answered within `approval_timeout` (default 12 hours)
  is denied and the run continues.
- When `always_approve` is on, approval requests are approved automatically
  and the run does not wait for a decision.
- Conversation history is saved as plain chat messages after a successful run,
  so `fh send` continues the session. A session keeps its provider/model route
  unless `--provider`/`--model` overrides it.

The adapter uses a prompt-based JSON block protocol (`{"tool": ...}`) over
basic chat completions; it does not depend on provider-native tool calling.
Tools are `list_dir`, `read_file`, `write_file`, `shell` and `subagent`.
`write_file` creates/replaces files inside the workspace. `shell` runs with a
timeout (`FH_SHELL_TIMEOUT`, default 120 s, max 600). One run makes at most
`FH_AGENT_MAX_STEPS` model calls (default 24). Quality depends on the selected
model's ability to follow the JSON protocol.

### Session diagnostics: `fh diagnostics`

`fh diagnostics <session-id>` (or a run ID, which resolves to its session)
returns one JSON object with full session diagnostics:

- session route, instance directory, timestamps, and saved conversation state
  summary (`has_state`, message count, bytes);
- `status` counts (`runs_by_status`, active, queued, waiting), `timing` and
  `runs`;
- `events`: total and counts by event type;
- `usage`: `model_call` totals (calls, failed calls, elapsed ms, prompt,
  completion and total tokens) with breakdowns by provider, model and scope
  (`main` or `subagent`);
- `tools`: call and error counts by tool name;
- `approvals`: all approval items and counts by status, plus
  `pending_approvals`;
- `errors`, `fallbacks`, `changed_files`, relevant `providers` health and
  `issues` (failed runs, pending or expired approvals, provider errors,
  fallbacks, cooldowns).

The adapter emits a `model_call` event for each model request with `scope`,
`provider`, `model`, HTTP `status`, `ok`, `elapsed_ms`, `usage` and normalized
`rate_limit` headers. `fh logs <session>` still prints the complete event
stream.

## Permissions

- File edits inside the workspace need no approval.
- Reads and writes outside the workspace need approval (including paths
  reached through symlinks).
- Every shell command needs approval. The request shows the command and working
  directory; the command runs with the workspace as base directory.
- Subagent calls need no approval, but subagents have no workspace, file or
  shell access. They receive only the prompt and context passed to them.
- A denied tool returns an error to the model, which continues or finishes.
- `run` and `send` prompts are stored in the SQLite database and appear in
  logs. Never put secrets in prompts.

## Configuration

Service settings live in
`${XDG_CONFIG_HOME:-~/.config}/freehive/config.json` (or `FH_CONFIG`) and can
be changed in the web **Settings** tab. The config file is read at service
start, then overridden by environment variables:

| File key | Environment variable | Default | Meaning |
| --- | --- | --- | --- |
| `max_concurrent` | `FH_MAX_CONCURRENT` | `3` | Maximum active runs across all instances |
| `run_timeout` | `FH_RUN_TIMEOUT` | `1800` | Active seconds before a run is cancelled |
| `approval_timeout` | `FH_APPROVAL_TIMEOUT` | `43200` | Seconds before a pending approval is denied (12 h) |
| `always_approve` | `FH_ALWAYS_APPROVE` | `false` | Approve new approval requests automatically and persist the choice (Settings **Always approve** and Approvals **Always auto-approve** buttons) |
| `backend` | `FH_BACKEND` | `freehive` | `freehive` (real adapter) or `fake` |
| `default_provider` | `FH_DEFAULT_PROVIDER` | `auto` | Default provider id or `auto` |
| `projects_root` | `FH_PROJECTS_ROOT` | `~/Documents` | Default projects root folder for new and existing project folders |
| `provider_order` | `FH_PROVIDER_ORDER` | `[]` | Comma-separated ids placed before the built-in order |
| `delegate_timeout` | `FH_DELEGATE_TIMEOUT` | `600` | Default seconds for one `fh delegate` call and project planning |
| `delegate_concurrency` | `FH_DELEGATE_CONCURRENCY` | `8` | Maximum concurrent standalone delegate calls (project plan tasks have no parallel limit) |
| `provider_timeout` | `FH_PROVIDER_TIMEOUT` | `600` | Seconds for one provider chat completion during planning or delegation |
| - | `FH_TMUX` | auto | Set `0`, `false`, `no` or `off` to force the PTY TUI backend when `tmux` is installed |
| `providers` | - | `{}` | Custom providers and built-in overrides |
| `web_host` | `FH_WEB_HOST` | `127.0.0.1` | Bind address for the service web dashboard |
| `web_port` | `FH_WEB_PORT` | `8787` | Port for the service web dashboard (needs a service restart) |
| - | `FH_WEB_TOKEN` | `<data_dir>/web.token` | Access token for the service web dashboard (the saved file is mode `0600`) |
| - | `FH_KEYSTORE_FILE` | `<data_dir>/keystore.json` | Local JSON keystore file for provider keys and the `amp` token (mode `0600`) |
| - | `FH_FREEBUFF_BIN` | `freebuff` | Freebuff CLI binary for `fh tui`, `freebuff-tui` runs and delegation |
| - | `FH_FREEBUFF_CONFIG_DIR` | `${XDG_CONFIG_HOME:-~/.config}/manicode` | Freebuff config directory; chat logs are read under `projects/<workspace>/chats/` |
| - | `FH_TUI_ROWS` / `FH_TUI_COLS` | `36` / `110` | Default TUI size for runs and delegation |

Agent adapter tuning (environment variables read by `adapter/agent.mjs`):
`FH_AGENT_MAX_STEPS` (24), `FH_REQUEST_TIMEOUT` (180 s per model reply),
`FH_SHELL_TIMEOUT` (120 s), `FH_HISTORY_MESSAGES` (40).

## Data and security

State lives under `${XDG_DATA_HOME:-~/.local/share}/freehive/` (or
`FH_DATA_DIR`):

- directory mode `0700`
- `service.sock` mode `0600` (Unix domain socket only; no TCP port)
- `service.pid`, `service.lock`, `service.log` (diagnostics, no credentials),
  `freehive.db` (SQLite), `states/` (short-lived run state files, mode `0600`),
  `web.token` (mode `0600`, generated access token for the web dashboard),
  `keystore.json` (mode `0600`, local provider keys),
  `tui-delegate/` (temporary workspaces for `delegate --agent freebuff-tui`,
  removed after each call)
- The service socket is the only channel between the CLI and the service. The
  web dashboard runs inside the service, opens a local HTTP port by default on
  `127.0.0.1`, and checks the access token on every `/api/*` route except
  `/api/health`.
- `fh` starts `fhd` automatically when it is not running and waits for the
  socket. `fhd` holds an exclusive lock, so two services cannot run at once.

Provider keys are stored in the mode-`0600` local JSON keystore at
`<data_dir>/keystore.json` (or `FH_KEYSTORE_FILE`), keyed by `<id>` for the
default key and `<id>@<account>` for named accounts, with environment fallback
when no stored key exists. No desktop keyring, wallet daemon, or external
`secret-tool` binary is needed. Keys are passed to the adapter over stdin
(never argv or the child environment); adapter stderr, service logs, events and
the database are redacted against all active keys, including every account.
The tests check that keys do not appear in logs, events, JSON output or the
database (apart from the keystore file itself).

## Agent skill

`.agents/skills/freehive/SKILL.md` teaches another AI agent to drive `fh`:
check providers, list subagents, call `fh delegate`, run coding tasks, handle
approvals, read results, continue sessions, use the nested subagent tool,
use the Freebuff TUI as an agent (`--agent freebuff-tui`), control live TUI
sessions with `fh tui`, and open the dashboard with `fh web`.
It follows the open Agent Skills layout (`.agents/skills/<name>/SKILL.md`) and
includes `references/reference.md` with the full command and JSON reference.

Install it into another project (add `-g` for all projects):

```sh
npx skills add /path/to/freehive --skill freehive
```

Or copy `.agents/skills/freehive/` into the target project's
`.agents/skills/`, `.claude/skills/`, or `~/.agents/skills/`.

## Fake backend and tests

Set `FH_BACKEND=fake` to run without network access. The fake backend
simulates a small agent with deterministic events, saves follow-up context,
writes files for prompts containing `WRITE: <path>`, and asks for shell
approval for prompts containing `SHELL: <command>`. `FH_FAKE_DELAY` sets the
per-step delay (default `0.25` seconds).

Run the end-to-end suite (uses isolated temporary directories and local mock
providers; no real network calls):

```sh
python3 tests/test_e2e.py -v
```

The 35 tests cover the fake lifecycle, approvals, queue order and parallelism,
kill/restart recovery, log following, cancellation, run and approval timeouts,
changed files, stdin prompts, provider/model listing, schedules, exit codes,
socket permissions, keystore/env auth, multiple named account keys with
rotation and health, provider list/test/reset, dynamic model
discovery, `delegate` roles/fallback/timeouts, coding runs against mock
providers, auto fallback with redaction, nested subagent calls,
model usage limits and session diagnostics, `guide`/`version`/rename checks,
consistency between the agent skill and the CLI, the web server API and
authentication (instances, runs, sessions, approvals, schedules, providers,
limits, delegate, TUI control), the `freebuff-tui` agent (runs, follow-ups,
delegation, changed files, cancellation), `fh tui` CLI control, plan-file
discovery, parallel dependency/scope scheduling with cycle rejection, and tmux
TUI persistence across a service restart (skipped when tmux is not installed).
The tests use `tests/fake_freebuff_tui.py` through `FH_FREEBUFF_BIN` instead of
the real Freebuff CLI.

## Notes and limits

- Linux only. The main UI is the CLI plus the optional local web dashboard;
  there is no native GUI. `fh tui`/the web terminal view mirror the real
  Freebuff TUI through a small VT100/xterm emulator (not a pixel-perfect
  terminal), and answers read from Freebuff depend on its chat-log format
  (`chat-messages.json`). With tmux the service restores live TUI sessions
  after a graceful restart; a hard crash or reboot can still lose them.
- The web server has token authentication but no TLS and is meant for
  `127.0.0.1`. Do not bind it to a public interface without a reverse proxy.
- Freebuff TUI runs need the external `freebuff` CLI installed and logged in;
  FreeHive does not store Freebuff credentials.
- `usage` reports local delegation counts and provider health. `limits`
  reports provider-side data only when the provider exposes it: quota
  endpoints (`quota_path`), `x-ratelimit-*` response headers captured from
  calls, and `/models` metadata. Providers that publish no limits show an
  empty `rate_limits` entry and null context/output limits.
- `diagnostics` summarizes stored runs and events. Token usage comes from
  `usage` objects in provider replies; calls without usage count as calls but
  add 0 tokens.
- Changed files come from `write_file` tool calls. Files changed indirectly by
  shell commands are not detected.
- Freebuff's free gateway returned HTTP 404 on 2026-12-28, so its path is
  tested with a local mock. Kilo's keyless gateway path was tested live
  earlier with `nvidia/nemotron-3.5-lightning:free`.
- Remote providers receive prompts and file contents the model reads. Use a
  trusted provider, or local Ollama for private code.
- The adapter depends on the model following the prompt-based JSON tool block
  protocol. Some small free models may not do so reliably.
