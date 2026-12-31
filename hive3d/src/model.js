// Pure mapping from FreeHive /api/projects data to Hive 3D scene models.
// This module has no DOM or Three.js imports so it can be tested in Node.

export const ZONE_ORDER = ['working', 'pending', 'failed', 'succeeded', 'idle'];

export const ZONE_META = {
  working: {
    id: 'working',
    stateLabel: 'Working',
    zoneName: 'Workshop',
    color: '#ffb454',
    signSub: 'Agents at work',
    legendSub: 'Running a task',
    floor: 0x2b2216,
  },
  pending: {
    id: 'pending',
    stateLabel: 'Pending',
    zoneName: 'Waiting Lounge',
    color: '#5aa9ff',
    signSub: 'Waiting for a turn',
    legendSub: 'Queued or waiting',
    floor: 0x14212e,
  },
  failed: {
    id: 'failed',
    stateLabel: 'Failed',
    zoneName: 'Repair Bay',
    color: '#ff6b6b',
    signSub: 'Failed or blocked',
    legendSub: 'Failed, cancelled or skipped',
    floor: 0x2a1818,
  },
  succeeded: {
    id: 'succeeded',
    stateLabel: 'Done',
    zoneName: 'Completion Garden',
    color: '#7bd88f',
    signSub: 'Finished work',
    legendSub: 'Task succeeded',
    floor: 0x15251b,
  },
  idle: {
    id: 'idle',
    stateLabel: 'Idle',
    zoneName: 'Standby Dock',
    color: '#b48cff',
    signSub: 'No task assigned',
    legendSub: 'Agent has no task yet',
    floor: 0x1f1b2e,
  },
};

// Positions and footprints of the five zones in the 3D scene (X/Z plane, Y up).
export const ZONE_LAYOUT = {
  working: { x: -16.0, z: -12.0, w: 11.2, d: 7.2 },
  pending: { x: 0, z: -17.5, w: 11.2, d: 7.2 },
  succeeded: { x: 16.0, z: -12.0, w: 11.2, d: 7.2 },
  failed: { x: -16.0, z: 9.5, w: 11.2, d: 7.2 },
  idle: { x: 16.0, z: 9.5, w: 11.2, d: 7.2 },
};

export const PLAN_COLORS = {
  running: '#4ea1ff',
  succeeded: '#7bd88f',
  failed: '#ff6b6b',
  cancelled: '#e8b84a',
  interrupted: '#e8b84a',
  none: '#6f8aa8',
};

export function planColor(status) {
  const key = String(status || '').toLowerCase();
  return PLAN_COLORS[key] || PLAN_COLORS.none;
}

// Raw task status -> visual state (which environment the worker stands in).
const STATUS_TO_VISUAL = {
  running: 'working',
  pending: 'pending',
  succeeded: 'succeeded',
  failed: 'failed',
  cancelled: 'failed',
  skipped: 'failed',
};

// A failed or blocked task needs attention before queued work, and queued work
// before finished work. A running task always wins.
const STATE_PRIORITY = ['working', 'failed', 'pending', 'succeeded'];
const RAW_RANK = { running: 0, failed: 0, cancelled: 1, skipped: 2, pending: 0, succeeded: 0 };

export function taskVisualState(status) {
  return STATUS_TO_VISUAL[String(status || '').toLowerCase()] || null;
}

export function pickPrimaryTask(tasks) {
  let best = null;
  let bestRank = Infinity;
  for (const task of tasks || []) {
    if (!task || typeof task !== 'object') continue;
    const raw = String(task.status || '').toLowerCase();
    const visual = taskVisualState(raw);
    if (!visual) continue;
    const rank = STATE_PRIORITY.indexOf(visual) * 10 + (RAW_RANK[raw] ?? 3);
    if (rank < bestRank) {
      bestRank = rank;
      best = task;
    }
  }
  return best;
}

function text(value) {
  return value === null || value === undefined ? '' : String(value);
}

function agentRoute(agentType, provider, model) {
  const p = text(provider);
  const m = text(model);
  if (agentType === 'freehive') {
    return (p || 'auto') + (m ? ' / ' + m : '');
  }
  return agentType + (m && m !== agentType ? ' / ' + m : '');
}

function listOfText(value) {
  return Array.isArray(value) ? value.map(text).filter((item) => item.length > 0) : [];
}

function testView(item, index) {
  if (typeof item === 'string') return { name: item, type: 'answer', command: '' };
  if (!item || typeof item !== 'object') return { name: 'Check ' + (index + 1), type: 'answer', command: '' };
  const command = text(item.command);
  return {
    name: text(item.name || command || 'Check ' + (index + 1)),
    type: text(item.type || (command ? 'command' : 'answer')),
    command,
  };
}

function verificationView(value) {
  if (!value || typeof value !== 'object') return null;
  const tests = Array.isArray(value.tests)
    ? value.tests.map((item, index) => {
      const t = item && typeof item === 'object' ? item : {};
      return {
        name: text(t.name || t.command || 'Check ' + (index + 1)),
        passed: t.passed === true || t.ok === true,
        command: text(t.command),
        output: text(t.output),
      };
    })
    : [];
  return {
    passed: value.passed === true || value.ok === true,
    error: text(value.error),
    tests,
  };
}

function taskView(task) {
  const rawStatus = text(task.status || 'pending').toLowerCase();
  const changedFilesList = listOfText(task.changed_files);
  return {
    id: text(task.id),
    title: text(task.title || task.id || 'Task'),
    role: text(task.role || ''),
    rawStatus,
    status: taskVisualState(rawStatus) || 'pending',
    error: text(task.error),
    hint: text(task.hint),
    retries: Number(task.retries) || 0,
    dependsOn: listOfText(task.depends_on),
    agent: text(task.agent),
    changedFiles: changedFilesList.length,
    changedFilesList,
    prompt: text(task.prompt),
    answer: text(task.answer),
    files: listOfText(task.files),
    fileMode: text(task.file_mode),
    readOnly: task.read_only === true,
    requirements: listOfText(task.requirements),
    tests: Array.isArray(task.tests) ? task.tests.map(testView) : [],
    phase: text(task.phase).toLowerCase(),
    attempt: Number(task.attempt) || 0,
    provider: text(task.provider),
    model: text(task.model),
    agentType: text(task.agent_type),
    startedAt: text(task.started_at),
    finishedAt: text(task.finished_at),
    elapsedMs: Number(task.elapsed_ms) || 0,
    verification: verificationView(task.verification),
    reviewFeedback: text(task.review_feedback),
    testFailures: Number(task.test_failures) || 0,
    testRestarts: Number(task.test_restarts) || 0,
  };
}

export function buildProjectScene(project) {
  const src = project && typeof project === 'object' ? project : {};
  const name = text(src.name || 'project');
  const plan = src.plan && typeof src.plan === 'object' ? src.plan : null;
  const rawTasks = plan && Array.isArray(plan.tasks)
    ? plan.tasks.filter((task) => task && typeof task === 'object')
    : [];
  const rawAgents = Array.isArray(src.agents)
    ? src.agents.filter((agent) => agent && typeof agent === 'object' && agent.name)
    : [];
  const agentNames = new Set(rawAgents.map((agent) => text(agent.name)));

  const zones = {};
  for (const zoneId of ZONE_ORDER) {
    zones[zoneId] = { workers: [], taskCount: 0, unassignedTaskCount: 0 };
  }

  const allViews = rawTasks.map(taskView);
  const viewById = new Map(allViews.map((view, index) => [text(rawTasks[index].id) + '#' + index, view]));
  const viewsByAgent = new Map(rawAgents.map((agent) => [text(agent.name), []]));
  const rawByAgent = new Map(rawAgents.map((agent) => [text(agent.name), []]));
  const unassignedTasks = [];

  rawTasks.forEach((task, index) => {
    const view = viewById.get(text(task.id) + '#' + index);
    const zoneId = view.status;
    zones[zoneId].taskCount += 1;
    const agentName = view.agent;
    if (agentName && agentNames.has(agentName)) {
      viewsByAgent.get(agentName).push(view);
      rawByAgent.get(agentName).push(task);
    } else {
      unassignedTasks.push(view);
      zones[zoneId].unassignedTaskCount += 1;
    }
  });

  const workers = rawAgents.map((agent) => {
    const agentName = text(agent.name);
    const tasks = viewsByAgent.get(agentName);
    const primaryRaw = pickPrimaryTask(rawByAgent.get(agentName));
    const primaryId = primaryRaw ? text(primaryRaw.id) : '';
    const primaryTask = primaryRaw
      ? tasks.find((task) => task.id === primaryId) || tasks[0] || null
      : null;
    const state = primaryTask ? primaryTask.status : 'idle';
    const agentType = text(agent.agent || 'freehive');
    const provider = text(agent.provider);
    const model = text(agent.model);
    const worker = {
      id: name + '::' + agentName,
      name: agentName,
      agentType,
      role: text(agent.role || 'general'),
      provider,
      model,
      route: agentRoute(agentType, provider, model),
      state,
      zone: state,
      primaryTask,
      tasks,
    };
    zones[state].workers.push(worker);
    return worker;
  });

  const progress = {
    total: allViews.length,
    done: 0,
    running: 0,
    pending: 0,
    failed: 0,
    succeeded: 0,
    cancelled: 0,
    skipped: 0,
  };
  for (const view of allViews) {
    const raw = view.rawStatus;
    if (raw === 'succeeded') {
      progress.succeeded += 1;
      progress.done += 1;
    } else if (raw === 'running') {
      progress.running += 1;
    } else if (raw === 'pending') {
      progress.pending += 1;
    } else if (raw === 'failed' || raw === 'cancelled' || raw === 'skipped') {
      progress.failed += 1;
      if (raw === 'cancelled') progress.cancelled += 1;
      if (raw === 'skipped') progress.skipped += 1;
    }
  }

  const planStatus = plan ? text(plan.status) || null : null;
  const planning = planStatus === 'running' && rawTasks.length === 0;
  const orch = plan && plan.orchestrator && typeof plan.orchestrator === 'object' ? plan.orchestrator : {};

  return {
    name,
    description: text(src.description),
    directory: text(src.directory),
    orchestrator: text(src.orchestrator || 'freebuff'),
    model: text(src.model),
    exists: src.exists !== false,
    planStatus,
    planGoal: plan ? text(plan.goal) : '',
    planSummary: plan ? text(plan.summary) : '',
    planError: plan ? text(plan.error) : '',
    planPath: plan ? text(plan.plan_path) : '',
    orchestratorRoute: orch.provider || orch.model
      ? text(orch.provider || orch.id || '') + (orch.model ? ' / ' + text(orch.model) : '')
      : text(orch.id || src.orchestrator || 'freebuff'),
    planning,
    progress,
    zones,
    workers,
    unassignedTasks,
  };
}

export function buildWorldModel(payload, selectedName) {
  const projects = Array.isArray(payload)
    ? payload
    : payload && Array.isArray(payload.projects)
      ? payload.projects
      : [];
  const list = projects
    .filter((project) => project && typeof project === 'object' && project.name)
    .map((project) => ({
      name: text(project.name),
      description: text(project.description),
      planStatus: text(project.plan_status || (project.plan && project.plan.status) || '') || null,
      agentCount: Array.isArray(project.agents) ? project.agents.length : 0,
    }));
  let selected = null;
  if (projects.length) {
    const wanted = list.find((project) => project.name === selectedName);
    const raw = projects.find((project) => project && project.name === (wanted ? wanted.name : projects[0].name)) || projects[0];
    selected = buildProjectScene(raw);
  }
  return { projects: list, selected };
}
