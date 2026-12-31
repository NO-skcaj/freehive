# Hive 3D — Full Plan

## 1. Goal

Create `hive3d/`, a separate project that shows FreeHive Projects as a live, interactive 3D campus.
Each project agent is a worker in an environment that matches its current state:

| Agent state | Environment | What the worker does |
| --- | --- | --- |
| Working (`running` task) | Workshop (amber) | Types at a laptop, sparks rise |
| Pending (`pending` task) | Waiting Lounge (blue) | Looks around, sways, waits |
| Failed (`failed`, `cancelled`, `skipped` task) | Repair Bay (red) | Slumps, red beacon blinks, smoke rises |
| Done (`succeeded` task) | Completion Garden (green) | Waves, bounces, confetti falls |
| Idle (agent with no task) | Standby Dock (violet) | Breathes, looks around |

If one agent has several tasks, its state follows this priority:
`running` > `failed` / `cancelled` / `skipped` > `pending` > `succeeded` > `idle`.

The project is built now and wired into the main FreeHive dashboard through a dedicated
`Hive 3D` tab and route (`#hive3d`), so it is useful immediately and easy to extend later.

## 2. Non-goals for v1

- No change to the project, plan, task or database model.
- Read-only visualization: cancel, retry and plan actions stay in the existing Projects UI.
- No external network requests, CDN files, binary model files or textures. All geometry is procedural.
- No accounts, cloud hosting or remote access.

## 3. Engine and tools

- **Three.js** (WebGL 3D engine, latest release) with vanilla ES modules.
- **Vite** for the production bundle (`hive3d/dist/`).
- **Node built-in test runner** (`node --test`) for pure state-mapping tests.
- **Python standard library** only on the FreeHive side.
- **Chosen skills loaded:** `threejs`, `threejs-animation`, `web3d-integration-patterns`.

Why Three.js: it runs inside the local FreeHive dashboard, needs no plugin or runtime, bundles into
local static files that work with the dashboard's same-origin content security policy, and makes
procedural workers and buildings easy to animate. A full desktop engine such as Godot would add a
large runtime and a separate export step for no gain here.

## 4. Data contract (existing FreeHive API)

`GET /api/projects` with header `X-FH-Token` returns `projects[]`. Each project has:

- `name`, `description`, `directory`, `orchestrator`, `model`, `exists`, `created_at`, `updated_at`
- `agents[]`: `name`, `agent` (`freehive`, `freebuff-tui`, `omp`, `amp`, `interpreter`), `role`, `provider`, `model`
- `plan`: `status`, `goal`, `summary`, `error`, `orchestrator`, `tasks[]`, `started_at`, `finished_at`, `elapsed_ms`
- `plan_status` (shortcut for `plan.status`)

Each plan task has:

- `id`, `title`, `prompt`, `role`, `status`
- `status` values: `pending`, `running`, `succeeded`, `failed`, `cancelled`, `skipped`
- `agent` (worker name), `agent_type`, `provider`, `model`, `depends_on`, `error`, `hint`, `retries`, `changed_files`, `attempt`

Special cases handled by the mapping:

- **Planning phase:** `plan.status == "running"` and `plan.tasks` is empty. The central hub shows "Planning…".
- **Open tasks:** a task whose `agent` is empty or not in `agents[]`. It is counted in the zone task
  count and reported in the UI, but does not create a worker. Created agents are personified, not raw tasks.
- **No plan / no agents:** hub and empty zones still render, with clear UI guidance.
- **Polling:** fetch every 2500 ms, pause while the tab is hidden, keep the last good data on transient errors.
- **Auth:** same-origin token from `localStorage["fh_token"]` (shared with the dashboard iframe),
  `?token=` query parameter, or a token prompt on 401.
- **Demo mode:** `?demo=1` uses built-in sample projects with all five states and needs no API or token.

## 5. Scene design

A dark, holographic diorama:

- **Five raised platforms** around a **central hub**: Workshop, Waiting Lounge, Completion Garden (back row),
  Repair Bay, Standby Dock (front row). Each has an LED edge, a zone-colored light, themed props and a sign
  that shows worker and task counts.
- **Central hub:** glowing pad, orbiting ring markers, floating crystal, light beam, project sign with
  name, plan status and progress. Hub color follows plan status (blue running, green succeeded, red failed,
  amber cancelled, slate none). The beam pulses while the orchestrator is planning.
- **Workers:** procedural robots built from shared geometries: two legs, torso, chest status panel, head,
  visor with bright eyes, hard hat, two arms, optional laptop, floor glow disc, selection ring, name tag
  sprite. Suit color comes from a hash of the agent name; status colors come from the state.
- **Movement:** a worker glides from its old place to its new zone slot when its state changes, and turns
  to face where it walks. Initial load walks workers out from the hub.
- **Overflow:** up to 20 workers per zone are drawn; the sign shows `+N more`. HUD counts always show all.
- **Performance:** pixel ratio capped at 2, shared geometries, one shadow-casting light, per-zone point
  lights, CPU particle sprites only for active workers, `setAnimationLoop`, `dispose()` on unload.
- **Accessibility:** zone buttons are real buttons, worker card is readable text, `Escape` closes the card,
  `prefers-reduced-motion` slows or removes bouncing, particles, blinking and camera easing.

## 6. Interaction

- Drag to orbit, scroll to zoom, right-drag to pan (OrbitControls with damping and limits).
- Hover a worker: pointer cursor. Click a worker: highlights it and opens a detail card with role, agent
  type, route, environment, current task, error text and all assigned tasks. "Focus worker" moves the camera.
- Click a legend row: flies the camera to that zone and highlights the row.
- Top bar: project selector, connection pill (`connecting`, `live`, `demo`, `offline`), Reset view, Classic view.
- URL options: `?project=<name>` deep link, `?demo=1` sample data, `?token=<token>` bootstrap.
- Empty, unauthorized, offline and WebGL-unavailable states show a clear centered card with actions.
- Worker and task text comes from the API or LLM output and is always inserted with `textContent`, never `innerHTML`.

## 7. FreeHive server and dashboard integration

### `freehive/web.py`

- Serve `hive3d/dist/` at `/hive3d` and `/hive3d/<asset>` from `GET` before API routing.
- Build directory: `FH_HIVE3D_DIR` override, else `<repo>/hive3d/dist`.
- Safe path jail (`realpath` + `commonpath`), fixed content-type table, `Cache-Control: no-store`.
- Missing or unbuilt folder: HTTP 503 with message and a build hint.
- 3D page CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'self'`.
- Main dashboard CSP: add `frame-src 'self'` so the dashboard can embed `/hive3d/`.
- Static assets need no token, same as the dashboard page. All `/api/*` routes stay token-protected.

### `freehive/webui.py`

- New nav link `Hive 3D` (`#hive3d`) and route handler `renderHive3d(key)`.
- `#hive3d` embeds `<iframe src="/hive3d/">` full width with a short explanation and "Open in new tab" link.
- `#hive3d/<project>` passes `?project=<project>` to deep-link the selected project.
- "Open 3D hive view" button on the Projects list; "3D view" button on a project detail page.
- Manual Refresh reloads the iframe. The iframe reads the shared same-origin token from `localStorage`.
- Vite `base` is `/hive3d/` so assets resolve with or without a trailing slash.

### Build output

- `.gitignore` re-includes `hive3d/dist/` so the prebuilt dashboard feature works without a Node build step.

## 8. Project layout

```
hive3d/
  PLAN.md              this plan
  README.md            run, test, build and integration notes
  package.json         three + vite, scripts: dev, build, test
  vite.config.js       base /hive3d/, outDir dist, dev proxy for /api
  index.html           overlay UI markup
  src/main.js          boot, polling, UI state, selection, empty/auth/offline states
  src/api.js           token storage and GET /api/projects with error flags
  src/model.js         pure mapping: API data -> zones, workers, states, progress
  src/demo.js          deterministic demo projects covering every state
  src/world.js         Three.js scene, zones, hub, workers, camera, raycasting, loop, disposal
  src/style.css        overlay UI in the FreeHive dark palette
  test/model.test.js   node --test unit tests for the mapping and demo data
  test/test_serving.py unittest for /hive3d static serving, CSP and path traversal
  dist/                Vite production bundle served by FreeHive
```

## 9. Ordered phases and steps

- [x] **Phase 0 — Plan and skills**
  - [x] Write this plan.
  - [x] Install and load Three.js, Three.js animation and 3D integration skills.
- [x] **Phase 1 — Mapping and tests**
  - [x] Create `hive3d` package and Vite config.
  - [x] Implement pure state, zone, task and progress mapping in `src/model.js`.
  - [x] Add deterministic demo projects for all five states, planning and open tasks.
  - [x] Write and pass `node --test` mapping tests.
- [x] **Phase 2 — 3D world**
  - [x] Build the five themed zones, props, signs, central hub and lighting.
  - [x] Build procedural animated workers with per-state poses, particles and name tags.
  - [x] Add walk-to-zone movement, overflow handling, selection ring, camera focus and raycasting.
  - [x] Add disposal, reduced motion and frozen-frame mode (`?t=N`).
- [x] **Phase 3 — Overlay UI**
  - [x] Add top bar, project selector, legend with live counts, plan progress and worker detail card.
  - [x] Add token prompt, empty, offline, demo and WebGL-unavailable states.
  - [x] Add polling with visibility pause and URL project sync.
- [x] **Phase 4 — Build and verify**
  - [x] Run `npm test`.
  - [x] Run `npm run build`.
  - [x] Check the demo frame in a browser (no console errors, not blank).
- [x] **Phase 5 — FreeHive integration**
  - [x] Serve `/hive3d/` assets from `freehive/web.py` with CSP and path safety.
  - [x] Add `Hive 3D` tab, route, iframe and project buttons in `freehive/webui.py`.
  - [x] Re-include `hive3d/dist/` in `.gitignore`.
  - [x] Run Python compile and serving tests.
- [x] **Phase 6 — Documentation**
  - [x] Write `hive3d/README.md`.
  - [x] Mark plan steps complete.

## 10. Verification

1. `npm test` in `hive3d/` checks state priority, all status mappings, zone counts, planning mode,
   unassigned tasks, project fallback and demo coverage.
2. `npm run build` produces `dist/index.html` plus local JS/CSS assets.
3. `python3 -m py_compile freehive/web.py freehive/webui.py` checks syntax.
4. `python3 -m unittest discover -s hive3d/test -p "test_serving.py"` checks `/hive3d` HTML, asset
   content types, CSP, 404 and encoded path traversal.
5. Demo frozen frame `/hive3d/?demo=1&t=1.5` is opened in headless Chrome to check WebGL startup and console.
6. Full FreeHive end-to-end suite is not run for this change; the dashboard addition is additive.

## 11. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| WebGL missing or disabled | Catch renderer creation, show a card with a link to the classic Projects tab |
| CSP blocks the 3D app | Vite emits external same-origin scripts; no inline scripts, no CDN, no eval |
| Token not shared with iframe | Same-origin `localStorage`; standalone `?token=` and token prompt as fallbacks |
| Large agent counts | 20 visible workers per zone, overflow in sign and HUD, all counts accurate |
| Polling load on service | 2.5 s interval, one request per poll, paused when hidden, no requests in demo/frozen mode |
| Worker names or task text inject HTML | DOM APIs with `textContent` only |
| GPU memory growth | Shared geometries, explicit disposal of geometries, materials and textures on unload |
| Dist folder stale after edits | README build step; server returns 503 with hint if dist is missing |

## 12. Exploration, map, Quake movement, interactions and fullscreen plan (v0.2)

### Goal

Turn the diorama into an explorable world. A visitor can walk the campus in first person, use
Quake-style movement (ground acceleration, air strafing, auto bunny-hop), open a full map of every
area, interact with agents in the world, and go fullscreen.

- Keep the existing overview mode as the default for the dashboard tab.
- No new backend routes, no new dependencies, no external assets or network calls.
- Keep FreeHive changes additive; only the iframe permissions and help text in `freehive/webui.py` change.

### Skills used

- `threejs` - vanilla Three.js r180 scene, first-person camera and raycasting.
- `threejs-animation` - frame-rate independent motion, damped camera/FOV changes, disposal of new textures.
- `web3d-integration-patterns` - layer split between data model, layout, movement, map drawing and UI overlay.

### Design

1. **World layout (`src/layout.js`)**
   - Shared constants for walkable bounds, hub, Arrival Plaza spawn, blockers and area metadata.
   - Areas: Project Hub, Workshop, Waiting Lounge, Repair Bay, Completion Garden, Standby Dock, Arrival Plaza.
   - `floorHeightAt`, `areaAt`, `pickAreaAt` are pure helpers so movement, map and tests share them.
2. **World additions (`src/world.js`)**
   - Arrival Plaza: raised pad, glowing rings, floor label, pylons and light at the south gate.
   - Perimeter rails and corner pylons that show the walkable edge.
   - Path from Project Hub to Arrival Plaza.
3. **Quake movement (`src/movement.js`)**
   - Ground friction, ground acceleration, jump impulse, gravity, step-up and snap-down.
   - Air acceleration with the Quake air-strafe cap so strafing while turning gains speed.
   - Hold Space to bunny-hop on landing; speed cap 16 m/s; sub-stepped simulation for stability.
   - Circle-vs-box and circle-vs-circle blockers for zone prop strips and the hub core; bounds clamp.
   - Pure module with Node tests for acceleration, friction, jump, auto-bhop, air strafing, cap and collision.
4. **Explore mode and camera (`src/world.js`, `src/main.js`)**
   - Topbar **Explore** toggle (`V`): saves the overview camera, switches to first person, FOV 74 with a speed kick.
   - WASD/arrow keys move, mouse look with Pointer Lock, drag-look fallback, Space hops, Esc unlocks then leaves.
   - Crosshair, area/speed/bhop HUD, "click to look around" prompt, Respawn button replaces Reset view.
   - `?mode=explore` deep link starts in explore mode without forcing pointer lock.
5. **Full map and minimap (`src/mapview.js`, `src/mapdata` helpers in `layout.js`)**
   - Full map overlay (`M`) drawn on a 2D canvas: all seven areas, paths, project hub,
     every visible worker dot (colored by state), player arrow with view cone, bounds and legend.
   - Click an area on the map or in the area list to travel there (walk-to spot in explore, camera focus in overview).
   - Live count list for every area; map updates while open.
   - Minimap in the bottom-right corner during explore mode, same drawing code.
6. **Agent interactions (`src/interactions.js`, `src/world.js`, `src/main.js`, `src/api.js`)**
   - Aim at a worker within reach in explore mode: highlight ring, crosshair state and `E` prompt.
   - `E` or click opens the agent card and starts a conversation; workers turn to face the visitor and show a speech bubble.
   - Local interactions: Talk (context line), Cheer, High-five (locally saved count) with robot emotes and confetti.
   - Live task actions: Retry for failed/cancelled/skipped tasks, Cancel for pending/running tasks; demo mode disables them.
   - Worker card adds speech line, high-five count and task action controls; "Walk to agent" button in explore.
7. **Fullscreen (`src/main.js`, `src/style.css`, `freehive/webui.py`)**
   - Topbar Fullscreen button and `F` key call `requestFullscreen` / `exitFullscreen`; label follows fullscreen state.
   - Dashboard iframe gets `allowfullscreen` and `allow="fullscreen; pointer-lock"`.
8. **Documentation**
   - Update `README.md` controls, URL options, map, interaction and fullscreen notes.
   - Mark plan items complete with verification notes.

### File plan

```
hive3d/src/layout.js        bounds, hub, plaza, areas, floor height, blockers, area hit-test
hive3d/src/movement.js      pure Quake-style player movement and collision
hive3d/src/interactions.js  pure contextual agent dialogue and high-five storage keys
hive3d/src/mapview.js       full map and minimap canvas renderer
hive3d/src/world.js         plaza/bounds, explore camera, worker emotes/bubbles, map state API
hive3d/src/main.js          mode/pointer-lock UI, map overlay, interaction card/actions, fullscreen
hive3d/src/api.js           task restart/cancel POST helper
hive3d/src/style.css        explore HUD, crosshair, map overlay, minimap, card additions
hive3d/index.html           explore/map/fullscreen buttons, map overlay, explore HUD, card controls
hive3d/test/world.test.js         movement, collision, area, map and dialogue checks
hive3d/README.md / PLAN.md        controls and completion notes
freehive/webui.py           iframe allowfullscreen + allow="fullscreen; pointer-lock"
```

### Ordered steps

- [x] **Phase 1 - Plan and layout**
  - [x] Write this plan.
  - [x] Add `layout.js` with bounds, areas, floor heights, blockers and map hit-testing.
- [x] **Phase 2 - Quake movement**
  - [x] Implement `movement.js` and unit tests; tune air strafing and auto bunny-hop.
- [x] **Phase 3 - World and explore mode**
  - [x] Add Arrival Plaza, perimeter rails, hub-to-plaza path.
  - [x] Add first-person mode, pointer lock, drag-look fallback, HUD stats and camera FOV kick.
- [x] **Phase 4 - Map**
  - [x] Build full map overlay and live minimap with all areas, workers and player.
  - [x] Wire area click travel in explore and overview.
- [x] **Phase 5 - Agent interactions**
  - [x] Add contextual dialogue, high-five persistence, emotes, bubbles, aim prompt and `E` interaction.
  - [x] Add real retry/cancel task actions for live mode.
- [x] **Phase 6 - Fullscreen and integration**
  - [x] Add fullscreen button and key; update iframe permissions in `freehive/webui.py`.
- [x] **Phase 7 - Build and verify**
  - [x] Run Node tests, Vite build, Python compile and serving tests.
  - [x] Check overview, explore movement, map, interaction, fullscreen and live action paths in headless Chromium.
  - [x] Update README and mark plan complete.

### Verification

1. `npm test` covers mapping plus movement/collision/area tests.
2. `npm run build` produces a new `dist/` bundle.
3. Python compile and serving tests still pass, including the iframe permissions.
4. Headless Chromium with software WebGL: overview screenshot, explore screenshot, keyboard walk + bhop +
   air strafe movement, pointer lock, map overlay and travel, agent talk/cheer/high-five, fullscreen toggle,
   no console or page errors.

## 13. Completion notes (2026-12-30)

- Installed skills: `threejs`, `threejs-animation`, `web3d-integration-patterns`.
- `npm test`: 9 tests pass. `npm run build`: bundle built (`dist/index.html`, JS 566 kB / 148 kB gzip, CSS 8.6 kB).
- Python: `freehive/web.py` and `freehive/webui.py` compile; 5 serving tests pass (index, assets, CSP, 404, traversal, missing build 503, dashboard hook, token-protected API).
- Headless Chromium with SwiftShader WebGL: demo overview, worker card, zone fly-to, project switch, empty project, frozen deep link, token prompt, 401 prompt, `?token=` bootstrap and live polling (2 calls, header `X-FH-Token`) all ran without console or page errors.
- Not run: full FreeHive `tests/test_e2e.py` suite and a live dashboard session against a real FreeHive service.

## 14. Completion notes for v0.2 (2026-12-30)

- Added `layout.js`, `movement.js`, `interactions.js`, `mapview.js`, `test/world.test.js` and the v0.2 `world.js` / `main.js` / `index.html` / `style.css` / `api.js` updates. `freehive/webui.py` now gives the iframe `allow="fullscreen; pointer-lock"` and `allowfullscreen`; serving tests assert both.
- Movement tuning: run speed 6.4 m/s, jump 7 m/s, gravity 21 m/s², horizontal cap 16 m/s, air wish cap 0.6, player radius 0.36 m, eye height 1.68 m. Holding Space + forward from standstill requires 6.3 m/s ground speed (about 98% of run speed) before the auto-hop fires, so standstill bhop does not stall below run speed; run-first air strafing exceeds run speed (headless test reached 6.68 m/s in a short hop).
- World: Arrival Plaza spawn at `(0, 12.1)`, campus bounds `x ±14.4 / z -12.6..14.8`, hub-to-plaza path, perimeter rails and pylons. Name tags and speech bubbles scale down at close range in explore mode, and the player slides around robot bodies (min centre distance 0.94 m in the headless walk-into check).
- Map: full map (`M`) with all seven areas, worker dots, player arrow/cone, legend and clickable area list; live minimap in explore. Canvas drawing was verified in headless Chromium at 1440×900 and 1024×720; compact minimap labels use short area names and counts. Map travel auto-captures the mouse in explore mode.
- Interactions: aim ring/crosshair/`E` prompt, card speech, Talk/Cheer/High-five emotes and confetti, persisted `fh_hive3d_highfives` counts. Live task actions were verified against a local mock server with token auth: Retry posted `{"task":"task_b","dependents":false}` to `/api/projects/live-proj/tasks/restart`, the worker moved from Failed to Pending, Cancel then posted `{"task":"task_b"}` to `/tasks/cancel`; both used the `X-FH-Token` header and kept their confirmation line in the card after reload. Demo hides both buttons.
- Verification: `npm test` passes 22/22 (mapping + movement/collision/areas/map/dialogue); `npm run build` succeeds (JS about 608 kB / 163 kB gzip, CSS about 16 kB / 4 kB gzip); `python3 -m py_compile freehive/web.py freehive/webui.py` passes; 5 Python serving tests pass.
- Headless Chromium (SwiftShader WebGL) checks passed with no page errors: overview and explore screenshots; W walk at 6.4 m/s; mouse look; pointer lock capture, Escape release and re-capture; standstill W+Space auto-hop at 6.35–6.39 m/s; run-first air strafe at 6.68 m/s; walk-into-worker collision; full map + travel; agent aim, card, Talk/Cheer/High-five and localStorage persistence; Walk to agent; fullscreen on/off via button with label and `aria-pressed` sync; overview exit and `V` re-entry; live auth prompt, token form, `?token=` deep link (stripped from URL), empty live project, retry/cancel actions, 401 re-auth; frozen `?demo=1&mode=explore&t=1.5` (time fixed, W does not move, map opens, lock prompt hidden) and frozen overview. All browser requests stayed same-origin.
- Known limits: pointer lock and fullscreen were verified in headless Chromium, not in a real dashboard iframe session; the full FreeHive end-to-end suite was not run. Frozen previews do not offer task actions against the API.

## 15. Bigger world, buildings, agent behaviour, sprint and slide (v0.3, 2026-12-31)

### Goal

Make the campus a larger, more fun place to explore: a significantly bigger map, landmark buildings,
better robot models, agent roaming behaviours, and Shift sprint plus Ctrl slide.

### Changes

1. **Layout (`src/layout.js`, `src/model.js`)**
   - Campus bounds grow from about 29 m × 27 m to 60 m × 58 m (`x ±30`, `z -27..31`).
   - Zones grow to 11.2 m × 7.2 m and spread around the hub; Arrival Plaza moves to `(0, 25.2)` with radius 3.6 m and spawn `(0, 26.2)`.
   - New `BUILDINGS` list: Data Vault, Observatory, Power Station, Crew Quarters, Supply Hangar and two gate towers. Every building is a solid box blocker added to `BLOCKERS`; tests check bounds, overlap and blockers.
2. **Buildings and zone props (`src/world.js`)**
   - `buildLandmarks` builds distinct procedural facades: window grids, doors with awnings, roof trim, vault cooling units, observatory dome and moving telescope, power station cooling stacks, crew roof garden, hangar door and gate arch with a `HIVE 3D` sign.
   - Zone prop layouts scale to the larger platforms (longer desks with four monitors and a moving robot arm, more benches/chairs, tool stands and tyre stack, four garden trees and more flowers, extra crates and a charging ring).
   - Environment expands: larger ground, grid, star field, fog range, sun shadow box (2048 map) and overview camera; focus cameras and orbit limits adjust to the new bounds.
3. **Robot models (`src/world.js`)**
   - Workers now have jointed legs (thigh, shin, foot with knee bend), pelvis, shoulder pads, two-segment arms with hands, neck, ear caps, backpack with a glowing strip, swaying antenna and blinking eyes.
   - State accessories: laptop while working, drink cup while pending, bandage while failed, party hat when done, headphones when idle.
4. **Agent behaviour (`src/world.js`)**
   - Each worker stays near its home slot and roaming waypoints inside the front of its zone. State-based speed, pause and radius: working 1.75 m/s small radius, pending 1.55 m/s pacing, failed 1.05 m/s tinkering, succeeded 2.2 m/s celebrating, idle 1.3 m/s roaming.
   - Workers pause and face the player within 4.6 m in explore mode; they stop roaming while the UI is paused (card, map, overlay) and snap to slots in frozen previews. Deterministic per-worker seeded RNG.
5. **Sprint and slide (`src/movement.js`, `src/main.js`, `src/style.css`)**
   - Shift sprints at 9.8 m/s with a wider FOV. Ctrl starts a slide when moving on the ground at 4.2 m/s or more: boost to `min(14.5, max(speed * 1.32, speed + 1.2))`, low slide friction, gentle steering, 0.85 s duration, end on jump, low speed, release after 0.12 s, or leaving the ground; 0.3 s cooldown.
   - Camera eye height drops 0.72 m and rolls slightly while sliding; HUD Move cell shows `sprint` / `slide` / bunny-hop chain; Ctrl shortcuts do not block browser commands and Ctrl + movement keys work in explore.
6. **Map and UI (`src/mapview.js`, `index.html`, `src/main.js`)**
   - Full map and minimap draw building footprints and labels; compact labels scale to the bigger map. Updated lock prompt, explore hint, map subtitle and HUD label.
   - README and version string (`window.__hive3dVersion = '0.3.0'`) updated.

### Verification

- `npm test`: 26/26 pass (added campus size/building/blocker, sprint speed and slide behaviour tests).
- `npm run build`: succeeds (JS about 623 kB / 168 kB gzip, CSS about 16 kB / 4 kB gzip).
- Headless Chromium (SwiftShader WebGL), demo project:
  - Overview shows the larger campus, all seven areas and landmark buildings; 6 of 9 workers moved over 3.6 s.
  - Explore: Shift + W reaches 9.8 m/s and HUD shows `sprint`; Ctrl while sprinting starts a slide (10.3 m/s sampled after 0.28 s, crouch 1.0, HUD `slide`), ends by itself and the camera returns; slide starts only with speed and jump cancels it (Node tests).
  - Workers roamed in explore mode (3 moved over 5.1 simulated seconds); map opens with 7 area rows and buildings; travel to Workshop aims at bolt; pointer lock and Escape release work; no console or page errors.
  - Screenshots reviewed in `.inspect/v3-*.png`: overview, sprint, slide, map, workshop, turned view, plaza gate.
- Not run: full FreeHive end-to-end suite or a real dashboard iframe session.

## 16. Project Console: Projects system inside Hive 3D (v0.4, 2026-12-31)

### Goal

Let players interact with the FreeHive Projects system from Hive 3D: plan work, review and approve
plans, revise a plan, stop a plan, add or remove agents, create projects and remove projects, both
from the topbar and from a walk-up console in the hub.

### Changes

1. **Project API client (`src/api.js`)**
   - Shared `apiRequest` helper; `createProject` posts `POST /api/projects`.
   - `runProjectCommand` maps commands to existing routes: `plan`, `plan/approve`, `plan/cancel`,
     `plan/revise`, `agents` (POST and DELETE), and project DELETE. All send `X-FH-Token`.
   - No backend routes were added.
2. **In-world Project Console (`src/layout.js`, `src/world.js`)**
   - `PROJECT_CONSOLE` sits on the hub pad at `(1.9, 2.05)` and is a solid box blocker.
   - Procedural terminal: base, metal trim, tilted canvas screen, glowing key row, label sprite and
     pulsing cyan light. A centre-screen aim check plus a close-range cone fallback sets
     `aimedConsole`; workers still take aim priority.
   - `onAim` now passes `(workerId, consoleAimed)`; explore clicks pass the console flag to
     `onExploreClick`; `getMapState()` reports `aimedConsole` and the console position.
3. **Console panel (`index.html`, `src/style.css`, `src/main.js`)**
   - Topbar **Projects** button, `P` key and `E` at the hub terminal open the panel. `Esc`, `P`, the
     close button or an outside click close it. The world pauses while it is open.
   - Sections: Plan (state, instructions, Plan & delegate, Approve, Stop, Revise), Agents (list with
     Remove, add form), New project, and Selected project (info, Open in Projects, Remove project).
   - Every live action asks for confirmation, shows a progress note, refreshes `/api/projects` and
     handles offline/401 errors. Demo and frozen previews render the panel read-only.
4. **Plan controls helper (`src/interactions.js`)**
   - `planControls(scene)` is a pure helper that decides `busy`, `canPlan`, `canApprove`,
     `canRevise` and `canStop` from plan status and task count.
5. **Tests and docs (`test/world.test.js`, `README.md`, `package.json`)**
   - Two new Node tests cover the console blocker placement and the plan control states.
   - Version is `0.4.0`; README documents the console actions, controls and routes.

### Verification

- `npm test`: 28/28 pass (26 existing plus 2 console tests).
- `npm run build`: succeeds (JS about 635 kB / 171 kB gzip, CSS about 18.7 kB / 4.6 kB gzip).
- Headless Chromium (SwiftShader WebGL), demo mode: Projects button opens the read-only panel;
  Escape and `P` close it; hub map travel lands 3.26 m from the console; crosshair aim shows
  `E Open Project Console`; `E` opens the panel, pauses the world and hides the HUD; Escape resumes.
- Headless Chromium against a local mock API with token auth: Stop plan, Create project, Plan &
  delegate, Revise plan, Approve plan, Add agent, Remove agent and Remove project posted or deleted
  the expected routes, bodies and `X-FH-Token` header; the panel refreshed after each action, the new
  project was selected, and removing it left the console showing the remaining project. No console
  or page errors, and no requests outside the origin.
- Screenshots reviewed in `.inspect/v4-console-demo.png`, `v4-console-live.png`, `v4-console-aim.png`
  and `v4-console-explore.png`.
- Not run: the full FreeHive end-to-end suite, the real service, or a real dashboard iframe session;
  live actions were verified against the mock API only.

## 17. Walk-in Workshop office and agent computer pop-up (v0.5, 2026-12-31)

### Goal

Make the Workshop an office building the player can walk into, put every working agent at a desk
computer whose screen shows what that agent is doing, and open a pop-up with the agent's task
internals, instructions and current work when the player clicks the computer.

### Changes

1. **Office layout (`src/layout.js`)**
   - `WORKSHOP_BUILDING` is a 13.2 m × 12 m room around the working zone centered at (-15.6, -14.4),
     with a 2.4 m front door at the zone walk-to spot.
   - `WORKSTATION_COUNT = 20` and `WORKSTATIONS` place 8 north, 6 west and 6 east desks with desk,
     monitor and standing agent positions; each agent faces its monitor.
   - The old `props-working` blocker is replaced by five wall blockers (south wall split by the
     door), 20 desk blockers and the office floor height/area coverage.
2. **Office building and computer screens (`src/office.js`, `src/world.js`)**
   - Procedural office: foundation, interior floor, full north/west/east walls, south facade with low
     walls, tall windows, door posts and fascia, side windows, baseboards, rug, whiteboard, plant,
     water cooler, entrance steps, two warm interior lights, roof with ceiling light panels and
     rooftop units. The roof is hidden in overview and shown in explore so the overview stays a
     cutaway.
   - 20 desks with monitors, keyboards and chairs. Each monitor has a 512 × 320 canvas texture
     screen drawn from `computerScreenModel` (agent, task id/title, status/phase, activity lines,
     route; free desks show `Workstation free`). Screens redraw only when the task signature changes.
   - Working agents are assigned to desks in `setProject` order, stand at their station facing the
     monitor, do not roam, and hide the old hand laptop. They turn to the player within 4.6 m and
     return to the desk yaw afterwards.
   - Direct aim and picking raycast assigned monitor groups; floating name-tag sprites are excluded
     from the direct aim ray. Overview clicks prefer the computer when the ray hits a working agent
     and its monitor. Callbacks now pass the station index: `onAim(id, console, station)`,
     `onSelect(id, station)`, `onExploreClick(id, console, station)`. `getMapState()` adds
     `aimedStation` and the 20 station records.
3. **Task internals (`src/model.js`, `src/internals.js`)**
   - `taskView` now exposes `prompt`, `answer`, `files`, `fileMode`, `readOnly`, `requirements`,
     normalized `tests`, `phase`, `attempt`, `provider`, `model`, `agentType`, `startedAt`,
     `finishedAt`, `elapsedMs`, `changedFilesList`, `verification`, `reviewFeedback`, `testFailures`
     and `testRestarts`. `changedFiles` stays a numeric count.
   - New pure `src/internals.js`: `formatDuration`, `taskElapsedMs`, `taskStatusLine`, `activeFiles`,
     `agentActivityLines`, `buildInternals`, `computerScreenModel`. Activity lines are derived only
     from stored task fields; no hidden reasoning is claimed.
   - Demo working tasks carry prompts, requirements, checks, phases, changed files and relative
     start times so demo screens and pop-ups show realistic internals.
4. **Computer pop-up (`index.html`, `src/style.css`, `src/main.js`)**
   - `#computer-overlay` shows the agent, computer number, project, state pill, working-on card,
     current activity, agent/route metadata, task instructions, requirements, checks with
     verification status, task and changed files, latest output, error/hint/review feedback and the
     agent's other tasks. Free stations show an open-workstation message.
   - Opening from overview click, explore click or `E` pauses the world, exits pointer lock and hides
     the HUD. `Esc`, the close button or a click outside closes it and resumes. `applyData()`
     re-renders an open pop-up on live polls. Map, Project Console, card selection and mode toggles
     close the pop-up first.
5. **Map, tests and docs (`src/mapview.js`, tests, `README.md`, `package.json`)**
   - The map draws the Workshop office footprint and omits the old working prop strip.
   - New tests: office walls/door walk-in, 20 workstations/blockers/floor/area coverage, rich task
     fields, internals/activity helpers. The old prop-strip walk test now uses the pending zone.
   - Version is `0.5.0`; README documents the office, screens, pop-up, task fields and controls.

### Verification

- `npm test`: 35/35 pass.
- `npm run build`: succeeds (JS about 662 kB / 180 kB gzip, CSS about 21 kB / 5 kB gzip).
- Headless Chromium (SwiftShader WebGL), demo mode:
  - Overview: 20 stations, atlas and bolt assigned to desks 0 and 1. Clicking a projected monitor in
    overview opens `bolt's computer`.
  - Explore: map travel lands in the Workshop doorway on the office floor; walking through the door
    reaches the office interior; working agents stay at their desks; aiming at bolt's monitor shows
    `E Open bolt's computer`; a locked mouse click opens the pop-up and `E` reopens it after
    re-capturing the mouse.
  - Pop-up content checked: title, computer label, state pill, task id/title/status/phase/attempt,
    activity lines, prompt, requirements, checks with command, files, route metadata, hidden output
    while running, pause/HUD/minimap state and Escape resume.
  - Screenshots reviewed in `.inspect/v5-office-overview.png`, `v5-office-door.png`,
    `v5-office-inside.png`, `v5-office-aim.png`, `v5-computer-popup.png`.
- Headless Chromium against the local mock API with token auth: live project places its one working
  agent at desk 0; explore aim and `E` open `atlas's computer` with the live task `task_a · Build
  console`, activity line, prompt and pause state; Escape closes it. Screenshots
  `v5-office-live-overview.png`, `v5-computer-live.png`. No console or page errors.
- Not run: the real FreeHive service with live agents, the full FreeHive end-to-end suite or a real
  dashboard iframe session; live data was verified against the mock API only. No true chain-of-thought
  or live model stream exists in `/api/projects`, so the pop-up shows stored task fields only.
