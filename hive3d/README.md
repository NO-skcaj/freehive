# Hive 3D

Interactive 3D view of FreeHive Projects. Each project agent is shown as a worker in the place
that matches its current state. Switch to **Explore** to walk the campus in first person, or open
the **Map** to see and travel to every area. Open the **Projects** button (or walk to the hub
console and press `E`) to plan work, approve plans, manage agents and create or remove projects
without leaving the 3D view. The **Workshop** is a walk-in office: working agents type at desk
computers whose screens show their task activity, and clicking a computer opens a pop-up with the
agent's task, instructions, requirements, checks, files, stage, route and output.

| State | Place | Worker animation |
| --- | --- | --- |
| Working (running task) | Workshop office | Types at a desk computer that shows task activity |
| Pending (pending task) | Waiting Lounge | Holds a drink, looks around and paces |
| Failed (failed, cancelled or skipped task) | Repair Bay | Slumps with a bandage, red beacon blinks, smoke rises |
| Done (succeeded task) | Completion Garden | Wears a party hat, waves, bounces, confetti falls |
| Idle (agent with no task) | Standby Dock | Wears headphones, breathes and roams the dock |

Priority when one agent has several tasks: running > failed/cancelled/skipped > pending > succeeded > idle.
The central hub shows the project name, plan status and progress. It shows "Planning…" while the
orchestrator is writing the first tasks.

Workers are not static: most stay near their home slot and walk to new waypoints in the front of
their zone (at a state-based pace and pause), then face the player when you come within about 4.6 m.
Working agents stay at their desk computers and face their monitor; they turn to face the player when
you come close and turn back to the screen when you leave. Roaming stops while a card, map, console or
computer pop-up is open, and workers face you when you aim at them.

## Areas and buildings

The walkable campus is about 60 m × 58 m and has seven areas: **Project Hub** (centre), **Workshop**,
**Waiting Lounge**, **Repair Bay**, **Completion Garden**, **Standby Dock**, and **Arrival Plaza**
(south gate and spawn point). A path joins Arrival Plaza to the hub, and perimeter rails mark the
campus bounds. A **Project Console** terminal stands on the south-east edge of the hub pad.

The **Workshop** is a real building around the working area: an office with a 13.2 m × 12 m floor,
full back and side walls, a south front with low walls, tall windows, a door opening at the zone's
walk-to spot, a whiteboard, entrance steps, interior lights and 20 desks with monitors, keyboards and
chairs. The roof and ceiling light panels are hidden in the overview for a readable cutaway and shown
in explore mode. The first working agents take desks in order; each monitor shows that agent's task
and current activity on a live canvas screen, and unused desks show a free-workstation screen.

Six landmark buildings surround the areas and are solid in explore mode: **Data Vault** (west),
**Observatory** (east), **Power Station** (north), **Crew Quarters** (south-west), **Supply Hangar**
(south-east), and the two **gate towers** with a welcome arch at the south entrance. Buildings, the
Workshop office footprint and area platforms are drawn on the full map. Workers use detailed robot
models with jointed legs and arms, hands, feet, a backpack, an antenna and a state accessory.

## Run

Built files are served by FreeHive at `http://127.0.0.1:8787/hive3d/` (dashboard tab **Hive 3D**).

```sh
# Production build (the dashboard serves hive3d/dist)
cd hive3d
npm install
npm run build

# Dev server with hot reload; /api is proxied to FreeHive (default 127.0.0.1:8787)
npm run dev
# open http://localhost:5173/hive3d/?token=<web token>
```

Useful URL options:

- `?demo=1` — built-in sample projects with all five states, no API or token needed.
- `?demo=1&t=1.5` — frozen single frame at 1.5 s (overview or `mode=explore`); sets `window.__hive3dReady = true` for smoke checks.
- `?project=<name>` — open a project directly.
- `?token=<token>` — store the web token in `localStorage` and remove it from the URL.
- `?mode=explore` — start in first-person explore mode with the overview saved behind it.

The web token comes from the URL printed by `fh web` or `<data dir>/web.token`. When embedded in
the dashboard iframe, Hive 3D reads the shared same-origin `localStorage["fh_token"]`.
`FH_HIVE3D_DIR` can point `freehive.web` at a different built folder.

## Test

```sh
# From hive3d/ (35 Node tests: mapping, activity internals, movement, sprint/slide, collision, office layout, map, dialogue, console)
npm test

# From the repository root
python3 -m py_compile freehive/web.py freehive/webui.py
python3 -m unittest discover -s hive3d/test -p "test_serving.py"
```

## Controls

### Overview (default)

- Drag to orbit, scroll to zoom, right-drag to pan.
- Click a worker to open its card (role, agent type, route, place, current task, error, all assigned tasks).
- Click a working agent's desk computer (the monitor) to open the agent computer pop-up. When the agent stands in front of its monitor in the overview, a click on the pair opens the computer for that station's agent.
- Click a legend row to fly the camera to that zone; **Focus worker** flies to the selected worker.
- **Explore** (or `V`) enters first-person mode; **Map** (or `M`) opens the full map; **Projects** (or `P`) opens the Project Console; **Fullscreen** (or `F`) toggles fullscreen.
- **Reset view** returns to the overview; **Escape** or a click on empty ground closes the card.
- **Classic view** opens the normal Projects tab.
- `prefers-reduced-motion` slows or removes bouncing, particles, blinking and camera easing.

### Explore (first person)

- Click **Explore** or press `V`. Click the world (or **Capture mouse**) to capture the mouse with Pointer Lock. If Pointer Lock is blocked, drag on the world to look around.
- `WASD` or arrow keys move, mouse moves look, `Space` jumps. **Respawn** returns to Arrival Plaza; **Overview** (or `V`) goes back to the diorama.
- `Shift` sprints at 9.8 m/s (run speed is 6.4 m/s) with a wider field of view. `Ctrl` slides: it needs some speed, gives a short boost (up to 14.5 m/s), lowers the camera, lets you steer slightly, and ends after about 0.85 s, when you jump, or when you let go of `Ctrl`. A short cooldown stops slide spam. Ctrl plus browser shortcuts still work outside explore mode.
- **Quake-style movement:** ground friction and acceleration, air acceleration with a strafe cap, auto bunny-hop when holding `Space` on landing, and a 16 m/s horizontal speed cap. Run first, then strafe with `A`/`D` while turning the mouse to gain speed in the air. Holding `Space` + forward from standstill reaches run speed (6.4 m/s), then hops. Sprinting before a hop adds even more starting speed.
- `Esc` releases Pointer Lock; press `Esc` again (or `V`) to return to overview.
- HUD shows current area, horizontal speed, movement state (`sprint`, `slide`, bunny-hop chain, grounded/airborne) and a live minimap. Crossing a zone platform steps up onto it; prop strips, the hub core, building walls and desks, perimeter bounds and robot bodies block movement. The Workshop walls block movement except at the front door, so you can walk into the office through the doorway.
- While exploring, workers turn to face you when they are close and their name tags shrink so they stay readable. Working agents face their monitors; the others roam their zone.
- Walk into the Workshop office and aim at a working agent's monitor: the crosshair turns amber and `E Open <name>'s computer` appears. Press `E` or click with the mouse captured to open the computer pop-up. Clicking a monitor in overview does the same.
- Aim at the **Project Console** terminal on the hub pad: the crosshair turns amber and `E Open Project Console` appears. Press `E` (or click it with the mouse captured) to open the console. Map travel to the hub lands in front of it.

### Map

- Open with `M`, the **Map** button, or the minimap's **Full map** link. Close with `M`, `Esc`, the close button, or a click outside the panel.
- The map shows all seven areas, landmark buildings, paths, the player arrow with view cone, and every visible worker dot coloured by state.
- Click an area on the canvas or in the area list to travel there: in explore mode this moves the player to the area and captures the mouse; in overview it focuses the camera on that area. The map stays live while open.

### Project Console

- Open with the topbar **Projects** button, `P`, or `E` at the hub terminal. Close with `Esc`, the close button, `P`, or a click outside the panel. The world pauses while the console is open.
- The panel shows the selected project's plan status, progress and current instructions, its agents, and a link to the classic Projects page.
- Live actions ask for confirmation, use the `X-FH-Token` header, and refresh `/api/projects` afterwards:
  - **Plan & delegate** posts `POST /api/projects/<name>/plan` with `{"goal": "..."}` (disabled while planning or running).
  - **Approve plan & start** posts `POST /api/projects/<name>/plan/approve` with `{}`. It shows for plans with tasks in `awaiting_approval`, `draft` or `failed` state.
  - **Revise plan** posts `POST /api/projects/<name>/plan/revise` with `{"feedback": "..."}`.
  - **Stop plan** posts `POST /api/projects/<name>/plan/cancel` with `{}` while the plan is planning or running.
  - **Add agent** posts `POST /api/projects/<name>/agents` with `{"name", "agent", "role"}`; each listed agent has a **Remove** button that calls `DELETE /api/projects/<name>/agents/<agent>`.
  - **Create project** posts `POST /api/projects` with `{"name", "description"?, "orchestrator": "freebuff"}` and selects the new project.
  - **Remove project** calls `DELETE /api/projects/<name>` (the folder and files are kept). If other projects remain, the console switches to the next project.
- Demo mode and frozen previews show the panel read-only with a clear note.

### Agent computers (Workshop office)

- Each of the 20 desks has a monitor with its own canvas screen. Screens show the agent name, task id
  and title, status and phase, activity lines derived from real task fields, and the agent route;
  unused desks show `Workstation free`.
- Open a computer pop-up by clicking a working agent's monitor in overview, or in explore by aiming
  at the monitor and pressing `E` or clicking with the mouse captured. The world pauses while it is open.
- The pop-up shows the agent name, state, role, agent type and route; the task id, title, status, phase,
  attempt, retries, started time, elapsed time, dependencies and file mode; current activity lines;
  the stored instruction prompt; requirements; checks with verification status; task and changed
  files; latest output or error/hint/review feedback; and the agent's other tasks.
- The pop-up is read-only and re-renders when live data polls in. If the agent leaves the desk, it
  switches to a free-workstation message (`Computer N · Workshop office`). Close it with `Esc`, the
  close button or a click outside the panel.
- This view shows stored task fields, not hidden model reasoning: FreeHive's project API exposes task
  prompts, files, checks, outputs, stages and verification results, but no live chain-of-thought
  stream. Activity lines are plain-language summaries of those real fields.

### Agents, tasks and fullscreen

- In explore mode, aim the crosshair at a worker within reach: the aim ring and `E Talk to <name>` prompt appear. Press `E` or click the worker to open its card and start a conversation.
- Card interactions: **Talk**, **Cheer**, and **High-five** play robot emotes, confetti and speech bubbles in the world. High-five counts are stored locally in `localStorage["fh_hive3d_highfives"]` per project worker.
- Live task actions (outside demo mode): **Retry** for failed/cancelled/skipped tasks posts `POST /api/projects/<name>/tasks/restart` with `{"task": "<id>", "dependents": false}`; **Cancel** for running/pending tasks posts `POST /api/projects/<name>/tasks/cancel` with `{"task": "<id>"}`. Both ask for confirmation, use the `X-FH-Token` header, and refresh the project afterwards. Demo and frozen previews do not run actions.
- **Walk to agent** in the card moves the first-person camera to a clear spot in front of the selected worker (in overview it focuses the worker).
- **Fullscreen** button or `F` calls the Fullscreen API; the label switches to **Exit fullscreen** while active. Fullscreen works standalone and inside the dashboard iframe, which now has `allowfullscreen` and `allow="fullscreen; pointer-lock"`.

## Data contract

One request per poll: `GET /api/projects` with header `X-FH-Token`. No backend routes were added for
v0.5; task actions, the Project Console and the agent computer pop-up use the existing project API
endpoints and task fields listed above and below.

- `project.agents[]`: `name`, `agent`, `role`, `provider`, `model`
- `project.plan.status`: `running`, `succeeded`, `failed`, `cancelled`, ...
- `project.plan.tasks[]`: `id`, `title`, `status`, `agent`, `agent_type`, `provider`, `model`, `error`, `hint`, `retries`, `depends_on`, plus the fields used by the office screens and computer pop-up: `prompt`, `answer`, `files`, `file_mode`, `read_only`, `requirements`, `tests`, `phase`, `attempt`, `started_at`, `finished_at`, `elapsed_ms`, `changed_files`, `verification`, `review_feedback`, `test_failures`, `test_restarts`
- Task statuses: `pending`, `running`, `succeeded`, `failed`, `cancelled`, `skipped`
- A task with no matching agent is counted in its zone's task count and reported as an open task; it does not create a worker.
- Poll interval is 2500 ms, paused while the page is hidden. Demo and frozen modes do not poll. Polling continues while in explore mode.

## FreeHive integration

- `freehive/web.py` serves `hive3d/dist/` at `/hive3d` and `/hive3d/<asset>` with a path jail, fixed
  content types, 503 with a build hint when `dist/` is missing, and a strict same-origin CSP.
  The main dashboard CSP allows `frame-src 'self'`.
- `freehive/webui.py` adds the **Hive 3D** nav tab (`#hive3d`), an iframe view with
  `allow="fullscreen; pointer-lock"` and `allowfullscreen`, deep links (`#hive3d/<project>`), an
  **Open 3D Hive view** button on the Projects list and a **3D view** button on each project page.
  Manual **Refresh** reloads the iframe.
- Static assets need no token, like the dashboard HTML. All `/api/*` routes stay token-protected.
- Vite `base` is `/hive3d/`, so built asset URLs work with or without a trailing slash.

## Layout

| File | Purpose |
| --- | --- |
| `src/model.js` | Pure API-to-scene mapping (states, zones, task priority, progress, rich task fields) |
| `src/internals.js` | Pure task-activity and pop-up view helpers (duration, activity lines, screen summary) |
| `src/office.js` | Workshop office shell, roof, decor and 20 desk computers with canvas screens |
| `src/demo.js` | Deterministic demo projects for `?demo=1` |
| `src/api.js` | Token storage, `/api/projects` fetch, task action POST helper and Project Console project commands |
| `src/layout.js` | Shared campus bounds, areas, landmark buildings, Workshop office and workstation layout, project console, floor heights, blockers and map hit-testing (pure) |
| `src/movement.js` | Pure Quake-style movement, jumping, auto bunny-hop, air strafing, sprint, slide, crouch camera and collision |
| `src/interactions.js` | Pure contextual agent dialogue, high-five count helpers and Project Console plan-button state |
| `src/mapview.js` | Full map and minimap 2D canvas renderer and inverse map click mapping |
| `src/world.js` | Three.js scene: zones, buildings, hub, Project Console terminal, Arrival Plaza, perimeter, workshop roof toggle, workers and desk behaviour, explore camera, emotes/bubbles, pick/aim, station raycasts, loop, disposal |
| `src/main.js` | Overlay UI: project select, legend, worker card, Project Console, agent computer pop-up, polling, explore/map/fullscreen controls, task actions |
| `src/style.css` | FreeHive dark theme, explore HUD, Project Console, computer pop-up, map overlay, minimap and responsive styles |
| `test/model.test.js` | Node unit tests for mapping, rich task fields and demo coverage |
| `test/internals.test.js` | Node unit tests for duration, activity lines, screen models and pop-up internals |
| `test/world.test.js` | Node unit tests for movement, collision, office doors/walls/desks, areas, console plan controls, map inverse and dialogue |
| `test/test_serving.py` | Python tests for `/hive3d` serving, CSP, 404, traversal and iframe permissions |
| `PLAN.md` | Full plan, phases, verification and risks |

## Notes

- Up to 20 workers are drawn per zone; extra workers are counted on the zone sign (`+N more`) and in the HUD. The Workshop has exactly 20 desk computers, one per visible working agent.
- Worker and task text comes from the API or LLM output and is inserted with `textContent` only.
- All geometry is procedural; there are no external assets, CDN files or network calls besides same-origin `/api/projects` routes (polling, task actions and Project Console commands).
- The production JS bundle is about 662 kB (180 kB gzip), mostly Three.js; CSS is about 21 kB (5 kB gzip).
- Headless browser checks used SwiftShader WebGL; Pointer Lock and Fullscreen API calls were exercised in Chromium from a user click.
