// config.js — the project list, persisted as JSON (sessions live in tmux).
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..');
const DATA = path.join(ROOT, 'data');
const FILE = path.join(DATA, 'config.json');

const DEFAULT_SETTINGS = { ntfyUrl: '', ntfyServer: 'https://ntfy.sh', notifyMinutes: 2, notifyEnabled: true };

let state = { projects: [], settings: { ...DEFAULT_SETTINGS } };

export function load() {
  try {
    state = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (!Array.isArray(state.projects)) state.projects = [];
    if (!state.settings || typeof state.settings !== 'object') state.settings = {};
    state.settings = { ...DEFAULT_SETTINGS, ...state.settings };
  } catch {
    state = { projects: [], settings: { ...DEFAULT_SETTINGS } };
  }
  return state;
}

export function settings() {
  return { ...DEFAULT_SETTINGS, ...(state.settings || {}) };
}

export function setSettings(patch = {}) {
  state.settings = { ...settings(), ...patch };
  save();
  return settings();
}

export function save() {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(state, null, 2));
}

export function slugify(name) {
  const base = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 24);
  return base || 'proj';
}

function freshId(name) {
  const base = slugify(name);
  const taken = new Set(state.projects.map((p) => p.id));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 500; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
  throw new Error('too many projects with that name');
}

export function list() {
  return state.projects;
}

export function get(id) {
  return state.projects.find((p) => p.id === id) || null;
}

export function add(rawPath) {
  if (typeof rawPath !== 'string' || !rawPath.trim()) throw new Error('path required');
  const p = path.resolve(rawPath.trim().replace(/^~(?=\/)/, process.env.HOME || '~'));
  let st;
  try {
    st = fs.statSync(p);
  } catch {
    throw new Error(`not a folder: ${p}`);
  }
  if (!st.isDirectory()) throw new Error(`not a folder: ${p}`);

  const existing = state.projects.find((x) => x.path === p);
  if (existing) return existing;

  const project = {
    id: freshId(path.basename(p) || 'root'),
    name: path.basename(p) || p,
    path: p,
    created_at: Date.now(),
  };
  state.projects.push(project);
  save();
  return project;
}

export function remove(id) {
  const i = state.projects.findIndex((p) => p.id === id);
  if (i === -1) return false;
  state.projects.splice(i, 1);
  save();
  return true;
}
