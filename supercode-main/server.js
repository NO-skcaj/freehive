// server.js — SuperCode: a local web manager for AI coding agents in tmux.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import net from 'node:net';
import https from 'node:https';
import { WebSocketServer } from 'ws';
import { execFile } from 'node:child_process';

import * as cfg from './src/config.js';
import * as tmux from './src/tmux.js';
import * as agents from './src/agents.js';
import * as files from './src/files.js';
import * as issues from './src/issues.js';
import * as plans from './src/plans.js';
import * as notify from './src/notify.js';
import * as orch from './src/orchestrator.js';
import * as planner from './src/planner.js';
import * as metrics from './src/metrics.js';
import * as follow from './src/follow.js';
import * as queue from './src/queue.js';
import * as usage from './scripts/usage.js';
import { attach } from './src/ptyws.js';
import { markInput, recentInput } from './src/input.js';
import { cleanDictation } from './src/dictate.js';

const HOST = process.env.HOST || '127.0.0.1';
const PORT = Number(process.env.PORT || 7777);
const PUBLIC = path.join(cfg.ROOT, 'public');
const VENDOR = {
  '/vendor/xterm.js': 'node_modules/@xterm/xterm/lib/xterm.js',
  '/vendor/xterm.css': 'node_modules/@xterm/xterm/css/xterm.css',
  '/vendor/addon-fit.js': 'node_modules/@xterm/addon-fit/lib/addon-fit.js',
};

// Only when you deliberately bind off-loopback does a token get required.
const TOKEN = HOST === '127.0.0.1' || HOST === 'localhost' ? null : crypto.randomBytes(16).toString('hex');

cfg.load();

/* ---------- helpers ---------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function json(res, code, body) {
  const buf = Buffer.from(JSON.stringify(body));
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': buf.length });
  res.end(buf);
}

function body(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 2 * 1024 * 1024) reject(new Error('body too large'));
      else chunks.push(c);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8');
      if (!text) return resolve({});
      try {
        resolve(JSON.parse(text));
      } catch {
        reject(new Error('invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function serveFile(res, file, mime) {
  fs.readFile(file, (err, buf) => {
    if (err) return json(res, 404, { error: 'not found' });
    res.writeHead(200, { 'content-type': mime, 'content-length': buf.length, 'cache-control': 'no-store' });
    res.end(buf);
  });
}

function requireProject(id) {
  const p = cfg.get(id);
  if (!p) throw new Error(`no such project: ${id}`);
  return p;
}

/* ---------- host stats ---------- */

let lastCpuSample = null;
let systemStatsCache = null;

function cpuSample() {
  const cpus = os.cpus() || [];
  let idle = 0;
  let total = 0;
  for (const c of cpus) {
    const t = c.times || {};
    idle += Number(t.idle) || 0;
    total += (Number(t.user) || 0) + (Number(t.nice) || 0) + (Number(t.sys) || 0) + (Number(t.idle) || 0) + (Number(t.irq) || 0);
  }
  return { idle, total, cpus };
}

function readSwap() {
  try {
    const raw = fs.readFileSync('/proc/meminfo', 'utf8');
    const get = (key) => {
      const m = raw.match(new RegExp('^' + key + ':\\s+(\\d+)', 'm'));
      return m ? Number(m[1]) * 1024 : 0;
    };
    const total = get('SwapTotal');
    const free = get('SwapFree');
    return { total, free, used: Math.max(0, total - free) };
  } catch {
    return { total: 0, free: 0, used: 0 };
  }
}

function readDisk(diskPath) {
  try {
    const st = fs.statfsSync(diskPath);
    const total = st.blocks * st.bsize;
    const free = st.bfree * st.bsize;
    const available = st.bavail * st.bsize;
    const used = Math.max(0, total - free);
    return {
      path: diskPath,
      total,
      used,
      free,
      available,
      percent: total > 0 ? Math.round((used / total) * 1000) / 10 : null,
    };
  } catch {
    return null;
  }
}

function readDisks() {
  const paths = ['/'];
  if (fs.existsSync('/media')) paths.push('/media');
  return paths.map(readDisk).filter(Boolean);
}

async function getSystemStats() {
  if (systemStatsCache && Date.now() - systemStatsCache.at < 1000) return systemStatsCache.data;

  const first = cpuSample();
  let usagePercent = null;
  if (lastCpuSample) {
    const dTotal = first.total - lastCpuSample.total;
    const dIdle = first.idle - lastCpuSample.idle;
    if (dTotal > 0) usagePercent = Math.round((1 - dIdle / dTotal) * 1000) / 10;
  }
  lastCpuSample = first;

  if (usagePercent === null) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const second = cpuSample();
    const dTotal = second.total - first.total;
    const dIdle = second.idle - first.idle;
    usagePercent = dTotal > 0 ? Math.round((1 - dIdle / dTotal) * 1000) / 10 : 0;
    lastCpuSample = second;
  }

  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const usedMem = Math.max(0, totalMem - freeMem);
  const swap = readSwap();
  const disks = readDisks();
  const disk = disks.find((d) => d.path === '/media') || disks[0] || null;
  const cpus = first.cpus;
  const load = os.loadavg();

  const data = {
    updatedAt: new Date().toISOString(),
    hostname: os.hostname(),
    platform: os.platform(),
    release: os.release(),
    uptimeSec: Math.round(os.uptime()),
    cpu: {
      model: cpus[0] && cpus[0].model ? cpus[0].model.trim() : 'CPU',
      cores: cpus.length,
      usagePercent,
      load1: load[0] || 0,
      load5: load[1] || 0,
      load15: load[2] || 0,
    },
    memory: {
      total: totalMem,
      used: usedMem,
      free: freeMem,
      percent: totalMem > 0 ? Math.round((usedMem / totalMem) * 1000) / 10 : null,
    },
    swap: {
      ...swap,
      percent: swap.total > 0 ? Math.round((swap.used / swap.total) * 1000) / 10 : null,
    },
    disks,
    disk,
  };

  systemStatsCache = { at: Date.now(), data };
  return data;
}

/* ---------- session naming ---------- */

function nameFor(projectId, agentId, n) {
  return `${tmux.PREFIX}${projectId}_${agentId.replace(/_/g, '-')}_${n}`;
}

function parseName(name) {
  if (!name.startsWith(tmux.PREFIX)) return null;
  const parts = name.slice(tmux.PREFIX.length).split('_');
  if (parts.length < 3) return null;
  const n = Number(parts[parts.length - 1]);
  if (!Number.isFinite(n)) return null;
  return { projectId: parts.slice(0, -2).join('_'), agentId: parts[parts.length - 2], n };
}

/* ---------- busy/idle heuristic ---------- */
// tmux tells us a pane died, but not whether the agent is thinking. We compare
// successive capture-pane snapshots: text changed within the last 12s = busy.

const seen = new Map(); // name -> { hash, changedAt }

// Strip spinner glyphs and elapsed timers: TUIs like OMP redraw their status
// line (spinner + ticking "17m"/"30s" timer) every second even while idle, so
// leaving them in makes the screen hash change forever and the agent looks
// busy when it is sitting at the prompt. Real work still changes other lines.
// Some TUIs (e.g. Freebuff) show an explicit "working..." status line while a
// task runs, but the rest of the screen can stay static between timer updates.
// Treat that status line as busy even when the snapshot hash does not change.
const BUSY_STATUS_RE = /^\s*(?:working|running|thinking|waiting)\.\.\.(?:\s|$)/im;

function normalize(screen) {
  return String(screen)
    .replace(/[\u2588\u2589\u258A\u258B\u258C\u258D\u258E\u258F\u2800-\u28FF]/g, '')
    .replace(/\b\d+[smhd](?:\s*\/\s*\d+[smhd])?\b/g, 'TIME')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]+$/gm, '');
}

function noteActivity(name, screen) {
  const hash = crypto.createHash('sha1').update(normalize(screen)).digest('hex');
  const prev = seen.get(name);
  if (!prev) {
    seen.set(name, { hash, changedAt: Date.now() });
  } else if (prev.hash !== hash) {
    // Screen changes right after the user types are just their own echo —
    // absorb the new hash but don't call the agent busy for it.
    const stamped = recentInput(name) ? prev.changedAt : Date.now();
    seen.set(name, { hash, changedAt: stamped });
  }
  return seen.get(name);
}

async function sessionView() {
  const live = await tmux.list();
  const out = [];
  for (const row of live) {
    // Ephemeral planner sessions stay out of the agent lists and metrics.
    if (row.name.startsWith(tmux.PREFIX + 'planner_')) continue;
    if (!row.ours) {
      out.push({ ...row, foreign: true });
      continue;
    }
    const parsed = parseName(row.name) || {};
    const project = parsed.projectId ? cfg.get(parsed.projectId) : null;
    const agent = parsed.agentId ? agents.get(parsed.agentId) : null;
    let activity = 'idle';
    if (row.dead) activity = 'exited';
    else {
      const screen = await tmux.capture(row.name, 20);
      const a = noteActivity(row.name, screen);
      activity = BUSY_STATUS_RE.test(screen) || Date.now() - a.changedAt < 4000 ? 'busy' : 'idle';
    }
    out.push({
      name: row.name,
      projectId: project ? project.id : null,
      projectName: project ? project.name : null,
      agentId: agent ? agent.id : parsed.agentId || null,
      agentLabel: agent ? agent.label : parsed.agentId || 'unknown',
      attached: row.attached,
      created: row.created,
      activity,
      dead: !!row.dead,
      foreign: false,
    });
  }
  out.sort((a, b) => (b.created || 0) - (a.created || 0));
  return out;
}

/* ---------- orchestration (phase 2: scopes + dependencies) ---------- */

function normScopes(files) {
  const arr = Array.isArray(files) ? files : String(files || '').split(',');
  return arr
    .map((f) => String(f).trim().replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, ''))
    .filter(Boolean);
}

const FILE_MODES = new Set(['none', 'read', 'write']);

function normFileMode(value) {
  const mode = String(value || '').trim().toLowerCase();
  if (mode === 'none' || mode === 'no-files' || mode === 'no_files' || mode === 'nofiles') return 'none';
  if (mode === 'read' || mode === 'read-only' || mode === 'readonly' || mode === 'reference' || mode === 'ref') return 'read';
  if (mode === 'write' || mode === 'modify' || mode === 'edit' || mode === 'rw') return 'write';
  return '';
}

function isTrueFlag(value) {
  return value === true || value === 1 || value === 'true' || value === '1';
}

function firstFileMode(...values) {
  for (const value of values) {
    const mode = normFileMode(value);
    if (mode) return mode;
  }
  return '';
}

/** Normalize new file-intent fields plus legacy files/readOnly payloads. */
function normTaskFiles(x, defaults = {}) {
  let files = normScopes(x.files);
  const noFiles =
    isTrueFlag(x.noFiles) || isTrueFlag(x.no_files) || isTrueFlag(x.noFile) || isTrueFlag(defaults.noFiles);
  const explicitMode = firstFileMode(
    x.fileMode,
    x.fileAccess,
    x.file_access,
    x.access,
    defaults.fileMode
  );
  let fileMode;
  if (noFiles || explicitMode === 'none') fileMode = 'none';
  else if (explicitMode === 'read' || explicitMode === 'write') fileMode = explicitMode;
  else if (isTrueFlag(x.readOnly)) fileMode = files.length ? 'read' : 'none';
  else fileMode = 'write'; // legacy default: writable scope (* when files is empty)
  if (fileMode === 'none') files = [];
  return { files, fileMode, readOnly: fileMode !== 'write' };
}

function taskScopes(t) {
  // Only exclusive write/control tasks claim scopes. No-file and read-only
  // reference tasks are context only: they never lock or block other work.
  const mode = FILE_MODES.has(t.fileMode)
    ? t.fileMode
    : (t.readOnly ? (t.files && t.files.length ? 'read' : 'none') : 'write');
  if (mode !== 'write') return [];
  return t.files && t.files.length ? t.files : ['*'];
}

function scopeOverlap(a, b) {
  if (a === '*' || b === '*') return true;
  return a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
}

function taskOverlap(a, b) {
  for (const x of taskScopes(a)) {
    for (const y of taskScopes(b)) {
      if (scopeOverlap(x, y)) return { a: x, b: y };
    }
  }
  return null;
}

function depRelation(task, targetId, byId, seen = new Set()) {
  for (const id of task.dependsOn || []) {
    if (id === targetId) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    const d = byId.get(id);
    if (d && depRelation(d, targetId, byId, seen)) return true;
  }
  return false;
}

function hasCycle(subtasks, byId) {
  const visiting = new Set();
  const done = new Set();
  const visit = (t) => {
    if (done.has(t.id)) return false;
    if (visiting.has(t.id)) return true;
    visiting.add(t.id);
    for (const id of t.dependsOn || []) {
      const d = byId.get(id);
      if (d && visit(d)) return true;
    }
    visiting.delete(t.id);
    done.add(t.id);
    return false;
  };
  for (const t of subtasks) if (visit(t)) return true;
  return false;
}

function git(cwd, args) {
  return new Promise((resolve, reject) => {
    execFile(
      'git',
      ['-C', cwd, ...args],
      { timeout: 120000, encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error((stderr || err.message || '').trim()));
        resolve({ stdout: stdout || '', stderr: stderr || '' });
      }
    );
  });
}

async function detectGitMode(projectPath) {
  try {
    await git(projectPath, ['rev-parse', '--is-inside-work-tree']);
    const status = (await git(projectPath, ['status', '--porcelain'])).stdout.trim();
    const branch = (await git(projectPath, ['rev-parse', '--abbrev-ref', 'HEAD'])).stdout.trim();
    if (!branch || branch === 'HEAD') {
      return { mode: 'shared', warning: 'detached HEAD — using shared-folder mode' };
    }
    if (status) {
      return { mode: 'shared', warning: 'git working tree is dirty — using shared-folder mode' };
    }
    return { mode: 'worktree', base: branch, warning: null };
  } catch {
    return { mode: 'shared', warning: 'not a git repo — using shared-folder mode' };
  }
}

async function cleanupSubtaskWorktree(project, t) {
  if (t.worktree) {
    try {
      await git(project.path, ['worktree', 'remove', '--force', t.worktree]);
    } catch { /* best effort */ }
  }
  if (t.branch) {
    try {
      await git(project.path, ['branch', '-D', t.branch]);
    } catch { /* best effort */ }
  }
  t.worktree = null;
  t.branch = null;
  t.merged = false;
}

async function mergeSubtask(project, run, t) {
  if (!t.worktree || !t.branch) return true;
  try {
    await git(t.worktree, ['add', '-A']);
    const dirty = (await git(t.worktree, ['status', '--porcelain'])).stdout.trim();
    if (dirty) {
      await git(t.worktree, [
        '-c', 'user.name=SuperCode',
        '-c', 'user.email=supercode@local',
        'commit', '-m', `orchestrator: ${t.title || t.id}`,
      ]);
    }
    const mainDirty = (await git(project.path, ['status', '--porcelain'])).stdout.trim();
    if (mainDirty) {
      t.status = 'conflict';
      t.summary = `repo has uncommitted changes — merge branch ${t.branch} manually`;
      return false;
    }
    await git(project.path, [
      '-c', 'user.name=SuperCode',
      '-c', 'user.email=supercode@local',
      'merge', '--no-edit', t.branch,
    ]);
    t.merged = true;
    try {
      await git(project.path, ['worktree', 'remove', '--force', t.worktree]);
    } catch { /* best effort */ }
    return true;
  } catch (e) {
    try {
      await git(project.path, ['merge', '--abort']);
    } catch { /* no merge in progress */ }
    t.status = 'conflict';
    t.summary = `merge conflict on ${t.branch} — resolve manually (${String(e.message).slice(0, 180)})`;
    return false;
  }
}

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

/** Pick the available agent with the least usage.
 *  A manual choice is kept while it still has usage left; otherwise roll over
 *  to the least-used tool. Active subtasks add a small penalty so parallel
 *  work spreads across tools instead of landing on one. */
async function pickOrchAgent(preferredId = '', activeByAgent = {}) {
  const installed = agents.list().filter((a) => !a.shell && a.available);
  if (!installed.length) return null;
  let rows;
  try {
    rows = metrics.list([]).agents;
    rows = await usage.mergeAgents(rows);
  } catch {
    rows = installed.map((a) => ({ id: a.id }));
  }
  const installedIds = new Set(installed.map((a) => a.id));
  const seen = new Set();
  const ranked = [];
  for (const m of rows || []) {
    if (!m || !installedIds.has(m.id) || seen.has(m.id)) continue;
    seen.add(m.id);
    const st = agentUsageState(m);
    const busy = Number(activeByAgent[m.id]) || 0;
    ranked.push({
      id: m.id,
      i: ranked.length,
      exhausted: st.exhausted,
      score: st.used + busy * 0.15,
    });
  }
  for (const a of installed) {
    if (seen.has(a.id)) continue;
    seen.add(a.id);
    const busy = Number(activeByAgent[a.id]) || 0;
    ranked.push({ id: a.id, i: ranked.length, exhausted: false, score: 1 + busy * 0.15 });
  }
  ranked.sort((x, y) => {
    if (x.exhausted !== y.exhausted) return x.exhausted ? 1 : -1;
    if (x.score !== y.score) return x.score - y.score;
    return x.i - y.i;
  });
  if (preferredId) {
    const pref = ranked.find((r) => r.id === preferredId);
    if (pref && !pref.exhausted) return pref.id;
  }
  const usable = ranked.find((r) => !r.exhausted);
  return usable ? usable.id : null;
}

async function startSubtask(project, run, t) {
  const activeByAgent = {};
  for (const x of run.subtasks || []) {
    if (x === t) continue;
    if ((x.status === 'dispatching' || x.status === 'working') && x.agentId) {
      activeByAgent[x.agentId] = (activeByAgent[x.agentId] || 0) + 1;
    }
  }
  const chosenId = await pickOrchAgent(t.agentManual ? t.agentId : '', activeByAgent);
  if (!chosenId) {
    t.status = 'exited';
    t.summary = 'no agent has usage left';
    return false;
  }
  const agent = agents.get(chosenId);
  if (!agent || !agent.available) {
    t.status = 'exited';
    t.summary = 'agent unavailable';
    return false;
  }
  if (t.agentId !== agent.id) {
    t.agentId = agent.id;
    t.agentLabel = agent.label;
  }
  let cwd = project.path;
  if (run.mode === 'worktree') {
    try {
      const wt = path.join(cfg.ROOT, 'data', 'worktrees', project.id, run.id, t.id);
      fs.mkdirSync(path.dirname(wt), { recursive: true });
      const branch = `sc/${run.id}/${t.id}`;
      await git(project.path, ['worktree', 'add', '-b', branch, wt, run.base || 'HEAD']);
      t.worktree = wt;
      t.branch = branch;
      cwd = wt;
    } catch (e) {
      t.status = 'exited';
      t.summary = `worktree failed: ${String(e.message).slice(0, 180)}`;
      return false;
    }
  }
  const liveNames = (await tmux.list()).map((r) => r.name);
  let n = 1;
  while (liveNames.includes(nameFor(project.id, agent.id, n))) n++;
  const session = nameFor(project.id, agent.id, n);
  await tmux.create(session, cwd, agents.commandFor(agent));
  t.session = session;
  t.agentLabel = agent.label;
  t.status = 'dispatching';
  t.startedAt = Date.now();
  return true;
}

async function resolveOrchRun(project) {
  const run = orch.get(project.id);
  if (!run) return null;
  const sessions = await sessionView();
  const byName = new Map(sessions.map((s) => [s.name, s]));
  let changed = false;

  for (const t of run.subtasks || []) {
    if (!t.session) continue;
    const s = byName.get(t.session);
    if (t.status === 'dispatching') {
      if (!s || s.dead) {
        t.status = 'exited';
        t.summary = 'session ended before the prompt finished';
        changed = true;
      }
      continue;
    }
    if (t.status === 'working') {
      if (!s || s.dead) {
        t.status = 'exited';
        changed = true;
        continue;
      }
      if (s.activity === 'idle' && t.workingAt && Date.now() - t.workingAt > 3500) {
        t.status = 'done';
        t.doneAt = Date.now();
        try {
          t.summary = await notify.summarizeSession(t.session);
        } catch {
          t.summary = '';
        }
        changed = true;
      }
    }
  }

  // Merge finished worktree branches safely back into the base branch.
  if (run.mode === 'worktree') {
    for (const t of run.subtasks || []) {
      if (t.status === 'done' && t.branch && !t.merged) {
        await mergeSubtask(project, run, t);
        changed = true;
      }
    }
  }

  // Start queued subtasks whose dependencies are done and whose scopes are free.
  const started = [];
  if (!run.paused) for (let guard = 0; guard < run.subtasks.length * 2; guard++) {
    const active = run.subtasks.filter((t) => t.status === 'dispatching' || t.status === 'working');
    let didStart = false;
    for (const t of run.subtasks) {
      if (t.status !== 'queued') continue;
      const deps = (t.dependsOn || []).map((id) => run.subtasks.find((x) => x.id === id)).filter(Boolean);
      if (deps.some((d) => d.status === 'exited' || d.status === 'conflict')) {
        t.status = 'exited';
        t.summary = 'a dependency failed';
        changed = true;
        continue;
      }
      if (!deps.every((d) => d.status === 'done')) continue;
      if (active.length >= 4) break;
      if (active.some((a) => taskOverlap(t, a))) continue;
      const ok = await startSubtask(project, run, t);
      changed = true;
      if (ok) {
        active.push(t);
        started.push(t);
        didStart = true;
      }
    }
    if (!didStart) break;
  }

  if (
    run.subtasks.length &&
    run.subtasks.every((t) => ['done', 'exited', 'conflict'].includes(t.status)) &&
    !run.notified
  ) {
    run.notified = true;
    run.completedAt = Date.now();
    changed = true;
    const done = run.subtasks.filter((t) => t.status === 'done').length;
    const failed = run.subtasks.length - done;
    notify
      .send(
        `Orchestrate done · ${project.name}`,
        `${done}/${run.subtasks.length} subtasks done${failed ? ` · ${failed} failed` : ''}`,
        failed ? 'warning' : 'white_check_mark'
      )
      .catch(() => {});
  }

  if (changed) orch.save(project.id, run);
  for (const t of started) typeSubtask(project.id, t.session, t.prompt, t.agentId);
  return run;
}

const TYPING_PROFILES = {
  freepi: { delayMin: 14, delayMax: 42, pauseChance: 0.04 },
  opencode: { delayMin: 20, delayMax: 55, pauseChance: 0.06 },
  freebuff: { delayMin: 18, delayMax: 50, pauseChance: 0.05, newlineKey: 'M-Enter' },
  shell: { delayMin: 14, delayMax: 42, pauseChance: 0.04 },
};
const typingSessions = new Set();

async function handleBootPrompt(session) {
  const deadline = Date.now() + 12000;
  while (Date.now() < deadline) {
    let screen = '';
    try {
      screen = await tmux.capture(session, 15);
    } catch { /* pane still starting */ }
    if (/Continue last session|\[Y\/n\]/i.test(screen)) {
      await tmux.sendKey(session, 'n');
      await new Promise((r) => setTimeout(r, 250));
      const again = await tmux.capture(session, 15).catch(() => '');
      if (/Continue last session|\[Y\/n\]/i.test(again)) await tmux.sendKey(session, 'Enter');
      await new Promise((r) => setTimeout(r, 500));
      return;
    }
    if (/Ask anything|Enter a coding task|Type to steer|for history/i.test(screen)) return;
    await new Promise((r) => setTimeout(r, 300));
  }
}

async function typeSubtask(projectId, session, prompt, agentId) {
  const profile = TYPING_PROFILES[agentId] || {};
  typingSessions.add(session);
  try {
    // Give the agent TUI time to boot before typing.
    await new Promise((r) => setTimeout(r, 1500 + Math.random() * 500));
    await handleBootPrompt(session);
    await tmux.typeHuman(session, prompt, profile);
  } catch (e) {
    typingSessions.delete(session);
    const run = orch.get(projectId);
    if (run) {
      const t = (run.subtasks || []).find((x) => x.session === session);
      if (t) {
        t.status = 'exited';
        t.summary = `typing failed: ${String(e.message || e).slice(0, 160)}`;
        orch.save(projectId, run);
      }
    }
    return;
  }
  typingSessions.delete(session);
  const run = orch.get(projectId);
  if (!run) return;
  const t = (run.subtasks || []).find((x) => x.session === session);
  if (t && t.status === 'dispatching') {
    t.status = 'working';
    t.workingAt = Date.now();
    orch.save(projectId, run);
  }
}

/* ---------- api ---------- */

async function api(req, res, url) {
  const seg = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method.toUpperCase();

  if (seg[1] === 'state' && method === 'GET') {
    return json(res, 200, {
      projects: cfg.list(),
      agents: agents.list(),
      sessions: await sessionView(),
      settings: cfg.settings(),
      tmux: await tmux.available(),
      token: TOKEN || null,
    });
  }

  if (seg[1] === 'agents' && method === 'GET') return json(res, 200, { agents: agents.listAgents() });

  if (seg[1] === 'system-stats' && method === 'GET') return json(res, 200, await getSystemStats());

  if (seg[1] === 'agent-metrics' && method === 'GET') {
    let sessions = [];
    try {
      sessions = await sessionView();
    } catch {
      /* tmux unavailable — still return stored metrics */
    }
    const out = metrics.list(sessions);
    try {
      out.agents = await usage.mergeAgents(out.agents);
      out.updatedAt = new Date().toISOString();
    } catch {
      /* live usage unavailable — keep the stored response shape */
    }
    return json(res, 200, out);
  }

  if (seg[1] === 'settings') {
    if (method === 'GET') return json(res, 200, { settings: cfg.settings() });
    if (method === 'POST' || method === 'PUT') {
      const b = await body(req);
      const patch = {};
      if (b.ntfyUrl !== undefined) patch.ntfyUrl = String(b.ntfyUrl || '').trim();
      if (b.ntfyServer !== undefined) patch.ntfyServer = String(b.ntfyServer || '').trim() || 'https://ntfy.sh';
      if (b.notifyEnabled !== undefined) patch.notifyEnabled = b.notifyEnabled !== false;
      if (b.notifyMinutes !== undefined) {
        const n = Number(b.notifyMinutes);
        patch.notifyMinutes = Number.isFinite(n) && n > 0 ? n : 2;
      }
      return json(res, 200, { settings: cfg.setSettings(patch) });
    }
  }

  if (seg[1] === 'notify' && seg[2] === 'test' && method === 'POST') {
    // Send the exact shape of a real "finished" alert, including its summary.
    const sessions = await sessionView();
    const s = sessions.find((x) => !x.foreign) || null;
    const agent = (s && s.agentLabel) || 'FreePi CLI';
    const project = (s && s.projectName) || (cfg.list()[0] && cfg.list()[0].name) || 'SuperCode';
    const summary = (s && (await notify.summarizeSession(s.name))) || 'Finished — test notification.';
    const r = await notify.send(`Done: ${agent} · ${project}`, summary, 'white_check_mark');
    if (!r.ok) throw new Error(r.error || `ntfy returned ${r.status}`);
    return json(res, 200, r);
  }

  if (seg[1] === 'dictate' && seg[2] === 'cleanup' && method === 'POST') {
    const b = await body(req);
    if (typeof b.text !== 'string') throw new Error('text required');
    return json(res, 200, { text: cleanDictation(b.text.slice(0, 20000)) });
  }

  if (seg[1] === 'projects') {
    if (seg.length === 2 && method === 'GET') return json(res, 200, { projects: cfg.list() });
    if (seg.length === 2 && method === 'POST') {
      const b = await body(req);
      return json(res, 200, { project: cfg.add(b.path) });
    }
    const project = requireProject(seg[2]);

    if (seg.length === 3 && method === 'DELETE') {
      // Close this project's tmux sessions, then just forget the project.
      // Nothing on disk is read, moved or deleted here.
      const killed = [];
      for (const row of await tmux.list()) {
        const parsed = parseName(row.name);
        if (!parsed || parsed.projectId !== project.id) continue;
        try {
          await tmux.kill(row.name);
          killed.push(row.name);
        } catch { /* already gone */ }
        seen.delete(row.name);
      }
      cfg.remove(project.id);
      return json(res, 200, { ok: true, killed, projects: cfg.list(), sessions: await sessionView() });
    }
    if (seg[3] === 'queue') {
      if (seg.length === 4 && method === 'GET') return json(res, 200, { queue: queue.get(project.id) });
      if (seg.length === 4 && method === 'POST') return json(res, 200, { queue: queue.add(project.id, (await body(req)).text) });
      if (seg[4] === 'start' && method === 'POST') return json(res, 200, { queue: queue.setEnabled(project.id, true) });
      if (seg[4] === 'stop' && method === 'POST') return json(res, 200, { queue: queue.setEnabled(project.id, false) });
      if (seg[4] === 'clear' && method === 'POST') return json(res, 200, { queue: queue.clear(project.id) });
      if (seg[4] === 'remove' && method === 'POST') return json(res, 200, { queue: queue.removeItem(project.id, String((await body(req)).id || '')) });
      if (seg[4] === 'move' && method === 'POST') {
        const b = await body(req);
        return json(res, 200, { queue: queue.move(project.id, String(b.id || ''), b.direction === 'down' ? 1 : -1) });
      }
    }
    if (seg[3] === 'issues') {
      if (method === 'GET') return json(res, 200, issues.read(project.path));
      if (method === 'PUT' || method === 'POST') {
        const b = await body(req);
        if (!Array.isArray(b.items)) throw new Error('items array required');
        const raw = issues.write(project.path, b.items);
        return json(res, 200, { ...issues.read(project.path), raw });
      }
    }
    if (seg[3] === 'tree' && method === 'GET') {
      return json(res, 200, { entries: files.tree(project.path, url.searchParams.get('path') || '') });
    }
    if (seg[3] === 'file' && method === 'GET') {
      return json(res, 200, files.read(project.path, url.searchParams.get('path') || ''));
    }
    if (seg[3] === 'plans' && method === 'GET') {
      return json(res, 200, { plans: plans.list(project.path) });
    }
    if (seg[3] === 'follow') {
      if (seg.length === 4 && method === 'GET') {
        return json(res, 200, { follow: follow.get(project.id) });
      }
      if (seg.length === 4 && method === 'POST') {
        const b = await body(req);
        const prev = follow.get(project.id);
        const patch = {};
        if (b.session !== undefined) patch.session = b.session ? String(b.session) : null;
        if (b.enabled !== undefined) patch.enabled = isTrueFlag(b.enabled);
        if (b.delaySec !== undefined) {
          const n = Number(b.delaySec);
          patch.delaySec = Number.isFinite(n) ? n : prev.delaySec;
        }
        if (b.sendTemplate !== undefined) patch.sendTemplate = String(b.sendTemplate || '').trim() || '{step}';
        const next = { ...prev, ...patch };
        if (next.session) {
          const live = (await tmux.list()).find((r) => r.name === next.session && !r.dead);
          if (!live || !next.session.startsWith(tmux.PREFIX)) throw new Error('pick a live agent session');
          const parsed = parseName(next.session);
          if (!parsed || parsed.projectId !== project.id) throw new Error('session belongs to another project');
        }
        if (next.session !== prev.session || (next.enabled && !prev.enabled)) {
          next.pending = null;
          next.lastStep = null;
          next.lastSentAt = null;
          next.sawBusy = false;
          next.busyTicks = 0;
        }
        let st = follow.save(project.id, { ...next, enabled: next.enabled && !!next.session });
        if (st.enabled && !prev.enabled) st = follow.log(project.id, 'started', `Watching ${st.session}`);
        else if (!st.enabled && prev.enabled) st = follow.log(project.id, 'stopped', 'Tracking stopped');
        return json(res, 200, { follow: st });
      }
      if (seg[4] === 'cancel' && method === 'POST') {
        return json(res, 200, { follow: follow.cancel(project.id) });
      }
      if (seg[4] === 'send' && method === 'POST') {
        const st = await follow.sendPending(project.id);
        return json(res, 200, { follow: st });
      }
    }
    if (seg[3] === 'orchestrate') {
      if (seg.length === 4 && method === 'GET') {
        return json(res, 200, { run: await resolveOrchRun(project), history: orch.history(project.id) });
      }
      if (seg.length === 4 && method === 'POST') {
        const b = await body(req);
        const defaults = {
          noFiles: isTrueFlag(b.noFiles) || isTrueFlag(b.no_files),
          fileMode: firstFileMode(b.fileMode, b.fileAccess, b.file_access, b.access),
        };
        const rawSubs = (Array.isArray(b.subtasks) ? b.subtasks : [])
          .map((x) => {
            const intent = normTaskFiles(x, defaults);
            return {
              title: String(x.title || '').trim(),
              prompt: String(x.prompt || '').trim(),
              agentId: String(x.agentId || ''),
              agentManual: !!x.agentManual,
              files: intent.files,
              fileMode: intent.fileMode,
              readOnly: intent.readOnly,
              dependsOn: Array.isArray(x.dependsOn)
                ? x.dependsOn.map((n) => (typeof n === 'number' ? `t${n + 1}` : String(n)))
                : [],
            };
          })
          .filter((x) => x.prompt);
        if (!rawSubs.length) throw new Error('add at least one subtask with a prompt');
        if (rawSubs.length > 8) throw new Error('max 8 subtasks per run');

        for (const sub of rawSubs) {
          const a = agents.get(sub.agentId);
          if (!a) throw new Error(`unknown agent: ${sub.agentId}`);
          if (!a.available) throw new Error(`${a.label} is not installed`);
        }

        const subtasks = rawSubs.map((x, i) => ({
          id: `t${i + 1}`,
          title: x.title || `Subtask ${i + 1}`,
          prompt: x.prompt,
          agentId: x.agentId,
          agentManual: x.agentManual,
          files: x.files,
          fileMode: x.fileMode,
          readOnly: x.readOnly,
          dependsOn: x.dependsOn.filter((id) => /^t\d+$/.test(id) && id !== `t${i + 1}`),
          status: 'queued',
          session: null,
        }));
        const byId = new Map(subtasks.map((t) => [t.id, t]));

        if (hasCycle(subtasks, byId)) throw new Error('dependencies form a cycle');
        for (const t of subtasks) {
          for (const id of t.dependsOn) {
            if (!byId.has(id)) throw new Error(`unknown dependency ${id}`);
          }
        }

        // Overlapping write scopes must be ordered by a dependency.
        for (let i = 0; i < subtasks.length; i++) {
          for (let j = i + 1; j < subtasks.length; j++) {
            const a = subtasks[i];
            const b = subtasks[j];
            const ov = taskOverlap(a, b);
            if (!ov) continue;
            if (!depRelation(a, b.id, byId) && !depRelation(b, a.id, byId)) {
              throw new Error(
                `subtasks ${i + 1} and ${j + 1} overlap on ${ov.a} — add a dependency between them`
              );
            }
          }
        }

        const gitMode = await detectGitMode(project.path);
        const run = {
          id: Date.now().toString(36),
          createdAt: Date.now(),
          mode: gitMode.mode,
          base: gitMode.base || null,
          warning: gitMode.warning || null,
          subtasks,
        };
        orch.archive(project.id);
        orch.save(project.id, run);
        return json(res, 200, { run: await resolveOrchRun(project), history: orch.history(project.id) });
      }
      if (seg[4] === 'plan' && method === 'POST') {
        const b = await body(req);
        let subtasks;
        if (b.planPath !== undefined) {
          const planPath = String(b.planPath || '').trim();
          if (!planPath) throw new Error('plan path required');
          const file = files.read(project.path, planPath);
          if (file.binary) throw new Error('plan file is not text');
          subtasks = await planner.planFromPlan(project.path, file.content || '', planPath);
        } else {
          subtasks = await planner.plan(project.path, b.task);
        }
        return json(res, 200, { subtasks });
      }
      if (seg[4] === 'pause' && method === 'POST') {
        const run = orch.get(project.id);
        if (!run) throw new Error('no active run');
        run.paused = true;
        orch.save(project.id, run);
        return json(res, 200, { run, history: orch.history(project.id) });
      }
      if (seg[4] === 'resume' && method === 'POST') {
        const run = orch.get(project.id);
        if (!run) throw new Error('no active run');
        run.paused = false;
        // Interrupted typing from a server restart: restart those subtasks cleanly.
        for (const t of run.subtasks || []) {
          if (t.status === 'dispatching' && t.session && !typingSessions.has(t.session)) {
            try {
              await tmux.kill(t.session);
            } catch { /* already gone */ }
            await cleanupSubtaskWorktree(project, t);
            t.status = 'queued';
            t.session = null;
            t.summary = '';
          }
        }
        orch.save(project.id, run);
        return json(res, 200, { run: await resolveOrchRun(project), history: orch.history(project.id) });
      }
      if (seg[4] === 'retry' && method === 'POST') {
        const b = await body(req);
        const run = orch.get(project.id);
        if (!run) throw new Error('no active run');
        const t = (run.subtasks || []).find((x) => x.id === b.id);
        if (!t) throw new Error('subtask not found');
        await cleanupSubtaskWorktree(project, t);
        t.status = 'queued';
        t.session = null;
        t.summary = '';
        t.workingAt = null;
        t.doneAt = null;
        t.startedAt = null;
        orch.save(project.id, run);
        return json(res, 200, { run: await resolveOrchRun(project), history: orch.history(project.id) });
      }
      if (seg[4] === 'close-sessions' && method === 'POST') {
        const run = orch.get(project.id);
        const killed = [];
        if (run) {
          for (const t of run.subtasks || []) {
            if (!t.session) continue;
            try {
              await tmux.kill(t.session);
            } catch { /* already gone */ }
            killed.push(t.session);
            if (t.status === 'dispatching' || t.status === 'working') {
              t.status = 'exited';
              t.summary = 'window closed by user';
            }
          }
          orch.save(project.id, run);
        }
        return json(res, 200, { ok: true, killed, run: orch.get(project.id), history: orch.history(project.id) });
      }
      if (seg[4] === 'history' && seg[5] === 'clear' && method === 'POST') {
        const st = orch.clearHistory(project.id);
        return json(res, 200, { ok: true, run: orch.get(project.id), history: st.history });
      }
      if (seg[4] === 'clear' && method === 'POST') {
        const st = orch.clear(project.id);
        return json(res, 200, { ok: true, run: null, history: st.history });
      }
    }
  }

  if (seg[1] === 'sessions') {
    if (seg.length === 2 && method === 'GET') return json(res, 200, { sessions: await sessionView() });

    if (seg.length === 2 && method === 'POST') {
      const b = await body(req);
      const project = requireProject(b.projectId);
      const agent = agents.get(b.agentId);
      if (!agent) throw new Error(`unknown agent: ${b.agentId}`);
      if (!agent.shell && !agent.available) throw new Error(`${agent.label} is not installed (${agent.hint || agent.cmd})`);

      const existing = (await tmux.list()).map((r) => r.name);
      let n = 1;
      while (existing.includes(nameFor(project.id, agent.id, n))) n++;
      const name = nameFor(project.id, agent.id, n);

      await tmux.create(name, project.path, agents.commandFor(agent));
      return json(res, 200, { session: name, sessions: await sessionView() });
    }

    const target = seg[2];
    if (!target || !tmux.NAME_RE.test(target)) throw new Error('bad session name');

    if (seg.length === 3 && method === 'DELETE') {
      await tmux.kill(target);
      seen.delete(target);
      // queue state is per-project now; a dead target session is skipped by
      // pickSession and the saved target is re-resolved on the next tick
      return json(res, 200, { ok: true, sessions: await sessionView() });
    }
    if (seg[3] === 'restart' && method === 'POST') {
      const parsed = parseName(target);
      const project = parsed && cfg.get(parsed.projectId);
      const agent = parsed && agents.get(parsed.agentId);
      if (!project || !agent) throw new Error('cannot restart: session is not managed by SuperCode');
      await tmux.respawn(target, agents.commandFor(agent));
      return json(res, 200, { ok: true, sessions: await sessionView() });
    }
    if (seg[3] === 'screen' && method === 'GET') {
      return json(res, 200, { screen: await tmux.capture(target, 200) });
    }
    if (seg[3] === 'prompt' && method === 'POST') {
      const b = await body(req);
      const text = String(b.text || '').trim();
      if (!text) throw new Error('empty prompt');
      markInput(target);
      await tmux.sendText(target, text);
      if (b.submit !== false) await tmux.sendKey(target, 'Enter');
      return json(res, 200, { ok: true, session: target });
    }
  }

  throw Object.assign(new Error('no such endpoint'), { code: 404 });
}

/* ---------- local preview proxy ---------- */
// Local pages are proxied through preview-<port>.localhost:<this port>. The
// proxy keeps root-relative URLs working and injects a tiny script that reports
// the current address to the parent page and forwards back/forward/reload.

const PREVIEW_HOST_RE = /^(previews?)-(\d{1,5})\.localhost$/i;

function previewProxyTarget(hostHeader) {
  const host = String(hostHeader || '').split(':')[0].toLowerCase();
  const m = host.match(PREVIEW_HOST_RE);
  if (!m) return null;
  const port = Number(m[2]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return { scheme: m[1].toLowerCase() === 'previews' ? 'https' : 'http', port };
}

const PREVIEW_BRIDGE = String.raw`<script data-supercode-preview>
(function () {
  var m = location.hostname.match(/^(previews?)-([0-9]+)\./i);
  if (!m) return;
  var targetPort = m[2];
  var suffix = location.hostname.replace(/^previews?-[0-9]+\./i, '');
  var proxySuffix = suffix + (location.port ? ':' + location.port : '');
  function proxyUrlFor(raw) {
    try {
      var u = new URL(raw, location.href);
      var host = u.hostname.toLowerCase();
      if (host !== 'localhost' && host !== '127.0.0.1' && host !== '::1' && host !== '[::1]') return null;
      var port = u.port || (u.protocol === 'https:' ? '443' : '80');
      if (String(port) !== String(targetPort)) return null;
      var prefix = u.protocol === 'https:' ? 'previews-' : 'preview-';
      return location.protocol + '//' + prefix + port + '.' + proxySuffix + u.pathname + u.search + u.hash;
    } catch (e) { return null; }
  }
  function report() {
    try { parent.postMessage({ source: 'supercode-preview', type: 'url', url: location.href }, '*'); } catch (e) {}
  }
  var push = history.pushState;
  if (push) history.pushState = function () { var r = push.apply(this, arguments); report(); return r; };
  var replace = history.replaceState;
  if (replace) history.replaceState = function () { var r = replace.apply(this, arguments); report(); return r; };
  window.addEventListener('popstate', report);
  window.addEventListener('hashchange', report);
  window.addEventListener('pageshow', report);
  window.addEventListener('load', report);
  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (!d || d.source !== 'supercode-preview-parent') return;
    if (d.type === 'back') history.back();
    else if (d.type === 'forward') history.forward();
    else if (d.type === 'reload') location.reload();
  });
  document.addEventListener('click', function (e) {
    var t = e.target;
    var a = t && t.closest ? t.closest('a[href]') : null;
    if (!a) return;
    if (a.target && a.target !== '_self') return;
    var href = proxyUrlFor(a.href);
    if (!href) return;
    e.preventDefault();
    location.href = href;
  }, true);
  report();
})();
</script>`;

function injectPreviewBridge(html) {
  const lower = html.toLowerCase();
  let idx = lower.lastIndexOf('</body>');
  if (idx === -1) idx = lower.lastIndexOf('</html>');
  if (idx !== -1) return html.slice(0, idx) + PREVIEW_BRIDGE + html.slice(idx);
  return PREVIEW_BRIDGE + html;
}

function previewHostSuffix(requestHost) {
  const host = String(requestHost || '').split(':')[0];
  return host.replace(/^previews?-\d+\./i, '');
}

function rewritePreviewLocation(loc, requestHost) {
  try {
    const u = new URL(loc);
    const h = u.hostname.toLowerCase();
    if (h !== 'localhost' && h !== '127.0.0.1' && h !== '::1' && h !== '[::1]') return loc;
    const port = u.port || (u.protocol === 'https:' ? '443' : '80');
    const prefix = u.protocol === 'https:' ? 'previews' : 'preview';
    const req = String(requestHost || '');
    const proxyPort = req.includes(':') ? req.slice(req.lastIndexOf(':') + 1) : '';
    const host = `${prefix}-${port}.${previewHostSuffix(req)}${proxyPort ? ':' + proxyPort : ''}`;
    return `http://${host}${u.pathname}${u.search}${u.hash}`;
  } catch {
    return loc;
  }
}

function proxyPreview(req, res, target, url) {
  const transport = target.scheme === 'https' ? https : http;
  const headers = { ...req.headers };
  headers.host = `localhost:${target.port}`;
  if (headers.origin) headers.origin = `${target.scheme}://localhost:${target.port}`;
  if (headers.referer) {
    try {
      const ref = new URL(headers.referer);
      if (/^previews?-\d+\./i.test(ref.hostname)) {
        headers.referer = `${target.scheme}://localhost:${target.port}${ref.pathname}${ref.search}`;
      }
    } catch { /* keep original referer */ }
  }
  headers['accept-encoding'] = 'identity';

  const proxyReq = transport.request({
    hostname: '127.0.0.1',
    port: target.port,
    path: url.pathname + url.search,
    method: req.method,
    headers,
    rejectUnauthorized: false,
  }, (proxyRes) => {
    const status = proxyRes.statusCode || 502;
    const out = { ...proxyRes.headers };
    delete out['x-frame-options'];
    delete out['content-security-policy'];
    delete out['content-security-policy-report-only'];
    delete out['transfer-encoding'];
    if (out.location) out.location = rewritePreviewLocation(String(out.location), req.headers.host);
    if (out['set-cookie']) {
      out['set-cookie'] = out['set-cookie'].map((c) => c.replace(/;\s*Domain=[^;]*/gi, ''));
    }
    const ctype = String(out['content-type'] || '').toLowerCase();
    if (ctype.includes('text/html') && req.method !== 'HEAD' && status !== 204 && status !== 304) {
      const chunks = [];
      proxyRes.on('data', (chunk) => chunks.push(chunk));
      proxyRes.on('end', () => {
        const body = injectPreviewBridge(Buffer.concat(chunks).toString('utf8'));
        const buf = Buffer.from(body, 'utf8');
        delete out['content-encoding'];
        out['content-length'] = String(buf.length);
        if (!res.headersSent) res.writeHead(status, out);
        res.end(buf);
      });
      proxyRes.on('error', () => {
        if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
        res.end('Preview error');
      });
      return;
    }
    if (!res.headersSent) res.writeHead(status, out);
    proxyRes.pipe(res);
  });
  proxyReq.setTimeout(30000, () => proxyReq.destroy(new Error('timeout')));
  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'text/html; charset=utf-8' });
      res.end(
        `<!doctype html><meta charset="utf-8"><body style="font-family:system-ui;background:#111;color:#ddd;padding:24px">` +
          `<h2>Cannot reach localhost:${target.port}</h2>` +
          `<p>Start the app's dev server, then reload this preview.</p></body>`
      );
    } else {
      res.end();
    }
  });
  req.pipe(proxyReq);
}

function proxyPreviewUpgrade(req, socket, head, target) {
  if (target.scheme === 'https') {
    socket.destroy();
    return;
  }
  const upstream = net.connect(target.port, '127.0.0.1', () => {
    const headers = { ...req.headers, host: `localhost:${target.port}` };
    if (headers.origin) headers.origin = `http://localhost:${target.port}`;
    let raw = `${req.method} ${req.url} HTTP/${req.httpVersion}\r\n`;
    for (const [k, v] of Object.entries(headers)) {
      if (v === undefined) continue;
      for (const item of Array.isArray(v) ? v : [v]) raw += `${k}: ${item}\r\n`;
    }
    raw += '\r\n';
    upstream.write(raw);
    if (head && head.length) upstream.write(head);
    upstream.pipe(socket);
    socket.pipe(upstream);
  });
  upstream.on('error', () => { try { socket.destroy(); } catch { /* ignore */ } });
  socket.on('error', () => { try { upstream.destroy(); } catch { /* ignore */ } });
}

/* ---------- http server ---------- */

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  try {
    const previewTarget = previewProxyTarget(req.headers.host);
    if (previewTarget) return proxyPreview(req, res, previewTarget, url);

    if (TOKEN && url.searchParams.get('t') !== TOKEN && req.headers['x-sc-token'] !== TOKEN) {
      res.writeHead(401, { 'content-type': 'text/plain' });
      return res.end('SuperCode: token required (?t=...)');
    }

    if (url.pathname.startsWith('/api/')) return await api(req, res, url);

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return serveFile(res, path.join(PUBLIC, 'index.html'), MIME['.html']);
    }
    if (VENDOR[url.pathname]) {
      const mime = MIME[path.extname(VENDOR[url.pathname])] || 'text/plain';
      return serveFile(res, path.join(cfg.ROOT, VENDOR[url.pathname]), mime);
    }
    if (/^\/[A-Za-z0-9_.-]+$/.test(url.pathname)) {
      const f = path.join(PUBLIC, url.pathname.slice(1));
      if (fs.existsSync(f) && fs.statSync(f).isFile()) {
        return serveFile(res, f, MIME[path.extname(f)] || 'application/octet-stream');
      }
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, e.code || 400, { error: e.message || String(e) });
  }
});

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  const previewTarget = previewProxyTarget(req.headers.host);
  if (previewTarget) {
    proxyPreviewUpgrade(req, socket, head, previewTarget);
    return;
  }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (TOKEN && url.searchParams.get('t') !== TOKEN) {
    socket.destroy();
    return;
  }
  const m = url.pathname.match(/^\/ws\/term\/([^/]+)$/);
  if (!m) {
    socket.destroy();
    return;
  }
  const name = decodeURIComponent(m[1]);
  wss.handleUpgrade(req, socket, head, (ws) => attach(ws, name));
});

server.listen(PORT, HOST, async () => {
  const v = await tmux.available();
  console.log(`\n  SuperCode  →  http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}${TOKEN ? `/?t=${TOKEN}` : ''}`);
  console.log(`  tmux: ${v || 'NOT FOUND — terminals will not work'}`);
  const list = agents.list().filter((a) => !a.shell);
  for (const a of list) console.log(`  ${a.available ? '✓' : '·'} ${a.label.padEnd(12)} ${a.available ? a.cmd : `not installed  (${a.hint || a.cmd})`}`);
  if (TOKEN) console.log('\n  ! bound off-loopback: anyone with the token can run code as you.\n');
  console.log('');

  // Background activity monitor so notifications work even with no tab open.
  const tick = async () => {
    try {
      const sessions = await sessionView();
      await notify.check(sessions);
      await follow.check(sessions);
      await queue.check(sessions);
      for (const project of cfg.list()) {
        if (orch.get(project.id)) await resolveOrchRun(project);
      }
    } catch {
      /* tmux briefly unavailable */
    }
  };
  tick();
  setInterval(tick, 3000);
});
