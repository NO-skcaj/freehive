// follow.js — "auto-follow" mode for the Plans tab: watch one agent session and
// auto-run the next step when it prints an unmistakable "Next: Step N" line.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import * as tmux from './tmux.js';
import { markInput, recentInput } from './input.js';

const FILE = path.join(ROOT, 'data', 'follow.json');
const MAX_EVENTS = 20;
const MIN_BUSY_TICKS = 2; // ~6s of real work before a repeated step may be retried

const DEFAULTS = {
  session: null,
  enabled: false,
  delaySec: 2,
  sendTemplate: '{step}',
  lastStep: null,
  lastSentAt: null,
  pending: null,
  busyTicks: 0,
  sawBusy: false,
  events: [],
};

function readAll() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch {
    return {};
  }
}

function writeAll(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

function norm(raw = {}) {
  const delay = Number(raw.delaySec);
  return {
    ...DEFAULTS,
    ...raw,
    enabled: !!raw.enabled && !!raw.session,
    delaySec: Number.isFinite(delay) ? Math.min(30, Math.max(0, delay)) : 2,
    sendTemplate: String(raw.sendTemplate ?? DEFAULTS.sendTemplate).slice(0, 120),
    events: Array.isArray(raw.events) ? raw.events.slice(0, MAX_EVENTS) : [],
  };
}

export function get(projectId) {
  const raw = readAll()[String(projectId)];
  return raw ? norm(raw) : { ...DEFAULTS, events: [] };
}

export function all() {
  const out = {};
  for (const [id, raw] of Object.entries(readAll())) out[id] = norm(raw);
  return out;
}

export function save(projectId, patch) {
  const data = readAll();
  const key = String(projectId);
  const next = norm({ ...(data[key] || {}), ...patch });
  next.enabled = next.enabled && !!next.session;
  data[key] = next;
  writeAll(data);
  return next;
}

export function log(projectId, type, text) {
  const st = get(projectId);
  st.events = [{ at: Date.now(), type, text: String(text).slice(0, 200) }, ...st.events].slice(0, MAX_EVENTS);
  return save(projectId, { events: st.events });
}

export function cancel(projectId) {
  const st = save(projectId, { pending: null });
  return log(projectId, 'cancelled', 'Pending step cancelled');
}

/** Strip ANSI, box-drawing chrome and blank lines; return the trailing lines. */
function recentOutputLines(screen, count = 12) {
  const lines = String(screen)
    .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => {
      const t = l.trim();
      if (!t) return false;
      if (/^[─━═—\-_│┃┌┐└┘╭╮╰╯|]+$/.test(t)) return false;
      if (/^[│┃╭╮╰╯┌┐└┘─━]/.test(t) || /[│┃]$/.test(t)) return false;
      if (/Sponsored|Try "explain this repo"|for history|\? for help/i.test(t)) return false;
      return true;
    });
  return lines.slice(-count);
}

/**
 * Look for an explicit next-step directive in the agent's recent output.
 * Requires a real step number (not the literal "Step N" from plan instructions).
 */
export function detectNextStep(screen) {
  const lines = recentOutputLines(screen);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^\s*>?\s*next(?:\s+step)?\s*:\s*step\s+(\d+[a-z]?)\b(.*)$/i);
    if (!m) continue;
    const title = m[2]
      .replace(/\.\s*Say\s+["']next["']\s*\.?\s*$/i, '')
      .replace(/^[\s—–\-:]+/, '')
      .trim()
      .slice(0, 120);
    return { step: m[1], title, line: lines[i].trim() };
  }
  return null;
}

export function isPlanComplete(screen) {
  return recentOutputLines(screen, 8).some((l) => /^>?\s*Plan complete\./i.test(l.trim()));
}

function commandFor(st, step) {
  const tpl = st.sendTemplate || DEFAULTS.sendTemplate;
  const text = /\{step\}/i.test(tpl)
    ? tpl.replace(/\{step\}/gi, `Step ${step}`)
    : /\{n\}/i.test(tpl)
      ? tpl.replace(/\{n\}/gi, step)
      : tpl;
  return text.trim() || `Step ${step}`;
}

/** Send the detected next step immediately (used by the countdown and "Send now"). */
export async function sendPending(projectId) {
  const st = get(projectId);
  if (!st.enabled || !st.pending || !st.session) throw new Error('no pending step');
  const text = commandFor(st, st.pending.step);
  markInput(st.session);
  await tmux.sendText(st.session, text);
  await tmux.sendKey(st.session, 'Enter');
  save(projectId, {
    lastStep: st.pending.step,
    lastSentAt: Date.now(),
    pending: null,
    sawBusy: false,
    busyTicks: 0,
  });
  return log(projectId, 'sent', `Sent "${text}"`);
}

/** Called by the 3s background tick with the current session list. */
export async function check(sessions) {
  const states = all();
  for (const [projectId, st] of Object.entries(states)) {
    if (!st.enabled || !st.session) continue;
    const s = (sessions || []).find((x) => x.name === st.session);
    if (!s || s.dead || s.foreign || s.activity === 'exited') {
      save(projectId, { enabled: false, pending: null });
      log(projectId, 'stopped', `Session ${st.session} is no longer available`);
      continue;
    }

    if (s.activity === 'busy') {
      if (st.pending) {
        save(projectId, { pending: null });
        log(projectId, 'cancelled', 'Agent started working before the pause ended');
      }
      const ticks = st.busyTicks + 1;
      if (ticks >= MIN_BUSY_TICKS && !st.sawBusy) {
        save(projectId, { busyTicks: ticks, sawBusy: true });
      } else if (ticks !== st.busyTicks) {
        save(projectId, { busyTicks: ticks });
      }
      continue;
    }

    if (recentInput(s.name)) continue;
    let screen = '';
    try {
      screen = await tmux.capture(s.name, 40);
    } catch {
      continue;
    }

    if (isPlanComplete(screen) && !st.pending) {
      if (st.enabled) {
        save(projectId, { enabled: false, pending: null });
        log(projectId, 'stopped', 'Plan complete — tracking stopped');
      }
      continue;
    }

    const found = detectNextStep(screen);
    if (!found) {
      if (st.pending) {
        save(projectId, { pending: null });
        log(projectId, 'cancelled', 'Next-step line disappeared before sending');
      }
      continue;
    }

    // Already sent for this step and the agent hasn't done real work since.
    if (st.lastStep === found.step && !st.sawBusy) {
      if (st.pending) save(projectId, { pending: null });
      continue;
    }

    const now = Date.now();
    const delayMs = st.delaySec * 1000;
    if (!st.pending || st.pending.step !== found.step || st.pending.forBusy !== st.sawBusy) {
      const pending = { step: found.step, title: found.title, at: now, fireAt: now + delayMs, forBusy: st.sawBusy };
      save(projectId, { pending });
      log(projectId, 'detected', `Saw "Next: Step ${found.step}"${found.title ? ` — ${found.title}` : ''}`);
      continue;
    }

    if (now < st.pending.fireAt) continue;

    try {
      await sendPending(projectId);
    } catch (e) {
      save(projectId, { pending: null });
      log(projectId, 'error', `Could not send: ${String(e.message || e).slice(0, 140)}`);
    }
  }
}
