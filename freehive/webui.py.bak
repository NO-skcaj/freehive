"""Single-page web dashboard for FreeHive (served by freehive.web)."""

INDEX_HTML = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FreeHive Dashboard</title>
<style>
:root {
  --bg: #0b0f14;
  --bg2: #0f1620;
  --card: #121b26;
  --card2: #162231;
  --line: #223044;
  --text: #dce5f0;
  --muted: #8b9bb0;
  --accent: #4ea1ff;
  --accent2: #7bd88f;
  --warn: #e8b84a;
  --bad: #ff6b6b;
  --purple: #b48cff;
  --mono: ui-monospace, "JetBrains Mono", "Cascadia Mono", Menlo, Consolas, monospace;
  --sans: system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: var(--sans); font-size: 14px; }
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
header.top {
  position: sticky; top: 0; z-index: 20; display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
  padding: 10px 18px; background: rgba(11,15,20,.94); border-bottom: 1px solid var(--line); backdrop-filter: blur(6px);
}
.brand { display: flex; align-items: baseline; gap: 8px; font-weight: 700; font-size: 18px; letter-spacing: .2px; color: var(--text); }
.brand:hover { text-decoration: none; color: var(--text); }
.brand .dot { width: 9px; height: 9px; border-radius: 50%; background: var(--accent2); display: inline-block; }
.brand small { color: var(--muted); font-weight: 400; font-size: 12px; }
nav.nav { display: flex; gap: 4px; flex-wrap: wrap; flex: 1; }
nav.nav a { padding: 6px 10px; border-radius: 7px; color: var(--muted); font-size: 13px; }
nav.nav a:hover { background: var(--card2); text-decoration: none; color: var(--text); }
nav.nav a.active { background: var(--card2); color: var(--text); box-shadow: inset 0 0 0 1px var(--line); }
.top-right { display: flex; align-items: center; gap: 8px; }
.wrap { max-width: 1500px; margin: 0 auto; padding: 16px 18px 60px; }
h2 { font-size: 15px; margin: 0 0 10px; font-weight: 600; }
h3 { font-size: 13px; margin: 14px 0 6px; color: var(--muted); text-transform: uppercase; letter-spacing: .5px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; margin-bottom: 14px; }
.card.tight { padding: 10px 12px; }
.grid { display: grid; gap: 12px; }
.stats { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); margin-bottom: 14px; }
.stat { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; }
.stat .num { font-size: 24px; font-weight: 700; line-height: 1.2; }
.stat .lbl { color: var(--muted); font-size: 12px; margin-top: 3px; }
.stat .sub { color: var(--muted); font-size: 11px; margin-top: 2px; }
.two { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 14px; align-items: start; }
.tui-layout { display: grid; grid-template-columns: minmax(260px, .75fr) minmax(0, 1.6fr); gap: 14px; align-items: start; }
.tui-layout .chat-col { min-width: 0; }
@media (max-width: 1000px) { .two, .tui-layout { grid-template-columns: 1fr; } }
table { width: 100%; border-collapse: collapse; }
th, td { text-align: left; padding: 7px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { color: var(--muted); font-size: 11px; text-transform: uppercase; letter-spacing: .5px; font-weight: 600; white-space: nowrap; }
tr:last-child td { border-bottom: none; }
tr.click:hover td { background: var(--card2); cursor: pointer; }
td.mono, span.mono, pre { font-family: var(--mono); }
.small { font-size: 12px; color: var(--muted); }
.pill { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 11px; font-weight: 600; border: 1px solid var(--line); background: var(--bg2); color: var(--muted); white-space: nowrap; }
.pill.ok { color: #8ff0a4; border-color: #245a36; background: #10261a; }
.pill.warn { color: var(--warn); border-color: #5b4720; background: #241c0e; }
.pill.bad { color: var(--bad); border-color: #5e2424; background: #261212; }
.pill.info { color: var(--accent); border-color: #23425f; background: #10202f; }
.pill.purple { color: var(--purple); border-color: #42305f; background: #1d1629; }
button, .btn { display: inline-flex; align-items: center; gap: 6px; background: var(--card2); color: var(--text); border: 1px solid var(--line); border-radius: 7px; padding: 6px 10px; font-size: 12px; cursor: pointer; font-family: inherit; }
button:hover, .btn:hover { border-color: #3d5673; background: #1b2a3c; text-decoration: none; }
button.primary { background: #1b4a78; border-color: #2c6ba6; color: #eaf4ff; }
button.primary:hover { background: #215a90; }
button.danger { background: #3a1a1a; border-color: #6a2c2c; color: #ffb5b5; }
button:disabled { opacity: .5; cursor: not-allowed; }
input, select, textarea { background: var(--bg2); border: 1px solid var(--line); border-radius: 7px; color: var(--text); padding: 7px 9px; font-size: 13px; font-family: inherit; }
input:focus, select:focus, textarea:focus { outline: none; border-color: #3d6d9e; }
textarea { resize: vertical; min-height: 64px; width: 100%; }
label.field { display: flex; flex-direction: column; gap: 4px; font-size: 11px; color: var(--muted); }
.row { display: flex; gap: 8px; flex-wrap: wrap; align-items: flex-end; }
.row > * { min-width: 0; }
.row .grow { flex: 1; }
.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; align-items: end; }
.inline-form { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.kv { display: grid; grid-template-columns: max-content 1fr; gap: 3px 12px; font-size: 12px; }
.kv dt { color: var(--muted); }
.kv dd { margin: 0; word-break: break-word; }
.list { display: flex; flex-direction: column; gap: 8px; }
.item { background: var(--bg2); border: 1px solid var(--line); border-radius: 9px; padding: 9px 11px; }
.item.click { cursor: pointer; }
.item.click:hover { border-color: #3d5673; background: var(--card2); }
.item .title { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; font-weight: 600; }
.item .meta { color: var(--muted); font-size: 12px; margin-top: 4px; word-break: break-word; }
.spacer { height: 8px; }
.muted { color: var(--muted); }
.right { margin-left: auto; }
.nowrap { white-space: nowrap; }
pre.block { background: var(--bg2); border: 1px solid var(--line); border-radius: 8px; padding: 9px 10px; margin: 6px 0; white-space: pre-wrap; word-break: break-word; font-size: 12px; max-height: 300px; overflow: auto; }
pre.term { margin: 0; padding: 10px; background: #05080c; border: 1px solid var(--line); border-radius: 9px; color: #d8dee9; font-family: var(--mono); font-size: 12px; line-height: 1.25; white-space: pre; overflow: auto; min-height: 260px; max-height: 70vh; }
.keys { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 8px; }
.keys button { padding: 4px 8px; font-family: var(--mono); font-size: 11px; }
.term-wrap { overflow-x: auto; }
.chat { display: flex; flex-direction: column; gap: 8px; max-height: 640px; overflow: auto; }
.msg { border: 1px solid var(--line); border-radius: 9px; padding: 8px 10px; background: var(--bg2); }
.msg.user { border-color: #23425f; background: #0f1c29; }
.msg.assistant { border-color: #26402f; background: #101d18; }
.msg .role { font-size: 11px; text-transform: uppercase; letter-spacing: .5px; color: var(--muted); margin-bottom: 4px; }
.msg .text { white-space: pre-wrap; word-break: break-word; }
.msg details { margin-top: 6px; font-size: 12px; }
.msg details summary { cursor: pointer; color: var(--muted); }
.msg .reason { white-space: pre-wrap; color: var(--muted); margin-top: 4px; font-size: 12px; }
.events { max-height: 460px; overflow: auto; font-family: var(--mono); font-size: 12px; }
.ev { display: grid; grid-template-columns: 58px 128px 1fr; gap: 8px; padding: 4px 6px; border-bottom: 1px solid rgba(34,48,68,.55); }
.ev:last-child { border-bottom: none; }
.ev .t { color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev .type { color: var(--accent); }
.ev .type.error, .ev .type.provider_error, .ev .type.run_failed { color: var(--bad); }
.ev .type.text { color: var(--accent2); white-space: pre-wrap; word-break: break-word; font-family: var(--sans); }
.ev .type.tool_call, .ev .type.tool_result { color: var(--purple); }
.ev .type.run_finished { color: var(--accent2); }
.ev .type.model_call { color: var(--warn); }
.ev .d { white-space: pre-wrap; word-break: break-word; }
.ev .t, .ev .type { align-self: start; }
details.fold summary { cursor: pointer; color: var(--muted); font-size: 12px; }
.toast { position: fixed; right: 16px; bottom: 16px; z-index: 100; display: flex; flex-direction: column; gap: 8px; }
.toast .t { background: #1a2a3c; border: 1px solid #33506e; color: #eaf4ff; padding: 9px 12px; border-radius: 9px; max-width: 420px; box-shadow: 0 8px 24px rgba(0,0,0,.35); }
.toast .t.bad { background: #321818; border-color: #6a2c2c; color: #ffc7c7; }
.overlay { position: fixed; inset: 0; background: rgba(3,6,10,.72); z-index: 50; display: flex; align-items: flex-start; justify-content: center; padding: 40px 16px; overflow: auto; }
.modal { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; width: min(980px, 100%); box-shadow: 0 20px 60px rgba(0,0,0,.5); }
.modal .head { display: flex; gap: 10px; align-items: center; margin-bottom: 10px; }
.modal .head h2 { margin: 0; }
.overlay.center { align-items: center; }
.tokenbox { max-width: 440px; width: 100%; background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 20px; }
.empty { color: var(--muted); padding: 10px 2px; }
.alert { border: 1px solid #5b4720; background: #241c0e; color: #f2d391; border-radius: 9px; padding: 9px 11px; margin-bottom: 10px; font-size: 12px; }
.alert.bad { border-color: #5e2424; background: #261212; color: #ffc0c0; }
.bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 10px; }
.chips { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
.chip { display: inline-flex; gap: 4px; align-items: center; padding: 1px 7px; border-radius: 999px; background: var(--bg2); border: 1px solid var(--line); font-size: 11px; color: var(--muted); }
.chip a { color: var(--accent); }
code { font-family: var(--mono); background: var(--bg2); padding: 1px 4px; border-radius: 4px; font-size: 12px; }
</style>
</head>
<body>
<header class="top">
  <a class="brand" href="#overview" title="Go to the overview"><span class="dot"></span>FreeHive <small>agent dashboard</small></a>
  <nav class="nav" id="nav">
    <a href="#overview" data-tab="overview">Overview</a>
    <a href="#agents" data-tab="agents">Agents &amp; runs</a>
    <a href="#projects" data-tab="projects">Projects</a>
    <a href="#sessions" data-tab="sessions">Sessions</a>
    <a href="#tui" data-tab="tui">Freebuff TUI</a>
    <a href="#approvals" data-tab="approvals">Approvals <span id="appr-badge"></span></a>
    <a href="#schedules" data-tab="schedules">Schedules</a>
    <a href="#providers" data-tab="providers">Providers &amp; limits</a>
    <a href="#usage" data-tab="usage">Usage &amp; delegate</a>
    <a href="#settings" data-tab="settings">Settings</a>
  </nav>
  <div class="top-right">
    <span class="pill" id="svc-pill">service: ?</span>
    <button onclick="manualRefresh()" title="Refresh this view">Refresh</button>
  </div>
</header>
<main class="wrap" id="main"><div class="empty">Loading…</div></main>
<div class="toast" id="toast"></div>
<div id="modal-root"></div>
<script>
'use strict';

const S = {
  token: localStorage.getItem('fh_token') || '',
  route: '',
  pollTimer: null,
  tuiId: null,
  tuiRev: -1,
  tuiChatKey: '',
  modalRun: null,
  modalTimer: null,
  limits: null,
  limitsOpen: false,
  providersById: {},
};

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

function esc(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function toast(message, kind) {
  const box = document.createElement('div');
  box.className = 't' + (kind === 'bad' ? ' bad' : '');
  box.textContent = String(message);
  $('#toast').appendChild(box);
  setTimeout(() => { box.remove(); }, kind === 'bad' ? 7000 : 3500);
}

function pill(status) {
  const text = String(status === null || status === undefined ? '?' : status);
  let cls = '';
  if (['succeeded', 'ready', 'ok', 'approved', 'running', 'available', 'true'].includes(text)) cls = 'ok';
  else if (['failed', 'error', 'denied', 'bad', 'unavailable'].includes(text)) cls = 'bad';
  else if (['queued', 'pending', 'waiting_for_input', 'cooldown', 'needs_key', 'warning', 'timeout'].includes(text)) cls = 'warn';
  else if (['cancelled', 'interrupted', 'exited', 'disabled', 'stopped'].includes(text)) cls = 'muted';
  else if (['freebuff-tui', 'tui', 'omp', 'amp', 'interpreter'].includes(text)) cls = 'purple';
  return '<span class="pill ' + cls + '">' + esc(text) + '</span>';
}

function fmtDur(seconds) {
  if (seconds === null || seconds === undefined || isNaN(Number(seconds))) return '-';
  let s = Math.max(0, Number(seconds));
  if (s < 10) return s.toFixed(1) + 's';
  s = Math.round(s);
  if (s < 60) return s + 's';
  const m = Math.floor(s / 60), sec = s % 60;
  if (m < 60) return m + 'm' + (sec ? ' ' + sec + 's' : '');
  const h = Math.floor(m / 60), min = m % 60;
  return h + 'h' + (min ? ' ' + min + 'm' : '');
}

function fmtTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleString();
}

function shortTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function shortId(id) {
  const text = String(id || '');
  return text.length > 16 ? text.slice(0, 14) + '…' : text;
}

function eventTime(ts) {
  if (ts === null || ts === undefined) return '-';
  const d = typeof ts === 'number' ? new Date(ts * 1000) : new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function previewValue(value, limit) {
  let text;
  if (typeof value === 'string') text = value;
  else { try { text = JSON.stringify(value); } catch (e) { text = String(value); } }
  text = (text || '').replace(/\s+/g, ' ').trim();
  const max = limit || 180;
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

async function api(path, opts) {
  const options = opts || {};
  const headers = Object.assign({ 'X-FH-Token': S.token }, options.headers || {});
  let body = options.body;
  if (body !== undefined && typeof body !== 'string') {
    body = JSON.stringify(body);
    headers['Content-Type'] = 'application/json';
  }
  const response = await fetch(path, { method: options.method || 'GET', headers, body });
  let data = null;
  try { data = await response.json(); } catch (e) { data = null; }
  if (response.status === 401) {
    showTokenPanel();
    const err = new Error('Access token required');
    err.unauthorized = true;
    throw err;
  }
  if (!response.ok) {
    const err = new Error((data && (data.error || data.message)) || ('HTTP ' + response.status));
    err.data = data;
    err.status = response.status;
    throw err;
  }
  return data;
}

function routeKey() {
  return location.hash.replace(/^#/, '').split('?')[0] || 'overview';
}

function go(route) { location.hash = route; }

function stopPoll() {
  if (S.pollTimer) { clearTimeout(S.pollTimer); S.pollTimer = null; }
}

function startPoll(key, fn, ms) {
  stopPoll();
  const tick = async () => {
    if (routeKey() !== key) return;
    if (!document.hidden) { try { await fn(); } catch (e) { /* keep polling */ } }
    if (routeKey() === key) {
      refreshPill().catch(() => {});
      S.pollTimer = setTimeout(tick, ms);
    }
  };
  S.pollTimer = setTimeout(tick, ms);
}

async function refreshPill() {
  try {
    const svc = await api('/api/service');
    const el = $('#svc-pill');
    el.textContent = 'service: ' + (svc.running ? 'running' : 'stopped') + ' · ' + (svc.backend || '');
    el.className = 'pill ' + (svc.running ? 'ok' : 'bad');
    const appr = $('#appr-badge');
    if (appr) {
      if (svc.pending_approvals) { appr.textContent = String(svc.pending_approvals); appr.className = 'pill warn'; }
      else { appr.textContent = ''; appr.className = ''; }
    }
    return svc;
  } catch (e) { return null; }
}

function showTokenPanel() {
  stopPoll();
  const main = $('#main');
  main.innerHTML = '<div class="overlay center" style="position:static;background:transparent;padding:40px 0">'
    + '<div class="tokenbox"><h2>FreeHive web token</h2>'
    + '<p class="small">Open the URL printed by <code>fh web</code>, or paste the token saved in the FreeHive data directory as <code>web.token</code>.</p>'
    + '<div class="row"><input id="token-input" class="grow" type="password" placeholder="Access token" value="' + esc(S.token) + '">'
    + '<button class="primary" onclick="saveToken()">Open dashboard</button></div></div></div>';
  const input = $('#token-input');
  if (input) {
    input.focus();
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveToken(); });
  }
}

function saveToken() {
  const input = $('#token-input');
  if (!input) return;
  S.token = input.value.trim();
  localStorage.setItem('fh_token', S.token);
  renderRoute();
}

function clearToken() {
  S.token = '';
  localStorage.removeItem('fh_token');
  showTokenPanel();
}

function errorHtml(err) {
  const data = err && err.data ? err.data : {};
  let extra = '';
  if (data.hint) extra += '<div class="small" style="margin-top:4px">' + esc(data.hint) + '</div>';
  return '<div class="alert bad">' + esc(err && err.message ? err.message : String(err)) + extra + '</div>';
}

function setHtml(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

function emptyRow(text) { return '<div class="empty">' + esc(text) + '</div>'; }

function updateNav(key) {
  const head = key.split('/')[0];
  $$('#nav a').forEach((a) => {
    a.classList.toggle('active', a.dataset.tab === head);
  });
}

async function renderRoute() {
  stopPoll();
  closeRunModal();
  S.currentRefresh = null;
  const key = routeKey();
  S.route = key;
  updateNav(key);
  if (!S.token) { showTokenPanel(); return; }
  refreshPill().catch(() => {});
  const parts = key.split('/');
  const head = parts[0];
  try {
    if (head === 'overview') await renderOverview(key);
    else if (head === 'projects') {
      if (parts[1]) await renderProjectDetail(key, decodeURIComponent(parts[1]));
      else await renderProjects(key);
    } else if (head === 'agents') await renderAgents(key);
    else if (head === 'sessions') {
      if (parts[1]) await renderSessionDetail(key, decodeURIComponent(parts[1]));
      else await renderSessions(key);
    } else if (head === 'tui') {
      if (parts[1]) await renderTuiDetail(key, decodeURIComponent(parts[1]));
      else await renderTuiList(key);
    } else if (head === 'approvals') await renderApprovals(key);
    else if (head === 'schedules') await renderSchedules(key);
    else if (head === 'providers') await renderProviders(key);
    else if (head === 'usage') await renderUsage(key);
    else if (head === 'settings') await renderSettings(key);
    else { location.hash = 'overview'; }
  } catch (e) {
    if (e && e.unauthorized) return;
    $('#main').innerHTML = errorHtml(e) + '<button onclick="renderRoute()">Try again</button>';
  }
}

function manualRefresh() {
  const fn = S.currentRefresh;
  if (fn) fn().then(() => toast('Refreshed')).catch((e) => toast(e.message, 'bad'));
  else renderRoute();
}

window.addEventListener('hashchange', () => { renderRoute(); });
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeRunModal(); }
});

/* ------------------------------------------------------------------ */
/* Overview                                                           */
/* ------------------------------------------------------------------ */

async function renderOverview(key) {
  const main = $('#main');
  main.innerHTML = `
    <div class="grid stats" id="ov-stats"></div>
    <div class="two">
      <div>
        <div class="card"><h2>Active runs</h2><div id="ov-active"></div></div>
        <div class="card"><h2>Instances</h2><div id="ov-instances"></div></div>
        <div class="card"><h2>Recent runs</h2><div id="ov-runs"></div></div>
      </div>
      <div>
        <div class="card">
          <h2>New run</h2>
          <form id="ov-run-form">
            <div class="form-grid">
              <label class="field">Instance<select id="ov-run-instance" name="instance"></select></label>
              <label class="field">Provider (optional)<input id="ov-run-provider" placeholder="auto"></label>
              <label class="field">Model (optional)<input id="ov-run-model"></label>
            </div>
            <div class="spacer"></div>
            <label class="field">Prompt<textarea id="ov-run-prompt" placeholder="Describe the task..."></textarea></label>
            <div class="inline-form"><button class="primary" type="submit">Queue run</button><span class="small" id="ov-run-msg"></span></div>
          </form>
        </div>
        <div class="card"><h2>Freebuff TUI</h2><div id="ov-tui"></div></div>
        <div class="card"><h2>Agents</h2><div id="ov-agents"></div></div>
        <div class="card"><h2>Pending approvals</h2><div id="ov-approvals"></div></div>
      </div>
    </div>`;
  $('#ov-run-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const instance = $('#ov-run-instance').value;
    const prompt = $('#ov-run-prompt').value.trim();
    if (!instance || !prompt) { toast('Choose an instance and enter a prompt', 'bad'); return; }
    const body = { instance, prompt };
    const provider = $('#ov-run-provider').value.trim();
    const model = $('#ov-run-model').value.trim();
    if (provider) body.provider = provider;
    if (model) body.model = model;
    const btn = e.submitter || e.target.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/runs', { method: 'POST', body });
      $('#ov-run-prompt').value = '';
      toast('Queued ' + res.run_id + ' in ' + res.session_id);
      if (res.tui_available === false) toast('Freebuff binary not found', 'bad');
      await refreshOverview();
    } catch (err) {
      if (!err.unauthorized) toast(err.message, 'bad');
    } finally { if (btn) btn.disabled = false; }
  });

  async function refresh() {
    const data = await api('/api/overview');
    const svc = data.service || {};
    const usage = (data.usage || {}).tokens || {};
    const tsum = usage.summary || {};
    const tuiSessions = (data.tui && data.tui.sessions) || [];
    const tuiRunning = tuiSessions.filter((s) => s.alive).length;
    const activeRuns = (data.runs || []).filter((r) => ['running', 'waiting_for_input'].includes(r.status));
    const queuedRuns = (data.runs || []).filter((r) => r.status === 'queued');
    setHtml('ov-stats', [
      statCard(activeRuns.length, 'Active runs', queuedRuns.length + ' queued · ' + (svc.config ? 'max ' + svc.config.max_concurrent : '')),
      statCard((data.pending_approvals || []).length, 'Pending approvals', 'need your decision'),
      statCard(tuiRunning, 'Freebuff TUI running', tuiSessions.length + ' known session(s)'),
      statCard((data.providers_ready || 0) + ' / ' + (data.providers_total || 0), 'Providers ready', 'free-tier endpoints'),
      statCard((tsum.total_tokens || 0).toLocaleString(), 'Total tokens', (tsum.calls || 0) + ' model calls'),
      statCard((data.runs || []).length, 'Recent runs', 'latest 50 runs'),
    ].join(''));
    const pillEl = $('#svc-pill');
    if (pillEl && svc) {
      pillEl.textContent = 'service: ' + (svc.running ? 'running' : 'stopped') + ' · ' + (svc.backend || '');
      pillEl.className = 'pill ' + (svc.running ? 'ok' : 'bad');
    }
    const activeHtml = activeRuns.length
      ? '<div class="list">' + activeRuns.map((r) => runItem(r)).join('') + '</div>'
      : emptyRow('No runs are active.');
    setHtml('ov-active', activeHtml);
    const instOptions = (data.instances || []).map((i) => '<option value="' + esc(i.name) + '">' + esc(i.name) + ' (' + esc(i.agent || 'freehive') + ')</option>').join('');
    const select = $('#ov-run-instance');
    if (select) {
      const current = select.value;
      if (select.dataset.sig !== instOptions) {
        select.innerHTML = instOptions || '<option value="">No instances</option>';
        select.dataset.sig = instOptions;
        if (current && Array.from(select.options).some((o) => o.value === current)) select.value = current;
      }
    }
    setHtml('ov-instances', (data.instances || []).length
      ? '<div class="list">' + data.instances.map((inst) => instanceItem(inst)).join('') + '</div>'
      : emptyRow('No instances. Create one in the Agents & runs tab.'));
    setHtml('ov-runs', (data.runs || []).length ? runsTable(data.runs.slice(0, 16)) : emptyRow('No runs yet.'));
    setHtml('ov-tui', tuiQuickHtml(data.tui || {}));
    setHtml('ov-agents', (data.agents || []).map((a) => '<div class="item"><div class="title">' + esc(a.label || a.id) + ' ' + pill(a.id) + ' ' + pill(a.available ? 'available' : 'unavailable') + '</div><div class="meta">' + esc(a.description || '') + '</div></div>').join(''));
    setHtml('ov-approvals', (data.pending_approvals || []).length
      ? '<div class="list">' + data.pending_approvals.map((a) => approvalItem(a)).join('') + '</div>'
      : emptyRow('No pending approvals.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 2500);
}

function statCard(num, label, sub) {
  return '<div class="stat"><div class="num">' + esc(num) + '</div><div class="lbl">' + esc(label) + '</div><div class="sub">' + esc(sub || '') + '</div></div>';
}

function runItem(run) {
  const route = (run.provider || '') + (run.model ? '/' + run.model : '');
  return '<div class="item click" onclick="openRunModal(\'' + esc(run.id) + '\')">'
    + '<div class="title">' + pill(run.status) + '<span class="mono">' + esc(run.id) + '</span>'
    + '<span class="small">' + esc(run.instance) + '</span><span class="right small">' + esc(fmtDur(run.elapsed_s)) + '</span></div>'
    + '<div class="meta">' + esc(route) + ' · ' + esc(previewValue(run.prompt, 160)) + '</div></div>';
}

function instanceItem(inst) {
  const agent = inst.agent || 'freehive';
  const route = agent !== 'freehive' ? 'agent: ' + agent + (inst.model ? ' · model: ' + inst.model : '') : (inst.provider || 'auto') + (inst.model ? '/' + inst.model : '');
  const active = inst.active_run ? (' · active: ' + inst.active_run.id + ' (' + inst.active_run.status + ')') : '';
  return '<div class="item"><div class="title">' + esc(inst.name) + ' ' + pill(inst.agent || 'freehive') + '<span class="right small">' + esc(inst.sessions || 0) + ' session(s)</span></div>'
    + '<div class="meta mono">' + esc(inst.dir) + '</div>'
    + '<div class="meta">' + esc(route) + ' · queued ' + esc(inst.queued || 0) + esc(active) + '</div></div>';
}

function runsTable(runs) {
  return '<table><thead><tr><th>Status</th><th>Run</th><th>Instance</th><th>Route</th><th>Elapsed</th><th>Prompt</th></tr></thead><tbody>'
    + runs.map((r) => '<tr class="click" onclick="openRunModal(\'' + esc(r.id) + '\')">'
      + '<td>' + pill(r.status) + '</td>'
      + '<td class="mono">' + esc(shortId(r.id)) + '</td>'
      + '<td>' + esc(r.instance) + '</td>'
      + '<td>' + esc((r.provider || 'auto') + (r.model ? '/' + r.model : '')) + '</td>'
      + '<td class="nowrap">' + esc(fmtDur(r.elapsed_s)) + '</td>'
      + '<td>' + esc(previewValue(r.prompt, 90)) + '</td></tr>').join('')
    + '</tbody></table>';
}

function tuiQuickHtml(tui) {
  const sessions = tui.sessions || [];
  let html = '';
  if (tui.available === false) {
    html += '<div class="alert">Freebuff binary not found (' + esc(tui.binary || 'freebuff') + '). Install Freebuff or set FH_FREEBUFF_BIN.</div>';
  }
  if (!sessions.length) {
    html += emptyRow('No Freebuff TUI sessions.');
  } else {
    html += '<div class="list">' + sessions.slice(0, 6).map((s) => '<div class="item click" onclick="go(\'tui/' + encodeURIComponent(s.id) + '\')">'
      + '<div class="title">' + pill(s.state) + '<span class="mono">' + esc(s.id) + '</span><span class="small">' + esc(s.name) + '</span>'
      + (s.run_id ? '<span class="chip">run ' + esc(s.run_id) + '</span>' : '') + '</div>'
      + '<div class="meta mono">' + esc(s.cwd) + ' · ' + esc(s.cols) + 'x' + esc(s.rows) + '</div></div>').join('') + '</div>';
  }
  html += '<div class="inline-form"><button onclick="go(\'tui\')">Manage TUI sessions</button></div>';
  return html;
}

function approvalItem(a) {
  const detail = a.detail ? '<details class="fold"><summary>Details</summary><pre class="block">' + esc(JSON.stringify(a.detail, null, 2)) + '</pre></details>' : '';
  return '<div class="item"><div class="title">' + pill('pending') + '<span class="pill info">' + esc(a.kind) + '</span><span class="mono small">' + esc(a.id) + '</span></div>'
    + '<div class="meta">' + esc(a.summary) + '</div>' + detail
    + '<div class="inline-form"><button class="primary" onclick="decideApproval(\'' + esc(a.id) + '\', true)">Approve</button>'
    + '<button class="danger" onclick="decideApproval(\'' + esc(a.id) + '\', false)">Deny</button>'
    + '<span class="small">expires ' + esc(fmtTime(a.expires_at)) + '</span></div></div>';
}

async function decideApproval(id, approved) {
  try {
    await api('/api/approvals/' + encodeURIComponent(id) + '/' + (approved ? 'approve' : 'deny'), { method: 'POST', body: {} });
    toast((approved ? 'Approved ' : 'Denied ') + id);
    if (S.modalRun) await loadRunModal(S.modalRun);
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

function fillOrchestratorSelect(select, options, selected) {
  if (!select) return;
  const list = options && options.length ? options : [{ id: 'freebuff', label: 'FreeBuff (default)', available: true }];
  const want = selected || 'freebuff';
  const sig = JSON.stringify(list.map((o) => [o.id, o.label, o.available])) + '|' + want;
  if (select.dataset.sig === sig) return;
  select.dataset.sig = sig;
  const current = document.activeElement === select ? select.value : (selected || select.value || want);
  select.innerHTML = list.map((o) => {
    const text = (o.label || o.id) + (o.available === false ? ' (unavailable)' : '');
    return '<option value="' + esc(o.id) + '"' + (o.id === current ? ' selected' : '') + '>' + esc(text) + '</option>';
  }).join('');
  if (Array.from(select.options).some((o) => o.value === current)) select.value = current;
}

function planStatusHtml(plan) {
  if (!plan) return emptyRow('No plan yet. Enter instructions above and click Plan & delegate.');
  let html = '<div style="margin-top:10px"><div class="chips">' + pill(plan.status || '?');
  const orch = plan.orchestrator || {};
  if (orch.provider) html += '<span class="chip">' + esc(orch.provider) + ' / ' + esc(orch.model || '') + '</span>';
  if (plan.started_at) html += '<span class="chip">started ' + esc(fmtTime(plan.started_at)) + '</span>';
  if (plan.elapsed_ms !== null && plan.elapsed_ms !== undefined) html += '<span class="chip">' + esc(fmtDur((plan.elapsed_ms || 0) / 1000)) + '</span>';
  html += '</div>';
  if (plan.goal) html += '<div class="small" style="margin-top:6px"><strong>Instructions:</strong> ' + esc(plan.goal) + '</div>';
  if (plan.summary) html += '<h3>Plan</h3><pre class="block" style="max-height:240px">' + esc(plan.summary) + '</pre>';
  if (plan.error) html += '<div class="alert bad" style="margin-top:8px">' + esc(plan.error) + (plan.hint ? '<div class="small" style="margin-top:4px">' + esc(plan.hint) + '</div>' : '') + '</div>';
  const tasks = plan.tasks || [];
  if (tasks.length) {
    html += '<h3>Delegated tasks (' + tasks.length + ')</h3><div class="list">';
    tasks.forEach((t) => {
      html += '<div class="item"><div class="title">' + pill(t.status || 'pending') + '<strong>' + esc(t.title || t.id) + '</strong>'
        + (t.role ? '<span class="chip">' + esc(t.role) + '</span>' : '')
        + (t.agent ? '<span class="chip">agent ' + esc(t.agent) + '</span>' : '')
        + (t.provider ? '<span class="right small">' + esc(t.provider) + ' / ' + esc(t.model || '') + '</span>' : '')
        + '</div>'
        + (t.prompt ? '<div class="meta">' + esc(previewValue(t.prompt, 220)) + '</div>' : '')
        + (t.error ? '<div class="alert bad" style="margin-top:6px">' + esc(t.error) + (t.hint ? ' ' + esc(t.hint) : '') + '</div>' : '')
        + (t.answer ? '<details class="fold"><summary>Result</summary><pre class="block" style="max-height:220px">' + esc(t.answer) + '</pre></details>' : '')
        + '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
}

async function renderProjects(key) {
  $('#main').innerHTML = `
    <div class="card">
      <h2>New project</h2>
      <form id="pj-new-form">
        <div class="form-grid">
          <label class="field">Project name<input id="pj-new-name" placeholder="my-project" required></label>
          <label class="field">Folder<select id="pj-new-mode"><option value="new">Create new folder</option><option value="existing">Use existing folder</option></select></label>
          <label class="field">Orchestrator<select id="pj-new-orchestrator"></select></label>
          <label class="field">Orchestrator model (optional)<input id="pj-new-model" placeholder="leave blank for the most powerful default"></label>
        </div>
        <div id="pj-existing-panel" style="display:none;margin-top:10px">
          <label class="field">Existing folder inside the projects root<select id="pj-new-folder"></select></label>
          <div class="small" style="margin-top:4px">Choose a folder that already exists in the projects root. The project uses it as its workspace.</div>
        </div>
        <div class="spacer"></div>
        <label class="field">Description<textarea id="pj-new-description" placeholder="What is this project about?"></textarea></label>
        <div class="inline-form"><button class="primary" type="submit">Create project</button><span class="small" id="pj-new-msg"></span></div>
      </form>
      <div class="small" style="margin-top:6px">New projects create a folder in <code id="pj-docs-dir">~/Documents</code> or use an existing folder inside it. Change the projects root in <a href="#settings">Settings</a>. FreeBuff is the default orchestrator.</div>
    </div>
    <div class="card"><h2>Projects</h2><div id="pj-list"></div></div>`;
  const updateFolderMode = () => {
    const panel = $('#pj-existing-panel');
    if (panel) panel.style.display = $('#pj-new-mode').value === 'existing' ? '' : 'none';
  };
  $('#pj-new-mode').addEventListener('change', updateFolderMode);
  $('#pj-new-folder').addEventListener('change', () => {
    const nameInput = $('#pj-new-name');
    const selected = $('#pj-new-folder').selectedOptions && $('#pj-new-folder').selectedOptions[0];
    if (nameInput && !nameInput.value.trim() && selected) {
      const label = selected.dataset.name || '';
      if (label) nameInput.value = label;
    }
  });
  $('#pj-new-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#pj-new-name').value.trim();
    if (!name) { toast('Enter a project name', 'bad'); return; }
    const mode = $('#pj-new-mode').value;
    const body = { name, orchestrator: $('#pj-new-orchestrator').value || 'freebuff' };
    if (mode === 'existing') {
      const folder = $('#pj-new-folder').value;
      if (!folder) { toast('Choose an existing folder', 'bad'); return; }
      body.directory = folder;
    }
    const description = $('#pj-new-description').value.trim();
    const model = $('#pj-new-model').value.trim();
    if (description) body.description = description;
    if (model) body.model = model;
    const btn = e.submitter || e.target.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/projects', { method: 'POST', body });
      toast('Created project ' + res.name);
      go('projects/' + encodeURIComponent(res.name));
    } catch (err) {
      if (!err.unauthorized) toast(err.message, 'bad');
    } finally { if (btn) btn.disabled = false; }
  });
  async function refresh() {
    const data = await api('/api/projects');
    const rootPath = data.projects_root || data.documents_dir || '~/Documents';
    const docsEl = $('#pj-docs-dir');
    if (docsEl) docsEl.textContent = rootPath;
    const folderSelect = $('#pj-new-folder');
    if (folderSelect) {
      const folders = data.folders || [];
      const sig = JSON.stringify([rootPath, folders.map((f) => [f.path, f.relative_path])]);
      if (folderSelect.dataset.sig !== sig) {
        const keep = folderSelect.value;
        const opts = folders.map((f) => ({ path: f.path, label: f.relative_path || f.name, name: f.name }))
          .concat([{ path: rootPath, label: '(projects root folder itself)', name: '' }]);
        folderSelect.innerHTML = opts.map((f) => '<option value="' + esc(f.path) + '" data-name="' + esc(f.name || '') + '">' + esc(f.label) + '</option>').join('');
        folderSelect.dataset.sig = sig;
        if (keep && Array.from(folderSelect.options).some((o) => o.value === keep)) folderSelect.value = keep;
      }
    }
    fillOrchestratorSelect($('#pj-new-orchestrator'), data.orchestrators || [], data.default_orchestrator || 'freebuff');
    const projects = data.projects || [];
    setHtml('pj-list', projects.length
      ? '<table><thead><tr><th>Project</th><th>Folder</th><th>Orchestrator</th><th>Agents</th><th>Plan</th><th>Updated</th><th></th></tr></thead><tbody>'
        + projects.map((p) => {
          const plan = p.plan || null;
          const agents = p.agents || [];
          return '<tr><td><strong><a href="#projects/' + encodeURIComponent(p.name) + '">' + esc(p.name) + '</a></strong>'
            + (p.description ? '<div class="small">' + esc(previewValue(p.description, 90)) + '</div>' : '') + '</td>'
            + '<td class="mono small">' + esc(p.directory) + '</td>'
            + '<td class="small">' + esc(p.orchestrator || 'freebuff') + (p.model ? '/' + esc(p.model) : '') + '</td>'
            + '<td class="small">' + esc(agents.length) + (agents.length ? '<div class="mono small">' + agents.map((a) => esc(a.name)).join(', ') + '</div>' : '') + '</td>'
            + '<td>' + (plan ? pill(plan.status || '?') : '<span class="pill">no plan</span>') + '</td>'
            + '<td class="small nowrap">' + esc(fmtTime(p.updated_at)) + '</td>'
            + '<td><button type="button" class="danger" onclick="removeProject(\'' + esc(p.name) + '\')">Remove</button></td></tr>';
        }).join('')
        + '</tbody></table>'
      : emptyRow('No projects yet. Create one above.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 4000);
}

async function renderProjectDetail(key, name) {
  S.projectName = name;
  $('#main').innerHTML = `
    <div class="bar"><a id="pj-back" href="#projects">← All projects</a><span class="mono small">${esc(name)}</span><span class="right"><button class="danger" onclick="removeProject('${esc(name)}')">Remove project</button></span></div>
    <div class="card tight" id="pj-head"></div>
    <div class="two">
      <div>
        <div class="card">
          <h2>Orchestrator</h2>
          <form id="pj-orch-form">
            <div class="form-grid">
              <label class="field">Orchestrator<select id="pj-orch"></select></label>
              <label class="field">Model (optional)<input id="pj-orch-model" placeholder="leave blank for the most powerful default"></label>
              <div><button type="submit">Save orchestrator</button></div>
            </div>
            <div class="small" style="margin-top:6px">The orchestrator plans the project and delegates tasks to lower-effort worker agents. FreeBuff is the default and picks its most powerful model.</div>
          </form>
        </div>
        <div class="card">
          <h2>Plan the project</h2>
          <form id="pj-plan-form">
            <label class="field">Instructions for the orchestrator<textarea id="pj-goal" placeholder="Describe what you want the project to become..."></textarea></label>
            <div class="inline-form"><button class="primary" type="submit" id="pj-plan-btn">Plan &amp; delegate</button><span class="small" id="pj-plan-msg"></span></div>
          </form>
          <div id="pj-plan"></div>
        </div>
        <div class="card">
          <h2>Terminal</h2>
          <div class="inline-form"><button type="button" onclick="openProjectTerminal('${esc(name)}')">Open terminal in project folder</button><span class="small">Runs a shell in the project directory.</span></div>
          <div id="pj-terms" style="margin-top:8px"></div>
        </div>
      </div>
      <div>
        <div class="card">
          <h2>Project agents</h2>
          <div class="small" style="margin-bottom:8px">The orchestrator delegates tasks to these agents. When none are added, tasks go to the automatic free-model pool.</div>
          <form id="pj-agent-form">
            <div class="form-grid">
              <label class="field">Agent name<input id="pj-agent-name" placeholder="worker-1" required></label>
              <label class="field">Agent<select id="pj-agent-type"><option value="freehive">freehive (provider)</option><option value="freebuff-tui">freebuff-tui (Freebuff TUI)</option><option value="omp">omp (CLI/TUI)</option><option value="amp">amp (Amp CLI)</option><option value="interpreter">interpreter (Open Interpreter)</option></select></label>
              <label class="field">Role<select id="pj-agent-role"></select></label>
              <label class="field">Provider (freehive)<input id="pj-agent-provider" placeholder="auto"></label>
              <label class="field">Model (freehive / omp)<input id="pj-agent-model" placeholder="optional"></label>
              <div><button class="primary" type="submit">Add agent</button></div>
            </div>
          </form>
          <div id="pj-agents"></div>
        </div>
      </div>
    </div>`;
  $('#pj-orch-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      orchestrator: $('#pj-orch').value || 'freebuff',
      model: $('#pj-orch-model').value.trim(),
    };
    try {
      const res = await api('/api/projects/' + encodeURIComponent(name) + '/update', { method: 'POST', body });
      toast('Orchestrator for ' + res.name + ' saved');
      if (S.currentRefresh) await S.currentRefresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  $('#pj-plan-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const goal = $('#pj-goal').value.trim();
    if (!goal) { toast('Enter instructions for the orchestrator', 'bad'); return; }
    const btn = $('#pj-plan-btn');
    const msg = $('#pj-plan-msg');
    if (btn) btn.disabled = true;
    if (msg) msg.textContent = 'Starting…';
    try {
      await api('/api/projects/' + encodeURIComponent(name) + '/plan', { method: 'POST', body: { goal } });
      if (msg) msg.textContent = 'Planning…';
      toast('Orchestrator started');
      if (S.currentRefresh) await S.currentRefresh();
    } catch (err) {
      if (btn) btn.disabled = false;
      if (msg) msg.textContent = err.message;
      if (!err.unauthorized) toast(err.message, 'bad');
    }
  });
  $('#pj-agent-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const agentName = $('#pj-agent-name').value.trim();
    if (!agentName) { toast('Enter an agent name', 'bad'); return; }
    const agentType = $('#pj-agent-type').value;
    const body = { name: agentName, agent: agentType, role: $('#pj-agent-role').value || 'general' };
    if (agentType === 'freehive') {
      if ($('#pj-agent-provider').value.trim()) body.provider = $('#pj-agent-provider').value.trim();
      if ($('#pj-agent-model').value.trim()) body.model = $('#pj-agent-model').value.trim();
    } else if (agentType === 'omp' && $('#pj-agent-model').value.trim()) {
      body.model = $('#pj-agent-model').value.trim();
    }
    try {
      await api('/api/projects/' + encodeURIComponent(name) + '/agents', { method: 'POST', body });
      $('#pj-agent-name').value = '';
      toast('Added project agent ' + agentName);
      if (S.currentRefresh) await S.currentRefresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  async function refresh() {
    const [pjData, listData, tuiData, subData] = await Promise.all([
      api('/api/projects/' + encodeURIComponent(name)),
      api('/api/projects'),
      api('/api/tui'),
      api('/api/subagents'),
    ]);
    if (S.route !== key) return;
    const project = pjData.project || {};
    const plan = project.plan || null;
    const running = !!(plan && plan.status === 'running');
    setHtml('pj-head', '<div class="bar" style="margin:0"><h2 style="margin:0">' + esc(project.name || name) + '</h2>'
      + (plan ? pill(plan.status || '?') : '<span class="pill">no plan</span>') + '</div>'
      + '<dl class="kv" style="margin-top:8px">'
      + '<dt>Folder</dt><dd class="mono">' + esc(project.directory || '') + '</dd>'
      + '<dt>Description</dt><dd>' + esc(project.description || '-') + '</dd>'
      + '<dt>Orchestrator</dt><dd>' + esc(project.orchestrator || 'freebuff') + (project.model ? '/' + esc(project.model) : '') + '</dd>'
      + '<dt>Created</dt><dd>' + esc(fmtTime(project.created_at)) + '</dd></dl>');
    fillOrchestratorSelect($('#pj-orch'), listData.orchestrators || [], project.orchestrator || 'freebuff');
    const modelInput = $('#pj-orch-model');
    if (modelInput && document.activeElement !== modelInput) modelInput.value = project.model || '';
    const planBtn = $('#pj-plan-btn');
    if (planBtn) planBtn.disabled = running;
    setHtml('pj-plan', planStatusHtml(plan));
    const agents = project.agents || [];
    setHtml('pj-agents', agents.length
      ? '<div class="list" style="margin-top:10px">' + agents.map((a) =>
          '<div class="item"><div class="title"><strong>' + esc(a.name) + '</strong>' + pill(a.agent || 'freehive')
          + (a.role ? '<span class="chip">' + esc(a.role) + '</span>' : '')
          + '<span class="right"><button type="button" class="danger" style="padding:1px 5px" onclick="removeProjectAgent(\'' + esc(name) + '\', \'' + esc(a.name) + '\')">Remove</button></span></div>'
          + '<div class="meta mono">' + esc(((a.provider || '') + (a.model ? '/' + a.model : '')) || 'default provider') + '</div></div>').join('')
        + '</div>'
      : emptyRow('No project agents yet.'));
    const roleSelect = $('#pj-agent-role');
    if (roleSelect && !roleSelect.dataset.ready) {
      const roles = subData.roles || [];
      roleSelect.innerHTML = roles.map((r) => '<option value="' + esc(r.name) + '"' + ((r.name === 'coder' || r.default) ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') || '<option value="coder">coder</option>';
      roleSelect.dataset.ready = '1';
    }
    const sessions = (tuiData.sessions || []).filter((s) => (s.meta && s.meta.project === name) || (s.origin === 'project' && s.cwd === project.directory));
    setHtml('pj-terms', sessions.length
      ? '<div class="list">' + sessions.slice().reverse().map((s) =>
          '<div class="item click" onclick="go(\'tui/' + encodeURIComponent(s.id) + '\')"><div class="title">' + pill(s.state) + '<span class="mono">' + esc(s.id) + '</span><span>' + esc(s.name) + '</span><span class="right small">' + esc(s.cols) + 'x' + esc(s.rows) + '</span></div></div>').join('') + '</div>'
      : emptyRow('No terminal sessions for this project yet.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 2500);
}

async function removeProject(name) {
  if (!confirm('Remove project "' + name + '"? Its folder and files are kept.')) return;
  try {
    await api('/api/projects/' + encodeURIComponent(name), { method: 'DELETE' });
    toast('Removed project ' + name);
    if (S.route.startsWith('projects/')) go('projects');
    else if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function removeProjectAgent(projectName, agentName) {
  if (!confirm('Remove agent "' + agentName + '" from project "' + projectName + '"?')) return;
  try {
    await api('/api/projects/' + encodeURIComponent(projectName) + '/agents/' + encodeURIComponent(agentName), { method: 'DELETE' });
    toast('Removed project agent ' + agentName);
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function openProjectTerminal(projectName) {
  try {
    const res = await api('/api/projects/' + encodeURIComponent(projectName) + '/terminal', { method: 'POST', body: {} });
    toast('Opened terminal ' + res.id);
    go('tui/' + encodeURIComponent(res.id));
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

/* ------------------------------------------------------------------ */
/* Agents & runs                                                      */
/* ------------------------------------------------------------------ */

async function renderAgents(key) {
  $('#main').innerHTML = `
    <div class="card">
      <h2>Create instance</h2>
      <form id="ag-instance-form">
        <div class="form-grid">
          <label class="field">Name<input id="ag-name" placeholder="my-project" required></label>
          <label class="field">Workspace directory<input id="ag-dir" placeholder="/abs/path/to/repo" required></label>
          <label class="field">Agent<select id="ag-agent"><option value="freehive">freehive (provider adapter)</option><option value="freebuff-tui">freebuff-tui (Freebuff TUI)</option><option value="omp">omp (CLI/TUI agent)</option><option value="amp">amp (Amp CLI)</option><option value="interpreter">interpreter (Open Interpreter)</option></select></label>
          <label class="field">Provider (freehive)<input id="ag-provider" placeholder="auto"></label>
          <label class="field">Model (freehive / omp)<input id="ag-model" placeholder="freehive model or omp model selector"></label>
          <div><button class="primary" type="submit">Create instance</button></div>
        </div>
      </form>
    </div>
    <div class="two">
      <div class="card"><h2>Instances</h2><div id="ag-instances"></div></div>
      <div class="card">
        <h2>Queue a run</h2>
        <form id="ag-run-form">
          <div class="form-grid">
            <label class="field">Instance<select id="ag-run-instance"></select></label>
            <label class="field">Provider (optional)<input id="ag-run-provider" placeholder="auto"></label>
            <label class="field">Model (optional)<input id="ag-run-model"></label>
          </div>
          <div class="spacer"></div>
          <label class="field">Prompt<textarea id="ag-run-prompt" placeholder="Describe the task..."></textarea></label>
          <div class="inline-form"><button class="primary" type="submit">Queue run</button></div>
        </form>
      </div>
    </div>
    <div class="card">
      <div class="bar"><h2 style="margin:0">Runs</h2>
        <select id="ag-filter">
          <option value="all">All statuses</option><option value="active">Active + queued</option>
          <option value="succeeded">Succeeded</option><option value="failed">Failed / cancelled</option>
        </select>
      </div>
      <div id="ag-runs"></div>
    </div>`;

  $('#ag-instance-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { name: $('#ag-name').value.trim(), dir: $('#ag-dir').value.trim(), agent: $('#ag-agent').value };
    if (body.agent === 'freehive') {
      if ($('#ag-provider').value.trim()) body.provider = $('#ag-provider').value.trim();
      if ($('#ag-model').value.trim()) body.model = $('#ag-model').value.trim();
    } else if (body.agent === 'omp' && $('#ag-model').value.trim()) {
      body.model = $('#ag-model').value.trim();
    }
    try {
      const res = await api('/api/instances', { method: 'POST', body });
      $('#ag-name').value = '';
      toast('Instance ' + res.name + ' created');
      if (res.agent === 'freebuff-tui' && res.tui_available === false) toast('Freebuff binary not found: ' + (res.tui_binary || 'freebuff'), 'bad');
      if (res.agent && !['freehive', 'freebuff-tui'].includes(res.agent) && res.agent_available === false) toast(res.agent + ' binary not found: ' + (res.agent_binary || res.agent), 'bad');
      await refresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  $('#ag-run-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const instance = $('#ag-run-instance').value;
    const prompt = $('#ag-run-prompt').value.trim();
    if (!instance || !prompt) { toast('Choose an instance and enter a prompt', 'bad'); return; }
    const body = { instance, prompt };
    if ($('#ag-run-provider').value.trim()) body.provider = $('#ag-run-provider').value.trim();
    if ($('#ag-run-model').value.trim()) body.model = $('#ag-run-model').value.trim();
    try {
      const res = await api('/api/runs', { method: 'POST', body });
      $('#ag-run-prompt').value = '';
      toast('Queued ' + res.run_id + ' (' + res.provider + ')');
      await refresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });

  async function refresh() {
    const [instRes, runRes] = await Promise.all([api('/api/instances'), api('/api/runs?limit=100')]);
    const instances = instRes.instances || [];
    setHtml('ag-instances', instances.length
      ? '<div class="list">' + instances.map((inst) =>
          '<div class="item"><div class="title">' + esc(inst.name) + ' ' + pill(inst.agent || 'freehive')
          + '<span class="right"><button class="danger" onclick="removeInstance(\'' + esc(inst.name) + '\')">Remove</button></span></div>'
          + '<div class="meta mono">' + esc(inst.dir) + '</div>'
          + '<div class="meta">' + esc((inst.agent || 'freehive') !== 'freehive' ? ((inst.agent === 'freebuff-tui' ? 'Freebuff TUI agent' : 'Agent: ' + inst.agent) + (inst.model ? ' · model: ' + inst.model : '')) : (inst.provider || 'auto') + (inst.model ? '/' + inst.model : ''))
          + ' · ' + esc(inst.sessions || 0) + ' sessions · queued ' + esc(inst.queued || 0) + '</div>'
          + (inst.active_run ? '<div class="meta">active: ' + esc(inst.active_run.id) + ' ' + pill(inst.active_run.status) + ' ' + esc(previewValue(inst.active_run.prompt, 90)) + '</div>' : '')
          + '</div>').join('') + '</div>'
      : emptyRow('No instances yet.'));
    const options = instances.map((i) => '<option value="' + esc(i.name) + '">' + esc(i.name) + ' (' + esc(i.agent || 'freehive') + ')</option>').join('');
    const select = $('#ag-run-instance');
    if (select) {
      const current = select.value;
      if (select.dataset.sig !== options) {
        select.innerHTML = options || '<option value="">No instances</option>';
        select.dataset.sig = options;
        if (current && Array.from(select.options).some((o) => o.value === current)) select.value = current;
      }
    }
    const filter = ($('#ag-filter') || {}).value || 'all';
    let runs = runRes.runs || [];
    if (filter === 'active') runs = runs.filter((r) => ['queued', 'running', 'waiting_for_input'].includes(r.status));
    else if (filter === 'succeeded') runs = runs.filter((r) => r.status === 'succeeded');
    else if (filter === 'failed') runs = runs.filter((r) => ['failed', 'cancelled', 'interrupted'].includes(r.status));
    setHtml('ag-runs', runs.length ? runsTable(runs) : emptyRow('No runs match this filter.'));
    S.currentRefresh = refresh;
  }
  $('#ag-filter').addEventListener('change', () => { refresh().catch((e) => toast(e.message, 'bad')); });
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 3000);
}

async function removeInstance(name) {
  if (!confirm('Remove instance "' + name + '"? Workspace files are not deleted.')) return;
  try {
    await api('/api/instances/' + encodeURIComponent(name), { method: 'DELETE' });
    toast('Removed ' + name);
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

/* ------------------------------------------------------------------ */
/* Run modal                                                          */
/* ------------------------------------------------------------------ */

async function openRunModal(id) {
  S.modalRun = id;
  const root = $('#modal-root');
  root.innerHTML = '<div class="overlay" id="run-overlay"><div class="modal" id="run-modal"><div class="empty">Loading…</div></div></div>';
  $('#run-overlay').addEventListener('click', (e) => { if (e.target.id === 'run-overlay') closeRunModal(); });
  await loadRunModal(id);
  if (S.modalTimer) clearInterval(S.modalTimer);
  S.modalTimer = setInterval(() => {
    if (!S.modalRun) return;
    loadRunModal(S.modalRun).catch(() => {});
  }, 2000);
}

function closeRunModal() {
  S.modalRun = null;
  if (S.modalTimer) { clearInterval(S.modalTimer); S.modalTimer = null; }
  $('#modal-root').innerHTML = '';
}

async function loadRunModal(id) {
  const modal = $('#run-modal');
  if (!modal) return;
  let data;
  try { data = await api('/api/runs/' + encodeURIComponent(id)); }
  catch (e) { if (!e.unauthorized) modal.innerHTML = errorHtml(e) + '<div class="inline-form"><button onclick="closeRunModal()">Close</button></div>'; return; }
  const run = data.run || {};
  const events = data.events || [];
  const result = data.result;
  const pending = run.pending_approvals || [];
  const terminal = ['succeeded', 'failed', 'cancelled', 'interrupted'].includes(run.status);
  let html = '<div class="head"><h2>Run <span class="mono">' + esc(run.id) + '</span></h2>' + pill(run.status)
    + '<span class="right"><button onclick="closeRunModal()">Close</button></span></div>';
  html += '<dl class="kv">'
    + '<dt>Session</dt><dd><a href="#sessions/' + encodeURIComponent(run.session_id) + '" onclick="closeRunModal()">' + esc(run.session_id) + '</a></dd>'
    + '<dt>Instance</dt><dd>' + esc(run.instance) + '</dd>'
    + '<dt>Route</dt><dd>' + esc((run.provider || 'auto') + (run.model ? '/' + run.model : '')) + '</dd>'
    + '<dt>Elapsed</dt><dd>' + esc(fmtDur(run.elapsed_s)) + ' (wait ' + esc(fmtDur(run.wait_s)) + ')</dd>'
    + '<dt>Created</dt><dd>' + esc(fmtTime(run.created_at)) + '</dd>'
    + '<dt>Last activity</dt><dd>' + esc(run.last_activity || '-') + ' · ' + esc(fmtTime(run.last_activity_at)) + '</dd>'
    + '<dt>Prompt</dt><dd>' + esc(run.prompt) + '</dd>';
  if (run.changed_files && run.changed_files.length) html += '<dt>Changed files</dt><dd class="mono">' + run.changed_files.map(esc).join('<br>') + '</dd>';
  if (run.error) html += '<dt>Error</dt><dd style="color:var(--bad)">' + esc(run.error) + '</dd>';
  html += '</dl>';
  if (!terminal) {
    html += '<div class="inline-form"><button class="danger" onclick="cancelRun(\'' + esc(run.id) + '\')">Cancel run</button>'
      + (run.status === 'waiting_for_input' ? '<span class="small">Waiting for approval below.</span>' : '') + '</div>';
  }
  if (pending.length) {
    html += '<h3>Pending approvals</h3><div class="list">' + pending.map((a) => approvalItem(a)).join('') + '</div>';
  }
  if (result && result.answer) {
    html += '<h3>Answer</h3><pre class="block" style="max-height:260px">' + esc(result.answer) + '</pre>';
  }
  html += '<h3>Events (' + events.length + ')</h3><div class="events">' + eventsHtml(events) + '</div>';
  modal.innerHTML = html;
}

async function cancelRun(id) {
  try {
    const res = await api('/api/runs/' + encodeURIComponent(id) + '/cancel', { method: 'POST', body: {} });
    toast('Run ' + res.run_id + ' is ' + res.status);
    await loadRunModal(id);
    if (S.currentRefresh) S.currentRefresh().catch(() => {});
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

function eventsHtml(events) {
  if (!events || !events.length) return '<div class="empty">No events yet.</div>';
  return events.slice(-400).map((ev) => {
    const data = ev.data || {};
    let detail = '';
    const type = ev.type || 'event';
    if (type === 'text') detail = String(data.text || '');
    else if (type === 'tool_call') detail = (data.toolName || 'tool') + ' ' + previewValue(data.input, 220);
    else if (type === 'tool_result') detail = (data.toolName || 'tool') + ' ' + previewValue(data.output, 220);
    else if (type === 'error') detail = String(data.message || '');
    else if (type === 'run_queued') detail = 'instance=' + data.instance + ' provider=' + (data.provider || 'auto') + ' prompt=' + previewValue(data.prompt, 120);
    else if (type === 'run_started') detail = 'instance=' + data.instance + ' provider=' + (data.provider || 'auto');
    else if (type === 'run_finished') detail = 'status=' + data.status + (data.error ? ' error=' + previewValue(data.error, 160) : '') + (data.elapsed_ms !== undefined ? ' elapsed=' + fmtDur((data.elapsed_ms || 0) / 1000) : '');
    else if (type === 'model_call') detail = (data.scope || 'main') + ' ' + (data.provider || '?') + '/' + (data.model || '?') + (data.usage && data.usage.total_tokens !== undefined ? ' tokens=' + data.usage.total_tokens : '') + ' ' + fmtDur((data.elapsed_ms || 0) / 1000);
    else if (type === 'approval_request') detail = '[' + data.id + '] ' + data.kind + ': ' + data.summary;
    else if (type === 'approval_resolved') detail = '[' + data.id + '] ' + data.status + (data.expired ? ' (expired)' : '');
    else if (type === 'tui_session') detail = 'tui=' + data.tui_id + ' cwd=' + data.cwd;
    else if (type === 'provider_error') detail = (data.provider || '?') + ' ' + (data.error_type || 'error') + ': ' + previewValue(data.error, 180);
    else if (type === 'subagent_start' || type === 'subagent_finish') detail = (data.role || 'subagent') + ' ' + (data.status || '') + ' ' + (data.provider || '') + '/' + (data.model || '');
    else detail = previewValue(data, 220);
    return '<div class="ev"><span class="t">' + esc(eventTime(ev.ts)) + '</span>'
      + '<span class="type ' + esc(type) + '">' + esc(type) + '</span><span class="d">' + esc(detail) + '</span></div>';
  }).join('');
}

/* ------------------------------------------------------------------ */
/* Sessions                                                           */
/* ------------------------------------------------------------------ */

async function renderSessions(key) {
  $('#main').innerHTML = '<div class="card"><div class="bar"><h2 style="margin:0">Sessions</h2><span class="small" id="ss-count"></span></div><div id="ss-list"></div></div>';
  async function refresh() {
    const data = await api('/api/sessions?limit=200');
    const sessions = data.sessions || [];
    setHtml('ss-count', sessions.length + ' session(s)');
    setHtml('ss-list', sessions.length
      ? '<table><thead><tr><th>Session</th><th>Instance</th><th>Agent</th><th>Route</th><th>Runs</th><th>Last run</th><th>Updated</th></tr></thead><tbody>'
        + sessions.map((s) => '<tr class="click" onclick="go(\'sessions/' + encodeURIComponent(s.id) + '\')">'
          + '<td class="mono">' + esc(s.id) + '</td>'
          + '<td>' + esc(s.instance) + '</td>'
          + '<td>' + pill(s.agent || 'freehive') + '</td>'
          + '<td>' + esc((s.provider || 'auto') + (s.model ? '/' + s.model : '')) + '</td>'
          + '<td>' + esc(s.runs) + (s.active_runs && s.active_runs.length ? ' ' + pill('running') : '') + '</td>'
          + '<td>' + (s.last_run ? pill(s.last_run.status) + ' <span class="small">' + esc(previewValue(s.last_run.prompt, 50)) + '</span>' : '-') + '</td>'
          + '<td class="small nowrap">' + esc(fmtTime(s.updated_at)) + '</td></tr>').join('')
        + '</tbody></table>'
      : emptyRow('No sessions yet. Queue a run to create one.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 3000);
}

async function renderSessionDetail(key, sessionId) {
  const main = $('#main');
  main.innerHTML = `
    <div class="bar"><a href="#sessions">← All sessions</a><span class="mono small" id="sd-id">${esc(sessionId)}</span></div>
    <div id="sd-head"></div>
    <div class="grid stats" id="sd-stats"></div>
    <div class="card" id="sd-approvals-card" style="display:none"><h2>Pending approvals</h2><div id="sd-approvals"></div></div>
    <div class="two">
      <div>
        <div class="card"><h2>Runs</h2><div id="sd-runs"></div></div>
        <div class="card"><h2>Events</h2><div class="events" id="sd-events"></div></div>
      </div>
      <div>
        <div class="card">
          <h2>Send follow-up</h2>
          <form id="sd-send-form">
            <label class="field">Prompt<textarea id="sd-prompt" placeholder="Continue this session..."></textarea></label>
            <div class="form-grid" style="margin-top:8px">
              <label class="field">Provider (optional)<input id="sd-provider"></label>
              <label class="field">Model (optional)<input id="sd-model"></label>
            </div>
            <div class="inline-form"><button class="primary" type="submit">Send</button><button type="button" class="danger" onclick="cancelSession(\'' + esc(sessionId) + '\')">Cancel active runs</button></div>
          </form>
        </div>
        <div class="card"><h2>Diagnostics</h2><div id="sd-diag"></div></div>
      </div>
    </div>`;
  $('#sd-send-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const prompt = $('#sd-prompt').value.trim();
    if (!prompt) { toast('Enter a prompt', 'bad'); return; }
    const body = { prompt };
    if ($('#sd-provider').value.trim()) body.provider = $('#sd-provider').value.trim();
    if ($('#sd-model').value.trim()) body.model = $('#sd-model').value.trim();
    try {
      const res = await api('/api/sessions/' + encodeURIComponent(sessionId) + '/send', { method: 'POST', body });
      $('#sd-prompt').value = '';
      toast('Queued ' + res.run_id);
      await refresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  let lastEventsJson = '';
  async function refresh() {
    const data = await api('/api/sessions/' + encodeURIComponent(sessionId));
    const st = data.status || {};
    const diag = data.diagnostics || {};
    const runs = st.runs || [];
    const events = data.events || [];
    setHtml('sd-head', '<div class="card"><div class="bar" style="margin:0"><h2 style="margin:0">Session <span class="mono">' + esc(st.id) + '</span></h2>'
      + (diag.instance ? pill((diag.provider === 'freebuff-tui') ? 'freebuff-tui' : 'freehive') : '')
      + '<span class="right small">created ' + esc(fmtTime(st.created_at)) + ' · updated ' + esc(fmtTime(st.updated_at)) + '</span></div>'
      + '<dl class="kv" style="margin-top:8px"><dt>Instance</dt><dd>' + esc(st.instance || '-') + '</dd>'
      + '<dt>Route</dt><dd>' + esc((st.provider || 'auto') + (st.model ? '/' + st.model : '')) + '</dd>'
      + '<dt>Workspace</dt><dd class="mono">' + esc(diag.dir || '-') + '</dd>'
      + '<dt>State</dt><dd>' + ((diag.state && diag.state.has_state) ? 'saved (' + esc((diag.state.messages || 0)) + ' messages, ' + esc(diag.state.bytes || 0) + ' bytes)' : 'none') + '</dd></dl></div>');
    const usage = (diag.usage && diag.usage.summary) || {};
    const statusCounts = (diag.status && diag.status.runs_by_status) || {};
    const statusText = Object.keys(statusCounts).map((k) => k + ': ' + statusCounts[k]).join(', ') || 'no runs';
    setHtml('sd-stats', [
      statCard(runs.length, 'Runs', statusText),
      statCard(usage.calls || 0, 'Model calls', (usage.failed_calls || 0) + ' failed'),
      statCard((usage.total_tokens || 0).toLocaleString(), 'Tokens', (usage.prompt_tokens || 0) + ' in / ' + (usage.completion_tokens || 0) + ' out'),
      statCard((diag.tools && diag.tools.total_calls) || 0, 'Tool calls', ((diag.tools && diag.tools.total_errors) || 0) + ' errors'),
      statCard((diag.approvals && diag.approvals.pending) || 0, 'Pending approvals', ((diag.approvals && diag.approvals.items.length) || 0) + ' total'),
      statCard((diag.issues || []).length, 'Issues', 'diagnostics flags'),
    ].join(''));
    const pending = st.pending_approvals || [];
    const apprCard = $('#sd-approvals-card');
    if (pending.length) { apprCard.style.display = ''; setHtml('sd-approvals', '<div class="list">' + pending.map((a) => approvalItem(a)).join('') + '</div>'); }
    else { apprCard.style.display = 'none'; }
    setHtml('sd-runs', runs.length
      ? '<div class="list">' + runs.slice().reverse().map((r) => runItem(r)).join('') + '</div>'
      : emptyRow('No runs in this session.'));
    const evJson = JSON.stringify(events.map((e) => [e.seq, e.type]));
    if (evJson !== lastEventsJson) {
      lastEventsJson = evJson;
      const box = $('#sd-events');
      const atBottom = box && (box.scrollTop + box.clientHeight >= box.scrollHeight - 40);
      const html = eventsHtml(events);
      setHtml('sd-events', html);
      const el = $('#sd-events');
      if (el && atBottom) el.scrollTop = el.scrollHeight;
    }
    const tools = (diag.tools && diag.tools.by_name) || {};
    const providers = diag.providers || [];
    let diagHtml = '<dl class="kv">';
    diagHtml += '<dt>Events</dt><dd>' + esc((diag.events && diag.events.total) || 0) + ' total' + (diag.events && diag.events.by_type ? ' · ' + esc(previewValue(diag.events.by_type, 160)) : '') + '</dd>';
    diagHtml += '<dt>Tools</dt><dd>' + (Object.keys(tools).length ? Object.keys(tools).map((k) => esc(k) + ': ' + esc(tools[k].calls) + (tools[k].errors ? ' (' + esc(tools[k].errors) + ' errors)' : '')).join(', ') : '-') + '</dd>';
    diagHtml += '<dt>Changed files</dt><dd class="mono">' + ((diag.changed_files || []).length ? diag.changed_files.map(esc).join('<br>') : '-') + '</dd>';
    if (providers.length) diagHtml += '<dt>Providers</dt><dd>' + providers.map((p) => esc(p.id) + ' ' + pill(p.status)).join(' ') + '</dd>';
    if ((diag.errors || []).length) diagHtml += '<dt>Errors</dt><dd>' + diag.errors.slice(-6).map((e) => '<div style="color:var(--bad)">' + esc(e.source || '') + ': ' + esc(previewValue(e.message || e.error_type, 160)) + '</div>').join('') + '</dd>';
    if ((diag.issues || []).length) diagHtml += '<dt>Issues</dt><dd>' + diag.issues.map((i) => '<div>[' + esc(i.severity || 'info') + '] ' + esc(i.code) + ': ' + esc(i.message) + '</div>').join('') + '</dd>';
    diagHtml += '</dl>';
    setHtml('sd-diag', diagHtml);
    S.currentRefresh = refresh;
  }
  window.refreshSession = refresh;
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 2200);
}

async function cancelSession(sessionId) {
  if (!confirm('Cancel all active or queued runs in this session?')) return;
  try {
    const res = await api('/api/sessions/' + encodeURIComponent(sessionId) + '/cancel', { method: 'POST', body: {} });
    toast('Cancelled ' + (res.cancelled || []).length + ' run(s)');
    if (window.refreshSession) await window.refreshSession();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

/* ------------------------------------------------------------------ */
/* Freebuff TUI                                                       */
/* ------------------------------------------------------------------ */

async function renderTuiList(key) {
  $('#main').innerHTML = `
    <div class="card">
      <h2>Start a Freebuff TUI session</h2>
      <form id="tui-new-form">
        <div class="form-grid">
          <label class="field">Workspace directory<input id="tui-new-cwd" placeholder="/abs/path/to/repo" required></label>
          <label class="field">Name (optional)<input id="tui-new-name" placeholder="Freebuff TUI"></label>
          <label class="field">Rows<input id="tui-new-rows" type="number" value="36" min="8" max="120"></label>
          <label class="field">Columns<input id="tui-new-cols" type="number" value="110" min="40" max="400"></label>
          <div><button class="primary" type="submit">Start TUI</button></div>
        </div>
        <div class="small" style="margin-top:6px">The session runs the installed <code>freebuff</code> CLI in a pseudo-terminal. Open it to view the live screen, type prompts and send keys.</div>
      </form>
    </div>
    <div id="tui-avail"></div>
    <div class="card"><h2>Live and recent TUI sessions</h2><div id="tui-list"></div></div>`;
  $('#tui-new-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      cwd: $('#tui-new-cwd').value.trim(),
      name: $('#tui-new-name').value.trim() || undefined,
      rows: Number($('#tui-new-rows').value) || 36,
      cols: Number($('#tui-new-cols').value) || 110,
      origin: 'web',
    };
    if (!body.name) delete body.name;
    try {
      const res = await api('/api/tui', { method: 'POST', body });
      toast('Started ' + res.id);
      go('tui/' + encodeURIComponent(res.id));
    } catch (err) {
      if (err.unauthorized) return;
      let msg = err.message;
      if (err.data && err.data.hint) msg += ' — ' + err.data.hint;
      toast(msg, 'bad');
    }
  });
  async function refresh() {
    const data = await api('/api/tui');
    if (data.available === false) {
      setHtml('tui-avail', '<div class="alert">Freebuff binary not found (' + esc(data.binary || 'freebuff') + '). Install the Freebuff CLI or set FH_FREEBUFF_BIN, then restart the service.</div>');
    } else { setHtml('tui-avail', ''); }
    const sessions = data.sessions || [];
    setHtml('tui-list', sessions.length
      ? '<div class="list">' + sessions.slice().reverse().map((s) =>
          '<div class="item click" onclick="go(\'tui/' + encodeURIComponent(s.id) + '\')">'
          + '<div class="title">' + pill(s.state) + '<span class="mono">' + esc(s.id) + '</span><span>' + esc(s.name) + '</span>'
          + '<span class="right small">' + esc(s.cols) + 'x' + esc(s.rows) + ' · ' + esc(s.origin || '') + '</span></div>'
          + '<div class="meta mono">' + esc(s.cwd) + '</div>'
          + '<div class="chips">' + (s.run_id ? '<span class="chip">run <a href="#sessions/' + encodeURIComponent(s.session_id || '') + '">' + esc(s.run_id) + '</a></span>' : '')
          + (s.instance ? '<span class="chip">instance ' + esc(s.instance) + '</span>' : '')
          + (s.chat_id ? '<span class="chip">chat ' + esc(s.chat_id) + '</span>' : '')
          + '<span class="chip">pid ' + esc(s.pid || '-') + '</span>'
          + (s.exit_code !== null && s.exit_code !== undefined ? '<span class="chip">exit ' + esc(s.exit_code) + '</span>' : '')
          + '</div></div>').join('') + '</div>'
      : emptyRow('No TUI sessions yet. Start one above.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 3000);
}

async function renderTuiDetail(key, tuiId) {
  S.tuiId = tuiId;
  S.tuiRev = -1;
  S.tuiChatKey = '';
  $('#main').innerHTML = `
    <div class="bar"><a id="tui-back" href="#tui">← All TUI sessions</a><span class="mono small">${esc(tuiId)}</span></div>
    <div class="card tight" id="tui-head"></div>
    <div class="two" id="tui-two">
      <div>
        <div class="card">
          <div class="bar" style="justify-content:space-between"><h2 style="margin:0">Terminal</h2><span class="small" id="tui-size"></span></div>
          <div class="term-wrap"><pre class="term" id="tui-term">Loading…</pre></div>
          <div class="inline-form">
            <input id="tui-input" class="grow" placeholder="Type text for the Freebuff TUI..." autocomplete="off" spellcheck="false">
            <button class="primary" id="tui-send-btn" title="Type the text and press Enter">Send ⏎</button>
            <button id="tui-type-btn" title="Type the text without pressing Enter">Type text</button>
          </div>
          <div class="keys" id="tui-keys">
            <button onclick="tuiKey('esc')">Esc</button>
            <button onclick="tuiKey('tab')">Tab</button>
            <button onclick="tuiKey('enter')">Enter ⏎</button>
            <button onclick="tuiKey('backspace')">⌫</button>
            <button onclick="tuiKey('up')">↑</button><button onclick="tuiKey('down')">↓</button>
            <button onclick="tuiKey('left')">←</button><button onclick="tuiKey('right')">→</button>
            <button onclick="tuiKey('ctrl+c')">Ctrl+C</button>
            <button onclick="tuiKey('ctrl+d')">Ctrl+D</button>
            <button onclick="tuiKey('ctrl+l')">Ctrl+L</button>
            <button onclick="tuiKey('shift+tab')">Shift+Tab</button>
          </div>
          <div class="inline-form">
            <label class="field">Rows<input id="tui-rows" type="number" value="36" min="8" max="120" style="width:80px"></label>
            <label class="field">Cols<input id="tui-cols" type="number" value="110" min="40" max="400" style="width:90px"></label>
            <button onclick="tuiResize()">Apply resize</button>
            <span class="right"><button class="danger" onclick="tuiClose()">Close session</button></span>
          </div>
          <div class="small" id="tui-note" style="margin-top:6px"></div>
        </div>
      </div>
      <div class="chat-col">
        <div class="card" id="tui-chat-card"><h2>Freebuff conversation</h2><div class="chat" id="tui-chat"><div class="empty">No chat messages yet.</div></div></div>
      </div>
    </div>`;
  const input = $('#tui-input');
  const send = async (enter) => {
    const text = input.value;
    if (!text && !enter) return;
    input.value = '';
    await tuiInput(text, enter);
  };
  $('#tui-send-btn').addEventListener('click', () => send(true));
  $('#tui-type-btn').addEventListener('click', () => send(false));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); send(true); }
  });

  async function refresh() {
    let data;
    try { data = await api('/api/tui/' + encodeURIComponent(tuiId)); }
    catch (e) {
      if (e.unauthorized) return;
      setHtml('tui-head', errorHtml(e));
      return;
    }
    if (S.tuiId !== tuiId) return;
    const alive = !!data.alive;
    const projectTerm = data.origin === 'project';
    const chatCard = $('#tui-chat-card');
    if (chatCard) chatCard.style.display = projectTerm ? 'none' : '';
    const two = $('#tui-two');
    if (two) two.style.gridTemplateColumns = projectTerm ? '1fr' : '';
    const backLink = $('#tui-back');
    if (backLink) {
      const proj = data.meta && data.meta.project;
      backLink.href = proj ? '#projects/' + encodeURIComponent(proj) : '#tui';
      backLink.textContent = proj ? '← Back to project' : '← All TUI sessions';
    }
    const tuiInput = $('#tui-input');
    if (tuiInput) tuiInput.placeholder = projectTerm ? 'Type a shell command...' : 'Type text for the Freebuff TUI...';
    setHtml('tui-head', '<div class="bar" style="margin:0">'
      + pill(data.state) + '<strong>' + esc(data.name) + '</strong>'
      + '<span class="mono small">' + esc(data.id) + '</span>'
      + '<span class="right small">' + esc(data.cols) + 'x' + esc(data.rows) + ' · pid ' + esc(data.pid || '-') + '</span></div>'
      + '<dl class="kv" style="margin-top:6px"><dt>Workspace</dt><dd class="mono">' + esc(data.cwd) + '</dd>'
      + '<dt>Origin</dt><dd>' + esc(data.origin || '-') + ' · created ' + esc(fmtTime(data.created_at)) + ' · updated ' + esc(fmtTime(data.updated_at)) + '</dd></dl>'
      + ((data.run_id || data.session_id || data.instance || data.chat_id) ? '<div class="chips">'
        + (data.run_id ? '<span class="chip">run <a href="#agents" onclick="openRunModal(\'' + esc(data.run_id) + '\');return false;">' + esc(data.run_id) + '</a></span>' : '')
        + (data.session_id ? '<span class="chip"><a href="#sessions/' + encodeURIComponent(data.session_id) + '">session ' + esc(data.session_id) + '</a></span>' : '')
        + (data.instance ? '<span class="chip">instance ' + esc(data.instance) + '</span>' : '')
        + (data.chat_id ? '<span class="chip">chat ' + esc(data.chat_id) + '</span>' : '')
        + '</div>' : ''));
    const screen = data.screen || {};
    if (S.tuiRev !== data.revision) {
      S.tuiRev = data.revision;
      const term = $('#tui-term');
      if (term) {
        term.innerHTML = screen.html || '<span class="muted">(empty screen)</span>';
        term.scrollTop = term.scrollHeight;
      }
    }
    const sizeEl = $('#tui-size');
    if (sizeEl) sizeEl.textContent = (screen.cols || data.cols) + ' x ' + (screen.rows || data.rows) + (screen.cursor ? ' · cursor ' + screen.cursor.row + ',' + screen.cursor.col : '');
    const rowsInput = $('#tui-rows'), colsInput = $('#tui-cols');
    if (document.activeElement !== rowsInput && document.activeElement !== colsInput) {
      if (rowsInput) rowsInput.value = data.rows;
      if (colsInput) colsInput.value = data.cols;
    }
    const note = $('#tui-note');
    if (note) note.textContent = alive
      ? (projectTerm ? 'Keys and text go to the project shell.' : 'Keys and text go to the live TUI. Use Esc/Tab/arrows for its menus, or type a prompt and press Send.')
      : (projectTerm ? 'This terminal process has exited. Its final screen remains visible.' : 'This TUI process has exited. Its final screen and conversation remain visible.');
    $('#tui-input').disabled = !alive;
    $('#tui-send-btn').disabled = !alive;
    $('#tui-type-btn').disabled = !alive;
    const chat = data.chat || { messages: [] };
    const messages = chat.messages || [];
    const sig = String(chat.chat_id || '') + ':' + JSON.stringify(messages.map((m) => [m.role, (m.text || '').length, (m.reasoning || '').length, m.is_complete, (m.tools || []).map((t) => [t.name, (typeof t.output === 'string' ? t.output.length : 0), JSON.stringify(t.input || '').length])]));
    if (sig !== S.tuiChatKey) {
      S.tuiChatKey = sig;
      setHtml('tui-chat', chatHtml(messages));
      const box = $('#tui-chat');
      if (box) box.scrollTop = box.scrollHeight;
    }
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 1200);
}

function chatHtml(messages) {
  if (!messages.length) return '<div class="empty">No chat messages yet. Send a prompt above.</div>';
  return messages.slice(-40).map((m) => {
    const role = m.role || 'message';
    let html = '<div class="msg ' + esc(role === 'user' ? 'user' : 'assistant') + '"><div class="role">' + esc(role) + (m.timestamp ? ' · ' + esc(m.timestamp) : '') + (m.is_complete === true ? ' · complete' : (m.is_complete === false ? ' · working…' : '')) + '</div>';
    if (m.reasoning) html += '<details class="fold"><summary>Reasoning</summary><div class="reason">' + esc(m.reasoning) + '</div></details>';
    if (m.text) html += '<div class="text">' + esc(m.text) + '</div>';
    if (m.tools && m.tools.length) {
      html += '<details class="fold"><summary>' + m.tools.length + ' tool call(s)</summary>';
      for (const tool of m.tools) {
        html += '<div class="small" style="margin-top:5px"><strong>' + esc(tool.name) + '</strong> ' + esc(previewValue(tool.input, 180)) + '</div>';
        if (tool.output !== undefined && tool.output !== null && tool.output !== '') html += '<pre class="block" style="max-height:120px">' + esc(previewValue(tool.output, 600)) + '</pre>';
      }
      html += '</details>';
    }
    html += '</div>';
    return html;
  }).join('');
}

async function tuiInput(text, enter) {
  if (!S.tuiId) return;
  try {
    const body = {};
    if (text) body.text = text;
    if (enter) body.enter = true;
    await api('/api/tui/' + encodeURIComponent(S.tuiId) + '/input', { method: 'POST', body });
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function tuiKey(name) {
  if (!S.tuiId) return;
  try {
    await api('/api/tui/' + encodeURIComponent(S.tuiId) + '/input', { method: 'POST', body: { keys: [name] } });
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function tuiResize() {
  if (!S.tuiId) return;
  const rows = Number($('#tui-rows').value);
  const cols = Number($('#tui-cols').value);
  try {
    await api('/api/tui/' + encodeURIComponent(S.tuiId) + '/resize', { method: 'POST', body: { rows, cols } });
    toast('Resized to ' + cols + 'x' + rows);
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function tuiClose() {
  if (!S.tuiId) return;
  if (!confirm('Close this Freebuff TUI session?')) return;
  try {
    await api('/api/tui/' + encodeURIComponent(S.tuiId), { method: 'DELETE' });
    toast('TUI session closed');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

/* ------------------------------------------------------------------ */
/* Approvals                                                          */
/* ------------------------------------------------------------------ */

async function renderApprovals(key) {
  $('#main').innerHTML = '<div class="card"><div class="bar"><h2 style="margin:0">Pending approvals</h2><span class="small">Decide requests from coding agents.</span></div><div id="ap-list"></div></div>';
  async function refresh() {
    const data = await api('/api/approvals');
    const approvals = data.approvals || [];
    setHtml('ap-list', approvals.length ? '<div class="list">' + approvals.map((a) => approvalItem(a)).join('') + '</div>' : emptyRow('No pending approvals.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 2000);
}

/* ------------------------------------------------------------------ */
/* Schedules                                                          */
/* ------------------------------------------------------------------ */

async function renderSchedules(key) {
  $('#main').innerHTML = `
    <div class="card">
      <h2>Schedule a run</h2>
      <form id="sc-form">
        <div class="form-grid">
          <label class="field">Instance<select id="sc-instance"></select></label>
          <label class="field">When (ISO or +30m, +2h)<input id="sc-at" placeholder="+30m" required></label>
          <label class="field">Provider (optional)<input id="sc-provider" placeholder="auto"></label>
          <label class="field">Model (optional)<input id="sc-model"></label>
        </div>
        <div class="spacer"></div>
        <label class="field">Prompt<textarea id="sc-prompt" placeholder="Task to run later..."></textarea></label>
        <div class="inline-form"><button class="primary" type="submit">Add schedule</button></div>
      </form>
    </div>
    <div class="card"><h2>Schedules</h2><div id="sc-list"></div></div>`;
  $('#sc-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      instance: $('#sc-instance').value,
      prompt: $('#sc-prompt').value.trim(),
      at: $('#sc-at').value.trim(),
    };
    if ($('#sc-provider').value.trim()) body.provider = $('#sc-provider').value.trim();
    if ($('#sc-model').value.trim()) body.model = $('#sc-model').value.trim();
    if (!body.instance || !body.prompt || !body.at) { toast('Choose an instance, prompt and time', 'bad'); return; }
    try {
      const res = await api('/api/schedules', { method: 'POST', body });
      $('#sc-prompt').value = '';
      toast('Scheduled ' + res.id + ' for ' + res.at);
      await refresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  async function refresh() {
    const [schRes, instRes] = await Promise.all([api('/api/schedules'), api('/api/instances')]);
    const instances = instRes.instances || [];
    const options = instances.map((i) => '<option value="' + esc(i.name) + '">' + esc(i.name) + '</option>').join('');
    const select = $('#sc-instance');
    if (select && select.dataset.sig !== options) {
      const current = select.value;
      select.innerHTML = options || '<option value="">No instances</option>';
      select.dataset.sig = options;
      if (current && Array.from(select.options).some((o) => o.value === current)) select.value = current;
    }
    const schedules = schRes.schedules || [];
    setHtml('sc-list', schedules.length
      ? '<table><thead><tr><th>ID</th><th>Status</th><th>When</th><th>Instance</th><th>Route</th><th>Prompt</th><th>Run</th><th></th></tr></thead><tbody>'
        + schedules.map((s) => '<tr><td class="mono">' + esc(s.id) + '</td><td>' + pill(s.status) + '</td>'
          + '<td class="nowrap">' + esc(fmtTime(s.at)) + '</td><td>' + esc(s.instance) + '</td>'
          + '<td>' + esc((s.provider || 'auto') + (s.model ? '/' + s.model : '')) + '</td>'
          + '<td>' + esc(previewValue(s.prompt, 80)) + (s.error ? '<div class="small" style="color:var(--bad)">' + esc(s.error) + '</div>' : '') + '</td>'
          + '<td class="mono small">' + (s.run_id ? '<a href="#sessions/' + encodeURIComponent(s.session_id || '') + '">' + esc(s.run_id) + '</a>' : '-') + '</td>'
          + '<td>' + (s.status === 'pending' ? '<button class="danger" onclick="removeSchedule(\'' + esc(s.id) + '\')">Remove</button>' : '') + '</td></tr>').join('')
        + '</tbody></table>'
      : emptyRow('No scheduled runs.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 4000);
}

async function removeSchedule(id) {
  try {
    await api('/api/schedules/' + encodeURIComponent(id), { method: 'DELETE' });
    toast('Removed ' + id);
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

/* ------------------------------------------------------------------ */
/* Providers & limits                                                 */
/* ------------------------------------------------------------------ */

async function renderProviders(key) {
  $('#main').innerHTML = `
    <div class="bar">
      <button onclick="testProviders()">Test all providers</button>
      <button onclick="resetProviders()">Reset all cooldowns</button>
      <button class="primary" onclick="loadLimits(true)">Load full limits (refresh)</button>
      <span class="small" id="prov-msg"></span>
    </div>
    <div id="prov-warnings"></div>
    <div class="card"><h2>Providers &amp; API keys</h2><div class="small" style="margin-bottom:8px">Keys are stored on the server (system keychain, or local keystore when configured). They are never sent back to the browser. Use a provider's key page to create or rotate a key. Add named accounts to rotate several free-tier keys for the same provider.</div><div id="prov-list"></div></div>
    <div class="card"><h2>Agent credentials</h2><div id="agent-creds-list"></div></div>
    <div class="card"><h2>Model usage limits</h2><div id="limits-list"><div class="empty">Click "Load full limits" to fetch quotas, captured rate-limit headers and model context/output limits.</div></div></div>`;
  S.limits = null;
  S.providersById = {};
  async function refresh() {
    const [data, auth] = await Promise.all([api('/api/providers'), api('/api/auth')]);
    const authByProvider = {};
    (auth.providers || []).forEach((a) => { authByProvider[a.provider] = a; });
    setHtml('prov-warnings', (data.warnings || []).length ? '<div class="alert">' + data.warnings.map(esc).join('<br>') + '</div>' : '');
    const providers = data.providers || [];
    providers.forEach((p) => {
      const a = authByProvider[p.id] || {};
      S.providersById[p.id] = { id: p.id, label: p.label || p.id, kind: 'provider', key_url: p.key_url || a.key_url || null, source: a.source !== undefined ? a.source : p.credential_source, accounts: a.accounts || [] };
    });
    (auth.agent_credentials || []).forEach((a) => {
      S.providersById[a.provider] = { id: a.provider, label: a.label || a.provider, kind: 'agent', key_url: a.key_url || null, source: a.source, accounts: a.accounts || [] };
    });
    setHtml('prov-list', providers.length
      ? '<table><thead><tr><th>Provider</th><th>Status</th><th>Credential &amp; API key</th><th>Models</th><th>Roles</th><th>Last error / cooldown</th><th>Rate limit</th><th></th></tr></thead><tbody>'
        + providers.map((p) => {
          const a = authByProvider[p.id] || {};
          const source = a.source !== undefined ? a.source : p.credential_source;
          const stored = source === 'keychain' || source === 'keystore';
          const accounts = a.accounts || [];
          const accountCount = a.key_count !== undefined ? Number(a.key_count) : accounts.length;
          const sourceText = source
            ? (accountCount > 0 ? accountCount + (accountCount === 1 ? ' key' : ' keys') + ' · ' + source : String(source))
            : (p.keyless ? 'keyless (optional key)' : 'not configured');
          const keyUrl = p.key_url || a.key_url;
          const accountsHtml = accounts.length
            ? '<div class="small" style="margin-top:4px">' + accounts.map((acct) => {
                const acctName = acct.name || 'default';
                const acctSource = acct.source || 'stored';
                const removable = acctSource === 'keychain' || acctSource === 'keystore';
                const badges = (acctName === 'default' ? ' <span class="chip">default</span>' : '')
                  + (acct.cooldown_until ? ' <span class="small" style="color:var(--warn)">cooling until ' + esc(fmtTime(acct.cooldown_until)) + '</span>' : '');
                const removeBtn = removable
                  ? ' <button type="button" class="danger" style="padding:1px 5px" onclick="removeProviderKey(\'' + esc(p.id) + '\', \'' + esc(acctName) + '\')">Remove</button>'
                  : '';
                return '<div class="mono"><strong>' + esc(acctName) + '</strong> <span class="small">(' + esc(acctSource) + ')</span>' + badges + removeBtn + '</div>';
              }).join('') + '</div>'
            : '';
          const keyActions = (keyUrl ? '<a class="small" href="' + esc(keyUrl) + '" target="_blank" rel="noopener">Get key ↗</a> ' : '')
            + '<button type="button" onclick="openKeyModal(\'' + esc(p.id) + '\')">' + (stored ? 'Add / replace key' : 'Set key') + '</button>'
            + (stored ? ' <button type="button" class="danger" onclick="removeProviderKey(\'' + esc(p.id) + '\')">Remove all</button>' : '');
          const rl = p.rate_limit && p.rate_limit.groups ? p.rate_limit.groups : null;
          let rlText = '-';
          if (rl) {
            rlText = Object.keys(rl).map((k) => {
              const g = rl[k];
              return k + ': ' + (g.remaining !== undefined ? g.remaining : '?') + '/' + (g.limit !== undefined ? g.limit : '?') + (g.reset_seconds !== undefined ? ' (reset ' + g.reset_seconds + 's)' : '');
            }).join('<br>');
          }
          return '<tr><td><strong>' + esc(p.label || p.id) + '</strong><div class="small mono">' + esc(p.id) + ' · ' + esc(p.base_url || '') + '</div>'
            + (p.notes ? '<div class="small">' + esc(p.notes) + '</div>' : '') + '</td>'
            + '<td>' + pill(p.status) + '</td>'
            + '<td class="small"><div>' + esc(sourceText) + '</div>'
            + accountsHtml
            + '<div class="small mono">' + esc((p.env_vars || []).slice(0, 2).join(', ')) + '</div>'
            + '<div style="margin-top:4px">' + keyActions + '</div></td>'
            + '<td class="small">' + esc((p.models || []).length) + ' static/dynamic<div class="mono">' + esc(previewValue((p.models || []).slice(0, 3).join(', '), 70)) + '</div></td>'
            + '<td class="small">' + esc((p.roles || []).join(', ')) + '</td>'
            + '<td class="small">' + (p.cooldown_until ? 'cooling until ' + esc(fmtTime(p.cooldown_until)) : '-') + (p.last_error ? '<div style="color:var(--bad)">' + esc(previewValue(p.last_error, 120)) + '</div>' : '') + '</td>'
            + '<td class="small">' + rlText + '</td>'
            + '<td class="small"><button onclick="testProviders(\'' + esc(p.id) + '\')">Test</button> <button onclick="resetProviders(\'' + esc(p.id) + '\')">Reset</button></td></tr>';
        }).join('')
        + '</tbody></table>'
      : emptyRow('No providers configured.'));
    const agentCreds = auth.agent_credentials || [];
    setHtml('agent-creds-list', agentCreds.length ? agentCreds.map((t) => {
      const stored = t.source === 'keychain' || t.source === 'keystore';
      return '<div class="item"><div class="title">' + esc(t.label || t.provider) + ' ' + pill(t.status) + '<span class="small mono">' + esc(t.provider) + '</span></div>'
        + '<div class="meta">' + esc(t.notes || '') + '</div>'
        + '<div class="meta">Credential: ' + esc(t.source || (t.keyless ? 'keyless' : 'not configured')) + ' · env ' + esc((t.env_vars || []).join(', ')) + '</div>'
        + '<div class="inline-form">'
        + (t.key_url ? '<a class="small" href="' + esc(t.key_url) + '" target="_blank" rel="noopener">Get token ↗</a> ' : '')
        + '<button type="button" onclick="openKeyModal(\'' + esc(t.provider) + '\')">' + (stored ? 'Replace key' : 'Set key') + '</button>'
        + (stored ? ' <button type="button" class="danger" onclick="removeProviderKey(\'' + esc(t.provider) + '\')">Remove</button>' : '')
        + '</div></div>';
    }).join('') : emptyRow('No agent credentials.'));
    if (S.limits) renderLimits(S.limits);
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  S.reloadProviders = refresh;
  await refresh();
  startPoll(key, refresh, 5000);
}

function openKeyModal(providerId) {
  const info = S.providersById[providerId] || { id: providerId, label: providerId, kind: 'provider', accounts: [] };
  const root = $('#modal-root');
  const accounts = info.accounts || [];
  const storedAccounts = accounts.filter((a) => a.source === 'keychain' || a.source === 'keystore').map((a) => a.name || 'default');
  const stored = info.source === 'keychain' || info.source === 'keystore';
  const title = info.kind === 'provider'
    ? (stored || storedAccounts.length ? 'Add or replace API key' : 'Set API key')
    : (stored ? 'Replace API key' : 'Set API key');
  const testBtn = info.kind === 'provider'
    ? '<button class="primary" type="button" onclick="saveProviderKey(\'' + esc(providerId) + '\', true)">Save &amp; test</button> '
    : '';
  const accountsNote = info.kind === 'provider' && storedAccounts.length
    ? '<div class="small" style="margin-bottom:8px">Stored accounts: ' + storedAccounts.map((n) => '<span class="chip mono">' + esc(n) + '</span>').join(' ') + '</div>'
    : '';
  const datalist = info.kind === 'provider' && storedAccounts.length
    ? '<datalist id="key-account-names">' + storedAccounts.map((n) => '<option value="' + esc(n) + '"></option>').join('') + '</datalist>'
    : '';
  const nameField = info.kind === 'provider'
    ? '<label class="field">Account name (optional)<input id="key-name-input" list="key-account-names" maxlength="32" type="text" autocomplete="off" spellcheck="false" placeholder="e.g. work — leave blank to replace the default key"></label>'
      + '<div class="small" style="margin:-4px 0 8px">Leave blank to replace the default key. Enter a new name to add another account. Pick an existing name to replace that account. Use lowercase letters, digits, ".", "_" or "-" (max 32 characters).</div>' + datalist
    : '';
  root.innerHTML = '<div class="overlay center" id="key-overlay">'
    + '<div class="modal" style="max-width:600px"><div class="head"><h2>' + title + '</h2><button type="button" onclick="closeKeyModal()">Close</button></div>'
    + '<div class="small" style="margin-bottom:8px"><strong>' + esc(info.label) + '</strong> <span class="mono">' + esc(providerId) + '</span></div>'
    + accountsNote
    + nameField
    + '<label class="field">API key or token<input id="key-input" type="password" autocomplete="off" spellcheck="false" placeholder="Paste the key here"></label>'
    + '<div class="small" style="margin:8px 0">The key is sent once to the local FreeHive service and stored in the system keychain or local keystore. It is never shown again or sent back to the browser.</div>'
    + '<div class="inline-form">' + testBtn + '<button type="button" onclick="saveProviderKey(\'' + esc(providerId) + '\', false)">Save</button> '
    + '<button type="button" onclick="closeKeyModal()">Cancel</button></div></div></div>';
  const overlay = $('#key-overlay');
  if (overlay) overlay.addEventListener('click', (e) => { if (e.target.id === 'key-overlay') closeKeyModal(); });
  const input = $('#key-input');
  const nameInput = $('#key-name-input');
  if (input) {
    input.focus();
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveProviderKey(providerId, false);
      if (e.key === 'Escape') closeKeyModal();
    });
  }
  if (nameInput) {
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveProviderKey(providerId, false);
      if (e.key === 'Escape') closeKeyModal();
    });
  }
}

function closeKeyModal() {
  const root = $('#modal-root');
  if (root && $('#key-overlay')) root.innerHTML = '';
}

async function saveProviderKey(providerId, runTest) {
  const input = $('#key-input');
  if (!input) return;
  const key = input.value.trim();
  if (!key) { toast('Enter an API key', 'bad'); return; }
  input.value = '';
  const nameInput = $('#key-name-input');
  const accountName = nameInput ? nameInput.value.trim() : '';
  try {
    const body = { provider: providerId, key };
    if (accountName) body.name = accountName;
    const res = await api('/api/auth/set', { method: 'POST', body });
    const accountNote = res.name ? ' [' + res.name + ']' : '';
    const countNote = res.key_count !== undefined ? ' · ' + res.key_count + (res.key_count === 1 ? ' key' : ' keys') : '';
    toast('Stored key for ' + providerId + accountNote + countNote + ' (' + (res.source || 'stored') + ')');
    closeKeyModal();
    if (S.reloadProviders) await S.reloadProviders();
    if (runTest && S.providersById[providerId] && S.providersById[providerId].kind !== 'agent') await testProviders(providerId);
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function removeProviderKey(providerId, name) {
  const what = name ? 'account ' + name + ' of ' + providerId : 'all stored API keys for ' + providerId;
  if (!confirm('Remove ' + what + '?')) return;
  try {
    const body = { provider: providerId };
    if (name) body.name = name;
    const res = await api('/api/auth/remove', { method: 'POST', body });
    toast(res.removed ? 'Removed ' + what : 'No stored key found for ' + what);
    if (S.reloadProviders) await S.reloadProviders();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function testProviders(provider) {
  const msg = $('#prov-msg');
  if (msg) msg.textContent = 'Testing…';
  try {
    const body = provider ? { provider } : {};
    const res = await api('/api/providers/test', { method: 'POST', body });
    if (msg) msg.textContent = res.ok ? 'All tested providers are OK.' : 'One or more provider tests failed.';
    toast(res.ok ? 'Provider test passed' : 'Provider test failed', res.ok ? '' : 'bad');
    if (S.reloadProviders) await S.reloadProviders();
  } catch (e) {
    if (e.unauthorized) return;
    if (msg) msg.textContent = e.message;
    toast(e.message, 'bad');
  }
}

async function resetProviders(provider) {
  try {
    const res = await api('/api/providers/reset', { method: 'POST', body: provider ? { provider } : {} });
    toast('Reset cooldowns: ' + ((res.reset || []).join(', ') || 'none'));
    if (S.reloadProviders) await S.reloadProviders();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function loadLimits(refresh) {
  const box = $('#limits-list');
  if (box) box.innerHTML = '<div class="empty">Loading limits…</div>';
  try {
    const data = await api('/api/limits' + (refresh ? '?refresh=1' : ''));
    S.limits = data;
    renderLimits(data);
    const msg = $('#prov-msg');
    if (msg) msg.textContent = 'Limits updated ' + (data.generated_at || '');
  } catch (e) {
    if (e.unauthorized) return;
    if (box) box.innerHTML = errorHtml(e);
    toast(e.message, 'bad');
  }
}

function renderLimits(data) {
  const box = $('#limits-list');
  if (!box) return;
  const providers = data.providers || [];
  if (!providers.length) { box.innerHTML = emptyRow('No provider limit data.'); return; }
  box.innerHTML = providers.map((p) => {
    let html = '<div class="item" style="margin-bottom:10px"><div class="title">' + esc(p.label || p.id) + ' ' + pill(p.status) + '<span class="small mono">' + esc(p.id) + '</span>'
      + (p.quota_path ? '<span class="chip">quota ' + esc(p.quota_path) + '</span>' : '') + '</div>';
    html += '<div class="meta">' + esc(p.notes || '') + '</div>';
    const accounts = p.accounts || [];
    const keyCount = p.key_count !== undefined ? p.key_count : accounts.length;
    const acctText = accounts.map((a) => esc(a.name || 'default') + ' (' + esc(a.source || 'stored') + (a.cooldown_until ? ', cooling until ' + esc(fmtTime(a.cooldown_until)) : '') + ')').join(' · ');
    html += '<div class="meta">Keys: ' + esc(keyCount) + (acctText ? ' · ' + acctText : '') + '</div>';
    if (p.quota) {
      html += '<details class="fold"' + (p.quota.ok ? '' : ' open') + '><summary>Quota endpoint</summary>';
      html += p.quota.ok ? '<pre class="block">' + esc(JSON.stringify(p.quota.data, null, 2)) + '</pre>' : '<div class="alert bad">' + esc(p.quota.error || 'quota request failed') + '</div>';
      html += '</details>';
    }
    const rl = p.rate_limits || {};
    if (rl.latest) {
      const groups = rl.latest.groups || {};
      html += '<div class="small" style="margin-top:6px">Captured rate limits (' + esc(rl.latest.source || '') + ', ' + esc(fmtTime(rl.latest.captured_at)) + '):</div>';
      html += '<table><thead><tr><th>Bucket</th><th>Limit</th><th>Remaining</th><th>Reset</th></tr></thead><tbody>'
        + Object.keys(groups).map((k) => '<tr><td class="mono">' + esc(k) + '</td><td>' + esc(groups[k].limit !== undefined ? groups[k].limit : '-') + '</td><td>' + esc(groups[k].remaining !== undefined ? groups[k].remaining : '-') + '</td><td>' + esc(groups[k].reset !== undefined ? groups[k].reset : (groups[k].reset_seconds !== undefined ? groups[k].reset_seconds + 's' : '-')) + '</td></tr>').join('')
        + '</tbody></table>';
    }
    const byAcct = rl.by_account || {};
    const acctNames = Object.keys(byAcct);
    if (acctNames.length) {
      html += '<details class="fold" open><summary>Captured rate limits by account</summary>'
        + '<table><thead><tr><th>Account</th><th>Model</th><th>Bucket</th><th>Limit</th><th>Remaining</th><th>Reset</th><th>Captured</th></tr></thead><tbody>';
      acctNames.forEach((name) => {
        const entry = byAcct[name] || {};
        const byModel = entry.by_model || {};
        const modelKeys = Object.keys(byModel);
        const recs = modelKeys.length ? modelKeys.map((m) => [m, byModel[m]]) : (entry.latest ? [[entry.latest.model || '-', entry.latest]] : []);
        recs.forEach(([model, rec]) => {
          const groups = (rec && rec.groups) || {};
          const bucketKeys = Object.keys(groups);
          if (!bucketKeys.length) {
            html += '<tr><td class="mono">' + esc(name) + '</td><td class="mono">' + esc(model) + '</td><td>-</td><td>-</td><td>-</td><td>-</td><td class="small">' + esc(fmtTime(rec && rec.captured_at)) + '</td></tr>';
            return;
          }
          bucketKeys.forEach((bucket, idx) => {
            const g = groups[bucket] || {};
            const reset = g.reset !== undefined ? g.reset : (g.reset_seconds !== undefined ? g.reset_seconds + 's' : '-');
            html += '<tr><td>' + (idx === 0 ? '<span class="mono">' + esc(name) + '</span>' : '') + '</td><td class="mono">' + (idx === 0 ? esc(model) : '') + '</td><td class="mono">' + esc(bucket) + '</td><td>' + esc(g.limit !== undefined ? g.limit : '-') + '</td><td>' + esc(g.remaining !== undefined ? g.remaining : '-') + '</td><td>' + esc(reset) + '</td><td class="small">' + (idx === 0 ? esc(fmtTime(rec && rec.captured_at)) : '') + '</td></tr>';
          });
        });
      });
      html += '</tbody></table></details>';
    }
    const models = p.models || [];
    html += '<table><thead><tr><th>Model</th><th>Context</th><th>Max output</th><th>Rate</th><th>Captured rate limit</th><th>Pricing / metadata</th></tr></thead><tbody>'
      + models.map((m) => {
        const mr = m.rate_limit && m.rate_limit.groups ? m.rate_limit.groups : null;
        const mrText = mr ? Object.keys(mr).map((k) => k + ': ' + (mr[k].remaining !== undefined ? mr[k].remaining : '?') + '/' + (mr[k].limit !== undefined ? mr[k].limit : '?')).join(', ') : '-';
        const pricing = (m.limits && m.limits.pricing) ? previewValue(m.limits.pricing, 120) : '-';
        return '<tr><td class="mono">' + esc(m.id) + (m.default ? ' <span class="pill info">default</span>' : '') + (!m.available ? ' ' + pill('unavailable') : '') + '</td>'
          + '<td>' + esc(m.context_length !== null && m.context_length !== undefined ? m.context_length : '-') + '</td>'
          + '<td>' + esc(m.max_output_tokens !== null && m.max_output_tokens !== undefined ? m.max_output_tokens : '-') + '</td>'
          + '<td>' + esc(m.rate || '-') + '</td><td class="small">' + esc(mrText) + '</td><td class="small">' + esc(pricing) + '</td></tr>';
      }).join('')
      + '</tbody></table></div>';
    return html;
  }).join('');
}

/* ------------------------------------------------------------------ */
/* Usage & delegate                                                   */
/* ------------------------------------------------------------------ */

async function renderUsage(key) {
  $('#main').innerHTML = `
    <div class="grid stats" id="us-stats"></div>
    <div class="two">
      <div>
        <div class="card"><h2>Token usage</h2><div id="us-tokens"></div></div>
        <div class="card"><h2>Delegations</h2><div id="us-delegations"></div></div>
        <div class="card"><h2>Provider health</h2><div id="us-providers"></div></div>
      </div>
      <div>
        <div class="card">
          <h2>Delegate a task</h2>
          <form id="us-delegate-form">
            <label class="field">Prompt<textarea id="us-prompt" placeholder="Ask a subagent..."></textarea></label>
            <div class="form-grid" style="margin-top:8px">
              <label class="field">Agent<select id="us-agent"><option value="freehive">freehive (provider)</option><option value="freebuff-tui">freebuff-tui</option><option value="omp">omp (CLI/TUI)</option><option value="amp">amp (Amp CLI)</option><option value="interpreter">interpreter (Open Interpreter)</option></select></label>
              <label class="field">Role<select id="us-role"></select></label>
              <label class="field">Provider (freehive)<input id="us-provider" placeholder="auto"></label>
              <label class="field">Model (freehive / omp)<input id="us-model" placeholder="freehive model or omp model selector"></label>
              <label class="field">Working dir (TUI/CLI agents)<input id="us-cwd" placeholder="optional"></label>
              <label class="field">Timeout (s)<input id="us-timeout" type="number" min="1" placeholder="default"></label>
            </div>
            <div class="inline-form"><button class="primary" type="submit" id="us-delegate-btn">Delegate</button><span class="small" id="us-delegate-msg"></span></div>
          </form>
          <div id="us-delegate-result"></div>
        </div>
      </div>
    </div>`;
  $('#us-delegate-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const prompt = $('#us-prompt').value.trim();
    if (!prompt) { toast('Enter a prompt', 'bad'); return; }
    const body = { prompt };
    const agent = $('#us-agent').value;
    if (agent !== 'freehive') {
      body.agent = agent;
      if (agent === 'omp' && $('#us-model').value.trim()) body.model = $('#us-model').value.trim();
      if ($('#us-cwd').value.trim()) body.cwd = $('#us-cwd').value.trim();
    } else {
      if ($('#us-provider').value.trim()) body.provider = $('#us-provider').value.trim();
      if ($('#us-model').value.trim()) body.model = $('#us-model').value.trim();
    }
    if ($('#us-role').value) body.role = $('#us-role').value;
    if ($('#us-timeout').value.trim()) body.timeout = Number($('#us-timeout').value.trim());
    const btn = $('#us-delegate-btn');
    const msg = $('#us-delegate-msg');
    btn.disabled = true;
    if (msg) msg.textContent = 'Working…';
    try {
      const res = await api('/api/delegate', { method: 'POST', body });
      if (msg) msg.textContent = 'Done in ' + fmtDur((res.elapsed_ms || 0) / 1000);
      setHtml('us-delegate-result', '<h3>Answer</h3><pre class="block" style="max-height:360px">' + esc(res.answer || '') + '</pre>'
        + '<div class="small">' + esc(res.provider || '') + ' / ' + esc(res.model || '') + ' · role ' + esc(res.role || '') + (res.tui_session_id ? ' · TUI ' + esc(res.tui_session_id) : '') + '</div>'
        + '<details class="fold"><summary>Attempts</summary><pre class="block">' + esc(JSON.stringify(res.attempts || [], null, 2)) + '</pre></details>');
      if (S.currentRefresh) await S.currentRefresh();
    } catch (err) {
      if (err.unauthorized) return;
      if (msg) msg.textContent = err.message;
      let extra = '';
      if (err.data && err.data.attempts) extra = '<pre class="block">' + esc(JSON.stringify(err.data.attempts, null, 2)) + '</pre>';
      if (err.data && err.data.hint) extra += '<div class="small">' + esc(err.data.hint) + '</div>';
      setHtml('us-delegate-result', errorHtml(err) + extra);
    } finally { btn.disabled = false; }
  });
  async function refresh() {
    const [usage, sub] = await Promise.all([api('/api/usage'), api('/api/subagents')]);
    const svc = usage.service || {};
    const deleg = usage.delegations || {};
    const tokens = (usage.tokens && usage.tokens.summary) || {};
    const agents = usage.agents || {};
    setHtml('us-stats', [
      statCard(deleg.total || 0, 'Delegations', (deleg.succeeded || 0) + ' succeeded · ' + (deleg.failed || 0) + ' failed'),
      statCard(agents.tui_running || 0, 'TUI sessions running', (agents.tui_sessions || 0) + ' known'),
      statCard(tokens.calls || 0, 'Model calls', (tokens.failed_calls || 0) + ' failed'),
      statCard((tokens.total_tokens || 0).toLocaleString(), 'Total tokens', (tokens.prompt_tokens || 0) + ' in / ' + (tokens.completion_tokens || 0) + ' out'),
      statCard((svc.runs_by_status && svc.runs_by_status.succeeded) || 0, 'Succeeded runs', Object.keys(svc.runs_by_status || {}).map((k) => k + ': ' + svc.runs_by_status[k]).join(', ') || '-'),
    ].join(''));
    let tokHtml = '<table><thead><tr><th>Scope</th><th>Calls</th><th>Failed</th><th>Prompt tokens</th><th>Completion tokens</th><th>Total tokens</th><th>Elapsed</th></tr></thead><tbody>';
    tokHtml += '<tr><td><strong>All model calls</strong></td><td>' + esc(tokens.calls || 0) + '</td><td>' + esc(tokens.failed_calls || 0) + '</td><td>' + esc(tokens.prompt_tokens || 0) + '</td><td>' + esc(tokens.completion_tokens || 0) + '</td><td>' + esc(tokens.total_tokens || 0) + '</td><td>' + esc(fmtDur((tokens.elapsed_ms || 0) / 1000)) + '</td></tr>';
    const byProv = (usage.tokens && usage.tokens.by_provider) || {};
    for (const key of Object.keys(byProv)) {
      const t = byProv[key];
      tokHtml += '<tr><td class="mono">' + esc(key) + '</td><td>' + esc(t.calls || 0) + '</td><td>' + esc(t.failed_calls || 0) + '</td><td>' + esc(t.prompt_tokens || 0) + '</td><td>' + esc(t.completion_tokens || 0) + '</td><td>' + esc(t.total_tokens || 0) + '</td><td>' + esc(fmtDur((t.elapsed_ms || 0) / 1000)) + '</td></tr>';
    }
    tokHtml += '</tbody></table>';
    const byModel = (usage.tokens && usage.tokens.by_model) || {};
    if (Object.keys(byModel).length) {
      tokHtml += '<h3>By model</h3><table><thead><tr><th>Provider / model</th><th>Calls</th><th>Total tokens</th></tr></thead><tbody>'
        + Object.keys(byModel).map((k) => '<tr><td class="mono">' + esc(k) + '</td><td>' + esc(byModel[k].calls || 0) + '</td><td>' + esc(byModel[k].total_tokens || 0) + '</td></tr>').join('')
        + '</tbody></table>';
    }
    setHtml('us-tokens', tokHtml);
    const byProvDeleg = deleg.by_provider || {};
    setHtml('us-delegations', '<dl class="kv"><dt>Total</dt><dd>' + esc(deleg.total || 0) + '</dd><dt>Succeeded</dt><dd>' + esc(deleg.succeeded || 0) + '</dd><dt>Failed</dt><dd>' + esc(deleg.failed || 0) + '</dd><dt>Timed out</dt><dd>' + esc(deleg.timed_out || 0) + '</dd></dl>'
      + (Object.keys(byProvDeleg).length ? '<table><thead><tr><th>Provider / agent</th><th>Attempts</th><th>Successes</th><th>Failures</th></tr></thead><tbody>'
        + Object.keys(byProvDeleg).map((k) => '<tr><td class="mono">' + esc(k) + '</td><td>' + esc(byProvDeleg[k].attempts || 0) + '</td><td>' + esc(byProvDeleg[k].successes || 0) + '</td><td>' + esc(byProvDeleg[k].failures || 0) + '</td></tr>').join('')
        + '</tbody></table>' : ''));
    const providers = usage.providers || [];
    setHtml('us-providers', providers.length
      ? '<table><thead><tr><th>Provider</th><th>Status</th><th>Keys</th><th>Last success</th><th>Last error</th><th>Cooldown</th></tr></thead><tbody>'
        + providers.map((p) => {
          const accounts = p.accounts || [];
          const keyCount = p.key_count !== undefined ? p.key_count : accounts.length;
          const cooling = accounts.filter((a) => a.cooldown_until).map((a) => (a.name || 'default') + ' until ' + fmtTime(a.cooldown_until));
          const acctNames = accounts.map((a) => esc(a.name || 'default')).join(', ');
          const keyCell = esc(keyCount) + (acctNames ? '<div class="small mono">' + acctNames + '</div>' : '') + (cooling.length ? '<div class="small" style="color:var(--warn)">' + esc(cooling.join('; ')) + '</div>' : '');
          return '<tr><td class="mono">' + esc(p.id) + '</td><td>' + pill(p.status) + '</td><td class="small">' + keyCell + '</td><td class="small">' + esc(fmtTime(p.last_success_at)) + '</td><td class="small">' + esc(previewValue(p.last_error || '-', 100)) + '</td><td class="small">' + esc(p.cooldown_until ? fmtTime(p.cooldown_until) : '-') + '</td></tr>';
        }).join('')
        + '</tbody></table>'
      : emptyRow('No providers.'));
    const roleSelect = $('#us-role');
    if (roleSelect && !roleSelect.dataset.ready) {
      const roles = sub.roles || [];
      roleSelect.innerHTML = roles.map((r) => '<option value="' + esc(r.name) + '"' + (r.default ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') || '<option value="general">general</option>';
      roleSelect.dataset.ready = '1';
    }
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 4000);
}

/* ------------------------------------------------------------------ */
/* Settings                                                           */
/* ------------------------------------------------------------------ */

async function renderSettings(key) {
  $('#main').innerHTML = `
    <div class="card">
      <h2>Settings</h2>
      <div class="small">These global settings are saved to the FreeHive config file and apply to the running service. If an environment variable overrides a setting, the saved value is used until the next service start.</div>
      <div id="st-env" style="margin-top:8px"></div>
    </div>
    <div class="card">
      <h2>Projects</h2>
      <form id="st-form">
        <label class="field">Default projects root folder<input id="st-projects-root" placeholder="~/Documents" required></label>
        <div class="small" style="margin-top:4px">New projects create folders here, and existing folders inside it can be chosen for projects.</div>
        <h3>Global settings</h3>
        <div class="form-grid">
          <label class="field">Max concurrent runs<input id="st-max-concurrent" type="number" min="1" step="1" required></label>
          <label class="field">Run timeout (seconds)<input id="st-run-timeout" type="number" min="1" step="any" required></label>
          <label class="field">Approval timeout (seconds)<input id="st-approval-timeout" type="number" min="1" step="any" required></label>
          <label class="field">Default provider<input id="st-default-provider" placeholder="auto" required></label>
          <label class="field">Provider order (comma separated)<input id="st-provider-order" placeholder="auto order from config"></label>
          <label class="field">Delegate timeout (seconds)<input id="st-delegate-timeout" type="number" min="1" step="any" required></label>
          <label class="field">Delegate concurrency<input id="st-delegate-concurrency" type="number" min="1" step="1" required></label>
          <label class="field">Provider timeout (seconds)<input id="st-provider-timeout" type="number" min="1" step="any" required></label>
        </div>
        <div class="inline-form"><button class="primary" type="submit" id="st-save-btn">Save settings</button><span class="small" id="st-msg"></span></div>
      </form>
    </div>
    <div class="card">
      <h2>Service</h2>
      <dl class="kv">
        <dt>Backend</dt><dd id="st-backend">-</dd>
        <dt>Config file</dt><dd class="mono" id="st-config-file">-</dd>
        <dt>Data directory</dt><dd class="mono" id="st-data-dir">-</dd>
      </dl>
      <div class="small" style="margin-top:6px">The backend is read-only here. Change it in the config file and restart the service.</div>
    </div>`;

  function fillSettings(data) {
    const s = data.settings || {};
    const setVal = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.value = value === null || value === undefined ? '' : String(value);
    };
    setVal('st-projects-root', s.projects_root || '');
    setVal('st-max-concurrent', s.max_concurrent);
    setVal('st-run-timeout', s.run_timeout);
    setVal('st-approval-timeout', s.approval_timeout);
    setVal('st-default-provider', s.default_provider || 'auto');
    setVal('st-provider-order', (s.provider_order || []).join(', '));
    setVal('st-delegate-timeout', s.delegate_timeout);
    setVal('st-delegate-concurrency', s.delegate_concurrency);
    setVal('st-provider-timeout', s.provider_timeout);
    const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    setText('st-backend', s.backend || '-');
    setText('st-config-file', data.config_file || '-');
    setText('st-data-dir', data.data_dir || '-');
    const env = data.env_overrides || {};
    const envKeys = Object.keys(env);
    setHtml('st-env', envKeys.length
      ? '<div class="alert">Environment overrides are set: ' + envKeys.map((k) => esc(k) + ' (' + esc(env[k]) + ')').join(', ') + '. On service restart these variables override the saved values.</div>'
      : '');
    const msg = $('#st-msg');
    if (msg && data.needs_restart) {
      msg.textContent = 'Saved. Restart the service to apply: ' + (data.restart_required || []).join(', ');
    }
  }

  $('#st-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const num = (id) => Number($(id).value);
    const body = {
      projects_root: $('#st-projects-root').value.trim(),
      max_concurrent: num('#st-max-concurrent'),
      run_timeout: num('#st-run-timeout'),
      approval_timeout: num('#st-approval-timeout'),
      default_provider: $('#st-default-provider').value.trim() || 'auto',
      provider_order: $('#st-provider-order').value.split(',').map((v) => v.trim()).filter(Boolean),
      delegate_timeout: num('#st-delegate-timeout'),
      delegate_concurrency: num('#st-delegate-concurrency'),
      provider_timeout: num('#st-provider-timeout'),
    };
    const btn = $('#st-save-btn');
    const msg = $('#st-msg');
    if (btn) btn.disabled = true;
    if (msg) msg.textContent = 'Saving…';
    try {
      const res = await api('/api/settings', { method: 'POST', body });
      fillSettings(res);
      toast('Settings saved');
      if (msg) msg.textContent = res.needs_restart
        ? 'Saved. Restart the service to apply: ' + (res.restart_required || []).join(', ')
        : 'Saved';
    } catch (err) {
      if (msg) msg.textContent = err.message;
      if (!err.unauthorized) toast(err.message, 'bad');
    } finally { if (btn) btn.disabled = false; }
  });

  async function refresh() {
    const data = await api('/api/settings');
    fillSettings(data);
  }
  S.currentRefresh = refresh;
  await refresh();
}

/* ------------------------------------------------------------------ */
/* Boot                                                               */
/* ------------------------------------------------------------------ */
(async function boot() {
  const params = new URLSearchParams(location.search);
  if (params.get('token')) {
    S.token = params.get('token');
    localStorage.setItem('fh_token', S.token);
    params.delete('token');
    const rest = params.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
  }
  if (!S.token) { showTokenPanel(); return; }
  await renderRoute();
})();
</script>
</body>
</html>
"""
