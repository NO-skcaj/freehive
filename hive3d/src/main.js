// Hive 3D overlay controller: data loading, project selection, overview and
// first-person explore mode, full campus map, agent interactions, fullscreen,
// polling and empty/auth/offline states.

import './style.css';
import { createHiveWorld } from './world.js';
import { buildWorldModel, ZONE_META, ZONE_ORDER, planColor } from './model.js';
import { DEMO_PAYLOAD } from './demo.js';
import { createProject, fetchProjects, getStoredToken, postProjectAction, runProjectCommand, storeToken } from './api.js';
import {
  AREA_META,
  AREA_ORDER,
  areaName,
  pickAreaAt,
} from './layout.js';
import { buildAgentLine, nextHighFiveCount, planControls } from './interactions.js';
import { buildInternals } from './internals.js';
import {
  FULL_MAP_SIZE,
  MINIMAP_SIZE,
  drawWorldMap,
  mapPointToWorld,
} from './mapview.js';

const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);
const tokenFromQuery = params.get('token');
if (tokenFromQuery) {
  storeToken(tokenFromQuery);
  params.delete('token');
  const rest = params.toString();
  history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
}
const frozenParam = params.get('t');
const parsedFrozen = frozenParam !== null && frozenParam !== '' ? Number(frozenParam) : NaN;
const frozenTime = Number.isFinite(parsedFrozen) ? parsedFrozen : null;
const demoMode = params.get('demo') === '1';
const wantExploreOnBoot = params.get('mode') === 'explore';
const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const HIGH_FIVE_KEY = 'fh_hive3d_highfives';

function loadHighFives() {
  try {
    const raw = JSON.parse(localStorage.getItem(HIGH_FIVE_KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
      const n = Number(value);
      if (Number.isFinite(n) && n > 0) out[key] = Math.floor(n);
    }
    return out;
  } catch (e) {
    return {};
  }
}

function saveHighFives(map) {
  try {
    localStorage.setItem(HIGH_FIVE_KEY, JSON.stringify(map));
  } catch (e) {
    // Storage can be blocked in private browsing modes.
  }
}

const S = {
  token: getStoredToken(),
  demo: demoMode,
  payload: demoMode ? DEMO_PAYLOAD : null,
  worldModel: { projects: [], selected: null },
  selectedProject: params.get('project') || null,
  selectedWorkerId: null,
  frozen: frozenTime !== null,
  inflight: false,
  timer: null,
  liveTimer: null,
  stopped: false,
  offline: false,
  mode: 'overview',
  locked: false,
  mapOpen: false,
  mapHover: null,
  consoleOpen: false,
  consoleBusy: false,
  consoleNote: '',
  aimedWorkerId: null,
  aimedConsole: false,
  aimedStation: null,
  computerStation: null,
  overlayOpen: false,
  pressed: new Set(),
  highFives: loadHighFives(),
  talkCounts: {},
  lines: {},
  lastKeys: { area: '', speed: '', chain: '' },
  lockErrorShown: false,
};

const legendRows = {};
const mapAreaEls = {};
const fullMapCanvas = $('full-map');
if (fullMapCanvas) {
  fullMapCanvas.width = FULL_MAP_SIZE.width;
  fullMapCanvas.height = FULL_MAP_SIZE.height;
}
const fullMapCtx = fullMapCanvas ? fullMapCanvas.getContext('2d') : null;
const minimapCanvas = $('minimap');
if (minimapCanvas) {
  minimapCanvas.width = MINIMAP_SIZE.width;
  minimapCanvas.height = MINIMAP_SIZE.height;
}
const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;
let world = null;

// -- small DOM helpers -------------------------------------------------------

function setPill(el, text, cls) {
  if (!el) return;
  el.textContent = text;
  el.className = 'pill' + (cls ? ' ' + cls : '');
}

function planPillClass(status) {
  if (status === 'succeeded') return 'ok';
  if (status === 'running') return 'info';
  if (status === 'failed') return 'bad';
  if (status === 'cancelled' || status === 'interrupted') return 'warn';
  return '';
}

function statePillClass(visual) {
  return { working: 'warn', pending: 'info', failed: 'bad', succeeded: 'ok', idle: 'purple' }[visual] || '';
}

function taskPillClass(raw) {
  return { succeeded: 'ok', running: 'info', pending: 'warn', failed: 'bad', skipped: 'warn' }[raw] || '';
}

function setConn(text, cls) {
  setPill($('conn-pill'), text, cls);
}

function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

function getWorker(id) {
  const scene = S.worldModel.selected;
  if (!scene || !id) return null;
  return scene.workers.find((item) => item.id === id) || null;
}

function workingAgents() {
  const scene = S.worldModel.selected;
  return scene && scene.zones && scene.zones.working ? scene.zones.working.workers : [];
}

function computerAgent(stationIndex) {
  if (typeof stationIndex !== 'number' || stationIndex < 0) return null;
  return workingAgents()[stationIndex] || null;
}

function showOverlay(title, text, actions, showTokenForm) {
  $('state-title').textContent = title;
  $('state-text').textContent = text;
  $('token-form').hidden = !showTokenForm;
  const box = $('state-actions');
  box.replaceChildren();
  for (const action of actions || []) {
    if (action.href) {
      const link = document.createElement('a');
      link.className = 'btn' + (action.primary ? ' primary' : '');
      link.href = action.href;
      link.textContent = action.label;
      if (action.top) link.target = '_top';
      box.appendChild(link);
    } else {
      const button = document.createElement('button');
      button.type = 'button';
      if (action.primary) button.className = 'primary';
      button.textContent = action.label;
      button.addEventListener('click', action.onClick);
      box.appendChild(button);
    }
  }
  $('state-overlay').hidden = false;
  S.overlayOpen = true;
  clearKeys();
  syncPause();
  updateExploreUi();
}

function hideOverlay() {
  if ($('state-overlay').hidden) return;
  $('state-overlay').hidden = true;
  S.overlayOpen = false;
  syncPause();
  updateExploreUi();
}

function showAuthOverlay() {
  S.stopped = true;
  if (S.timer) clearTimeout(S.timer);
  S.timer = null;
  setConn('sign-in needed', 'warn');
  showOverlay(
    'FreeHive token needed',
    'Hive 3D reads projects from your local FreeHive dashboard. Paste the web token to continue.',
    [],
    true,
  );
  const input = $('token-input');
  if (input) setTimeout(() => input.focus(), 30);
}

function showOfflineOverlay(err) {
  showOverlay(
    'Cannot reach FreeHive',
    (err && err.message ? err.message + ' ' : '') + 'Check that the FreeHive service and dashboard are running, then retry.',
    [
      { label: 'Retry', primary: true, onClick: () => { hideOverlay(); loadLive(); } },
      { label: 'View demo', href: '?demo=1' },
    ],
  );
}

function showEmptyOverlay() {
  showOverlay(
    'No projects yet',
    'Create a project in FreeHive Projects, then start a plan. Its agents will appear here as workers.',
    [
      { label: 'Open Projects', href: '/#projects', primary: true, top: true },
      { label: 'View demo', href: '?demo=1' },
    ],
  );
}

// -- toast for caught UI errors ----------------------------------------------

let toastTimer = null;
function showToast(message) {
  const el = $('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
}

// -- world boot --------------------------------------------------------------

try {
  world = createHiveWorld({
    canvas: $('scene'),
    reducedMotion,
    frozenTime,
    onSelect: (id, stationIndex) => {
      if (typeof stationIndex === 'number') openComputer(stationIndex);
      else selectWorker(id, false);
    },
    onAim: (id, consoleAimed, stationIndex) => {
      S.aimedWorkerId = id || null;
      S.aimedConsole = !!consoleAimed;
      S.aimedStation = typeof stationIndex === 'number' ? stationIndex : null;
      updateInteractPrompt();
      updateExploreUi();
    },
    onModeChange: (mode) => {
      S.mode = mode;
      if (mode === 'overview') {
        S.aimedWorkerId = null;
        S.aimedConsole = false;
        S.aimedStation = null;
        S.locked = false;
        document.body.classList.remove('speed-high');
        document.body.classList.remove('sliding');
      }
      updateExploreUi();
      syncModeUrl();
      if (mode === 'explore') {
        updateExploreHud(world.getMapState());
        drawMinimap();
      }
    },
    onLockChange: (locked) => {
      S.locked = !!locked;
      updateExploreUi();
    },
    onLockError: () => {
      S.locked = false;
      updateExploreUi();
      if (!S.lockErrorShown && S.mode === 'explore') {
        S.lockErrorShown = true;
        showToast('Mouse capture is not available here. Drag on the world to look around.');
      }
    },
    onExploreClick: (id, onConsole, stationIndex) => {
      if (id) openAgentInteraction(id);
      else if (typeof stationIndex === 'number') openComputer(stationIndex);
      else if (onConsole) openConsole();
    },
  });
} catch (err) {
  world = null;
  showOverlay(
    '3D view is unavailable',
    'This browser could not start WebGL. Use the classic Projects view to see project agents and tasks.',
    [
      { label: 'Open Projects', href: '/#projects', primary: true, top: true },
      { label: 'View demo', href: '?demo=1' },
    ],
  );
}

// -- legend ------------------------------------------------------------------

function buildLegendRows() {
  const box = $('legend-rows');
  box.replaceChildren();
  for (const zoneId of ZONE_ORDER) {
    const meta = ZONE_META[zoneId];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zone-row';
    btn.dataset.zone = zoneId;

    const dot = document.createElement('span');
    dot.className = 'zone-dot';
    dot.style.background = meta.color;
    dot.style.color = meta.color;

    const textBox = document.createElement('span');
    textBox.className = 'zone-text';
    const strong = document.createElement('strong');
    strong.textContent = meta.stateLabel;
    const small = document.createElement('small');
    small.textContent = meta.zoneName + ' · ' + meta.legendSub;
    textBox.append(strong, small);

    const counts = document.createElement('span');
    counts.className = 'zone-counts';
    const num = document.createElement('strong');
    num.textContent = '0 workers';
    const sub = document.createElement('small');
    sub.textContent = '0 tasks';
    counts.append(num, sub);

    btn.append(dot, textBox, counts);
    btn.addEventListener('click', () => {
      if (!world) return;
      world.focusZone(zoneId);
      for (const row of Object.values(legendRows)) row.btn.classList.toggle('active', row.btn === btn);
    });
    box.appendChild(btn);
    legendRows[zoneId] = { btn, num, sub };
  }
}

// -- map area list -----------------------------------------------------------

function buildMapAreas() {
  const box = $('map-areas');
  if (!box) return;
  box.replaceChildren();
  for (const areaId of AREA_ORDER) {
    const meta = AREA_META[areaId];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'map-area';
    btn.dataset.area = areaId;

    const dot = document.createElement('span');
    dot.className = 'zone-dot';
    dot.style.background = meta.color;
    dot.style.color = meta.color;

    const text = document.createElement('span');
    text.className = 'map-area-text';
    const name = document.createElement('strong');
    name.textContent = meta.name;
    const sub = document.createElement('small');
    sub.textContent = meta.desc;
    text.append(name, sub);

    const go = document.createElement('span');
    go.className = 'map-area-go';
    go.textContent = 'Focus';

    btn.append(dot, text, go);
    btn.addEventListener('click', () => chooseMapArea(areaId));
    btn.addEventListener('pointerenter', () => setMapHover(areaId));
    btn.addEventListener('pointerleave', () => setMapHover(null));
    box.appendChild(btn);
    mapAreaEls[areaId] = { btn, sub, go };
  }
}

function areaSubtitle(areaId, scene) {
  if (areaId === 'plaza') return 'Spawn point · start exploring on foot';
  if (areaId === 'hub') {
    if (!scene) return 'No project';
    const p = scene.progress;
    if (scene.planning) return 'Planning… · the orchestrator is writing tasks';
    const state = scene.planStatus ? 'Plan ' + scene.planStatus : 'No plan';
    return state + ' · ' + p.done + '/' + p.total + ' done';
  }
  const zone = scene && scene.zones ? scene.zones[areaId] : null;
  if (!zone) return '0 workers · 0 tasks';
  const w = zone.workers.length;
  const t = zone.taskCount;
  const suffix = areaId === 'working' ? ' · office computers' : '';
  return w + ' worker' + (w === 1 ? '' : 's') + ' · ' + t + ' task' + (t === 1 ? '' : 's') + suffix;
}

function updateMapAreaList(scene) {
  for (const areaId of AREA_ORDER) {
    const row = mapAreaEls[areaId];
    if (!row) continue;
    setText(row.sub, areaSubtitle(areaId, scene));
    setText(row.go, S.mode === 'explore' ? 'Walk' : 'Focus');
    row.btn.classList.toggle('hover', S.mapHover === areaId);
  }
  if ($('map-title')) {
    setText($('map-title'), 'Campus map' + (scene ? ' · ' + scene.name : ''));
  }
  if ($('map-sub')) {
    setText($('map-sub'), scene
      ? 'Seven areas plus campus buildings · click an area to ' + (S.mode === 'explore' ? 'walk there' : 'focus the camera there')
      : 'Seven areas plus campus buildings in the Hive 3D world.');
  }
  if ($('map-legend-note')) {
    setText($('map-legend-note'), S.mode === 'explore'
      ? 'Click an area on the map or in this list to teleport there. M or Esc closes this map.'
      : 'Click an area on the map or in this list to focus the camera there. M or Esc closes this map.');
  }
}

function setMapHover(areaId) {
  const next = areaId || null;
  if (next === S.mapHover) return;
  S.mapHover = next;
  for (const [id, row] of Object.entries(mapAreaEls)) row.btn.classList.toggle('hover', id === next);
  drawFullMap();
}

function mapAreaFromEvent(event) {
  if (!fullMapCanvas) return null;
  const rect = fullMapCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return null;
  const px = ((event.clientX - rect.left) / rect.width) * FULL_MAP_SIZE.width;
  const py = ((event.clientY - rect.top) / rect.height) * FULL_MAP_SIZE.height;
  const point = mapPointToWorld(px, py, FULL_MAP_SIZE.width, FULL_MAP_SIZE.height, false);
  return pickAreaAt(point.x, point.z);
}

function mapSnapshot() {
  const base = world ? world.getMapState() : null;
  if (base) return base;
  const scene = S.worldModel.selected;
  return {
    mode: S.mode,
    paused: false,
    pointerLocked: false,
    time: 0,
    player: { x: 0, z: 12.1, yaw: 0, speed: 0, onGround: true, bhop: 0, area: 'plaza' },
    workers: [],
    selectedId: S.selectedWorkerId,
    aimedId: S.aimedWorkerId,
    projectName: scene ? scene.name : '',
    projectColor: planColor(scene ? scene.planStatus : null),
  };
}

function drawFullMap() {
  if (!S.mapOpen || !fullMapCtx) return;
  drawWorldMap(fullMapCtx, FULL_MAP_SIZE.width, FULL_MAP_SIZE.height, mapSnapshot(), {
    compact: false,
    hoverArea: S.mapHover,
  });
}

function drawMinimap() {
  if (!minimapCtx || S.mode !== 'explore') return;
  drawWorldMap(minimapCtx, MINIMAP_SIZE.width, MINIMAP_SIZE.height, mapSnapshot(), {
    compact: true,
    hoverArea: null,
  });
}

function chooseMapArea(areaId) {
  if (!AREA_META[areaId]) return;
  const wasExplore = S.mode === 'explore';
  setMapOpen(false);
  S.mapHover = null;
  if (world) {
    world.travelToArea(areaId);
    if (wasExplore) world.requestLook();
  }
  if (S.mode !== 'explore') {
    for (const row of Object.values(legendRows)) {
      row.btn.classList.toggle('active', row.btn.dataset.zone === areaId);
    }
  }
  updateExploreUi();
  if (S.mode === 'explore') {
    updateExploreHud(world.getMapState());
    drawMinimap();
  }
}

function setMapOpen(open) {
  const next = !!open;
  if (S.mapOpen === next) return;
  if (next && S.computerStation !== null) closeComputer();
  if (next && S.selectedWorkerId) selectWorker(null, false);
  S.mapOpen = next;
  const overlay = $('map-overlay');
  if (overlay) overlay.hidden = !next;
  document.body.classList.toggle('map-open', next);
  if (next) {
    clearKeys();
    if (world) world.exitPointerLock();
    S.mapHover = null;
    updateMapAreaList(S.worldModel.selected);
    drawFullMap();
  } else {
    S.mapHover = null;
  }
  syncPause();
  updateExploreUi();
}

function toggleMap() {
  if (S.mapOpen) {
    setMapOpen(false);
    return;
  }
  setMapOpen(true);
  const close = $('map-close');
  if (close) close.focus();
}

// -- project console --------------------------------------------------------

function consoleLocked() {
  return S.demo || S.frozen;
}

function openConsole() {
  if (S.overlayOpen) return;
  setConsoleOpen(true);
}

function setConsoleOpen(open) {
  const next = !!open;
  if (S.consoleOpen === next) return;
  if (next) {
    if (S.computerStation !== null) closeComputer();
    if (S.mapOpen) setMapOpen(false);
    if (S.selectedWorkerId) selectWorker(null, false);
    if (world) world.exitPointerLock();
  }
  S.consoleOpen = next;
  const overlay = $('console-overlay');
  if (overlay) overlay.hidden = !next;
  document.body.classList.toggle('console-open', next);
  if (next) {
    clearKeys();
    const goalEl = $('console-goal');
    const feedbackEl = $('console-feedback');
    if (goalEl) goalEl.value = '';
    if (feedbackEl) feedbackEl.value = '';
    S.consoleNote = '';
    renderConsole();
    const close = $('console-close');
    if (close && typeof close.focus === 'function') close.focus();
  } else {
    S.consoleNote = '';
  }
  syncPause();
  updateExploreUi();
}

function toggleConsole() {
  if (S.overlayOpen) return;
  setConsoleOpen(!S.consoleOpen);
}

function renderConsole() {
  if (!$('console-overlay')) return;
  const scene = S.worldModel.selected;
  const locked = consoleLocked();
  const controls = planControls(scene);

  setText($('console-sub'), scene
    ? scene.name + ' · plan work, manage agents and create projects'
    : 'Plan work, manage agents and create projects.');

  const noteEl = $('console-note');
  if (noteEl) {
    let note = S.consoleNote;
    if (!note && S.consoleBusy) note = 'Working…';
    if (!note && locked) {
      note = S.demo
        ? 'Demo data: the Project Console is read-only. Open a live project to plan, create and manage.'
        : 'Frozen preview: the Project Console is read-only.';
    }
    if (!note && !scene && !S.demo) note = 'No project selected. Create one below or pick one in the top bar.';
    noteEl.textContent = note;
    noteEl.hidden = !note;
  }

  const stateEl = $('console-plan-state');
  if (stateEl) {
    stateEl.replaceChildren();
    if (!scene) {
      stateEl.textContent = 'No project selected.';
    } else {
      const p = scene.progress;
      const status = scene.planning ? 'planning…' : (scene.planStatus || 'no plan yet');
      const bits = [status];
      if (p.total > 0) bits.push(p.done + '/' + p.total + ' done');
      if (p.running) bits.push(p.running + ' running');
      if (p.pending) bits.push(p.pending + ' pending');
      if (p.failed) bits.push(p.failed + ' failed');
      stateEl.append('Plan: ' + bits.join(' · '));
      if (scene.planGoal) {
        const goal = document.createElement('div');
        goal.className = 'console-goal-now';
        goal.textContent = 'Current instructions: ' + scene.planGoal;
        stateEl.appendChild(goal);
      }
    }
  }

  const planBtn = $('console-plan-btn');
  if (planBtn) {
    planBtn.disabled = locked || !scene || controls.busy || S.consoleBusy;
    setText(planBtn, controls.busy ? (scene && scene.planning ? 'Planning…' : 'Plan running') : 'Plan & delegate');
  }
  const approveBtn = $('console-approve-btn');
  if (approveBtn) {
    approveBtn.hidden = !controls.canApprove;
    approveBtn.disabled = locked || controls.busy || S.consoleBusy;
  }
  const stopBtn = $('console-stop-btn');
  if (stopBtn) {
    stopBtn.hidden = !controls.canStop;
    stopBtn.disabled = locked || S.consoleBusy;
    setText(stopBtn, scene && scene.planning ? 'Stop planning' : 'Stop plan');
  }
  const reviseBtn = $('console-revise-btn');
  if (reviseBtn) reviseBtn.disabled = locked || !scene || !controls.canRevise || S.consoleBusy;
  const feedbackEl = $('console-feedback');
  if (feedbackEl) feedbackEl.disabled = locked || !scene || !controls.canRevise || S.consoleBusy;
  const goalEl = $('console-goal');
  if (goalEl) goalEl.disabled = locked || !scene || controls.busy || S.consoleBusy;

  const agentsEl = $('console-agents');
  const agentCount = $('console-agent-count');
  if (agentsEl) {
    agentsEl.replaceChildren();
    const workers = scene ? scene.workers : [];
    if (agentCount) setText(agentCount, '(' + workers.length + ')');
    if (!workers.length) {
      const empty = document.createElement('div');
      empty.className = 'small muted';
      empty.textContent = scene
        ? 'No project agents yet. They are added automatically when a plan needs them.'
        : 'No project selected.';
      agentsEl.appendChild(empty);
    }
    for (const worker of workers) {
      const row = document.createElement('div');
      row.className = 'agent-row';
      const meta = ZONE_META[worker.state];
      const dot = document.createElement('span');
      dot.className = 'zone-dot';
      dot.style.background = meta ? meta.color : '#8b9bb0';
      dot.style.color = meta ? meta.color : '#8b9bb0';
      const text = document.createElement('span');
      text.className = 'agent-text';
      const name = document.createElement('strong');
      name.textContent = worker.name;
      const sub = document.createElement('small');
      sub.textContent = worker.role + ' · ' + worker.agentType + ' · ' + worker.route;
      text.append(name, sub);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'danger-btn agent-remove';
      remove.textContent = 'Remove';
      remove.disabled = locked || S.consoleBusy;
      remove.setAttribute('aria-label', 'Remove agent ' + worker.name);
      remove.addEventListener('click', () => removeProjectAgent(worker.name));
      row.append(dot, text, remove);
      agentsEl.appendChild(row);
    }
  }

  for (const id of ['console-agent-name', 'console-agent-type', 'console-agent-role', 'console-agent-btn']) {
    const el = $(id);
    if (el) el.disabled = locked || !scene || S.consoleBusy;
  }
  for (const id of ['console-new-name', 'console-new-desc', 'console-create-btn']) {
    const el = $(id);
    if (el) el.disabled = locked || S.consoleBusy;
  }

  const info = $('console-project-info');
  if (info) {
    if (!scene) {
      info.textContent = 'No project selected.';
    } else {
      const bits = [];
      if (scene.directory) bits.push(scene.directory);
      bits.push('orchestrator ' + scene.orchestratorRoute);
      info.textContent = bits.join(' · ');
    }
  }
  const classic = $('console-classic');
  if (classic) classic.href = scene ? '/#projects/' + encodeURIComponent(scene.name) : '/#projects';
  const removeBtn = $('console-remove-btn');
  if (removeBtn) removeBtn.disabled = locked || !scene || S.consoleBusy;
}

async function reloadProjects() {
  if (!world || S.demo || S.frozen) return;
  let guard = 0;
  while (S.inflight && guard < 40) {
    await new Promise((resolve) => setTimeout(resolve, 50));
    guard += 1;
  }
  await loadLive();
}

async function runConsoleAction(label, fn) {
  if (consoleLocked() || S.consoleBusy) return;
  S.consoleBusy = true;
  S.consoleNote = label + '…';
  renderConsole();
  try {
    await fn();
    S.consoleNote = '';
    await reloadProjects();
    if (S.overlayOpen) setConsoleOpen(false);
  } catch (err) {
    S.consoleNote = '';
    if (err && err.unauthorized) {
      S.consoleBusy = false;
      setConsoleOpen(false);
      showAuthOverlay();
      return;
    }
    showToast(label + ' failed: ' + (err && err.message ? err.message : 'unknown error'));
  } finally {
    S.consoleBusy = false;
    if (S.consoleOpen) renderConsole();
  }
}

function consolePlan() {
  const scene = S.worldModel.selected;
  if (!scene || consoleLocked()) return;
  const input = $('console-goal');
  const goal = input ? input.value.trim() : '';
  if (!goal) {
    showToast('Enter instructions for the orchestrator first.');
    if (input) input.focus();
    return;
  }
  if (!window.confirm('Start planning for "' + scene.name + '"? The orchestrator will draft a plan for you to approve.')) return;
  runConsoleAction('Starting the orchestrator', async () => {
    await runProjectCommand(scene.name, 'plan', { goal }, S.token);
    if (input) input.value = '';
    showToast('Orchestrator started. Review the plan when it is ready, then approve it.');
  });
}

function consoleApprove() {
  const scene = S.worldModel.selected;
  if (!scene || consoleLocked()) return;
  if (!window.confirm('Approve the plan and start its tasks for "' + scene.name + '"?')) return;
  runConsoleAction('Approving plan', async () => {
    await runProjectCommand(scene.name, 'approve', {}, S.token);
    showToast('Plan approved. Tasks are starting…');
  });
}

function consoleStop() {
  const scene = S.worldModel.selected;
  if (!scene || consoleLocked()) return;
  if (!window.confirm('Stop the running plan for project "' + scene.name + '"?')) return;
  runConsoleAction('Stopping plan', async () => {
    await runProjectCommand(scene.name, 'cancelPlan', {}, S.token);
    showToast('Stopping plan…');
  });
}

function consoleRevise() {
  const scene = S.worldModel.selected;
  if (!scene || consoleLocked()) return;
  const input = $('console-feedback');
  const feedback = input ? input.value.trim() : '';
  if (!feedback) {
    showToast('Enter feedback for the plan first.');
    if (input) input.focus();
    return;
  }
  runConsoleAction('Revising plan', async () => {
    await runProjectCommand(scene.name, 'revise', { feedback }, S.token);
    if (input) input.value = '';
    showToast('The AI is revising the plan…');
  });
}

function consoleAddAgent() {
  const scene = S.worldModel.selected;
  if (!scene || consoleLocked()) return;
  const nameEl = $('console-agent-name');
  const typeEl = $('console-agent-type');
  const roleEl = $('console-agent-role');
  const name = nameEl ? nameEl.value.trim() : '';
  if (!name) {
    showToast('Enter an agent name.');
    if (nameEl) nameEl.focus();
    return;
  }
  const role = roleEl && roleEl.value.trim() ? roleEl.value.trim() : 'general';
  const agentType = typeEl ? typeEl.value : 'freehive';
  runConsoleAction('Adding agent', async () => {
    await runProjectCommand(scene.name, 'addAgent', { name, agent: agentType, role }, S.token);
    if (nameEl) nameEl.value = '';
    if (roleEl) roleEl.value = roleEl.defaultValue || 'general';
    showToast('Added project agent ' + name + '.');
  });
}

function removeProjectAgent(agentName) {
  const scene = S.worldModel.selected;
  if (!scene || !agentName || consoleLocked()) return;
  if (!window.confirm('Remove agent "' + agentName + '" from project "' + scene.name + '"?')) return;
  runConsoleAction('Removing agent', async () => {
    await runProjectCommand(scene.name, 'removeAgent', { name: agentName }, S.token);
    if (S.selectedWorkerId && S.selectedWorkerId.endsWith('::' + agentName)) S.selectedWorkerId = null;
    showToast('Removed project agent ' + agentName + '.');
  });
}

function consoleCreateProject() {
  if (consoleLocked()) return;
  const nameEl = $('console-new-name');
  const descEl = $('console-new-desc');
  const name = nameEl ? nameEl.value.trim() : '';
  if (!name) {
    showToast('Enter a project name.');
    if (nameEl) nameEl.focus();
    return;
  }
  const description = descEl ? descEl.value.trim() : '';
  if (!window.confirm('Create project "' + name + '"? It creates a project in the FreeHive projects root.')) return;
  const body = { name, orchestrator: 'freebuff' };
  if (description) body.description = description;
  runConsoleAction('Creating project', async () => {
    const res = await createProject(body, S.token);
    const created = res && res.name ? res.name : name;
    S.selectedProject = created;
    if (nameEl) nameEl.value = '';
    if (descEl) descEl.value = '';
    showToast('Created project ' + created + '.');
  });
}

function consoleRemoveProject() {
  const scene = S.worldModel.selected;
  if (!scene || consoleLocked()) return;
  if (!window.confirm('Remove project "' + scene.name + '"? Its folder and files are kept.')) return;
  const name = scene.name;
  runConsoleAction('Removing project', async () => {
    await runProjectCommand(name, 'removeProject', {}, S.token);
    if (S.selectedProject === name) S.selectedProject = null;
    if (S.selectedWorkerId) selectWorker(null, false);
    showToast('Removed project ' + name + '.');
  });
}

// -- agent computer pop-up --------------------------------------------------

function shortTime(iso) {
  const ms = Date.parse(iso || '');
  if (!Number.isFinite(ms)) return '';
  return new Date(ms).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

function setComputerList(el, items, emptyText) {
  if (!el) return;
  el.replaceChildren();
  const list = items || [];
  if (!list.length) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = emptyText;
    el.appendChild(li);
    return;
  }
  for (const item of list) {
    const li = document.createElement('li');
    if (typeof item === 'string') {
      li.textContent = item;
    } else {
      if (item.cls) li.className = item.cls;
      li.textContent = item.text;
      if (item.sub) {
        const small = document.createElement('small');
        small.className = 'muted';
        small.textContent = ' ' + item.sub;
        li.appendChild(small);
      }
    }
    el.appendChild(li);
  }
}

function setComputerMeta(info) {
  const dl = $('computer-meta');
  if (!dl) return;
  dl.replaceChildren();
  const add = (label, value) => {
    if (!value) return;
    const dt = document.createElement('dt');
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.textContent = value;
    dl.append(dt, dd);
  };
  add('Role', info.role);
  add('Agent type', info.agentType);
  add('Route', info.route);
  add('State', info.stateLabel);
  const t = info.task;
  if (t) {
    add('Task', t.id + (t.role ? ' · ' + t.role : ''));
    add('Status', t.statusLine);
    if (t.attempt > 0) {
      add('Attempt', String(t.attempt) + (t.retries > 0 ? ' · ' + t.retries + ' retr' + (t.retries === 1 ? 'y' : 'ies') : ''));
    }
    add('Started', shortTime(t.startedAt));
    add('Elapsed', t.elapsedLabel);
    add('Depends on', t.dependsOn.join(', '));
    add('File mode', t.readOnly ? (t.fileMode || 'read') + ' (read-only)' : t.fileMode);
  }
}

function renderComputer() {
  const overlay = $('computer-overlay');
  if (!overlay || S.computerStation === null) return;
  const stationIndex = S.computerStation;
  const scene = S.worldModel.selected;
  const agent = computerAgent(stationIndex);
  const dot = $('computer-dot');
  const title = $('computer-title');
  const sub = $('computer-sub');
  const statePill = $('computer-state');
  const note = $('computer-note');
  const body = $('computer-body');
  const label = 'Computer ' + (stationIndex + 1) + ' · Workshop office';

  if (!agent) {
    if (dot) {
      dot.style.background = '#4b7da3';
      dot.style.color = '#4b7da3';
    }
    setText(title, 'Open workstation');
    setText(sub, label + (scene ? ' · ' + scene.name : ''));
    setPill(statePill, 'free', '');
    if (note) {
      note.textContent = 'No agent is working at this computer right now. A computer lights up when a working agent takes the desk.';
      note.hidden = false;
    }
    if (body) body.hidden = true;
    return;
  }

  const info = buildInternals(agent, { now: Date.now() });
  const meta = ZONE_META[agent.state] || ZONE_META.working;
  if (dot) {
    dot.style.background = meta.color;
    dot.style.color = meta.color;
  }
  setText(title, info.agentName + "'s computer");
  setText(sub, label + (scene ? ' · ' + scene.name : ''));
  setPill(statePill, info.stateLabel, statePillClass(info.state));
  if (note) note.hidden = true;
  if (body) body.hidden = false;

  const taskEl = $('computer-task');
  const t = info.task;
  if (taskEl) {
    taskEl.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = t ? t.id + ' · ' + t.title : 'No task';
    const small = document.createElement('small');
    small.className = 'muted';
    small.textContent = t ? t.statusLine + (t.phase && !t.statusLine.includes(t.phase) ? ' · ' + t.phase : '') : 'Waiting for a task';
    taskEl.append(strong, small);
  }

  setComputerList($('computer-activity'), info.activity, 'No activity yet.');
  setComputerMeta(info);

  if (t) {
    const promptSection = $('computer-prompt-section');
    if (promptSection) promptSection.hidden = !t.prompt;
    setText($('computer-prompt'), t.prompt || '');
    setComputerList($('computer-requirements'), t.requirements, 'No requirements listed.');

    const verification = t.verification;
    const verified = verification && Array.isArray(verification.tests) ? verification.tests : [];
    const checks = t.tests.map((test, index) => {
      const result = verified[index] || verified.find((item) => item.name === test.name);
      const status = result ? (result.passed ? 'passed' : 'failed') : (test.type || 'check');
      return {
        text: test.name + (test.command ? ' — ' + test.command : ''),
        sub: '· ' + status,
        cls: result && !result.passed ? 'computer-bad' : '',
      };
    });
    if (verification && verification.error) {
      checks.push({ text: 'Verification error: ' + verification.error, cls: 'computer-bad' });
    }
    setComputerList($('computer-tests'), checks, 'No checks listed for this task.');

    const changed = t.changedFiles || [];
    const files = [];
    for (const file of t.files) {
      files.push({ text: file, sub: changed.includes(file) ? '· changed' : '· task file' });
    }
    for (const file of changed) {
      if (!t.files.includes(file)) files.push({ text: file, sub: '· changed' });
    }
    setComputerList($('computer-files'), files, 'No files listed for this task.');

    const outputSection = $('computer-output-section');
    if (outputSection) outputSection.hidden = !t.answer && t.rawStatus === 'running';
    let output = t.answer;
    if (!output) {
      if (t.rawStatus === 'running') output = 'The task is still running. Its output will appear here when the task finishes.';
      else if (t.rawStatus === 'pending') output = 'The task is queued. No output yet.';
      else output = 'No output stored for this task.';
    }
    setText($('computer-output'), output);

    const alertEl = $('computer-alert');
    if (alertEl) {
      const lines = [];
      if (t.error) lines.push('Error: ' + t.error);
      if (t.hint) lines.push('Hint: ' + t.hint);
      if (t.reviewFeedback) lines.push('Review feedback: ' + t.reviewFeedback);
      alertEl.textContent = lines.join('\n');
      alertEl.classList.toggle('bad', !!t.error);
      alertEl.hidden = lines.length === 0;
    }
  }

  const otherSection = $('computer-other-section');
  const otherItems = info.otherTasks.map((item) => item.id + ' · ' + item.title + ' (' + item.rawStatus + ')');
  if (otherSection) otherSection.hidden = otherItems.length === 0;
  setComputerList($('computer-other'), otherItems, 'No other tasks for this agent.');
}

function openComputer(stationIndex) {
  if (typeof stationIndex !== 'number' || stationIndex < 0) return;
  if (S.overlayOpen) return;
  clearKeys();
  if (S.mapOpen) setMapOpen(false);
  if (S.consoleOpen) setConsoleOpen(false);
  if (S.selectedWorkerId) selectWorker(null, false);
  S.computerStation = stationIndex;
  S.aimedWorkerId = null;
  S.aimedConsole = false;
  S.aimedStation = null;
  if (world) {
    world.setSelected(null);
    world.exitPointerLock();
  }
  const overlay = $('computer-overlay');
  if (overlay) overlay.hidden = false;
  document.body.classList.add('computer-open');
  renderComputer();
  syncPause();
  updateExploreUi();
  const close = $('computer-close');
  if (close && typeof close.focus === 'function') close.focus();
}

function closeComputer() {
  if (S.computerStation === null) return;
  S.computerStation = null;
  const overlay = $('computer-overlay');
  if (overlay) overlay.hidden = true;
  document.body.classList.remove('computer-open');
  syncPause();
  updateExploreUi();
}

// -- explore HUD and mode UI -------------------------------------------------

function updateExploreHud(state) {
  if (!state) return;
  const p = state.player;
  const area = areaName(p.area);
  const speed = p.speed.toFixed(1) + ' m/s';
  let chain;
  if (p.sliding) chain = 'slide';
  else if (p.sprinting) chain = 'sprint';
  else if (p.bhop > 0) chain = 'bhop ×' + p.bhop;
  else chain = p.onGround ? 'grounded' : 'airborne';
  if (S.lastKeys.area !== area) { S.lastKeys.area = area; setText($('hud-area'), area); }
  if (S.lastKeys.speed !== speed) { S.lastKeys.speed = speed; setText($('hud-speed'), speed); }
  if (S.lastKeys.chain !== chain) {
    S.lastKeys.chain = chain;
    setText($('hud-chain'), chain);
    const cell = $('hud-chain');
    cell.classList.toggle('hot', p.bhop > 0 || p.sprinting || p.sliding);
    cell.classList.toggle('sprint', p.sprinting);
    cell.classList.toggle('slide', !!p.sliding);
  }
  document.body.classList.toggle('speed-high', state.mode === 'explore' && (p.speed > 8.6 || p.sprinting));
  document.body.classList.toggle('sliding', state.mode === 'explore' && !!p.sliding);
}

function updateInteractPrompt() {
  const el = $('interact-prompt');
  if (!el) return;
  const worker = getWorker(S.aimedWorkerId);
  const stationAgent = S.aimedStation !== null ? computerAgent(S.aimedStation) : null;
  const blocked = S.mode !== 'explore' || S.selectedWorkerId || S.mapOpen || S.overlayOpen || S.consoleOpen || S.computerStation !== null;
  if (blocked || (!worker && !stationAgent && !S.aimedConsole)) {
    el.hidden = true;
    return;
  }
  el.replaceChildren();
  const kbd = document.createElement('kbd');
  kbd.textContent = 'E';
  const dot = document.createElement('span');
  dot.className = 'zone-dot';
  const text = document.createElement('span');
  if (worker) {
    const meta = ZONE_META[worker.state];
    dot.style.background = meta.color;
    dot.style.color = meta.color;
    text.append('Talk to ');
    const strong = document.createElement('strong');
    strong.textContent = worker.name;
    text.append(strong, ' · ' + meta.stateLabel);
  } else if (stationAgent) {
    const meta = ZONE_META[stationAgent.state];
    dot.style.background = meta.color;
    dot.style.color = meta.color;
    text.append('Open ');
    const strong = document.createElement('strong');
    strong.textContent = stationAgent.name + "'s computer";
    text.append(strong, ' · ' + meta.stateLabel);
  } else {
    dot.style.background = '#5fd8ff';
    dot.style.color = '#5fd8ff';
    text.append('Open ');
    const strong = document.createElement('strong');
    strong.textContent = 'Project Console';
    text.append(strong);
  }
  el.append(kbd, dot, text);
  el.hidden = false;
}

function updateExploreUi() {
  const exploring = S.mode === 'explore';
  const overlayOpen = !!(typeof S.overlayOpen === 'boolean' && S.overlayOpen);
  const cardOpen = !!S.selectedWorkerId && $('worker-card') && !$('worker-card').hidden;
  const consoleOpen = !!S.consoleOpen;
  const computerOpen = S.computerStation !== null;
  const hiddenBase = !exploring || S.mapOpen || overlayOpen || consoleOpen || computerOpen;

  document.body.classList.toggle('explore', exploring);
  document.body.classList.toggle('card-open', !!S.selectedWorkerId && cardOpen);
  document.body.classList.toggle('map-open', S.mapOpen);
  document.body.classList.toggle('console-open', consoleOpen);
  document.body.classList.toggle('computer-open', computerOpen);

  const btnExplore = $('btn-explore');
  if (btnExplore) {
    setText(btnExplore, exploring ? 'Overview' : 'Explore');
    btnExplore.title = exploring ? 'Return to the overview (V)' : 'Walk around in first person (V)';
    btnExplore.classList.toggle('primary', !exploring);
  }
  const btnMap = $('btn-map');
  if (btnMap) {
    setText(btnMap, S.mapOpen ? 'Close map' : 'Map');
    btnMap.title = S.mapOpen ? 'Close the map (M)' : 'Open the full campus map (M)';
  }
  const btnProjects = $('btn-projects');
  if (btnProjects) {
    setText(btnProjects, S.consoleOpen ? 'Close console' : 'Projects');
    btnProjects.title = S.consoleOpen ? 'Close the Project Console (P)' : 'Open the Project Console (P)';
    btnProjects.classList.toggle('primary', S.consoleOpen);
  }
  const btnReset = $('btn-reset');
  if (btnReset) {
    setText(btnReset, exploring ? 'Respawn' : 'Reset view');
    btnReset.title = exploring ? 'Return to Arrival Plaza' : 'Reset the camera';
  }

  const stats = $('explore-stats');
  if (stats) stats.hidden = hiddenBase || cardOpen;
  const crosshair = $('crosshair');
  if (crosshair) {
    crosshair.hidden = hiddenBase || cardOpen || !S.locked;
    crosshair.classList.toggle('aimed', !!S.aimedWorkerId || S.aimedStation !== null);
  }
  const lockPrompt = $('lock-prompt');
  if (lockPrompt) lockPrompt.hidden = hiddenBase || cardOpen || S.locked || S.frozen;
  const hint = $('explore-hint');
  if (hint) hint.hidden = hiddenBase || cardOpen;
  const minimap = $('minimap-card');
  if (minimap) minimap.hidden = !exploring || consoleOpen || computerOpen;

  updateInteractPrompt();

  const focusBtn = $('wc-focus');
  if (focusBtn) setText(focusBtn, exploring ? 'Walk to agent' : 'Focus worker');
  const closeHint = $('wc-close-hint');
  if (closeHint) {
    setText(closeHint, exploring
      ? 'Esc closes this card · click the world to look around'
      : 'Click empty ground to deselect');
  }
  if (!S.mapOpen) updateMapAreaList(S.worldModel.selected);
}

// -- HUD rendering -----------------------------------------------------------

function renderHud(scene) {
  const nameEl = $('project-name');
  if (!scene) {
    nameEl.textContent = 'No projects';
    $('project-desc').textContent = '';
    setPill($('plan-pill'), 'no projects', '');
    $('plan-meta').textContent = 'Create a project in FreeHive to populate the hive.';
    $('progress-bar').style.width = '0%';
    $('progress-bar').style.background = planColor(null);
    for (const zoneId of ZONE_ORDER) {
      legendRows[zoneId].num.textContent = '0 workers';
      legendRows[zoneId].sub.textContent = '0 tasks';
      legendRows[zoneId].btn.setAttribute('aria-label', 'Focus ' + ZONE_META[zoneId].zoneName);
    }
    $('unassigned').textContent = '';
    updateMapAreaList(null);
    return;
  }

  nameEl.textContent = scene.name;
  $('project-desc').textContent = scene.description || 'No description.';

  if (scene.planning) setPill($('plan-pill'), 'planning…', 'info');
  else if (scene.planStatus) setPill($('plan-pill'), scene.planStatus, planPillClass(scene.planStatus));
  else setPill($('plan-pill'), 'no plan', '');

  const p = scene.progress;
  const bits = [];
  if (scene.planning) bits.push('orchestrator is planning tasks');
  else if (p.total > 0) {
    if (p.running) bits.push(p.running + ' running');
    if (p.pending) bits.push(p.pending + ' pending');
    if (p.failed) bits.push(p.failed + ' failed');
    bits.push(p.done + '/' + p.total + ' done');
  } else if (scene.planError) bits.push('plan error: ' + scene.planError);
  else bits.push('no tasks yet — start a plan in FreeHive Projects');
  const orch = scene.orchestratorRoute || scene.orchestrator || 'freebuff';
  $('plan-meta').textContent = 'Orchestrator: ' + orch + ' · ' + bits.join(' · ');

  $('progress-bar').style.width = (p.total ? Math.round((p.done / p.total) * 100) : 0) + '%';
  $('progress-bar').style.background = planColor(scene.planStatus);

  for (const zoneId of ZONE_ORDER) {
    const meta = ZONE_META[zoneId];
    const zone = scene.zones[zoneId];
    const workerCount = zone.workers.length;
    const taskCount = zone.taskCount;
    const row = legendRows[zoneId];
    row.num.textContent = workerCount + ' worker' + (workerCount === 1 ? '' : 's');
    row.sub.textContent = taskCount + ' task' + (taskCount === 1 ? '' : 's');
    row.btn.setAttribute(
      'aria-label',
      'Focus ' + meta.zoneName + ': ' + workerCount + ' worker' + (workerCount === 1 ? '' : 's') + ', ' + taskCount + ' task' + (taskCount === 1 ? '' : 's'),
    );
  }

  const open = scene.unassignedTasks.length;
  $('unassigned').textContent = open
    ? open + ' open task' + (open === 1 ? '' : 's') + ' not assigned to a worker yet.'
    : '';
  updateMapAreaList(scene);
}

// -- worker card and interactions -------------------------------------------

function hideWorkerCard() {
  $('worker-card').hidden = true;
  document.body.classList.remove('card-open');
}

function renderWorkerCard() {
  const scene = S.worldModel.selected;
  const worker = scene && scene.workers.find((item) => item.id === S.selectedWorkerId);
  if (!worker) {
    hideWorkerCard();
    return;
  }
  const meta = ZONE_META[worker.state];
  $('wc-dot').style.background = meta.color;
  $('wc-dot').style.color = meta.color;
  $('wc-name').textContent = worker.name;
  setPill($('wc-state'), meta.stateLabel, statePillClass(worker.state));
  $('wc-route').textContent = worker.route || 'default provider';
  $('wc-role').textContent = worker.role || 'general';
  $('wc-agent').textContent = worker.agentType + ' agent';
  $('wc-place').textContent = meta.zoneName + (S.mode === 'explore' ? ' · walk over and say hi' : '');
  const primary = worker.primaryTask;
  $('wc-task').textContent = primary ? primary.title + ' (' + primary.rawStatus + ')' : 'No assigned task';

  const errorEl = $('wc-error');
  const errorText = primary && primary.error ? primary.error + (primary.hint ? ' ' + primary.hint : '') : '';
  if (errorText) {
    errorEl.textContent = errorText;
    errorEl.hidden = false;
  } else {
    errorEl.textContent = '';
    errorEl.hidden = true;
  }

  const list = $('wc-task-list');
  list.replaceChildren();
  const shown = worker.tasks.slice(0, 6);
  for (const task of shown) {
    const li = document.createElement('li');
    const pill = document.createElement('span');
    pill.className = 'pill ' + taskPillClass(task.rawStatus);
    pill.textContent = task.rawStatus;
    const title = document.createElement('span');
    title.textContent = task.title;
    li.append(pill, title);
    list.appendChild(li);
  }
  let more = '';
  if (worker.tasks.length > shown.length) more = '+' + (worker.tasks.length - shown.length) + ' more task(s)';
  else if (worker.tasks.length === 0) more = 'No tasks assigned to this agent yet.';
  $('wc-task-more').textContent = more;

  // Interaction speech, high-fives and live task actions.
  const saved = S.lines[worker.id];
  const line = saved && saved.state === worker.state ? saved.text : '';
  const speechEl = $('wc-speech');
  speechEl.textContent = line;
  speechEl.hidden = !line;
  const hintEl = $('wc-speech-hint');
  if (hintEl) hintEl.hidden = !!line;
  const hf = S.highFives[worker.id] || 0;
  $('wc-highfives').textContent = hf > 0 ? (hf === 1 ? '1 high-five' : hf + ' high-fives') : '';

  const retryBtn = $('wc-retry');
  const cancelBtn = $('wc-cancel');
  const noteEl = $('wc-action-note');
  retryBtn.hidden = true;
  cancelBtn.hidden = true;
  noteEl.textContent = '';
  if (primary) {
    if (S.demo) {
      noteEl.textContent = 'Demo data: talk, cheer and high-five work. Retry and cancel need a live project.';
    } else if (primary.rawStatus === 'failed' || primary.rawStatus === 'cancelled' || primary.rawStatus === 'skipped') {
      retryBtn.hidden = false;
      retryBtn.textContent = 'Retry ' + primary.id;
    } else if (primary.rawStatus === 'running' || primary.rawStatus === 'pending') {
      cancelBtn.hidden = false;
      cancelBtn.textContent = 'Cancel ' + primary.id;
    }
  }

  $('wc-focus').textContent = S.mode === 'explore' ? 'Walk to agent' : 'Focus worker';
  $('wc-close-hint').textContent = S.mode === 'explore'
    ? 'Esc closes this card · click the world to look around'
    : 'Click empty ground to deselect';

  $('worker-card').hidden = false;
  document.body.classList.add('card-open');
}

function selectWorker(id, focus) {
  const scene = S.worldModel.selected;
  const worker = scene && id ? scene.workers.find((item) => item.id === id) : null;
  if (!worker) {
    S.selectedWorkerId = null;
    if (world) world.setSelected(null);
    hideWorkerCard();
    syncPause();
    updateExploreUi();
    return;
  }
  S.selectedWorkerId = worker.id;
  if (world) world.setSelected(worker.id);
  renderWorkerCard();
  syncPause();
  updateExploreUi();
  if (focus && world) {
    if (S.mode === 'explore') world.approachWorker(worker.id);
    else world.focusWorker(worker.id);
  }
}

function speak(worker, kind, text) {
  S.lines[worker.id] = { text, state: worker.state };
  if (world) {
    const visual = kind === 'highfive' ? 'highfive' : kind === 'cheer' ? 'cheer' : 'talk';
    world.emoteWorker(worker.id, visual, text);
  }
  renderWorkerCard();
}

function interact(kind, workerId) {
  const worker = getWorker(workerId || S.selectedWorkerId);
  if (!worker) return;
  if (kind === 'highfive') {
    const next = nextHighFiveCount(S.highFives, worker.id);
    S.highFives = next.map;
    saveHighFives(S.highFives);
    S.talkCounts[worker.id] = (S.talkCounts[worker.id] || 0) + 1;
    const line = buildAgentLine(worker, 'highfive', { count: next.count, highFives: next.count });
    speak(worker, 'highfive', line);
    return;
  }
  if (kind === 'cheer' || kind === 'talk') {
    const count = (S.talkCounts[worker.id] || 0) + 1;
    S.talkCounts[worker.id] = count;
    const line = buildAgentLine(worker, kind, { count, highFives: S.highFives[worker.id] || 0 });
    speak(worker, kind, line);
  }
}

function openAgentInteraction(id) {
  const worker = getWorker(id);
  if (!worker) return;
  clearKeys();
  S.selectedWorkerId = worker.id;
  S.aimedWorkerId = null;
  if (world) {
    world.setSelected(worker.id);
    world.exitPointerLock();
  }
  syncPause();
  interact('talk', worker.id);
  updateExploreUi();
}

async function runTaskAction(action) {
  const scene = S.worldModel.selected;
  const worker = getWorker(S.selectedWorkerId);
  if (!scene || !worker || !worker.primaryTask || S.demo) return;
  const task = worker.primaryTask;
  const isRetry = action === 'retry';
  const verb = isRetry ? 'Restart' : 'Cancel';
  if (!window.confirm(verb + ' ' + task.id + ' ("' + task.title + '") for ' + worker.name + '?')) return;
  try {
    await postProjectAction(
      scene.name,
      isRetry ? 'restart' : 'cancel',
      isRetry ? { task: task.id, dependents: false } : { task: task.id },
      S.token,
    );
    const count = (S.talkCounts[worker.id] || 0) + 1;
    S.talkCounts[worker.id] = count;
    const line = buildAgentLine(worker, isRetry ? 'retry' : 'cancel', { count });
    speak(worker, isRetry ? 'cheer' : 'talk', line);
    showToast(verb === 'Restart' ? 'Restarting ' + task.id + '…' : 'Cancelling ' + task.id + '…');
    await loadLive();
    // Keep the confirmation bubble visible after the worker moves to its new zone.
    if (!S.overlayOpen) {
      const updated = getWorker(worker.id);
      if (updated) speak(updated, isRetry ? 'cheer' : 'talk', line);
    }
  } catch (err) {
    if (err && err.unauthorized) {
      showAuthOverlay();
      return;
    }
    showToast('Task action failed: ' + (err && err.message ? err.message : 'unknown error'));
  }
}

// -- explore key input -------------------------------------------------------

function refreshMoveInput() {
  if (!world) return;
  const p = S.pressed;
  const forward = (p.has('KeyW') || p.has('ArrowUp') ? 1 : 0) - (p.has('KeyS') || p.has('ArrowDown') ? 1 : 0);
  const right = (p.has('KeyD') || p.has('ArrowRight') ? 1 : 0) - (p.has('KeyA') || p.has('ArrowLeft') ? 1 : 0);
  const jump = p.has('Space');
  const sprint = p.has('ShiftLeft') || p.has('ShiftRight');
  const slide = p.has('ControlLeft') || p.has('ControlRight');
  const paused = !!S.selectedWorkerId || S.mapOpen || S.overlayOpen || S.consoleOpen || S.computerStation !== null;
  world.setInput(paused ? { forward: 0, right: 0, jump: false, sprint: false, slide: false } : { forward, right, jump, sprint, slide });
}

function clearKeys() {
  S.pressed.clear();
  refreshMoveInput();
}

function syncPause() {
  if (!world) return;
  const shouldPause = !!S.selectedWorkerId || S.mapOpen || S.overlayOpen || S.consoleOpen || S.computerStation !== null;
  world.setPaused(shouldPause);
  clearKeys();
}

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Space',
  'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
]);

function toggleExplore() {
  if (!world) return;
  if (S.overlayOpen) return;
  if (S.computerStation !== null) closeComputer();
  if (S.consoleOpen) setConsoleOpen(false);
  if (S.selectedWorkerId) selectWorker(null, false);
  if (S.mapOpen) setMapOpen(false);
  if (document.activeElement && typeof document.activeElement.blur === 'function') document.activeElement.blur();
  if (S.mode === 'explore') {
    world.exitExplore();
    return;
  }
  world.enterExplore();
  world.requestLook();
}

function onKeyDown(event) {
  if (isTypingTarget(event.target)) return;
  if (event.metaKey || event.altKey) return;
  const code = event.code;
  const isCtrlKey = code === 'ControlLeft' || code === 'ControlRight';
  // Ctrl is the slide key while exploring. Keep browser shortcuts such as
  // Ctrl+M and Ctrl+R working, and allow Ctrl plus movement keys in explore.
  if (event.ctrlKey && !isCtrlKey && !(S.mode === 'explore' && MOVE_KEYS.has(code))) return;

  if (code === 'Escape') {
    if (S.computerStation !== null) {
      closeComputer();
      return;
    }
    if (S.consoleOpen) {
      setConsoleOpen(false);
      return;
    }
    if (S.mapOpen) {
      setMapOpen(false);
      return;
    }
    if (S.selectedWorkerId) {
      selectWorker(null, false);
      return;
    }
    if (S.mode === 'explore' && S.locked) {
      if (world) world.exitPointerLock();
      return;
    }
    if (S.mode === 'explore' && !S.locked) {
      toggleExplore();
    }
    return;
  }
  if (code === 'KeyM') {
    if (event.repeat) return;
    event.preventDefault();
    toggleMap();
    return;
  }
  if (code === 'KeyV') {
    if (event.repeat) return;
    event.preventDefault();
    toggleExplore();
    return;
  }
  if (code === 'KeyF') {
    if (event.repeat) return;
    event.preventDefault();
    toggleFullscreen();
    return;
  }
  if (code === 'KeyP') {
    if (event.repeat) return;
    if (S.overlayOpen) return;
    event.preventDefault();
    toggleConsole();
    return;
  }
  if (S.mode !== 'explore') return;
  const paused = !!S.selectedWorkerId || S.mapOpen || S.overlayOpen || S.consoleOpen || S.computerStation !== null;
  if (paused) return;
  if (code === 'KeyE') {
    if (event.repeat) return;
    event.preventDefault();
    if (S.aimedWorkerId) openAgentInteraction(S.aimedWorkerId);
    else if (S.aimedStation !== null) openComputer(S.aimedStation);
    else if (S.aimedConsole) openConsole();
    return;
  }
  if (MOVE_KEYS.has(code)) {
    event.preventDefault();
    S.pressed.add(code);
    refreshMoveInput();
  }
}

function onKeyUp(event) {
  if (S.pressed.has(event.code)) {
    S.pressed.delete(event.code);
    refreshMoveInput();
  }
}

// -- fullscreen --------------------------------------------------------------

function isFullscreen() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}

function updateFullscreenUi() {
  const on = isFullscreen();
  const btn = $('btn-fullscreen');
  if (!btn) return;
  setText(btn, on ? 'Exit fullscreen' : 'Fullscreen');
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = on ? 'Leave fullscreen (F)' : 'Toggle fullscreen (F)';
}

async function toggleFullscreen() {
  const root = document.documentElement;
  try {
    if (isFullscreen()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else {
      const request = root.requestFullscreen || root.webkitRequestFullscreen;
      if (!request) {
        showToast('Fullscreen is not available in this browser.');
        return;
      }
      const result = request.call(root);
      if (result && typeof result.then === 'function') await result;
    }
  } catch (err) {
    showToast('Fullscreen was blocked: ' + (err && err.message ? err.message : 'not allowed here'));
  }
  updateFullscreenUi();
}

// -- data flow ---------------------------------------------------------------

function syncProjectUrl() {
  const next = new URLSearchParams(location.search);
  if (S.selectedProject) next.set('project', S.selectedProject);
  else next.delete('project');
  const query = next.toString();
  history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
}

function syncModeUrl() {
  const next = new URLSearchParams(location.search);
  if (S.mode === 'explore') next.set('mode', 'explore');
  else next.delete('mode');
  const query = next.toString();
  history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
}

function updateProjectSelect(list) {
  const select = $('project-select');
  const sig = JSON.stringify(list.map((item) => [item.name, item.planStatus]));
  if (select.dataset.sig !== sig) {
    select.replaceChildren();
    if (!list.length) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No projects';
      select.appendChild(opt);
    }
    for (const item of list) {
      const opt = document.createElement('option');
      opt.value = item.name;
      opt.textContent = item.name + ' · ' + (item.planStatus || 'no plan');
      select.appendChild(opt);
    }
    select.dataset.sig = sig;
  }
  select.disabled = list.length === 0;
  if (S.selectedProject && Array.from(select.options).some((opt) => opt.value === S.selectedProject)) {
    select.value = S.selectedProject;
  }
}

function applyData() {
  const model = buildWorldModel(S.payload, S.selectedProject);
  S.worldModel = model;
  if (model.selected) S.selectedProject = model.selected.name;
  else S.selectedProject = null;
  const previous = params.get('project') || '';
  if ((S.selectedProject || '') !== previous) syncProjectUrl();

  updateProjectSelect(model.projects);
  if (world) world.setProject(model.selected);

  if (S.selectedWorkerId) {
    const exists = model.selected && model.selected.workers.some((item) => item.id === S.selectedWorkerId);
    if (!exists) selectWorker(null, false);
    else renderWorkerCard();
  }
  renderHud(model.selected);
  if (S.computerStation !== null) renderComputer();
  if (S.mapOpen) drawFullMap();
  if (S.consoleOpen) {
    if (model.selected) renderConsole();
    else setConsoleOpen(false);
  }

  if (!model.selected) showEmptyOverlay();
  else hideOverlay();
  updateExploreUi();
}

function schedulePoll(ms) {
  if (S.timer) clearTimeout(S.timer);
  S.timer = null;
  if (S.stopped || S.demo || S.frozen) return;
  S.timer = setTimeout(async () => {
    S.timer = null;
    if (document.hidden) {
      schedulePoll(1500);
      return;
    }
    await loadLive();
  }, ms);
}

async function loadLive() {
  if (!world || S.demo || S.inflight) return;
  if (S.frozen) return;
  S.inflight = true;
  try {
    const payload = await fetchProjects(S.token);
    S.payload = payload;
    S.offline = false;
    setConn('live', 'ok');
    applyData();
    schedulePoll(2500);
  } catch (err) {
    if (err && err.unauthorized) {
      showAuthOverlay();
      return;
    }
    S.offline = true;
    setConn('offline · retrying', 'bad');
    if (!S.payload) showOfflineOverlay(err);
    schedulePoll(4000);
  } finally {
    S.inflight = false;
  }
}

// -- live map/HUD tick -------------------------------------------------------

function tickLive() {
  if (!world) return;
  if (S.mode === 'explore') {
    updateExploreHud(world.getMapState());
    drawMinimap();
  }
  if (S.mapOpen) drawFullMap();
}

// -- UI events ---------------------------------------------------------------

function bindUi() {
  $('project-select').addEventListener('change', () => {
    S.selectedProject = $('project-select').value || null;
    selectWorker(null, false);
    applyData();
  });
  $('btn-explore').addEventListener('click', toggleExplore);
  $('btn-map').addEventListener('click', toggleMap);
  $('btn-projects').addEventListener('click', toggleConsole);
  $('console-close').addEventListener('click', () => setConsoleOpen(false));
  $('console-overlay').addEventListener('click', (event) => {
    if (event.target === $('console-overlay')) setConsoleOpen(false);
  });
  $('computer-close').addEventListener('click', () => closeComputer());
  $('computer-overlay').addEventListener('click', (event) => {
    if (event.target === $('computer-overlay')) closeComputer();
  });
  $('console-plan-btn').addEventListener('click', consolePlan);
  $('console-approve-btn').addEventListener('click', consoleApprove);
  $('console-stop-btn').addEventListener('click', consoleStop);
  $('console-revise-btn').addEventListener('click', consoleRevise);
  $('console-agent-btn').addEventListener('click', consoleAddAgent);
  $('console-create-btn').addEventListener('click', consoleCreateProject);
  $('console-remove-btn').addEventListener('click', consoleRemoveProject);
  $('btn-fullscreen').addEventListener('click', toggleFullscreen);
  $('btn-minimap-map').addEventListener('click', toggleMap);
  $('map-close').addEventListener('click', () => setMapOpen(false));
  $('map-overlay').addEventListener('click', (event) => {
    if (event.target === $('map-overlay')) setMapOpen(false);
  });
  if (fullMapCanvas) {
    fullMapCanvas.addEventListener('mousemove', (event) => {
      const area = mapAreaFromEvent(event);
      setMapHover(area);
    });
    fullMapCanvas.addEventListener('mouseleave', () => setMapHover(null));
    fullMapCanvas.addEventListener('click', (event) => {
      const area = mapAreaFromEvent(event);
      if (area) chooseMapArea(area);
    });
  }
  $('btn-reset').addEventListener('click', () => {
    if (world) world.resetView();
    if (S.mode !== 'explore') {
      for (const row of Object.values(legendRows)) row.btn.classList.remove('active');
    } else if (S.selectedWorkerId) {
      selectWorker(null, false);
    }
  });
  $('btn-capture').addEventListener('click', () => {
    if (world) world.requestLook();
  });
  $('lock-prompt').addEventListener('click', (event) => {
    if (event.target === $('lock-prompt')) {
      if (world) world.requestLook();
    }
  });
  $('wc-close').addEventListener('click', () => selectWorker(null, false));
  $('wc-focus').addEventListener('click', () => {
    if (!S.selectedWorkerId || !world) return;
    if (S.mode === 'explore') world.approachWorker(S.selectedWorkerId);
    else world.focusWorker(S.selectedWorkerId);
  });
  $('wc-talk').addEventListener('click', () => interact('talk'));
  $('wc-cheer').addEventListener('click', () => interact('cheer'));
  $('wc-highfive').addEventListener('click', () => interact('highfive'));
  $('wc-retry').addEventListener('click', () => runTaskAction('retry'));
  $('wc-cancel').addEventListener('click', () => runTaskAction('cancel'));
  $('token-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const input = $('token-input');
    const value = input ? input.value.trim() : '';
    if (!value) return;
    S.token = value;
    storeToken(value);
    S.stopped = false;
    hideOverlay();
    loadLive();
  });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearKeys);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !S.demo && !S.frozen && !S.stopped && S.token && !S.timer && !S.inflight) {
      loadLive();
    }
  });
  document.addEventListener('fullscreenchange', updateFullscreenUi);
  document.addEventListener('webkitfullscreenchange', updateFullscreenUi);
  window.addEventListener('pagehide', () => {
    if (S.timer) clearTimeout(S.timer);
    if (S.liveTimer) clearInterval(S.liveTimer);
    if (world) world.dispose();
  });
}

function finishBootMode() {
  if (wantExploreOnBoot && world && !S.overlayOpen) {
    world.enterExplore();
    updateExploreUi();
  }
}

async function boot() {
  if (!world) return;
  buildLegendRows();
  buildMapAreas();
  bindUi();
  updateFullscreenUi();
  S.liveTimer = setInterval(tickLive, 100);
  if (S.demo) {
    S.stopped = true;
    setConn('demo data', 'purple');
    applyData();
    finishBootMode();
    updateExploreUi();
    window.__hive3dReady = true;
    return;
  }
  if (!S.token) {
    showAuthOverlay();
    return;
  }
  await loadLive();
  finishBootMode();
  if (S.frozen) window.__hive3dReady = true;
}

window.__hive3dVersion = '0.5.0';
window.__hive3dState = () => (world ? world.getMapState() : null);
boot().catch((err) => {
  showToast(err && err.message ? err.message : String(err));
  window.__hive3dReady = true;
});
