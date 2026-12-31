# SuperCode — local AI agent manager (MVP plan)

> **Status: built.** Decisions locked after review: one tmux session per agent;
> issues stored as markdown in each repo (`.supercode/issues.md`) instead of SQLite;
> no prompt composer; no extras yet. See `README.md` for how to run it.

One local web app on `http://127.0.0.1:7777` that:

1. lists your **projects** (folders on disk)
2. launches **agent sessions** (opencode, free-pi-cli, freebuff, …) as real **tmux** sessions
3. gives you a **browser terminal** attached to those tmux sessions, so closing the tab or
   opening another window keeps everything running
4. tracks **issues / todos** per project
5. **browses files** (read-only)

---

## 1. Verified on this machine (not assumed)

| Check | Result |
|---|---|
| tmux | 3.8a, `/usr/bin/tmux` |
| Node / npm | v26.15.0 / 12.2.3 |
| Agents on PATH | `free-pi-cli` ✔, `freebuff` ✔, `opencode` ✘ |
| `node-pty` 1.1.0 on Node 26 | installs, but npm 12 blocks its install script — **needs `npm rebuild node-pty`** (done, builds `pty.node`) |
| pty → `tmux new-session -A` | works; a spawned pane received input and rendered output |
| pty client exits | **tmux session survives** (the whole design depends on this) |
| `tmux send-keys -t <s> 'text' Enter` | works → browser "prompt box" is viable |
| `tmux capture-pane -p` | works → plain-text status/screenshot of a pane |
| `tmux ls -F '#{session_name}\|#{session_attached}\|#{session_windows}'` | works → structured session list |

Note: there is already an unrelated tmux session called `Freebuff`. Ours are namespaced
`sc_<project>_<agent>_<n>` and any foreign session is shown **read-only**.

---

## 2. Architecture

```
browser (one page, vanilla JS + xterm.js, no build step)
   │  fetch  /api/*
   │  ws     /ws/term/:sessionId   (binary input/output/resize)
   ▼
Node server  ── 127.0.0.1:7777, ESM, no bundler
   ├─ state.js    SQLite (better-sqlite3): projects, sessions, issues
   ├─ tmux.js     ls / new / kill / send-keys / capture / rename
   ├─ pty.js      WebSocket ⇄ node-pty ⇄ `tmux attach -t <name>`
   ├─ agents.js   agent adapter table (agents.json)
   └─ files.js    path-jailed tree + read
   ▼
tmux binary
   └─ session sc_<proj>_<agent>_<n>  → login shell in project cwd → agent TUI
```

**The tmux session is the source of truth** for "is my agent still alive". The server is
stateless enough to be killed and restarted: on boot it reconciles the DB with `tmux ls`
and marks vanished sessions as dead.

### Terminal transport
- WS connect → spawn `node-pty` on `tmux attach -t <name>`.
- Messages: `i` input bytes · `o` output bytes · `r` {cols,rows}.
- Two tabs on one session = two tmux clients, mirrored (watch on phone, type on desktop).
- Sizing: our setup runs `tmux set-option -g window-size latest` so a narrow window does
  not squash the desktop view. Tradeoff: the last-resizing client wins.

---

## 3. Agent adapters

`agents.json`, editable by you — this is how "and maybe more" scales without new code:

```json
[
  { "id": "freepi",   "label": "FreePi CLI", "cmd": "free-pi-cli", "args": [],          "extra": ["--continue"] },
  { "id": "opencode", "label": "OpenCode",   "cmd": "opencode",   "args": [],          "extra": [] },
  { "id": "freebuff", "label": "Freebuff",   "cmd": "freebuff",   "args": ["--continue"], "extra": [] },
  { "id": "shell",    "label": "Plain shell","cmd": "$SHELL",     "args": [],          "extra": [] },
  { "id": "custom",   "label": "Custom…",    "cmd": "",           "args": [],          "extra": [] }
]
```

Each is probed with `which` at boot. Missing agents show as grey with an install hint
instead of opening a dead pane.

---

## 4. MVP scope, in build order

| Phase | Contents | Why now |
|---|---|---|
| **0. Skeleton** | `package.json`, `server.js`, static page, `/api/health`, bind 127.0.0.1 only, `scripts/setup.sh` (runs `npm rebuild node-pty`) | 15 min of plumbing |
| **1. Terminal** | pick a project folder → click an agent → session appears; xterm renders it; typing works; **reload the page and it is still there**; **restart the server and it is still there** | the risky part, proven first |
| **2. Sessions** | session list, attach/detach, kill, rename, status pill (running / idle / needs-input from `capture-pane`), foreign tmux sessions read-only | makes the tab-closing promise real |
| **3. Projects** | add by absolute path (validated to exist), recent list, per-project sessions + issues | the anchor for everything |
| **4. Tracker** | issues with status `backlog / todo / doing / review / done`, priority, tags, per-project + one global "today" board, `n` = new issue | your first ask |
| **5. Files** | lazy-expanding tree, `.gitignore` respected, text preview, "copy path into prompt" button | your third ask |
| **6. Polish** | quick-prompt composer (send text to a pane without focusing the terminal), Ctrl-K command palette, responsive layout, "agent finished" notification | the daily-use niceties |

Phases 0–2 are one sitting and give you something real to click. 3–6 are additive and
can be reordered the moment you see them.

---

## 5. Data model

```sql
projects  (id INTEGER PK, name TEXT, path TEXT UNIQUE, created_at INTEGER)
sessions  (id INTEGER PK, project_id INT, agent_id TEXT, tmux_name TEXT UNIQUE,
           status TEXT,              -- running | dead | unknown
           created_at INT, last_seen_at INT, note TEXT)
issues    (id INTEGER PK, project_id INT, title TEXT, body TEXT,
           status TEXT DEFAULT 'todo',  -- backlog|todo|doing|review|done
           priority INTEGER DEFAULT 3,  -- 1 high, 2 normal, 3 low
           tags TEXT,                   -- comma separated
           created_at INT, updated_at INT)
```

---

## 6. API surface (MVP)

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | ok, versions, tmux present |
| GET | `/api/agents` | adapters + which are installed |
| GET/POST | `/api/projects` | list / add `{path, name}` |
| GET | `/api/projects/:id` | project + its sessions + open issues |
| POST | `/api/sessions` | `{projectId, agentId}` → creates tmux session |
| GET | `/api/sessions` | DB rows joined with live `tmux ls` |
| DELETE | `/api/sessions/:id` | `tmux kill-session` |
| POST | `/api/sessions/:id/input` | `{text, enter}` → `tmux send-keys` (prompt box) |
| GET | `/api/sessions/:id/screen` | `capture-pane -p` plain text |
| WS | `/ws/term/:sessionId` | interactive terminal |
| GET/POST/PATCH/DELETE | `/api/issues` … | tracker CRUD |
| GET | `/api/projects/:id/tree?path=` | directory listing |
| GET | `/api/projects/:id/file?path=` | text preview (≤ 512 KB) |

---

## 7. Security posture

- Binds **127.0.0.1 only** by default. `--host 0.0.0.0` is opt-in for phone access and then
  requires a token (`~/.supercode/token`, `?t=`) — otherwise anyone on your LAN can run code.
- File routes are jailed: `path.resolve` + `startsWith(projectPath + sep)`.
- Agent launch uses **argv arrays**, never a shell string; project paths come from the
  validated project list, not from request bodies.
- `capture-pane` / `send-keys` always take the tmux name from the DB row, not the request.
- This app runs AI agents with your permissions **by design** — that is what it is for. Keep
  it off the open internet; Tailscale if you want remote.

---

## 8. Non-goals for the MVP

No multi-user, no remote machines, no Docker, no file editing (read-only browser first),
no git UI, no token/cost accounting, no CI. All of it can come later.

---

## 9. File layout

```
/media/SuperCode
├── PLAN.md
├── package.json
├── agents.json
├── server.js
├── src/     state.js  tmux.js  pty.js  agents.js  files.js
├── public/  index.html  app.js  styles.css
├── scripts/ setup.sh
└── data/    supercode.db        (created at runtime)
```

---

## 10. Decisions (settled)

1. **One tmux session per agent** ✔ — `sc_<project>_<agent>_<n>`.
2. **Tracker = markdown per repo** ✔ — `.supercode/issues.md`, no SQLite at all.
3. **Prompt composer** ✘ — not in the MVP.
4. **Extras** — later.

Deferred for a future pass: git branch/status chip, log tail, per-session notes,
"agent finished" notifications, file editing, restart-with-last-command.
