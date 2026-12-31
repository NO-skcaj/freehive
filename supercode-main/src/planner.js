// planner.js — turn one task into a structured draft plan.
// OpenCode headless is the primary planner. When it is unavailable or out of
// free usage, the official FreePi CLI runs in a temporary tmux session instead.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as agents from './agents.js';
import * as tmux from './tmux.js';

const SKIP = new Set([
  '.git', 'node_modules', 'dist', 'build', '.next', '.nuxt', '.turbo', '__pycache__',
  '.venv', 'venv', '.cache', 'target', 'vendor', '.idea', '.DS_Store', 'coverage',
]);

function topListing(projectPath) {
  try {
    return fs
      .readdirSync(projectPath, { withFileTypes: true })
      .filter((e) => !SKIP.has(e.name))
      .slice(0, 80)
      .map((e) => (e.isDirectory() ? `${e.name}/` : e.name))
      .join(', ');
  } catch {
    return '';
  }
}

function runOpencode(cwd, prompt) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env };
    delete env.TMUX;
    delete env.TMUX_PANE;
    execFile(
      'opencode',
      ['run', '--auto', prompt],
      { cwd, timeout: 90000, maxBuffer: 20 * 1024 * 1024, encoding: 'utf8', env },
      (err, stdout, stderr) => {
        if (err) {
          // OpenCode sometimes exits non-zero after printing a valid answer.
          if (stdout && stdout.trim().includes('{')) return resolve(stdout);
          const line = String(stderr || err.message || '')
            .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean)
            .slice(-2)
            .join(' ')
            .slice(0, 220);
          return reject(new Error(`planner failed: ${line || 'unknown error'}`));
        }
        resolve(stdout || '');
      }
    );
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function freePiSessionFiles() {
  const root = path.join(os.homedir(), '.free-pi', 'agent', 'sessions');
  const out = new Set();
  const walk = (dir, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth < 2) walk(full, depth + 1);
      } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        out.add(full);
      }
    }
  };
  walk(root, 0);
  return out;
}

function messageText(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter((c) => c && c.type === 'text' && typeof c.text === 'string')
    .map((c) => c.text)
    .join('\n');
}

/** Read the final assistant reply for our prompt from FreePi session log lines. */
function parseFreePiReply(lines, promptSnippet) {
  let seenUser = false;
  let lastText = '';
  let done = false;
  const fatal = /already got \d+ Freepi sessions|credits|paywall|free usage limit|unauthori[sz]ed|sign in/i;
  for (const line of lines) {
    if (!line.trim()) continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }
    if (!obj || obj.type !== 'message' || !obj.message) continue;
    const msg = obj.message;
    const text = messageText(msg.content);
    if (msg.role === 'user') {
      if (text.includes(promptSnippet)) {
        seenUser = true;
        lastText = '';
        done = false;
      }
      continue;
    }
    if (!seenUser || msg.role !== 'assistant') continue;
    if (text) lastText = text;
    if (msg.stopReason === 'error') {
      const err = msg.errorMessage || text || 'FreePi planner error';
      // FreePi auto-switches models after a route error and retries the prompt.
      if (fatal.test(err)) return { error: err };
      continue;
    }
    if (msg.stopReason === 'stop') done = true;
  }
  return done && lastText ? { text: lastText } : null;
}

function freePiLineOffsets(before) {
  const offsets = new Map();
  for (const file of freePiSessionFiles()) {
    if (before.has(file)) continue;
    try {
      offsets.set(file, fs.readFileSync(file, 'utf8').split('\n').length - 1);
    } catch { /* file still opening */ }
  }
  return offsets;
}

async function waitFreePiReply(before, offsets, promptSnippet, timeoutMs) {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until) {
    const fresh = [...freePiSessionFiles()].filter((f) => !before.has(f));
    for (const file of fresh) {
      let lines;
      try {
        lines = fs.readFileSync(file, 'utf8').split('\n');
      } catch {
        continue;
      }
      const offset = offsets.get(file) || 0;
      const reply = parseFreePiReply(lines.slice(offset), promptSnippet);
      if (!reply) continue;
      offsets.set(file, lines.length);
      return reply;
    }
    await sleep(500);
  }
  return { error: 'FreePi planner timed out' };
}

/** Same endpoint as the CLI's /close-other-session, used only when slots leak. */
async function resetFreePiSessions() {
  let token = '';
  try {
    const creds = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.free-pi', 'agent', 'credentials.json'), 'utf8'));
    const t = creds && (creds.token || creds.access_token || creds.jwt);
    if (typeof t === 'string') token = t.trim();
  } catch { /* not signed in */ }
  if (!token) return false;
  const base = String(process.env.FREEPI_BASE_URL || 'https://api.freepi.ai').replace(/\/+$/, '');
  try {
    const res = await fetch(`${base}/session/reset`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function freePiCommand(model) {
  const agent = agents.get('freepi');
  if (!agent || !agent.available) throw new Error('FreePi CLI is not installed');
  const cmd = agent.cmd || 'npx';
  const args = Array.isArray(agent.args) ? [...agent.args] : [];
  if (cmd === 'npx' && !args.includes('-y')) args.unshift('-y');
  return [cmd, ...args].map(tmux.quote).join(' ') + ` --new --model ${tmux.quote(model)}`;
}

function freePiDefaultModelFile() {
  return path.join(os.homedir(), '.free-pi', 'agent', 'default-model.json');
}

/** Cheap working model first, then the free unlimited models, then other
 *  models that do not require premium credits. */
function freePiModels() {
  const preferred = ['hy4-flash', 'gpt-oss-20b', 'particle', 'deepseek-v4.1-flash', 'glm-5.3-flash'];
  try {
    const file = path.join(os.homedir(), '.free-pi', 'agent', 'model-list-cache.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const list = Array.isArray(data && data.models) ? data.models : [];
    const usable = list
      .filter((m) => m && typeof m.id === 'string' && m.id && (m.free === true || !/premium credits|unavailable/i.test(String(m.name || ''))))
      .map((m) => m.id);
    const avail = new Set(usable);
    const first = preferred.filter((id) => avail.has(id));
    return [...new Set([...first, ...usable])];
  } catch {
    return preferred;
  }
}

async function waitFreePiReady(name) {
  const readyBy = Date.now() + 30000;
  while (Date.now() < readyBy) {
    const screen = await tmux.capture(name, 40);
    if (/Trust this folder\?/i.test(screen)) {
      await tmux.sendText(name, 'y');
      await tmux.sendKey(name, 'Enter');
      await sleep(700);
      continue;
    }
    if (/Continue last session.*\[Y\/n\]/i.test(screen)) {
      await tmux.sendText(name, 'n');
      await tmux.sendKey(name, 'Enter');
      await sleep(700);
      continue;
    }
    if (/Try "explain this repo"|free credits|Ask anything/i.test(screen)) return true;
    await sleep(400);
  }
  return false;
}

/** One FreePi tmux session for one model, with retries for busy routes. */
async function runFreePiModel(cwd, oneLine, snippet, model) {
  const name = `sc_planner_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const before = freePiSessionFiles();
  let created = false;
  try {
    await tmux.create(name, cwd, freePiCommand(model));
    created = true;
    if (!(await waitFreePiReady(name))) throw new Error('FreePi CLI did not become ready');
    let lastErr = new Error('FreePi planner failed');
    for (let attempt = 0; attempt < 4; attempt++) {
      const offsets = freePiLineOffsets(before);
      await tmux.sendText(name, oneLine);
      await sleep(350);
      await tmux.sendKey(name, 'Enter');
      const reply = await waitFreePiReply(before, offsets, snippet, 60000);
      if (reply && reply.text) return reply.text;
      const msg = (reply && reply.error) || 'FreePi planner failed';
      lastErr = new Error(msg);
      if (/already got \d+ Freepi sessions/i.test(msg)) {
        await resetFreePiSessions();
        await sleep(500);
        continue;
      }
      if (/no healthy route|not available|capacity|busy|overloaded|unavailable/i.test(msg)) {
        lastErr = new Error(msg);
        continue;
      }
      throw lastErr;
    }
    throw lastErr;
  } finally {
    if (created) {
      try {
        await tmux.sendText(name, '/quit');
        await tmux.sendKey(name, 'Enter');
        await sleep(250);
      } catch { /* pane already gone */ }
      try {
        await tmux.kill(name);
      } catch { /* already gone */ }
    }
  }
}

/** Ask the official FreePi CLI for a plan, trying each free model in turn. */
async function runFreePi(cwd, prompt) {
  if (!(await tmux.available())) throw new Error('tmux is not installed');
  const oneLine = String(prompt).replace(/\s+/g, ' ').trim();
  const snippet = oneLine.slice(0, 60);
  let savedDefaultModel = null;
  try {
    savedDefaultModel = fs.readFileSync(freePiDefaultModelFile(), 'utf8');
  } catch { /* no saved default model */ }
  try {
    let lastErr = new Error('FreePi planner failed');
    for (const model of freePiModels()) {
      try {
        return await runFreePiModel(cwd, oneLine, snippet, model);
      } catch (err) {
        lastErr = err;
        const msg = String((err && err.message) || err || '');
        if (!/no healthy route|not available|capacity|busy|overloaded|unavailable/i.test(msg)) throw err;
      }
    }
    throw lastErr;
  } finally {
    // --model persists a default; put the user's previous choice back.
    if (savedDefaultModel !== null) {
      try {
        const file = freePiDefaultModelFile();
        if (fs.readFileSync(file, 'utf8') !== savedDefaultModel) fs.writeFileSync(file, savedDefaultModel);
      } catch { /* best effort */ }
    }
  }
}

function extractJson(text) {
  const clean = String(text).replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '');
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start === -1 || end <= start) throw new Error('planner did not return JSON');
  let slice = clean.slice(start, end + 1);
  try {
    return JSON.parse(slice);
  } catch {
    // Try the first fenced code block if the outer parse picked up extra text.
    const m = clean.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (m) return JSON.parse(m[1]);
    throw new Error('planner JSON could not be parsed');
  }
}

export async function plan(projectPath, task) {
  const cleanTask = String(task || '').trim();
  if (!cleanTask) throw new Error('task is required');
  const files = topListing(projectPath);

  const prompt = `You are a planning assistant for a coding project.

Task: ${cleanTask}

Project root files: ${files || '(unknown)'}

Do not use tools or read files; just produce the plan from the task and file list.

Break the task into 1 to 8 focused subtasks that different coding agents can work on.
Each subtask must be self-contained and include clear instructions and done criteria.

Return ONLY valid JSON (no markdown fences, no commentary) in exactly this shape:
{
  "subtasks": [
    {
      "title": "short title",
      "prompt": "complete instructions for the agent that will do this subtask",
      "fileMode": "write",
      "files": ["relative/path/or/folder"],
      "readOnly": false,
      "dependsOn": []
    }
  ]
}

Rules:
- fileMode: "none" if this subtask needs no files at all (e.g. research, commands, answers);
  "read" if it only reads/references files without editing them;
  "write" if it modifies files and needs exclusive control of them.
- files: paths this subtask will modify (for "write"; [] means whole repo), or paths
  to reference/read (for "read"), or [] (for "none").
- readOnly: true for "none" and "read"; false for "write".
- dependsOn: array of 1-based subtask numbers that must finish first; only subtasks
  with overlapping write scopes need ordering.
- Read-only/reference files never need exclusive control or dependencies.
- Overlapping write scopes MUST be ordered with dependsOn.
`;

  let out;
  try {
    out = await runOpencode(projectPath, prompt);
  } catch (opencodeErr) {
    try {
      out = await runFreePi(projectPath, prompt);
    } catch (freePiErr) {
      const msg = (e) =>
        String((e && e.message) || e || '')
          .replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '')
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
          .slice(-2)
          .join(' ')
          .slice(0, 220);
      throw new Error(`planner failed: ${msg(freePiErr)} (OpenCode: ${msg(opencodeErr)})`);
    }
  }
  const data = extractJson(out);
  const raw = Array.isArray(data.subtasks) ? data.subtasks : [];
  const subtasks = raw
    .slice(0, 8)
    .map((s) => {
      const files = Array.isArray(s.files)
        ? s.files.map(String).filter(Boolean)
        : String(s.files || '').split(',').map((x) => x.trim()).filter(Boolean);
      const deps = Array.isArray(s.dependsOn)
        ? s.dependsOn.map((n) => parseInt(n, 10)).filter((n) => Number.isInteger(n) && n > 0)
        : [];
      const fileMode = ['none', 'read', 'write'].includes(s.fileMode)
        ? s.fileMode
        : (s.readOnly ? (files.length ? 'read' : 'none') : 'write');
      return {
        title: String(s.title || '').trim(),
        prompt: String(s.prompt || '').trim(),
        fileMode,
        files: (fileMode === 'none' ? [] : files).join(', '),
        readOnly: fileMode !== 'write',
        after: [...new Set(deps)].join(', '),
      };
    })
    .filter((s) => s.prompt);

  if (!subtasks.length) throw new Error('planner returned no usable subtasks');
  return subtasks;
}

/** Turn an existing markdown plan file into one orchestrated run of subtasks. */
export async function planFromPlan(projectPath, planContent, planLabel = '') {
  const content = String(planContent || '').trim();
  if (!content) throw new Error('plan file is empty');
  const task = `Execute the existing plan file${planLabel ? ` ${planLabel}` : ''}.

Convert it into one orchestrated run of 1 to 8 focused subtasks. Cover every remaining (unchecked) plan step, group closely related small steps together so the whole plan fits, keep the plan's order by adding dependsOn where steps must run after others, and give each subtask a complete self-contained prompt and done criteria.

Plan content:
${content.slice(0, 18000)}`;
  return plan(projectPath, task);
}
