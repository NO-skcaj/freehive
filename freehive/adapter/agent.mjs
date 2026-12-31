#!/usr/bin/env node
// FreeHive agent adapter for OpenAI-compatible free-tier APIs.
//
// One process per active coding run. The service sends routing targets (with
// credentials over the stdin pipe only) plus subagent targets and role prompts.
// The adapter runs a small coding-agent loop with tools:
//   list_dir, read_file, write_file, shell, subagent
//
// Permission policy:
//   * file edits inside the workspace: allowed
//   * reads and writes outside the workspace: approval required
//   * shell commands: approval required
//   * subagents: text-only, no workspace/file/shell access
//
// For provider "auto", the adapter can fail over to the next target on model
// call errors before any user-visible failure. Conversation state for follow-up
// runs is stored as plain chat messages. With saveOnFailure, a failed run also
// saves its partial conversation so a retry can continue from it.

import readline from "node:readline";
import path from "node:path";
import fs from "node:fs";
import fsp from "node:fs/promises";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";

function envInt(name, fallback, min, max) {
  const raw = process.env[name];
  const value = raw === undefined || raw === "" ? NaN : Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

const MAX_STEPS = envInt("FH_AGENT_MAX_STEPS", 24, 1, 200);
const REQUEST_TIMEOUT_MS = envInt("FH_REQUEST_TIMEOUT", 180, 5, 1800) * 1000;
const SHELL_TIMEOUT_DEFAULT = envInt("FH_SHELL_TIMEOUT", 120, 1, 600);
const HISTORY_MAX_MESSAGES = envInt("FH_HISTORY_MESSAGES", 40, 2, 400);
const HISTORY_MAX_CHARS = 600_000;
const MAX_READ_CHARS = 200_000;
const MAX_SHELL_OUTPUT_CHARS = 20_000;
const MAX_TOOL_RESULT_CHARS = 60_000;
const MAX_DIR_ENTRIES = 200;
const MAX_SUBAGENT_PROMPT_CHARS = 30_000;
const DEFAULT_ROLE = "general";
const FALLBACK_ROLE_PROMPT =
  "You are a capable subagent working for another AI agent. Complete the task and return a concise, complete answer.";

class CancelledError extends Error {
  constructor() {
    super("Run cancelled by user.");
    this.name = "CancelledError";
  }
}

class ApiError extends Error {
  constructor(message, { kind = "provider_error", provider = null, model = null, status = null, retryAfter = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.provider = provider;
    this.model = model;
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

// ---------------------------------------------------------------------------
// Wire helpers
// ---------------------------------------------------------------------------

function sendLine(obj) {
  try {
    process.stdout.write(JSON.stringify(obj) + "\n");
  } catch {
    // stdout closed; nothing useful to do
  }
}

function emitEvent(event) {
  sendLine({ type: "event", event });
}

let cfg = null;
let workspaceReal = "/";
let cancelled = false;
let abortController = null;
let currentChild = null;
let targets = [];
let activeTargetIndex = 0;
let fallbackEnabled = false;
let subagentTargets = [];
let roleDefs = {};
let subagentRotation = 0;
const pendingApprovals = new Map(); // id -> resolve(boolean)

function requestApproval(kind, summary, detail) {
  if (cancelled) return Promise.resolve(false);
  const id = randomUUID();
  return new Promise((resolve) => {
    pendingApprovals.set(id, resolve);
    sendLine({ type: "approval_request", id, kind, summary, detail: detail ?? null });
  });
}

function resolveApproval(id, approved) {
  const resolve = pendingApprovals.get(id);
  if (!resolve) return false;
  pendingApprovals.delete(id);
  resolve(Boolean(approved));
  return true;
}

function killCurrentChild() {
  const child = currentChild;
  if (!child) return;
  currentChild = null;
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    try {
      child.kill("SIGKILL");
    } catch {
      // ignore
    }
  }
}

function doCancel() {
  cancelled = true;
  try {
    abortController?.abort();
  } catch {
    // ignore
  }
  for (const [id, resolve] of [...pendingApprovals]) {
    pendingApprovals.delete(id);
    resolve(false);
  }
  killCurrentChild();
}

// ---------------------------------------------------------------------------
// Targets and roles
// ---------------------------------------------------------------------------

function currentTarget() {
  return targets[activeTargetIndex] || targets[0] || null;
}

function targetKey(target) {
  return target ? `${target.provider}/${target.model}` : "";
}

function rolePrompt(role) {
  const def = roleDefs[role];
  return def && typeof def.prompt === "string" && def.prompt.trim() ? def.prompt.trim() : FALLBACK_ROLE_PROMPT;
}

function roleNames() {
  return Object.keys(roleDefs).length ? Object.keys(roleDefs) : [DEFAULT_ROLE];
}

// ---------------------------------------------------------------------------
// Workspace policy
// ---------------------------------------------------------------------------

function resolvePath(inputPath) {
  const raw = String(inputPath ?? "");
  return path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(workspaceReal, raw);
}

// Resolve symlinks for the deepest existing ancestor, so a path that does not
// exist yet is still checked against the real location it would be written to.
function realTargetForCheck(abs) {
  const missing = [];
  let current = abs;
  for (;;) {
    try {
      const real = fs.realpathSync(current);
      return missing.length ? path.join(real, ...missing.reverse()) : real;
    } catch {
      const parent = path.dirname(current);
      if (parent === current) return abs;
      missing.push(path.basename(current));
      current = parent;
    }
  }
}

function isInsideWorkspace(realPath) {
  const rel = path.relative(workspaceReal, realPath);
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function capText(text, limit) {
  if (text.length <= limit) return text;
  return text.slice(0, limit) + `\n...[truncated ${text.length - limit} characters]`;
}

function newCallId() {
  return "call_" + randomUUID().replace(/-/g, "").slice(0, 12);
}

function recordToolCall(toolName, callId, input) {
  emitEvent({ type: "tool_call", toolCallId: callId, toolName, input });
}

function recordToolResult(toolName, callId, value) {
  emitEvent({
    type: "tool_result",
    toolCallId: callId,
    toolName,
    output: [{ type: "json", value }],
  });
}

function deniedResult(tool, callId, eventTool, input, message) {
  recordToolCall(eventTool, callId, input);
  recordToolResult(eventTool, callId, { errorMessage: message });
  return { callId, tool, text: `Denied by the user: ${message}` };
}

// ---------------------------------------------------------------------------
// Workspace tools
// ---------------------------------------------------------------------------

async function toolListDir(call, callId) {
  const rawPath = call.path === undefined || call.path === null || call.path === "" ? "." : String(call.path);
  const abs = resolvePath(rawPath);
  const real = realTargetForCheck(abs);
  const input = { path: rawPath };
  if (!isInsideWorkspace(real)) {
    const approved = await requestApproval(
      "file_read",
      `List directory outside workspace: ${abs}`,
      { op: "list_dir", path: abs, resolved: real, workspace: workspaceReal }
    );
    if (cancelled) throw new CancelledError();
    if (!approved) {
      return deniedResult("list_dir", callId, "list_directory", input, "Listing directories outside the workspace needs approval.");
    }
  }
  recordToolCall("list_directory", callId, input);
  try {
    const entries = await fsp.readdir(abs, { withFileTypes: true });
    const skipped = [];
    const names = [];
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.name === ".git" || entry.name === "node_modules") {
        skipped.push(entry.name);
        continue;
      }
      names.push(entry.isDirectory() ? `${entry.name}/` : entry.name);
    }
    const shown = names.slice(0, MAX_DIR_ENTRIES);
    const value = { path: rawPath, entries: shown };
    if (names.length > shown.length) value.truncated = `${names.length - shown.length} more entries`;
    if (skipped.length > 0) value.skipped = skipped;
    recordToolResult("list_directory", callId, value);
    return { callId, tool: "list_dir", text: JSON.stringify(value) };
  } catch (error) {
    const message = `Could not list ${rawPath}: ${error?.code || error?.message || error}`;
    recordToolResult("list_directory", callId, { errorMessage: message });
    return { callId, tool: "list_dir", text: `Error: ${message}` };
  }
}

async function toolReadFile(call, callId) {
  const rawPath = String(call.path ?? call.file ?? "");
  if (!rawPath.trim()) return { callId, tool: "read_file", text: "Error: read_file needs a path." };
  const abs = resolvePath(rawPath);
  const real = realTargetForCheck(abs);
  const input = { filePaths: [rawPath] };
  if (!isInsideWorkspace(real)) {
    const approved = await requestApproval(
      "file_read",
      `Read file outside workspace: ${abs}`,
      { op: "read_file", path: abs, resolved: real, workspace: workspaceReal }
    );
    if (cancelled) throw new CancelledError();
    if (!approved) {
      return deniedResult("read_file", callId, "read_files", input, "Reading files outside the workspace needs approval.");
    }
  }
  recordToolCall("read_files", callId, input);
  try {
    const stats = await fsp.stat(abs);
    if (stats.isDirectory()) {
      const message = `${rawPath} is a directory; use list_dir instead.`;
      recordToolResult("read_files", callId, { errorMessage: message });
      return { callId, tool: "read_file", text: `Error: ${message}` };
    }
    let content = await fsp.readFile(abs, "utf8");
    if (content.length > MAX_READ_CHARS) {
      content = content.slice(0, MAX_READ_CHARS) + `\n...[truncated ${content.length - MAX_READ_CHARS} characters]`;
    }
    recordToolResult("read_files", callId, {
      file: rawPath,
      bytes: stats.size,
      preview: content.slice(0, 1000),
    });
    return { callId, tool: "read_file", text: JSON.stringify({ path: rawPath, content }) };
  } catch (error) {
    const message =
      error?.code === "ENOENT" ? `File not found: ${rawPath}` : `Could not read ${rawPath}: ${error?.code || error?.message || error}`;
    recordToolResult("read_files", callId, { errorMessage: message });
    return { callId, tool: "read_file", text: `Error: ${message}` };
  }
}

async function toolWriteFile(call, callId) {
  const rawPath = String(call.path ?? call.file ?? "");
  if (!rawPath.trim()) return { callId, tool: "write_file", text: "Error: write_file needs a path." };
  if (typeof call.content !== "string") {
    return { callId, tool: "write_file", text: 'Error: write_file needs "content" as a string.' };
  }
  const content = call.content;
  const abs = resolvePath(rawPath);
  const real = realTargetForCheck(abs);
  const input = { type: "file", path: rawPath, content };
  if (!isInsideWorkspace(real)) {
    const approved = await requestApproval(
      "file_write",
      `Write file outside workspace: ${abs}`,
      { op: "write_file", path: abs, resolved: real, workspace: workspaceReal }
    );
    if (cancelled) throw new CancelledError();
    if (!approved) {
      return deniedResult("write_file", callId, "write_file", input, "Writing files outside the workspace needs approval.");
    }
  }
  recordToolCall("write_file", callId, input);
  try {
    await fsp.mkdir(path.dirname(abs), { recursive: true });
    await fsp.writeFile(abs, content, "utf8");
    const bytes = Buffer.byteLength(content, "utf8");
    recordToolResult("write_file", callId, { file: rawPath, message: `Wrote ${bytes} bytes` });
    return { callId, tool: "write_file", text: JSON.stringify({ file: rawPath, bytes, message: "File written." }) };
  } catch (error) {
    const message = `Could not write ${rawPath}: ${error?.code || error?.message || error}`;
    recordToolResult("write_file", callId, { errorMessage: message });
    return { callId, tool: "write_file", text: `Error: ${message}` };
  }
}

function runShell(command, cwd, timeoutS) {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let outChars = 0;
    let errChars = 0;
    let timedOut = false;
    let done = false;
    const safeEnv = {};
    for (const key of ["PATH", "HOME", "TMPDIR", "TMP", "TEMP", "LANG", "LC_ALL", "TERM", "USER", "SHELL"]) {
      if (typeof process.env[key] === "string") safeEnv[key] = process.env[key];
    }
    const child = spawn(command, {
      cwd,
      shell: true,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
      env: safeEnv,
    });
    currentChild = child;
    const finish = (exitCode) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (currentChild === child) currentChild = null;
      resolve({ exitCode, stdout, stderr, timedOut });
    };
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        try {
          child.kill("SIGKILL");
        } catch {
          // ignore
        }
      }
    }, Math.max(1, timeoutS) * 1000);
    child.stdout.on("data", (chunk) => {
      if (outChars >= MAX_SHELL_OUTPUT_CHARS) return;
      const text = chunk.toString("utf8");
      outChars += text.length;
      stdout += text;
    });
    child.stderr.on("data", (chunk) => {
      if (errChars >= MAX_SHELL_OUTPUT_CHARS) return;
      const text = chunk.toString("utf8");
      errChars += text.length;
      stderr += text;
    });
    child.on("error", (error) => {
      stderr += `\n${error?.message || error}`;
      finish(null);
    });
    child.on("close", (code) => finish(code ?? null));
  });
}

async function toolShell(call, callId) {
  const command = String(call.command ?? "").trim();
  if (!command) return { callId, tool: "shell", text: "Error: shell needs a command." };
  const cwdRaw = call.cwd === undefined || call.cwd === null || call.cwd === "" ? "." : String(call.cwd);
  const cwd = resolvePath(cwdRaw);
  if (!isInsideWorkspace(realTargetForCheck(cwd))) {
    return { callId, tool: "shell", text: "Error: the working directory must be inside the workspace." };
  }
  let timeoutS = SHELL_TIMEOUT_DEFAULT;
  const requested = Number(call.timeout_seconds);
  if (Number.isFinite(requested) && requested > 0) timeoutS = Math.min(600, Math.max(1, Math.floor(requested)));
  const approved = await requestApproval("shell", `Run shell command in ${workspaceReal}: ${command}`, {
    command,
    cwd,
    workspace: workspaceReal,
  });
  if (cancelled) throw new CancelledError();
  const input = { command, mode: "assistant" };
  if (!approved) {
    return deniedResult("shell", callId, "run_terminal_command", input, "Command denied by user.");
  }
  recordToolCall("run_terminal_command", callId, input);
  const result = await runShell(command, cwd, timeoutS);
  if (cancelled) throw new CancelledError();
  const stdout = capText(result.stdout, MAX_SHELL_OUTPUT_CHARS);
  const stderr = capText(result.stderr, MAX_SHELL_OUTPUT_CHARS);
  const value = { command, exitCode: result.exitCode, stdout, stderr };
  if (result.timedOut) value.timedOut = true;
  recordToolResult("run_terminal_command", callId, value);
  return {
    callId,
    tool: "shell",
    text: JSON.stringify({
      command,
      exitCode: result.exitCode,
      timedOut: result.timedOut || undefined,
      stdout,
      stderr,
    }),
  };
}

// ---------------------------------------------------------------------------
// Subagent tool (nested free-model delegation, text only)
// ---------------------------------------------------------------------------

function selectSubagentCandidates(call) {
  if (!subagentTargets.length) {
    return { error: "No subagent targets are available for this run." };
  }
  let wantsRole = call.role ? String(call.role).trim().toLowerCase() : null;
  let wantsProvider = call.provider ? String(call.provider).trim().toLowerCase() : null;
  let wantsModel = call.model ? String(call.model).trim() : null;
  const agentText = call.agent !== undefined && call.agent !== null ? String(call.agent).trim() : "";
  if (agentText) {
    const slash = agentText.indexOf("/");
    const possibleProvider = slash > 0 ? agentText.slice(0, slash).toLowerCase() : agentText.toLowerCase();
    if (subagentTargets.some((t) => t.provider === possibleProvider)) {
      wantsProvider = possibleProvider;
      if (slash > 0) wantsModel = agentText.slice(slash + 1) || wantsModel;
    } else if (!wantsRole && roleDefs[agentText.toLowerCase()]) {
      wantsRole = agentText.toLowerCase();
    } else if (!wantsProvider) {
      wantsProvider = agentText.toLowerCase();
    }
  }
  if (wantsRole && !roleDefs[wantsRole]) {
    return { error: `Unknown subagent role "${wantsRole}". Available roles: ${roleNames().join(", ")}.` };
  }
  let candidates = [...subagentTargets];
  if (wantsProvider) {
    const providerMatches = candidates.filter((t) => t.provider === wantsProvider);
    if (!providerMatches.length) {
      const providers = [...new Set(candidates.map((t) => t.provider))];
      return { error: `No subagent target for provider "${wantsProvider}". Available providers: ${providers.join(", ")}.` };
    }
    candidates = providerMatches;
  }
  if (wantsModel) {
    const withProvider = Boolean(wantsProvider);
    if (withProvider) {
      const base = candidates[0];
      const exact = candidates.find((t) => t.model === wantsModel);
      candidates = [exact || { ...base, model: wantsModel }];
    } else {
      const exact = candidates.filter((t) => t.model === wantsModel);
      if (!exact.length) {
        const models = candidates.map((t) => targetKey(t));
        return { error: `No subagent target uses model "${wantsModel}". Available targets: ${models.join(", ")}.` };
      }
      candidates = exact;
    }
  }
  const primary = currentTarget();
  const roleWanted = wantsRole;
  const explicitTarget = Boolean(wantsProvider || wantsModel);
  const offset = subagentRotation % candidates.length;
  subagentRotation += 1;
  candidates = [...candidates.slice(offset), ...candidates.slice(0, offset)];
  candidates.sort((a, b) => {
    const aRole = roleWanted && Array.isArray(a.roles) && a.roles.includes(roleWanted) ? 0 : 1;
    const bRole = roleWanted && Array.isArray(b.roles) && b.roles.includes(roleWanted) ? 0 : 1;
    if (aRole !== bRole) return aRole - bRole;
    if (!explicitTarget && primary) {
      const aSame = targetKey(a) === targetKey(primary) ? 1 : 0;
      const bSame = targetKey(b) === targetKey(primary) ? 1 : 0;
      if (aSame !== bSame) return aSame - bSame;
    }
    return 0;
  });
  return { role: roleWanted || DEFAULT_ROLE, candidates };
}

async function executeSubagent(call, callId) {
  const prompt = String(call.prompt ?? call.task ?? call.instructions ?? "").trim();
  if (!prompt) {
    return { callId, tool: "subagent", ok: false, text: "Error: subagent needs a non-empty \"prompt\"." };
  }
  const selected = selectSubagentCandidates(call);
  const input = {
    role: typeof call.role === "string" ? call.role : null,
    provider: typeof call.provider === "string" ? call.provider : null,
    model: typeof call.model === "string" ? call.model : null,
    prompt: capText(prompt, 4000),
  };
  if (selected.error) {
    recordToolCall("subagent", callId, input);
    recordToolResult("subagent", callId, { errorMessage: selected.error });
    return { callId, tool: "subagent", ok: false, text: `Error: ${selected.error}` };
  }
  const role = selected.role;
  input.role = role;
  recordToolCall("subagent", callId, input);
  const basePrompt = rolePrompt(role);
  const system =
    `${basePrompt}\n\nYou are a subagent called by another AI agent. Return a complete, concise answer. ` +
    "You have no workspace, file, or shell access. Use only the task and context in the prompt below.";
  const failures = [];
  for (const candidate of selected.candidates) {
    if (cancelled) throw new CancelledError();
    const started = Date.now();
    emitEvent({
      type: "subagent_start",
      role,
      provider: candidate.provider,
      model: candidate.model,
      label: candidate.label || candidate.provider,
    });
    try {
      const reply = await callModel(
        candidate,
        [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
        "subagent"
      );
      const elapsed = Date.now() - started;
      const answer = (reply.content || "").trim();
      emitEvent({
        type: "subagent_finish",
        role,
        provider: candidate.provider,
        model: candidate.model,
        status: "succeeded",
        elapsed_ms: elapsed,
      });
      recordToolResult("subagent", callId, {
        role,
        provider: candidate.provider,
        model: candidate.model,
        answer: capText(answer, 20000),
      });
      return {
        callId,
        tool: "subagent",
        ok: true,
        provider: candidate.provider,
        model: candidate.model,
        text: `SUBAGENT RESULT (role=${role}, provider=${candidate.provider}, model=${candidate.model}):\n${capText(answer, MAX_TOOL_RESULT_CHARS)}`,
      };
    } catch (error) {
      if (error instanceof CancelledError || cancelled) throw new CancelledError();
      const elapsed = Date.now() - started;
      const message = error?.message || String(error);
      failures.push({ provider: candidate.provider, model: candidate.model, error_type: error?.kind || "error", error: message });
      emitEvent({
        type: "subagent_finish",
        role,
        provider: candidate.provider,
        model: candidate.model,
        status: "failed",
        error_type: error?.kind || "error",
        error: message,
        elapsed_ms: elapsed,
      });
    }
  }
  if (cancelled) throw new CancelledError();
  const lines = failures.map((f) => `- ${f.provider}/${f.model}: ${f.error_type} - ${f.error}`).join("\n");
  const message = `All subagent targets failed:\n${lines}`;
  recordToolResult("subagent", callId, { errorMessage: message });
  return { callId, tool: "subagent", ok: false, text: `Error: ${message}` };
}

async function executeTool(call) {
  const tool = String(call.tool || "").trim().toLowerCase();
  const callId = newCallId();
  if (tool === "list_dir" || tool === "list_directory" || tool === "ls") return await toolListDir(call, callId);
  if (tool === "read_file" || tool === "read_files" || tool === "read") return await toolReadFile(call, callId);
  if (tool === "write_file" || tool === "write" || tool === "create_file") return await toolWriteFile(call, callId);
  if (tool === "shell" || tool === "run_terminal_command" || tool === "bash") return await toolShell(call, callId);
  if (tool === "subagent" || tool === "delegate" || tool === "ask_subagent") return await executeSubagent(call, callId);
  const available = subagentTargets.length
    ? "list_dir, read_file, write_file, shell, subagent"
    : "list_dir, read_file, write_file, shell";
  return {
    callId,
    tool,
    text: `Error: unknown tool "${tool}". Available tools: ${available}.`,
  };
}

// ---------------------------------------------------------------------------
// Prompt and tool-call parsing
// ---------------------------------------------------------------------------

function buildSystemPrompt() {
  const roleLines = roleNames()
    .map((name) => `- ${name}: ${(roleDefs[name] && roleDefs[name].description) || "subagent"}`)
    .join("\n");
  const seenTargets = new Set();
  const targetLines = subagentTargets
    .filter((t) => {
      const key = `${t.provider}/${t.model}`;
      if (seenTargets.has(key)) return false;
      seenTargets.add(key);
      return true;
    })
    .map((t) => `- ${t.provider}/${t.model} [${Array.isArray(t.roles) ? t.roles.join(", ") : ""}]`)
    .join("\n");
  const subagentTool = subagentTargets.length
    ? `\n- subagent: {"tool": "subagent", "role": "reviewer", "prompt": "..."} - delegate a self-contained text task to another free model. Optional selectors: "provider", "model", "agent". Subagents have no workspace, file, or shell access, so put all needed context in "prompt". Use this for a second opinion, review, research, or a plan.\n`
    : "";
  const subagentSection = subagentTargets.length
    ? `\n\nSubagent delegation:\nYou can call another free model as a subagent by putting this JSON block in your reply:\n\n\`\`\`json\n{"tool": "subagent", "role": "reviewer", "prompt": "Review the code for bugs."}\n\`\`\`\n\nSubagent roles:\n${roleLines}\n\nAvailable subagent targets:\n${targetLines}\n`
    : "";
  return `You are a coding agent running in FreeHive. Your workspace directory is: ${workspaceReal}

You use tools by putting a JSON code block in your reply, for example:

\`\`\`json
{"tool": "read_file", "path": "src/index.ts"}
\`\`\`

You can call several tools at once with a JSON array:

\`\`\`json
[{"tool": "list_dir", "path": "."}, {"tool": "read_file", "path": "README.md"}]
\`\`\`

Available tools:
- list_dir: {"tool": "list_dir", "path": "."} - list files and folders (path is optional).
- read_file: {"tool": "read_file", "path": "src/main.py"} - read a text file.
- write_file: {"tool": "write_file", "path": "src/main.py", "content": "..."} - create or replace a file. Give the complete new content.
- shell: {"tool": "shell", "command": "pytest -q"} - run a shell command in the workspace (optional "cwd" inside the workspace and "timeout_seconds").
${subagentTool}${subagentSection}
Rules:
- Use paths relative to the workspace root. Paths outside the workspace and every shell command need user approval, which can be denied.
- Read a file before you change it. Make small, correct edits and do not rewrite files without need.
- Never invent file contents or command output. Wait for the TOOL RESULT message.
- After your tool calls you get a message that starts with "TOOL RESULT". Use it to decide the next step.
- When the task is finished, answer the user in plain text with no JSON tool block. Keep the final answer short and clear.
- If a tool is denied or fails, adapt your plan.`;
}

function isToolCall(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) && typeof value.tool === "string";
}

function extractToolCalls(text) {
  const calls = [];
  const tryParse = (body) => {
    let parsed;
    try {
      parsed = JSON.parse(body);
    } catch {
      return;
    }
    if (Array.isArray(parsed)) {
      for (const item of parsed) if (isToolCall(item)) calls.push(item);
    } else if (isToolCall(parsed)) {
      calls.push(parsed);
    }
  };
  const fenceRe = /```[a-zA-Z0-9_-]*[ \t]*\r?\n?([\s\S]*?)```/g;
  let match;
  while ((match = fenceRe.exec(text))) tryParse(match[1].trim());
  if (calls.length === 0) {
    const trimmed = text.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) tryParse(trimmed);
  }
  return calls;
}

function stripFences(text) {
  return text.replace(/```[a-zA-Z0-9_-]*[ \t]*\r?\n?[\s\S]*?```/g, "").trim();
}

// ---------------------------------------------------------------------------
// Model calls
// ---------------------------------------------------------------------------

function contentToText(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  const parts = [];
  for (const part of content) {
    if (typeof part === "string") parts.push(part);
    else if (part && typeof part === "object" && part.type === "text" && typeof part.text === "string") parts.push(part.text);
  }
  return parts.join("");
}

function apiLabel(target) {
  return target?.label || target?.provider || "free provider";
}

function parseRetryAfter(value) {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  return null;
}

const RATE_LIMIT_FIELDS = new Set(["limit", "remaining", "reset"]);
const RATE_LIMIT_METRICS = new Set(["requests", "tokens", "credits"]);
const RATE_LIMIT_WINDOWS = new Set(["second", "minute", "hour", "day", "week", "month"]);

function parseResetSeconds(value) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (/^\d+(?:\.\d+)?$/.test(text)) {
    const num = Number(text);
    return Number.isFinite(num) ? num : null;
  }
  const compact = text.replace(/\s+/g, "");
  const factors = { ms: 0.001, s: 1, m: 60, h: 3600, d: 86400, w: 604800 };
  const re = /(\d+(?:\.\d+)?)(ms|[smhdw])/gi;
  let total = 0;
  let pos = 0;
  let match;
  while ((match = re.exec(compact))) {
    if (match.index !== pos) return null;
    total += Number(match[1]) * factors[match[2].toLowerCase()];
    pos = re.lastIndex;
  }
  return compact && pos === compact.length ? total : null;
}

function rateNumber(text) {
  const trimmed = String(text).trim();
  if (trimmed === "") return trimmed;
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return trimmed;
  return Number.isInteger(num) ? num : num;
}

function parseRateLimitHeaders(headers) {
  if (!headers || typeof headers.forEach !== "function") return null;
  const raw = {};
  const groups = {};
  let retryAfterS = null;
  headers.forEach((value, key) => {
    const name = String(key).toLowerCase();
    const text = String(value);
    if (name === "retry-after") {
      raw[name] = text;
      const seconds = parseRetryAfter(text);
      if (seconds !== null) retryAfterS = seconds;
      return;
    }
    let rest;
    if (name.startsWith("x-ratelimit-")) rest = name.slice("x-ratelimit-".length);
    else if (name.startsWith("ratelimit-")) rest = name.slice("ratelimit-".length);
    else return;
    raw[name] = text;
    const parts = rest.split("-").filter(Boolean);
    if (!parts.length || !RATE_LIMIT_FIELDS.has(parts[0])) return;
    const field = parts[0];
    const metric = parts.slice(1).find((part) => RATE_LIMIT_METRICS.has(part)) || "general";
    const window = parts.slice(1).find((part) => RATE_LIMIT_WINDOWS.has(part)) || null;
    const bucketName = window ? `${metric}_${window}` : metric;
    const bucket = (groups[bucketName] = groups[bucketName] || {});
    if (field === "reset") {
      bucket.reset = text;
      const seconds = parseResetSeconds(text);
      if (seconds !== null) bucket.reset_seconds = seconds;
    } else {
      bucket[field] = rateNumber(text);
    }
  });
  if (!Object.keys(raw).length) return null;
  return { headers: raw, groups, retry_after_s: retryAfterS };
}

function extractUsage(json) {
  const raw = json && typeof json === "object" && json.usage && typeof json.usage === "object" ? json.usage : null;
  if (!raw) return null;
  const usage = {};
  let any = false;
  for (const key of ["prompt_tokens", "completion_tokens", "total_tokens"]) {
    const value = raw[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      usage[key] = Math.trunc(value);
      any = true;
    }
  }
  return any ? usage : null;
}

function emitModelCall(target, scope, started, info) {
  emitEvent({
    type: "model_call",
    scope,
    provider: target?.provider || null,
    model: target?.model || null,
    account: target?.account || null,
    status: typeof info.status === "number" ? info.status : null,
    ok: Boolean(info.ok),
    elapsed_ms: info.elapsedMs ?? Math.max(0, Date.now() - started),
    usage: info.usage || null,
    rate_limit: info.rateLimit || null,
    error_type: info.errorType || null,
    error: info.error ? String(info.error).slice(0, 300) : null,
  });
}

function httpApiError(status, body, target, headers) {
  const provider = target.provider;
  const model = target.model;
  const label = apiLabel(target);
  let detail = "";
  try {
    const parsed = JSON.parse(body);
    const err = parsed?.error;
    if (typeof err === "string") detail = err;
    else if (err && typeof err === "object") detail = err.message || err.code || JSON.stringify(err);
    else if (typeof parsed?.message === "string") detail = parsed.message;
  } catch {
    detail = body;
  }
  detail = String(detail || "").replace(/\s+/g, " ").trim().slice(0, 300);
  const suffix = detail ? `: ${detail}` : "";
  const retryAfter = parseRetryAfter(headers?.get?.("retry-after"));
  if (status === 401 || status === 403) {
    const accountFlag = target.account && target.account !== "default" ? ` --name ${target.account}` : "";
    return new ApiError(
      `${label} rejected the API key (HTTP ${status})${suffix}. Check the key with: fh auth set --provider ${provider}${accountFlag}`,
      { kind: "auth", provider, model, status }
    );
  }
  if (status === 402) {
    return new ApiError(
      `${label} has no remaining quota (HTTP 402)${suffix}. Try another provider.`,
      { kind: "quota", provider, model, status }
    );
  }
  if (status === 404) {
    return new ApiError(
      `${label} returned 404 for model '${model}'${suffix}. Run 'fh models --provider ${provider}' to list models.`,
      { kind: "model_not_found", provider, model, status }
    );
  }
  if (status === 429) {
    const wait = retryAfter !== null ? ` Retry after ${Math.round(retryAfter)}s.` : "";
    return new ApiError(
      `${label} rate limit reached (HTTP 429)${suffix}.${wait}`,
      { kind: "rate_limit", provider, model, status, retryAfter }
    );
  }
  if (status >= 500) {
    return new ApiError(
      `${label} failed with HTTP ${status}${suffix}.`,
      { kind: "server", provider, model, status }
    );
  }
  return new ApiError(`${label} returned HTTP ${status}${suffix}.`, { kind: "http", provider, model, status });
}

function emitProviderError(error, target, scope) {
  const err = error instanceof ApiError ? error : new ApiError(String(error?.message || error), { kind: "provider_error", provider: target?.provider, model: target?.model });
  emitEvent({
    type: "provider_error",
    scope,
    provider: err.provider || target?.provider,
    model: err.model || target?.model,
    account: target?.account || null,
    error_type: err.kind,
    error: err.message,
    status: err.status ?? null,
    retry_after: err.retryAfter ?? null,
  });
}

async function callModel(target, messages, scope = "main") {
  const controller = new AbortController();
  const label = apiLabel(target);
  const timeoutError = new ApiError(`${label} request timed out after ${Math.round(REQUEST_TIMEOUT_MS / 1000)}s`, {
    kind: "timeout",
    provider: target.provider,
    model: target.model,
  });
  const timer = setTimeout(() => controller.abort(timeoutError), REQUEST_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (abortController.signal.aborted) controller.abort();
  else abortController.signal.addEventListener("abort", onAbort, { once: true });
  const baseUrl = String(target.baseUrl || "").replace(/\/+$/, "");
  const rawChatPath = typeof target.chatPath === "string" && target.chatPath ? target.chatPath : "/chat/completions";
  const chatPath = rawChatPath.startsWith("/") ? rawChatPath : `/${rawChatPath}`;
  const chatUrl = `${baseUrl}${chatPath}`;
  const headers = { "Content-Type": "application/json", Accept: "application/json" };
  if (target.extraHeaders && typeof target.extraHeaders === "object") {
    for (const [name, value] of Object.entries(target.extraHeaders)) {
      if (typeof value === "string" && value) headers[name] = value;
    }
  }
  if (target.apiKey) headers.Authorization = `Bearer ${target.apiKey}`;
  if (target.sessionHeader) {
    let firstUser = "";
    for (const message of messages) {
      if (message && message.role === "user" && typeof message.content === "string") {
        firstUser = message.content;
        break;
      }
    }
    headers[target.sessionHeader] = firstUser
      ? createHash("sha256").update(firstUser, "utf8").digest("hex").slice(0, 32)
      : "freehive";
  }
  let response;
  let raw = "";
  const started = Date.now();
  try {
    try {
      response = await fetch(chatUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({ model: target.model, messages, stream: false }),
        signal: controller.signal,
      });
    } catch (error) {
      if (cancelled || abortController.signal.aborted) throw new CancelledError();
      const apiError = controller.signal.aborted
        ? timeoutError
        : new ApiError(`${label} could not be reached at ${baseUrl}: ${error?.cause?.message || error?.message || error}`, {
            kind: "network",
            provider: target.provider,
            model: target.model,
          });
      emitModelCall(target, scope, started, {
        status: null,
        ok: false,
        errorType: apiError.kind,
        error: apiError.message,
      });
      emitProviderError(apiError, target, scope);
      throw apiError;
    }
    try {
      raw = await response.text();
    } catch (error) {
      if (cancelled || abortController.signal.aborted) throw new CancelledError();
      const apiError = controller.signal.aborted
        ? timeoutError
        : new ApiError(`${label} response could not be read: ${error?.message || error}`, {
            kind: "network",
            provider: target.provider,
            model: target.model,
          });
      emitModelCall(target, scope, started, {
        status: response.status,
        ok: false,
        errorType: apiError.kind,
        error: apiError.message,
      });
      emitProviderError(apiError, target, scope);
      throw apiError;
    }
  } finally {
    clearTimeout(timer);
    abortController.signal.removeEventListener("abort", onAbort);
  }
  if (cancelled) throw new CancelledError();
  const rateLimit = parseRateLimitHeaders(response.headers);
  if (!response.ok) {
    const apiError = httpApiError(response.status, raw, target, response.headers);
    emitModelCall(target, scope, started, {
      status: response.status,
      ok: false,
      rateLimit,
      errorType: apiError.kind,
      error: apiError.message,
    });
    emitProviderError(apiError, target, scope);
    throw apiError;
  }
  let json;
  try {
    json = JSON.parse(raw);
  } catch {
    const apiError = new ApiError(`${label} returned invalid JSON for model '${target.model}'.`, {
      kind: "bad_response",
      provider: target.provider,
      model: target.model,
    });
    emitModelCall(target, scope, started, {
      status: response.status,
      ok: false,
      rateLimit,
      errorType: apiError.kind,
      error: apiError.message,
    });
    emitProviderError(apiError, target, scope);
    throw apiError;
  }
  if (json && typeof json === "object" && json.error) {
    const err = json.error;
    const detail = typeof err === "string" ? err : err.message || JSON.stringify(err);
    const apiError = new ApiError(`${label} error: ${String(detail).slice(0, 300)}`, {
      kind: "provider_error",
      provider: target.provider,
      model: target.model,
    });
    emitModelCall(target, scope, started, {
      status: response.status,
      ok: false,
      rateLimit,
      errorType: apiError.kind,
      error: apiError.message,
    });
    emitProviderError(apiError, target, scope);
    throw apiError;
  }
  const choice = Array.isArray(json?.choices) ? json.choices[0] : null;
  if (!choice) {
    const apiError = new ApiError(`${label} returned no choices for model '${target.model}'.`, {
      kind: "bad_response",
      provider: target.provider,
      model: target.model,
    });
    emitModelCall(target, scope, started, {
      status: response.status,
      ok: false,
      rateLimit,
      errorType: apiError.kind,
      error: apiError.message,
    });
    emitProviderError(apiError, target, scope);
    throw apiError;
  }
  const content = contentToText(choice.message?.content ?? choice.text ?? "");
  if (!content.trim()) {
    const apiError = new ApiError(`${label} returned an empty response for model '${target.model}'.`, {
      kind: "bad_response",
      provider: target.provider,
      model: target.model,
    });
    emitModelCall(target, scope, started, {
      status: response.status,
      ok: false,
      rateLimit,
      errorType: apiError.kind,
      error: apiError.message,
    });
    emitProviderError(apiError, target, scope);
    throw apiError;
  }
  const usage = extractUsage(json);
  emitModelCall(target, scope, started, {
    status: response.status,
    ok: true,
    elapsedMs: Date.now() - started,
    usage,
    rateLimit,
  });
  return {
    content,
    finishReason: choice.finish_reason ?? null,
    usage,
  };
}

async function callModelWithFallback(messages) {
  const start = activeTargetIndex;
  if (!fallbackEnabled || targets.length <= 1) {
    return await callModel(targets[start], messages, "main");
  }
  const tried = new Set();
  let lastError = null;
  for (let i = 0; i < targets.length; i += 1) {
    if (cancelled) throw new CancelledError();
    const idx = (start + i) % targets.length;
    if (tried.has(idx)) continue;
    tried.add(idx);
    const target = targets[idx];
    try {
      const reply = await callModel(target, messages, "main");
      if (idx !== activeTargetIndex) {
        const previous = targets[activeTargetIndex];
        if (previous?.provider !== target.provider || previous?.model !== target.model) {
          emitEvent({
            type: "provider_fallback",
            from_provider: previous?.provider || null,
            from_model: previous?.model || null,
            provider: target.provider,
            model: target.model,
          });
        }
        activeTargetIndex = idx;
      }
      return reply;
    } catch (error) {
      if (error instanceof CancelledError || cancelled) throw error;
      lastError = error;
    }
  }
  const detail = lastError?.message || "All provider targets failed.";
  throw new ApiError(`All provider targets failed. Last error: ${detail}`, {
    kind: lastError?.kind || "provider_error",
  });
}

// ---------------------------------------------------------------------------
// History handling
// ---------------------------------------------------------------------------

function isRealUser(message) {
  return message.role === "user" && !message.content.startsWith("TOOL RESULT");
}

function trimHistory(messages) {
  const list = messages.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
  let start = 0;
  while (list.length - start > HISTORY_MAX_MESSAGES) {
    start += 1;
    while (start < list.length - 1 && !isRealUser(list[start])) start += 1;
  }
  let total = 0;
  for (let i = start; i < list.length; i += 1) total += list[i].content.length;
  while (total > HISTORY_MAX_CHARS && start < list.length - 1) {
    total -= list[start].content.length;
    start += 1;
    while (start < list.length - 1 && !isRealUser(list[start])) {
      total -= list[start].content.length;
      start += 1;
    }
  }
  return list.slice(start);
}

async function loadHistory(stateIn) {
  if (!stateIn) return [];
  try {
    const raw = JSON.parse(await fsp.readFile(stateIn, "utf8"));
    if (raw && Array.isArray(raw.messages)) {
      return raw.messages.filter(
        (m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string"
      );
    }
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  return [];
}

// ---------------------------------------------------------------------------
// Run handling
// ---------------------------------------------------------------------------

function validateTargets(list) {
  if (!Array.isArray(list)) return [];
  const normalized = [];
  for (const t of list) {
    if (!t || typeof t !== "object") continue;
    if (typeof t.provider !== "string" || !t.provider) continue;
    const baseUrl = typeof t.baseUrl === "string" ? t.baseUrl : typeof t.base_url === "string" ? t.base_url : "";
    if (!/^https?:\/\//.test(baseUrl)) continue;
    if (typeof t.model !== "string" || !t.model) continue;
    const apiKey = typeof t.apiKey === "string" ? t.apiKey : typeof t.api_key === "string" ? t.api_key : "";
    const rawChatPath =
      typeof t.chatPath === "string" ? t.chatPath : typeof t.chat_path === "string" ? t.chat_path : "/chat/completions";
    let chatPath = rawChatPath.trim() || "/chat/completions";
    if (!chatPath.startsWith("/")) chatPath = `/${chatPath}`;
    const sessionHeader =
      typeof t.sessionHeader === "string" ? t.sessionHeader : typeof t.session_header === "string" ? t.session_header : "";
    const rawExtra = t.extraHeaders !== undefined ? t.extraHeaders : t.extra_headers;
    const extraHeaders = {};
    if (rawExtra && typeof rawExtra === "object" && !Array.isArray(rawExtra)) {
      for (const [name, value] of Object.entries(rawExtra)) {
        const lower = name.toLowerCase();
        if (typeof value !== "string" || !value) continue;
        if (lower === "authorization" || lower === "content-type" || lower === "accept") continue;
        extraHeaders[name] = value;
      }
    }
    const flavor = typeof t.flavor === "string" && t.flavor ? t.flavor : "openai";
    normalized.push({
      provider: t.provider,
      label: typeof t.label === "string" && t.label ? t.label : t.provider,
      baseUrl: baseUrl.replace(/\/+$/, ""),
      apiKey,
      account: typeof t.account === "string" ? t.account : "",
      model: t.model,
      chatPath,
      roles: Array.isArray(t.roles) ? t.roles : ["general"],
      sessionHeader,
      extraHeaders,
      flavor,
    });
  }
  return normalized;
}

async function handleStart(msg) {
  if (cfg) return; // only one start per bridge process
  cfg = msg;
  cancelled = false;
  abortController = new AbortController();
  workspaceReal = fs.realpathSync(cfg.workspace);
  targets = validateTargets(cfg.targets);
  if (!targets.length && cfg.baseUrl && cfg.model) {
    targets = [
      {
        provider: cfg.provider || "provider",
        label: cfg.label || cfg.provider || "provider",
        baseUrl: cfg.baseUrl,
        apiKey: cfg.apiKey || "",
        model: cfg.model,
        chatPath: "/chat/completions",
        roles: ["general"],
      },
    ];
  }
  if (!targets.length) {
    sendLine({
      type: "result",
      status: "failed",
      answer: "",
      error: "No provider targets were supplied to the agent adapter.",
      output: null,
      state_written: false,
      changed_files: [],
    });
    setTimeout(() => process.exit(0), 60);
    return;
  }
  fallbackEnabled = Boolean(cfg.fallback);
  activeTargetIndex = 0;
  subagentTargets = validateTargets(cfg.subagentTargets);
  roleDefs =
    cfg.roles && typeof cfg.roles === "object" && !Array.isArray(cfg.roles)
      ? cfg.roles
      : { [DEFAULT_ROLE]: { description: "General-purpose helper", prompt: FALLBACK_ROLE_PROMPT } };
  if (!roleDefs[DEFAULT_ROLE]) {
    roleDefs[DEFAULT_ROLE] = { description: "General-purpose helper", prompt: FALLBACK_ROLE_PROMPT };
  }
  subagentRotation = 0;

  let status = "failed";
  let answer = "";
  let error = null;
  let stateWritten = false;
  const changedFiles = [];
  let messages = null;

  try {
    const history = await loadHistory(cfg.stateIn);
    const extraSystem = typeof cfg.system === "string" ? cfg.system.trim() : "";
    const systemPrompt = extraSystem
      ? `${buildSystemPrompt()}\n\n${extraSystem}`
      : buildSystemPrompt();
    messages = [
      { role: "system", content: systemPrompt },
      ...history,
      { role: "user", content: String(cfg.prompt ?? "") },
    ];
    emitEvent({
      type: "start",
      agentId: "main",
      provider: currentTarget().provider,
      model: currentTarget().model,
      messageHistoryLength: history.length,
    });

    let finished = false;
    for (let step = 0; step < MAX_STEPS; step += 1) {
      if (cancelled) throw new CancelledError();
      const reply = await callModelWithFallback(messages);
      if (cancelled) throw new CancelledError();
      const content = reply.content || "";
      const calls = extractToolCalls(content);

      if (calls.length === 0) {
        answer = content.trim();
        if (!answer) answer = "(the model returned an empty response)";
        if (reply.finishReason === "length") {
          answer += "\n\n[The response stopped because it reached the model's output limit.]";
        }
        messages.push({ role: "assistant", content: answer });
        finished = true;
        break;
      }

      const narration = stripFences(content);
      if (narration) emitEvent({ type: "text", text: narration });
      messages.push({ role: "assistant", content });

      const results = [];
      for (const call of calls) {
        if (cancelled) throw new CancelledError();
        const result = await executeTool(call);
        if (cancelled) throw new CancelledError();
        results.push(result);
        if (result.tool === "write_file" && result.text.startsWith("{")) {
          const calledPath = String(call.path ?? call.file ?? "");
          if (calledPath && !changedFiles.includes(calledPath)) changedFiles.push(calledPath);
        }
      }
      const combined = results
        .map((r) => `TOOL RESULT (${r.callId}) for ${r.tool}:\n${capText(r.text, MAX_TOOL_RESULT_CHARS)}`)
        .join("\n\n");
      messages.push({ role: "user", content: combined });
    }

    if (!finished) {
      throw new Error(
        `FreeHive run stopped after ${MAX_STEPS} model steps without a final answer. Set FH_AGENT_MAX_STEPS to allow more steps.`
      );
    }

    if (cfg.stateOut) {
      const finalTarget = currentTarget();
      const saved = {
        version: 1,
        provider: finalTarget.provider,
        model: finalTarget.model,
        messages: trimHistory(messages.filter((m) => m.role !== "system")),
      };
      await fsp.writeFile(cfg.stateOut, JSON.stringify(saved), { mode: 0o600 });
      stateWritten = true;
    }
    status = "succeeded";
    error = null;
    emitEvent({ type: "text", text: answer });
    emitEvent({ type: "finish", provider: currentTarget().provider, model: currentTarget().model });
  } catch (caught) {
    if (caught instanceof CancelledError || cancelled) {
      status = "cancelled";
      error = "Run cancelled by user.";
      answer = "";
    } else {
      status = "failed";
      error = caught?.message || String(caught);
      answer = "";
      emitEvent({ type: "error", message: error });
    }
  }

  if (
    status === "failed" &&
    cfg.saveOnFailure &&
    cfg.stateOut &&
    Array.isArray(messages)
  ) {
    try {
      const trimmed = trimHistory(messages.filter((m) => m.role !== "system"));
      if (trimmed.length > 0) {
        const finalTarget = currentTarget();
        const saved = {
          version: 1,
          provider: finalTarget?.provider || null,
          model: finalTarget?.model || null,
          messages: trimmed,
        };
        await fsp.writeFile(cfg.stateOut, JSON.stringify(saved), { mode: 0o600 });
        stateWritten = true;
      }
    } catch {
      // Keep the original failure if the partial context cannot be saved.
    }
  }

  if (status === "succeeded") error = null;
  const finalTarget = currentTarget();
  sendLine({
    type: "result",
    status,
    answer,
    error,
    output:
      status === "succeeded"
        ? { type: "lastMessage", value: [{ role: "assistant", content: [{ type: "text", text: answer }] }] }
        : { type: "error", message: error || "Run failed" },
    provider: finalTarget?.provider || null,
    model: finalTarget?.model || null,
    account: finalTarget?.account || null,
    state_written: stateWritten,
    changed_files: changedFiles,
  });

  // Give stdout a moment to flush, then exit.
  setTimeout(() => process.exit(0), 60);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  if (msg.type === "start") {
    handleStart(msg).catch((err) => {
      sendLine({
        type: "result",
        status: "failed",
        answer: "",
        error: `Adapter error: ${err?.message || err}`,
        output: null,
        state_written: false,
        changed_files: [],
      });
      setTimeout(() => process.exit(0), 60);
    });
  } else if (msg.type === "approval_response") {
    resolveApproval(msg.id, msg.approved);
  } else if (msg.type === "cancel") {
    doCancel();
  }
});

rl.on("close", () => {
  // Parent went away: stop work.
  doCancel();
});
