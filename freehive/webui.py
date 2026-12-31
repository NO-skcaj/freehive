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
label.field select { width: 100%; min-width: 0; }
select:disabled { opacity: .65; cursor: not-allowed; }
select[multiple] { width: 100%; min-height: 120px; }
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
ul.task-tree { list-style: none; margin: 6px 0 0; padding-left: 0; display: flex; flex-direction: column; gap: 6px; }
ul.task-tree ul.task-tree-children { list-style: none; margin: 6px 0 0 14px; padding-left: 14px; border-left: 2px solid #2d4664; display: flex; flex-direction: column; gap: 6px; }
ul.task-tree li.task-tree-item { position: relative; }
ul.task-tree ul.task-tree-children > li.task-tree-item::before { content: ''; position: absolute; left: -14px; top: 16px; width: 12px; border-top: 2px solid #2d4664; }
.task-tree-node { background: var(--bg2); border: 1px solid var(--line); border-radius: 8px; padding: 6px 9px; }
.task-tree-node .task-node-chip { display: inline-flex; gap: 6px; align-items: center; flex-wrap: wrap; font-size: 12px; }
.task-edit .item { margin-bottom: 0; }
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
.toast .t.ok { background: #10261a; border-color: #245a36; color: #bff5c9; }
.toast .t.warn { background: #241c0e; border-color: #5b4720; color: #f2d391; }
.bell { position: relative; padding: 6px 9px; font-size: 14px; line-height: 1; }
.bell-badge { position: absolute; top: -5px; right: -5px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 999px; background: var(--bad); color: #fff; font-size: 10px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--bg); }
.notif-panel { position: fixed; top: 56px; right: 16px; width: min(430px, calc(100vw - 24px)); max-height: 74vh; display: flex; flex-direction: column; background: var(--card); border: 1px solid var(--line); border-radius: 12px; box-shadow: 0 16px 48px rgba(0,0,0,.55); z-index: 90; overflow: hidden; }
.notif-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 9px 12px; border-bottom: 1px solid var(--line); }
.notif-head .right { display: flex; gap: 6px; margin-left: auto; }
.notif-list { overflow: auto; padding: 6px; display: flex; flex-direction: column; gap: 4px; }
.notif-item { display: flex; gap: 8px; padding: 8px 9px; border-radius: 8px; border: 1px solid transparent; cursor: pointer; }
.notif-item:hover { background: var(--card2); border-color: var(--line); }
.notif-item.unread { background: #122235; border-color: #23425f; }
.notif-dot { width: 9px; height: 9px; border-radius: 50%; margin-top: 4px; flex: none; background: var(--accent); }
.notif-dot.success { background: var(--accent2); }
.notif-dot.error { background: var(--bad); }
.notif-dot.warning { background: var(--warn); }
.notif-body { min-width: 0; }
.notif-title { font-weight: 600; font-size: 12px; }
.notif-text { font-size: 12px; color: var(--muted); margin-top: 2px; word-break: break-word; }
.notif-meta { font-size: 11px; color: var(--muted); margin-top: 3px; }
.notif-foot { padding: 7px 12px; border-top: 1px solid var(--line); }
input[type=checkbox] { width: auto; accent-color: var(--accent); }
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
    <a href="#hive3d" data-tab="hive3d">Hive 3D</a>
    <a href="#sessions" data-tab="sessions">Sessions</a>
    <a href="#tui" data-tab="tui">Freebuff TUI</a>
    <a href="#approvals" data-tab="approvals">Approvals <span id="appr-badge"></span></a>
    <a href="#providers" data-tab="providers">Providers &amp; limits</a>
    <a href="#settings" data-tab="settings">Settings</a>
  </nav>
  <div class="top-right">
    <button id="notif-btn" class="bell" onclick="toggleNotifications(event)" title="Notifications" aria-label="Notifications">🔔<span id="notif-badge" class="bell-badge" style="display:none"></span></button>
    <span class="pill" id="svc-pill">service: ?</span>
    <button onclick="manualRefresh()" title="Refresh this view">Refresh</button>
  </div>
</header>
<main class="wrap" id="main"><div class="empty">Loading…</div></main>
<div class="toast" id="toast"></div>
<div class="notif-panel" id="notif-panel" style="display:none">
  <div class="notif-head">
    <strong>Notifications</strong><span class="small" id="notif-panel-count"></span>
    <span class="right">
      <button type="button" onclick="markAllNotificationsRead(event)">Mark all read</button>
      <button type="button" onclick="clearNotifications(event)">Clear</button>
    </span>
  </div>
  <div class="notif-list" id="notif-list"></div>
  <div class="notif-foot small"><a href="#settings" onclick="hideNotifPanel()">Notification settings</a> <span class="muted">·</span> <span id="notif-perm-hint"></span></div>
</div>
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
  ai: null,
  providersById: {},
  notifTimer: null,
  notifBaseline: false,
  notifLastSeq: 0,
  notifItems: [],
  notifUnread: 0,
  notifPrefs: loadNotifPrefs(),
  notifOpen: false,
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
  box.className = 't' + (kind === 'bad' ? ' bad' : (kind === 'ok' ? ' ok' : (kind === 'warn' ? ' warn' : '')));
  box.textContent = String(message);
  $('#toast').appendChild(box);
  setTimeout(() => { box.remove(); }, kind === 'bad' ? 7000 : (kind === 'warn' ? 5500 : 3500));
}

/* ------------------------------------------------------------------ */
/* Notifications                                                      */
/* ------------------------------------------------------------------ */

function defaultNotifPrefs() { return { browser: true, toast: true, sound: false }; }

function loadNotifPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem('fh_notif_prefs') || '{}');
    return Object.assign(defaultNotifPrefs(), raw && typeof raw === 'object' ? raw : {});
  } catch (e) { return defaultNotifPrefs(); }
}

function saveNotifPrefs() {
  try { localStorage.setItem('fh_notif_prefs', JSON.stringify(S.notifPrefs)); } catch (e) {}
}

function notifPermissionText() {
  if (!('Notification' in window)) return 'Browser notifications are not supported by this browser.';
  const permission = Notification.permission;
  if (permission === 'granted') return 'Browser notification permission: allowed.';
  if (permission === 'denied') return 'Browser notification permission: blocked. Allow notifications for this page in your browser settings.';
  return 'Browser notification permission: not requested yet.';
}

function updateNotifPermissionUI() {
  const el = document.getElementById('st-notif-perm');
  if (el) el.textContent = notifPermissionText();
  const hint = document.getElementById('notif-perm-hint');
  if (hint) hint.textContent = ('Notification' in window && Notification.permission === 'granted') ? 'browser alerts on' : 'enable browser alerts in Settings';
  const btn = document.getElementById('st-notif-enable');
  if (btn) btn.textContent = ('Notification' in window && Notification.permission === 'granted') ? 'Browser notifications allowed' : 'Enable browser notifications';
}

async function requestBrowserNotificationPermission() {
  if (!('Notification' in window)) { toast('This browser does not support notifications', 'bad'); return; }
  let permission = Notification.permission;
  try {
    if (permission === 'default') permission = await Notification.requestPermission();
  } catch (e) {}
  if (permission === 'granted') {
    S.notifPrefs.browser = true;
    saveNotifPrefs();
    const box = document.getElementById('st-notif-browser');
    if (box) box.checked = true;
    toast('Browser notifications enabled', 'ok');
  } else if (permission === 'denied') {
    S.notifPrefs.browser = false;
    saveNotifPrefs();
    const box = document.getElementById('st-notif-browser');
    if (box) box.checked = false;
    toast('Browser notifications are blocked in the browser settings', 'bad');
  } else {
    toast('Browser notification permission was not granted', 'warn');
  }
  updateNotifPermissionUI();
}

function testBrowserNotification() {
  if (!('Notification' in window)) { toast('This browser does not support notifications', 'bad'); return; }
  if (Notification.permission !== 'granted') { requestBrowserNotificationPermission(); return; }
  try {
    new Notification('FreeHive test notification', { body: 'Browser notifications are working.', tag: 'fh-test', silent: true });
    toast('Test notification sent', 'ok');
  } catch (e) { toast(e.message, 'bad'); }
}

function playNotifSound() {
  if (!S.notifPrefs.sound) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 880;
    gain.gain.value = 0.05;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.12);
    setTimeout(() => { try { ctx.close(); } catch (e) {} }, 500);
  } catch (e) {}
}

function notifItemHtml(n) {
  return '<div class="notif-item' + (n.read ? '' : ' unread') + '" onclick="openNotification(\'' + esc(n.id) + '\')">'
    + '<div class="notif-dot ' + esc(n.level || 'info') + '"></div>'
    + '<div class="notif-body"><div class="notif-title">' + esc(n.title || 'Notification') + '</div>'
    + (n.body ? '<div class="notif-text">' + esc(n.body) + '</div>' : '')
    + '<div class="notif-meta">' + esc(fmtTime(n.created_at)) + (n.read ? '' : ' · new') + '</div></div></div>';
}

function renderNotifPanel() {
  const list = document.getElementById('notif-list');
  if (!list) return;
  const count = document.getElementById('notif-panel-count');
  if (count) count.textContent = S.notifUnread ? S.notifUnread + ' unread' : '';
  const items = S.notifItems || [];
  list.innerHTML = items.length
    ? items.map((n) => notifItemHtml(n)).join('')
    : '<div class="empty" style="padding:14px">No notifications yet. Finished runs, approvals, project plans and other alerts appear here.</div>';
}

function renderNotifs() {
  const unread = Number(S.notifUnread || 0);
  const badge = document.getElementById('notif-badge');
  if (badge) {
    badge.textContent = unread > 99 ? '99+' : String(unread);
    badge.style.display = unread > 0 ? 'inline-flex' : 'none';
  }
  const btn = document.getElementById('notif-btn');
  if (btn) btn.title = unread > 0 ? unread + ' unread notification(s)' : 'Notifications';
  document.title = unread > 0 ? '(' + unread + ') FreeHive Dashboard' : 'FreeHive Dashboard';
  renderNotifPanel();
}

function announceNotification(n) {
  if (!n) return;
  const kind = n.level === 'error' ? 'bad' : (n.level === 'success' ? 'ok' : (n.level === 'warning' ? 'warn' : ''));
  if (S.notifPrefs.toast) {
    const mark = n.level === 'error' ? '⚠ ' : (n.level === 'success' ? '✓ ' : (n.level === 'warning' ? '! ' : ''));
    toast(mark + (n.title || 'Notification') + (n.body ? ' — ' + previewValue(n.body, 110) : ''), kind);
  }
  playNotifSound();
  if (S.notifPrefs.browser && 'Notification' in window && Notification.permission === 'granted') {
    try {
      const note = new Notification(n.title || 'FreeHive', { body: n.body || '', tag: 'fh-' + (n.id || ''), silent: true });
      note.onclick = () => {
        try { window.focus(); } catch (e) {}
        if (n.route) go(n.route);
        try { note.close(); } catch (e) {}
      };
    } catch (e) {}
  }
}

async function pollNotifications() {
  if (!S.token) return false;
  let data;
  try { data = await api('/api/notifications?limit=50'); }
  catch (e) { if (e && e.unauthorized) stopNotificationPolling(); return false; }
  const items = data.notifications || [];
  S.notifItems = items;
  S.notifUnread = Number(data.unread || 0);
  renderNotifs();
  const maxSeq = items.reduce((m, n) => Math.max(m, Number(n.seq) || 0), 0);
  if (!S.notifBaseline) {
    S.notifBaseline = true;
    S.notifLastSeq = maxSeq;
  } else if (maxSeq > S.notifLastSeq) {
    const fresh = items
      .filter((n) => (Number(n.seq) || 0) > S.notifLastSeq)
      .sort((a, b) => (Number(a.seq) || 0) - (Number(b.seq) || 0));
    S.notifLastSeq = maxSeq;
    fresh.forEach((n) => announceNotification(n));
  }
  if (data.pending_approvals !== undefined) updateApprovalBadge(data.pending_approvals);
  return true;
}

function stopNotificationPolling() {
  if (S.notifTimer) { clearTimeout(S.notifTimer); S.notifTimer = null; }
}

async function startNotificationPolling() {
  stopNotificationPolling();
  if (!S.token) return;
  if (!(await pollNotifications())) return;
  const tick = async () => {
    if (!S.token) return;
    const ok = await pollNotifications();
    if (ok && S.token) S.notifTimer = setTimeout(tick, 4000);
  };
  S.notifTimer = setTimeout(tick, 4000);
}

function hideNotifPanel() {
  const panel = document.getElementById('notif-panel');
  if (panel) panel.style.display = 'none';
  S.notifOpen = false;
}

function toggleNotifications(ev) {
  if (ev) ev.stopPropagation();
  const panel = document.getElementById('notif-panel');
  if (!panel) return;
  const opening = panel.style.display === 'none' || !panel.style.display;
  S.notifOpen = opening;
  panel.style.display = opening ? 'flex' : 'none';
  if (opening) {
    renderNotifPanel();
    updateNotifPermissionUI();
    pollNotifications();
  }
}

async function openNotification(id) {
  const n = (S.notifItems || []).find((x) => x.id === id);
  hideNotifPanel();
  if (n && !n.read) {
    n.read = true;
    S.notifUnread = Math.max(0, Number(S.notifUnread || 0) - 1);
    renderNotifs();
    api('/api/notifications/' + encodeURIComponent(id) + '/read', { method: 'POST', body: {} })
      .then(() => pollNotifications())
      .catch(() => {});
  }
  if (n && n.route) {
    if (routeKey() === n.route) renderRoute();
    else go(n.route);
  }
}

async function markAllNotificationsRead(ev) {
  if (ev) ev.stopPropagation();
  try {
    await api('/api/notifications/read-all', { method: 'POST', body: {} });
    (S.notifItems || []).forEach((n) => { n.read = true; });
    S.notifUnread = 0;
    renderNotifs();
    pollNotifications();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function clearNotifications(ev) {
  if (ev) ev.stopPropagation();
  if (!confirm('Clear all notifications?')) return;
  try {
    await api('/api/notifications/clear', { method: 'POST', body: {} });
    S.notifItems = [];
    S.notifUnread = 0;
    renderNotifs();
    pollNotifications();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

function updateApprovalBadge(count) {
  const appr = document.getElementById('appr-badge');
  if (!appr) return;
  if (count) { appr.textContent = String(count); appr.className = 'pill warn'; }
  else { appr.textContent = ''; appr.className = ''; }
}

function pill(status) {
  const text = String(status === null || status === undefined ? '?' : status);
  let cls = '';
  if (['succeeded', 'ready', 'ok', 'approved', 'running', 'available', 'true'].includes(text)) cls = 'ok';
  else if (['failed', 'error', 'denied', 'bad', 'unavailable'].includes(text)) cls = 'bad';
  else if (['queued', 'pending', 'waiting_for_input', 'cooldown', 'needs_key', 'needs_config', 'warning', 'timeout', 'planning', 'awaiting_approval', 'draft'].includes(text)) cls = 'warn';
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
    updateApprovalBadge(svc.pending_approvals);
    return svc;
  } catch (e) { return null; }
}

async function restartService() {
  if (!confirm('Restart the FreeHive service? Active runs will be interrupted.')) return;
  const btn = $('#st-restart-service');
  const msg = $('#st-restart-msg');
  if (btn) btn.disabled = true;
  if (msg) msg.textContent = 'Restarting…';
  try {
    let before = null;
    try { before = await api('/api/service'); } catch (e) { if (e && e.unauthorized) throw e; }
    const oldPid = before && before.pid;
    const oldStarted = before && before.started_at;
    try {
      await api('/api/service/restart', { method: 'POST', body: {} });
    } catch (err) {
      if (err && err.unauthorized) throw err;
    }
    let ready = null;
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      try {
        const cur = await api('/api/service');
        if (cur && cur.running && cur.pid && (cur.pid !== oldPid || cur.started_at !== oldStarted)) {
          ready = cur;
          break;
        }
      } catch (err) {
        if (err && err.unauthorized) throw err;
      }
    }
    if (!ready) throw new Error('Service did not come back in time');
    if (msg) msg.textContent = 'Service restarted';
    toast('Service restarted', 'ok');
    await refreshPill();
    if (S.currentRefresh) await S.currentRefresh();
  } catch (err) {
    if (msg) msg.textContent = err.message;
    if (!err.unauthorized) toast(err.message, 'bad');
  } finally { if (btn) btn.disabled = false; }
}

/* ------------------------------------------------------------------ */
/* AI provider and model options                                      */
/* ------------------------------------------------------------------ */

const AI_OPTIONS_TTL_MS = 60000;

async function loadAiOptions(force) {
  const now = Date.now();
  if (!S.ai) S.ai = { providers: [], models: [], modelProviders: [], agents: [], order: [], defaultProvider: 'auto', loadedAt: 0, failedAt: 0, error: '', loading: null };
  const cache = S.ai;
  if (!force && cache.loadedAt && now - cache.loadedAt < AI_OPTIONS_TTL_MS) return cache;
  if (!force && cache.failedAt && now - cache.failedAt < 15000) return cache;
  if (cache.loading) return cache.loading;
  cache.loading = (async () => {
    let providersOk = false;
    let modelsOk = false;
    try {
      const [provRes, modelsRes, subRes] = await Promise.all([
        api('/api/providers').catch((e) => { if (e && e.unauthorized) throw e; return null; }),
        api('/api/models').catch((e) => { if (e && e.unauthorized) throw e; return null; }),
        api('/api/subagents').catch((e) => { if (e && e.unauthorized) throw e; return null; }),
      ]);
      if (provRes) {
        cache.providers = provRes.providers || [];
        cache.order = provRes.order || [];
        cache.defaultProvider = provRes.default_provider || 'auto';
        providersOk = true;
      }
      if (modelsRes) {
        cache.models = modelsRes.models || [];
        cache.modelProviders = modelsRes.providers || [];
        modelsOk = true;
      }
      if (subRes) cache.agents = subRes.agents || [];
      if (providersOk || modelsOk) {
        cache.loadedAt = Date.now();
        cache.failedAt = 0;
        cache.error = modelsOk ? '' : 'Full model list is unavailable. Configured models are shown.';
      } else {
        cache.failedAt = Date.now();
        cache.error = 'Could not load providers and models.';
      }
    } catch (e) {
      cache.failedAt = Date.now();
      if (e && e.unauthorized) throw e;
      cache.error = e.message || 'Could not load providers and models';
    } finally {
      cache.loading = null;
    }
    return cache;
  })();
  return cache.loading;
}

function applyAiOptions(fillFn, key) {
  fillFn(S.ai || {});
  const now = Date.now();
  const stale = !S.ai || !S.ai.loadedAt || now - S.ai.loadedAt >= AI_OPTIONS_TTL_MS;
  if (!stale) return;
  loadAiOptions().then(() => {
    if (!key || S.route === key) fillFn(S.ai || {});
  }).catch(() => {});
}

function aiProviderList(cache, opts) {
  const o = opts || {};
  const data = cache || S.ai || {};
  const providers = (data.providers || []).filter((p) => p && p.id && p.kind !== 'agentic' && (o.includeDisabled || p.enabled !== false));
  const byId = {};
  providers.forEach((p) => { byId[p.id] = p; });
  const ordered = [];
  (data.order || []).forEach((id) => { if (byId[id] && !ordered.includes(byId[id])) ordered.push(byId[id]); });
  providers.forEach((p) => { if (!ordered.includes(p)) ordered.push(p); });
  return ordered;
}

function aiAgentList(cache) {
  const data = cache || S.ai || {};
  return (data.agents || []).filter((a) => a && a.id && a.id !== 'freehive');
}

const MODEL_AGENT_PREFIX = 'agent:';

function aiModelAgentItems(cache) {
  return aiAgentList(cache).map((a) => ({
    value: MODEL_AGENT_PREFIX + a.id,
    label: (a.label || a.id) + ' (' + a.id + ', agent)' + (a.available === false ? ' — unavailable' : ''),
    group: 'Agents',
  }));
}

function modelSelectAgentId(select) {
  const raw = select && select.value ? String(select.value) : '';
  return raw.startsWith(MODEL_AGENT_PREFIX) ? raw.slice(MODEL_AGENT_PREFIX.length) : '';
}

function aiProviderModels(cache, providerId) {
  const data = cache || S.ai || {};
  const pid = String(providerId || '').trim().toLowerCase();
  const out = [];
  const seen = new Set();
  (data.models || []).forEach((m) => {
    if (String(m.provider || '').toLowerCase() !== pid) return;
    const id = String(m.id || '');
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push({ id, default: !!m.default, available: m.available !== false });
  });
  const p = (data.providers || []).find((item) => String(item.id || '').toLowerCase() === pid);
  if (p && p.enabled !== false) {
    const fallbackIds = [];
    if (p.default_model) fallbackIds.push(p.default_model);
    (p.models || []).forEach((m) => fallbackIds.push(m));
    fallbackIds.forEach((raw) => {
      const id = String(raw || '');
      if (!id || seen.has(id)) return;
      seen.add(id);
      out.push({ id, default: !!p.default_model && id === p.default_model, available: p.ready !== false });
    });
  }
  return out;
}

function aiOmpModels(cache) {
  const out = [];
  const seen = new Set();
  aiProviderList(cache).forEach((p) => {
    aiProviderModels(cache, p.id).forEach((m) => {
      const value = p.id + '/' + m.id;
      if (seen.has(value)) return;
      seen.add(value);
      out.push({ value, label: m.id + (m.default ? ' (default)' : '') + (m.available === false ? ' (unavailable)' : ''), group: (p.label || p.id) + ' (' + p.id + ')' });
    });
  });
  return out;
}

function fillSelect(select, items, selected, opts) {
  if (!select) return;
  const o = opts || {};
  const sel = selected === null || selected === undefined ? '' : String(selected);
  const placeholder = o.placeholder === undefined ? null : o.placeholder;
  const list = (items || []).slice();
  if (sel !== '' && !list.some((item) => String(item.value) === sel)) {
    list.unshift({ value: sel, label: sel + ' (current)' });
  }
  const hadOptions = !!(select.options && select.options.length);
  const prev = select.value;
  let keep = sel;
  if (!o.preferSelected && o.preferCurrent !== false && hadOptions) keep = prev;
  const sig = JSON.stringify([placeholder, list.map((item) => [String(item.value), item.label || String(item.value), item.group || ''])]);
  if (select.dataset.sig === sig) {
    if (Array.from(select.options).some((opt) => opt.value === keep)) select.value = keep;
    return;
  }
  select.dataset.sig = sig;
  const renderOption = (item) => '<option value="' + esc(item.value) + '"' + (String(item.value) === keep ? ' selected' : '') + '>' + esc(item.label !== undefined ? item.label : item.value) + '</option>';
  let html = placeholder === null ? '' : renderOption({ value: '', label: placeholder });
  const plain = [];
  const groups = [];
  const grouped = {};
  list.forEach((item) => {
    if (!item.group) { plain.push(item); return; }
    if (!grouped[item.group]) { grouped[item.group] = []; groups.push(item.group); }
    grouped[item.group].push(item);
  });
  html += plain.map(renderOption).join('');
  groups.forEach((group) => {
    html += '<optgroup label="' + esc(group) + '">' + grouped[group].map(renderOption).join('') + '</optgroup>';
  });
  select.innerHTML = html;
  if (Array.from(select.options).some((opt) => opt.value === keep)) select.value = keep;
  else select.value = '';
}

function disableSelect(select, label) {
  if (!select) return;
  select.disabled = true;
  const sig = 'disabled:' + label;
  if (select.dataset.sig === sig) return;
  select.dataset.sig = sig;
  select.innerHTML = '<option value="">' + esc(label) + '</option>';
  select.value = '';
}

function fillProviderSelect(select, cache, selected, opts) {
  if (!select) return;
  const o = opts || {};
  const items = [];
  if (o.includeAuto !== false) items.push({ value: 'auto', label: 'Auto (all ready providers)', group: 'Routing' });
  aiProviderList(cache).forEach((p) => {
    const status = p.status && p.status !== 'ready' ? ' — ' + p.status : '';
    items.push({ value: p.id, label: (p.label || p.id) + ' (' + p.id + ')' + status, group: 'Providers' });
  });
  if (o.includeAgents !== false) {
    aiAgentList(cache).forEach((a) => {
      items.push({ value: a.id, label: (a.label || a.id) + ' (' + a.id + ')' + (a.available === false ? ' — unavailable' : ''), group: 'Agents' });
    });
  }
  fillSelect(select, items, selected, {
    placeholder: o.placeholder !== undefined ? o.placeholder : 'Default (instance/settings)',
    preferCurrent: o.preferCurrent,
    preferSelected: o.preferSelected,
  });
}

function modelSelectInfo(cache, context, emptyLabel, opts) {
  const o = opts || {};
  const agentItems = o.includeAgents ? aiModelAgentItems(cache) : [];
  const ctx = String(context || '').trim().toLowerCase();
  if (['freebuff-tui', 'amp', 'interpreter'].includes(ctx)) {
    return { disabled: true, items: [], placeholder: 'Not used with ' + ctx };
  }
  if (ctx === 'omp') {
    const items = aiOmpModels(cache);
    if (agentItems.length) items.push(...agentItems);
    return { disabled: false, items, placeholder: emptyLabel || 'omp default (optional)' };
  }
  if (!ctx || ctx === 'auto') {
    const items = [];
    const seen = new Set();
    aiProviderList(cache).forEach((p) => {
      aiProviderModels(cache, p.id).forEach((m) => {
        if (seen.has(m.id)) return;
        seen.add(m.id);
        items.push({ value: m.id, label: m.id + ' (' + p.id + ')' + (m.default ? ' · default' : ''), group: p.label || p.id });
      });
    });
    if (agentItems.length) items.push(...agentItems);
    return { disabled: false, items, placeholder: emptyLabel || (ctx === 'auto' ? 'Auto (provider default)' : 'Default (provider default)') };
  }
  const p = ((cache && cache.providers) || []).find((item) => String(item.id || '').toLowerCase() === ctx);
  const items = [];
  const seen = new Set();
  aiProviderModels(cache, ctx).forEach((m) => {
    if (seen.has(m.id)) return;
    seen.add(m.id);
    items.push({ value: m.id, label: m.id + (m.default ? ' (default)' : '') + (m.available === false ? ' (unavailable)' : '') });
  });
  if (agentItems.length) items.push(...agentItems);
  const fallback = p && p.default_model ? ' (' + p.default_model + ')' : '';
  return { disabled: false, items, placeholder: emptyLabel || ('Provider default' + fallback) };
}

function fillModelSelect(select, cache, context, opts) {
  if (!select) return;
  const o = opts || {};
  const info = modelSelectInfo(cache || S.ai || {}, context, o.emptyLabel, { includeAgents: !!o.includeAgents });
  if (info.disabled) {
    disableSelect(select, info.placeholder);
    return;
  }
  select.disabled = false;
  fillSelect(select, info.items, o.selected || '', {
    placeholder: info.placeholder,
    preferCurrent: o.preferCurrent,
    preferSelected: o.preferSelected,
  });
}

function bindProviderModel(providerId, modelId, opts) {
  const providerSel = document.getElementById(providerId);
  const modelSel = document.getElementById(modelId);
  if (!providerSel || !modelSel) return;
  providerSel.addEventListener('change', () => {
    fillModelSelect(modelSel, S.ai || {}, providerSel.value, Object.assign({}, opts || {}, { preferCurrent: false, selected: '' }));
  });
}

function renderProviderOrderSelect(select, providers, order) {
  if (!select) return;
  const byId = {};
  providers.forEach((p) => { byId[p.id] = p; });
  const chosen = [];
  (order || []).forEach((raw) => {
    const id = String(raw || '').toLowerCase();
    if (id && !chosen.includes(id)) chosen.push(id);
  });
  const labelFor = (p) => (p.label || p.id) + ' (' + p.id + ')' + (p.status && p.status !== 'ready' ? ' — ' + p.status : '');
  const providerSig = providers.map((p) => [p.id, p.label || p.id, p.status || '']);
  const sig = JSON.stringify([chosen, providerSig]);
  if (select.dataset.sig === sig) return;
  select.dataset.sig = sig;
  const rendered = new Set();
  let html = '';
  chosen.forEach((id) => {
    const p = byId[id];
    html += '<option value="' + esc(id) + '" selected>' + esc(p ? labelFor(p) : id + ' (current)') + '</option>';
    rendered.add(id);
  });
  providers.forEach((p) => {
    if (rendered.has(p.id)) return;
    html += '<option value="' + esc(p.id) + '">' + esc(labelFor(p)) + '</option>';
  });
  select.innerHTML = html;
}

function moveProviderOrder(delta) {
  const select = document.getElementById('st-provider-order');
  if (!select) return;
  const options = Array.from(select.options);
  const selected = options.filter((opt) => opt.selected);
  if (!selected.length) { toast('Select a provider in the list first', 'warn'); return; }
  const target = selected[selected.length - 1];
  const index = options.indexOf(target);
  const nextIndex = index + delta;
  if (nextIndex < 0 || nextIndex >= options.length) return;
  if (delta < 0) select.insertBefore(target, options[nextIndex]);
  else select.insertBefore(options[nextIndex], target);
  target.selected = true;
  select.focus();
}

function showTokenPanel() {
  stopPoll();
  stopNotificationPolling();
  hideNotifPanel();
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
  S.notifBaseline = false;
  S.notifLastSeq = 0;
  renderRoute();
  startNotificationPolling();
}

function clearToken() {
  S.token = '';
  localStorage.removeItem('fh_token');
  stopNotificationPolling();
  S.notifBaseline = false;
  S.notifLastSeq = 0;
  S.notifItems = [];
  S.notifUnread = 0;
  renderNotifs();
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
    } else if (head === 'hive3d') await renderHive3d(key);
    else if (head === 'agents') await renderAgents(key);
    else if (head === 'sessions') {
      if (parts[1]) await renderSessionDetail(key, decodeURIComponent(parts[1]));
      else await renderSessions(key);
    } else if (head === 'tui') {
      if (parts[1]) await renderTuiDetail(key, decodeURIComponent(parts[1]));
      else await renderTuiList(key);
    } else if (head === 'approvals') await renderApprovals(key);
    else if (head === 'providers') await renderProviders(key);
    else if (head === 'settings') await renderSettings(key);
    else { location.hash = 'overview'; }
  } catch (e) {
    if (e && e.unauthorized) return;
    if (S.route !== key) return;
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
  if (e.key === 'Escape') { closeRunModal(); hideNotifPanel(); }
});
document.addEventListener('click', (e) => {
  const panel = document.getElementById('notif-panel');
  if (!panel || panel.style.display === 'none') return;
  if (panel.contains(e.target)) return;
  if (e.target && e.target.closest && e.target.closest('#notif-btn')) return;
  hideNotifPanel();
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
        <div class="card"><h2>Token usage</h2><div id="ov-tokens"></div></div>
        <div class="card"><h2>Delegations</h2><div id="ov-delegations"></div></div>
        <div class="card"><h2>Provider health</h2><div id="ov-providers"></div></div>
      </div>
      <div>
        <div class="card">
          <h2>New run</h2>
          <form id="ov-run-form">
            <div class="form-grid">
              <label class="field">Instance<select id="ov-run-instance" name="instance"></select></label>
              <label class="field">Provider (optional)<select id="ov-run-provider"></select></label>
              <label class="field">Model (optional)<select id="ov-run-model"></select></label>
            </div>
            <div class="spacer"></div>
            <label class="field">Prompt<textarea id="ov-run-prompt" placeholder="Describe the task..."></textarea></label>
            <div class="inline-form"><button class="primary" type="submit">Queue run</button><span class="small" id="ov-run-msg"></span></div>
          </form>
        </div>
        <div class="card">
          <h2>Delegate a task</h2>
          <form id="ov-del-form">
            <label class="field">Prompt<textarea id="ov-del-prompt" placeholder="Ask a subagent..."></textarea></label>
            <div class="form-grid" style="margin-top:8px">
              <label class="field">Agent<select id="ov-del-agent"><option value="freehive">freehive (provider)</option><option value="freebuff-tui">freebuff-tui</option><option value="omp">omp (CLI/TUI)</option><option value="amp">amp (Amp CLI)</option><option value="interpreter">interpreter (Open Interpreter)</option></select></label>
              <label class="field">Role<select id="ov-del-role"></select></label>
              <label class="field">Provider (freehive)<select id="ov-del-provider"></select></label>
              <label class="field">Model (freehive / omp)<select id="ov-del-model"></select></label>
              <label class="field">Working dir (TUI/CLI agents)<input id="ov-del-cwd" placeholder="optional"></label>
              <label class="field">Timeout (s)<input id="ov-del-timeout" type="number" min="1" placeholder="default"></label>
            </div>
            <div class="inline-form"><button class="primary" type="submit" id="ov-del-btn">Delegate</button><span class="small" id="ov-del-msg"></span></div>
          </form>
          <div id="ov-del-result"></div>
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
    const provider = $('#ov-run-provider').value;
    const model = $('#ov-run-model').value;
    if (provider) body.provider = provider;
    if (model) body.model = model;
    const btn = e.submitter || e.target.querySelector('button[type=submit]');
    if (btn) btn.disabled = true;
    try {
      const res = await api('/api/runs', { method: 'POST', body });
      $('#ov-run-prompt').value = '';
      toast('Queued ' + res.run_id + ' in ' + res.session_id);
      if (res.tui_available === false) toast('Freebuff binary not found', 'bad');
      await refresh();
    } catch (err) {
      if (!err.unauthorized) toast(err.message, 'bad');
    } finally { if (btn) btn.disabled = false; }
  });
  $('#ov-del-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const prompt = $('#ov-del-prompt').value.trim();
    if (!prompt) { toast('Enter a prompt', 'bad'); return; }
    const body = { prompt };
    const agent = $('#ov-del-agent').value;
    if (agent !== 'freehive') {
      body.agent = agent;
      if (agent === 'omp' && $('#ov-del-model').value) body.model = $('#ov-del-model').value;
      if ($('#ov-del-cwd').value.trim()) body.cwd = $('#ov-del-cwd').value.trim();
    } else {
      if ($('#ov-del-provider').value) body.provider = $('#ov-del-provider').value;
      if ($('#ov-del-model').value) body.model = $('#ov-del-model').value;
    }
    if ($('#ov-del-role').value) body.role = $('#ov-del-role').value;
    if ($('#ov-del-timeout').value.trim()) body.timeout = Number($('#ov-del-timeout').value.trim());
    const btn = $('#ov-del-btn');
    const msg = $('#ov-del-msg');
    btn.disabled = true;
    if (msg) msg.textContent = 'Working…';
    try {
      const res = await api('/api/delegate', { method: 'POST', body });
      if (msg) msg.textContent = 'Done in ' + fmtDur((res.elapsed_ms || 0) / 1000);
      setHtml('ov-del-result', '<h3>Answer</h3><pre class="block" style="max-height:360px">' + esc(res.answer || '') + '</pre>'
        + '<div class="small">' + esc(res.provider || '') + ' / ' + esc(res.model || '') + ' · role ' + esc(res.role || '') + (res.tui_session_id ? ' · TUI ' + esc(res.tui_session_id) : '') + '</div>'
        + '<details class="fold"><summary>Attempts</summary><pre class="block">' + esc(JSON.stringify(res.attempts || [], null, 2)) + '</pre></details>');
      await refresh();
    } catch (err) {
      if (err.unauthorized) return;
      if (msg) msg.textContent = err.message;
      let extra = '';
      if (err.data && err.data.attempts) extra = '<pre class="block">' + esc(JSON.stringify(err.data.attempts, null, 2)) + '</pre>';
      if (err.data && err.data.hint) extra += '<div class="small">' + esc(err.data.hint) + '</div>';
      setHtml('ov-del-result', errorHtml(err) + extra);
    } finally { btn.disabled = false; }
  });
  function syncDelegateSelects(resetModel) {
    const ai = S.ai || {};
    const agent = ($('#ov-del-agent') || {}).value || 'freehive';
    const providerSel = $('#ov-del-provider');
    const modelSel = $('#ov-del-model');
    if (providerSel) {
      if (agent === 'freehive') {
        providerSel.disabled = false;
        fillProviderSelect(providerSel, ai, '', { preferCurrent: true });
      } else {
        disableSelect(providerSel, 'Not used with ' + agent);
      }
    }
    if (modelSel) {
      if (agent === 'freehive') {
        fillModelSelect(modelSel, ai, providerSel ? providerSel.value : '', { preferCurrent: !resetModel, selected: '', emptyLabel: 'Provider default' });
      } else if (agent === 'omp') {
        fillModelSelect(modelSel, ai, 'omp', { preferCurrent: !resetModel, selected: '', emptyLabel: 'omp default' });
      } else {
        disableSelect(modelSel, 'Not used with ' + agent);
      }
    }
  }
  $('#ov-del-agent').addEventListener('change', () => syncDelegateSelects(true));
  $('#ov-del-provider').addEventListener('change', () => {
    if (($('#ov-del-agent') || {}).value !== 'freehive') return;
    fillModelSelect($('#ov-del-model'), S.ai || {}, $('#ov-del-provider').value, { preferCurrent: false, selected: '', emptyLabel: 'Provider default' });
  });

  bindProviderModel('ov-run-provider', 'ov-run-model');
  const fillAi = (ai) => {
    if (S.route !== key) return;
    fillProviderSelect($('#ov-run-provider'), ai, '', {});
    fillModelSelect($('#ov-run-model'), ai, ($('#ov-run-provider') || {}).value || '', { preferCurrent: true });
    syncDelegateSelects(false);
  };
  async function refresh() {
    const data = await api('/api/overview');
    const svc = data.service || {};
    const usageData = data.usage || {};
    const usage = usageData.tokens || {};
    const tsum = usage.summary || {};
    const deleg = usageData.delegations || {};
    const tuiSessions = (data.tui && data.tui.sessions) || [];
    const tuiRunning = tuiSessions.filter((s) => s.alive).length;
    const activeRuns = (data.runs || []).filter((r) => ['running', 'waiting_for_input'].includes(r.status));
    const queuedRuns = (data.runs || []).filter((r) => r.status === 'queued');
    const svcData = usageData.service || {};
    const runStatus = svcData.runs_by_status || {};
    setHtml('ov-stats', [
      statCard(activeRuns.length, 'Active runs', queuedRuns.length + ' queued · ' + (svc.config ? 'max ' + svc.config.max_concurrent : '')),
      statCard((data.pending_approvals || []).length, 'Pending approvals', 'need your decision'),
      statCard(tuiRunning, 'Freebuff TUI running', tuiSessions.length + ' known session(s)'),
      statCard((data.providers_ready || 0) + ' / ' + (data.providers_total || 0), 'Providers ready', 'free-tier endpoints'),
      statCard((tsum.total_tokens || 0).toLocaleString(), 'Total tokens', (tsum.calls || 0) + ' model calls'),
      statCard(deleg.total || 0, 'Delegations', (deleg.succeeded || 0) + ' succeeded · ' + (deleg.failed || 0) + ' failed'),
      statCard(runStatus.succeeded || 0, 'Succeeded runs', Object.keys(runStatus).map((k) => k + ': ' + runStatus[k]).join(', ') || '-'),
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
    let tokHtml = '<table><thead><tr><th>Scope</th><th>Calls</th><th>Failed</th><th>Prompt tokens</th><th>Completion tokens</th><th>Total tokens</th><th>Elapsed</th></tr></thead><tbody>';
    tokHtml += '<tr><td><strong>All model calls</strong></td><td>' + esc(tsum.calls || 0) + '</td><td>' + esc(tsum.failed_calls || 0) + '</td><td>' + esc(tsum.prompt_tokens || 0) + '</td><td>' + esc(tsum.completion_tokens || 0) + '</td><td>' + esc(tsum.total_tokens || 0) + '</td><td>' + esc(fmtDur((tsum.elapsed_ms || 0) / 1000)) + '</td></tr>';
    const byProv = usage.by_provider || {};
    for (const provKey of Object.keys(byProv)) {
      const t = byProv[provKey];
      tokHtml += '<tr><td class="mono">' + esc(provKey) + '</td><td>' + esc(t.calls || 0) + '</td><td>' + esc(t.failed_calls || 0) + '</td><td>' + esc(t.prompt_tokens || 0) + '</td><td>' + esc(t.completion_tokens || 0) + '</td><td>' + esc(t.total_tokens || 0) + '</td><td>' + esc(fmtDur((t.elapsed_ms || 0) / 1000)) + '</td></tr>';
    }
    tokHtml += '</tbody></table>';
    const byModel = usage.by_model || {};
    if (Object.keys(byModel).length) {
      tokHtml += '<h3>By model</h3><table><thead><tr><th>Provider / model</th><th>Calls</th><th>Total tokens</th></tr></thead><tbody>'
        + Object.keys(byModel).map((k) => '<tr><td class="mono">' + esc(k) + '</td><td>' + esc(byModel[k].calls || 0) + '</td><td>' + esc(byModel[k].total_tokens || 0) + '</td></tr>').join('')
        + '</tbody></table>';
    }
    setHtml('ov-tokens', tokHtml);
    const byProvDeleg = deleg.by_provider || {};
    setHtml('ov-delegations', '<dl class="kv"><dt>Total</dt><dd>' + esc(deleg.total || 0) + '</dd><dt>Succeeded</dt><dd>' + esc(deleg.succeeded || 0) + '</dd><dt>Failed</dt><dd>' + esc(deleg.failed || 0) + '</dd><dt>Timed out</dt><dd>' + esc(deleg.timed_out || 0) + '</dd></dl>'
      + (Object.keys(byProvDeleg).length ? '<table><thead><tr><th>Provider / agent</th><th>Attempts</th><th>Successes</th><th>Failures</th></tr></thead><tbody>'
        + Object.keys(byProvDeleg).map((k) => '<tr><td class="mono">' + esc(k) + '</td><td>' + esc(byProvDeleg[k].attempts || 0) + '</td><td>' + esc(byProvDeleg[k].successes || 0) + '</td><td>' + esc(byProvDeleg[k].failures || 0) + '</td></tr>').join('')
        + '</tbody></table>' : ''));
    const usageProviders = usageData.providers || [];
    setHtml('ov-providers', usageProviders.length
      ? '<table><thead><tr><th>Provider</th><th>Status</th><th>Keys</th><th>Last success</th><th>Last error</th><th>Cooldown</th></tr></thead><tbody>'
        + usageProviders.map((p) => {
          const accounts = p.accounts || [];
          const keyCount = p.key_count !== undefined ? p.key_count : accounts.length;
          const cooling = accounts.filter((a) => a.cooldown_until).map((a) => (a.name || 'default') + ' until ' + fmtTime(a.cooldown_until));
          const acctNames = accounts.map((a) => esc(a.name || 'default')).join(', ');
          const keyCell = esc(keyCount) + (acctNames ? '<div class="small mono">' + acctNames + '</div>' : '') + (cooling.length ? '<div class="small" style="color:var(--warn)">' + esc(cooling.join('; ')) + '</div>' : '');
          return '<tr><td class="mono">' + esc(p.id) + '</td><td>' + pill(p.status) + '</td><td class="small">' + keyCell + '</td><td class="small">' + esc(fmtTime(p.last_success_at)) + '</td><td class="small">' + esc(previewValue(p.last_error || '-', 100)) + '</td><td class="small">' + esc(p.cooldown_until ? fmtTime(p.cooldown_until) : '-') + '</td></tr>';
        }).join('')
        + '</tbody></table>'
      : emptyRow('No providers.'));
    const roleSelect = $('#ov-del-role');
    if (roleSelect && !roleSelect.dataset.ready) {
      const roles = data.roles || [];
      roleSelect.innerHTML = roles.map((r) => '<option value="' + esc(r.name) + '"' + (r.default ? ' selected' : '') + '>' + esc(r.name) + '</option>').join('') || '<option value="general">general</option>';
      roleSelect.dataset.ready = '1';
    }
    setHtml('ov-tui', tuiQuickHtml(data.tui || {}));
    setHtml('ov-agents', (data.agents || []).map((a) => '<div class="item"><div class="title">' + esc(a.label || a.id) + ' ' + pill(a.id) + ' ' + pill(a.available ? 'available' : 'unavailable') + '</div><div class="meta">' + esc(a.description || '') + '</div></div>').join(''));
    setHtml('ov-approvals', (data.pending_approvals || []).length
      ? '<div class="list">' + data.pending_approvals.map((a) => approvalItem(a)).join('') + '</div>'
      : emptyRow('No pending approvals.'));
    applyAiOptions(fillAi, key);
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

function planTestsToLines(tests) {
  return (tests || []).map((t) => {
    if (!t || typeof t !== 'object') return String(t || '');
    if (t.type === 'answer') return (t.name || 'answer') + ' | ANSWER';
    if (t.type === 'tasks') return (t.name || 'all tasks succeeded') + ' | TASKS';
    const parts = [t.name || 'check', t.command || ''];
    if (t.requirement) parts.push(String(t.requirement));
    return parts.join(' | ');
  }).join('\n');
}

function planTestsFromLines(text) {
  const out = [];
  String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).forEach((line, i) => {
    const bar = line.indexOf('|');
    if (bar < 0) { out.push({ name: line || ('Test ' + (i + 1)), type: 'answer' }); return; }
    const name = line.slice(0, bar).trim() || ('Test ' + (i + 1));
    const rest = line.slice(bar + 1).trim();
    if (!rest || rest.toUpperCase() === 'ANSWER') { out.push({ name, type: 'answer' }); return; }
    if (rest.toUpperCase() === 'TASKS') { out.push({ name, type: 'tasks' }); return; }
    let command = rest;
    const test = { name, command, type: 'command' };
    const match = rest.match(/^(.*\S)\s*\|\s*(\d+)\s*$/);
    if (match) {
      command = match[1].trim();
      test.command = command;
      test.requirement = parseInt(match[2], 10);
    }
    out.push(test);
  });
  return out;
}

function markPlanDirty() { S.planDirty = true; }

function planStatusHtml(plan, projectName) {
  if (!plan) return emptyRow('No plan yet. Enter instructions above and click Plan & delegate.');
  const pj = projectName || S.projectName || '';
  const tasks = plan.tasks || [];
  const status = plan.status || '?';
  const running = status === 'running';
  const planning = status === 'planning';
  const canEdit = tasks.length > 0 && ['awaiting_approval', 'draft', 'failed'].includes(status);
  let html = '<div style="margin-top:10px"><div class="chips">' + pill(status);
  const orch = plan.orchestrator || {};
  if (orch.provider) html += '<span class="chip">' + esc(orch.provider) + ' / ' + esc(orch.model || '') + '</span>';
  else if (orch.id) html += '<span class="chip">orchestrator ' + esc(orch.id) + '</span>';
  if (plan.started_at) html += '<span class="chip">started ' + esc(fmtTime(plan.started_at)) + '</span>';
  if (plan.elapsed_ms !== null && plan.elapsed_ms !== undefined) html += '<span class="chip">' + esc(fmtDur((plan.elapsed_ms || 0) / 1000)) + '</span>';
  if (plan.test_failures) html += '<span class="chip">test failures ' + esc(plan.test_failures) + '</span>';
  if (plan.test_restarts) html += '<span class="chip">test restarts ' + esc(plan.test_restarts) + '</span>';
  if (plan.review_restarts) html += '<span class="chip">review restarts ' + esc(plan.review_restarts) + '</span>';
  if (plan.revisions) html += '<span class="chip">revisions ' + esc(plan.revisions) + '</span>';
  if (plan.updated_at) html += '<span class="chip">updated ' + esc(fmtTime(plan.updated_at)) + '</span>';
  html += '</div>';
  const hasRetryable = tasks.some((t) => ['failed', 'cancelled', 'skipped'].includes(t.status));
  const busy = running || planning;
  const failed = status === 'failed';
  let planActions = '';
  if (busy) planActions += '<button type="button" class="danger" onclick="stopProjectPlan(\'' + esc(pj) + '\')">' + (planning ? 'Stop planning' : 'Stop plan') + '</button>';
  if (!busy && (!canEdit || failed)) {
    if (hasRetryable) planActions += '<button type="button" onclick="restartProjectFailedTasks(\'' + esc(pj) + '\')">Retry failed tasks</button>';
    if (tasks.length) planActions += '<button type="button" onclick="restartAllProjectTasks(\'' + esc(pj) + '\')">Restart all tasks</button>';
  }
  if (planActions) html += '<div class="inline-form">' + planActions + '</div>';
  if (plan.plan_path) html += '<div class="small" style="margin-top:6px"><strong>Plan file:</strong> <span class="mono">' + esc(plan.plan_path) + '</span></div>';
  if (plan.goal) html += '<div class="small" style="margin-top:6px"><strong>Instructions:</strong> ' + esc(plan.goal) + '</div>';
  html += '<div class="small" style="margin-top:4px">' + (plan.max_parallel ? 'Up to ' + esc(plan.max_parallel) + ' task(s) can run in parallel.' : 'Ready tasks run in parallel with no task limit.') + '</div>';
  if (plan.swarm && plan.swarm.min_agents !== undefined) html += '<div class="small" style="margin-top:4px">Swarm target: ' + esc(plan.swarm.min_agents) + ' to ' + esc(plan.swarm.max_agents) + ' agents in parallel.</div>';
  if (planning) html += '<div class="alert" style="margin-top:8px">The orchestrator is drafting the plan document and task list. Nothing runs until you approve it.</div>';
  if (plan.summary) html += '<h3>Plan summary</h3><pre class="block" style="max-height:180px">' + esc(plan.summary) + '</pre>';
  if (plan.document && !canEdit) html += '<h3>Plan document</h3><pre class="block" style="max-height:360px">' + esc(plan.document) + '</pre>';
  const planReqs = plan.requirements || [];
  const planTests = plan.tests || [];
  if (planReqs.length || planTests.length) {
    html += '<details class="fold"><summary>Plan requirements and tests</summary>';
    if (planReqs.length) html += '<div class="small"><strong>Requirements:</strong><ol>' + planReqs.map((r) => '<li>' + esc(r) + '</li>').join('') + '</ol></div>';
    if (planTests.length) html += '<div class="small"><strong>Tests:</strong><ul>' + planTests.map((t) => '<li>' + esc(t.name || t.command || 'test') + (t.command ? ': <span class="mono">' + esc(t.command) + '</span>' : ' (answer check)') + '</li>').join('') + '</ul></div>';
    html += '</details>';
  }
  if (plan.verification) {
    const pv = plan.verification;
    html += '<details class="fold"' + (pv.passed ? '' : ' open') + '><summary>Plan verification: ' + (pv.passed ? 'passed' : 'failed') + '</summary>';
    if (pv.error) html += '<div class="alert bad" style="margin-top:6px">' + esc(pv.error) + '</div>';
    (pv.tests || []).forEach((x) => {
      html += '<div class="small"><strong>' + (x.passed ? 'PASS' : 'FAIL') + '</strong> ' + esc(x.name || 'test') + (x.command ? ' <span class="mono">' + esc(x.command) + '</span>' : '') + (x.output ? '<pre class="block" style="max-height:120px">' + esc(x.output) + '</pre>' : '') + '</div>';
    });
    html += '</details>';
  }
  if (plan.error) html += '<div class="alert bad" style="margin-top:8px">' + esc(plan.error) + (plan.hint ? '<div class="small" style="margin-top:4px">' + esc(plan.hint) + '</div>' : '') + '</div>';
  if (canEdit) {
    const preqs = (plan.requirements || []).join('\n');
    const ptests = planTestsToLines(plan.tests || []);
    html += '<div class="alert" style="margin-top:8px">Review the plan. You can edit the document and tasks, save them, or ask the AI to revise the plan. Nothing runs until you press <strong>Approve plan &amp; start</strong>.</div>';
    html += '<h3>Plan document</h3><textarea id="plan-doc-input" oninput="markPlanDirty()" style="min-height:240px" placeholder="Detailed plan document">' + esc(plan.document || '') + '</textarea>';
    html += '<label class="field" style="margin-top:8px">Request<textarea id="plan-request-input" oninput="markPlanDirty()" style="min-height:60px">' + esc(plan.request || plan.goal || '') + '</textarea></label>';
    html += '<label class="field" style="margin-top:8px">Plan requirements (one per line)<textarea id="plan-reqs-input" oninput="markPlanDirty()" style="min-height:60px">' + esc(preqs) + '</textarea></label>';
    html += '<label class="field" style="margin-top:8px">Plan tests (one per line: name | command [| requirement number], or name | ANSWER)<textarea id="plan-tests-input" oninput="markPlanDirty()" style="min-height:60px">' + esc(ptests) + '</textarea></label>';
    html += '<h3 style="margin-top:10px">Edit tasks</h3><div class="list">';
    tasks.forEach((t, idx) => {
      const reqs = (t.requirements || []).join('\n');
      const testLines = planTestsToLines(t.tests || []);
      const deps = (t.depends_on || []).join(', ');
      const files = (t.files || []).join(', ');
      html += '<div class="item task-edit" data-task-id="' + esc(t.id || ('task_' + (idx + 1))) + '">'
        + '<div class="form-grid">'
        + '<label class="field">Title<input data-field="title" oninput="markPlanDirty()" value="' + esc(t.title || '') + '"></label>'
        + '<label class="field">Task id<span class="mono">' + esc(t.id || '') + '</span></label>'
        + '<label class="field">Role<input data-field="role" oninput="markPlanDirty()" value="' + esc(t.role || 'general') + '"></label>'
        + '<label class="field">File mode<select data-field="fileMode" onchange="markPlanDirty()">' + ['write', 'read', 'none'].map((m) => '<option value="' + m + '"' + ((t.file_mode || 'write') === m ? ' selected' : '') + '>' + m + '</option>').join('') + '</select></label>'
        + '<label class="field">Files (comma separated)<input data-field="files" oninput="markPlanDirty()" value="' + esc(files) + '"></label>'
        + '<label class="field">Depends on (comma separated ids or numbers)<input data-field="dependsOn" oninput="markPlanDirty()" value="' + esc(deps) + '"></label>'
        + '</div>'
        + '<label class="field" style="margin-top:6px">Prompt<textarea data-field="prompt" oninput="markPlanDirty()" style="min-height:80px">' + esc(t.prompt || '') + '</textarea></label>'
        + '<label class="field" style="margin-top:6px">Requirements (one per line)<textarea data-field="requirements" oninput="markPlanDirty()" style="min-height:60px">' + esc(reqs) + '</textarea></label>'
        + '<label class="field" style="margin-top:6px">Tests (one per line: name | command [| requirement number], or name | ANSWER)<textarea data-field="tests" oninput="markPlanDirty()" style="min-height:60px">' + esc(testLines) + '</textarea></label>'
        + '</div>';
    });
    html += '</div>';
    html += '<label class="small" style="display:flex;gap:6px;align-items:center;margin:8px 0"><input type="checkbox" id="plan-shell-reviewed"> I reviewed the shell test commands listed above</label>';
    html += '<div class="inline-form">'
      + '<button type="button" onclick="savePlanEdits()">Save edits</button>'
      + '<button type="button" class="primary" onclick="approveProjectPlan()">Approve plan &amp; start</button>'
      + '</div>';
    html += '<h3 style="margin-top:12px">Ask the AI to revise the plan</h3>'
      + '<textarea id="plan-feedback-input" oninput="markPlanDirty()" placeholder="Tell the AI what to change in the plan..."></textarea>'
      + '<div class="inline-form"><button type="button" onclick="revisePlanWithAI()">Ask AI to revise plan</button><span class="small">Your current edits are sent to the AI, and the revised plan returns for approval.</span></div>';
  }
  if (tasks.length) {
    html += '<h3>Task dependency tree</h3>';
    const byId = {};
    tasks.forEach((t) => { if (t && t.id) byId[t.id] = t; });
    const children = {};
    const roots = [];
    tasks.forEach((t) => {
      if (!t) return;
      const deps = (t.depends_on || []).filter((d) => byId[d] && d !== t.id);
      if (!deps.length) { roots.push(t); return; }
      const parent = byId[deps[0]];
      if (parent) (children[parent.id] = children[parent.id] || []).push(t);
      else roots.push(t);
    });
    const placed = new Set();
    const treeNode = (t) => {
      const st = t.status || 'pending';
      const deps = (t.depends_on || []).filter(Boolean);
      return '<span class="task-node-chip">' + pill(st)
        + ' <strong>' + esc(t.title || t.id || 'task') + '</strong>'
        + (t.id ? '<span class="chip mono">' + esc(t.id) + '</span>' : '')
        + (t.role ? '<span class="chip">' + esc(t.role) + '</span>' : '')
        + (t.files && t.files.length ? '<span class="chip">' + esc(t.files.join(', ')) + '</span>' : '')
        + (deps.length ? '<span class="chip">after ' + esc(deps.join(', ')) + '</span>' : '')
        + '</span>';
    };
    const walk = (t, depth) => {
      if (!t || placed.has(t.id)) return '';
      placed.add(t.id);
      const kids = (children[t.id] || []).filter((c) => !placed.has(c.id));
      let out = '<li class="task-tree-item" data-depth="' + depth + '"><div class="task-tree-node">' + treeNode(t) + '</div>';
      if (kids.length) out += '<ul class="task-tree-children">' + kids.map((c) => walk(c, depth + 1)).join('') + '</ul>';
      out += '</li>';
      return out;
    };
    let tree = '<ul class="task-tree">' + roots.map((r) => walk(r, 0)).join('') + '</ul>';
    const rest = tasks.filter((t) => t && !placed.has(t.id));
    if (rest.length) tree += '<div class="small" style="margin-top:6px">Other tasks (shared or cyclic dependencies)</div><ul class="task-tree">' + rest.map((r) => walk(r, 0)).join('') + '</ul>';
    html += tree;
  }
  if (tasks.length) {
    html += '<h3>Delegated tasks (' + tasks.length + ')</h3><div class="list">';
    tasks.forEach((t) => {
      const st = t.status || 'pending';
      const scope = !t.file_mode ? '' : (t.file_mode === 'write'
        ? 'write' + (t.files && t.files.length ? ': ' + t.files.join(', ') : ': whole project')
        : t.file_mode + (t.files && t.files.length ? ': ' + t.files.join(', ') : ''));
      const agentText = t.agent
        ? esc(t.agent) + (t.agent_type ? ' (' + esc(t.agent_type) + ')' : '')
        : (t.worker ? esc(t.worker) : '');
      const hasResolvedModel = !!t.model || (!!t.provider && t.provider !== 'auto') || (!!t.provider && st !== 'running');
      const modelText = hasResolvedModel
        ? esc(t.provider || '?') + (t.model ? ' / ' + esc(t.model) : '')
        : (st === 'running' ? 'resolving…' : '');
      const taskReqs = t.requirements || [];
      const taskTests = t.tests || [];
      let specHtml = '';
      if (taskReqs.length || taskTests.length || t.verification) {
        specHtml += '<details class="fold"><summary>Requirements, tests and verification' + (t.verification ? ' (' + (t.verification.passed ? 'passed' : 'failed') + ')' : '') + '</summary>';
        if (taskReqs.length) specHtml += '<div class="small"><strong>Requirements:</strong><ol>' + taskReqs.map((r) => '<li>' + esc(r) + '</li>').join('') + '</ol></div>';
        if (taskTests.length) specHtml += '<div class="small"><strong>Tests:</strong><ul>' + taskTests.map((x) => '<li>' + esc(x.name || x.command || 'test') + (x.command ? ': <span class="mono">' + esc(x.command) + '</span>' : ' (answer check)') + '</li>').join('') + '</ul></div>';
        if (t.verification) {
          if (t.verification.error) specHtml += '<div class="alert bad" style="margin-top:6px">' + esc(t.verification.error) + '</div>';
          (t.verification.tests || []).forEach((x) => {
            specHtml += '<div class="small"><strong>' + (x.passed ? 'PASS' : 'FAIL') + '</strong> ' + esc(x.name || 'test') + (x.command ? ' <span class="mono">' + esc(x.command) + '</span>' : '') + (x.output ? '<pre class="block" style="max-height:120px">' + esc(x.output) + '</pre>' : '') + '</div>';
          });
        }
        specHtml += '</details>';
      }
      const reviewFeedback = Array.isArray(t.review_feedback)
        ? t.review_feedback
        : (t.review_feedback ? [t.review_feedback] : []);
      const feedbackHtml = reviewFeedback.length
        ? '<div class="alert" style="margin-top:6px"><strong>Reviewer feedback:</strong> ' + reviewFeedback.map((x) => esc(x)).join(' ') + '</div>'
        : '';
      const details = [];
      if (agentText) details.push('<strong>Agent:</strong> ' + agentText);
      if (modelText) details.push('<strong>Model:</strong> ' + modelText);
      if (t.account) details.push('<strong>Account:</strong> ' + esc(t.account));
      let controls = '';
      if (!canEdit) {
        if (st === 'pending' || st === 'running') {
          controls += '<button type="button" class="danger" style="padding:1px 5px" onclick="cancelProjectTask(\'' + esc(pj) + '\', \'' + esc(t.id || '') + '\')">Cancel</button> ';
        }
        controls += '<button type="button" style="padding:1px 5px" onclick="restartProjectTask(\'' + esc(pj) + '\', \'' + esc(t.id || '') + '\', true)">Restart + dependents</button> ';
        controls += '<button type="button" style="padding:1px 5px" onclick="restartProjectTaskWithFeedback(\'' + esc(pj) + '\', \'' + esc(t.id || '') + '\', true)">Restart + feedback</button>';
        if (st !== 'pending') {
          controls += ' <button type="button" style="padding:1px 5px" onclick="restartProjectTask(\'' + esc(pj) + '\', \'' + esc(t.id || '') + '\', false)">Restart only</button>';
        }
      }
      html += '<div class="item"><div class="title">' + pill(st) + '<strong>' + esc(t.title || t.id) + '</strong>'
        + (t.id ? '<span class="chip mono">' + esc(t.id) + '</span>' : '')
        + (t.role ? '<span class="chip">' + esc(t.role) + '</span>' : '')
        + (t.agent ? '<span class="chip">agent ' + esc(t.agent) + (t.agent_type ? ' · ' + esc(t.agent_type) : '') + '</span>' : '')
        + (scope ? '<span class="chip">' + esc(scope) + '</span>' : '')
        + (t.depends_on && t.depends_on.length ? '<span class="chip">after ' + esc(t.depends_on.join(', ')) + '</span>' : '')
        + (t.retries ? '<span class="chip">retry ' + esc(t.retries) + '</span>' : '')
        + (t.restarts ? '<span class="chip">auto restart ' + esc(t.restarts) + '</span>' : '')
        + (t.test_failures ? '<span class="chip">test failures ' + esc(t.test_failures) + '</span>' : '')
        + (t.test_restarts ? '<span class="chip">test restarts ' + esc(t.test_restarts) + '</span>' : '')
        + (t.review_restarts ? '<span class="chip">review restarts ' + esc(t.review_restarts) + '</span>' : '')
        + (t.phase === 'verifying' ? '<span class="chip">verifying</span>' : '')
        + (t.restarted_dependencies && t.restarted_dependencies.length ? '<span class="chip">restarted deps ' + esc(t.restarted_dependencies.join(', ')) + '</span>' : '')
        + '</div>'
        + (details.length ? '<div class="meta">' + details.join(' · ') + '</div>' : '')
        + (controls ? '<div class="inline-form" style="margin-top:5px">' + controls + '</div>' : '')
        + (t.prompt ? '<div class="meta">' + esc(previewValue(t.prompt, 220)) + '</div>' : '')
        + feedbackHtml
        + specHtml
        + (t.error ? '<div class="alert bad" style="margin-top:6px">' + esc(t.error) + (t.hint ? ' ' + esc(t.hint) : '') + '</div>' : '')
        + (t.answer ? '<details class="fold"><summary>Result</summary><pre class="block" style="max-height:220px">' + esc(t.answer) + '</pre></details>' : '')
        + '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
}

function collectPlanEdits() {
  const body = {};
  const docEl = $('#plan-doc-input');
  if (docEl) body.document = docEl.value;
  const reqEl = $('#plan-request-input');
  if (reqEl) body.request = reqEl.value;
  const preqs = $('#plan-reqs-input');
  if (preqs) body.requirements = preqs.value.split('\n').map((s) => s.trim()).filter(Boolean);
  const ptests = $('#plan-tests-input');
  if (ptests) body.tests = planTestsFromLines(ptests.value);
  const tasks = [];
  $$('#pj-plan .task-edit').forEach((el) => {
    const val = (name) => { const input = $('[data-field="' + name + '"]', el); return input ? input.value : ''; };
    tasks.push({
      id: el.dataset.taskId || '',
      title: val('title'),
      prompt: val('prompt'),
      role: val('role'),
      fileMode: val('fileMode'),
      files: val('files').split(',').map((s) => s.trim()).filter(Boolean),
      dependsOn: val('dependsOn').split(',').map((s) => s.trim()).filter(Boolean),
      requirements: val('requirements').split('\n').map((s) => s.trim()).filter(Boolean),
      tests: planTestsFromLines(val('tests')),
    });
  });
  body.tasks = tasks;
  return body;
}

async function savePlanEdits() {
  const projectName = S.projectName;
  if (!projectName) return;
  try {
    await api('/api/projects/' + encodeURIComponent(projectName) + '/plan/update', {
      method: 'POST', body: collectPlanEdits(),
    });
    S.planDirty = false;
    toast('Plan edits saved');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function revisePlanWithAI() {
  const projectName = S.projectName;
  if (!projectName) return;
  const feedbackEl = $('#plan-feedback-input');
  const feedback = feedbackEl ? feedbackEl.value.trim() : '';
  if (!feedback) { toast('Enter feedback for the AI first', 'bad'); return; }
  const body = collectPlanEdits();
  body.feedback = feedback;
  try {
    await api('/api/projects/' + encodeURIComponent(projectName) + '/plan/revise', {
      method: 'POST', body,
    });
    S.planDirty = false;
    toast('The AI is revising the plan…');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function approveProjectPlan() {
  const projectName = S.projectName;
  if (!projectName) return;
  const reviewedEl = $('#plan-shell-reviewed');
  if (reviewedEl && !reviewedEl.checked) {
    toast('Review the shell test commands and tick the checkbox before approving', 'bad');
    return;
  }
  if (!confirm('Approve the plan and start its tasks?')) return;
  try {
    if (S.planDirty) {
      await api('/api/projects/' + encodeURIComponent(projectName) + '/plan/update', {
        method: 'POST', body: collectPlanEdits(),
      });
    }
    S.planDirty = false;
    await api('/api/projects/' + encodeURIComponent(projectName) + '/plan/approve', {
      method: 'POST', body: { reviewed_shell_tests: true },
    });
    toast('Plan approved. Tasks are starting...');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function restartProjectTask(projectName, taskId, dependents) {
  if (!confirm('Restart ' + taskId + (dependents ? ' and its dependent tasks?' : ' only?'))) return;
  try {
    const res = await api('/api/projects/' + encodeURIComponent(projectName) + '/tasks/restart', {
      method: 'POST', body: { task: taskId, dependents: !!dependents },
    });
    toast('Restarted ' + ((res.restarted || []).length) + ' task(s)');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function restartProjectTaskWithFeedback(projectName, taskId, dependents) {
  if (typeof prompt !== 'function') return;
  const feedback = prompt('Feedback for the worker (what must change?):');
  if (feedback === null || feedback === undefined) return;
  const trimmed = feedback.trim();
  if (!trimmed) return;
  if (!confirm('Restart ' + taskId + (dependents ? ' and its dependent tasks' : ' only') + ' with this feedback?')) return;
  try {
    const res = await api('/api/projects/' + encodeURIComponent(projectName) + '/tasks/restart', {
      method: 'POST', body: { task: taskId, dependents: !!dependents, feedback: feedback.trim() },
    });
    toast('Restarted ' + ((res.restarted || []).length) + ' task(s) with feedback');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function restartProjectFailedTasks(projectName) {
  try {
    const res = await api('/api/projects/' + encodeURIComponent(projectName) + '/tasks/restart', {
      method: 'POST', body: { failed: true, dependents: true },
    });
    toast('Restarted ' + ((res.restarted || []).length) + ' failed task(s)');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function restartAllProjectTasks(projectName) {
  if (!confirm('Restart all tasks in project "' + projectName + '"? Existing results are cleared.')) return;
  try {
    const res = await api('/api/projects/' + encodeURIComponent(projectName) + '/tasks/restart', {
      method: 'POST', body: { all: true },
    });
    toast('Restarted ' + ((res.restarted || []).length) + ' task(s)');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function cancelProjectTask(projectName, taskId) {
  if (!confirm('Cancel task ' + taskId + '?')) return;
  try {
    await api('/api/projects/' + encodeURIComponent(projectName) + '/tasks/cancel', {
      method: 'POST', body: { task: taskId },
    });
    toast('Cancelled ' + taskId);
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
}

async function stopProjectPlan(projectName) {
  if (!confirm('Stop the running plan for project "' + projectName + '"?')) return;
  try {
    await api('/api/projects/' + encodeURIComponent(projectName) + '/plan/cancel', { method: 'POST', body: {} });
    toast('Stopping plan…', 'warn');
    if (S.currentRefresh) await S.currentRefresh();
  } catch (e) { if (!e.unauthorized) toast(e.message, 'bad'); }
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
          <label class="field">Orchestrator model (optional)<select id="pj-new-model"></select></label>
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
    <div class="card"><div class="bar" style="margin-bottom:8px"><h2 style="margin:0">Projects</h2><span class="right"><a class="btn" href="#hive3d">Open 3D Hive view</a></span></div><div id="pj-list"></div></div>`;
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
    const model = $('#pj-new-model').value;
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
  const setNewProjectOrchestrator = (aid) => {
    const orchSel = $('#pj-new-orchestrator');
    if (orchSel && Array.from(orchSel.options).some((o) => o.value === aid)) orchSel.value = aid;
    fillModelSelect($('#pj-new-model'), S.ai || {}, aid, { preferCurrent: false, selected: '', emptyLabel: 'Most powerful default', includeAgents: true });
  };
  $('#pj-new-orchestrator').addEventListener('change', () => {
    fillModelSelect($('#pj-new-model'), S.ai || {}, $('#pj-new-orchestrator').value || 'freebuff', { preferCurrent: false, selected: '', emptyLabel: 'Most powerful default', includeAgents: true });
  });
  $('#pj-new-model').addEventListener('change', () => {
    const aid = modelSelectAgentId($('#pj-new-model'));
    if (aid) setNewProjectOrchestrator(aid);
  });
  const fillAi = (ai) => {
    if (S.route !== key) return;
    fillModelSelect($('#pj-new-model'), ai, ($('#pj-new-orchestrator') || {}).value || 'freebuff', { preferCurrent: true, emptyLabel: 'Most powerful default', includeAgents: true });
  };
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
    applyAiOptions(fillAi, key);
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

function rememberActivityOpen(el) {
  if (!el || !el.dataset || !el.dataset.actKey) return;
  S.agentActOpen = S.agentActOpen || {};
  S.agentActOpen[el.dataset.actKey] = !!el.open;
}

function agentActivityHtml(activity) {
  const act = activity || {};
  const entries = act.entries || [];
  if (!entries.length) return emptyRow('No working agents yet. Start a plan to see live inputs, outputs and internals here.');
  const openMap = S.agentActOpen || {};
  const pre = (text) => '<pre style="white-space:pre-wrap;word-break:break-word;margin:4px 0 0;padding:8px;background:var(--bg);border:1px solid var(--line);border-radius:6px;max-height:260px;overflow:auto">' + esc(text || '') + '</pre>';
  const ul = (items) => '<ul style="margin:4px 0 0 18px;padding:0">' + items.join('') + '</ul>';
  const section = (title, body) => body ? '<div style="margin-top:8px"><strong class="small">' + esc(title) + '</strong>' + body + '</div>' : '';
  return '<div class="list">' + entries.map((e) => {
    const inp = e.input || {};
    const out = e.output || {};
    const inn = e.internals || {};
    const status = e.status || 'pending';
    const key = e.key || ((e.kind || 'agent') + ':' + (e.task_id || ''));
    const isOpen = Object.prototype.hasOwnProperty.call(openMap, key) ? openMap[key] : status === 'running';
    const bits = [];
    if (e.role) bits.push('<span class="chip">' + esc(e.role) + '</span>');
    if (e.worker || e.agent) bits.push('<span class="chip">' + esc(e.worker || e.agent) + '</span>');
    if (e.agent_type) bits.push(pill(e.agent_type));
    if (e.provider || e.model) bits.push('<span class="chip mono">' + esc((e.provider || '') + (e.model ? '/' + e.model : '')) + '</span>');
    if (e.kind === 'task') bits.push('<span class="chip">attempt ' + esc((e.attempt || 0) + 1) + '</span>');
    if (e.test_failures) bits.push('<span class="chip">test failures ' + esc(e.test_failures) + '</span>');
    if (e.test_restarts) bits.push('<span class="chip">test restarts ' + esc(e.test_restarts) + '</span>');
    const meta = [];
    if (e.phase) meta.push('phase ' + e.phase);
    if (inn.updated_at) meta.push('updated ' + fmtTime(inn.updated_at));
    if (e.kind === 'task' && inn.started_at) meta.push('started ' + fmtTime(inn.started_at));
    if ((e.restarted_dependencies || []).length) meta.push('restarted deps ' + e.restarted_dependencies.join(', '));
    const inputBody = [];
    if (inp.prompt) inputBody.push(section('Task prompt', pre(inp.prompt)));
    if (inp.full_prompt && inp.full_prompt !== inp.prompt) inputBody.push('<details style="margin-top:4px"><summary class="small">Full worker input</summary>' + pre(inp.full_prompt) + '</details>');
    if ((inp.requirements || []).length) inputBody.push(section('Requirements', ul(inp.requirements.map((r) => '<li>' + esc(r) + '</li>'))));
    if ((inp.tests || []).length) inputBody.push(section('Tests', ul(inp.tests.map((t) => '<li>' + esc((t && t.name) || 'test') + ((t && t.command) ? ': <code>' + esc(t.command) + '</code>' : '') + '</li>'))));
    if ((inp.review_feedback || []).length) inputBody.push(section('Reviewer feedback', ul(inp.review_feedback.map((r) => '<li>' + esc(r) + '</li>'))));
    if ((inp.depends_on || []).length) inputBody.push(section('Depends on', '<div class="small mono">' + esc(inp.depends_on.join(', ')) + '</div>'));
    const outputBody = [];
    if (out.text) outputBody.push(section('Output so far', pre(out.text)));
    if (out.answer && out.answer !== out.text) outputBody.push(section('Final answer', pre(out.answer)));
    if (!out.text && !out.answer) outputBody.push(section('Output', '<div class="small">Waiting for output…</div>'));
    const internalsBody = [];
    if (inn.error) internalsBody.push(section('Error', '<div class="alert bad" style="margin-top:4px">' + esc(inn.error) + (inn.hint ? ' ' + esc(inn.hint) : '') + '</div>'));
    if ((inn.tool_calls || []).length) internalsBody.push(section('Tool calls', ul(inn.tool_calls.map((t) => '<li><code>' + esc(t.name) + '</code> ' + esc(t.input || '') + ' <span class="small">' + esc(fmtTime(t.at)) + '</span></li>'))));
    if ((inn.events || []).length) internalsBody.push(section('Event log', ul(inn.events.slice(-30).map((ev) => '<li><span class="small mono">' + esc(fmtTime(ev.at)) + '</span> ' + esc(ev.type || '') + ': ' + esc(ev.text || '') + '</li>'))));
    if ((inn.changed_files || []).length) internalsBody.push(section('Changed files', pre(inn.changed_files.join('\n'))));
    if ((inn.attempts || []).length) internalsBody.push(section('Provider attempts', ul(inn.attempts.map((a) => '<li>' + esc((a.provider || '?') + '/' + (a.model || '?')) + ' — ' + esc(a.status || '') + (a.error ? ': ' + esc(a.error) : '') + '</li>'))));
    if (inn.verification) {
      const v = inn.verification;
      const vtests = (v.tests || []).map((t) => '<li>' + (t.passed ? '✓' : '✗') + ' ' + esc(t.name || 'test') + (t.command ? ': <code>' + esc(t.command) + '</code>' : '') + (t.passed ? '' : ' — ' + esc(t.timed_out ? 'timed out' : 'exit ' + t.exit_code)) + '</li>');
      internalsBody.push(section('Verification', '<div class="small">' + (v.passed ? 'Passed' : 'Failed') + ' — ' + esc(v.error || 'all tests passed') + '</div>' + (vtests.length ? ul(vtests) : '')));
    }
    if (inn.usage) internalsBody.push(section('Token usage', '<div class="small mono">' + esc(JSON.stringify(inn.usage)) + '</div>'));
    if (inn.model_calls) internalsBody.push(section('Model calls', '<div class="small">' + esc(inn.model_calls) + '</div>'));
    return '<div class="item"><div class="title"><strong>' + esc(e.title || key) + '</strong>' + pill(status) + bits.join('')
      + '</div><div class="meta mono">' + esc(meta.join(' · ')) + '</div>'
      + (out.current ? '<div class="small" style="margin-top:4px"><strong>Now:</strong> ' + esc(out.current) + '</div>' : '')
      + '<details data-act-key="' + esc(key) + '"' + (isOpen ? ' open' : '') + ' ontoggle="rememberActivityOpen(this)" style="margin-top:6px"><summary class="small">Inputs, outputs and internals</summary>'
      + inputBody.join('') + outputBody.join('') + internalsBody.join('')
      + '</details></div>';
  }).join('') + '</div>';
}

async function renderProjectDetail(key, name) {
  S.projectName = name;
  S.planDirty = false;
  $('#main').innerHTML = `
    <div class="bar"><a id="pj-back" href="#projects">← All projects</a><span class="mono small">${esc(name)}</span><a class="btn" href="#hive3d/${encodeURIComponent(name)}">3D view</a><span class="right"><button class="danger" onclick="removeProject('${esc(name)}')">Remove project</button></span></div>
    <div class="card tight" id="pj-head"></div>
    <div class="two">
      <div>
        <div class="card">
          <h2>Orchestrator</h2>
          <form id="pj-orch-form">
            <div class="form-grid">
              <label class="field">Orchestrator<select id="pj-orch"></select></label>
              <label class="field">Model (optional)<select id="pj-orch-model"></select></label>
              <div><button type="submit">Save orchestrator</button></div>
            </div>
            <div class="small" style="margin-top:6px">The orchestrator plans the project and delegates tasks to lower-effort worker agents. FreeBuff is the default and picks its most powerful model.</div>
          </form>
        </div>
        <div class="card">
          <h2>Plan the project</h2>
          <form id="pj-plan-form">
            <label class="field">Plan file (optional)<select id="pj-plan-file"><option value="">No plan file — use instructions below</option></select></label>
            <div class="small" style="margin:4px 0 8px">Plan files come from <code>PLAN.md</code>, files with <code>plan</code> in the name, and <code>plans/*.md</code>. Choose a file to turn its checklist into tasks.</div>
            <label class="field">Instructions for the orchestrator<textarea id="pj-goal" placeholder="Describe what you want the project to become..."></textarea></label>
            <div class="inline-form"><button class="primary" type="submit" id="pj-plan-btn">Plan &amp; delegate</button><span class="small" id="pj-plan-msg"></span></div>
            <div class="small" style="margin-top:6px">The orchestrator writes a detailed plan document and an ordered task list. Nothing runs yet: review the plan, edit the document or tasks, or ask the AI to revise the plan, then press Approve plan &amp; start. The task dependency tree shows which tasks must finish before others. The orchestrator plans the work as a swarm: many small, independent tasks run in parallel to finish faster. The target number of parallel agents is set by the swarm range in <a href="#settings">Settings</a> (default 4 to 12). Independent tasks with non-overlapping write paths run in parallel with no task limit. Tasks with the same path wait for each other. A failed task is retried with other providers until 3 different providers have tried it (or all available providers if fewer than 3 are ready); each retry continues the previous attempt with its context instead of redoing the work. A task that does not finish within its time limit (one hour by default, set in <a href="#settings">Settings</a>) restarts automatically on the next agent and keeps the prior agent's context and progress. The plan and every task have strict requirements and tests. Task tests run in the project folder after the worker finishes; plan tests run after all tasks succeed. If a task fails its tests, it restarts from scratch. If it fails its tests 3 times in a row, the task and the tasks it depends on restart from scratch. Provider failures do not count as test failures. If all fail, the plan stops with a fatal project error and its dependents are skipped.</div>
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
          <div class="small" style="margin-bottom:8px">The orchestrator delegates tasks to these agents. Agents are added automatically for each task role that has no worker yet; you can also add, override, or remove agents here.</div>
          <form id="pj-agent-form">
            <div class="form-grid">
              <label class="field">Agent name<input id="pj-agent-name" placeholder="worker-1" required></label>
              <label class="field">Agent<select id="pj-agent-type"><option value="freehive">freehive (provider)</option><option value="freebuff-tui">freebuff-tui (Freebuff TUI)</option><option value="omp">omp (CLI/TUI)</option><option value="amp">amp (Amp CLI)</option><option value="interpreter">interpreter (Open Interpreter)</option></select></label>
              <label class="field">Role<select id="pj-agent-role"></select></label>
              <label class="field">Provider (freehive)<select id="pj-agent-provider"></select></label>
              <label class="field">Model (freehive / omp)<select id="pj-agent-model"></select></label>
              <div><button class="primary" type="submit">Add agent</button></div>
            </div>
          </form>
          <div id="pj-agents"></div>
        </div>
      </div>
    </div>
    <div class="card" id="pj-activity-card">
      <div class="bar" style="margin:0 0 4px"><h2 style="margin:0">Live agent internals</h2><span class="small" id="pj-activity-summary"></span></div>
      <div class="small" style="margin-bottom:8px">Current inputs, outputs, tool calls and verification for the orchestrator and each working project agent. Updates automatically with this page.</div>
      <div id="pj-agent-activity"></div>
    </div>`;
  $('#pj-orch-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = {
      orchestrator: $('#pj-orch').value || 'freebuff',
      model: $('#pj-orch-model').value,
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
    const planPath = $('#pj-plan-file').value;
    if (!goal && !planPath) { toast('Enter instructions or choose a plan file', 'bad'); return; }
    const btn = $('#pj-plan-btn');
    const msg = $('#pj-plan-msg');
    if (btn) btn.disabled = true;
    if (msg) msg.textContent = 'Starting…';
    const body = {};
    if (goal) body.goal = goal;
    if (planPath) body.plan_path = planPath;
    try {
      await api('/api/projects/' + encodeURIComponent(name) + '/plan', { method: 'POST', body });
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
      if ($('#pj-agent-provider').value) body.provider = $('#pj-agent-provider').value;
      if ($('#pj-agent-model').value) body.model = $('#pj-agent-model').value;
    } else if (agentType === 'omp' && $('#pj-agent-model').value) {
      body.model = $('#pj-agent-model').value;
    }
    try {
      await api('/api/projects/' + encodeURIComponent(name) + '/agents', { method: 'POST', body });
      $('#pj-agent-name').value = '';
      toast('Added project agent ' + agentName);
      if (S.currentRefresh) await S.currentRefresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  const setProjectOrchestrator = (aid) => {
    const orchSel = $('#pj-orch');
    if (orchSel && Array.from(orchSel.options).some((o) => o.value === aid)) orchSel.value = aid;
    fillModelSelect($('#pj-orch-model'), S.ai || {}, aid, { preferCurrent: false, selected: '', emptyLabel: 'Most powerful default', includeAgents: true });
  };
  $('#pj-orch').addEventListener('change', () => {
    fillModelSelect($('#pj-orch-model'), S.ai || {}, $('#pj-orch').value || 'freebuff', { preferCurrent: false, selected: '', emptyLabel: 'Most powerful default', includeAgents: true });
  });
  $('#pj-orch-model').addEventListener('change', () => {
    const aid = modelSelectAgentId($('#pj-orch-model'));
    if (aid) setProjectOrchestrator(aid);
  });
  function syncPjAgentSelects(resetModel) {
    const ai = S.ai || {};
    const type = ($('#pj-agent-type') || {}).value || 'freehive';
    const providerSel = $('#pj-agent-provider');
    const modelSel = $('#pj-agent-model');
    if (providerSel) {
      if (type === 'freehive') {
        providerSel.disabled = false;
        fillProviderSelect(providerSel, ai, '', { preferCurrent: true });
      } else {
        disableSelect(providerSel, 'Not used with ' + type);
      }
    }
    if (modelSel) {
      if (type === 'freehive') {
        fillModelSelect(modelSel, ai, providerSel ? providerSel.value : '', { preferCurrent: !resetModel, selected: '', emptyLabel: 'Provider default', includeAgents: true });
      } else if (type === 'omp') {
        fillModelSelect(modelSel, ai, 'omp', { preferCurrent: !resetModel, selected: '', emptyLabel: 'omp default', includeAgents: true });
      } else {
        disableSelect(modelSel, 'Not used with ' + type);
      }
    }
  }
  $('#pj-agent-type').addEventListener('change', () => syncPjAgentSelects(true));
  $('#pj-agent-model').addEventListener('change', () => {
    const aid = modelSelectAgentId($('#pj-agent-model'));
    if (!aid) return;
    const typeSel = $('#pj-agent-type');
    if (typeSel && Array.from(typeSel.options).some((o) => o.value === aid)) typeSel.value = aid;
    syncPjAgentSelects(true);
  });
  $('#pj-agent-provider').addEventListener('change', () => {
    fillModelSelect($('#pj-agent-model'), S.ai || {}, $('#pj-agent-provider').value, { preferCurrent: false, selected: '', emptyLabel: 'Provider default', includeAgents: true });
  });
  async function refresh() {
    const [pjData, listData, tuiData, subData, plansData] = await Promise.all([
      api('/api/projects/' + encodeURIComponent(name)),
      api('/api/projects'),
      api('/api/tui'),
      api('/api/subagents'),
      api('/api/projects/' + encodeURIComponent(name) + '/plans'),
    ]);
    if (S.route !== key) return;
    const project = pjData.project || {};
    const plan = project.plan || null;
    const planBusy = !!(plan && (plan.status === 'running' || plan.status === 'planning'));
    setHtml('pj-head', '<div class="bar" style="margin:0"><h2 style="margin:0">' + esc(project.name || name) + '</h2>'
      + (plan ? pill(plan.status || '?') : '<span class="pill">no plan</span>') + '</div>'
      + '<dl class="kv" style="margin-top:8px">'
      + '<dt>Folder</dt><dd class="mono">' + esc(project.directory || '') + '</dd>'
      + '<dt>Description</dt><dd>' + esc(project.description || '-') + '</dd>'
      + '<dt>Orchestrator</dt><dd>' + esc(project.orchestrator || 'freebuff') + (project.model ? '/' + esc(project.model) : '') + '</dd>'
      + '<dt>Created</dt><dd>' + esc(fmtTime(project.created_at)) + '</dd></dl>');
    fillOrchestratorSelect($('#pj-orch'), listData.orchestrators || [], project.orchestrator || 'freebuff');
    applyAiOptions((ai) => {
      if (S.route !== key) return;
      fillModelSelect($('#pj-orch-model'), ai, ($('#pj-orch') || {}).value || project.orchestrator || 'freebuff', { preferCurrent: true, selected: project.model || '', emptyLabel: 'Most powerful default', includeAgents: true });
      syncPjAgentSelects(false);
    }, key);
    const planBtn = $('#pj-plan-btn');
    if (planBtn) {
      planBtn.disabled = planBusy;
      planBtn.textContent = plan && plan.status === 'planning' ? 'Planning…' : 'Plan & delegate';
    }
    const planFileSelect = $('#pj-plan-file');
    if (planFileSelect) {
      const planFiles = plansData.plans || [];
      const sig = JSON.stringify(planFiles.map((f) => [f.path, f.steps, f.done, f.title]));
      if (planFileSelect.dataset.sig !== sig) {
        const keep = planFileSelect.value;
        planFileSelect.innerHTML = '<option value="">No plan file — use instructions below</option>'
          + planFiles.map((f) => {
            const progress = f.steps ? ' (' + f.done + '/' + f.steps + ' steps)' : '';
            return '<option value="' + esc(f.path) + '">' + esc(f.path + progress) + '</option>';
          }).join('');
        planFileSelect.dataset.sig = sig;
        if (keep && Array.from(planFileSelect.options).some((o) => o.value === keep)) planFileSelect.value = keep;
      }
    }
    const pjPlanEl = $('#pj-plan');
    const activeEl = document.activeElement;
    const planFocus = pjPlanEl && activeEl && pjPlanEl.contains(activeEl) && ['INPUT', 'TEXTAREA', 'SELECT'].includes(activeEl.tagName);
    const planEditing = pjPlanEl && (S.planDirty || planFocus);
    if (!planEditing) setHtml('pj-plan', planStatusHtml(plan, name));
    const agents = project.agents || [];
    setHtml('pj-agents', agents.length
      ? '<div class="list" style="margin-top:10px">' + agents.map((a) =>
          '<div class="item"><div class="title"><strong>' + esc(a.name) + '</strong>' + pill(a.agent || 'freehive')
          + (a.role ? '<span class="chip">' + esc(a.role) + '</span>' : '')
          + '<span class="right"><button type="button" class="danger" style="padding:1px 5px" onclick="removeProjectAgent(\'' + esc(name) + '\', \'' + esc(a.name) + '\')">Remove</button></span></div>'
          + '<div class="meta mono">' + esc(((a.provider || '') + (a.model ? '/' + a.model : '')) || 'default provider') + '</div></div>').join('')
        + '</div>'
      : emptyRow('No project agents yet. They are added automatically when a plan needs them.'));
    const actData = project.agent_activity || {};
    const actEl = $('#pj-agent-activity');
    if (actEl) {
      const actSig = JSON.stringify(actData.entries || []);
      if (actEl.dataset.sig !== actSig) {
        actEl.innerHTML = agentActivityHtml(actData);
        actEl.dataset.sig = actSig;
      }
    }
    const actSummary = $('#pj-activity-summary');
    if (actSummary) actSummary.textContent = (actData.working || 0) + ' working · updated ' + fmtTime(actData.generated_at);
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

async function renderHive3d(key) {
  const project = key.includes('/') ? decodeURIComponent(key.slice(key.indexOf('/') + 1)) : '';
  const src = '/hive3d/' + (project ? '?project=' + encodeURIComponent(project) : '');
  $('#main').innerHTML = `
    <div class="card tight" style="margin-bottom:10px">
      <div class="bar" style="margin:0">
        <h2 style="margin:0">Hive 3D</h2>
        <span class="small">Each project agent is a worker in the place that matches its state: Workshop (working), Waiting Lounge (pending), Repair Bay (failed), Completion Garden (done), Standby Dock (idle). Press <strong>Explore</strong> to walk around, <strong>Map</strong> for all areas, and talk to agents with <strong>E</strong>.</span>
        <span class="right"><a class="btn" href="${esc(src)}" target="_blank" rel="noopener">Open in new tab</a></span>
      </div>
    </div>
    <iframe id="hive3d-frame" title="Hive 3D project view" src="${esc(src)}" allow="fullscreen; pointer-lock" allowfullscreen style="width:100%;height:calc(100vh - 220px);min-height:520px;border:1px solid var(--line);border-radius:12px;background:#070b11"></iframe>`;
  S.currentRefresh = async () => {
    const frame = document.getElementById('hive3d-frame');
    if (frame) frame.src = frame.src;
    return true;
  };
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
          <label class="field">Provider (freehive)<select id="ag-provider"></select></label>
          <label class="field">Model (freehive / omp)<select id="ag-model"></select></label>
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
            <label class="field">Provider (optional)<select id="ag-run-provider"></select></label>
            <label class="field">Model (optional)<select id="ag-run-model"></select></label>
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
      if ($('#ag-provider').value) body.provider = $('#ag-provider').value;
      if ($('#ag-model').value) body.model = $('#ag-model').value;
    } else if (body.agent === 'omp' && $('#ag-model').value) {
      body.model = $('#ag-model').value;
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
    if ($('#ag-run-provider').value) body.provider = $('#ag-run-provider').value;
    if ($('#ag-run-model').value) body.model = $('#ag-run-model').value;
    try {
      const res = await api('/api/runs', { method: 'POST', body });
      $('#ag-run-prompt').value = '';
      toast('Queued ' + res.run_id + ' (' + res.provider + ')');
      await refresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  function syncAgInstanceSelects(resetModel) {
    const ai = S.ai || {};
    const type = ($('#ag-agent') || {}).value || 'freehive';
    const providerSel = $('#ag-provider');
    const modelSel = $('#ag-model');
    if (providerSel) {
      if (type === 'freehive') {
        providerSel.disabled = false;
        fillProviderSelect(providerSel, ai, '', { preferCurrent: true });
      } else {
        disableSelect(providerSel, 'Not used with ' + type);
      }
    }
    if (modelSel) {
      if (type === 'freehive') {
        fillModelSelect(modelSel, ai, providerSel ? providerSel.value : '', { preferCurrent: !resetModel, selected: '', emptyLabel: 'Provider default' });
      } else if (type === 'omp') {
        fillModelSelect(modelSel, ai, 'omp', { preferCurrent: !resetModel, selected: '', emptyLabel: 'omp default' });
      } else {
        disableSelect(modelSel, 'Not used with ' + type);
      }
    }
  }
  $('#ag-agent').addEventListener('change', () => syncAgInstanceSelects(true));
  $('#ag-provider').addEventListener('change', () => {
    fillModelSelect($('#ag-model'), S.ai || {}, $('#ag-provider').value, { preferCurrent: false, selected: '', emptyLabel: 'Provider default' });
  });
  bindProviderModel('ag-run-provider', 'ag-run-model');
  const fillAi = (ai) => {
    if (S.route !== key) return;
    syncAgInstanceSelects(false);
    fillProviderSelect($('#ag-run-provider'), ai, '', {});
    fillModelSelect($('#ag-run-model'), ai, ($('#ag-run-provider') || {}).value || '', { preferCurrent: true });
  };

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
    applyAiOptions(fillAi, key);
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
              <label class="field">Provider (optional)<select id="sd-provider"></select></label>
              <label class="field">Model (optional)<select id="sd-model"></select></label>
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
    if ($('#sd-provider').value) body.provider = $('#sd-provider').value;
    if ($('#sd-model').value) body.model = $('#sd-model').value;
    try {
      const res = await api('/api/sessions/' + encodeURIComponent(sessionId) + '/send', { method: 'POST', body });
      $('#sd-prompt').value = '';
      toast('Queued ' + res.run_id);
      await refresh();
    } catch (err) { if (!err.unauthorized) toast(err.message, 'bad'); }
  });
  $('#sd-provider').addEventListener('change', () => {
    const prov = $('#sd-provider').value;
    const empty = prov ? (prov === 'omp' ? 'omp default' : 'Provider default') : 'Keep session route';
    fillModelSelect($('#sd-model'), S.ai || {}, prov, { preferCurrent: false, selected: '', emptyLabel: empty });
  });
  const fillAi = (ai) => {
    if (S.route !== key) return;
    const prov = ($('#sd-provider') || {}).value || '';
    const empty = prov ? (prov === 'omp' ? 'omp default' : 'Provider default') : 'Keep session route';
    fillProviderSelect($('#sd-provider'), ai, '', { placeholder: 'Keep session route' });
    fillModelSelect($('#sd-model'), ai, prov, { preferCurrent: true, emptyLabel: empty });
  };
  let lastEventsJson = '';
  async function refresh() {
    const data = await api('/api/sessions/' + encodeURIComponent(sessionId));
    if (S.route !== key) return;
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
    if (apprCard) {
      if (pending.length) { apprCard.style.display = ''; setHtml('sd-approvals', '<div class="list">' + pending.map((a) => approvalItem(a)).join('') + '</div>'); }
      else { apprCard.style.display = 'none'; }
    }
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
    applyAiOptions(fillAi, key);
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
      + (data.backend === 'tmux' && data.tmux_session ? '<span class="chip">tmux ' + esc(data.tmux_session) + '</span>' : '<span class="chip">' + esc(data.backend || 'pty') + '</span>')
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

function renderAlwaysAutoApprove(on) {
  const btn = document.getElementById('ap-always-approve');
  if (btn) {
    btn.dataset.on = on ? '1' : '0';
    btn.textContent = 'Always auto-approve: ' + (on ? 'On' : 'Off');
    btn.classList.toggle('primary', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  const state = document.getElementById('ap-always-approve-state');
  if (state) {
    state.textContent = on
      ? 'New and pending approval requests are approved automatically.'
      : 'Approval requests wait for a decision.';
  }
}

async function toggleAlwaysAutoApprove() {
  const btn = document.getElementById('ap-always-approve');
  if (!btn) return;
  const next = btn.dataset.on !== '1';
  btn.disabled = true;
  try {
    const res = await api('/api/settings', { method: 'POST', body: { always_approve: next } });
    const on = !!(res.settings && res.settings.always_approve);
    renderAlwaysAutoApprove(on);
    toast('Always auto-approve ' + (on ? 'on' : 'off'));
    if (S.currentRefresh) await S.currentRefresh();
  } catch (err) {
    if (!err.unauthorized) toast(err.message, 'bad');
  } finally { btn.disabled = false; }
}

async function renderApprovals(key) {
  $('#main').innerHTML = '<div class="card"><div class="bar"><h2 style="margin:0">Pending approvals</h2><span class="small">Decide requests from coding agents.</span></div>'
    + '<div class="inline-form" style="margin-bottom:8px"><button type="button" id="ap-always-approve" aria-pressed="false" onclick="toggleAlwaysAutoApprove()">Always auto-approve: Off</button>'
    + '<span class="small" id="ap-always-approve-state"></span></div>'
    + '<div class="small" style="margin-bottom:10px">This preference is saved in the FreeHive config file and stays on after service restarts. When on, new and pending approval requests are approved automatically.</div>'
    + '<div id="ap-list"></div></div>';
  async function refresh() {
    const data = await api('/api/approvals');
    if (data.always_approve !== undefined) renderAlwaysAutoApprove(!!data.always_approve);
    const approvals = data.approvals || [];
    setHtml('ap-list', approvals.length ? '<div class="list">' + approvals.map((a) => approvalItem(a)).join('') + '</div>' : emptyRow('No pending approvals.'));
    S.currentRefresh = refresh;
  }
  S.currentRefresh = refresh;
  await refresh();
  startPoll(key, refresh, 2000);
}

/* ------------------------------------------------------------------ */
/* Providers & limits                                                 */
/* ------------------------------------------------------------------ */

async function renderProviders(key) {
  $('#main').innerHTML = `
    <div class="bar">
      <label class="small" for="prov-test-mode">Test mode</label>
      <select id="prov-test-mode" title="Simple health checks GET /models only. Full prompt also sends a short prompt to one model.">
        <option value="health">Simple health</option>
        <option value="full">Full prompt</option>
      </select>
      <button onclick="testProviders()">Test all providers</button>
      <button onclick="resetProviders()">Reset all cooldowns</button>
      <button class="primary" onclick="loadLimits(true)">Load full limits (refresh)</button>
      <span class="small" id="prov-msg"></span>
    </div>
    <div id="prov-warnings"></div>
    <div class="card"><h2>Providers &amp; API keys</h2><div class="small" style="margin-bottom:8px">Keys are stored on the server in the local keystore file. They are never sent back to the browser. Use a provider's key page to create or rotate a key. Add named accounts to rotate several free-tier keys for the same provider.</div><div id="prov-list"></div></div>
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
      S.providersById[p.id] = { id: p.id, label: p.label || p.id, kind: p.kind === 'agentic' ? 'agentic' : 'provider', key_url: p.key_url || a.key_url || null, source: a.source !== undefined ? a.source : p.credential_source, accounts: a.accounts || [] };
    });
    (auth.agent_credentials || []).forEach((a) => {
      S.providersById[a.provider] = { id: a.provider, label: a.label || a.provider, kind: 'agent', key_url: a.key_url || null, source: a.source, accounts: a.accounts || [] };
    });
    setHtml('prov-list', providers.length
      ? '<table><thead><tr><th>Provider</th><th>Status</th><th>Credential &amp; API key</th><th>Models</th><th>Roles</th><th>Last error / cooldown</th><th>Rate limit</th><th></th></tr></thead><tbody>'
        + providers.map((p) => {
          const a = authByProvider[p.id] || {};
          const isAgentic = p.kind === 'agentic';
          const source = a.source !== undefined ? a.source : p.credential_source;
          const stored = source === 'keystore';
          const accounts = a.accounts || [];
          const accountCount = a.key_count !== undefined ? Number(a.key_count) : accounts.length;
          const sourceText = isAgentic
            ? 'keyless · agentic provider (no API key needed)'
            : (source
              ? (accountCount > 0 ? accountCount + (accountCount === 1 ? ' key' : ' keys') + ' · ' + source : String(source))
              : (p.keyless ? 'keyless (optional key)' : 'not configured'));
          const keyUrl = p.key_url || a.key_url;
          const accountsHtml = accounts.length
            ? '<div class="small" style="margin-top:4px">' + accounts.map((acct) => {
                const acctName = acct.name || 'default';
                const acctSource = acct.source || 'stored';
                const removable = acctSource === 'keystore';
                const badges = (acctName === 'default' ? ' <span class="chip">default</span>' : '')
                  + (acct.cooldown_until ? ' <span class="small" style="color:var(--warn)">cooling until ' + esc(fmtTime(acct.cooldown_until)) + '</span>' : '');
                const removeBtn = removable
                  ? ' <button type="button" class="danger" style="padding:1px 5px" onclick="removeProviderKey(\'' + esc(p.id) + '\', \'' + esc(acctName) + '\')">Remove</button>'
                  : '';
                return '<div class="mono"><strong>' + esc(acctName) + '</strong> <span class="small">(' + esc(acctSource) + ')</span>' + badges + removeBtn + '</div>';
              }).join('') + '</div>'
            : '';
          const keyActions = isAgentic
            ? '<span class="small">Runs the installed Freebuff TUI. No API key needed.</span>'
            : (keyUrl ? '<a class="small" href="' + esc(keyUrl) + '" target="_blank" rel="noopener">Get key ↗</a> ' : '')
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
          return '<tr><td><strong>' + esc(p.label || p.id) + '</strong><div class="small mono">' + esc(p.id) + ' · ' + esc(p.base_url || (isAgentic ? 'agentic provider' : '')) + '</div>'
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
      const stored = t.source === 'keystore';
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
  if (info.kind === 'agentic') { toast('This provider is keyless and needs no API key', 'warn'); return; }
  const root = $('#modal-root');
  const accounts = info.accounts || [];
  const storedAccounts = accounts.filter((a) => a.source === 'keystore').map((a) => a.name || 'default');
  const stored = info.source === 'keystore';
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
    + '<div class="small" style="margin:8px 0">The key is sent once to the local FreeHive service and stored in the local keystore on the server. It is never shown again or sent back to the browser.</div>'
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
    if (runTest && S.providersById[providerId] && S.providersById[providerId].kind === 'provider') await testProviders(providerId);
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
  const modeSelect = $('#prov-test-mode');
  const mode = modeSelect && modeSelect.value === 'full' ? 'full' : 'health';
  const modeLabel = mode === 'full' ? 'Full prompt' : 'Simple health';
  if (msg) msg.textContent = 'Testing (' + modeLabel.toLowerCase() + ')…';
  try {
    const body = { mode };
    if (provider) body.provider = provider;
    const res = await api('/api/providers/test', { method: 'POST', body });
    if (msg) msg.textContent = res.ok ? 'All tested providers passed the ' + modeLabel.toLowerCase() + ' test.' : 'One or more providers failed the ' + modeLabel.toLowerCase() + ' test.';
    toast(res.ok ? modeLabel + ' provider test passed' : modeLabel + ' provider test failed', res.ok ? '' : 'bad');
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
      <h2>Notifications</h2>
      <div class="small">These notification preferences are saved in this browser. The bell in the header keeps recent notifications and links to their run, session, project, approval or TUI view.</div>
      <div id="st-notif-perm" class="small" style="margin-top:8px"></div>
      <div class="inline-form">
        <button type="button" id="st-notif-enable" onclick="requestBrowserNotificationPermission()">Enable browser notifications</button>
        <button type="button" id="st-notif-test" onclick="testBrowserNotification()">Send test</button>
      </div>
      <div class="spacer"></div>
      <label class="field" style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="st-notif-browser"> Browser notifications when a request finishes or needs attention</label>
      <label class="field" style="flex-direction:row;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" id="st-notif-toast"> In-dashboard pop-up alerts</label>
      <label class="field" style="flex-direction:row;align-items:center;gap:8px;margin-top:6px"><input type="checkbox" id="st-notif-sound"> Notification sound</label>
      <div class="small" style="margin-top:6px">Notifications appear for finished runs (success, failure, cancel or interrupt), approval requests and expirations, finished or failed project plans, TUI session exits and service restarts.</div>
    </div>
    <div class="card">
      <h2>Approvals</h2>
      <div class="small">When always approve is on, new approval requests from coding agents and project tasks are approved automatically. Pending requests are approved when you turn it on.</div>
      <div class="inline-form">
        <button type="button" id="st-always-approve" aria-pressed="false">Always approve: Off</button>
        <span class="small" id="st-always-approve-state"></span>
      </div>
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
          <label class="field">Default provider<select id="st-default-provider" required></select></label>
          <div style="grid-column: span 2; min-width: 220px">
            <label class="field">Provider order (multiple choice)
              <select id="st-provider-order" multiple size="6"></select>
            </label>
            <div class="inline-form" style="margin-top:4px">
              <button type="button" onclick="moveProviderOrder(-1)">Move up</button>
              <button type="button" onclick="moveProviderOrder(1)">Move down</button>
              <span class="small">Select providers in the order to try. Leave all unselected to use the default order.</span>
            </div>
          </div>
          <label class="field">Delegate timeout (seconds)<input id="st-delegate-timeout" type="number" min="1" step="any" required></label>
          <label class="field">Delegate concurrency<input id="st-delegate-concurrency" type="number" min="1" step="1" required></label>
          <label class="field">Swarm minimum agents<input id="st-swarm-min" type="number" min="1" step="1" required></label>
          <label class="field">Swarm maximum agents<input id="st-swarm-max" type="number" min="1" step="1" required></label>
          <label class="field">Task time limit (seconds)<input id="st-task-timeout" type="number" min="1" step="any" required></label>
          <label class="field">Provider timeout (seconds)<input id="st-provider-timeout" type="number" min="1" step="any" required></label>
        </div>
        <h3>Task retries and reviews</h3>
        <div class="form-grid">
          <label class="field">Provider attempts per task<input id="st-task-provider-attempts" type="number" min="1" max="20" step="1" required></label>
          <label class="field">Test failures before full task restart<input id="st-task-test-failures" type="number" min="1" max="20" step="1" required></label>
          <label class="field">Max reviewer restarts per task<input id="st-review-max-restarts" type="number" min="1" max="20" step="1" required></label>
        </div>
        <div class="small" style="margin-top:4px">Provider attempts is the number of different providers tried when a task fails. Test failures is the number of failed test runs in a row before the task and its dependencies restart from scratch. Max reviewer restarts limits automatic restarts from review-agent feedback.</div>
        <h3>Web dashboard</h3>
        <div class="form-grid">
          <label class="field">Web host<input id="st-web-host" placeholder="127.0.0.1" required></label>
          <label class="field">Web port<input id="st-web-port" type="number" min="0" max="65535" step="1" required></label>
        </div>
        <div class="small" style="margin-top:4px">Host and port changes apply after a service restart. Port 0 lets the system choose a free port.</div>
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
      <div class="inline-form">
        <button type="button" id="st-restart-service" class="danger" onclick="restartService()">Restart service</button>
        <span class="small" id="st-restart-msg"></span>
      </div>
      <div class="small" style="margin-top:6px">The backend is read-only here. Change it in the config file, then click Restart service. Active runs become interrupted.</div>
    </div>`;

  function fillSettings(data, aiOpts) {
    const s = data.settings || {};
    const cache = aiOpts || S.ai || {};
    const providers = aiProviderList(cache, { includeDisabled: true });
    const provSel = document.getElementById('st-default-provider');
    if (provSel) {
      const provItems = [{ value: 'auto', label: 'auto (automatic order)' }].concat(providers.map((p) => ({
        value: p.id,
        label: (p.label || p.id) + ' (' + p.id + ')' + (p.status && p.status !== 'ready' ? ' — ' + p.status : ''),
      })));
      fillSelect(provSel, provItems, s.default_provider || 'auto', { placeholder: null, preferSelected: true });
    }
    const orderSel = document.getElementById('st-provider-order');
    if (orderSel) renderProviderOrderSelect(orderSel, providers, s.provider_order || []);
    const setVal = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.value = value === null || value === undefined ? '' : String(value);
    };
    setVal('st-projects-root', s.projects_root || '');
    setVal('st-max-concurrent', s.max_concurrent);
    setVal('st-run-timeout', s.run_timeout);
    setVal('st-approval-timeout', s.approval_timeout);
    setVal('st-delegate-timeout', s.delegate_timeout);
    setVal('st-delegate-concurrency', s.delegate_concurrency);
    setVal('st-swarm-min', s.swarm_min_agents);
    setVal('st-swarm-max', s.swarm_max_agents);
    setVal('st-task-timeout', s.project_task_timeout);
    setVal('st-task-provider-attempts', s.project_task_provider_attempts);
    setVal('st-task-test-failures', s.project_task_test_failure_limit);
    setVal('st-review-max-restarts', s.review_max_restarts);
    setVal('st-provider-timeout', s.provider_timeout);
    setVal('st-web-host', s.web_host);
    setVal('st-web-port', s.web_port);
    const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
    const always = !!s.always_approve;
    const alwaysBtn = document.getElementById('st-always-approve');
    if (alwaysBtn) {
      alwaysBtn.dataset.on = always ? '1' : '0';
      alwaysBtn.textContent = 'Always approve: ' + (always ? 'On' : 'Off');
      alwaysBtn.classList.toggle('primary', always);
      alwaysBtn.setAttribute('aria-pressed', always ? 'true' : 'false');
    }
    setText('st-always-approve-state', always ? 'All new approval requests are approved automatically.' : 'Approval requests wait for a decision.');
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
    const orderSel = $('#st-provider-order');
    const providerOrder = orderSel ? Array.from(orderSel.options).filter((o) => o.selected).map((o) => o.value) : [];
    const body = {
      projects_root: $('#st-projects-root').value.trim(),
      max_concurrent: num('#st-max-concurrent'),
      run_timeout: num('#st-run-timeout'),
      approval_timeout: num('#st-approval-timeout'),
      default_provider: $('#st-default-provider').value || 'auto',
      provider_order: providerOrder,
      delegate_timeout: num('#st-delegate-timeout'),
      delegate_concurrency: num('#st-delegate-concurrency'),
      swarm_min_agents: num('#st-swarm-min'),
      swarm_max_agents: num('#st-swarm-max'),
      project_task_timeout: num('#st-task-timeout'),
      project_task_provider_attempts: num('#st-task-provider-attempts'),
      project_task_test_failure_limit: num('#st-task-test-failures'),
      review_max_restarts: num('#st-review-max-restarts'),
      provider_timeout: num('#st-provider-timeout'),
      web_host: $('#st-web-host').value.trim(),
      web_port: num('#st-web-port'),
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

  const alwaysBtn = $('#st-always-approve');
  if (alwaysBtn) alwaysBtn.addEventListener('click', async () => {
    const next = alwaysBtn.dataset.on !== '1';
    alwaysBtn.disabled = true;
    try {
      const res = await api('/api/settings', { method: 'POST', body: { always_approve: next } });
      fillSettings(res);
      toast('Always approve ' + (next ? 'on' : 'off'));
    } catch (err) {
      if (!err.unauthorized) toast(err.message, 'bad');
    } finally { alwaysBtn.disabled = false; }
  });

  function fillNotifSettings() {
    const setChecked = (id, value) => { const el = document.getElementById(id); if (el) el.checked = !!value; };
    setChecked('st-notif-browser', S.notifPrefs.browser);
    setChecked('st-notif-toast', S.notifPrefs.toast);
    setChecked('st-notif-sound', S.notifPrefs.sound);
    updateNotifPermissionUI();
  }
  const bindNotifToggle = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', async () => {
      S.notifPrefs[key] = !!el.checked;
      saveNotifPrefs();
      if (key === 'browser' && el.checked && 'Notification' in window && Notification.permission === 'default') {
        await requestBrowserNotificationPermission();
      }
      fillNotifSettings();
    });
  };
  bindNotifToggle('st-notif-browser', 'browser');
  bindNotifToggle('st-notif-toast', 'toast');
  bindNotifToggle('st-notif-sound', 'sound');
  fillNotifSettings();

  async function refresh() {
    const [data, ai] = await Promise.all([
      api('/api/settings'),
      loadAiOptions().catch((e) => { if (e && e.unauthorized) throw e; return null; }),
    ]);
    fillSettings(data, ai || S.ai || {});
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
  startNotificationPolling();
})();
</script>
</body>
</html>
"""
