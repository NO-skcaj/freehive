// tmux.js — every agent runs in its own tmux session. tmux is the source of
// truth: this module only wraps the handful of commands we need.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const PREFIX = 'sc_';
export const NAME_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Child env for tmux commands: never inherit a parent tmux context, or
 *  tmux refuses with "sessions should be nested with care". */
function tmuxEnv() {
  const env = { ...process.env };
  delete env.TMUX;
  delete env.TMUX_PANE;
  return env;
}

export function run(args) {
  return new Promise((resolve, reject) => {
    execFile('tmux', args, { timeout: 10000, encoding: 'utf8', env: tmuxEnv() }, (err, stdout, stderr) => {
      if (err) {
        // `tmux ls` exits 1 with "no server running" — that is not an error for us.
        const msg = (stderr || err.message || '').trim();
        if (/no server running|no current server|failed to connect/i.test(msg)) return resolve('');
        return reject(new Error(msg));
      }
      resolve(stdout || '');
    });
  });
}

export async function available() {
  try {
    const v = await run(['-V']);
    return v.trim() || 'tmux';
  } catch {
    return null;
  }
}

/** All tmux sessions on the box, ours and anyone else's. */
export async function list() {
  const fmt = '#{session_name}\t#{session_attached}\t#{session_windows}\t#{session_created}';
  const out = await run(['list-sessions', '-F', fmt]);
  const rows = [];
  for (const line of out.split('\n')) {
    if (!line.trim()) continue;
    const [name, attached, windows, created] = line.split('\t');
    if (!name) continue;
    rows.push({
      name,
      ours: name.startsWith(PREFIX),
      attached: Number(attached) > 0,
      windows: Number(windows),
      created: Number(created) * 1000,
    });
  }
  for (const row of rows) {
    if (!row.ours) continue;
    try {
      const dead = await run(['display-message', '-p', '-t', row.name, '#{pane_dead}']);
      row.dead = dead.trim() === '1';
    } catch {
      row.dead = true;
    }
  }
  return rows;
}

export async function exists(name) {
  if (!NAME_RE.test(name)) return false;
  const rows = await list();
  return rows.some((r) => r.name === name);
}

/**
 * Create a detached session running `command` (already shell-quoted) in `cwd`.
 * remain-on-exit keeps the pane, and its output, after the agent quits.
 */
export async function create(name, cwd, command) {
  if (!NAME_RE.test(name)) throw new Error(`bad session name: ${name}`);
  // Signal a dark terminal background (some TUIs, e.g. Freebuff, read it).
  const args = ['new-session', '-d', '-s', name, '-c', cwd, '-e', 'COLORFGBG=15;0', '-x', '200', '-y', '50'];
  if (command) args.push(command);
  await run(args);
  // Scope every tweak to this session so the user's own tmux stays untouched.
  await run(['set-window-option', '-t', name, 'window-size', 'latest']);
  await run(['set-window-option', '-t', name, 'remain-on-exit', 'on']);
  await run(['set-option', '-t', name, 'status', 'off']);
}

export async function kill(name) {
  if (!NAME_RE.test(name)) throw new Error(`bad session name: ${name}`);
  await run(['kill-session', '-t', name]);
}

export async function capture(name, lines = 40) {
  if (!NAME_RE.test(name)) throw new Error(`bad session name: ${name}`);
  try {
    return await run(['capture-pane', '-p', '-t', name, '-S', String(-Math.abs(lines))]);
  } catch {
    return '';
  }
}

/**
 * Paste text into a pane through a tmux buffer, so newlines and special
 * characters arrive intact. Multi-line text is pasted with bracketed-paste
 * markers (`paste-buffer -p`), otherwise TUIs see each newline as Enter and
 * submit the prompt line by line.
 */
export async function sendText(name, text) {
  if (!NAME_RE.test(name)) throw new Error(`bad session name: ${name}`);
  const str = String(text).replace(/\r\n?/g, '\n');
  const uniq = `${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const buf = `supercode-${uniq}`;
  const tmp = path.join(os.tmpdir(), `supercode-${uniq}.txt`);
  fs.writeFileSync(tmp, str);
  try {
    await run(['load-buffer', '-b', buf, tmp]);
    const args = ['paste-buffer', '-b', buf, '-t', name, '-d'];
    if (/\n/.test(str)) args.push('-p');
    await run(args);
  } finally {
    try { await run(['delete-buffer', '-b', buf]); } catch { /* already consumed */ }
    try { fs.unlinkSync(tmp); } catch { /* best effort */ }
  }
}

/** Press a single key, e.g. Enter. */
export async function sendKey(name, key) {
  if (!NAME_RE.test(name)) throw new Error(`bad session name: ${name}`);
  await run(['send-keys', '-t', name, key]);
}

/** Restart a dead pane by respawning its command. */
export async function respawn(name, command) {
  if (!NAME_RE.test(name)) throw new Error(`bad session name: ${name}`);
  await run(['respawn-pane', '-k', '-t', name, command || '']);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Type text into a pane with human-like pacing: small chunks, jittered
 * delays, occasional pauses, and the agent's newline key between lines.
 * `newlineKey` defaults to C-j; Freebuff uses M-Enter (Alt+Enter), because
 * C-j submits its prompt just like Enter.
 */
export async function typeHuman(name, text, opts = {}) {
  if (!NAME_RE.test(name)) throw new Error(`bad session name: ${name}`);
  const c = {
    delayMin: 18,
    delayMax: 48,
    pauseChance: 0.04,
    pauseMin: 80,
    pauseMax: 220,
    newlineKey: 'C-j',
    ...opts,
  };
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    for (let i = 0; i < line.length; i++) {
      await run(['send-keys', '-t', name, '-l', '--', line[i]]);
      await sleep(c.delayMin + Math.random() * (c.delayMax - c.delayMin));
      if (Math.random() < c.pauseChance) await sleep(c.pauseMin + Math.random() * (c.pauseMax - c.pauseMin));
    }
    if (li < lines.length - 1) {
      await sleep(100 + Math.random() * 140);
      await insertNewline(name, c.newlineKey);
      await sleep(140 + Math.random() * 160);
    }
  }
  await sleep(160 + Math.random() * 180);
  await run(['send-keys', '-t', name, 'Enter']);
}

/** Insert a literal newline without submitting the TUI prompt. */
async function insertNewline(name, key = 'C-j') {
  await run(['send-keys', '-t', name, key]);
}

export function quote(s) {
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}
