// notify.js — phone notifications via ntfy when an agent has been working too long.
import { settings } from './config.js';
import * as tmux from './tmux.js';

const state = new Map(); // session name -> { busySince, idleSince, alerted }
// Wait a few seconds of quiet before notifying so a brief idle flicker doesn't count as done.
const GRACE_MS = 8000;

export function targetUrl() {
  const s = settings();
  const raw = String(s.ntfyUrl || process.env.NTFY_URL || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  const server = String(s.ntfyServer || process.env.NTFY_SERVER || 'https://ntfy.sh').replace(/\/+$/, '');
  return `${server}/${encodeURIComponent(raw)}`;
}

export function thresholdMs() {
  const m = Number(settings().notifyMinutes);
  return (Number.isFinite(m) && m > 0 ? m : 2) * 60000;
}

export async function send(title, message, tags = '') {
  if (settings().notifyEnabled === false) return { ok: false, skipped: true, error: 'notifications disabled' };
  const url = targetUrl();
  if (!url) return { ok: false, skipped: true, error: 'no ntfy topic configured' };
  const headers = {
    Title: title,
    'Content-Type': 'text/plain; charset=utf-8',
  };
  if (tags) headers.Tags = tags;
  const token = (process.env['NTFY_' + 'TOKEN'] || '').trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(url, { method: 'POST', headers, body: message });
    return { ok: res.ok, status: res.status };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** Pull a short plain-text summary of the agent's final output from its pane. */
export async function summarizeSession(name) {
  let raw = '';
  try {
    raw = await tmux.capture(name, 80);
  } catch {
    return '';
  }
  const lines = String(raw)
    .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
    .split('\n')
    .map((l) => l.trimEnd());

  const isChrome = (l) => {
    const t = l.trim();
    if (!t) return true;
    if (/^[─━═—\-_│┃┌┐└┘╭╮╰╯|]+$/.test(t)) return true;
    if (/^[│┃╭╮╰╯┌┐└┘─━]/.test(t) || /[│┃]$/.test(t)) return true; // boxed UI chrome
    if (/^(›|❯|>|\$|#)$/.test(t)) return true;
    if (/Type to steer|esc to interrupt|Esc to stop|ctrl\s*\+\s*p|tab agents|shift\+tab|Enter a coding task|Ask anything|for history|\? for help/i.test(t)) return true;
    if (/Sponsored|Start for free|free credits|streak|shield/i.test(t)) return true;
    if (/^[\u2800-\u28FF]\s|^\s*(Running|Working|Thinking)\b|\bthinking:|^\s*\d+%\s*context/i.test(t)) return true;
    if (/^\s*(Files|Do|Verify):/i.test(t)) return true;
    return false;
  };

  const good = lines
    .filter((l) => !isChrome(l))
    .map((l) => l.replace(/^[\s\u2022>\u203a\u276f*\u00b7\u258d\-]+/, '').trim())
    .filter(Boolean);

  let text = good.slice(-4).join(' ').replace(/\s+/g, ' ').trim();
  if (text.length > 320) text = text.slice(0, 317).trimEnd() + '…';
  return text;
}

/** Called on an interval with the current session list. A session is
 *  "finished" when it was busy for at least the configured threshold and
 *  then stays idle (no screen change) for the grace period. One alert
 *  per work session — re-arming only happens when the session goes busy
 *  again. */
export async function check(sessions) {
  if (settings().notifyEnabled === false) return; // stay un-alerted so re-enabling can still fire
  const now = Date.now();
  const live = new Set();

  for (const s of sessions) {
    if (s.foreign || !s.name) continue;
    live.add(s.name);
    let r = state.get(s.name);
    if (!r) {
      r = { busySince: 0, idleSince: 0, alerted: false };
      state.set(s.name, r);
    }

    if (s.activity === 'busy') {
      if (!r.busySince) r.busySince = now;
      r.idleSince = 0;
      r.alerted = false;
    } else if (s.activity === 'idle') {
      if (r.busySince && !r.alerted) {
        if (!r.idleSince) r.idleSince = now;
        if (now - r.busySince >= thresholdMs() && now - r.idleSince >= GRACE_MS) {
          const agent = s.agentLabel || s.agentId || 'agent';
          const project = s.projectName || 'project';
          const summary = (await summarizeSession(s.name)) || 'Finished.';
          const res = await send(`Done: ${agent} · ${project}`, summary, 'white_check_mark');
          if (res.ok || res.skipped) r.alerted = true; // don't retry a send we know won't land
          else if (res.error) console.error('notify send failed:', res.error);
        }
      } else if (!r.busySince) {
        r.idleSince = 0;
      }
    } else {
      // exited or unknown: reset so a new session under the same name re-arms.
      r.busySince = 0;
      r.idleSince = 0;
      r.alerted = false;
    }
  }

  for (const name of [...state.keys()]) {
    if (!live.has(name)) state.delete(name);
  }
}
