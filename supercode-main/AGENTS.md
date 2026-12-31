# Agent notes

## Git workflow

- Do **not** commit or push after each change.
- Leave changes uncommitted unless the user explicitly asks to commit or push.

## Server

- Always start, stop, restart, or check the server with `scripts/server.sh`:
  - `scripts/server.sh start` — start it detached (log: `logs/server.log`, pid: `logs/server.pid`)
  - `scripts/server.sh stop` — stop it
  - `scripts/server.sh restart` — stop + start
  - `scripts/server.sh status` — report whether it is running
- Do **not** use `npm start`, `node server.js`, `pkill`, or `kill` directly for server lifecycle.
  Whenever a restart is needed, use `scripts/server.sh restart`.
- `HOST` / `PORT` env vars override the defaults (`127.0.0.1:7777`) and are passed through by the script.
