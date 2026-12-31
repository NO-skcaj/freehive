// FreeHive API client and token storage for Hive 3D.

const TOKEN_KEY = 'fh_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch (e) {
    return '';
  }
}

export function storeToken(token) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch (e) {
    // Storage can be blocked in some private browsing modes.
  }
}

async function parseResponse(response) {
  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    data = null;
  }
  if (response.status === 401) {
    const err = new Error('Access token required');
    err.unauthorized = true;
    throw err;
  }
  if (!response.ok) {
    const err = new Error((data && (data.error || data.message)) || 'HTTP ' + response.status);
    err.status = response.status;
    throw err;
  }
  return data;
}

const REQUEST_TIMEOUT_MS = 10000;

async function apiRequest(method, path, body, token) {
  const headers = { 'X-FH-Token': token || '', Accept: 'application/json' };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const init = { method, cache: 'no-store', headers, signal: controller.signal };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  let response;
  try {
    response = await fetch(path, init);
  } catch (e) {
    const err = new Error(
      e && e.name === 'AbortError'
        ? 'The FreeHive service did not respond within 10 seconds.'
        : 'Could not reach the FreeHive service.'
    );
    err.offline = !(e && e.name === 'AbortError');
    err.timeout = !!(e && e.name === 'AbortError');
    throw err;
  } finally {
    clearTimeout(timer);
  }
  return parseResponse(response);
}

export async function fetchProjects(token) {
  const data = await apiRequest('GET', '/api/projects', undefined, token);
  return data || { projects: [] };
}

// action: "restart" -> POST /api/projects/<name>/tasks/restart  { task, dependents }
// action: "cancel"  -> POST /api/projects/<name>/tasks/cancel   { task }
export function postProjectAction(projectName, action, body, token) {
  const suffix = action === 'restart' ? '/tasks/restart' : '/tasks/cancel';
  const path = '/api/projects/' + encodeURIComponent(projectName) + suffix;
  return apiRequest('POST', path, body || {}, token);
}

export function createProject(body, token) {
  return apiRequest('POST', '/api/projects', body || {}, token);
}

// Project Console commands for the Projects system:
// plan, approve, cancelPlan, revise, addAgent, removeAgent, removeProject.
export function runProjectCommand(projectName, command, body, token) {
  const base = '/api/projects/' + encodeURIComponent(projectName);
  switch (command) {
    case 'plan':
      return apiRequest('POST', base + '/plan', body || {}, token);
    case 'approve':
      return apiRequest('POST', base + '/plan/approve', {}, token);
    case 'cancelPlan':
      return apiRequest('POST', base + '/plan/cancel', {}, token);
    case 'revise':
      return apiRequest('POST', base + '/plan/revise', body || {}, token);
    case 'addAgent':
      return apiRequest('POST', base + '/agents', body || {}, token);
    case 'removeAgent':
      return apiRequest('DELETE', base + '/agents/' + encodeURIComponent((body && body.name) || ''), undefined, token);
    case 'removeProject':
      return apiRequest('DELETE', base, undefined, token);
    default:
      return Promise.reject(new Error('Unknown project command: ' + command));
  }
}
