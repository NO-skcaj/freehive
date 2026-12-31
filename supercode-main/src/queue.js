// queue.js — per-project message queues: send messages one at a time to the
// project's live session, sending the next only once the previous one has
// worked (busy, then idle).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import * as tmux from './tmux.js';
import { markInput, recentInput } from './input.js';

const FILE = path.join(ROOT, 'data', 'queue.json');
const MAX_EVENTS = 20;
const IDLE_TICKS = 3; // ~9s quiet (3s tick) after observed work counts as done
const MAX_WAIT_MS = 60_000; // give up if the agent never picks the message up

const DEFAULTS = { enabled: false, items: [], currentId: null, sawBusy: false, idleTicks: 0, sentAt: null, events: [] };

function readAll() {
  try {
    const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    // Legacy entries were keyed by session name (sc_<project>_...); fold them
    // into project-keyed state, keeping the old session as the target.
    const out = {};
    for (const [key, rawEntry] of Object.entries(raw)) {
      if (!rawEntry || typeof rawEntry !== 'object') continue;
      const m = key.match(/^sc_(.+)_([A-Za-z0-9-]+)_(\d+)$/);
      const projectId = m ? m[1] : key;
      if (!out[projectId]) out[projectId] = rawEntry;
      else if (!out[projectId].items?.length && rawEntry.items?.length) out[projectId] = rawEntry;
    }
    return out;
  } catch {
    return {};
  }
}

function writeAll(data) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(data, null, 2));
}

function norm(raw = {}) {
  return {
    ...DEFAULTS,
    ...raw,
    enabled: !!raw.enabled,
    items: Array.isArray(raw.items) ? raw.items.filter((it) => it && it.id && typeof it.text === 'string') : [],
    currentId: raw.currentId || null,
    sawBusy: !!raw.sawBusy,
    idleTicks: Number(raw.idleTicks) || 0,
    sentAt: raw.sentAt || null,
    events: Array.isArray(raw.events) ? raw.events.slice(0, MAX_EVENTS) : [],
  };
}

export function get(projectId) {
  const raw = readAll()[String(projectId)];
  return raw ? norm(raw) : { ...DEFAULTS, items: [], events: [] };
}

export function all() {
  const out = {};
  for (const [id, raw] of Object.entries(readAll())) out[id] = norm(raw);
  return out;
}

export function save(projectId, patch) {
  const data = readAll();
  const key = String(projectId);
  data[key] = norm({ ...(data[key] || {}), ...patch });
  writeAll(data);
  return data[key];
}

export function remove(projectId) {
  const data = readAll();
  delete data[String(projectId)];
  writeAll(data);
}

export function log(projectId, type, text) {
  const st = get(projectId);
  st.events = [{ at: Date.now(), type, text: String(text).slice(0, 200) }, ...st.events].slice(0, MAX_EVENTS);
  return save(projectId, { events: st.events });
}

export function add(projectId, text) {
  const t = String(text || '').trim();
  if (!t) throw new Error('empty message');
  const st = get(projectId);
  const item = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, text: t.slice(0, 4000), status: 'queued', addedAt: Date.now(), sentAt: null, doneAt: null, error: '' };
  return save(projectId, { items: [...st.items, item] });
}

export function removeItem(projectId, id) {
  const st = get(projectId);
  const item = st.items.find((x) => x.id === id);
  if (!item) throw new Error('message not found');
  if (st.currentId === id) throw new Error('cannot remove the message currently being worked on');
  return save(projectId, { items: st.items.filter((x) => x.id !== id) });
}

export function move(projectId, id, dir) {
  const st = get(projectId);
  const i = st.items.findIndex((x) => x.id === id);
  if (i < 0) throw new Error('message not found');
  const j = i + dir;
  if (j < 0 || j >= st.items.length) return st;
  if (st.items[i].status !== 'queued' || st.items[j].status !== 'queued') throw new Error('only queued messages can be reordered');
  const items = [...st.items];
  [items[i], items[j]] = [items[j], items[i]];
  return save(projectId, { items });
}

export function setEnabled(projectId, enabled) {
  const st = get(projectId);
  if (enabled && !st.items.some((x) => x.status === 'queued')) throw new Error('queue is empty');
  return save(projectId, { enabled: !!enabled });
}

export function clear(projectId) {
  const st = get(projectId);
  return save(projectId, {
    items: st.items.filter((x) => x.status === 'done' || x.status === 'error'),
    enabled: false,
    currentId: null,
    sawBusy: false,
    idleTicks: 0,
    sentAt: null,
  });
}

/** The live session this project's queue should send into: the newest
 *  live session of the project (sessionView sorts newest first). */
export function pickSession(projectId, sessions) {
  return (sessions || []).find((s) => !s.foreign && !s.dead && s.projectId === projectId) || null;
}

/** Send the head message; caller must hold the state snapshot. */
async function dispatch(projectId, session, st) {
  const item = st.items.find((x) => x.status === 'queued');
  if (!item) return st;
  markInput(session);
  await tmux.sendText(session, item.text);
  await tmux.sendKey(session, 'Enter');
  return save(projectId, {
    items: st.items.map((x) => (x.id === item.id ? { ...x, status: 'working', sentAt: Date.now() } : x)),
    currentId: item.id,
    sawBusy: false,
    idleTicks: 0,
    sentAt: Date.now(),
  });
}

/** Called by the 3s background tick with the current session list. */
export async function check(sessions) {
  const now = Date.now();
  for (const [projectId, st] of Object.entries(all())) {
    if (!st.enabled) continue;
    const s = pickSession(projectId, sessions);
    if (!s || s.activity === 'exited') {
      save(projectId, { enabled: false });
      log(projectId, 'stopped', `No live session for this project`);
      continue;
    }

    const current = st.items.find((x) => x.id === st.currentId);
    if (current) {
      if (s.activity === 'busy') {
        if (!st.sawBusy || st.idleTicks) save(projectId, { sawBusy: true, idleTicks: 0 });
        continue;
      }
      // Done requires proof the agent actually picked the message up:
      // busy once, then quiet. Quiet alone (echo swallowed by the
      // activity detector, or text typed into a still-working composer)
      // is not completion — that is what marked all 7 overnight sends
      // "done" without the agent ever seeing them.
      if (!st.sawBusy) {
        if (now - (st.sentAt || now) > MAX_WAIT_MS) {
          save(projectId, {
            items: st.items.map((x) => (x.id === current.id ? { ...x, status: 'error', error: 'no response from agent' } : x)),
            enabled: false,
            currentId: null,
            sawBusy: false,
            idleTicks: 0,
            sentAt: null,
          });
          log(projectId, 'error', `No response from agent — "${current.text.slice(0, 60)}"`);
        }
        continue;
      }
      const idleTicks = st.idleTicks + 1;
      if (idleTicks < IDLE_TICKS) {
        save(projectId, { idleTicks });
        continue;
      }
      const done = save(projectId, {
        items: st.items.map((x) => (x.id === current.id ? { ...x, status: 'done', doneAt: now } : x)),
        currentId: null,
        sawBusy: false,
        idleTicks: 0,
        sentAt: null,
      });
      log(projectId, 'sent', `Done — "${current.text.slice(0, 60)}"`);
      // Only chain into the next message when the session is actually
      // idle; the previous item's "done" is not proof the composer is
      // free. If still busy, stay here and retry next tick.
      if (s.activity !== 'idle') {
        save(projectId, { idleTicks: 0 });
        continue;
      }
      try {
        await dispatch(projectId, s.name, done);
      } catch (e) {
        // dispatch() may have marked the next item 'working' before failing
        // on Enter; only stop if a send is still marked in flight.
        const after = get(projectId);
        if (after.currentId) {
          save(projectId, {
            items: after.items.map((x) => (x.id === after.currentId ? { ...x, status: 'error', error: String(e.message || e).slice(0, 120) } : x)),
            enabled: false,
            currentId: null,
            sawBusy: false,
            idleTicks: 0,
            sentAt: null,
          });
        } else {
          save(projectId, { enabled: false });
        }
        log(projectId, 'error', `Could not send next message: ${String(e.message || e).slice(0, 140)}`);
      }
      continue;
    }

    // No message in flight: start the head only when the agent is idle
    // and the user is not typing by hand.
    if (s.activity !== 'idle' || recentInput(s.name)) continue;
    try {
      await dispatch(projectId, s.name, st);
    } catch (e) {
      save(projectId, { enabled: false });
      log(projectId, 'error', `Could not send: ${String(e.message || e).slice(0, 140)}`);
    }
  }
}
