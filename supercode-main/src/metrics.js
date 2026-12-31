// metrics.js — per-agent usage metrics, read from data/agent-metrics.json.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './config.js';
import * as agents from './agents.js';

const FILE = path.join(ROOT, 'data', 'agent-metrics.json');

function num(...values) {
  for (const v of values) {
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function text(...values) {
  for (const v of values) {
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

function readMetricsFile() {
  let raw;
  try {
    raw = fs.readFileSync(FILE, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return { updatedAt: null, entries: [] };
    throw Object.assign(new Error(`cannot read agent metrics: ${e.message}`), { code: 500 });
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw Object.assign(new Error('agent metrics file is not valid JSON'), { code: 500 });
  }
  const data = parsed && typeof parsed === 'object' ? parsed : {};
  let entries = [];
  if (Array.isArray(data.agents)) entries = data.agents;
  else if (data.agents && typeof data.agents === 'object') {
    entries = Object.entries(data.agents).map(([id, v]) => ({
      id,
      ...(v && typeof v === 'object' ? v : {}),
    }));
  }
  return { updatedAt: data.updatedAt || data.updated_at || null, entries };
}

function normalize(entry) {
  return {
    id: text(entry.id, entry.agentId, entry.agent_id),
    name: text(entry.name, entry.label),
    status: text(entry.status).toLowerCase(),
    creditsRemaining: num(
      entry.creditsRemaining,
      entry.credits_remaining,
      entry.creditsLeft,
      entry.credits_left,
      entry.credits
    ),
    creditsTotal: num(entry.creditsTotal, entry.credits_total, entry.creditsLimit, entry.credits_limit),
    tokensUsed: num(entry.tokensUsed, entry.tokens_used, entry.tokens),
    tokensLimit: num(entry.tokensLimit, entry.tokens_limit, entry.tokensMax, entry.tokens_max),
    requestCount: num(entry.requestCount, entry.request_count, entry.requests),
    lastActive: entry.lastActive || entry.last_active || entry.lastSeen || entry.last_seen || null,
    updatedAt: entry.updatedAt || entry.updated_at || null,
  };
}

/** Merge stored metrics with the registered agent list and live tmux sessions. */
export function list(sessions = []) {
  const { updatedAt, entries } = readMetricsFile();
  const byId = new Map();

  const allAgents = agents.list();
  const shellIds = new Set(allAgents.filter((a) => a.shell).map((a) => a.id));
  for (const a of allAgents) {
    if (!a.shell) byId.set(a.id, { agent: a, rec: null });
  }
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = normalize(entry);
    if (!rec.id || shellIds.has(rec.id)) continue;
    const existing = byId.get(rec.id);
    if (existing) existing.rec = rec;
    else byId.set(rec.id, { agent: null, rec });
  }

  const out = [];
  for (const [id, { agent, rec }] of byId) {
    const live = sessions.filter(
      (s) => !s.foreign && s.agentId === id && !s.dead && s.activity !== 'exited'
    );
    const isShell = !!(agent && agent.shell);
    let status = isShell ? '' : rec ? rec.status : '';
    if (live.some((s) => s.activity === 'busy')) status = 'active';
    else if (live.some((s) => s.activity === 'idle')) status = 'idle';
    if (!status) status = agent && !agent.shell && !agent.available ? 'offline' : 'unknown';

    const name = (agent && agent.label) || (rec && rec.name) || id;
    out.push({
      id,
      name,
      label: name,
      status,
      available: agent ? !!agent.available : null,
      // A plain shell has no model usage; never report tokens/credits/requests for it.
      creditsRemaining: isShell ? null : rec ? rec.creditsRemaining : null,
      creditsTotal: isShell ? null : rec ? rec.creditsTotal : null,
      tokensUsed: isShell ? 0 : rec && rec.tokensUsed !== null ? rec.tokensUsed : 0,
      tokensLimit: isShell ? null : rec ? rec.tokensLimit : null,
      requestCount: isShell ? 0 : rec && rec.requestCount !== null ? rec.requestCount : 0,
      lastActive: isShell ? null : rec ? rec.lastActive : null,
      liveSessions: live.length,
      updatedAt: (rec && rec.updatedAt) || updatedAt || null,
    });
  }

  return { updatedAt, agents: out };
}
