// files.js — read-only, path-jailed view of a project folder.
import fs from 'node:fs';
import path from 'node:path';

const SKIP = new Set([
  '.git', 'node_modules', 'dist', 'build', '.next', '.nuxt', '.turbo',
  '__pycache__', '.venv', 'venv', '.cache', 'target', 'vendor', '.idea', '.DS_Store',
]);

const MAX_BYTES = 512 * 1024;

/** Resolve a client-supplied relative path, refusing anything outside the project. */
export function jail(projectPath, rel = '') {
  const base = fs.realpathSync(projectPath);
  const target = path.resolve(base, String(rel || '').replace(/^\/+/, ''));
  const ok = target === base || target.startsWith(base + path.sep);
  if (!ok) throw new Error('path escapes the project');
  return target;
}

/** Simple, honest .gitignore support: bare names, dir names, and *.ext globs. */
function buildMatcher(projectPath) {
  const pats = [];
  try {
    const raw = fs.readFileSync(path.join(projectPath, '.gitignore'), 'utf8');
    for (const line of raw.split('\n')) {
      const p = line.trim();
      if (!p || p.startsWith('#') || p.startsWith('!') || p.includes('**')) continue;
      pats.push(p);
    }
  } catch {
    /* no .gitignore */
  }
  return (name, isDir) => {
    for (let p of pats) {
      const dirOnly = p.endsWith('/');
      p = p.replace(/\/$/, '');
      if (dirOnly && !isDir) continue;
      if (p.startsWith('/')) {
        if (p.slice(1) === name) return true;
        continue;
      }
      if (p.includes('/')) continue; // nested paths are left alone
      const rx = new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$');
      if (rx.test(name)) return true;
    }
    return false;
  };
}

export function tree(projectPath, rel = '') {
  const dir = jail(projectPath, rel);
  const st = fs.statSync(dir);
  if (!st.isDirectory()) throw new Error('not a directory');
  const ignored = buildMatcher(projectPath);
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const out = [];
  for (const e of entries) {
    const isDir = e.isDirectory();
    if (SKIP.has(e.name) || ignored(e.name, isDir)) continue;
    let size = 0;
    try {
      if (!isDir) size = fs.statSync(path.join(dir, e.name)).size;
    } catch {
      /* unreadable file, show it anyway */
    }
    out.push({ name: e.name, dir: isDir, size });
  }
  out.sort((a, b) => (a.dir === b.dir ? a.name.localeCompare(b.name) : a.dir ? -1 : 1));
  return out;
}

export function read(projectPath, rel) {
  const file = jail(projectPath, rel);
  const st = fs.statSync(file);
  if (st.isDirectory()) throw new Error('that is a directory');
  const buf = fs.readFileSync(file);
  const binary = buf.subarray(0, 4096).includes(0);
  const truncated = buf.length > MAX_BYTES;
  return {
    path: rel,
    size: st.size,
    binary,
    truncated,
    content: binary ? null : buf.subarray(0, MAX_BYTES).toString('utf8'),
  };
}
