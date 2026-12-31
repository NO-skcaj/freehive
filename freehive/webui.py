"""Single-page web dashboard for FreeHive (served by freehive.web)."""

INDEX_HTML = r"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>FreeHive Dashboard</title>
<link rel="stylesheet" href="/static/app.css">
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
    <button id="notif-btn" class="bell" data-action="toggle-notifications" title="Notifications" aria-label="Notifications">🔔<span id="notif-badge" class="bell-badge" hidden></span></button>
    <span class="pill" id="svc-pill">service: ?</span>
    <button data-action="manual-refresh" title="Refresh this view">Refresh</button>
    <button data-action="logout" title="Sign out of this browser">Sign out</button>
  </div>
</header>
<main class="wrap" id="main"><div class="empty">Loading…</div></main>
<div class="toast" id="toast"></div>
<div class="notif-panel" id="notif-panel" hidden>
  <div class="notif-head">
    <strong>Notifications</strong><span class="small" id="notif-panel-count"></span>
    <span class="right">
      <button type="button" data-action="mark-all-notifications-read">Mark all read</button>
      <button type="button" data-action="clear-notifications">Clear</button>
    </span>
  </div>
  <div class="notif-list" id="notif-list"></div>
  <div class="notif-foot small"><a href="#settings" data-action="hide-notif-panel">Notification settings</a> <span class="muted">·</span> <span id="notif-perm-hint"></span></div>
</div>
<div id="modal-root"></div>
<script src="/static/app.js" defer></script>
</body>
</html>
"""

INDEX_HTML_BYTES = INDEX_HTML.encode("utf-8")
