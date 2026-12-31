'use strict';

/* ---------- plumbing ---------- */

const TOKEN = new URLSearchParams(location.search).get('t') || '';
const withToken = (p) => (!TOKEN ? p : p + (p.includes('?') ? '&' : '?') + 't=' + TOKEN);

async function api(path, opts = {}) {
  const res = await fetch(withToken('/api' + path), {
    ...opts,
    headers: {
      'content-type': 'application/json',
      ...(TOKEN ? { 'x-sc-token': TOKEN } : {}),
      ...(opts.headers || {}),
    },
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(text || res.statusText);
  }
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

const $ = (sel) => document.querySelector(sel);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const S = {
  projects: [],
  agents: [],
  sessions: [],
  selected: localStorage.getItem('sc.project') || null,
  items: [],       // issues of the selected project
  issuesFile: '',
  activeCol: null,  // the issue status shown on the right
  dragging: null,   // the issue object currently being dragged
  pickItem: null,   // issue waiting for the user to click a session in the sidebar
  pickPrevStatus: null, // status to restore if the pick is cancelled
  pickMoved: false, // did arming the pick move the issue to doing
  openPaths: new Set(),
  activeTerm: null,
  plans: [],
  planPath: null,
  settings: {},
  orchDrafts: [],
  orchRun: null,
  orchHistory: [],
  orchProject: null,
  orchPickPlan: false,
  orchSplitAgent: localStorage.getItem('sc.orchSplitAgent') || '',
  agentMetrics: null,
  agentMetricsUpdatedAt: null,
  agentMetricsError: null,
  agentMetricsLoading: false,
  follow: null,
  queue: null,
  systemStats: null,
  systemStatsUpdatedAt: null,
  systemStatsError: null,
  systemStatsLoading: false,
  preview: {}, // projectId -> { url, frame, loaded }
};

/* ---------- terminals ---------- */

const host = $('#term-host');
const emptyMsg = $('#term-empty');
const terms = new Map(); // name -> { el, term, fit, ws, label, tab }

const THEME = {
  background: '#0b0f14',
  foreground: '#c9d4e0',
  cursor: '#57c7ff',
  selectionBackground: '#264f6b',
  black: '#0b0f14', red: '#f87171', green: '#4ade80', yellow: '#fbbf24',
  blue: '#60a5fa', magenta: '#c084fc', cyan: '#57c7ff', white: '#c9d4e0',
  brightBlack: '#5b6b7d', brightRed: '#fca5a5', brightGreen: '#86efac',
  brightYellow: '#fde68a', brightBlue: '#93c5fd', brightMagenta: '#d8b4fe',
  brightCyan: '#7dd3fc', brightWhite: '#e6edf6',
};

function wsUrl(name) {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return withToken(`${proto}//${location.host}/ws/term/${encodeURIComponent(name)}`);
}

function attachTerminal(name, label) {
  let t = terms.get(name);
  if (t) return activateTerm(name);

  if (emptyMsg) emptyMsg.style.display = 'none';

  const pane = el('div', 'term-pane');
  host.appendChild(pane);

  const term = new Terminal({
    // Nerd Fonts first (good box-drawing), then stock monospace fallbacks.
    fontFamily: '"JetBrainsMono Nerd Font", "FiraCode Nerd Font", "MesloLGS NF", "MesloLGS Nerd Font Mono", "FantasqueSansM Nerd Font Mono", "DejaVu Sans Mono", "Noto Sans Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    fontSize: Number(localStorage.getItem('sc.termFontSize')) || 13,
    // lineHeight must stay 1 so box-drawing lines connect vertically (TUI borders).
    lineHeight: 1,
    letterSpacing: 0,
    cursorBlink: true,
    scrollback: 5000,
    theme: THEME,
  });
  const fit = new FitAddon.FitAddon();
  term.loadAddon(fit);
  term.open(pane);
  // xterm sets autocorrect/autocapitalize/spellcheck, but not autocomplete —
  // on mobile Chrome the suggestion bar re-inserts text into the helper
  // textarea and every keystroke lands twice. Disable all of it, and
  // re-apply on every focus in case xterm resets them.
  const hardenTextarea = () => {
    const ta = term.textarea;
    if (!ta) return;
    ta.setAttribute('autocomplete', 'off');
    ta.setAttribute('autocorrect', 'off');
    ta.setAttribute('autocapitalize', 'off');
    ta.setAttribute('spellcheck', 'false');
    ta.setAttribute('inputmode', 'verbatim');
    ta.setAttribute('enterkeyhint', 'enter');
    ta.setAttribute('aria-hidden', 'true');
  };
  hardenTextarea();
  pane.addEventListener('focusin', hardenTextarea);

  const tab = el('div', 'term-tab');
  const dot = el('span', 'dot idle');
  tab.append(dot, el('span', '', label || name), el('span', 'x', '×'));
  tab.title = name;
  $('#term-tabs').appendChild(tab);

  const sess = S.sessions.find((s) => s.name === name);
  t = { el: pane, term, fit, ws: null, label: label || name, tab, dot, name, projectId: sess ? sess.projectId : S.selected };
  terms.set(name, t);

  // Watch the pane itself, not #term-host: fit() resizes the xterm
  // viewport inside the pane, which would re-fire a host observer and
  // loop. Only refit when the pane's pixel box actually changed.
  let lastW = 0;
  let lastH = 0;
  let fitTimer = 0;
  new ResizeObserver((entries) => {
    const r = entries[0].borderBoxSize?.[0] || entries[0].contentRect;
    const w = Math.round(r.inlineSize);
    const h = Math.round(r.blockSize);
    if (w === lastW && h === lastH) return;
    lastW = w;
    lastH = h;
    clearTimeout(fitTimer);
    fitTimer = setTimeout(() => resizeTerm(t), 40);
  }).observe(pane);

  tab.addEventListener('click', (e) => {
    if (e.target.classList.contains('x')) {
      e.stopPropagation();
      closeTerminal(name);
    } else activateTerm(name);
  });

  connect(t);
  attachTouchScroll(t);
  activateTerm(name);
}

// Touch drags on mobile need to become wheel events when the terminal has
// mouse reporting enabled (tmux's mouse mode). In that mode xterm.js skips its
// built-in touch scroll handler, so we translate the swipe into the same wheel
// events a desktop mouse would send.
function attachTouchScroll(t) {
  const el = t.el;
  let active = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let lastY = 0;
  let accum = 0;

  el.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) {
      active = false;
      return;
    }
    const touch = e.touches[0];
    active = true;
    moved = false;
    accum = 0;
    startX = touch.clientX;
    startY = touch.clientY;
    lastY = touch.clientY;
  }, { passive: true });

  el.addEventListener('touchmove', (e) => {
    if (!active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = Math.abs(touch.clientX - startX);
    const dy = touch.clientY - startY;
    if (!moved) {
      if (Math.abs(dy) < 6 || Math.abs(dy) < dx) return;
      moved = true;
    }
    // Let xterm's own touch handling work when mouse reporting is off.
    if (!t.term.element || !t.term.element.classList.contains('enable-mouse-events')) return;
    e.preventDefault();
    accum += lastY - touch.clientY;
    lastY = touch.clientY;
    const STEP = 14;
    while (Math.abs(accum) >= STEP) {
      const dir = accum > 0 ? 1 : -1;
      accum -= dir * STEP;
      t.term.element.dispatchEvent(new WheelEvent('wheel', {
        deltaY: dir * 100,
        deltaMode: 0,
        clientX: touch.clientX,
        clientY: touch.clientY,
        bubbles: true,
        cancelable: true,
      }));
    }
  }, { passive: false });

  const end = () => {
    active = false;
    moved = false;
    accum = 0;
  };
  el.addEventListener('touchend', end, { passive: true });
  el.addEventListener('touchcancel', end, { passive: true });
}

function connect(t) {
  const ws = new WebSocket(wsUrl(t.name));
  ws.binaryType = 'arraybuffer';
  t.ws = ws;

  // Answer terminal color queries so TUIs (e.g. Freebuff) pick a theme that
  // matches our dark background instead of assuming a light terminal.
  if (t.term.parser && t.term.parser.registerOscHandler) {
    const reply = (code, rgb) => {
      if (t.ws && t.ws.readyState === 1) t.ws.send(`\u001b]${code};${rgb}\u0007`);
    };
    t.term.parser.registerOscHandler(10, (data) => {
      if (data === '?') reply(10, 'rgb:dcdc/e7e7/f4f4');
      return true;
    });
    t.term.parser.registerOscHandler(11, (data) => {
      if (data === '?') reply(11, 'rgb:0808/0c0c/1212');
      return true;
    });
  }

  ws.onopen = () => {
    t.term.clear();
    resizeTerm(t);
    sendSize(t); // always tell tmux the real size; fit() may not fire onResize
    focusTerm(t);
  };
  ws.onmessage = (ev) => {
    const msg = typeof ev.data === 'string' ? ev.data : new TextDecoder().decode(ev.data);
    if (msg.charCodeAt(0) === 0) {
      try {
        const c = JSON.parse(msg.slice(1));
        if (c.error) t.term.write(`\r\n\x1b[31m${c.error}\x1b[0m\r\n`);
        if (c.detached) t.term.write('\r\n\x1b[90m[detached — the tmux session is still running]\x1b[0m\r\n');
      } catch { /* ignore */ }
      return;
    }
    t.term.write(msg);
  };
  ws.onclose = () => {
    t.dot.className = 'dot exited';
    t.term.write('\r\n\x1b[90m[connection closed]\x1b[0m\r\n');
  };
  ws.onerror = () => t.term.write('\r\n\x1b[31m[connection error]\x1b[0m\r\n');

  // Mobile IMEs (Gboard et al.) fire xterm's input/composition paths twice
  // for one keystroke: the text lands, then the same text again. Drop a
  // burst that repeats the previous payload verbatim within 120ms.
  let lastSent = null;
  let lastSentAt = 0;
  t.term.onData((d) => {
    const now = Date.now();
    if (d === lastSent && now - lastSentAt < 120) return;
    lastSent = d;
    lastSentAt = now;
    if (ws.readyState === 1) ws.send(d);
  });
  t.term.onResize(() => sendSize(t));
  t.term.attachCustomKeyEventHandler((ev) => stickyKey(t, ev));
}

/* ---------- sticky modifiers ----------
 * Browsers swallow Ctrl+T, Ctrl+W, Ctrl+N … before the page ever sees them.
 * Normal typing is untouched: keys go straight through. The corner buttons are
 * a one-shot hold — arm Ctrl, press one key, and the latch clears itself. So
 * tmux's Ctrl-b then % is just: click Ctrl, press b, press %.
 */
const STICK = { ctrl: false, alt: false, shift: false };

function updateModButtons() {
  for (const [id, key] of [['#mod-ctrl', 'ctrl'], ['#mod-alt', 'alt'], ['#mod-shift', 'shift']]) {
    const b = $(id);
    if (!b) continue;
    b.classList.toggle('active', STICK[key]);
    b.setAttribute('aria-pressed', String(STICK[key]));
  }
}

function clearStick() {
  STICK.ctrl = STICK.alt = STICK.shift = false;
  updateModButtons();
}

/** Turn a plain keydown into the byte sequence the stuck modifier implies,
 *  then always release the latch (any key press clears the buttons). */
function stickyKey(t, ev) {
  if (ev.type !== 'keydown') return true;
  if (!STICK.ctrl && !STICK.alt && !STICK.shift) return true; // normal pass-through

  const key = ev.key;
  let seq = '';

  if (key.length === 1) {
    if (STICK.ctrl) {
      const c = key.toUpperCase().charCodeAt(0);
      if (c >= 64 && c <= 95) seq = String.fromCharCode(c - 64); // @A.._ → NUL..US
      else if (c === 32) seq = '\u0000';
      else seq = key;
    } else {
      seq = STICK.shift ? key.toUpperCase() : key;
    }
  } else if (key === 'Enter') seq = '\r';
  else if (key === 'Tab') seq = '\t';
  else if (key === 'Escape') seq = '\u001b';
  else if (key === 'Backspace') seq = '\u007f';

  if (STICK.alt && seq) seq = '\u001b' + seq;

  if (seq && t.ws && t.ws.readyState === 1) t.ws.send(seq);
  clearStick(); // one key, then the latch is done

  if (!seq) return true; // a key we don't remap (arrows…): let xterm handle it
  ev.preventDefault();
  return false; // we handled it; xterm should not also send anything
}

for (const [id, key] of [['#mod-ctrl', 'ctrl'], ['#mod-alt', 'alt'], ['#mod-shift', 'shift']]) {
  const b = $(id);
  if (b) {
    b.addEventListener('click', () => {
      STICK[key] = !STICK[key];
      updateModButtons();
      const t = S.activeTerm && terms.get(S.activeTerm);
      if (t) focusTerm(t);
    });
  }
}

function sendSize(t) {
  if (!t || !t.ws || t.ws.readyState !== 1) return;
  t.ws.send('\u0000' + JSON.stringify({ cols: t.term.cols, rows: t.term.rows }));
}

function resizeTerm(t) {
  const prevCols = t.term.cols;
  const prevRows = t.term.rows;
  try {
    t.fit.fit();
  } catch { /* pane hidden */ }
  // Only announce a real grid change. fit() itself re-triggers the
  // ResizeObserver on the pane; without a size gate this loops forever
  // (screen shaking on desktop and mobile alike).
  if (t.term.cols !== prevCols || t.term.rows !== prevRows) {
    sendSize(t);
    t.term.refresh(0, t.term.rows - 1);
  }
}

/** Remember which terminals are open (and which is active) per project, so
 *  closing the tab restores them on reopen. Stored as
 *  sc.terms.<projectId> = { terms: [...names], active: name }. */
function rememberProjectTerms(projectId) {
  if (!projectId) return;
  try {
    const open = [];
    for (const [n, o] of terms) if (o.projectId === projectId) open.push(n);
    const active = S.activeTerm && open.includes(S.activeTerm) ? S.activeTerm : (open[0] || null);
    localStorage.setItem('sc.terms.' + projectId, JSON.stringify({ terms: open, active }));
  } catch { /* private mode / quota: restore just won't happen */ }
}

/** Reattach the terminals remembered for the selected project, if their
 *  tmux sessions are still alive. Runs on boot and on every project switch,
 *  so each project keeps its own set of open terminals. Terminals already
 *  in memory are left alone (attachTerminal just activates them), and the
 *  saved active terminal is restored last. */
function restoreProjectTerms() {
  const pid = S.selected;
  if (!pid) return;
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem('sc.terms.' + pid) || 'null');
  } catch { saved = null; }
  if (!saved || !Array.isArray(saved.terms) || !saved.terms.length) return;
  const alive = new Set(
    S.sessions.filter((s) => !s.foreign && !s.dead && s.projectId === pid).map((s) => s.name)
  );
  const names = saved.terms.filter((n) => alive.has(n));
  if (!names.length) return;
  for (const name of names) {
    const s = S.sessions.find((x) => x.name === name);
    if (s) attachTerminal(name, `${s.agentLabel}${s.projectName ? ' · ' + s.projectName : ''}`);
  }
  if (saved.active && terms.has(saved.active)) activateTerm(saved.active);
}

/** Focus the terminal without letting the browser scroll the page to it.
 *  Chrome pans the visual viewport when xterm's helper textarea takes
 *  focus (soft keyboard opening), so focus it with preventScroll and
 *  reset any scroll the browser still manages to apply. */
function focusTerm(t) {
  if (!t) return;
  if (t.term.textarea) t.term.textarea.focus({ preventScroll: true });
  else t.term.focus();
  // Chrome pans the visual viewport to the focused helper textarea when the
  // soft keyboard opens. Fight it on every frame until the keyboard settles.
  const lock = () => {
    if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.documentElement.scrollLeft = 0;
    }
  };
  lock();
  requestAnimationFrame(() => { lock(); resizeTerm(t); });
  setTimeout(lock, 100);
  setTimeout(lock, 350);
}

function activateTerm(name) {
  const t = terms.get(name);
  if (!t) return;
  S.activeTerm = name;
  rememberProjectTerms(t.projectId);
  for (const [n, o] of terms) {
    o.el.classList.toggle('active', n === name);
    o.tab.classList.toggle('active', n === name);
  }
  setView('terminal');
  requestAnimationFrame(() => {
    resizeTerm(t);
    focusTerm(t);
  });
}

function closeTerminal(name) {
  const t = terms.get(name);
  if (!t) return;
  try { t.ws && t.ws.close(); } catch { /* ignore */ }
  try { t.term.dispose(); } catch { /* ignore */ }
  t.el.remove();
  t.tab.remove();
  terms.delete(name);
  if (S.activeTerm === name) {
    S.activeTerm = null;
    const next = [...terms.keys()][0];
    if (next) activateTerm(next);
    else if (emptyMsg) emptyMsg.style.display = '';
  }
  rememberProjectTerms(t.projectId);
}

/** Show only the terminals that belong to the selected project. */
function syncProjectView() {
  let firstVisible = null;
  for (const [n, o] of terms) {
    const visible = o.projectId === S.selected;
    o.tab.style.display = visible ? '' : 'none';
    if (visible && !firstVisible) firstVisible = n;
    if (!visible) {
      o.el.classList.remove('active');
      o.tab.classList.remove('active');
    }
  }
  $('#term-tabs').style.display = firstVisible ? '' : 'none';

  if (!firstVisible) {
    S.activeTerm = null;
    if (emptyMsg) emptyMsg.style.display = '';
    return;
  }
  if (emptyMsg) emptyMsg.style.display = 'none';

  const active = S.activeTerm && terms.get(S.activeTerm);
  if (!active || active.projectId !== S.selected) {
    const t = terms.get(firstVisible);
    S.activeTerm = firstVisible;
    t.el.classList.add('active');
    t.tab.classList.add('active');
    requestAnimationFrame(() => resizeTerm(t));
  }
  rememberProjectTerms(S.selected);
}

// The ResizeObserver lives on each .term-pane (see attachTerminal), so
// fit() can never re-trigger it. With resizes-content the layout
// viewport contracts when the keyboard opens and the pane observer
// refits the terminal — nothing scrolls.

/* ---------- views ---------- */

function setView(view) {
  if (view !== 'plans') S.orchPickPlan = false;
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'view-' + view));
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
  if (view === 'issues') loadIssues();
  if (view === 'files') renderTree('', $('#tree'), 0);
  if (view === 'plans') { loadPlans(); loadFollow(); }
  if (view === 'orchestrate') loadOrchestrate();
  if (view === 'queue') loadQueue();
  if (view === 'agents') loadAgentMetrics();
  if (view === 'preview') ensurePreview();
  if (view === 'system') loadSystemStats();
  if (view === 'terminal') {
    const t = S.activeTerm && terms.get(S.activeTerm);
    if (t) requestAnimationFrame(() => resizeTerm(t));
  }
}

document.querySelectorAll('.tab-btn').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));

// Drag an issue from the Issues board onto the Orchestrate tab to put it in the task splitter.
const orchTabDrop = document.querySelector('.tab-btn[data-view="orchestrate"]');
if (orchTabDrop) {
  orchTabDrop.addEventListener('dragover', (e) => {
    if (!S.dragging) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    orchTabDrop.classList.add('drop-hover');
  });
  orchTabDrop.addEventListener('dragleave', () => orchTabDrop.classList.remove('drop-hover'));
  orchTabDrop.addEventListener('drop', (e) => {
    const item = S.dragging;
    if (!item) return;
    e.preventDefault();
    orchTabDrop.classList.remove('drop-hover');
    S.dragging = null;
    addIssueToOrchestrate(item);
  });
}

/* ---------- local preview ---------- */

const previewStage = $('.preview-stage');
const previewEmpty = $('#preview-empty');
const previewUrlInput = $('#preview-url');
const previewStatus = $('#preview-status');

function previewKey(projectId) {
  return 'sc.previewUrl.' + projectId;
}

function previewEntry(projectId, create = false) {
  if (!projectId) return null;
  let entry = S.preview[projectId];
  if (!entry && create) {
    entry = S.preview[projectId] = {
      url: localStorage.getItem(previewKey(projectId)) || '',
      frame: null,
      loaded: false,
    };
  }
  return entry || null;
}

function isLoopbackHost(host) {
  const h = String(host || '').toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]';
}

function normalizePreviewUrl(raw) {
  let value = String(raw || '').trim();
  if (!value) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = 'http://' + value;
  try {
    const u = new URL(value);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return u.href;
  } catch {
    return '';
  }
}

function proxyUrlForPreview(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(u.protocol) || !isLoopbackHost(u.hostname)) return null;
  const port = u.port || (u.protocol === 'https:' ? '443' : '80');
  const prefix = u.protocol === 'https:' ? 'previews' : 'preview';
  const host = prefix + '-' + port + '.localhost' + (location.port ? ':' + location.port : '');
  return location.protocol + '//' + host + u.pathname + u.search + u.hash;
}

function previewUrlFromFrame(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    return raw;
  }
  const m = u.hostname.match(/^(previews?)-(\d+)\.localhost$/i);
  if (!m) return u.href;
  const scheme = m[1].toLowerCase() === 'previews' ? 'https:' : 'http:';
  const port = m[2];
  const defaultPort = (scheme === 'http:' && port === '80') || (scheme === 'https:' && port === '443');
  return scheme + '//localhost' + (defaultPort ? '' : ':' + port) + u.pathname + u.search + u.hash;
}

function previewFrameFor(projectId) {
  const entry = previewEntry(projectId, true);
  if (!entry) return null;
  if (!entry.frame) {
    const frame = el('iframe', 'preview-frame');
    frame.title = 'Local page preview';
    frame.hidden = true;
    frame.dataset.projectId = projectId;
    previewStage.appendChild(frame);
    entry.frame = frame;
  }
  return entry.frame;
}

function showActivePreview() {
  const projectId = S.selected;
  const active = previewEntry(projectId, true);
  for (const [id, entry] of Object.entries(S.preview)) {
    if (!entry.frame) continue;
    entry.frame.hidden = !(active && id === projectId && active.loaded && entry.frame === active.frame);
  }
  previewUrlInput.value = active ? active.url : '';
  if (!projectId) {
    previewEmpty.style.display = '';
    previewStatus.textContent = '';
  } else if (!active || !active.loaded) {
    previewEmpty.style.display = '';
    previewStatus.textContent = active && active.url ? 'Saved URL' : '';
  } else {
    previewEmpty.style.display = 'none';
    previewStatus.textContent = 'Local preview';
  }
}

function openPreview(raw, projectId = S.selected) {
  if (!projectId) {
    previewStatus.textContent = 'Pick a project first';
    return;
  }
  const url = normalizePreviewUrl(raw);
  if (!url) {
    previewStatus.textContent = 'Enter an http:// or https:// URL';
    previewUrlInput.focus();
    return;
  }
  const entry = previewEntry(projectId, true);
  entry.url = url;
  entry.loaded = true;
  localStorage.setItem(previewKey(projectId), url);
  const frame = previewFrameFor(projectId);
  const proxied = proxyUrlForPreview(url);
  frame.src = proxied || url;
  if (projectId === S.selected) {
    previewUrlInput.value = url;
    showActivePreview();
    previewStatus.textContent = proxied ? 'Local preview' : 'Local preview (redirects not tracked)';
  }
}

function ensurePreview() {
  const projectId = S.selected;
  if (!projectId) {
    showActivePreview();
    return;
  }
  const entry = previewEntry(projectId, true);
  if (entry && !entry.loaded && entry.url) openPreview(entry.url, projectId);
  else showActivePreview();
}

window.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.source !== 'supercode-preview' || data.type !== 'url') return;
  let projectId = null;
  for (const [id, entry] of Object.entries(S.preview)) {
    if (entry.frame && entry.frame.contentWindow === event.source) {
      projectId = id;
      break;
    }
  }
  if (!projectId) return;
  const entry = S.preview[projectId];
  const url = previewUrlFromFrame(String(data.url || ''));
  if (!url) return;
  entry.url = url;
  entry.loaded = true;
  localStorage.setItem(previewKey(projectId), url);
  if (projectId === S.selected) {
    if (document.activeElement !== previewUrlInput) previewUrlInput.value = url;
    previewEmpty.style.display = 'none';
  }
});

function previewCommand(type) {
  const projectId = S.selected;
  if (!projectId) {
    previewStatus.textContent = 'Pick a project first';
    return;
  }
  const entry = previewEntry(projectId);
  if (!entry || !entry.frame || !entry.loaded) {
    previewStatus.textContent = 'Open a page first';
    return;
  }
  try {
    entry.frame.contentWindow.postMessage({ source: 'supercode-preview-parent', type }, '*');
  } catch { /* ignore */ }
}

$('#preview-form').addEventListener('submit', (e) => {
  e.preventDefault();
  openPreview(previewUrlInput.value);
});

$('#preview-back').addEventListener('click', () => previewCommand('back'));
$('#preview-forward').addEventListener('click', () => previewCommand('forward'));

$('#preview-reload').addEventListener('click', () => {
  const projectId = S.selected;
  const entry = previewEntry(projectId);
  if (!entry || !entry.loaded) {
    openPreview(previewUrlInput.value);
    return;
  }
  if (proxyUrlForPreview(entry.url)) previewCommand('reload');
  else if (entry.frame) entry.frame.src = entry.url;
});

$('#preview-popout').addEventListener('click', () => {
  const url = normalizePreviewUrl(previewUrlInput.value || (previewEntry(S.selected) || {}).url);
  if (!url) {
    previewStatus.textContent = 'Enter an http:// or https:// URL';
    previewUrlInput.focus();
    return;
  }
  window.open(url, '_blank', 'noopener');
});
for (const brand of document.querySelectorAll('.brand-link')) {
  let clickTimer = null;
  let clickCount = 0;
  brand.addEventListener('click', () => {
    clickCount += 1;
    if (clickTimer) clearTimeout(clickTimer);
    clickTimer = setTimeout(() => {
      const n = clickCount;
      clickCount = 0;
      clickTimer = null;
      if (n === 1) setView('agents');
      else if (n === 2) setView('system');
      else if (n >= 3) alert('SuperCode mode unlocked: +10 vibes, 0 bugs (results may vary).');
    }, 320);
  });
}

/* ---------- projects ---------- */

function project() {
  return S.projects.find((p) => p.id === S.selected) || null;
}

function renderProjects() {
  const ul = $('#projects');
  ul.innerHTML = '';
  if (S.projects.length === 0) ul.append(el('li', 'sub', 'no projects yet'));
  for (const p of S.projects) {
    const li = el('li', p.id === S.selected ? 'active' : '');
    const dots = el('span', 'proj-dots');
    dots.dataset.projectId = p.id;
    li.append(el('span', 'name', p.name), dots, el('span', 'sub', p.path.split('/').slice(-2, -1).join('/')));

    // ✕ only appears while hovering this row; it forgets the project, never its files
    const x = el('button', 'proj-x', '✕');
    x.type = 'button';
    x.title = `Remove ${p.name} from the list — no files are deleted`;
    x.addEventListener('click', (e) => {
      e.stopPropagation();
      removeProject(p);
    });
    li.append(x);

    li.title = p.path;
    li.addEventListener('click', () => selectProject(p.id));
    ul.append(li);
  }
  updateProjectDots();
}

/* ---------- in-app done toasts ---------- */

const busySince = new Map(); // session name -> when it became busy

function showToast(title, body) {
  const stack = $('#toasts');
  const t = el('div', 'toast');
  t.append(el('div', 'toast-title', title), el('div', 'toast-body', body));
  t.title = 'Click to dismiss';
  t.addEventListener('click', () => t.remove());
  stack.append(t);
  setTimeout(() => t.classList.add('out'), 5200);
  setTimeout(() => t.remove(), 5600);
}

function trackDoneToasts() {
  const seen = new Set();
  for (const s of S.sessions) {
    if (s.foreign || !s.name) continue;
    seen.add(s.name);
    if (s.activity === 'busy') {
      if (!busySince.has(s.name)) busySince.set(s.name, Date.now());
    } else if (s.activity === 'idle') {
      if (busySince.has(s.name)) {
        const started = busySince.get(s.name);
        busySince.delete(s.name);
        const mins = Number(S.settings.notifyMinutes) || 2;
        if (Date.now() - started >= mins * 60000) {
          const agent = s.agentLabel || s.agentId || 'agent';
          const project = s.projectName || 'project';
          showToast(`Done: ${agent} · ${project}`, 'The agent finished.');
        }
      }
    } else if (s.activity === 'exited') {
      busySince.delete(s.name);
    }
  }
  for (const name of [...busySince.keys()]) if (!seen.has(name)) busySince.delete(name);
}

/** One tiny status dot per session, in the same top-down order as the sidebar list. */
function updateProjectDots() {
  trackDoneToasts();
  document.querySelectorAll('.proj-dots').forEach((box) => {
    const pid = box.dataset.projectId;
    box.innerHTML = '';
    for (const s of S.sessions) {
      if (s.foreign || s.projectId !== pid) continue;
      const d = el('button', 'pdot ' + s.activity);
      d.type = 'button';
      const sessionLabel = s.agentLabel || s.agentId || s.name || 'Untitled session';
      d.title = `${sessionLabel}\nCreated: ${formatCreated(s.created)}\nStatus: ${s.activity || 'unknown'} — open terminal`;
      d.addEventListener('click', (e) => {
        e.stopPropagation();
        const live = S.sessions.find((x) => x.name === s.name) || s;
        if (S.selected !== live.projectId) selectProject(live.projectId);
        if (terms.has(live.name)) activateTerm(live.name);
        else attachTerminal(live.name, `${live.agentLabel}${live.projectName ? ' · ' + live.projectName : ''}`);
        closeSidebar();
      });
      box.append(d);
    }
  });
}

async function removeProject(p) {
  const yes = confirm(
    `Remove the project "${p.name}" from SuperCode?\n\n` +
      `${p.path}\n\n` +
      `Its tmux sessions get closed and it leaves this list.\n` +
      `NO files are deleted — the folder stays exactly as it is.`
  );
  if (!yes) return;

  let killed = [];
  try {
    ({ killed } = await api('/projects/' + encodeURIComponent(p.id), { method: 'DELETE' }));
  } catch (err) {
    return alert(err.message);
  }

  // drop any terminals we had open for it
  for (const [name, t] of [...terms]) if (t.projectId === p.id) closeTerminal(name);

  S.projects = S.projects.filter((x) => x.id !== p.id);
  S.sessions = S.sessions.filter((s) => s.foreign || s.projectId !== p.id);
  if (S.selected === p.id) S.selected = S.projects.length ? S.projects[0].id : null;

  await refresh();
  selectProject(S.selected);
  if (killed && killed.length) console.log('closed sessions:', killed.join(', '));
}

function selectProject(id) {
  S.selected = id;
  if (id) localStorage.setItem('sc.project', id);
  else localStorage.removeItem('sc.project');
  S.items = [];
  renderProjects();
  renderLaunch();
  renderSessions();
  restoreProjectTerms(); // reattach this project's remembered terminals (no-op if none saved)
  syncProjectView(); // hide other projects' tabs; no-op if restore already activated one
  if ($('#view-issues').classList.contains('active')) loadIssues();
  if ($('#view-files').classList.contains('active')) renderTree('', $('#tree'), 0);
  if ($('#view-plans').classList.contains('active')) { loadPlans(); loadFollow(); }
  if ($('#view-orchestrate').classList.contains('active')) loadOrchestrate();
  if ($('#view-preview').classList.contains('active')) ensurePreview();
  else showActivePreview();
}

$('#add-project').addEventListener('submit', async (e) => {
  e.preventDefault();
  const input = $('#project-path');
  const value = input.value.trim();
  if (!value) return;
  try {
    const { project: p } = await api('/projects', { method: 'POST', body: JSON.stringify({ path: value }) });
    input.value = '';
    S.projects.push(p);
    selectProject(p.id);
  } catch (err) {
    alert(err.message);
  }
});

/* ---------- agents + sessions ---------- */

function renderLaunch() {
  const box = $('#launch');
  box.innerHTML = '';
  const p = project();
  $('#current-project').textContent = p ? p.name : '';
  for (const a of S.agents) {
    const chip = el('button', 'chip' + (a.available ? '' : ' off') + (S.pickItem ? ' picking' : ''));
    chip.append(el('span', '', a.label));
    chip.title = a.available ? `start ${a.label} in ${p ? p.name : '…'}` : `not installed — ${a.hint || a.cmd}`;
    chip.addEventListener('click', async () => {
      if (!p) return alert('Pick a project first');
      if (!a.available) return alert(`${a.label} is not installed.\n\n${a.hint || a.cmd}`);
      const item = S.pickItem;
      chip.disabled = true;
      try {
        const { session, sessions } = await api('/sessions', {
          method: 'POST',
          body: JSON.stringify({ projectId: p.id, agentId: a.id }),
        });
        S.sessions = sessions;
        renderSessions();
        attachTerminal(session, `${a.label} · ${p.name}`);
        closeSidebar();
        if (item) {
          S.pickItem = null;
          await sendIssueToSession(item, S.sessions.find((s) => s.name === session));
        }
      } catch (err) {
        alert(err.message);
      } finally {
        chip.disabled = false;
      }
    });
    box.append(chip);
  }
}

/** Session creation time for tooltips: safely accepts unix seconds or milliseconds. */
function formatCreated(created) {
  let n = created;
  if (typeof n === 'string' && n.trim()) n = Number(n);
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return 'unknown';
  if (n < 1e12) n *= 1000; // seconds → milliseconds
  const d = new Date(n);
  return Number.isNaN(d.getTime()) ? 'unknown' : d.toLocaleString();
}

function renderSessions() {
  const ul = $('#sessions');
  ul.innerHTML = '';
  // only this project's sessions; other projects' sessions stay running but out of sight
  const mine = S.sessions.filter((s) => !s.foreign && s.projectId === S.selected);
  const others = S.sessions.filter((s) => !s.foreign && s.projectId !== S.selected);

  if (S.pickItem) {
    const b = el('li', 'pick-banner');
    b.append(el('span', '', `Pick a session for “${S.pickItem.title}”`), el('button', 'ghost', 'Esc'));
    b.querySelector('button').addEventListener('click', cancelPicking);
    ul.append(b);
  }

  if (mine.length === 0) {
    ul.append(el('li', 'sub', S.pickItem ? 'no sessions here — start one with a chip above' : 'no sessions — press an agent above'));
  }
  if (others.length) {
    const li = el('li', 'sub', `${others.length} running in other projects`);
    li.title = others.map((s) => `${s.agentLabel} · ${s.projectName || '?'}`).join('\n');
    ul.append(li);
  }

  for (const s of mine) {
    const li = el('li', (S.activeTerm === s.name ? 'active' : '') + (S.pickItem ? ' pick' : ''));
    const dot = el('span', 'dot ' + s.activity);
    dot.title = s.activity;
    const idx = ((s.name || '').match(/_([0-9]+)$/) || [])[1];
    const sessionLabel = s.agentLabel ? `${s.agentLabel}${idx ? ` #${idx}` : ''}` : (s.name || 'Untitled session');
    const sessionName = s.name || 'Untitled session';
    const name = el('span', 'name', sessionLabel);
    const kill = el('button', 'ghost danger', 'kill');
    kill.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (!confirm(`Kill tmux session ${sessionName}?`)) return;
      try {
        const { sessions } = await api('/sessions/' + encodeURIComponent(s.name), { method: 'DELETE' });
        S.sessions = sessions;
        closeTerminal(s.name);
        renderSessions();
      } catch (err) {
        alert(err.message);
      }
    });
    li.append(dot, name, kill);
    const created = formatCreated(s.created);
    li.title = S.pickItem
      ? `Run “${S.pickItem.title}” in ${sessionName}\nCreated: ${created}`
      : `Session: ${sessionName}\nCreated: ${created}\nStatus: ${s.activity || 'unknown'}`;
    li.addEventListener('click', () => {
      if (S.pickItem) return sendIssueToSession(S.pickItem, s);
      if (terms.has(s.name)) {
        if (S.activeTerm !== s.name) closeSidebar();
        return activateTerm(s.name);
      }
      closeSidebar();
      attachTerminal(s.name, `${s.agentLabel}${s.projectName ? ' · ' + s.projectName : ''}`);
    });

    const live = terms.get(s.name);
    if (live && live.dot) live.dot.className = 'dot ' + s.activity;
    ul.append(li);
  }

  const foreign = S.sessions.filter((s) => s.foreign);
  const ful = $('#foreign');
  ful.innerHTML = '';
  if (foreign.length) {
    ful.append(el('li', 'sub', 'tmux sessions not started here'));
    for (const s of foreign) {
      const li = el('li', '');
      const sessionName = s.name || 'Untitled session';
      li.append(el('span', 'dot ' + (s.attached ? 'busy' : 'idle')), el('span', 'name', sessionName));
      const created = formatCreated(s.created);
      li.title = `Session: ${sessionName}\nCreated: ${created}\nExternal tmux session (read-only in this list)`;
      ful.append(li);
    }
  }
  updateProjectDots();
}

async function refresh() {
  try {
    const data = await api('/state');
    S.projects = data.projects;
    S.agents = data.agents;
    S.sessions = data.sessions;
    if (data.settings) {
      S.settings = data.settings;
      if (!$('#settings-dialog').open) {
        $('#ntfy-url').value = data.settings.ntfyUrl || '';
        $('#ntfy-minutes').value = data.settings.notifyMinutes || 2;
        $('#ntfy-enabled').checked = data.settings.notifyEnabled !== false;
      }
    }
    $('#tmux-pill').textContent = data.tmux ? 'tmux ok' : 'tmux missing';
    $('#tmux-pill').className = 'pill ' + (data.tmux ? 'ok' : 'bad');
    document.querySelectorAll('.brand span').forEach((s) => s.classList.toggle('tmux-bad', !data.tmux));
    if (S.selected && !S.projects.some((p) => p.id === S.selected)) S.selected = null;
    if (!S.selected && S.projects.length) S.selected = S.projects[0].id;
    renderProjects();
    renderLaunch();
    fillSplitAgentSelect();
    renderSessions();
  } catch (e) {
    $('#tmux-pill').textContent = 'offline';
    $('#tmux-pill').className = 'pill bad';
    document.querySelectorAll('.brand span').forEach((s) => s.classList.add('tmux-bad'));
  }
}

$('#btn-refresh').addEventListener('click', () => {
  refresh();
  if ($('#view-agents').classList.contains('active')) loadAgentMetrics();
});

/* ---------- issues (markdown in the repo) ---------- */

const STATUSES = ['backlog', 'todo', 'doing', 'review', 'done'];
let saveTimer = null;

async function loadIssues() {
  const p = project();
  if (!p) return;
  try {
    const data = await api(`/projects/${p.id}/issues`);
    S.items = data.items || [];
    S.issuesFile = `${p.path}/.supercode/issues.md`;
    $('#issues-file').textContent = S.issuesFile;
    renderBoard();
  } catch (e) {
    $('#issues-file').textContent = e.message;
  }
}

function queueSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const p = project();
    if (!p) return;
    try {
      await api(`/projects/${p.id}/issues`, { method: 'PUT', body: JSON.stringify({ items: S.items }) });
      $('#issues-file').textContent = S.issuesFile;
    } catch (e) {
      $('#issues-file').textContent = 'save failed: ' + e.message;
    }
  }, 400);
}

function renderBoard() {
  const board = $('#board');
  board.innerHTML = '';
  const p = project();
  if (!p) {
    board.append(el('div', 'hint', 'Pick a project first.'));
    return;
  }
  const counts = {};
  for (const s of STATUSES) counts[s] = S.items.filter((i) => (i.status || 'todo') === s).length;
  if (!STATUSES.includes(S.activeCol)) S.activeCol = counts.todo ? 'todo' : STATUSES.find((s) => counts[s]) || 'todo';

  // status stack on the left
  const nav = el('div', 'col-nav');
  for (const status of STATUSES) {
    const btn = el('button', 'nav-item' + (status === S.activeCol ? ' active' : ''));
    btn.append(el('span', 'label', status), el('span', 'count', String(counts[status])));
    btn.addEventListener('click', () => {
      S.activeCol = status;
      renderBoard();
    });

    // drop a dragged issue onto this status to move it there
    btn.addEventListener('dragover', (e) => {
      if (!S.dragging) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      btn.classList.add('drop-hover');
    });
    btn.addEventListener('dragleave', () => btn.classList.remove('drop-hover'));
    btn.addEventListener('drop', (e) => {
      e.preventDefault();
      btn.classList.remove('drop-hover');
      const it = S.dragging;
      if (!it || it.status === status) return;
      it.status = status;
      S.activeCol = status;
      S.dragging = null;
      renderBoard();
      queueSave();
    });
    nav.append(btn);
  }
  board.append(nav);

  // its issues, on the right
  const panel = el('div', 'col-panel');
  // sort by severity: high → normal → low, stable within the same tier
  const rank = { high: 0, normal: 1, low: 2 };
  const items = S.items
    .filter((i) => (i.status || 'todo') === S.activeCol)
    .map((it, idx) => ({ it, idx, r: rank[it.priority] ?? 2 }))
    .sort((a, b) => a.r - b.r || a.idx - b.idx)
    .map((x) => x.it);
  if (items.length === 0) panel.append(el('div', 'hint', 'nothing in ' + S.activeCol));

  if (S.activeCol === 'done' && items.length > 0) {
    const clear = el('button', 'clear-done', '🗑 Clear done');
    clear.title = 'Delete all tasks marked done';
    clear.addEventListener('click', () => {
      if (!confirm(`Delete all ${items.length} done task${items.length === 1 ? '' : 's'}? This cannot be undone.`)) return;
      S.items = S.items.filter((x) => (x.status || 'todo') !== 'done');
      renderBoard();
      queueSave();
    });
    panel.append(clear);
  }

  for (const item of items) {
      const prioKey = ['high', 'normal', 'low'].includes(item.priority) ? item.priority : 'low';
      const card = el('div', 'card p-' + prioKey);
      const title = el('input', 'title');
      title.value = item.title || '';
      title.addEventListener('change', () => { item.title = title.value; queueSave(); });

      const meta = el('div', 'meta');
      const prio = el('select', 'prio');
      for (const v of ['high', 'normal', 'low']) {
        const o = el('option', '', v);
        o.value = v;
        if ((item.priority || 'low') === v) o.selected = true;
        prio.append(o);
      }
      prio.addEventListener('change', () => { item.priority = prio.value; renderBoard(); queueSave(); });

      const st = el('select');
      for (const v of STATUSES) {
        const o = el('option', '', v);
        o.value = v;
        if ((item.status || 'todo') === v) o.selected = true;
        st.append(o);
      }
      st.addEventListener('change', () => {
        item.status = st.value;
        S.activeCol = st.value; // keep the card in view where it landed
        renderBoard();
        queueSave();
      });

      const del = el('button', 'del', '✕');
      del.addEventListener('click', () => {
        S.items = S.items.filter((x) => x !== item);
        renderBoard();
        queueSave();
      });

      const run = el('button', 'run', '▶');
      run.title = 'Send this issue to an agent';
      run.addEventListener('click', (e) => {
        e.stopPropagation();
        armPick(item);
      });

      const toOrch = el('button', 'move orch-push', 'Orchestrate');
      toOrch.title = 'Send this issue to the Orchestrate task splitter';
      toOrch.addEventListener('click', (e) => {
        e.stopPropagation();
        addIssueToOrchestrate(item);
      });

      const more = el('button', 'del', '✎');
      more.title = 'Description & prompt';
      more.addEventListener('click', () => { item._open = !item._open; renderBoard(); });

      const move = (icon, title, to) => {
        const b = el('button', 'move', icon);
        b.title = title;
        b.setAttribute('aria-label', title);
        b.addEventListener('click', () => {
          item.status = to;
          S.activeCol = to; // keep the card in view where it landed
          renderBoard();
          queueSave();
        });
        return b;
      };
      const curStatus = item.status || 'todo';
      const moves = [];
      if (curStatus === 'todo') moves.push(move('⤓', 'Archive to backlog', 'backlog'));
      if (curStatus === 'backlog') moves.push(move('⤒', 'Unarchive — move back to todo', 'todo'));
      if (curStatus === 'doing') moves.push(move('👁', 'Send to review', 'review'));
      if (curStatus === 'doing' || curStatus === 'review') moves.push(move('✓', 'Send to done', 'done'));

      meta.append(prio, st, el('span', 'tags', (item.tags || []).map((t) => '#' + t).join(' ')), ...moves, toOrch, more, run, del);

      const details = el('div', 'card-more' + (item._open ? ' open' : ''));
      const desc = el('textarea', 'desc');
      desc.placeholder = 'Description — notes, links, context';
      desc.value = item.description || '';
      desc.addEventListener('change', () => { item.description = desc.value; queueSave(); });
      const prompt = el('textarea', 'prompt');
      prompt.placeholder = 'Prompt — what to tell the agent when you press ▶';
      prompt.value = item.prompt || '';
      prompt.addEventListener('change', () => { item.prompt = prompt.value; queueSave(); });
      details.append(desc, prompt);

      // drag the card onto a status on the left to move it
      card.draggable = true;
      card.addEventListener('dragstart', (e) => {
        if (e.target.closest('input, textarea, select, button')) {
          e.preventDefault(); // let text edit and dropdowns work normally
          return;
        }
        S.dragging = item;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', item.title || '');
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => {
        S.dragging = null;
        card.classList.remove('dragging');
        document.querySelectorAll('.nav-item.drop-hover, .tab-btn.drop-hover').forEach((n) => n.classList.remove('drop-hover'));
      });

      card.append(title, meta, details);
      panel.append(card);
    }
  board.append(panel);
}

/** ▶ on an issue: arm a pick, then the next session clicked in the sidebar gets it.
 *  Clicking ▶ also moves the issue to `doing` straight away; cancelling puts it back. */
function armPick(item) {
  if (S.pickItem === item) return cancelPicking();
  const hasPrompt = (item.prompt || '').trim().length > 0;
  const prio = item.priority || 'low';
  // no prompt yet: low-priority issues just send their title, anything higher
  // opens the edit panel so a real prompt can be written first
  if (!hasPrompt && prio !== 'low') {
    item._open = true;
    renderBoard();
    return;
  }
  S.pickItem = item;
  S.pickMoved = (item.status || 'todo') !== 'doing';
  S.pickPrevStatus = item.status || 'todo';

  if (S.pickMoved) {
    item.status = 'doing';
    queueSave();
    S.activeCol = 'doing';
    renderBoard();
  }

  renderSessions();
  renderLaunch();
  $('#sessions-section').classList.add('picking');
  document.addEventListener('keydown', onPickKey, true);
}

function cancelPicking() {
  if (!S.pickItem) return;
  const item = S.pickItem;
  S.pickItem = null;

  if (S.pickMoved) {
    item.status = S.pickPrevStatus || 'todo';
    if (S.activeCol === 'doing') S.activeCol = item.status;
    S.pickMoved = false;
    renderBoard();
    queueSave();
  }

  $('#sessions-section').classList.remove('picking');
  document.removeEventListener('keydown', onPickKey, true);
  renderSessions();
  renderLaunch();
}

/** Confirm the pick: keep the move to `doing`, just stop asking for a session. */
function commitPicking() {
  S.pickItem = null;
  S.pickMoved = false;
  S.pickPrevStatus = null;
  $('#sessions-section').classList.remove('picking');
  document.removeEventListener('keydown', onPickKey, true);
  renderSessions();
  renderLaunch();
}

function onPickKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    cancelPicking();
  }
}

/** Send an issue's prompt into one specific session (the one the user picked). */
async function sendIssueToSession(item, sess) {
  if (!sess) return;
  const text = (item.prompt || '').trim() || item.title || '';
  if (!text) return alert('Nothing to send — add a prompt first');

  const p = project();
  try {
    commitPicking();
    if (terms.has(sess.name)) {
      activateTerm(sess.name);
    } else {
      attachTerminal(sess.name, `${sess.agentLabel}${p ? ' · ' + p.name : ''}`);
    }
    await api('/sessions/' + encodeURIComponent(sess.name) + '/prompt', {
      method: 'POST',
      body: JSON.stringify({ text, submit: true }),
    });
    item.status = 'doing';
    S.activeCol = 'doing';
    renderBoard();
    queueSave();
  } catch (err) {
    alert(err.message);
  }
}

$('#issue-title').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const v = e.target.value.trim();
  if (!v) return;
  const p = project();
  if (!p) return alert('Pick a project first');

  const tags = [];
  const title = v.replace(/\s#([A-Za-z0-9_/-]+)/g, (_m, t) => {
    tags.push(t);
    return '';
  }).trim();
  S.items.push({ title, priority: $('#issue-priority').value, tags, description: '', prompt: '', status: 'todo' });
  e.target.value = '';
  S.activeCol = 'todo'; // show the new card
  renderBoard();
  queueSave();
});

/* ---------- files ---------- */

const IGNORE_ICON = '·';

async function renderTree(rel, container, depth) {
  const p = project();
  if (!p) return;
  const target = container;
  if (depth === 0) target.innerHTML = '';

  if (depth === 0) {
    const rootLabel = el('div', 'node');
    rootLabel.append(el('span', '', p.name));
    rootLabel.title = p.path;
    target.append(rootLabel);
  }

  let entries;
  try {
    ({ entries } = await api(`/projects/${p.id}/tree?path=${encodeURIComponent(rel)}`));
  } catch (e) {
    target.append(el('div', 'hint', e.message));
    return;
  }

  for (const entry of entries) {
    const full = rel ? `${rel}/${entry.name}` : entry.name;
    const node = el('div', 'node' + (entry.dir ? '' : ' file'));
    node.style.paddingLeft = `${6 + depth * 14}px`;
    const icon = entry.dir ? (S.openPaths.has(full) ? '▾' : '▸') : IGNORE_ICON;
    node.append(el('span', '', icon), el('span', 'name', entry.name));
    if (!entry.dir) node.append(el('span', 'sz', formatSize(entry.size)));
    target.append(node);

    if (entry.dir) {
      node.addEventListener('click', () => {
        if (S.openPaths.has(full)) {
          S.openPaths.delete(full);
          renderTree('', $('#tree'), 0);
        } else {
          S.openPaths.add(full);
          renderTree('', $('#tree'), 0);
        }
      });
      if (S.openPaths.has(full)) await renderTree(full, target, depth + 1);
    } else {
      node.addEventListener('click', async () => {
        document.querySelectorAll('.tree .node.file').forEach((n) => n.classList.remove('active'));
        node.classList.add('active');
        try {
          const data = await api(`/projects/${p.id}/file?path=${encodeURIComponent(full)}`);
          const view = $('#file-view');
          view.textContent = data.binary ? `[binary file — ${formatSize(data.size)}]` : data.content + (data.truncated ? '\n\n… truncated at 512 KB' : '');
        } catch (e) {
          $('#file-view').textContent = e.message;
        }
      });
    }
  }
}

/* ---------- plans ---------- */

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inlineMd(text) {
  let h = escapeHtml(text);
  h = h.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  h = h.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  h = h.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  h = h.replace(/(^|[\s(])_([^_\n]+)_/g, '$1<em>$2</em>');
  h = h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, url) => {
    const safe = /^(https?:|mailto:|\/|#|\.)/i.test(url) ? url : '#';
    return `<a href="${safe}" target="_blank" rel="noreferrer noopener">${label}</a>`;
  });
  return h;
}

function planStats(md) {
  let total = 0;
  let done = 0;
  for (const line of String(md).split('\n')) {
    const m = line.match(/^(?:\s*(?:[-*+]|\d+\.)\s+|#{1,6}\s+)\[([ xX])\]/);
    if (m) {
      total++;
      if (m[1].toLowerCase() === 'x') done++;
    }
  }
  return { total, done };
}

/** Render markdown into a DOM fragment (read-only viewer). */
function renderMarkdown(md) {
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n');

  const isBlockStart = (l) =>
    /^\s*$/.test(l) || /^\s*```/.test(l) || /^#{1,6}\s+/.test(l) || /^\s*[-*+]?\s*\[[ xX]\]\s+/.test(l) ||
    /^\s*[-*+]\s+/.test(l) || /^\s*\d+\.\s+/.test(l) || /^>/.test(l) ||
    /^(-{3,}|\*{3,}|_{3,})\s*$/.test(l) || /^\s*\|/.test(l);

  // Render a range of lines [start, end), keeping absolute line numbers.
  function renderRange(start, end, skipFirstH1) {
    const frag = document.createDocumentFragment();
    let i = start;
    let skippedH1 = !skipFirstH1;

    const stepRow = (done, depth, bullet) => {
      const row = el('div', 'plan-step' + (done ? ' done' : ''));
      if (bullet) row.classList.add('list-step');
      row.style.marginLeft = depth ? `${depth * 18}px` : '';
      const box = el('span', 'step-check', done ? '✓' : '');
      const text = el('div', 'step-text');
      row.append(box, text);
      return { row, text };
    };

    while (i < end) {
      const line = lines[i];
      if (/^\s*$/.test(line)) { i++; continue; }

      // fenced code block
      const fence = line.match(/^\s*```(\w*)\s*$/);
      if (fence) {
        i++;
        const buf = [];
        while (i < end && !/^\s*```/.test(lines[i])) { buf.push(lines[i]); i++; }
        if (i < end) i++;
        const pre = el('pre', 'md-code');
        pre.append(el('code', fence[1] ? 'lang-' + fence[1] : '', buf.join('\n')));
        frag.append(pre);
        continue;
      }

      // heading checkbox (e.g. "## [x] Step 1 — ..."): the whole section is one card
      const hcb = line.match(/^(#{1,6})\s+\[([ xX])\]\s+(.*)$/);
      if (hcb) {
        const done = hcb[2].toLowerCase() === 'x';
        let j = i + 1;
        while (j < end && !/^#{1,6}\s+/.test(lines[j])) j++;
        const card = el('div', 'plan-step heading-step' + (done ? ' done' : ''));
        const head = el('div', 'step-head');
        const box = el('span', 'step-check', done ? '✓' : '');
        const title = el('div', 'step-text step-heading');
        title.innerHTML = inlineMd(hcb[3]);
        head.append(box, title);
        card.append(head);
        if (j > i + 1) {
          const content = el('div', 'step-content');
          content.append(renderRange(i + 1, j, false));
          card.append(content);
        }
        frag.append(card);
        i = j;
        continue;
      }

      // heading
      const h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        const level = h[1].length;
        if (level === 1 && !skippedH1) { skippedH1 = true; i++; continue; }
        const tag = level <= 2 ? 'h3' : level === 3 ? 'h4' : 'h5';
        const node = el(tag, 'md-h');
        node.innerHTML = inlineMd(h[2].trim());
        frag.append(node);
        i++;
        continue;
      }

      // horizontal rule
      if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
        frag.append(el('hr'));
        i++;
        continue;
      }

      // table
      if (/^\s*\|/.test(line) && i + 1 < end && /^\s*\|[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
        const split = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const headCells = split(line);
        i += 2;
        const rows = [];
        while (i < end && /^\s*\|/.test(lines[i])) { rows.push(split(lines[i])); i++; }
        const table = el('table', 'md-table');
        const tr = el('tr');
        for (const c of headCells) { const th = el('th'); th.innerHTML = inlineMd(c); tr.append(th); }
        table.append(tr);
        for (const r of rows) {
          const trr = el('tr');
          for (const c of r) { const td = el('td'); td.innerHTML = inlineMd(c); trr.append(td); }
          table.append(trr);
        }
        const wrap = el('div', 'md-table-wrap');
        wrap.append(table);
        frag.append(wrap);
        continue;
      }

      // checklist step (list item or numbered)
      const cb = line.match(/^(\s*)(?:[-*+]|(\d+)\.)\s+\[([ xX])\]\s+(.*)$/);
      if (cb) {
        const done = cb[3].toLowerCase() === 'x';
        const depth = Math.min(4, Math.floor(cb[1].length / 2));
        const { row, text } = stepRow(done, depth, true);
        text.innerHTML = inlineMd(cb[4]);
        frag.append(row);
        i++;
        continue;
      }

      // bullet / numbered list
      if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
        const ordered = /^\s*\d+\.\s+/.test(line);
        const list = el(ordered ? 'ol' : 'ul', 'md-list');
        while (i < end && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
          const item = lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, '');
          const li = el('li');
          li.innerHTML = inlineMd(item);
          list.append(li);
          i++;
        }
        frag.append(list);
        continue;
      }

      // blockquote
      if (/^>/.test(line)) {
        const q = el('blockquote', 'md-quote');
        const buf = [];
        while (i < end && /^>/.test(lines[i])) {
          buf.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        q.innerHTML = inlineMd(buf.join(' '));
        frag.append(q);
        continue;
      }

      // paragraph
      const buf = [line];
      i++;
      while (i < end && !isBlockStart(lines[i])) { buf.push(lines[i]); i++; }
      const para = el('p');
      para.innerHTML = inlineMd(buf.join(' '));
      frag.append(para);
    }
    return frag;
  }

  return renderRange(0, lines.length, true);
}

function renderPlanList() {
  const ul = $('#plan-list');
  ul.innerHTML = '';
  if (!S.plans.length) {
    ul.append(el('li', 'sub', 'no plan files'));
    return;
  }
  for (const plan of S.plans) {
    const li = el('li', 'plan-item' + (plan.path === S.planPath ? ' active' : ''));
    const top = el('div', 'plan-item-top');
    top.append(el('span', 'plan-item-title', plan.title || plan.name));
    if (plan.steps > 0) {
      const pct = Math.round((plan.done / plan.steps) * 100);
      top.append(el('span', 'plan-item-count', `${plan.done}/${plan.steps}`));
      const bar = el('div', 'plan-mini-bar');
      const fill = el('div', 'plan-mini-fill');
      fill.style.width = pct + '%';
      bar.append(fill);
      li.append(top, bar, el('div', 'plan-item-path', plan.path));
    } else {
      li.append(top, el('div', 'plan-item-path', plan.path));
    }
    li.title = plan.path;
    li.addEventListener('click', () => {
      if (S.orchPickPlan) {
        S.orchPickPlan = false;
        S.planPath = plan.path;
        renderPlanList();
        setView('orchestrate');
        chunkPlanIntoOrchestrate(plan.path);
      } else {
        showPlan(plan.path);
      }
    });
    ul.append(li);
  }
}

function renderPlanHead(plan, content) {
  const head = $('#plan-head');
  head.innerHTML = '';
  const st = planStats(content);
  const top = el('div', 'plan-head-top');
  top.append(el('h2', 'plan-title', (plan && plan.title) || 'Plan'));
  top.append(el('span', 'plan-path', (plan && plan.path) || ''));
  head.append(top);
  if (st.total > 0) {
    const pct = Math.round((st.done / st.total) * 100);
    const meta = el('div', 'plan-progress-row');
    meta.append(el('span', 'plan-progress-label', `${st.done} of ${st.total} steps done`));
    const bar = el('div', 'plan-bar');
    const fill = el('div', 'plan-fill');
    fill.style.width = pct + '%';
    bar.append(fill);
    meta.append(bar, el('span', 'plan-pct', pct + '%'));
    head.append(meta);
  }
}

async function showPlan(path) {
  const p = project();
  if (!p) return;
  S.planPath = path;
  renderPlanList();
  const head = $('#plan-head');
  const body = $('#plan-body');
  head.innerHTML = '';
  body.innerHTML = '';
  let file;
  try {
    file = await api(`/projects/${encodeURIComponent(p.id)}/file?path=${encodeURIComponent(path)}`);
  } catch (e) {
    body.append(el('div', 'plans-empty', e.message));
    return;
  }
  const plan = S.plans.find((x) => x.path === path);
  renderPlanHead(plan, file.content || '');
  if (file.binary) {
    body.append(el('div', 'plans-empty', 'binary file'));
    return;
  }
  body.append(renderMarkdown(file.content || ''));
}

async function loadPlans() {
  const p = project();
  const list = $('#plan-list');
  const head = $('#plan-head');
  const body = $('#plan-body');
  list.innerHTML = '';
  head.innerHTML = '';
  body.innerHTML = '';
  if (!p) {
    body.append(el('div', 'plans-empty', 'Pick a project to see its plans.'));
    return;
  }
  let data;
  try {
    data = await api(`/projects/${encodeURIComponent(p.id)}/plans`);
  } catch (e) {
    body.append(el('div', 'plans-empty', e.message));
    return;
  }
  S.plans = data.plans;
  if (!S.planPath || !S.plans.some((x) => x.path === S.planPath)) S.planPath = S.plans.length ? S.plans[0].path : null;
  renderPlanList();
  if (S.planPath) return showPlan(S.planPath);
  body.append(el('div', 'plans-empty', 'No plan files found. Add PLAN.md or a markdown file in plans/.'));
}

$('#plans-refresh').addEventListener('click', () => loadPlans());

/* ---------- plans: single-agent auto-follow ---------- */

function followSessions() {
  return S.sessions.filter((s) => !s.foreign && !s.dead && s.projectId === S.selected);
}

async function postFollow(body) {
  const p = project();
  if (!p) return null;
  const { follow } = await api(`/projects/${encodeURIComponent(p.id)}/follow`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  S.follow = follow;
  renderFollow();
  return follow;
}

async function loadFollow() {
  const p = project();
  if (!p) {
    S.follow = null;
    renderFollow();
    return;
  }
  try {
    const { follow } = await api(`/projects/${encodeURIComponent(p.id)}/follow`);
    S.follow = follow;
    renderFollow();
  } catch { /* offline */ }
}

function renderFollow() {
  const bar = $('#follow-bar');
  if (!bar) return;
  const p = project();
  bar.style.display = p ? '' : 'none';
  if (!p) return;

  const f = S.follow || { enabled: false, session: null, delaySec: 2, pending: null, events: [] };
  const opts = followSessions();
  const sel = $('#follow-session');
  const sig = opts.map((s) => `${s.name}:${s.agentLabel || ''}`).join('|');

  if (sel.dataset.sig !== sig) {
    sel.dataset.sig = sig;
    sel.innerHTML = '';
    const none = el('option', '', 'Choose an agent…');
    none.value = '';
    sel.append(none);
    for (const s of opts) {
      const idx = ((s.name || '').match(/_([0-9]+)$/) || [])[1];
      const o = el('option', '', `${s.agentLabel || s.agentId || s.name}${idx ? ` #${idx}` : ''}`);
      o.value = s.name;
      sel.append(o);
    }
  }
  if (f.session && ![...sel.options].some((o) => o.value === f.session)) {
    const o = el('option', '', `${f.session} (unavailable)`);
    o.value = f.session;
    sel.append(o);
  }
  if (document.activeElement !== sel) sel.value = f.session || '';
  sel.disabled = f.enabled;

  const delay = $('#follow-delay');
  if (document.activeElement !== delay) delay.value = f.delaySec != null ? f.delaySec : 2;

  const toggle = $('#follow-toggle');
  toggle.textContent = f.enabled ? 'Stop' : 'Follow';
  toggle.classList.toggle('active', !!f.enabled);
  toggle.disabled = !f.enabled && !f.session && !sel.value;

  const status = $('#follow-status');
  const shortName = (name) => (name || '').replace(/^sc_[^_]+_/, '');
  if (f.enabled && f.pending) {
    const left = Math.max(0, Math.ceil((f.pending.fireAt - Date.now()) / 1000));
    status.textContent = `Detected “Next: Step ${f.pending.step}” → sending in ${left}s`;
    status.className = 'hint follow-pending';
  } else if (f.enabled) {
    status.textContent = `Watching ${shortName(f.session)} · ` +
      (f.lastStep ? `last sent Step ${f.lastStep}, waiting for the next` : 'waiting for “Next: Step N”');
    status.className = 'hint follow-on';
  } else if (f.session) {
    status.textContent = `Ready to watch ${shortName(f.session)} for “Next: Step N”`;
    status.className = 'hint';
  } else {
    status.textContent = 'Pick one agent to watch its output for “Next: Step N”.';
    status.className = 'hint';
  }

  const showPending = !!(f.enabled && f.pending);
  $('#follow-send').style.display = showPending ? '' : 'none';
  $('#follow-cancel').style.display = showPending ? '' : 'none';

  const log = $('#follow-log');
  const logSig = (f.events || []).map((e) => `${e.at}:${e.type}:${e.text}`).join('|');
  if (log.dataset.sig !== logSig) {
    log.dataset.sig = logSig;
    log.innerHTML = '';
    for (const e of (f.events || []).slice(0, 12)) {
      const li = el('li', `follow-event ${e.type || ''}`);
      const time = new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      li.append(el('span', 'follow-time', time), el('span', '', e.text));
      log.append(li);
    }
  }
}

$('#follow-session').addEventListener('change', async (e) => {
  try { await postFollow({ session: e.target.value || null, enabled: false }); }
  catch (err) { alert(err.message); }
});

$('#follow-delay').addEventListener('change', async (e) => {
  const n = Number(e.target.value);
  try { await postFollow({ delaySec: Number.isFinite(n) ? n : 2 }); }
  catch (err) { alert(err.message); }
});

$('#follow-toggle').addEventListener('click', async () => {
  const f = S.follow || {};
  if (!f.enabled && !f.session && !$('#follow-session').value) {
    $('#follow-status').textContent = 'Pick an agent from the list first.';
    $('#follow-session').focus();
    return;
  }
  try {
    await postFollow({ enabled: !f.enabled, session: f.session || $('#follow-session').value });
  } catch (err) {
    alert(err.message);
    loadFollow();
  }
});

$('#follow-cancel').addEventListener('click', async () => {
  try {
    const p = project();
    const { follow } = await api(`/projects/${encodeURIComponent(p.id)}/follow/cancel`, { method: 'POST' });
    S.follow = follow;
    renderFollow();
  } catch (err) { alert(err.message); }
});

$('#follow-send').addEventListener('click', async () => {
  try {
    const p = project();
    const { follow } = await api(`/projects/${encodeURIComponent(p.id)}/follow/send`, { method: 'POST' });
    S.follow = follow;
    renderFollow();
  } catch (err) { alert(err.message); }
});

function formatSize(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/* ---------- boot ---------- */

/* ---------- orchestrate (phase 1: manual parallel dispatch) ---------- */

const ORCH_STATUS = {
  queued: 'Queued',
  dispatching: 'Typing…',
  working: 'Working',
  done: 'Done',
  exited: 'Exited',
  conflict: 'Conflict',
};

// File intent per subtask:
//   none  — no files needed; claims no ownership or lock
//   read  — read-only/reference files; context only, never exclusive control
//   write — files to modify; exclusive control, overlapping scopes must be ordered
const ORCH_FILE_MODES = ['none', 'read', 'write'];
const ORCH_FILE_LABELS = [
  ['none', 'No files needed'],
  ['read', 'Reference files (read-only)'],
  ['write', 'Modify files (exclusive control)'],
];
const ORCH_FILE_HELP = {
  none: 'No files needed — no ownership or lock; runs alongside any other subtask.',
  read: 'Read-only reference — context only; reading does not require full control or a file lock.',
  write: 'Exclusive write control — overlapping scopes must be sequenced with "after #…".',
};

function agentUsageState(a) {
  if (!a || a.id === 'shell') return { exhausted: true, used: 2 };
  if (a.limitReached) return { exhausted: true, used: 2 };
  const details = a.details && typeof a.details === 'object' ? a.details : {};
  const rem = typeof a.creditsRemaining === 'number' ? a.creditsRemaining : null;
  const total = typeof a.creditsTotal === 'number' ? a.creditsTotal : null;
  if (rem !== null && total !== null && total > 0) {
    const left = Math.max(0, Math.min(total, rem));
    if (left <= 0) {
      const bonus = (Number(details.creditCredits) || 0) + (Number(details.bonusWalletCredits) || 0);
      return bonus > 0 ? { exhausted: false, used: 0.95 } : { exhausted: true, used: 2 };
    }
    return { exhausted: false, used: (total - left) / total };
  }
  const fm = details.freeMessages;
  if (fm && typeof fm.messagesLeft === 'number') {
    const left = fm.messagesLeft;
    const totalM = typeof fm.totalMessages === 'number' && fm.totalMessages > 0 ? fm.totalMessages : null;
    if (left <= 0) {
      return rem !== null && rem > 0 ? { exhausted: false, used: 0.9 } : { exhausted: true, used: 2 };
    }
    if (totalM) return { exhausted: false, used: Math.max(0, Math.min(1, (totalM - left) / totalM)) };
    return { exhausted: false, used: 0.5 };
  }
  const tokens = typeof a.tokensUsed === 'number' ? a.tokensUsed : null;
  const tlimit = typeof a.tokensLimit === 'number' && a.tokensLimit > 0 ? a.tokensLimit : null;
  if (tokens !== null && tlimit) {
    if (tokens >= tlimit) return { exhausted: true, used: 2 };
    return { exhausted: false, used: tokens / tlimit };
  }
  if (a.unavailable) return { exhausted: false, used: 1.5 };
  return { exhausted: false, used: 1 };
}

/** Pick the available tool with the least usage, skipping tools already used in this batch. */
function pickLeastUsedAgent(excludeIds = []) {
  const avail = S.agents.filter((a) => a.available && !a.shell);
  if (!avail.length) return '';
  const metrics = Array.isArray(S.agentMetrics) ? S.agentMetrics : [];
  const byId = new Map(metrics.map((m) => [m.id, m]));
  const ranked = avail.map((a, i) => ({ id: a.id, i, ...agentUsageState(byId.get(a.id)) }));
  ranked.sort((x, y) => {
    if (x.exhausted !== y.exhausted) return x.exhausted ? 1 : -1;
    if (x.used !== y.used) return x.used - y.used;
    return x.i - y.i;
  });
  const exclude = new Set(excludeIds);
  const fresh = ranked.find((r) => !r.exhausted && !exclude.has(r.id));
  if (fresh) return fresh.id;
  const usable = ranked.find((r) => !r.exhausted);
  return (usable || ranked[0]).id;
}

const ORCH_SPLIT_AGENT_KEY = 'sc.orchSplitAgent';

/** Fill the model selector next to the task splitter with available agents. */
function fillSplitAgentSelect() {
  const sel = $('#orch-split-agent');
  if (!sel) return;
  const avail = S.agents.filter((a) => a.available && !a.shell);
  const sig = avail.map((a) => `${a.id}:${a.label}`).join('|');
  if (sel.dataset.sig !== sig) {
    sel.dataset.sig = sig;
    sel.innerHTML = '';
    const auto = document.createElement('option');
    auto.value = '';
    auto.textContent = 'Auto (least used)';
    sel.append(auto);
    for (const a of avail) {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = a.label;
      sel.append(o);
    }
  }
  const valid = [...sel.options].some((o) => o.value === S.orchSplitAgent);
  if (!valid) S.orchSplitAgent = '';
  sel.value = S.orchSplitAgent;
}

/** Agent chosen next to the splitter, or '' for auto least-used assignment. */
function splitAgentChoice() {
  const id = S.orchSplitAgent;
  if (!id) return '';
  return S.agents.some((a) => a.id === id && a.available && !a.shell) ? id : '';
}

function defaultOrchDraft() {
  return {
    title: '', prompt: '', agentId: pickLeastUsedAgent(),
    files: '', fileMode: 'write', readOnly: false, after: '',
  };
}

/** Accept new fileMode drafts and legacy readOnly drafts from storage or the planner. */
function normalizeOrchDraft(d = {}) {
  const rawFiles = typeof d.files === 'string'
    ? d.files
    : Array.isArray(d.files) ? d.files.join(', ') : '';
  const fileMode = ORCH_FILE_MODES.includes(d.fileMode)
    ? d.fileMode
    : (d.readOnly ? (normFiles(rawFiles).length ? 'read' : 'none') : 'write');
  return {
    title: String(d.title || ''),
    prompt: String(d.prompt || ''),
    agentId: String(d.agentId || ''),
    agentManual: !!d.agentManual,
    files: fileMode === 'none' ? '' : rawFiles,
    fileMode,
    readOnly: fileMode !== 'write',
    after: String(d.after || ''),
  };
}

function parseAfter(text) {
  return String(text || '')
    .split(/[^0-9]+/)
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isInteger(n) && n > 0)
    .map((n) => n - 1);
}

function normFiles(text) {
  return String(text || '')
    .split(',')
    .map((f) => f.trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, ''))
    .filter(Boolean);
}

/** Only write/control scopes can conflict; no-file and read-only tasks claim nothing. */
function draftScopes(d) {
  if (!d || d.readOnly || (d.fileMode && d.fileMode !== 'write')) return [];
  const f = normFiles(d.files);
  return f.length ? f : ['*'];
}

function scopesOverlap(a, b) {
  if (a === '*' || b === '*') return true;
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
}

function firstOverlap(a, b) {
  for (const x of a) {
    for (const y of b) {
      if (scopesOverlap(x, y)) return { a: x, b: y };
    }
  }
  return null;
}

function draftsOverlap(a, b) {
  return !!firstOverlap(draftScopes(a), draftScopes(b));
}

function autoSequenceDrafts() {
  for (let i = 0; i < S.orchDrafts.length; i++) {
    for (let j = i + 1; j < S.orchDrafts.length; j++) {
      const a = S.orchDrafts[i];
      const b = S.orchDrafts[j];
      if (!draftsOverlap(a, b)) continue;
      const aAfter = parseAfter(a.after);
      const bAfter = parseAfter(b.after);
      if (aAfter.includes(j) || bAfter.includes(i)) continue;
      const set = new Set(bAfter);
      set.add(i);
      b.after = [...set].sort((x, y) => x - y).map((n) => n + 1).join(', ');
    }
  }
  saveOrchDrafts();
  renderOrchDrafts();
}

function orchDraftKey() {
  return 'sc.orchDrafts.' + (S.selected || '');
}

function initOrchDrafts() {
  try {
    const v = JSON.parse(localStorage.getItem(orchDraftKey()) || 'null');
    if (Array.isArray(v) && v.length) {
      S.orchDrafts = v.map(normalizeOrchDraft);
      return;
    }
  } catch { /* ignore */ }
  S.orchDrafts = [defaultOrchDraft()];
}

function saveOrchDrafts() {
  if (!S.selected) return;
  try {
    localStorage.setItem(orchDraftKey(), JSON.stringify(S.orchDrafts));
  } catch { /* ignore */ }
}

function addIssueToOrchestrate(item) {
  const p = project();
  if (!p) return alert('Pick a project first');
  if (!item) return;
  const title = String(item.title || '').trim() || 'Issue';
  const body = String(item.prompt || '').trim() || String(item.description || '').trim();
  const text = body && body !== title ? `${title}\n\n${body}` : title;
  setView('orchestrate');
  const box = $('#orch-task');
  const st = $('#orch-status');
  if (box) {
    const cur = box.value.trim();
    if (cur && cur.includes(text)) {
      if (st) st.textContent = `Issue "${title}" is already in the task splitter`;
    } else {
      box.value = cur ? `${cur}\n\n${text}` : text;
      if (st) st.textContent = `Issue "${title}" added to the task splitter — press Split task`;
    }
    box.focus();
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  } else if (st) {
    st.textContent = `Issue "${title}" added to the task splitter`;
  }
}

function renderOrchDrafts() {
  const box = $('#orch-drafts');
  if (!box) return;
  fillSplitAgentSelect();
  box.innerHTML = '';
  const p = project();
  $('#orch-project').textContent = p ? `${p.name} · manual parallel dispatch` : 'pick a project';

  S.orchDrafts.forEach((d, idx) => {
    const card = el('div', 'orch-draft');
    const head = el('div', 'orch-draft-head');

    const title = document.createElement('input');
    title.className = 'orch-draft-title';
    title.placeholder = `Subtask ${idx + 1} title`;
    title.value = d.title || '';
    title.addEventListener('input', () => { d.title = title.value; saveOrchDrafts(); });

    const sel = document.createElement('select');
    sel.className = 'orch-agent';
    for (const a of S.agents) {
      const o = document.createElement('option');
      o.value = a.id;
      o.textContent = a.label + (a.available ? '' : ' (missing)');
      o.disabled = !a.available;
      if (a.id === d.agentId) o.selected = true;
      sel.append(o);
    }
    if (!d.agentId) {
      const picked = pickLeastUsedAgent();
      if (picked) { d.agentId = picked; sel.value = picked; }
    }
    sel.addEventListener('change', () => { d.agentId = sel.value; d.agentManual = true; saveOrchDrafts(); });

    const rm = el('button', 'ghost danger', '✕');
    rm.type = 'button';
    rm.title = 'Remove subtask';
    rm.addEventListener('click', () => {
      S.orchDrafts.splice(idx, 1);
      if (!S.orchDrafts.length) S.orchDrafts = [defaultOrchDraft()];
      saveOrchDrafts();
      renderOrchDrafts();
    });

    head.append(title, sel, rm);

    const meta = el('div', 'orch-draft-meta');
    const mode = document.createElement('select');
    mode.className = 'orch-file-mode';
    mode.title = 'Choose file intent: no files, read-only reference, or exclusive write control';
    for (const [value, label] of ORCH_FILE_LABELS) {
      const o = document.createElement('option');
      o.value = value;
      o.textContent = label;
      if (d.fileMode === value) o.selected = true;
      mode.append(o);
    }
    mode.addEventListener('change', () => {
      d.fileMode = mode.value;
      d.readOnly = d.fileMode !== 'write';
      if (d.fileMode === 'none') d.files = '';
      saveOrchDrafts();
      renderOrchDrafts();
    });

    const files = document.createElement('input');
    files.className = 'orch-files';
    files.disabled = d.fileMode === 'none';
    files.placeholder = d.fileMode === 'read'
      ? 'Reference paths (comma separated; optional)'
      : 'Files / paths to modify (comma separated; empty = whole repo)';
    files.title = d.fileMode === 'read'
      ? 'Read-only reference files — no control or lock required'
      : 'Files this subtask will modify (exclusive control)';
    files.value = d.files || '';
    files.addEventListener('input', () => { d.files = files.value; saveOrchDrafts(); });

    const after = document.createElement('input');
    after.className = 'orch-after';
    after.placeholder = 'after #…';
    after.title = 'Run this subtask after these subtask numbers (e.g. 1,2)';
    after.value = d.after || '';
    after.addEventListener('input', () => { d.after = after.value; saveOrchDrafts(); });

    meta.append(mode, files, after);
    const fileHelp = el('div', 'orch-file-help orch-mode-' + d.fileMode, ORCH_FILE_HELP[d.fileMode]);

    const ta = document.createElement('textarea');
    ta.className = 'orch-prompt';
    ta.placeholder = 'Prompt to type into the agent…';
    ta.value = d.prompt || '';
    ta.addEventListener('input', () => { d.prompt = ta.value; saveOrchDrafts(); });

    card.append(head, meta, fileHelp, ta);
    box.append(card);
  });
}

function renderOrchRun() {
  const box = $('#orch-run-box');
  if (!box) return;
  box.innerHTML = '';
  const run = S.orchRun;
  if (!run || !Array.isArray(run.subtasks) || !run.subtasks.length) {
    const pb = $('#orch-pause');
    if (pb) pb.style.display = 'none';
    const row = el('div', 'orch-empty-row');
    row.append(el('span', 'orch-empty-label', 'Dispatch'));
    box.append(row);
    const st = $('#orch-status');
    if (st && !st.textContent) st.textContent = 'No active run — add subtasks above, then press Dispatch.';
    return;
  }
  const head = el('div', 'orch-run-head');
  const modeLabel = run.mode === 'worktree' ? 'git worktrees' : 'shared folder';
  head.append(el('span', '', `Run ${run.id || ''}`), el('span', 'hint', `${run.subtasks.length} subtasks · ${modeLabel}`));
  if (run.paused) head.append(el('span', 'orch-pill working', 'paused'));

  const runActions = el('div', 'orch-run-actions');
  const sessionNames = [...new Set((run.subtasks || []).map((t) => t.session).filter(Boolean))];
  if (sessionNames.length) {
    const closeWins = el('button', 'ghost orch-close-windows', 'Close all windows');
    closeWins.type = 'button';
    closeWins.title = `Close all ${sessionNames.length} terminal window${sessionNames.length > 1 ? 's' : ''} spawned by this run`;
    closeWins.addEventListener('click', closeOrchWindows);
    runActions.append(closeWins);
  }
  const clearRun = el('button', 'ghost danger orch-run-x', '✕');
  clearRun.type = 'button';
  clearRun.title = 'Clear this run';
  clearRun.setAttribute('aria-label', 'Clear this run');
  clearRun.addEventListener('click', clearOrchRun);
  runActions.append(clearRun);
  head.append(runActions);
  box.append(head);
  const pauseBtn = $('#orch-pause');
  if (pauseBtn) {
    pauseBtn.style.display = '';
    pauseBtn.textContent = run.paused ? 'Resume' : 'Pause';
  }
  if (run.warning) box.append(el('div', 'orch-warning', run.warning));
  const stEl = $('#orch-status');
  if (stEl && stEl.textContent === 'No active run — add subtasks above, then press Dispatch.') stEl.textContent = '';

  for (const t of run.subtasks) {
    const card = el('div', 'orch-card orch-' + t.status);
    const top = el('div', 'orch-card-top');
    top.append(el('span', 'orch-pill ' + t.status, ORCH_STATUS[t.status] || t.status));
    top.append(el('span', 'orch-title', t.title || t.id));
    top.append(el('span', 'orch-agent-label', t.agentLabel || t.agentId || ''));
    if (t.session) {
      const open = el('button', 'ghost orch-open', 'open');
      open.type = 'button';
      open.title = `Open ${t.session}`;
      open.addEventListener('click', () => {
        if (terms.has(t.session)) activateTerm(t.session);
        else attachTerminal(t.session, `${t.agentLabel || 'agent'} · ${project() ? project().name : ''}`);
      });
      top.append(open);
    }
    if (t.status === 'exited' || t.status === 'conflict') {
      const retry = el('button', 'ghost orch-open', 'retry');
      retry.type = 'button';
      retry.title = 'Retry this subtask';
      retry.addEventListener('click', async () => {
        const p = project();
        if (!p) return;
        retry.disabled = true;
        try {
          const res = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate/retry`, {
            method: 'POST',
            body: JSON.stringify({ id: t.id }),
          });
          S.orchRun = res.run;
          S.orchHistory = res.history || [];
          renderOrchRun();
        } catch (e) {
          alert(e.message);
        }
      });
      top.append(retry);
    }
    card.append(top);
    const bits = [];
    if (t.fileMode === 'none' || (t.readOnly && !(t.files && t.files.length))) {
      bits.push('no files needed');
    } else if (t.fileMode === 'read' || t.readOnly) {
      bits.push('reference (read-only): ' + t.files.join(', '));
    } else if (t.files && t.files.length) {
      bits.push(t.files.join(', '));
    } else {
      bits.push('whole repo');
    }
    if (t.dependsOn && t.dependsOn.length) bits.push('after ' + t.dependsOn.join(', '));
    if (bits.length) card.append(el('div', 'orch-meta-line', bits.join(' · ')));
    if (t.summary) card.append(el('div', 'orch-summary', t.summary));
    else if (t.prompt) card.append(el('div', 'orch-prompt-preview', t.prompt.slice(0, 200)));
    box.append(card);
  }

  if (Array.isArray(S.orchHistory) && S.orchHistory.length) {
    const hwrap = el('div', 'orch-history');
    const hh = el('div', 'orch-run-head');
    hh.append(el('span', '', 'History'));
    const hclr = el('button', 'ghost orch-history-clear', 'remove all');
    hclr.type = 'button';
    hclr.title = 'Remove all run history';
    hclr.addEventListener('click', async () => {
      const p = project();
      if (!p) return;
      try {
        const res = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate/history/clear`, { method: 'POST' });
        S.orchRun = res.run;
        S.orchHistory = res.history || [];
        renderOrchRun();
      } catch (e) {
        alert(e.message);
      }
    });
    hh.append(hclr);
    hwrap.append(hh);
    for (const hr of S.orchHistory.slice(0, 8)) {
      const subs = hr.subtasks || [];
      const done = subs.filter((x) => x.status === 'done').length;
      const bad = subs.filter((x) => x.status === 'exited' || x.status === 'conflict').length;
      const row = el('div', 'orch-history-row');
      const when = hr.createdAt ? new Date(hr.createdAt).toLocaleString() : '';
      row.append(
        el('span', 'orch-history-id', `Run ${hr.id || ''}`),
        el('span', 'hint', `${when}`),
        el('span', 'orch-history-stats', `${done}/${subs.length} done${bad ? ` · ${bad} failed` : ''}`)
      );
      hwrap.append(row);
    }
    box.append(hwrap);
  }
}

async function chunkPlanIntoOrchestrate(planPath) {
  const p = project();
  const status = $('#orch-plan-file-status');
  if (!p || !planPath) return;
  if (status) status.textContent = `chunking ${planPath}…`;
  try {
    await ensureAgentMetrics();
    const { subtasks } = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate/plan`, {
      method: 'POST',
      body: JSON.stringify({ planPath }),
    });
    const forced = splitAgentChoice();
    const usedAgents = [];
    S.orchDrafts = subtasks.map((t) => {
      const agentId = forced || pickLeastUsedAgent(usedAgents);
      if (!forced && agentId) usedAgents.push(agentId);
      return normalizeOrchDraft({
        title: t.title || '',
        prompt: t.prompt || '',
        agentId,
        agentManual: !!forced,
        files: t.files || '',
        fileMode: t.fileMode,
        readOnly: !!t.readOnly,
        after: t.after || '',
      });
    });
    saveOrchDrafts();
    renderOrchDrafts();
    autoSequenceDrafts();
    if (status) status.textContent = `chunked into ${S.orchDrafts.length} subtasks — review & Dispatch`;
  } catch (err) {
    if (status) status.textContent = err.message;
  }
}

async function loadOrchestrate() {
  const p = project();
  if (!p) {
    renderOrchDrafts();
    renderOrchRun();
    return;
  }
  if (S.orchProject !== p.id) {
    S.orchProject = p.id;
    initOrchDrafts();
    renderOrchDrafts();
  }
  if (!Array.isArray(S.agentMetrics)) ensureAgentMetrics();
  try {
    const { run, history } = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate`);
    S.orchRun = run;
    S.orchHistory = history || [];
  } catch (e) {
    const st = $('#orch-status');
    if (st) st.textContent = e.message;
  }
  renderOrchRun();
}

async function runOrchPlan(taskText) {
  const p = project();
  if (!p) return;
  const task = (taskText || '').trim();
  if (!task) return;
  const status = $('#orch-plan-status');
  const btn = $('#orch-plan');
  btn.disabled = true;
  status.textContent = 'planning…';
  try {
    await ensureAgentMetrics();
    const { subtasks } = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate/plan`, {
      method: 'POST',
      body: JSON.stringify({ task }),
    });
    fillSplitAgentSelect();
    const forced = splitAgentChoice();
    const usedAgents = [];
    S.orchDrafts = subtasks.map((t) => {
      const agentId = forced || pickLeastUsedAgent(usedAgents);
      if (!forced && agentId) usedAgents.push(agentId);
      return normalizeOrchDraft({
        title: t.title || '',
        prompt: t.prompt || '',
        agentId,
        agentManual: !!forced,
        files: t.files || '',
        fileMode: t.fileMode,
        readOnly: !!t.readOnly,
        after: t.after || '',
      });
    });
    saveOrchDrafts();
    renderOrchDrafts();
    status.textContent = 'plan ready — review & edit, then Dispatch';
  } catch (err) {
    status.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
}

$('#orch-plan').addEventListener('click', () => {
  const p = project();
  if (!p) return;
  const task = $('#orch-task').value.trim();
  const status = $('#orch-plan-status');
  if (!task) {
    status.textContent = 'describe the task first';
    return;
  }
  runOrchPlan(task);
});

$('#orch-pick-plan').addEventListener('click', () => {
  S.orchPickPlan = true;
  setView('plans');
});

$('#orch-split-agent').addEventListener('change', (e) => {
  S.orchSplitAgent = e.target.value || '';
  try { localStorage.setItem(ORCH_SPLIT_AGENT_KEY, S.orchSplitAgent); } catch { /* ignore */ }
  if (S.orchSplitAgent) {
    for (const d of S.orchDrafts) {
      d.agentId = S.orchSplitAgent;
      d.agentManual = true;
    }
    saveOrchDrafts();
    renderOrchDrafts();
  }
});

$('#orch-add').addEventListener('click', () => {
  if (S.orchDrafts.length >= 8) return;
  S.orchDrafts.push(defaultOrchDraft());
  saveOrchDrafts();
  renderOrchDrafts();
});

$('#orch-seq').addEventListener('click', () => {
  autoSequenceDrafts();
  $('#orch-status').textContent = 'overlaps auto-sequenced';
  setTimeout(() => { const st = $('#orch-status'); if (st.textContent === 'overlaps auto-sequenced') st.textContent = ''; }, 2000);
});

/** Build + validate dispatch payloads from the current drafts.
 *  `fileMode` states intent explicitly; `readOnly` is kept for compatibility
 *  with backends that only know no-lock vs exclusive-control scopes. */
function buildOrchSubtasks() {
  const allDrafts = S.orchDrafts.map((d, i) => ({ ...normalizeOrchDraft(d), idx: i }));
  const included = allDrafts.filter((d) => d.prompt.trim());
  if (!included.length) return { error: 'add at least one prompt' };
  for (const d of included) {
    if (parseAfter(d.after).some((n) => n >= allDrafts.length)) {
      return { error: `subtask ${d.idx + 1}: "after #…" references a subtask that does not exist` };
    }
  }
  const remap = new Map(included.map((d, i) => [d.idx, i]));
  const subs = included.map((d, i) => ({
    title: d.title,
    prompt: d.prompt,
    agentId: d.agentId,
    agentManual: !!d.agentManual,
    fileMode: d.fileMode,
    files: d.fileMode === 'none' ? [] : normFiles(d.files),
    readOnly: d.fileMode !== 'write',
    dependsOn: parseAfter(d.after)
      .map((n) => remap.get(n))
      .filter((n) => n !== undefined && n !== i),
  }));
  const error = validateOrchSubtasks(subs);
  return error ? { error } : { subs };
}

function validateOrchSubtasks(subs) {
  const avail = new Set(S.agents.filter((a) => a.available).map((a) => a.id));
  for (let i = 0; i < subs.length; i++) {
    if (!avail.has(subs[i].agentId)) return `subtask ${i + 1}: pick an available agent`;
  }
  const reaches = (from, target, seen = new Set()) => {
    for (const d of subs[from].dependsOn) {
      if (d === target) return true;
      if (seen.has(d)) continue;
      seen.add(d);
      if (reaches(d, target, seen)) return true;
    }
    return false;
  };
  const visiting = new Set();
  const done = new Set();
  const cycle = (i) => {
    if (done.has(i)) return false;
    if (visiting.has(i)) return true;
    visiting.add(i);
    for (const d of subs[i].dependsOn) if (cycle(d)) return true;
    visiting.delete(i);
    done.add(i);
    return false;
  };
  for (let i = 0; i < subs.length; i++) if (cycle(i)) return 'dependencies form a cycle';

  // Only exclusive write/control scopes need ordering. No-file and read-only
  // reference tasks never claim ownership, so they do not conflict or block.
  const scopes = subs.map((s) => (s.readOnly || s.fileMode !== 'write'
    ? []
    : (s.files.length ? s.files : ['*'])));
  for (let i = 0; i < subs.length; i++) {
    for (let j = i + 1; j < subs.length; j++) {
      const ov = firstOverlap(scopes[i], scopes[j]);
      if (!ov || reaches(i, j) || reaches(j, i)) continue;
      return (
        `subtasks ${i + 1} and ${j + 1} both control ${ov.a} — add an "after #…" dependency, ` +
        'or choose "No files needed" / "Reference files (read-only)"'
      );
    }
  }
  return null;
}

$('#orch-run').addEventListener('click', async () => {
  const p = project();
  if (!p) return;
  const status = $('#orch-status');
  status.textContent = '';
  const { subs, error } = buildOrchSubtasks();
  if (error) {
    status.textContent = error;
    return;
  }
  const btn = $('#orch-run');
  btn.disabled = true;
  status.textContent = 'dispatching…';
  try {
    const { run, history } = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate`, {
      method: 'POST',
      body: JSON.stringify({ subtasks: subs }),
    });
    S.orchRun = run;
    S.orchHistory = history || [];
    S.orchDrafts = [defaultOrchDraft()];
    saveOrchDrafts();
    renderOrchDrafts();
    renderOrchRun();
    status.textContent = 'dispatched ✓';
    setTimeout(() => { if (status.textContent === 'dispatched ✓') status.textContent = ''; }, 2000);
  } catch (err) {
    status.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});

$('#orch-pause').addEventListener('click', async () => {
  const p = project();
  const run = S.orchRun;
  if (!p || !run) return;
  const action = run.paused ? 'resume' : 'pause';
  try {
    const res = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate/${action}`, { method: 'POST' });
    S.orchRun = res.run;
    S.orchHistory = res.history || [];
    renderOrchRun();
  } catch (e) {
    alert(e.message);
  }
});

async function clearOrchRun() {
  const p = project();
  if (!p) return;
  try {
    const { run, history } = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate/clear`, { method: 'POST' });
    S.orchRun = run;
    S.orchHistory = history || [];
    renderOrchRun();
  } catch (e) {
    alert(e.message);
  }
}

async function closeOrchWindows() {
  const p = project();
  if (!p) return;
  try {
    const res = await api(`/projects/${encodeURIComponent(p.id)}/orchestrate/close-sessions`, { method: 'POST' });
    const killed = res.killed || [];
    for (const name of killed) closeTerminal(name);
    if (killed.length) {
      const gone = new Set(killed);
      S.sessions = S.sessions.filter((s) => !gone.has(s.name));
      renderSessions();
    }
    S.orchRun = res.run;
    S.orchHistory = res.history || [];
    renderOrchRun();
  } catch (e) {
    alert(e.message);
  }
}

$('#orch-clear').addEventListener('click', clearOrchRun);

/* ---------- agent tracker ---------- */

function formatMetricNumber(n) {
  return typeof n === 'number' && Number.isFinite(n) ? n.toLocaleString() : null;
}

function parseWhen(v) {
  if (v === null || v === undefined || v === '') return null;
  let value = v;
  if (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim())) value = Number(value);
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) return null;
    if (value < 1e12) value *= 1000; // seconds → milliseconds
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function timeAgo(v) {
  const d = parseWhen(v);
  if (!d) return { text: 'Unknown', title: 'No time reported' };
  const diffMs = Date.now() - d.getTime();
  const future = diffMs < 0;
  const sec = Math.abs(diffMs) / 1000;
  let text;
  if (sec < 45) text = future ? 'in a moment' : 'just now';
  else if (sec < 3600) text = `${Math.round(sec / 60)} min`;
  else if (sec < 86400) text = `${Math.round(sec / 3600)} h`;
  else if (sec < 86400 * 30) text = `${Math.round(sec / 86400)} d`;
  else text = d.toLocaleDateString();
  if (sec >= 45 && sec < 86400 * 30) text = future ? `in ${text}` : `${text} ago`;
  return { text, title: d.toLocaleString() };
}

function statusInfo(status) {
  const s = String(status || '').trim().toLowerCase();
  if (['active', 'busy', 'working', 'running', 'dispatching'].includes(s)) {
    return { text: s, cls: 'busy', dot: 'busy' };
  }
  if (['idle', 'ready', 'online', 'available'].includes(s)) {
    return { text: s, cls: 'idle', dot: 'idle' };
  }
  if (['offline', 'exited', 'failed', 'disabled'].includes(s)) {
    return { text: s, cls: 'offline', dot: 'exited' };
  }
  if (['error', 'unavailable'].includes(s)) {
    return { text: s, cls: 'offline', dot: 'exited' };
  }
  return { text: s || 'unknown', cls: 'unknown', dot: '' };
}

function agentBar(pct, tone, label) {
  const wrap = el('div', 'agent-progress-wrap');
  const bar = el('div', 'agent-progress');
  const fill = el('div', 'agent-progress-fill ' + tone);
  fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
  bar.append(fill);
  wrap.append(bar, el('span', 'agent-progress-pct', label));
  return wrap;
}

function agentMetric(card, label, value, extra, note) {
  const row = el('div', 'agent-metric');
  const top = el('div', 'agent-metric-top');
  top.append(el('span', 'agent-metric-label', label), el('span', 'agent-metric-value', value));
  row.append(top);
  if (extra) row.append(extra);
  if (note) row.append(el('div', 'agent-metric-note', note));
  card.append(row);
}

function metricUnavailable(a, value) {
  // Distinguish "real value is absent" from "provider is unavailable/error".
  // 0 is a real value and should be shown.
  if (value !== null && value !== undefined) return false;
  return !!(a && (a.unavailable || a.error));
}

function metricDisplay(a, value, fallback) {
  if (value === null || value === undefined) {
    return metricUnavailable(a, value) ? (fallback || 'Unavailable') : '—';
  }
  return formatMetricNumber(value);
}

function renderAgentCard(a) {
  const card = el('article', 'agent-card');
  const info = statusInfo(a && a.status);
  const head = el('div', 'agent-card-head');
  const title = el('div', 'agent-card-title');
  title.append(el('div', 'agent-name', (a && (a.name || a.label || a.id)) || 'Unknown agent'));
  if (a && a.id) title.append(el('div', 'agent-id', String(a.id)));
  const badge = el('span', 'agent-badge ' + info.cls);
  badge.append(el('span', 'dot ' + info.dot), el('span', '', info.text));
  head.append(title, badge);
  card.append(head);

  const providerIssue = a && a.unavailable ? String(a.error || 'Usage unavailable') : '';
  const details = a && a.details && typeof a.details === 'object' ? a.details : null;
  const isShell = a && a.id === 'shell';

  const ompLimits = details && Array.isArray(details.ompLimits) ? details.ompLimits : null;
  if (ompLimits && ompLimits.length) {
    for (const lim of ompLimits) {
      const pct = typeof lim.usedFraction === 'number' ? Math.round(Math.min(1, Math.max(0, lim.usedFraction)) * 100) : null;
      const tone = 'credits' + (pct !== null && pct >= 90 ? ' bad' : pct !== null && pct >= 65 ? ' warn' : '');
      let value;
      if (typeof lim.limit === 'number' && lim.limit > 0) {
        const used = typeof lim.used === 'number' ? lim.used : null;
        value = used !== null ? `${formatMetricNumber(used)} / ${formatMetricNumber(lim.limit)}` : `${formatMetricNumber(lim.limit)}`;
      } else if (pct !== null) {
        value = `${pct}% used`;
      } else {
        value = '—';
      }
      let note = '';
      if (lim.resetsAt) { const r = timeAgo(lim.resetsAt); note = `Resets ${r.text}`; }
      if (lim.unit) note = note ? `${note} · ${lim.unit}` : lim.unit;
      agentMetric(card, lim.label || lim.windowLabel || 'Usage limit', value, pct !== null ? agentBar(pct, tone, `${pct}% used`) : null, note || null);
    }
  } else if (details && details.noLimitsReported) {
    agentMetric(card, 'Usage limits', 'No limits reported');
  }

  const credits = formatMetricNumber(a ? a.creditsRemaining : null);
  const creditsTotal = a && a.creditsTotal;
  const creditsLabel = (a && a.creditsLabel) || 'Credits used';
  const creditsUnit = (a && a.creditsUnit) || '';
  if (a && a.limitReached) {
    let note = '';
    if (a.limitResetAt) {
      const reset = timeAgo(a.limitResetAt);
      note = `Resets ${reset.text}`;
    }
    if (providerIssue) note = note ? `${note} · ${providerIssue}` : providerIssue;
    agentMetric(
      card,
      creditsLabel || 'Limit',
      'Limit reached',
      agentBar(100, 'credits bad', '100% used'),
      note
    );
  } else if (a && a.unlimited) {
    const note = providerIssue && !isShell ? providerIssue : '';
    agentMetric(
      card,
      creditsLabel,
      'Unlimited',
      agentBar(0, 'credits', '0% used'),
      note
    );
  } else if (credits === null) {
    const note = providerIssue && !isShell ? providerIssue : '';
    const status = a && a.creditsStatus ? String(a.creditsStatus) : '';
    agentMetric(
      card,
      creditsLabel,
      status || (metricUnavailable(a, a ? a.creditsRemaining : null) && !isShell ? 'Unavailable' : '—'),
      null,
      note
    );
  } else if (typeof creditsTotal === 'number' && Number.isFinite(creditsTotal) && creditsTotal > 0) {
    const used = Math.max(0, Math.min(creditsTotal, creditsTotal - a.creditsRemaining));
    const pct = Math.round((used / creditsTotal) * 100);
    const tone = 'credits' + (pct >= 85 ? ' bad' : pct >= 65 ? ' warn' : '');
    let note = '';
    if (details && details.daily && details.daily.resetAt) {
      const reset = timeAgo(details.daily.resetAt);
      note = `Resets ${reset.text}`;
    }
    if (details && details.kilo && typeof details.balance === 'number') {
      const bal = details.balance;
      const balText = `Balance $${bal.toFixed(2)}${bal <= 0 ? ' (free models only)' : ''}`;
      note = note ? `${note} · ${balText}` : balText;
    }
    if (providerIssue) note = note ? `${note} · ${providerIssue}` : providerIssue;
    agentMetric(
      card,
      creditsLabel,
      `${formatMetricNumber(used)}${creditsUnit} / ${formatMetricNumber(creditsTotal)}${creditsUnit}`,
      agentBar(pct, tone, `${pct}% used`),
      note
    );
  } else if (details && details.clixad && details.freeMessages && typeof details.freeMessages.messagesLeft === 'number') {
    const fm = details.freeMessages;
    const total = typeof fm.totalMessages === 'number' && fm.totalMessages > 0 ? fm.totalMessages : null;
    const modelName = fm.label || fm.model;
    const used =
      typeof fm.usedMessages === 'number'
        ? Math.max(0, fm.usedMessages)
        : total !== null
          ? Math.max(0, total - Math.max(0, fm.messagesLeft))
          : null;
    if (total !== null && used !== null) {
      const cappedUsed = Math.min(total, used);
      const pct = Math.max(0, Math.min(100, Math.round((cappedUsed / total) * 100)));
      const tone = 'tokens' + (pct >= 90 ? ' bad' : pct >= 75 ? ' warn' : '');
      agentMetric(
        card,
        `Free on ${modelName}`,
        `${formatMetricNumber(cappedUsed)} / ${formatMetricNumber(total)} used`,
        agentBar(pct, tone, `${pct}% used`)
      );
    } else if (used !== null) {
      agentMetric(card, `Free on ${modelName}`, `${formatMetricNumber(used)} used`);
    } else {
      agentMetric(card, `Free on ${modelName}`, '—');
    }
  } else {
    let note = '';
    if (details && details.clixad) {
      const parts = [];
      const ft = details.freeTier;
      const fm = details.freeMessages;
      if (fm && typeof fm.messagesLeft === 'number' && fm.messagesLeft > 0) {
        const used =
          typeof fm.usedMessages === 'number'
            ? fm.usedMessages
            : typeof fm.totalMessages === 'number'
              ? Math.max(0, fm.totalMessages - fm.messagesLeft)
              : null;
        parts.push(
          used !== null
            ? `Free on ${fm.label || fm.model} today: ${formatMetricNumber(used)} used.`
            : `Free on ${fm.label || fm.model} today: free messages available.`
        );
      } else if (fm && typeof fm.messagesLeft === 'number') {
        parts.push(`Today's free messages on ${fm.label || fm.model} are used up.`);
      } else if (ft && typeof ft.creditsLeft === 'number' && ft.creditsLeft > 0) {
        parts.push(`Free limit ${formatMetricNumber(ft.creditsLeft)} left`);
      } else if (ft && ft.adNeeded) {
        parts.push('Free limit needs the terminal ad');
      }
      if (typeof details.earnedUsdToday === 'number' && details.earnedUsdToday > 0) {
        const max = typeof details.maxRewardUsdPerDay === 'number' ? ` / $${details.maxRewardUsdPerDay.toFixed(2)}` : '';
        parts.push(`Earned $${details.earnedUsdToday.toFixed(2)}${max} today`);
      }
      if (parts.length) note = parts.join(' · ');
    }
    if (details && typeof details.creditCredits === 'number') note = `Bonus/credit balance: ${formatMetricNumber(details.creditCredits)}`;
    if (providerIssue) note = note ? `${note} · ${providerIssue}` : providerIssue;
    agentMetric(card, 'Credits remaining', credits, null, note);
  }

  const tokens = formatMetricNumber(a ? a.tokensUsed : null);
  const tokensLimit = a && a.tokensLimit;
  if (tokens === null) {
    agentMetric(card, 'Tokens used', metricUnavailable(a, a ? a.tokensUsed : null) && !isShell ? 'Unavailable' : '—');
  } else if (typeof tokensLimit === 'number' && Number.isFinite(tokensLimit) && tokensLimit > 0) {
    const pct = Math.round((a.tokensUsed / tokensLimit) * 100);
    const tone = 'tokens' + (pct >= 90 ? ' bad' : pct >= 75 ? ' warn' : '');
    agentMetric(
      card,
      'Tokens used',
      `${tokens} / ${formatMetricNumber(tokensLimit)}`,
      agentBar(pct, tone, `${pct}% used`)
    );
  } else {
    let note = '';
    if (details && details.localFallback) note = 'Local session total';
    else if (details && typeof details.tokensInput === 'number') {
      note = `In ${formatMetricNumber(details.tokensInput)} · Out ${formatMetricNumber(details.tokensOutput || 0)}`;
      const extra = (details.tokensReasoning || 0) + (details.tokensCacheRead || 0) + (details.tokensCacheWrite || 0);
      if (extra > 0) note += ` · Other ${formatMetricNumber(extra)}`;
      if (typeof details.tokensToday === 'number') note += ` · Today ${formatMetricNumber(details.tokensToday)}`;
    } else if (details && typeof details.inputTokens === 'number') {
      note = `In ${formatMetricNumber(details.inputTokens || 0)} · Out ${formatMetricNumber(details.outputTokens || 0)}`;
    }
    agentMetric(card, 'Tokens used', tokens, null, note);
  }

  const foot = el('div', 'agent-card-foot');
  const reqVal = formatMetricNumber(a ? a.requestCount : null);
  const requests = el('div', 'agent-foot-item');
  const reqLabel = a && (a.id === 'opencode' || a.id === 'clixad') ? 'Sessions' : 'Requests';
  requests.append(
    el('span', 'agent-foot-label', reqLabel),
    el('span', 'agent-foot-value', reqVal === null ? (metricUnavailable(a, a ? a.requestCount : null) && !isShell ? 'Unavailable' : '—') : reqVal)
  );
  const active = timeAgo(a ? a.lastActive : null);
  const last = el('div', 'agent-foot-item');
  const lastVal = el('span', 'agent-foot-value', active.text);
  lastVal.title = active.title;
  last.append(el('span', 'agent-foot-label', 'Last active'), lastVal);
  foot.append(requests, last);
  if (a && typeof a.liveSessions === 'number' && a.liveSessions > 0) {
    const live = el('div', 'agent-foot-item');
    live.append(el('span', 'agent-foot-label', 'Live sessions'), el('span', 'agent-foot-value', String(a.liveSessions)));
    foot.append(live);
  }
  if (a && a.source) {
    const src = el('div', 'agent-foot-item agent-foot-source');
    const srcVal = el('span', 'agent-foot-value', String(a.source));
    srcVal.title = String(a.source);
    src.append(el('span', 'agent-foot-label', 'Source'), srcVal);
    foot.append(src);
  }
  card.append(foot);

  if (providerIssue && credits !== null) {
    // Credits/tokens were shown but there was still a partial issue (e.g. freebuff stats failed).
    card.append(el('div', 'agent-card-note', providerIssue));
  }
  return card;
}

function agentStateBox(kind, icon, heading, message, actionLabel, action) {
  const box = el('div', 'agents-state' + (kind ? ' ' + kind : ''));
  if (icon) box.append(el('div', 'agents-state-icon', icon));
  if (heading) box.append(el('h3', '', heading));
  if (message) box.append(el('p', 'agents-state-msg', message));
  if (actionLabel && action) {
    const btn = el('button', 'orch-primary', actionLabel);
    btn.type = 'button';
    btn.addEventListener('click', action);
    box.append(btn);
  }
  return box;
}

function syncAgentRefreshBtn() {
  const btn = $('#agents-refresh');
  if (!btn) return;
  btn.disabled = S.agentMetricsLoading;
  btn.textContent = S.agentMetricsLoading ? 'Refreshing…' : '↻ Refresh';
}

function renderAgentTracker() {
  const box = $('#agents-content');
  if (!box) return;
  const hint = $('#agents-updated');
  box.innerHTML = '';

  if (S.agentMetricsLoading && !S.agentMetrics) {
    if (hint) hint.textContent = 'loading agent metrics…';
    const state = el('div', 'agents-state');
    state.append(
      el('div', 'agents-spinner'),
      el('h3', '', 'Loading agent metrics…'),
      el('p', 'agents-state-msg', 'Fetching credits, tokens, and activity for every agent.')
    );
    box.append(state);
    return;
  }

  if (S.agentMetricsError) {
    if (hint) hint.textContent = 'could not load agent metrics';
    box.append(
      agentStateBox(
        'agents-error',
        '⚠',
        'Could not load agent metrics',
        S.agentMetricsError,
        'Retry',
        () => loadAgentMetrics()
      )
    );
    return;
  }

  const list = S.agentMetrics || [];
  if (!list.length) {
    if (hint) hint.textContent = 'no agents to show';
    box.append(
      agentStateBox(
        '',
        '◌',
        'No agents to track yet',
        'Add agents in agents.json, then refresh to see them here.',
        'Refresh',
        () => loadAgentMetrics()
      )
    );
    return;
  }

  if (hint) {
    const when = timeAgo(S.agentMetricsUpdatedAt);
    const count = `${list.length} agent${list.length === 1 ? '' : 's'}`;
    hint.textContent = S.agentMetricsUpdatedAt
      ? `${count} · metrics updated ${when.text}`
      : `${count} · update time not reported`;
    hint.title = when.title;
  }

  const grid = el('div', 'agents-grid');
  for (const a of list) grid.append(renderAgentCard(a));
  box.append(grid);
}

async function ensureAgentMetrics() {
  if (Array.isArray(S.agentMetrics)) return;
  if (S.agentMetricsLoading) {
    const deadline = Date.now() + 5000;
    while (S.agentMetricsLoading && !Array.isArray(S.agentMetrics) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    return;
  }
  S.agentMetricsLoading = true;
  try {
    const data = await api('/agent-metrics');
    const raw = Array.isArray(data && data.agents)
      ? data.agents
      : Object.values(data && data.agents && typeof data.agents === 'object' ? data.agents : {});
    S.agentMetrics = raw.filter((a) => a && typeof a === 'object');
    S.agentMetricsUpdatedAt = (data && (data.updatedAt || data.updated_at)) || null;
  } catch {
    S.agentMetrics = null;
  }
  S.agentMetricsLoading = false;
}

async function loadAgentMetrics() {
  if (S.agentMetricsLoading) return;
  S.agentMetricsLoading = true;
  S.agentMetricsError = null;
  syncAgentRefreshBtn();
  if (!S.agentMetrics) renderAgentTracker();
  try {
    const data = await api('/agent-metrics');
    const raw = Array.isArray(data && data.agents)
      ? data.agents
      : Object.values(data && data.agents && typeof data.agents === 'object' ? data.agents : {});
    S.agentMetrics = raw.filter((a) => a && typeof a === 'object');
    S.agentMetricsUpdatedAt = (data && (data.updatedAt || data.updated_at)) || null;
  } catch (err) {
    S.agentMetricsError = err && err.message ? err.message : String(err || 'Request failed');
    S.agentMetrics = null;
    S.agentMetricsUpdatedAt = null;
  }
  S.agentMetricsLoading = false;
  renderAgentTracker();
  syncAgentRefreshBtn();
}

$('#agents-refresh').addEventListener('click', () => loadAgentMetrics());

/* ---------- computer stats ---------- */

function formatBytes(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = n;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return `${value.toFixed(i === 0 ? 0 : value >= 100 ? 0 : 1)} ${units[i]}`;
}

function formatUptime(seconds) {
  const sec = Math.max(0, Math.round(Number(seconds) || 0));
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const bits = [];
  if (days) bits.push(`${days}d`);
  if (hours) bits.push(`${hours}h`);
  if (mins || !bits.length) bits.push(`${mins}m`);
  return bits.join(' ');
}

function systemBar(pct, label) {
  const value = typeof pct === 'number' && Number.isFinite(pct) ? pct : 0;
  const tone = 'credits' + (value >= 85 ? ' bad' : value >= 65 ? ' warn' : '');
  return agentBar(Math.max(0, Math.min(100, value)), tone, label || `${Math.round(value)}% used`);
}

function renderSystemStats() {
  const box = $('#system-content');
  if (!box) return;
  box.innerHTML = '';
  const hint = $('#system-updated');
  const data = S.systemStats;

  if (S.systemStatsError && !data) {
    if (hint) hint.textContent = 'could not load computer stats';
    const err = el('div', 'agents-state agents-error');
    err.append(el('div', 'agents-state-icon', '⚠'), el('h3', '', 'Could not load computer stats'), el('p', 'agents-state-msg', S.systemStatsError));
    box.append(err);
    return;
  }

  if (!data) {
    if (hint) hint.textContent = 'loading computer stats…';
    const loading = el('div', 'agents-state');
    loading.append(el('div', 'agents-spinner'), el('h3', '', 'Loading computer stats…'), el('p', 'agents-state-msg', 'Reading CPU, memory, disk, and load.'));
    box.append(loading);
    return;
  }

  if (hint) {
    const when = timeAgo(S.systemStatsUpdatedAt || data.updatedAt);
    hint.textContent = `${data.hostname || 'localhost'} · updated ${when.text}`;
    hint.title = when.title;
  }

  const grid = el('div', 'agents-grid');

  const cpu = data.cpu || {};
  const cpuCard = el('article', 'agent-card');
  const cpuHead = el('div', 'agent-card-head');
  const cpuTitle = el('div', 'agent-card-title');
  cpuTitle.append(el('div', 'agent-name', 'CPU'));
  if (cpu.model) cpuTitle.append(el('div', 'agent-id', `${cpu.model}${cpu.cores ? ` · ${cpu.cores} cores` : ''}`));
  cpuHead.append(cpuTitle);
  cpuCard.append(cpuHead);
  const cpuPct = typeof cpu.usagePercent === 'number' ? cpu.usagePercent : null;
  agentMetric(cpuCard, 'Usage', cpuPct === null ? '—' : `${cpuPct.toFixed(1)}%`, cpuPct === null ? null : systemBar(cpuPct));
  agentMetric(cpuCard, 'Load average', cpu.load1 !== undefined
    ? `${Number(cpu.load1).toFixed(2)} · ${Number(cpu.load5).toFixed(2)} · ${Number(cpu.load15).toFixed(2)}`
    : '—');
  grid.append(cpuCard);

  const mem = data.memory || {};
  const memCard = el('article', 'agent-card');
  const memHead = el('div', 'agent-card-head');
  const memTitle = el('div', 'agent-card-title');
  memTitle.append(el('div', 'agent-name', 'Memory'));
  memHead.append(memTitle);
  memCard.append(memHead);
  const memPct = typeof mem.percent === 'number' ? mem.percent : null;
  let memNote = '';
  if (data.swap && data.swap.total > 0) {
    memNote = `Swap ${formatBytes(data.swap.used)} / ${formatBytes(data.swap.total)}`;
  }
  agentMetric(
    memCard,
    'Used',
    mem.total ? `${formatBytes(mem.used)} / ${formatBytes(mem.total)}` : '—',
    memPct === null ? null : systemBar(memPct),
    memNote
  );
  agentMetric(memCard, 'Free', formatBytes(mem.free));
  grid.append(memCard);

  const disks = Array.isArray(data.disks) ? data.disks : (data.disk ? [data.disk] : []);
  for (const disk of disks) {
    const diskCard = el('article', 'agent-card');
    const diskHead = el('div', 'agent-card-head');
    const diskTitle = el('div', 'agent-card-title');
    diskTitle.append(el('div', 'agent-name', `Disk ${disk.path || ''}`.trim()));
    diskHead.append(diskTitle);
    diskCard.append(diskHead);
    const diskPct = typeof disk.percent === 'number' ? disk.percent : null;
    agentMetric(
      diskCard,
      'Used',
      `${formatBytes(disk.used)} / ${formatBytes(disk.total)}`,
      diskPct === null ? null : systemBar(diskPct),
      `Available ${formatBytes(disk.available)}`
    );
    grid.append(diskCard);
  }

  const hostCard = el('article', 'agent-card');
  const hostHead = el('div', 'agent-card-head');
  const hostTitle = el('div', 'agent-card-title');
  hostTitle.append(el('div', 'agent-name', 'Host'));
  hostHead.append(hostTitle);
  hostCard.append(hostHead);
  agentMetric(hostCard, 'Hostname', data.hostname || '—');
  agentMetric(hostCard, 'Platform', data.platform ? `${data.platform} ${data.release || ''}`.trim() : '—');
  agentMetric(hostCard, 'Uptime', formatUptime(data.uptimeSec));
  grid.append(hostCard);

  box.append(grid);
}

async function loadSystemStats() {
  if (S.systemStatsLoading) return;
  S.systemStatsLoading = true;
  S.systemStatsError = null;
  try {
    const data = await api('/system-stats');
    S.systemStats = data;
    S.systemStatsUpdatedAt = data.updatedAt || new Date().toISOString();
  } catch (err) {
    S.systemStatsError = err && err.message ? err.message : String(err || 'Request failed');
  }
  S.systemStatsLoading = false;
  renderSystemStats();
}

$('#system-refresh').addEventListener('click', () => loadSystemStats());

/* ---------- settings / notifications ---------- */

function notifyStatus(text, sticky = false) {
  const el = $('#notify-status');
  el.textContent = text;
  if (!sticky && text) setTimeout(() => { if (el.textContent === text) el.textContent = ''; }, 2500);
}

function ntfyDisplayUrl(v) {
  if (!v) return '';
  return /^https?:\/\//i.test(v) ? v : `https://ntfy.sh/${encodeURIComponent(v)}`;
}

function renderNtfyQr() {
  const url = ntfyDisplayUrl($('#ntfy-url').value.trim());
  const img = $('#ntfy-qr');
  if (!url) { img.removeAttribute('src'); img.style.display = 'none'; return; }
  img.style.display = 'block';
  img.src = 'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=' + encodeURIComponent(url);
}

function randomTopic() {
  const a = new Uint8Array(5);
  crypto.getRandomValues(a);
  return 'supercode-' + [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function saveNotifySettings() {
  const { settings } = await api('/settings', {
    method: 'POST',
    body: JSON.stringify({
      ntfyUrl: $('#ntfy-url').value.trim(),
      notifyMinutes: Number($('#ntfy-minutes').value) || 2,
      notifyEnabled: $('#ntfy-enabled').checked,
    }),
  });
  S.settings = settings;
  $('#ntfy-url').value = settings.ntfyUrl || '';
  $('#ntfy-minutes').value = settings.notifyMinutes || 2;
  $('#ntfy-enabled').checked = settings.notifyEnabled !== false;
  renderNtfyQr();
  return settings;
}

for (const b of document.querySelectorAll('.settings-btn')) {
  b.addEventListener('click', async () => {
    const dlg = $('#settings-dialog');
    $('#ntfy-url').value = S.settings.ntfyUrl || '';
    $('#ntfy-minutes').value = S.settings.notifyMinutes || 2;
    $('#ntfy-enabled').checked = S.settings.notifyEnabled !== false;
    $('#notify-status').textContent = '';
    dlg.showModal();
    // Give every install its own topic the first time the dialog is opened.
    if (!$('#ntfy-url').value) {
      $('#ntfy-url').value = randomTopic();
      try { await saveNotifySettings(); } catch { notifyStatus('could not save topic', true); }
    }
    renderNtfyQr();
  });
}
// Terminal font size: applies to every open terminal and persists.
const fontSizeInput = $('#term-font-size');
if (fontSizeInput) {
  const applyFontSize = (size) => {
    const clamped = Math.min(32, Math.max(8, Number(size) || 13));
    for (const t of terms.values()) {
      t.term.options.fontSize = clamped;
      resizeTerm(t);
    }
    $('#term-font-size-value').textContent = `${clamped}px`;
    const preview = $('#term-font-preview');
    if (preview) preview.style.fontSize = `${clamped}px`;
    localStorage.setItem('sc.termFontSize', String(clamped));
  };
  fontSizeInput.value = Number(localStorage.getItem('sc.termFontSize')) || 13;
  $('#term-font-size-value').textContent = `${fontSizeInput.value}px`;
  const initialPreview = $('#term-font-preview');
  if (initialPreview) initialPreview.style.fontSize = `${fontSizeInput.value}px`;
  fontSizeInput.addEventListener('input', () => applyFontSize(fontSizeInput.value));
}
$('#settings-close').addEventListener('click', () => $('#settings-dialog').close());
$('#settings-dialog').addEventListener('click', (e) => {
  if (e.target === $('#settings-dialog')) $('#settings-dialog').close();
});

$('#notify-generate').addEventListener('click', async () => {
  $('#ntfy-url').value = randomTopic();
  try { await saveNotifySettings(); notifyStatus('new topic saved ✓'); } catch (err) { notifyStatus(err.message, true); }
});

$('#notify-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  notifyStatus('saving…', true);
  try {
    await saveNotifySettings();
    notifyStatus('saved ✓');
  } catch (err) {
    notifyStatus(err.message, true);
  }
});

$('#notify-test').addEventListener('click', async () => {
  notifyStatus('sending…', true);
  try {
    await saveNotifySettings();
    await api('/notify/test', { method: 'POST' });
    notifyStatus('sent ✓');
  } catch (err) {
    notifyStatus(err.message, true);
  }
});

/* ---------- mobile drawer + key bar ---------- */

const sidebarEl = $('.sidebar');
const scrimEl = $('#scrim');

function closeSidebar() {
  if (!sidebarEl) return;
  sidebarEl.classList.remove('open');
  scrimEl.classList.remove('show');
}

$('#menu-btn').addEventListener('click', () => {
  const open = !sidebarEl.classList.contains('open');
  sidebarEl.classList.toggle('open', open);
  scrimEl.classList.toggle('show', open);
});
scrimEl.addEventListener('click', closeSidebar);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeSidebar();
});

const MOBILE_KEYS = {
  esc: '\u001b',
  tab: '\t',
  ctrlc: '\u0003',
  ctrld: '\u0004',
  up: '\u001b[A',
  down: '\u001b[B',
  right: '\u001b[C',
  left: '\u001b[D',
};
for (const b of document.querySelectorAll('.mkey')) {
  b.addEventListener('click', () => {
    const t = S.activeTerm && terms.get(S.activeTerm);
    const seq = MOBILE_KEYS[b.dataset.key];
    if (!t || !seq || !t.ws || t.ws.readyState !== 1) return;
    t.ws.send(seq);
    focusTerm(t);
  });
}
(async function boot() {
  await refresh();
  restoreProjectTerms();
  setView('terminal');
  setInterval(async () => {
    try {
      const { sessions } = await api('/sessions');
      S.sessions = sessions;
      renderSessions();
      updateProjectDots();
      if ($('#view-orchestrate').classList.contains('active') && project()) loadOrchestrate();
      if ($('#view-plans').classList.contains('active')) loadFollow();
      if ($('#view-queue').classList.contains('active')) loadQueue();
    } catch { /* offline */ }
  }, 2500);
  setInterval(() => {
    if ($('#view-system').classList.contains('active')) loadSystemStats();
  }, 3000);
})();

/* ---------- message queue ---------- */

async function loadQueue() {
  const bar = $('#queue-list');
  if (!bar || !$('#view-queue').classList.contains('active')) return;
  const p = project();
  $('#queue-project-name').textContent = p ? `· ${p.name}` : '';
  if (!p) {
    S.queue = null;
    renderQueue();
    return;
  }
  try {
    const { queue } = await api(`/projects/${encodeURIComponent(p.id)}/queue`);
    S.queue = queue;
    renderQueue();
  } catch { /* offline */ }
}

function renderQueue() {
  const q = S.queue || { enabled: false, items: [], events: [] };
  const startBtn = $('#queue-start');
  startBtn.textContent = q.enabled ? 'Stop' : 'Start';
  startBtn.classList.toggle('active', !!q.enabled);
  startBtn.disabled = !q.enabled && !q.items.some((x) => x.status === 'queued');
  const pending = q.items.filter((x) => x.status === 'queued').length;
  const working = q.items.find((x) => x.status === 'working');
  $('#queue-status').textContent = q.enabled
    ? (working ? `Working on “${working.text.slice(0, 40)}”${pending ? ` · ${pending} queued` : ''}` : `Running — ${pending} queued`)
    : (pending ? `${pending} queued — press Start` : 'No messages queued.');
  const list = $('#queue-list');
  const sig = (q.items || []).map((x) => `${x.id}:${x.status}:${x.text}`).join('|');
  if (list.dataset.sig === sig && list.dataset.enabled === String(!!q.enabled)) return;
  list.dataset.sig = sig;
  list.dataset.enabled = String(!!q.enabled);
  list.innerHTML = '';
  (q.items || []).forEach((item, i) => {
    const li = el('li', 'queue-item');
    li.dataset.status = item.status;
    li.title = item.text + (item.error ? `\n${item.error}` : '');
    const canMove = item.status === 'queued';
    const up = el('button', 'ghost', '↑'); up.disabled = !canMove; up.title = 'Move up';
    const down = el('button', 'ghost', '↓'); down.disabled = !canMove; down.title = 'Move down';
    const rm = el('button', 'ghost danger', '✕'); rm.disabled = item.status === 'working'; rm.title = 'Remove';
    up.addEventListener('click', () => postQueue('move', { id: item.id, direction: 'up' }));
    down.addEventListener('click', () => postQueue('move', { id: item.id, direction: 'down' }));
    rm.addEventListener('click', () => postQueue('remove', { id: item.id }));
    const actions = el('div', 'queue-actions');
    actions.append(up, down, rm);
    const text = el('span', 'queue-text', item.text);
    if (item.status === 'queued') text.append(el('span', 'queue-pos', `${i + 1}.`));
    li.append(text, el('span', 'queue-status', item.status), actions);
    list.append(li);
  });
}

async function postQueue(action, body = {}) {
  const p = project();
  if (!p) return;
  const { queue } = await api(`/projects/${encodeURIComponent(p.id)}/queue/${action}`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
  S.queue = queue;
  renderQueue();
}

async function addQueueMessage() {
  const input = $('#queue-input');
  const text = input.value.trim();
  if (!text) return;
  const p = project();
  if (!p) { $('#queue-status').textContent = 'Select a project first.'; return; }
  try {
    const { queue } = await api(`/projects/${encodeURIComponent(p.id)}/queue`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    S.queue = queue;
    input.value = '';
    renderQueue();
  } catch (err) {
    $('#queue-status').textContent = err.message;
  }
}

$('#queue-form').addEventListener('submit', (e) => {
  e.preventDefault();
  addQueueMessage();
});
$('#queue-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addQueueMessage(); }
});
$('#queue-start').addEventListener('click', async () => {
  if (!project()) return;
  try { await postQueue(S.queue && S.queue.enabled ? 'stop' : 'start'); }
  catch (err) { $('#queue-status').textContent = err.message; }
});
$('#queue-clear').addEventListener('click', async () => {
  if (!project()) return;
  try { await postQueue('clear'); }
  catch (err) { $('#queue-status').textContent = err.message; }
});

/* ---------- dictation: live voice input to the active agent ----------
 * Uses the browser's speech recognition (Chrome, Edge, Safari). Only
 * settled words reach the terminal: a word is typed once a word boundary
 * appears after it in the interim result (or it finalizes), so the
 * in-progress word lives in the HUD only — no backspace/retype churn
 * while the recognizer is still guessing. If speech pauses, the trailing
 * word flushes after a short settle delay, so it is not lost waiting for
 * the next word. Pressing Enter stops dictation and submits, the same
 * gesture as typing.
 *
 * Push-to-talk: hold Space anywhere (except in a text input) or hold the
 * Dictate button itself to dictate; releasing stops the mic and delivers
 * the cleaned take (no Enter). Double-tap Space or double-click the button
 * to send instead, with Enter. PTT never moves focus — the terminal may
 * not be focused, and Space must still work.
 */
(function dictation() {
  const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const hudWrap = $('#dictate-hud-wrap');
  const hudTarget = $('#dictate-hud-target');
  const hudInterim = $('#dictate-hud-interim');
  const rawEl = $('#dictate-raw');
  const stopBtn = $('#dictate-stop');
  const openBtn = $('#dictate-open');
  let rec = null;
  let wantListening = false; // the user pressed Dictate and has not stopped
  let dictatingTo = null; // terminal dictation started on; never retarget mid-take
  let committed = ''; // transcript text already typed into the terminal
  let sessionBase = ''; // transcript text from previous recognizer sessions
  let sawResult = false; // this recognizer instance has delivered a result
  let lastFinalText = ''; // cumulative finals in this session, before interim
  let lastTranscript = ''; // latest finals + interim, before flushing
  let leadSpace = false; // prompt already had text when dictation started
  let settleTimer = null; // flush the trailing word after a pause in speech
  let ptt = false; // push-to-talk session held (Space or pointer)
  let pttStarted = false; // the current take began via PTT, so release stops it
  let pttFromPointer = false; // the held press was a pointer, not Space
  let holding = false; // pointer is down on the Dictate button
  let holdTimer = null; // distinguishes a click from a press-and-hold
  let suppressClick = false; // a click following a PTT release is not a toggle
  let lastSpaceKeyupAt = 0; // for double-tap-Space-to-send
  let takeSeq = 0; // incremented per take, to drop stale cleanup results
  let draining = false; // released: mic off, but still collecting backlog results
  let drainResolve = null; // resolves finishPttRelease when the recognizer ends
  let drainSettled = false; // trailing word already settled for this drain
  let hudHideTimer = null; // hide the HUD a few seconds after a PTT release

  function activeTarget() {
    const t = S.activeTerm && terms.get(S.activeTerm);
    return t && t.ws && t.ws.readyState === 1 ? { name: S.activeTerm, t } : null;
  }

  // The terminal dictation started on, if it is still open and connected.
  // Finals go there even if the user clicks another tab mid-take.
  function dictationTarget() {
    if (!dictatingTo || !terms.has(dictatingTo)) return null;
    const t = terms.get(dictatingTo);
    return t.ws && t.ws.readyState === 1 ? t : null;
  }

  function sendToTerminal(t, data) {
    if (t.ws && t.ws.readyState === 1) t.ws.send(data);
  }

  function setDictating(on) {
    openBtn.classList.toggle('recording', on);
    openBtn.setAttribute('aria-pressed', String(on));
    hudWrap.hidden = !on;
    if (on) {
      clearTimeout(hudHideTimer);
      hudHideTimer = null;
      // The HUD lives inside #view-terminal, so switch there so the
      // live interim text is visible.
      setView('terminal');
      hudTarget.textContent = dictatingTo;
      hudInterim.textContent = '';
      rawEl.textContent = '';
    }
  }

  function showError(msg) {
    showToast('Dictation', msg);
  }

  if (!Rec) {
    openBtn.disabled = true;
    openBtn.title = 'Speech recognition is not available in this browser. Try Chrome or Edge, on localhost or https.';
  }

  function startListening() {
    if (!Rec) return;
    const tg = activeTarget();
    if (!tg) {
      showError('No connected agent. Pick one on the left first.');
      return;
    }
    // Tear down any recognition left over from a previous take.
    if (draining) { draining = false; if (drainResolve) { const f = drainResolve; drainResolve = null; f(); } }
    if (rec) {
      try { rec.abort(); } catch { /* already dead */ }
      rec = null;
    }
    const r = new Rec();
    rec = r;
    r.lang = navigator.language || 'en-US';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (ev) => {
      if (!wantListening && !draining) return; // late final after Enter/Stop: don't type it
      if (!sawResult && committed && ev.results.length) {
        // First result of a restarted recognizer: its results reset, but
        // what we already typed stays. Anchor the new text to the
        // already-typed prefix instead of diffing against it.
        sessionBase = committed;
        lastFinalText = ''; // new session: finals accumulate from scratch
      }
      sawResult = true;
      // Finals: type each new final slot as it lands. `committed` is the
      // dedup — a final that was already typed is a no-op. Tracking by
      // accumulated finals (not a prefix diff) keeps repeated words:
      // "go go" has two distinct final slots, both typed.
      let finals = '';
      for (const res of ev.results) if (res.isFinal) finals += res[0].transcript;
      if (finals && finals !== lastFinalText) {
        lastFinalText = finals;
        flushSegment(sessionBase + finals);
      }
      // Interim: type words only once a boundary appears after them.
      let interim = '';
      for (const res of ev.results) if (!res.isFinal) interim += res[0].transcript;
      const interimText = sessionBase + lastFinalText + interim;
      const cut = interimText.lastIndexOf(' ');
      if (cut >= 0) flushSegment(interimText.slice(0, cut + 1));
      lastTranscript = interimText;
      // ...but if speech pauses, the trailing word flushes on its own
      // instead of waiting for the next word (or never arriving).
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        if (wantListening || draining) flushSegment(lastTranscript);
      }, 450);
      const tail = lastTranscript.slice(committed.length).trim();
      hudInterim.textContent = tail ? '… ' + tail : '';
      rawEl.textContent = lastTranscript.trim(); // RAW: exactly what was captured, fillers and all
    };
    r.onerror = (ev) => {
      if (draining) { // unblock finishPttRelease; onend will follow
        settleDrain();
        return;
      }
      if (ev.error === 'no-speech' || ev.error === 'aborted') return;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        wantListening = false;
        showError('Microphone permission was denied.');
      } else {
        showError('Speech error: ' + ev.error);
      }
    };
    r.onend = () => {
      if (draining && rec === r) { settleDrain(); return; }
      // Browsers stop after a pause in speech; restart while the user still
      // wants it — but only if this recognition is still the current one.
      if (wantListening && rec === r) {
        sawResult = false; // next result is a fresh session: results reset
        try { r.start(); return; } catch { /* fall through */ }
      }
      wantListening = false;
      setDictating(false);
    };
    try {
      r.start();
      wantListening = true;
      draining = false;
      drainSettled = false;
      drainResolve = null;
      dictatingTo = tg.name;
      committed = '';
      takeSeq++;
      sessionBase = '';
      sawResult = false;
      lastFinalText = '';
      lastTranscript = '';
      leadSpace = promptHasText(tg.t);
      clearTimeout(settleTimer);
      setDictating(true);
      if (!pttStarted) focusTerm(tg.t); // toggle start: focus the terminal for Enter
    } catch (err) {
      showError('Could not start the microphone: ' + err.message);
    }
  }

  // Type `target` into the terminal, only if it extends what was typed.
  // Text is append-only here: repeated words ("go go") are typed twice
  // because each flush carries its own segment, not a prefix diff.
  // A revision of the last word (e.g. "wurld" -> "world") still
  // backspaces the diverged tail and retypes.
  function flushSegment(target) {
    // `draining` covers the backlog after release: keyup already cleared
    // pttStarted, but late finals/interims must still buffer, not type raw.
    if (pttStarted || draining) return;
    const t = dictationTarget();
    if (!t || !target) return;
    if (target === committed) return;
    if (committed.startsWith(target)) return; // interim flushed ahead of finals: already typed
    if (!target.startsWith(committed)) {
      // Revision: backspace the diverged tail, then retype from there.
      let common = 0;
      const max = Math.min(committed.length, target.length);
      while (common < max && committed[common] === target[common]) common++;
      const data = '\u007f'.repeat(committed.length - common) + target.slice(common);
      if (data) sendToTerminal(t, data);
      committed = target;
      return;
    }
    let suffix = target.slice(committed.length);
    // First word: the transcript starts bare, so add a separator only if
    // the prompt already had text when dictation started.
    if (committed === '' && leadSpace && suffix && !suffix.startsWith(' ')) suffix = ' ' + suffix;
    if (suffix) sendToTerminal(t, suffix);
    committed = target;
  }

  // Does the prompt line already hold typed text (not just a prompt
  // glyph)? Read once, before anything is typed — later reads would lag
  // behind the keystrokes we just sent.
  function promptHasText(t) {
    try {
      const buf = t.term.buffer.active;
      const line = buf.getLine(buf.viewportY + buf.cursorY);
      if (!line) return true; // can't tell: a leading space is harmless
      const before = line.translateToString(true).slice(0, buf.cursorX).replace(/\s+$/, '');
      if (!before) return false;
      return !/[:>\])}\]]$/.test(before); // prompt glyphs: no space after them
    } catch {
      return true;
    }
  }

  // Clean a dictated take server-side (fillers, punctuation). Falls
  // back to the original text if the endpoint fails — never lose words.
  async function cleanupText(text) {
    const original = (text || '').trim();
    if (!original) return '';
    try {
      const res = await api('/dictate/cleanup', {
        method: 'POST',
        body: JSON.stringify({ text: original }),
      });
      return typeof res?.text === 'string' ? res.text.trim() : original;
    } catch {
      return original;
    }
  }

  // A PTT release turns the mic off but does NOT stop the dictation
  // process: the recognizer still holds a backlog of finals, and they
  // arrive over the next second. Drain them (onend resolves the wait)
  // before cleaning + delivering, or the last words are lost.
  function settleDrain() {
    // Exactly once per release: flush the trailing word, then wake
    // finishPttRelease. Safe from either onerror or onend. Flush while
    // `draining` is still true so the trailing word buffers instead of
    // typing raw into the terminal.
    if (drainSettled) return;
    drainSettled = true;
    clearTimeout(settleTimer);
    if (lastTranscript) flushSegment(lastTranscript);
    draining = false;
    if (drainResolve) { const f = drainResolve; drainResolve = null; f(); }
  }

  // The cleaned take is already delivered: the header has done its job,
  // tuck it away.
  function scheduleHudHide() {
    clearTimeout(hudHideTimer);
    hudHideTimer = setTimeout(() => { hudHideTimer = null; hudWrap.hidden = true; }, 1500);
  }

  async function finishPttRelease() {
    const t = dictatingTo && terms.get(dictatingTo);
    const seq = takeSeq;
    draining = true;
    drainSettled = false;
    wantListening = false; // stop accepting new speech; onresult still runs while draining
    ptt = false;
    pttStarted = false;
    pttFromPointer = false;
    if (rec) {
      try { rec.stop(); } catch { /* already stopped */ } // ends after backlog flushes
    }
    // Wait for onend (which settles the trailing word), with a safety
    // timeout so a stuck recognizer can't hang delivery. If the
    // timeout wins, settle now: the trailing word must buffer before
    // cleanup reads lastTranscript, not after.
    await Promise.race([
      new Promise((resolve) => { drainResolve = resolve; }),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
    drainResolve = null;
    if (!drainSettled) settleDrain();
    if (seq !== takeSeq) return; // superseded by a new take
    rawEl.textContent = lastTranscript.trim(); // RAW stays as spoken, backlog included
    const cleaned = await cleanupText(lastTranscript);
    if (seq !== takeSeq) return;
    if (cleaned && t) {
      sendToTerminal(t, (leadSpace && !cleaned.startsWith(' ') ? ' ' : '') + cleaned);
    }
    committed = '';
    dictatingTo = null;
    scheduleHudHide(); // next take clears the box
  }

  function stopListening() {
    // Stop the recognizer first: its trailing results must be dropped
    // (onresult guards on wantListening), not flushed into the terminal
    // after the Enter goes out. Flush the last word still being spoken
    // before the Enter goes out, using only what was captured so far.
    if (rec) {
      const r = rec;
      rec = null; // detach first so this recognition's onend can't restart it
      try { r.stop(); } catch { /* already stopped */ }
    }
    clearTimeout(settleTimer);
    if (lastTranscript) flushSegment(lastTranscript);
    wantListening = false;
    ptt = false;
    pttStarted = false;
    pttFromPointer = false;
    setDictating(false);
    dictatingTo = null;
  }

  // Click: toggle. Double-click: stop and send (flush, then Enter). The
  // first click must not stop a take, or the second click would restart
  // instead of sending — so the first click arms the send, and if no
  // second click follows, the take toggles off on the arm timer.
  let clickArmTimer = null;
  async function sendTake() {
    clearTimeout(hudHideTimer);
    hudHideTimer = null;
    const t = dictatingTo && terms.get(dictatingTo);
    stopListening();
    if (t) sendToTerminal(t, '\r');
  }
  openBtn.addEventListener('click', () => {
    if (draining) return; // let the backlog finish before starting anything new
    if (suppressClick) { suppressClick = false; return; }
    if (!wantListening) { startListening(); return; }
    if (clickArmTimer) {
      clearTimeout(clickArmTimer);
      clickArmTimer = null;
      sendTake();
      return;
    }
    clickArmTimer = setTimeout(() => {
      clickArmTimer = null;
      stopListening(); // single click: toggle off, no Enter
    }, 300);
  });
  stopBtn.addEventListener('click', () => stopListening());

  // Press-and-hold the button: dictation runs while held, stops (no send)
  // on release. A quick press is a click, not a hold.
  openBtn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    holding = true;
    holdTimer = setTimeout(() => {
      if (holding && !wantListening && !draining) {
        ptt = true;
        pttStarted = true;
        pttFromPointer = true;
        startListening();
      }
    }, 160);
  });
  function endHold() {
    clearTimeout(holdTimer);
    if (!holding) return;
    holding = false;
    if (ptt && pttFromPointer) {
      pttFromPointer = false;
      if (pttStarted) finishPttRelease(); // release: drain, clean, and deliver, no Enter
      suppressClick = true; // the click that follows the release is not a toggle
    }
  }
  openBtn.addEventListener('pointerup', endHold);
  openBtn.addEventListener('pointercancel', endHold);
  openBtn.addEventListener('pointerleave', endHold);
  window.addEventListener('pointerup', endHold);

  // Hold Space anywhere to dictate; release stops without sending.
  // A second tap within 350ms sends instead. Only real text inputs keep
  // Space for themselves — the terminal is not one of those.
  function isTextInput(el) {
    if (!el || el === document.body) return false;
    const tag = el.tagName;
    return tag === 'INPUT' && el.type !== 'button' && el.type !== 'submit'
      || tag === 'TEXTAREA'
      || el.isContentEditable;
  }
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== ' ' || ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (pttFromPointer) return; // pointer PTT owns the take; don't steal it
    if (!ptt && isTextInput(ev.target)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (draining) { ptt = true; return; } // backlog still draining: claim the key, don't start a take
    if (wantListening) { ptt = true; return; } // already dictating: just claim the key
    ptt = true;
    pttStarted = true;
    startListening();
  }, true);
  document.addEventListener('keyup', (ev) => {
    if (ev.key !== ' ' || !ptt) return;
    ev.preventDefault();
    ev.stopPropagation();
    ptt = false;
    const wasStarted = pttStarted;
    pttStarted = false;
    if (!wasStarted) return; // Space was pressed during a toggle take: leave it running
    const now = Date.now();
    if (now - lastSpaceKeyupAt < 350) {
      // Double-tap: submit what was dictated.
      lastSpaceKeyupAt = 0;
      sendTake();
      return;
    }
    finishPttRelease(); // release: drain, clean, and deliver, no Enter
    lastSpaceKeyupAt = now;
    suppressClick = true; // safety: a focused button fires click on Space keyup
  }, true);

  // Enter is the submit gesture. Capture it before xterm's own keydown
  // handler so dictation stops and the Enter is forwarded exactly once.
  // The key must land in the terminal (or on the Dictate button).
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter') return;
    if (draining) { ev.preventDefault(); ev.stopPropagation(); return; } // wait for the backlog
    if (!wantListening) return;
    const t = dictatingTo && terms.get(dictatingTo);
    if (!t || !(t.el.contains(ev.target) || ev.target === openBtn)) return;
    ev.preventDefault();
    ev.stopPropagation();
    sendTake();
  }, true);
})();
