# SuperCode

A local web page for driving AI coding agents. Every agent runs in its **own tmux
session**, so closing the browser tab, opening a second window, or restarting the
server never kills your work.

## Run it

```bash
cd /media/SuperCode
./scripts/setup.sh      # once: installs deps and builds node-pty
npm start               # → http://127.0.0.1:7777
```

`PORT=8080 npm start` to change the port. `HOST=0.0.0.0 npm start` exposes it on your
LAN and then **requires a token**, which it prints in the URL on startup.

## Using it

1. **Add a project** — type a folder path in the sidebar and press Add.
2. **Press an agent name** — FreePi CLI, OpenCode, Freebuff, or a plain shell.
   It starts in a new tmux session (`sc_<project>_<agent>_<n>`) in that folder and
   attaches a terminal in the page. Agents that are not installed are greyed out.
3. **Close the tab whenever.** The tmux session keeps running. Come back and click the
   session in the sidebar to reattach. Each session shows a dot: green = quiet,
   yellow = output changing, red = the process exited.
4. **Issues** tab — a board that is stored as markdown in your repo at
   `.supercode/issues.md`, so agents can read and edit it too.
5. **Preview** tab — each project has its own preview. Enter a local dev server URL
   (for example `http://localhost:3000`) to render your app inside SuperCode, with
   back, forward, reload, and an address bar that follows redirects.
6. **Files** tab — a read-only browser of the project folder.
7. **Plans** tab — browses markdown plan files and their checklist progress, and has
   an **Auto-follow** bar for driving one agent step by step.

### Auto-following a plan

In the **Plans** tab, pick one live agent session for the project, set a short pause
(default 2s), and press **Follow**. SuperCode watches that single pane in the
background (every 3s, even with no browser tab open). When its recent output says
something explicit like `Next: Step 18 — MP3Stego Hide (a gate). Say "next".`, it
waits the pause and sends `Step 18` to that pane automatically. It only fires when
the agent is idle, never repeats the same step until the agent has worked on it,
and stops on `Plan complete.`. While a step is pending you can **Send now** or
**Cancel**; the **Activity** dropdown shows what it detected and sent.

### Session names

`sc_<project>_<agent>_<n>` — e.g. `sc_myapp_freepi_1`. Attach from any terminal with
`tmux attach -t sc_myapp_freepi_1`. Sessions you started outside SuperCode show in the
sidebar greyed out and read-only.

### Adding another agent

Edit `agents.json`:

```json
{ "id": "myagent", "label": "My Agent", "cmd": "my-agent", "args": ["--fast"], "hint": "npm i -g my-agent" }
```

Restart the server. Availability is probed with `PATH` at boot.

## Issues file format

`.supercode/issues.md` is plain markdown and round-trips through the UI:

```markdown
# Issues

## todo

- [ ] [high] Fix the login redirect #auth #bug
  seen on mobile
  ```prompt
  Find the redirect after login and fix it so it lands on /dashboard.
  ```

## doing

## done

- [x] Ship the MVP #release
```

Status is the `##` heading (`backlog`, `todo`, `doing`, `review`, `done`), `[x]` means
done, `[high|normal|low]` is priority (defaults to `low` when omitted), `#tags` are tags, indented lines are the
**description**, and the fenced **prompt** block is what gets sent to an agent.

### Running an issue in Orchestrate

Press **Orchestrate** on an issue card, or drag the card onto the **Orchestrate** tab.
The issue becomes a subtask draft with its title and prompt filled in. Review the
agent and file settings, then press **Dispatch** in the Orchestrate tab.

### Running an issue in an agent

Open an issue (the ✎ button) to edit its description and prompt. Then press **▶**: a
row of agent chips appears. Picking one reuses that project's live session for that
agent if there is one, otherwise starts a new session, then pastes the prompt into the
pane and presses Enter. The issue moves itself to `doing`.

## Layout

```
server.js          routes + static + websocket upgrade
src/config.js      project list (data/config.json)
src/tmux.js        tmux wrapper — ls / new / kill / capture / respawn
src/ptyws.js       websocket ⇄ node-pty ⇄ tmux attach
src/agents.js      agent adapter table
src/files.js       path-jailed tree + file read
src/issues.js      markdown issue parse/serialize
src/plans.js       markdown plan discovery + checklist stats
src/follow.js      Plans tab single-agent auto-follow (data/follow.json)
public/            index.html, app.js, styles.css
agents.json        the agent list
```

## Notes

- Binds 127.0.0.1 by default. It runs agents with your permissions by design — do not
  put it on the open internet.
- `node-pty` needs `npm install-scripts approve node-pty` **then** `npm rebuild node-pty`
  on npm 12; `scripts/setup.sh` does both.
