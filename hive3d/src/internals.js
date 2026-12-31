// Pure helpers that turn real task fields into plain-language activity lines
// for the Workshop computer screens and the computer pop-up. FreeHive's
// project API stores task prompts, files, checks, outputs and verification
// results, but no live model stream. Everything here is derived from those
// stored fields; nothing is invented.

import { ZONE_META } from './model.js';

function text(value) {
  return value === null || value === undefined ? '' : String(value);
}

function clip(value, max) {
  const s = text(value).replace(/\s+/g, ' ').trim();
  if (!s) return '';
  if (s.length <= max) return s;
  return s.slice(0, Math.max(1, max - 1)) + '…';
}

function parseTime(value) {
  const ms = Date.parse(text(value));
  return Number.isFinite(ms) ? ms : null;
}

function joinNames(items, max) {
  const list = Array.isArray(items) ? items.map((item) => clip(item, 42)).filter(Boolean) : [];
  if (!list.length) return '';
  const shown = list.slice(0, max).join(', ');
  return list.length > max ? shown + ' +' + (list.length - max) : shown;
}

export function formatDuration(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n < 0) return '';
  const total = Math.round(n / 1000);
  if (total < 60) return total + 's';
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes < 60) return minutes + 'm ' + seconds + 's';
  const hours = Math.floor(minutes / 60);
  return hours + 'h ' + (minutes % 60) + 'm';
}

export function taskElapsedMs(task, nowMs) {
  if (!task) return 0;
  const direct = Number(task.elapsedMs);
  if (Number.isFinite(direct) && direct > 0) return direct;
  const start = parseTime(task.startedAt);
  if (start === null) return 0;
  const end = parseTime(task.finishedAt);
  const now = Number.isFinite(nowMs) ? nowMs : Date.now();
  return Math.max(0, (end === null ? now : end) - start);
}

export function taskStatusLine(task) {
  if (!task) return 'No task assigned';
  const raw = text(task.rawStatus || 'pending');
  const phase = text(task.phase);
  let line = raw + (raw === 'running' && phase ? ' · ' + phase : '');
  const attempt = Number(task.attempt) || 0;
  if (attempt > 1) line += ' · attempt ' + attempt;
  return line;
}

export function activeFiles(task) {
  if (!task) return [];
  const files = Array.isArray(task.files) ? task.files.map(text).filter(Boolean) : [];
  const changed = Array.isArray(task.changedFilesList)
    ? task.changedFilesList.map(text).filter(Boolean)
    : Array.isArray(task.changedFiles) ? task.changedFiles.map(text).filter(Boolean) : [];
  const out = [];
  for (const item of [...files, ...changed]) {
    if (!out.includes(item)) out.push(item);
  }
  return out;
}

function testItem(item) {
  if (typeof item === 'string') return { name: clip(item, 80), type: 'answer', command: '' };
  if (!item || typeof item !== 'object') return { name: 'Check', type: 'answer', command: '' };
  const command = text(item.command);
  return {
    name: clip(item.name || command || 'Check', 80),
    type: text(item.type || (command ? 'command' : 'answer')),
    command,
  };
}

export function agentActivityLines(worker, nowMs) {
  const w = worker || {};
  const state = text(w.state || 'idle');
  const task = w.primaryTask || null;
  const lines = [];
  if (!task) {
    lines.push(state === 'idle' ? 'No task assigned. Waiting in standby.' : 'No task details yet.');
    return lines;
  }
  const raw = text(task.rawStatus || 'pending');
  const phase = text(task.phase).toLowerCase();
  const title = clip(task.title || task.id || 'task', 52);
  const files = activeFiles(task);
  const changedList = Array.isArray(task.changedFilesList)
    ? task.changedFilesList.map(text).filter(Boolean)
    : Array.isArray(task.changedFiles) ? task.changedFiles.map(text).filter(Boolean) : [];
  const changedCount = changedList.length;
  const checks = Array.isArray(task.tests) ? task.tests : [];
  const deps = Array.isArray(task.dependsOn) ? task.dependsOn.map(text).filter(Boolean) : [];
  const attempt = Number(task.attempt) || 0;
  const retries = Number(task.retries) || 0;

  if (raw === 'running') {
    if (phase === 'verifying') lines.push('Running checks for "' + title + '".');
    else lines.push('Working on "' + title + '".');
    if (files.length) lines.push((phase === 'verifying' ? 'Checking: ' : 'Files: ') + joinNames(files, 3) + '.');
    if (changedCount > 0) lines.push(changedCount + ' file' + (changedCount === 1 ? '' : 's') + ' changed so far.');
    if (checks.length) lines.push(checks.length + ' check' + (checks.length === 1 ? '' : 's') + ' listed for this task.');
    if (attempt > 1 || retries > 0) {
      lines.push(
        'Attempt ' + Math.max(1, attempt) +
        (retries > 0 ? ' · ' + retries + ' retr' + (retries === 1 ? 'y' : 'ies') : '') + '.',
      );
    }
  } else if (raw === 'failed') {
    lines.push('Stopped on "' + title + '".');
    if (task.error) lines.push('Error: ' + clip(task.error, 90));
    if (retries > 0) lines.push(retries + ' retr' + (retries === 1 ? 'y' : 'ies') + ' so far.');
  } else if (raw === 'succeeded') {
    lines.push('Finished "' + title + '".');
    const answer = clip(task.answer, 90);
    if (answer) lines.push('Output: ' + answer);
    else lines.push('The task finished with no written output.');
    if (changedCount > 0) lines.push(changedCount + ' file' + (changedCount === 1 ? '' : 's') + ' changed.');
  } else if (raw === 'pending') {
    lines.push('Queued: "' + title + '".');
    if (deps.length) lines.push('Waits for ' + joinNames(deps, 3) + '.');
    else lines.push('Ready to start when a worker is free.');
  } else if (raw === 'cancelled' || raw === 'interrupted') {
    lines.push('Stopped before finishing "' + title + '".');
    if (task.error) lines.push('Reason: ' + clip(task.error, 90));
  } else if (raw === 'skipped') {
    lines.push('Skipped "' + title + '".');
    if (task.error) lines.push('Reason: ' + clip(task.error, 90));
  } else {
    lines.push('Task "' + title + '" is ' + raw + '.');
  }

  if (deps.length && raw !== 'pending') lines.push('Depends on ' + joinNames(deps, 3) + '.');
  const started = parseTime(task.startedAt);
  if (started !== null) {
    const elapsed = taskElapsedMs(task, nowMs);
    if (raw === 'running') lines.push('Started ' + formatDuration(elapsed) + ' ago.');
    else if (elapsed > 0) lines.push('Took ' + formatDuration(elapsed) + '.');
  }
  return lines.slice(0, 7);
}

export function buildInternals(worker, options) {
  const w = worker || {};
  const opts = options || {};
  const now = Number.isFinite(opts.now) ? opts.now : Date.now();
  const state = text(w.state || 'idle');
  const meta = ZONE_META[state] || ZONE_META.idle;
  const primary = w.primaryTask || null;
  const tasks = Array.isArray(w.tasks) ? w.tasks : [];
  const primaryId = primary ? text(primary.id) : '';
  const others = tasks.filter((item) => {
    if (!item) return false;
    if (primary && (item === primary || (primaryId && text(item.id) === primaryId))) return false;
    return true;
  });
  const elapsed = taskElapsedMs(primary, now);

  return {
    workerId: text(w.id),
    agentName: text(w.name || 'agent'),
    role: text(w.role || 'general'),
    agentType: text(w.agentType || 'freehive'),
    route: text(w.route || ''),
    provider: text(w.provider || ''),
    model: text(w.model || ''),
    state,
    stateLabel: meta.stateLabel,
    color: meta.color,
    hasTask: !!primary,
    task: primary ? {
      id: primaryId,
      title: text(primary.title || primaryId || 'Task'),
      rawStatus: text(primary.rawStatus || 'pending'),
      statusLine: taskStatusLine(primary),
      phase: text(primary.phase),
      role: text(primary.role || ''),
      prompt: text(primary.prompt),
      answer: text(primary.answer),
      error: text(primary.error),
      hint: text(primary.hint),
      files: Array.isArray(primary.files) ? primary.files.map(text).filter(Boolean) : [],
      activeFiles: activeFiles(primary),
      fileMode: text(primary.fileMode),
      readOnly: !!primary.readOnly,
      changedFiles: Array.isArray(primary.changedFilesList)
        ? primary.changedFilesList.map(text).filter(Boolean)
        : [],
      requirements: Array.isArray(primary.requirements) ? primary.requirements.map(text).filter(Boolean) : [],
      tests: Array.isArray(primary.tests) ? primary.tests.map(testItem) : [],
      dependsOn: Array.isArray(primary.dependsOn) ? primary.dependsOn.map(text).filter(Boolean) : [],
      attempt: Number(primary.attempt) || 0,
      retries: Number(primary.retries) || 0,
      reviewFeedback: text(primary.reviewFeedback),
      verification: primary.verification && typeof primary.verification === 'object' ? primary.verification : null,
      startedAt: text(primary.startedAt),
      finishedAt: text(primary.finishedAt),
      elapsedMs: elapsed,
      elapsedLabel: formatDuration(elapsed),
    } : null,
    activity: agentActivityLines(w, now),
    otherTasks: others.map((item) => ({
      id: text(item.id),
      title: text(item.title || item.id || 'Task'),
      rawStatus: text(item.rawStatus || 'pending'),
      status: text(item.status || 'pending'),
    })),
  };
}

export function computerScreenModel(worker, nowMs) {
  const info = buildInternals(worker, { now: nowMs });
  return {
    free: !info.hasTask,
    agentName: info.agentName,
    state: info.state,
    stateLabel: info.stateLabel,
    color: info.color,
    route: info.route,
    taskId: info.task ? info.task.id : '',
    title: info.task ? info.task.title : '',
    statusLine: info.task ? info.task.statusLine : 'open workstation',
    lines: info.hasTask ? info.activity.slice(0, 4) : ['Workstation free.', 'Waiting for a working agent.'],
  };
}
