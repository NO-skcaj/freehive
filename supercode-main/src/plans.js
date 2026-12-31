// plans.js — discover markdown plan files and track their checklist steps.
import fs from 'node:fs';
import path from 'node:path';
import { jail } from './files.js';

const SKIP = new Set([
  '.git', 'node_modules', 'dist', 'build', '.next', '.nuxt', '.turbo',
  '__pycache__', '.venv', 'venv', '.cache', 'target', 'vendor', '.idea',
  '.DS_Store', 'coverage', '.supercode',
]);

// Checkbox items either as a list item (`- [ ] ...`) or as a heading
// (`## [ ] Step 1 — ...`), both of which plans in the wild use.
const CHECKBOX = /^(\s*(?:[-*+]|\d+\.)\s+\[)([ xX])(\]\s+)(.*)$/;
const HEAD_CHECKBOX = /^(#{1,6}\s+\[)([ xX])(\]\s+)(.*)$/;

function checkboxMatch(line) {
  return line.match(CHECKBOX) || line.match(HEAD_CHECKBOX);
}

/** Parse checklist counts out of markdown text. */
export function stats(content) {
  let total = 0;
  let done = 0;
  let current = '';
  for (const line of String(content).split('\n')) {
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) current = h[1].trim();
    const m = checkboxMatch(line);
    if (m) {
      total++;
      if (m[2].toLowerCase() === 'x') done++;
    }
  }
  return { total, done, current };
}

function isPlanCandidate(rel) {
  const lower = rel.toLowerCase();
  const parts = lower.split('/');
  const name = parts[parts.length - 1];
  if (!name.endsWith('.md')) return false;
  if (name === 'plan.md' || name === 'plan.markdown') return true;
  if (name.includes('plan')) return true;
  if (parts.slice(0, -1).includes('plans')) return true;
  return false;
}

function titleFor(rel, content) {
  // Prefer the first H1 in the file, else the filename.
  const h1 = String(content).match(/^#\s+(.+)$/m);
  if (h1) return h1[1].trim();
  return path.basename(rel, path.extname(rel)).replace(/[-_]+/g, ' ');
}

function walk(base, rel, out, depth) {
  if (depth > 5) return;
  let entries;
  try {
    entries = fs.readdirSync(path.join(base, rel), { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    if (SKIP.has(e.name)) continue;
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      walk(base, childRel, out, depth + 1);
    } else if (isPlanCandidate(childRel)) {
      out.push(childRel);
    }
  }
}

/** All markdown plan files under a project, newest first. */
export function list(projectPath) {
  const base = jail(projectPath, '');
  const found = [];
  walk(base, '', found, 0);
  const plans = found.slice(0, 60).map((rel) => {
    let content = '';
    let mtime = 0;
    try {
      const abs = jail(projectPath, rel);
      const st = fs.statSync(abs);
      mtime = st.mtimeMs;
      content = fs.readFileSync(abs, 'utf8');
    } catch {
      /* unreadable — still list it */
    }
    const st = stats(content);
    return {
      path: rel,
      name: path.basename(rel),
      title: titleFor(rel, content),
      mtime,
      steps: st.total,
      done: st.done,
    };
  });
  plans.sort((a, b) => b.mtime - a.mtime || a.path.localeCompare(b.path));
  return plans;
}

