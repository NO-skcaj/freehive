// usage.js — real per-provider usage retrieval for FreePi, OpenCode, Freebuff, Clixad and Oh My Pi.
//
// Each provider is read-only and isolated: a missing file, a parse error, a
// timeout or an HTTP failure produces a clear unavailable/error state for that
// provider without affecting the others.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const HOME = os.homedir();

const PROVIDERS = new Set(['freepi', 'opencode', 'freebuff', 'clixad', 'kilo', 'omp']);

const CACHE_TTL_MS = 60_000;
const ERROR_TTL_MS = 15_000;
const REQUEST_TIMEOUT_MS = 8_000;
// Freebuff reports daily allowance in 5-minute units (5 units = 1 hour).
const FREEBUFF_UNITS_PER_HOUR = 5;

const cache = new Map(); // id -> { at, ttl, entry }
const inflight = new Map(); // id -> Promise

/* ---------- small helpers ---------- */

function num(...values) {
  for (const v of values) {
    if (v === null || v === undefined || v === '') continue;
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function int(...values) {
  const n = num(...values);
  return n === null ? null : Math.round(n);
}

function isoFromMs(ms) {
  const n = num(ms);
  if (n === null || n <= 0) return null;
  const d = new Date(n);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e && e.code === 'ENOENT') throw new Error(`missing ${file}`);
    if (e instanceof SyntaxError) throw new Error(`invalid JSON in ${file}`);
    throw e;
  }
}

function failure(id, message, extra = {}) {
  return {
    id,
    creditsRemaining: null,
    creditsTotal: null,
    tokensUsed: null,
    tokensLimit: null,
    requestCount: null,
    lastActive: null,
    updatedAt: new Date().toISOString(),
    source: extra.source || 'unavailable',
    unavailable: true,
    error: String(message || 'usage unavailable'),
    details: extra.details || null,
  };
}

async function fetchJson(url, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  const res = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const err = new Error(res.status === 401 || res.status === 403 ? 'auth expired' : `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  try {
    return await res.json();
  } catch {
    throw new Error('bad response');
  }
}

/* ---------- FreePi ---------- */

function freePiCredentialsPath() {
  return path.join(HOME, '.free-pi', 'agent', 'credentials.json');
}

function freePiBaseUrl() {
  return String(process.env.FREEPI_BASE_URL || 'https://api.freepi.ai').replace(/\/+$/, '');
}

function readFreePiToken() {
  const envKey = ['FREE', 'PI', 'TOKEN'].join('_');
  const envToken = String(process.env[envKey] || '').trim();
  if (envToken) return envToken;
  const creds = readJson(freePiCredentialsPath());
  const token = creds && (creds.token || creds.access_token || creds.jwt);
  if (typeof token !== 'string' || !token.trim()) throw new Error('no FreePi auth token');
  return token.trim();
}

// Cheap latest-activity lookup from the local session log directory.
function freePiLastActive() {
  const root = path.join(HOME, '.free-pi', 'agent', 'sessions');
  let newest = 0;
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
        if (depth < 3) walk(full, depth + 1);
      } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        try {
          const st = fs.statSync(full);
          if (st.mtimeMs > newest) newest = st.mtimeMs;
        } catch { /* skip */ }
      }
    }
  };
  walk(root, 0);
  return newest ? new Date(newest).toISOString() : null;
}

// Fallback: aggregate token usage from the real local session logs.
function freePiLocalFallback() {
  const root = path.join(HOME, '.free-pi', 'agent', 'sessions');
  let tokensUsed = 0;
  let requestCount = 0;
  let found = false;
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
        if (depth < 3) walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue;
      let raw;
      try {
        raw = fs.readFileSync(full, 'utf8');
      } catch {
        continue;
      }
      for (const line of raw.split('\n')) {
        if (!line || !line.includes('"usage"')) continue;
        try {
          const obj = JSON.parse(line);
          const usage = obj && (obj.usage || (obj.message && obj.message.usage));
          if (!usage || typeof usage !== 'object') continue;
          const total = num(usage.totalTokens, usage.total_tokens);
          if (total !== null) {
            tokensUsed += total;
            requestCount += 1;
            found = true;
          }
        } catch { /* skip malformed line */ }
      }
    }
  };
  walk(root, 0);
  if (!found) return null;
  return {
    tokensUsed,
    requestCount,
    lastActive: freePiLastActive(),
  };
}

async function getFreePi() {
  const lastActive = freePiLastActive();
  let token;
  try {
    token = readFreePiToken();
  } catch (e) {
    const local = freePiLocalFallback();
    return failure('freepi', e.message, {
      source: local ? 'local sessions' : 'unavailable',
      details: local ? { ...local, localFallback: true } : null,
    });
  }

  try {
    const stats = await fetchJson(`${freePiBaseUrl()}/me/stats`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    }, 6_000);
    if (!stats || typeof stats !== 'object') throw new Error('unexpected response');

    const lifetime = stats.lifetime && typeof stats.lifetime === 'object' ? stats.lifetime : {};
    const lifetimeTokens = num(
      (num(lifetime.prompt_tokens) || 0) + (num(lifetime.completion_tokens) || 0)
    );
    const todayTokens = num(
      (num(stats.prompt_tokens_today) || 0) + (num(stats.completion_tokens_today) || 0)
    );

    const entry = {
      id: 'freepi',
      creditsRemaining: num(stats.remaining_credits_today),
      creditsTotal: num(stats.allowance_credits),
      creditsLabel: 'Credits used',
      creditsUnit: '',
      tokensUsed: lifetimeTokens !== null && lifetimeTokens > 0 ? lifetimeTokens : todayTokens !== null ? todayTokens : 0,
      tokensLimit: null,
      requestCount: int(lifetime.request_count),
      lastActive,
      updatedAt: new Date().toISOString(),
      source: 'api.freepi.ai/me/stats',
      unavailable: false,
      error: null,
      details: {
        tier: stats.tier || null,
        refillAt: stats.refill_at || null,
        creditCredits: num(stats.credit_credits),
        bonusWalletCredits: num(stats.bonus_wallet_credits),
        spentUsdToday: num(stats.spent_usd_today),
        capUsdToday: num(stats.cap_usd_today),
        promptTokensToday: num(stats.prompt_tokens_today),
        completionTokensToday: num(stats.completion_tokens_today),
        lifetimePromptTokens: num(lifetime.prompt_tokens),
        lifetimeCompletionTokens: num(lifetime.completion_tokens),
        lifetimeRequests: int(lifetime.request_count),
        lane: stats.lane || null,
      },
    };
    return entry;
  } catch (e) {
    const local = freePiLocalFallback();
    const msg = e && e.name === 'TimeoutError' ? 'request timed out' : (e && e.message) || 'usage unavailable';
    if (local) {
      return {
        id: 'freepi',
        creditsRemaining: null,
        creditsTotal: null,
        tokensUsed: local.tokensUsed,
        tokensLimit: null,
        requestCount: local.requestCount,
        lastActive: local.lastActive || lastActive,
        updatedAt: new Date().toISOString(),
        source: 'local sessions',
        unavailable: true,
        error: `live usage unavailable (${msg}); showing local token totals`,
        details: { localFallback: true },
      };
    }
    return failure('freepi', msg);
  }
}

/* ---------- OpenCode ---------- */

function openCodeDbPath() {
  return path.join(HOME, '.local', 'share', 'opencode', 'opencode.db');
}

const OPENCODE_SQL = (table) => `
  select
    count(*) as sessions,
    coalesce(sum(tokens_input), 0) as tokens_input,
    coalesce(sum(tokens_output), 0) as tokens_output,
    coalesce(sum(tokens_reasoning), 0) as tokens_reasoning,
    coalesce(sum(tokens_cache_read), 0) as tokens_cache_read,
    coalesce(sum(tokens_cache_write), 0) as tokens_cache_write,
    coalesce(sum(cost), 0) as cost,
    max(time_updated) as last_updated
  from ${table}
`;

async function readOpenCodeWithNodeSqlite(dbPath) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const hasV2 = db
      .prepare("select name from sqlite_master where type = 'table' and name = 'session_v2'")
      .get();
    const hasV1 = db
      .prepare("select name from sqlite_master where type = 'table' and name = 'session'")
      .get();
    const table = hasV2 ? 'session_v2' : hasV1 ? 'session' : null;
    if (!table) throw new Error('no OpenCode session table');
    return db.prepare(OPENCODE_SQL(table)).get();
  } finally {
    try { db.close(); } catch { /* ignore */ }
  }
}

async function readOpenCodeWithCli(dbPath) {
  const run = async (sql) => {
    const { stdout } = await execFileAsync('sqlite3', ['-json', dbPath, sql], {
      timeout: 5_000,
      maxBuffer: 1024 * 1024,
    });
    const trimmed = stdout.trim();
    return trimmed ? JSON.parse(trimmed) : [];
  };
  const tables = await run(
    "select name from sqlite_master where type = 'table' and name in ('session_v2', 'session')"
  );
  const names = new Set((tables || []).map((r) => r.name));
  const table = names.has('session_v2') ? 'session_v2' : names.has('session') ? 'session' : null;
  if (!table) throw new Error('no OpenCode session table');
  const rows = await run(OPENCODE_SQL(table));
  return (rows && rows[0]) || {};
}

async function openCodeExtras(dbPath) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const since = start.getTime();
  const out = { tokensToday: null, messagesToday: null, freeLimit: null };

  const tokenSql = `
    select
      count(*) as messages,
      coalesce(sum(
        coalesce(json_extract(data, '$.tokens.input'), 0) +
        coalesce(json_extract(data, '$.tokens.output'), 0) +
        coalesce(json_extract(data, '$.tokens.reasoning'), 0) +
        coalesce(json_extract(data, '$.tokens.cache.read'), 0) +
        coalesce(json_extract(data, '$.tokens.cache.write'), 0)
      ), 0) as tokens
    from session_message
    where type = 'assistant'
      and json_extract(data, '$.tokens') is not null
      and time_updated >= ${Number(since)}
  `;
  const limitSql = `
    select time_updated,
      json_extract(data, '$.error.retryAfterMs') as retry_after_ms,
      json_extract(data, '$.error.message') as message
    from session_message
    where json_extract(data, '$.error.type') = 'provider.free-limit'
    order by time_updated desc
    limit 1
  `;

  try {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
      const today = db.prepare(tokenSql).get();
      out.tokensToday = num(today && today.tokens) ?? 0;
      out.messagesToday = int(today && today.messages) ?? 0;
      const lim = db.prepare(limitSql).get();
      if (lim) {
        out.freeLimit = {
          timeUpdated: num(lim.time_updated),
          retryAfterMs: num(lim.retry_after_ms),
          message: typeof lim.message === 'string' ? lim.message : '',
        };
      }
    } finally {
      try { db.close(); } catch { /* ignore */ }
    }
    return out;
  } catch { /* fall through to sqlite3 CLI */ }

  try {
    const run = async (sql) => {
      const { stdout } = await execFileAsync('sqlite3', ['-json', dbPath, sql], {
        timeout: 5_000,
        maxBuffer: 1024 * 1024,
      });
      const text = stdout.trim();
      return text ? JSON.parse(text) : [];
    };
    const todayRows = await run(tokenSql);
    const today = (todayRows && todayRows[0]) || {};
    out.tokensToday = num(today.tokens) ?? 0;
    out.messagesToday = int(today.messages) ?? 0;
    const limRows = await run(limitSql);
    const lim = (limRows && limRows[0]) || null;
    if (lim) {
      out.freeLimit = {
        timeUpdated: num(lim.time_updated),
        retryAfterMs: num(lim.retry_after_ms),
        message: typeof lim.message === 'string' ? lim.message : '',
      };
    }
  } catch { /* extras unavailable */ }
  return out;
}

async function openCodeUsageLimits() {
  try {
    const { stdout } = await execFileAsync(
      'opencode',
      ['api', 'GET', '/api/experimental/usage/limits'],
      { cwd: HOME, timeout: 5_000, maxBuffer: 1024 * 1024, encoding: 'utf8' }
    );
    const parsed = JSON.parse(stdout);
    return parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : null;
  } catch {
    return null;
  }
}

async function getOpenCode() {
  const dbPath = openCodeDbPath();
  if (!fs.existsSync(dbPath)) {
    return failure('opencode', 'OpenCode database not found');
  }

  let row;
  let backend = 'node:sqlite';
  try {
    row = await readOpenCodeWithNodeSqlite(dbPath);
  } catch (e) {
    try {
      row = await readOpenCodeWithCli(dbPath);
      backend = 'sqlite3';
    } catch (e2) {
      const msg = (e2 && e2.message) || (e && e.message) || 'cannot read OpenCode database';
      return failure('opencode', String(msg).split('\n')[0]);
    }
  }

  const ti = num(row.tokens_input) || 0;
  const to = num(row.tokens_output) || 0;
  const tr = num(row.tokens_reasoning) || 0;
  const tcr = num(row.tokens_cache_read) || 0;
  const tcw = num(row.tokens_cache_write) || 0;
  const tokensUsed = ti + to + tr + tcr + tcw;
  const sessions = int(row.sessions) ?? 0;
  const extras = await openCodeExtras(dbPath);
  const limits = await openCodeUsageLimits();
  const go = limits && limits.go && typeof limits.go === 'object' ? limits.go : null;
  const budgets = limits && Array.isArray(limits.budgets) ? limits.budgets : [];

  let creditsRemaining = null;
  let creditsTotal = null;
  let creditsLabel = 'Free tier';
  let creditsUnit = '';
  let creditsStatus = 'Active';
  let unlimited = false;
  let limitReached = false;
  let limitResetAt = null;

  const free = extras.freeLimit;
  if (free && free.timeUpdated) {
    const retry = free.retryAfterMs !== null && free.retryAfterMs !== undefined ? free.retryAfterMs : 3_600_000;
    const reset = free.timeUpdated + Math.max(0, retry);
    if (Date.now() < reset) {
      limitReached = true;
      limitResetAt = new Date(reset).toISOString();
    }
  }

  if (go) {
    const meter = go.rolling || go.weekly || go.monthly;
    if (meter && typeof meter.percent === 'number') {
      creditsRemaining = Math.max(0, Math.round((100 - meter.percent) * 10) / 10);
      creditsTotal = 100;
      creditsLabel = 'Go allowance';
      creditsUnit = '%';
      creditsStatus = null;
      if (meter.limited) limitReached = true;
      if (meter.resetsAt) {
        const d = new Date(meter.resetsAt);
        if (!Number.isNaN(d.getTime())) limitResetAt = d.toISOString();
      }
    }
  }

  if (limitReached) {
    if (!go) creditsLabel = 'Free limit';
    creditsStatus = 'Reached';
  }

  return {
    id: 'opencode',
    creditsRemaining,
    creditsTotal,
    creditsLabel,
    creditsUnit,
    creditsStatus,
    unlimited,
    limitReached,
    limitResetAt,
    tokensUsed,
    tokensLimit: null,
    requestCount: sessions,
    lastActive: isoFromMs(row.last_updated),
    updatedAt: new Date().toISOString(),
    source: `opencode.db (${backend})`,
    unavailable: false,
    error: null,
    details: {
      sessions,
      tokensInput: ti,
      tokensOutput: to,
      tokensReasoning: tr,
      tokensCacheRead: tcr,
      tokensCacheWrite: tcw,
      tokensToday: extras.tokensToday,
      messagesToday: extras.messagesToday,
      cost: num(row.cost),
      limitReached,
      limitResetAt,
      freeLimit: free ? {
        detectedAt: isoFromMs(free.timeUpdated),
        retryAfterMs: free.retryAfterMs,
        message: free.message,
      } : null,
      usageLimits: limits ? {
        workspace: limits.workspace || null,
        go: limits.go || null,
        budgets,
      } : null,
    },
  };
}

/* ---------- Freebuff ---------- */

// Freebuff's usage lives behind the CLI's own auth token. The two read-only
// endpoints below are the same requests the Freebuff TUI and account hub make
// (see /media/FreebuffMonitor).
function freebuffConfigDir() {
  return path.resolve(
    process.env.FREEBUFF_CONFIG_DIR
      ? String(process.env.FREEBUFF_CONFIG_DIR).replace(/^~(?=$|\/)/, HOME)
      : path.join(HOME, '.config', 'manicode')
  );
}

function readFreebuffToken() {
  const envKey = ['FREE', 'BUFF', 'AUTH', 'TOKEN'].join('_');
  const envToken = String(process.env[envKey] || '').trim();
  if (envToken) return envToken;
  const credsPath = path.join(freebuffConfigDir(), 'credentials.json');
  const raw = readJson(credsPath);
  if (!raw || typeof raw !== 'object') throw new Error('no Freebuff auth token');
  for (const key of ['default', 'freebuff']) {
    const account = raw[key];
    if (account && typeof account === 'object') {
      const token = account.authToken;
      if (typeof token === 'string' && token.trim()) return token.trim();
    }
  }
  if (typeof raw.authToken === 'string' && raw.authToken.trim()) return raw.authToken.trim();
  throw new Error('no Freebuff auth token');
}

function parseFreebuffSession(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const freebucks = payload.freebucks && typeof payload.freebucks === 'object' ? payload.freebucks : {};
  const daily = freebucks.daily && typeof freebucks.daily === 'object' ? freebucks.daily : {};
  const wallet = freebucks.wallet && typeof freebucks.wallet === 'object' ? freebucks.wallet : {};
  const windows = payload.freeWindows && typeof payload.freeWindows === 'object' ? payload.freeWindows : {};

  const limit = num(daily.limit);
  const spent = num(daily.spent);
  const remaining = num(daily.remaining, limit !== null && spent !== null ? limit - spent : null);
  const openHours = [];
  if (Array.isArray(daily.openHours)) {
    for (const entry of daily.openHours) {
      if (!entry || typeof entry !== 'object') continue;
      const startsAt = Date.parse(entry.startsAt);
      const endsAt = Date.parse(entry.endsAt);
      const amount = num(entry.amount);
      if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || amount === null) continue;
      openHours.push({ startsAt, endsAt, amount });
    }
  }

  return {
    dailySpent: spent,
    dailyLimit: limit,
    dailyRemaining: remaining,
    dailyResetAt: daily.resetAt || null,
    openHours,
    balance: num(freebucks.balance),
    walletBalance: num(wallet.balance),
    dayUsed: num(windows.dayUsed),
    dayLimit: num(windows.dayLimit),
    weekUsed: num(windows.weekUsed),
    weekLimit: num(windows.weekLimit),
    monthUsed: num(windows.monthUsed),
    monthLimit: num(windows.monthLimit),
    accessTier: payload.accessTier || null,
  };
}

// Freebuff charges each open hour window in full when a session starts. The
// TUI credits back the unused part of every window that is still open, so
// "hours used" is the prorated figure below.
function effectiveFreebuffDailySpent(session, now = Date.now()) {
  const spent = num(session && session.dailySpent);
  if (spent === null) return null;
  const windows = session && Array.isArray(session.openHours) ? session.openHours : [];
  if (!windows.length) return spent;
  const resetAt = session.dailyResetAt ? Date.parse(session.dailyResetAt) : NaN;
  if (Number.isFinite(resetAt) && resetAt <= now) return spent;
  let credit = 0;
  for (const w of windows) {
    if (!w || w.endsAt <= w.startsAt || w.amount <= 0) continue;
    const left = Math.min(1, Math.max(0, (w.endsAt - now) / (w.endsAt - w.startsAt)));
    credit += w.amount * left;
  }
  credit = Math.min(credit, Math.max(0, spent));
  return credit > 0 ? Math.max(0, spent - credit) : spent;
}

function objNum(source, key) {
  return source && typeof source === 'object' ? num(source[key]) : null;
}

function parseFreebuffStats(payload) {
  if (!payload || typeof payload !== 'object') return null;
  const lifetime = payload.lifetime && typeof payload.lifetime === 'object' ? payload.lifetime : null;
  const streak = payload.streak && typeof payload.streak === 'object' ? payload.streak : null;
  if (!lifetime && !streak) return null;
  const peak = lifetime && lifetime.peakDay && typeof lifetime.peakDay === 'object' ? lifetime.peakDay : {};
  return {
    totalTokens: objNum(lifetime, 'totalTokens'),
    inputTokens: objNum(lifetime, 'inputTokens'),
    outputTokens: objNum(lifetime, 'outputTokens'),
    peakDate: peak.date || null,
    peakTokens: objNum(peak, 'tokens'),
    currentStreak: int(streak && streak.current),
    longestStreak: int(streak && streak.longest),
  };
}

async function getFreebuff() {
  let token;
  try {
    token = readFreebuffToken();
  } catch (e) {
    return failure('freebuff', e.message);
  }

  const apiBase = String(process.env.FREEBUFF_API_BASE || 'https://www.codebuff.com').replace(/\/+$/, '');
  const webBase = String(process.env.FREEBUFF_WEB_BASE || 'https://freebuff.com').replace(/\/+$/, '');
  const appName = 'SuperCode';

  const sessionPromise = fetchJson(`${apiBase}/api/v1/freebuff/session`, {
    headers: {
      Authorization: `Bearer ${token}`,
      'User-Agent': `${appName}/0.1.0`,
      'x-freebuff-include-unused-rate-limits': '1',
      Accept: 'application/json',
    },
    method: 'GET',
  }, 12_000).then(parseFreebuffSession);

  const statsPromise = fetchJson(`${webBase}/api/web/usage-summary`, {
    headers: {
      Cookie: ['__Secure-next-auth.session-token', token].join('='),
      Accept: 'application/json',
      'User-Agent': `${appName}/0.1.0`,
    },
    method: 'GET',
  }, 12_000).then(parseFreebuffStats);

  const [sessionRes, statsRes] = await Promise.allSettled([sessionPromise, statsPromise]);

  const session = sessionRes.status === 'fulfilled' ? sessionRes.value : null;
  const stats = statsRes.status === 'fulfilled' ? statsRes.value : null;
  const sessionErr = sessionRes.status === 'rejected' ? sessionRes.reason : null;
  const statsErr = statsRes.status === 'rejected' ? statsRes.reason : null;

  const errMsg = (e) => {
    if (!e) return '';
    if (e.name === 'TimeoutError') return 'request timed out';
    return String(e.message || e).split('\n')[0];
  };

  if (!session && !stats) {
    return failure('freebuff', errMsg(sessionErr) || errMsg(statsErr) || 'usage unavailable');
  }

  const errors = [];
  if (!session) errors.push(`session: ${errMsg(sessionErr)}`);
  if (!stats) errors.push(`lifetime: ${errMsg(statsErr)}`);

  const tokensUsed = stats
    ? (stats.totalTokens !== null
        ? stats.totalTokens
        : (stats.inputTokens || 0) + (stats.outputTokens || 0))
    : null;

  const toHours = (v) => {
    const n = num(v);
    return n === null ? null : Math.round((n / FREEBUFF_UNITS_PER_HOUR) * 100) / 100;
  };

  const effectiveSpent = session ? effectiveFreebuffDailySpent(session) : null;
  const dailyLimit = session ? session.dailyLimit : null;
  const dailyRemaining =
    session && dailyLimit !== null && effectiveSpent !== null
      ? Math.max(0, dailyLimit - effectiveSpent)
      : session
        ? session.dailyRemaining
        : null;

  return {
    id: 'freebuff',
    creditsRemaining: session ? toHours(dailyRemaining) : null,
    creditsTotal: session ? toHours(dailyLimit) : null,
    creditsLabel: 'Hours used',
    creditsUnit: 'h',
    tokensUsed,
    tokensLimit: null,
    requestCount: null,
    lastActive: null,
    updatedAt: new Date().toISOString(),
    source: 'freebuff session + usage-summary',
    unavailable: errors.length > 0,
    error: errors.length ? errors.join('; ') : null,
    details: {
      daily: session
        ? {
            spent: toHours(effectiveSpent),
            limit: toHours(dailyLimit),
            remaining: toHours(dailyRemaining),
            spentUnits: effectiveSpent,
            limitUnits: dailyLimit,
            remainingUnits: dailyRemaining,
            unit: 'hours',
            resetAt: session.dailyResetAt,
          }
        : null,
      balance: session ? toHours(session.balance) : null,
      walletBalance: session ? toHours(session.walletBalance) : null,
      balanceUnit: 'hours',
      windows: session
        ? {
            dayUsed: session.dayUsed,
            dayLimit: session.dayLimit,
            weekUsed: session.weekUsed,
            weekLimit: session.weekLimit,
            monthUsed: session.monthUsed,
            monthLimit: session.monthLimit,
          }
        : null,
      accessTier: session ? session.accessTier : null,
      lifetime: stats,
    },
  };
}

/* ---------- Clixad ---------- */

function clixadConfigPath() {
  return path.join(HOME, '.clixad', 'config.json');
}

function clixadGatewayUrl(config) {
  return String(
    process.env.CLIXAD_GATEWAY_URL ||
      (config && config.tokenGateway) ||
      (config && config.gatewayUrl) ||
      'https://clixad.onrender.com'
  ).replace(/\/+$/, '');
}

function clixadLocalStats() {
  const dir = path.join(HOME, '.clixad', 'sessions');
  let sessions = 0;
  let newest = 0;
  let entries;
  try {
    entries = fs.readdirSync(dir);
  } catch {
    return { sessions: null, lastActive: null };
  }
  for (const name of entries) {
    if (!name.endsWith('.json')) continue;
    sessions += 1;
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
      const when = Date.parse(raw && (raw.updated || raw.started));
      if (Number.isFinite(when) && when > newest) newest = when;
    } catch { /* skip malformed session */ }
  }
  return {
    sessions,
    lastActive: newest ? new Date(newest).toISOString() : null,
  };
}

async function getClixad() {
  let config;
  try {
    config = readJson(clixadConfigPath());
  } catch (e) {
    return failure('clixad', e.message);
  }
  const token = config && typeof config.token === 'string' ? config.token.trim() : '';
  if (!token) return failure('clixad', 'no Clixad auth token');

  const local = clixadLocalStats();
  const base = clixadGatewayUrl(config);
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
    'X-Clixad-Client': 'web',
    'X-Clixad-Ad-Surface': 'web',
  };
  const [walletRes, modelsRes] = await Promise.allSettled([
    fetchJson(`${base}/v1/wallet?premium=1`, { headers }, 6_000),
    fetchJson(`${base}/v1/models`, {
      headers: { Authorization: headers.Authorization, Accept: 'application/json', 'X-Clixad-Client': 'web' },
    }, 6_000),
  ]);
  if (walletRes.status === 'rejected' || !walletRes.value || typeof walletRes.value !== 'object') {
    const e = walletRes.status === 'rejected' ? walletRes.reason : null;
    const msg = e && e.name === 'TimeoutError' ? 'request timed out' : (e && e.message) || 'unexpected response';
    return failure('clixad', msg, {
      source: local.sessions ? 'local sessions' : 'unavailable',
      details: local.sessions ? { localFallback: true, sessions: local.sessions } : null,
    });
  }
  const wallet = walletRes.value;
  const models = modelsRes.status === 'fulfilled' && modelsRes.value && Array.isArray(modelsRes.value.data)
    ? modelsRes.value.data
    : [];

  const free = wallet.free_tier && typeof wallet.free_tier === 'object' ? wallet.free_tier : null;
  const premium = wallet.premium && typeof wallet.premium === 'object' ? wallet.premium : null;
  const balance = num(wallet.balance);
  const turnsLeft = free && free.turns_left && typeof free.turns_left === 'object' ? free.turns_left : null;
  const modelLabel = (id) => {
    const row = models.find((m) => m && m.id === id);
    return row && typeof row.label === 'string' && row.label.trim() ? row.label.trim() : id;
  };
  const configuredModel = typeof config.model === 'string' ? config.model.trim() : '';
  let freeModelId = '';
  if (turnsLeft && configuredModel && Number(turnsLeft[configuredModel]) > 0) {
    freeModelId = configuredModel;
  } else if (turnsLeft && free && typeof free.recommended === 'string' && Number(turnsLeft[free.recommended]) > 0) {
    freeModelId = free.recommended;
  } else if (turnsLeft) {
    freeModelId = Object.keys(turnsLeft).find((id) => Number(turnsLeft[id]) > 0) || configuredModel;
  }
  const freeMessagesLeft = freeModelId && turnsLeft ? int(turnsLeft[freeModelId]) : null;
  const dailyCredits = free ? num(free.daily_credits) : null;
  const extraCredits = free ? num(free.extra_credits) : null;
  const creditsLeft = free ? num(free.credits_left) : null;
  let freeMessagesTotal = null;
  if (freeMessagesLeft !== null && freeMessagesLeft >= 0) {
    const totalCreditsToday = (dailyCredits || 0) + (extraCredits || 0);
    if (creditsLeft !== null && creditsLeft > 0 && totalCreditsToday > 0) {
      freeMessagesTotal = Math.max(freeMessagesLeft, Math.round((freeMessagesLeft * totalCreditsToday) / creditsLeft));
    } else {
      freeMessagesTotal = freeMessagesLeft;
    }
  }

  return {
    id: 'clixad',
    creditsRemaining: balance,
    creditsTotal: null,
    creditsLabel: 'Credits',
    creditsUnit: '',
    tokensUsed: null,
    tokensLimit: null,
    requestCount: local.sessions,
    lastActive: local.lastActive,
    updatedAt: new Date().toISOString(),
    source: 'clixad /v1/wallet',
    unavailable: false,
    error: null,
    details: {
      clixad: true,
      balance,
      freeTier: free
        ? {
            models: Array.isArray(free.models) ? free.models : [],
            dailyCredits: num(free.daily_credits),
            creditsLeft: num(free.credits_left),
            turnsLeft: free.turns_left && typeof free.turns_left === 'object' ? free.turns_left : null,
            recommended: free.recommended || null,
            withAd: !!free.with_ad,
            adNeeded: !!free.ad_needed,
            consentNeeded: !!free.consent_needed,
          }
        : null,
      premium: premium ? { unlocked: !!premium.unlocked, credits: num(premium.credits) } : null,
      freeMessages: freeModelId
        ? {
            model: freeModelId,
            label: modelLabel(freeModelId),
            messagesLeft: freeMessagesLeft,
            totalMessages: freeMessagesTotal,
            usedMessages: freeMessagesTotal !== null ? Math.max(0, freeMessagesTotal - freeMessagesLeft) : null,
          }
        : null,
      adsToday: int(wallet.ads_today),
      earnedUsdToday: num(wallet.earned_usd_today),
      maxRewardUsdPerDay: num(wallet.max_reward_usd_per_day),
      grantPerAd: num(wallet.grant_per_ad),
      spendable: wallet.spendable && typeof wallet.spendable === 'object' ? wallet.spendable : null,
      ledger: Array.isArray(wallet.ledger) ? wallet.ledger.slice(0, 5) : [],
    },
  };
}

/* ---------- Kilo ---------- */

// Documented rate limit for Kilo's free models (200 requests per hour).
// Signed-in accounts share the allowance; a 429/quota error from the gateway
// still overrides this local estimate when it is active.
const KILO_HOURLY_FREE_LIMIT = 200;

function kiloDbPath() {
  return path.join(HOME, '.local', 'share', 'kilo', 'kilo.db');
}

const KILO_SQL = `
  select
    count(*) as sessions,
    coalesce(sum(tokens_input), 0) as tokens_input,
    coalesce(sum(tokens_output), 0) as tokens_output,
    coalesce(sum(tokens_reasoning), 0) as tokens_reasoning,
    coalesce(sum(tokens_cache_read), 0) as tokens_cache_read,
    coalesce(sum(tokens_cache_write), 0) as tokens_cache_write,
    coalesce(sum(cost), 0) as cost,
    max(time_updated) as last_updated
  from session
`;

function kiloJson(text) {
  if (typeof text !== 'string' || !text.trim()) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function kiloModelIsFree(modelID) {
  return /(?:^|[/:-])free\b/i.test(String(modelID || ''));
}

function kiloLimitErrorKind(statusCode, message, body) {
  const msg = String(message || '').toLowerCase();
  const title = String((body && body.error && typeof body.error === 'object' && body.error.title) || '').toLowerCase();
  const errorType = String((body && body.error_type) || '').toLowerCase();
  if (statusCode === 402 || msg.includes('add credits') || title.includes('credits required')) return 'credits';
  if (
    statusCode === 429 ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('promotion_model_limit_reached') ||
    errorType === 'rate_limit_exceeded'
  ) {
    return 'rate';
  }
  if (/limit exceeded|daily limit|quota|resets? /.test(msg)) return 'quota';
  return null;
}

function kiloResetAt({ message, headers, body, kind, errorAt }) {
  const msg = String(message || '');
  // Example: "$250.06 of $250.00 used; resets 2026-12-29T00:00:00.000Z."
  const iso = /resets?\s+(?:at\s+)?(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2}))/i.exec(msg);
  if (iso) {
    const ms = Date.parse(iso[1]);
    if (Number.isFinite(ms)) return ms;
  }
  if (body && typeof body === 'object') {
    for (const key of ['resets_at', 'resetsAt', 'reset_at', 'resetAt']) {
      const v = body[key];
      if (typeof v === 'number' && Number.isFinite(v)) return v > 1e12 ? v : v * 1000;
      if (typeof v === 'string') {
        const ms = Date.parse(v);
        if (Number.isFinite(ms)) return ms;
      }
    }
  }
  const lower = {};
  for (const [k, v] of Object.entries(headers || {})) lower[String(k).toLowerCase()] = v;
  const retryMs = num(lower['retry-after-ms']);
  if (retryMs !== null && retryMs >= 0) return errorAt + retryMs;
  const retry = lower['retry-after'];
  if (retry !== undefined && retry !== null && retry !== '') {
    const secs = num(retry);
    if (secs !== null && secs >= 0) return errorAt + secs * 1000;
    const when = Date.parse(String(retry));
    if (Number.isFinite(when)) return when;
  }
  if (kind === 'rate') return errorAt + 3_600_000;
  if (kind === 'quota') {
    if (/daily/i.test(msg)) {
      const d = new Date(errorAt);
      d.setUTCHours(24, 0, 0, 0);
      return d.getTime();
    }
    return errorAt + 3_600_000;
  }
  return null;
}

function readKiloMessages(db) {
  const now = Date.now();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const hourAgo = now - 3_600_000;
  const role = "json_extract(data, '$.role') = 'assistant'";
  const out = {
    totalRequests: null,
    requestsToday: null,
    tokensToday: null,
    freeRequestsLastHour: null,
    oldestFreeRequestLastHour: null,
    errors: [],
    freeSuccessAt: null,
    lastModel: null,
  };

  const totals = db.prepare(`select count(*) as c from message where ${role}`).get();
  out.totalRequests = int(totals && totals.c);

  const today = db.prepare(`
    select
      count(*) as requests,
      coalesce(sum(
        coalesce(json_extract(data, '$.tokens.input'), 0) +
        coalesce(json_extract(data, '$.tokens.output'), 0) +
        coalesce(json_extract(data, '$.tokens.reasoning'), 0) +
        coalesce(json_extract(data, '$.tokens.cache.read'), 0) +
        coalesce(json_extract(data, '$.tokens.cache.write'), 0)
      ), 0) as tokens
    from message
    where ${role} and time_created >= ${Number(dayStart.getTime())}
  `).get();
  out.requestsToday = int(today && today.requests);
  out.tokensToday = num(today && today.tokens) ?? 0;

  const hourRows = db
    .prepare(`
      select time_created, json_extract(data, '$.modelID') as model
      from message
      where ${role} and time_created >= ${Number(hourAgo)}
      order by time_created asc
    `)
    .all();
  let freeCount = 0;
  let oldest = null;
  for (const r of hourRows) {
    if (!kiloModelIsFree(r.model)) continue;
    freeCount += 1;
    if (oldest === null) oldest = num(r.time_created);
  }
  out.freeRequestsLastHour = freeCount;
  out.oldestFreeRequestLastHour = oldest;

  const errRows = db
    .prepare(`
      select time_created, time_updated, data
      from message
      where ${role} and json_extract(data, '$.error') is not null
      order by time_updated desc
      limit 25
    `)
    .all();
  for (const r of errRows) {
    const d = kiloJson(r.data);
    const e = d && d.error;
    if (!e || typeof e !== 'object') continue;
    const info = e.data && typeof e.data === 'object' ? e.data : {};
    const statusCode = num(info.statusCode);
    const message = typeof info.message === 'string' ? info.message : '';
    const body = kiloJson(info.responseBody);
    const errorAt = num(r.time_updated) ?? num(r.time_created) ?? num(d.time && d.time.completed) ?? 0;
    const kind = kiloLimitErrorKind(statusCode, message, body);
    if (!kind) continue;
    out.errors.push({
      at: errorAt,
      statusCode,
      kind,
      message,
      modelID: typeof d.modelID === 'string' ? d.modelID : '',
      agent: typeof d.agent === 'string' ? d.agent : '',
      resetAt: kiloResetAt({ message, headers: info.responseHeaders, body, kind, errorAt }),
      balance: body && body.error && typeof body.error === 'object' ? num(body.error.balance) : null,
    });
  }

  const lastSuccessFree = db
    .prepare(`
      select max(time_updated) as t from message
      where ${role} and json_extract(data, '$.error') is null
        and lower(coalesce(json_extract(data, '$.modelID'), '')) like '%free%'
    `)
    .get();
  out.freeSuccessAt = num(lastSuccessFree && lastSuccessFree.t);

  const lastRow = db
    .prepare(`
      select json_extract(data, '$.modelID') as model
      from message
      where ${role}
      order by time_updated desc
      limit 1
    `)
    .get();
  out.lastModel = lastRow && typeof lastRow.model === 'string' ? lastRow.model : null;

  return out;
}

// Account balance (and team) come from the CLI itself; errors are harmless.
async function kiloProfile() {
  try {
    const { stdout } = await execFileAsync('kilo', ['profile', '--json'], {
      timeout: 6_000,
      maxBuffer: 256 * 1024,
      encoding: 'utf8',
    });
    const text = String(stdout || '').trim();
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    const parsed = kiloJson(start >= 0 && end > start ? text.slice(start, end + 1) : text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

async function getKilo() {
  let dbPath;
  try {
    dbPath = kiloDbPath();
    if (!fs.existsSync(dbPath)) {
      return failure('kilo', 'Kilo database not found');
    }
  } catch (e) {
    return failure('kilo', e.message);
  }

  const profilePromise = kiloProfile();

  let row;
  let extras = null;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
      row = db.prepare(KILO_SQL).get();
      try {
        extras = readKiloMessages(db);
      } catch {
        extras = null;
      }
    } finally {
      try { db.close(); } catch { /* ignore */ }
    }
  } catch (e) {
    const msg = (e && e.message) || 'cannot read Kilo database';
    return failure('kilo', String(msg).split('\n')[0]);
  }

  const profile = await profilePromise;
  const now = Date.now();

  const ti = num(row.tokens_input) || 0;
  const to = num(row.tokens_output) || 0;
  const tr = num(row.tokens_reasoning) || 0;
  const tcr = num(row.tokens_cache_read) || 0;
  const tcw = num(row.tokens_cache_write) || 0;
  const tokensUsed = ti + to + tr + tcr + tcw;
  const sessions = int(row.sessions) ?? 0;
  const cost = num(row.cost);
  const lastUpdated = num(row.last_updated);

  const errors = extras ? extras.errors : [];
  const creditError = errors.find((e) => e.kind === 'credits') || null;
  const freeSuccessAt = extras ? extras.freeSuccessAt : null;

  // The newest active free-model limit error wins. A later successful free
  // request clears it (Auto Free rotates to another upstream model).
  let freeLimitError = null;
  for (const e of errors) {
    if (e.kind === 'credits') continue;
    if (!kiloModelIsFree(e.modelID)) continue;
    const active =
      e.resetAt !== null
        ? now < e.resetAt
        : now < e.at + (e.kind === 'rate' ? 3_600_000 : 15 * 60_000);
    if (!active) continue;
    if (freeSuccessAt !== null && freeSuccessAt > e.at) continue;
    freeLimitError = e;
    break;
  }

  let balance = profile ? num(profile.balance) : null;
  if (balance === null && creditError && creditError.balance !== null) balance = creditError.balance;

  let limitReached = false;
  let limitResetAt = null;
  let creditsRemaining = null;
  let creditsTotal = null;
  let creditsLabel = 'Free requests / hour';
  let creditsUnit = '';
  let creditsStatus = null;

  if (freeLimitError) {
    limitReached = true;
    limitResetAt = freeLimitError.resetAt ? new Date(freeLimitError.resetAt).toISOString() : null;
    creditsLabel = 'Free limit';
    creditsRemaining = 0;
    creditsTotal = KILO_HOURLY_FREE_LIMIT;
    creditsStatus = 'Reached';
  } else if (extras && extras.freeRequestsLastHour !== null) {
    creditsTotal = KILO_HOURLY_FREE_LIMIT;
    creditsRemaining = Math.max(0, creditsTotal - Math.max(0, extras.freeRequestsLastHour));
  } else {
    creditsRemaining = balance;
    creditsLabel = 'Credits';
    creditsStatus = balance !== null && balance <= 0 ? 'Free models only' : null;
  }

  const dailyResetAt =
    extras && extras.oldestFreeRequestLastHour !== null
      ? new Date(extras.oldestFreeRequestLastHour + 3_600_000).toISOString()
      : null;

  return {
    id: 'kilo',
    creditsRemaining,
    creditsTotal,
    creditsLabel,
    creditsUnit,
    creditsStatus,
    unlimited: false,
    limitReached,
    limitResetAt,
    tokensUsed,
    tokensLimit: null,
    requestCount: extras && extras.totalRequests !== null ? extras.totalRequests : sessions,
    lastActive: isoFromMs(lastUpdated),
    updatedAt: new Date().toISOString(),
    source: profile ? 'kilo.db + profile' : 'kilo.db (sessions, messages)',
    unavailable: false,
    error: null,
    details: {
      kilo: true,
      sessions,
      requests: extras ? extras.totalRequests : null,
      requestsToday: extras ? extras.requestsToday : null,
      tokensToday: extras ? extras.tokensToday : null,
      freeRequestsLastHour: extras ? extras.freeRequestsLastHour : null,
      freeRequestsPerHour: KILO_HOURLY_FREE_LIMIT,
      balance,
      balanceScope: profile && typeof profile.balanceScope === 'string' ? profile.balanceScope : null,
      tokensInput: ti,
      tokensOutput: to,
      tokensReasoning: tr,
      tokensCacheRead: tcr,
      tokensCacheWrite: tcw,
      costUsd: cost,
      lastUpdated: isoFromMs(lastUpdated),
      lastModel: extras ? extras.lastModel : null,
      daily: dailyResetAt ? { resetAt: dailyResetAt } : null,
      limitReached,
      limitResetAt,
      freeLimit: freeLimitError
        ? {
            detectedAt: isoFromMs(freeLimitError.at),
            resetAt: freeLimitError.resetAt ? new Date(freeLimitError.resetAt).toISOString() : null,
            statusCode: freeLimitError.statusCode,
            message: freeLimitError.message,
            modelID: freeLimitError.modelID,
            agent: freeLimitError.agent,
          }
        : null,
      creditError: creditError
        ? {
            detectedAt: isoFromMs(creditError.at),
            statusCode: creditError.statusCode,
            message: creditError.message,
            modelID: creditError.modelID,
            agent: creditError.agent,
          }
        : null,
    },
  };
}

/* ---------- Oh My Pi ---------- */

// `omp usage --json` reports timestamps as epoch seconds, epoch milliseconds,
// or ISO strings. Convert any of them to an ISO string (null when unusable).
function isoFromOmpTs(value) {
  if (typeof value === 'string' && !/^-?\d+(\.\d+)?$/.test(value.trim())) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const n = num(value);
  if (n === null || n <= 0) return null;
  const d = new Date(n < 1e12 ? n * 1000 : n);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

async function getOmp() {
  try {
    const { stdout } = await execFileAsync('omp', ['usage', '--json'], {
      cwd: HOME,
      timeout: 15_000,
      maxBuffer: 16 * 1024 * 1024,
      encoding: 'utf8',
    });
    let parsed;
    try {
      parsed = JSON.parse(stdout);
    } catch {
      return failure('omp', 'omp usage returned invalid JSON', { source: 'omp usage --json' });
    }
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.reports)) {
      return failure('omp', 'omp usage returned no reports', { source: 'omp usage --json' });
    }
    if (parsed.reports.length === 0) {
      return failure('omp', 'no omp usage reports', { source: 'omp usage --json' });
    }

    const ompLimits = [];
    const limitMeta = [];
    const reportedProviders = [];
    const accounts = [];
    const excludedProviders = [];

    for (const report of parsed.reports) {
      if (!report || typeof report !== 'object') continue;
      const provider = typeof report.provider === 'string' ? report.provider : null;
      if (provider !== null && provider.toLowerCase() !== 'omp' && PROVIDERS.has(provider.toLowerCase())) {
        excludedProviders.push(provider);
        continue;
      }
      if (provider !== null) reportedProviders.push(provider);
      const metadata = report.metadata && typeof report.metadata === 'object' ? report.metadata : {};
      accounts.push({ provider, account: metadata.email || metadata.accountId || null });
      if (!Array.isArray(report.limits)) continue;
      for (const limit of report.limits) {
        if (!limit || typeof limit !== 'object') continue;
        const amount = limit.amount;
        if (!amount || typeof amount !== 'object' || Array.isArray(amount)) continue;
        const used = num(amount.used);
        const limitTotal = num(amount.limit);
        const remaining = num(amount.remaining);
        const rawUsedFraction = num(amount.usedFraction);
        const usedFraction = rawUsedFraction === null ? null : Math.min(1, Math.max(0, rawUsedFraction));
        const entry = {
          id: limit.id ?? null,
          label: limit.label ?? null,
          windowId: limit.window?.id ?? limit.scope?.windowId ?? null,
          windowLabel: limit.window?.label ?? null,
          resetsAt: isoFromOmpTs(limit.window?.resetsAt),
          used,
          limit: limitTotal,
          remaining,
          usedFraction,
          unit: amount.unit ?? null,
          status: String(limit.status ?? ''),
        };
        let remainingFraction = num(amount.remainingFraction);
        if (remainingFraction !== null) remainingFraction = Math.min(1, Math.max(0, remainingFraction));
        if (remainingFraction === null && usedFraction !== null) remainingFraction = 1 - usedFraction;
        if (remainingFraction === null && limitTotal !== null && limitTotal > 0 && remaining !== null) {
          remainingFraction = Math.min(1, Math.max(0, remaining / limitTotal));
        }
        ompLimits.push(entry);
        limitMeta.push(remainingFraction);
      }
    }

    // Tightest = highest usedFraction, tie-break lowest remainingFraction.
    let tightestIndex = -1;
    for (let i = 0; i < ompLimits.length; i++) {
      const candidate = ompLimits[i];
      if (tightestIndex === -1) {
        tightestIndex = i;
        continue;
      }
      const best = ompLimits[tightestIndex];
      if (candidate.usedFraction !== null && (best.usedFraction === null || candidate.usedFraction > best.usedFraction)) {
        tightestIndex = i;
      } else if (
        candidate.usedFraction !== null &&
        best.usedFraction !== null &&
        candidate.usedFraction === best.usedFraction &&
        (limitMeta[i] ?? Infinity) < (limitMeta[tightestIndex] ?? Infinity)
      ) {
        tightestIndex = i;
      }
    }
    const tightest = tightestIndex >= 0 ? ompLimits[tightestIndex] : null;

    let creditsRemaining = null;
    let creditsTotal = null;
    let creditsLabel = 'Usage limits';
    let creditsUnit = '';
    let creditsStatus = null;

    if (tightest && typeof tightest.limit === 'number' && tightest.limit > 0) {
      creditsTotal = tightest.limit;
      creditsRemaining = tightest.remaining ?? (tightest.used !== null ? tightest.limit - tightest.used : null);
      creditsLabel = tightest.label || tightest.windowLabel || 'Usage limit';
      creditsUnit = tightest.unit || '';
    } else if (tightest && tightest.usedFraction !== null) {
      creditsTotal = 100;
      creditsRemaining = Math.round((1 - tightest.usedFraction) * 1000) / 10;
      creditsLabel = tightest.label || tightest.windowLabel || 'Usage limit';
      creditsUnit = '%';
    }

    let limitReached = false;
    let limitResetAt = null;
    for (const entry of ompLimits) {
      const reached =
        (entry.usedFraction !== null && entry.usedFraction >= 1) ||
        entry.status.toLowerCase() === 'exceeded' ||
        entry.status.toLowerCase() === 'exhausted' ||
        (entry.remaining === 0 && typeof entry.limit === 'number');
      if (reached) {
        limitReached = true;
        limitResetAt = entry.resetsAt ?? null;
        break;
      }
    }
    if (limitReached) creditsStatus = 'Reached';

    return {
      id: 'omp',
      creditsRemaining,
      creditsTotal,
      creditsLabel,
      creditsUnit,
      creditsStatus,
      unlimited: false,
      limitReached,
      limitResetAt,
      tokensUsed: null,
      tokensLimit: null,
      requestCount: null,
      lastActive: isoFromMs(parsed.fetchedAt) ?? isoFromMs(parsed.generatedAt) ?? null,
      updatedAt: new Date().toISOString(),
      source: 'omp usage --json',
      unavailable: false,
      error: null,
      details: {
        ompLimits,
        reportedProviders,
        accounts,
        excludedProviders,
        noLimitsReported: ompLimits.length === 0,
        generatedAt: isoFromMs(parsed.generatedAt),
      },
    };
  } catch (e) {
    const msg = (e && e.message) || 'omp usage failed';
    return failure('omp', String(msg).split('\n')[0], { source: 'omp usage --json' });
  }
}

/* ---------- cache + merge ---------- */

const FETCHERS = {
  freepi: getFreePi,
  opencode: getOpenCode,
  freebuff: getFreebuff,
  clixad: getClixad,
  kilo: getKilo,
  omp: getOmp,
};

async function getProviderUsage(id) {
  if (!PROVIDERS.has(id)) return null;
  const cached = cache.get(id);
  if (cached && Date.now() - cached.at < cached.ttl) return cached.entry;

  if (inflight.has(id)) return inflight.get(id);

  const promise = (async () => {
    let entry;
    try {
      entry = await FETCHERS[id]();
    } catch (e) {
      entry = failure(id, (e && e.message) || 'usage unavailable');
    }
    if (!entry || typeof entry !== 'object') entry = failure(id, 'usage unavailable');
    if (!entry.id) entry.id = id;
    const ttl = entry.unavailable ? ERROR_TTL_MS : CACHE_TTL_MS;
    cache.set(id, { at: Date.now(), ttl, entry });
    return entry;
  })().finally(() => {
    inflight.delete(id);
  });

  inflight.set(id, promise);
  return promise;
}

/**
 * Merge live provider usage into the stored agent-metrics list.
 * Keeps the existing API response shape and adds additive fields.
 */
export async function mergeAgents(baseAgents = []) {
  const results = await Promise.allSettled(
    Array.from(PROVIDERS).map(async (id) => [id, await getProviderUsage(id)])
  );
  const live = new Map();
  for (const r of results) {
    if (r.status === 'fulfilled' && r.value && r.value[0]) live.set(r.value[0], r.value[1]);
  }

  return baseAgents.map((agent) => {
    const entry = live.get(agent.id);
    if (!entry) return agent;

    return {
      ...agent,
      creditsRemaining: entry.creditsRemaining,
      creditsTotal: entry.creditsTotal,
      creditsLabel: entry.creditsLabel || agent.creditsLabel || null,
      creditsUnit: entry.creditsUnit || agent.creditsUnit || '',
      creditsStatus: entry.creditsStatus || agent.creditsStatus || null,
      unlimited: !!(entry.unlimited || agent.unlimited),
      limitReached: !!(entry.limitReached || agent.limitReached),
      limitResetAt: entry.limitResetAt || agent.limitResetAt || null,
      tokensUsed: entry.tokensUsed,
      tokensLimit: entry.tokensLimit,
      requestCount: entry.requestCount,
      lastActive: entry.lastActive,
      updatedAt: entry.updatedAt || agent.updatedAt || null,
      source: entry.source,
      unavailable: !!entry.unavailable,
      error: entry.error || null,
      details: entry.details || null,
    };
  });
}

export function clearCache() {
  cache.clear();
}
