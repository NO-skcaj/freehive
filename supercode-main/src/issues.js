// issues.js — the tracker lives in the repo as markdown, so agents can edit it.
// File: <project>/.supercode/issues.md
//
// Format (round-trips cleanly, readable by humans and models):
//
//   # Issues
//
//   ## todo
//
//   - [ ] [high] Fix the login redirect #auth #bug
//     extra detail on indented continuation lines
//
//   ## done
//
//   - [x] [normal] Ship the MVP #release
import fs from 'node:fs';
import path from 'node:path';

export const STATUSES = ['backlog', 'todo', 'doing', 'review', 'done'];
export const PRIORITIES = ['high', 'normal', 'low'];
const FILE = path.join('.supercode', 'issues.md');

export function fileFor(projectPath) {
  return path.join(projectPath, FILE);
}

export function parse(text) {
  const items = [];
  let status = 'todo';
  let cur = null;
  let inPrompt = false;

  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/\s+$/, '');

    // inside a ```prompt fence: keep every line, indentation and all
    if (cur && inPrompt) {
      if (/^\s*```\s*$/.test(line)) {
        inPrompt = false;
      } else {
        cur.prompt += (cur.prompt ? '\n' : '') + line.replace(/^ {1,4}/, '');
      }
      continue;
    }
    if (cur && /^\s*```+\s*prompt\s*$/i.test(line)) {
      inPrompt = true;
      continue;
    }

    const head = line.match(/^#{2,3}\s+([A-Za-z]+)/);
    if (head) {
      const s = head[1].toLowerCase();
      if (STATUSES.includes(s)) status = s;
      cur = null;
      continue;
    }
    const item = line.match(/^\s*[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (item) {
      let title = item[2].trim();
      let priority = 'low';
      const pr = title.match(/^\[(high|normal|low)\]\s*/i);
      if (pr) {
        priority = pr[1].toLowerCase();
        title = title.slice(pr[0].length);
      }
      const tags = [];
      title = title
        .replace(/\s*#([A-Za-z0-9_/-]+)/g, (_m, t) => {
          tags.push(t);
          return '';
        })
        .trim();
      cur = {
        title,
        priority,
        tags,
        description: '',
        prompt: '',
        status: item[1].toLowerCase() === 'x' ? 'done' : status,
      };
      items.push(cur);
      continue;
    }
    if (cur && /^\s{2,}\S/.test(line)) {
      cur.description = (cur.description ? cur.description + '\n' : '') + line.trim();
    }
  }
  return items;
}

export function stringify(items) {
  const out = ['# Issues', ''];
  for (const status of STATUSES) {
    const group = items.filter((i) => (i.status || 'todo') === status);
    out.push(`## ${status}`, '');
    if (group.length === 0) out.push('');
    for (const it of group) {
      const pr = it.priority && it.priority !== 'low' ? `[${it.priority}] ` : '';
      const tags = (it.tags || []).map((t) => ` #${t}`).join('');
      const box = status === 'done' ? 'x' : ' ';
      out.push(`- [${box}] ${pr}${it.title || 'untitled'}${tags}`);
      if (it.description) {
        for (const l of String(it.description).split('\n')) out.push(`  ${l}`);
      }
      if (it.prompt) {
        out.push('  ```prompt');
        for (const l of String(it.prompt).replace(/\n+$/, '').split('\n')) out.push(`  ${l}`);
        out.push('  ```');
      }
    }
    out.push('');
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}

export function read(projectPath) {
  const f = fileFor(projectPath);
  try {
    const text = fs.readFileSync(f, 'utf8');
    return { items: parse(text), raw: text, exists: true };
  } catch {
    return { items: [], raw: stringify([]), exists: false };
  }
}

export function write(projectPath, items) {
  const f = fileFor(projectPath);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const text = stringify(items);
  fs.writeFileSync(f, text);
  return text;
}

/** Append one issue without disturbing the rest of the file. */
export function add(projectPath, item) {
  const { items } = read(projectPath);
  items.push({
    title: String(item.title || '').trim() || 'untitled',
    priority: PRIORITIES.includes(item.priority) ? item.priority : 'low',
    tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    description: item.description ? String(item.description) : '',
    prompt: item.prompt ? String(item.prompt) : '',
    status: STATUSES.includes(item.status) ? item.status : 'todo',
  });
  return write(projectPath, items);
}
