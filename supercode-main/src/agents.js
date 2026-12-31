// agents.js — the agent adapter table, read from agents.json at the repo root.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';

let cache = null;

function whichSync(cmd) {
  if (!cmd) return false;
  if (cmd.includes('/')) {
    try {
      fs.accessSync(cmd, fs.constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }
  const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const d of dirs) {
    try {
      fs.accessSync(path.join(d, cmd), fs.constants.X_OK);
      return true;
    } catch {
      /* keep looking */
    }
  }
  return false;
}

export function list() {
  if (cache) return cache;
  let raw = [];
  try {
    raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'agents.json'), 'utf8'));
  } catch (e) {
    raw = [];
  }
  cache = raw
    .filter((a) => a && typeof a.id === 'string')
    .map((a) => ({
      id: a.id,
      label: a.label || a.id,
      cmd: a.cmd || '',
      args: Array.isArray(a.args) ? a.args : [],
      hint: a.hint || '',
      shell: !!a.shell,
      available: a.shell ? true : whichSync(a.cmd),
    }));
  return cache;
}

export function listAgents() {
  return list().filter((a) => !a.shell);
}

export function get(id) {
  return list().find((a) => a.id === id) || null;
}

/** The shell command string that tmux will run in the new pane. */
export function commandFor(agent) {
  if (!agent) return '';
  if (agent.shell || !agent.cmd) return '';
  const parts = [agent.cmd, ...agent.args].map((s) => (s === '' ? `''` : /^[A-Za-z0-9_.:/@+=%-]+$/.test(s) ? s : `'${String(s).replace(/'/g, `'\\''`)}'`));
  return parts.join(' ');
}
