// orchestrator.js — persisted state for orchestrate runs (active + history).
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';

const DIR = path.join(ROOT, 'data', 'orchestrate');

function fileFor(projectId) {
  return path.join(DIR, `${String(projectId).replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
}

function readState(projectId) {
  try {
    const raw = JSON.parse(fs.readFileSync(fileFor(projectId), 'utf8'));
    if (raw && raw.current !== undefined) {
      return { current: raw.current || null, history: Array.isArray(raw.history) ? raw.history : [] };
    }
    // Legacy single-run file from earlier phases.
    if (raw && raw.subtasks) return { current: raw, history: [] };
    return { current: null, history: [] };
  } catch {
    return { current: null, history: [] };
  }
}

function writeState(projectId, state) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(fileFor(projectId), JSON.stringify(state, null, 2));
}

export function get(projectId) {
  return readState(projectId).current;
}

export function save(projectId, run) {
  const state = readState(projectId);
  state.current = run;
  writeState(projectId, state);
  return run;
}

export function history(projectId) {
  return readState(projectId).history;
}

/** Move the active run to history (keeps up to 10 old runs). */
export function archive(projectId) {
  const state = readState(projectId);
  if (state.current) {
    state.history.unshift({ ...state.current, archivedAt: Date.now() });
    state.history = state.history.slice(0, 10);
    state.current = null;
    writeState(projectId, state);
  }
  return state;
}

export function clear(projectId) {
  const state = readState(projectId);
  state.current = null;
  writeState(projectId, state);
  return state;
}

export function clearHistory(projectId) {
  const state = readState(projectId);
  state.history = [];
  writeState(projectId, state);
  return state;
}
