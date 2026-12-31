import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZONE_ORDER,
  buildProjectScene,
  buildWorldModel,
  pickPrimaryTask,
  planColor,
  taskVisualState,
} from '../src/model.js';
import { DEMO_PAYLOAD } from '../src/demo.js';

test('task statuses map to visual states', () => {
  assert.equal(taskVisualState('running'), 'working');
  assert.equal(taskVisualState('pending'), 'pending');
  assert.equal(taskVisualState('succeeded'), 'succeeded');
  assert.equal(taskVisualState('failed'), 'failed');
  assert.equal(taskVisualState('cancelled'), 'failed');
  assert.equal(taskVisualState('skipped'), 'failed');
  assert.equal(taskVisualState('unknown'), null);
  assert.equal(taskVisualState(null), null);
});

test('primary task follows state priority', () => {
  const running = { id: 'task_1', status: 'running' };
  const failed = { id: 'task_2', status: 'failed' };
  const pending = { id: 'task_3', status: 'pending' };
  const succeeded = { id: 'task_4', status: 'succeeded' };
  assert.equal(pickPrimaryTask([succeeded, pending, failed, running]).id, 'task_1');
  assert.equal(pickPrimaryTask([succeeded, pending, failed]).id, 'task_2');
  assert.equal(pickPrimaryTask([succeeded, pending]).id, 'task_3');
  assert.equal(pickPrimaryTask([succeeded]).id, 'task_4');
  assert.equal(pickPrimaryTask([]), null);
  assert.equal(pickPrimaryTask([{ id: 'x', status: 'weird' }]), null);
});

test('worker state and zone come from assigned tasks', () => {
  const project = {
    name: 'demo',
    agents: [
      { name: 'a', agent: 'freehive', role: 'coder', provider: 'groq', model: 'm' },
      { name: 'b', agent: 'omp', role: 'tester' },
    ],
    plan: {
      status: 'running',
      tasks: [
        { id: 'task_1', title: 'one', status: 'running', agent: 'a' },
        { id: 'task_2', title: 'two', status: 'failed', agent: 'a' },
        { id: 'task_3', title: 'three', status: 'pending', agent: 'b' },
      ],
    },
  };
  const scene = buildProjectScene(project);
  const a = scene.workers.find((w) => w.name === 'a');
  const b = scene.workers.find((w) => w.name === 'b');
  assert.equal(a.state, 'working');
  assert.equal(a.primaryTask.rawStatus, 'running');
  assert.equal(a.route, 'groq / m');
  assert.equal(b.state, 'pending');
  assert.equal(b.route, 'omp');
  assert.deepEqual(scene.zones.working.workers.map((w) => w.name), ['a']);
  assert.deepEqual(scene.zones.pending.workers.map((w) => w.name), ['b']);
  assert.equal(scene.progress.running, 1);
  assert.equal(scene.progress.pending, 1);
  assert.equal(scene.progress.failed, 1);
  assert.equal(scene.progress.total, 3);
});

test('agents without tasks are idle and do not count as failed', () => {
  const scene = buildProjectScene({
    name: 'p',
    agents: [{ name: 'solo', agent: 'freehive', role: 'general' }],
    plan: null,
  });
  assert.equal(scene.workers.length, 1);
  assert.equal(scene.workers[0].state, 'idle');
  assert.equal(scene.zones.idle.workers.length, 1);
  assert.equal(scene.planStatus, null);
  assert.equal(scene.planning, false);
  assert.equal(scene.progress.total, 0);
});

test('taskView exposes prompt, checks, files, stage and verification internals', () => {
  const scene = buildProjectScene({
    name: 'p',
    agents: [{ name: 'a', agent: 'freehive', role: 'coder', provider: 'groq', model: 'm' }],
    plan: {
      status: 'running',
      tasks: [{
        id: 'task_1',
        title: 'Build office',
        prompt: 'Make a walk-in office.',
        status: 'running',
        agent: 'a',
        files: ['src/world.js', 'src/office.js'],
        file_mode: 'write',
        read_only: false,
        requirements: ['20 desks', 'Click screens'],
        tests: [{ name: 'unit', command: 'npm test', type: 'command' }],
        phase: 'verifying',
        attempt: 2,
        retries: 1,
        started_at: '2026-12-31T09:00:00Z',
        elapsed_ms: 45000,
        changed_files: ['src/world.js'],
        review_feedback: 'Keep the door open.',
        verification: {
          passed: false,
          error: '',
          tests: [{ name: 'unit', passed: true, command: 'npm test', output: 'ok' }],
        },
      }],
    },
  });
  const task = scene.zones.working.workers[0].primaryTask;
  assert.equal(task.prompt, 'Make a walk-in office.');
  assert.deepEqual(task.files, ['src/world.js', 'src/office.js']);
  assert.deepEqual(task.requirements, ['20 desks', 'Click screens']);
  assert.deepEqual(task.tests, [{ name: 'unit', type: 'command', command: 'npm test' }]);
  assert.equal(task.phase, 'verifying');
  assert.equal(task.attempt, 2);
  assert.equal(task.retries, 1);
  assert.equal(task.changedFiles, 1);
  assert.deepEqual(task.changedFilesList, ['src/world.js']);
  assert.equal(task.elapsedMs, 45000);
  assert.equal(task.reviewFeedback, 'Keep the door open.');
  assert.equal(task.verification.passed, false);
  assert.equal(task.verification.tests[0].passed, true);
});

test('planning mode is detected while tasks are empty', () => {
  const scene = buildProjectScene({
    name: 'p',
    agents: [],
    plan: { status: 'running', goal: 'go', tasks: [] },
  });
  assert.equal(scene.planning, true);
  assert.equal(scene.planStatus, 'running');
  assert.equal(scene.workers.length, 0);
});

test('unassigned tasks count in zones but create no worker', () => {
  const scene = buildProjectScene({
    name: 'p',
    agents: [{ name: 'w1', agent: 'freehive', role: 'coder' }],
    plan: {
      status: 'running',
      tasks: [
        { id: 'task_1', title: 'mine', status: 'running', agent: 'w1' },
        { id: 'task_2', title: 'open', status: 'pending', agent: null },
        { id: 'task_3', title: 'ghost', status: 'failed', agent: 'not-an-agent' },
        { id: 'task_4', title: 'skipped', status: 'skipped', agent: 'w1' },
      ],
    },
  });
  assert.equal(scene.workers.length, 1);
  assert.equal(scene.zones.working.taskCount, 1);
  assert.equal(scene.zones.pending.taskCount, 1);
  assert.equal(scene.zones.pending.unassignedTaskCount, 1);
  assert.equal(scene.zones.failed.taskCount, 2);
  assert.equal(scene.zones.failed.unassignedTaskCount, 1);
  assert.equal(scene.unassignedTasks.length, 2);
  assert.equal(scene.workers[0].state, 'working');
});

test('failed beats pending, pending beats succeeded', () => {
  const failed = buildProjectScene({
    name: 'p',
    agents: [{ name: 'a', agent: 'freehive', role: 'coder' }],
    plan: { status: 'running', tasks: [
      { id: 'task_1', title: 'ok', status: 'succeeded', agent: 'a' },
      { id: 'task_2', title: 'queued', status: 'pending', agent: 'a' },
      { id: 'task_3', title: 'boom', status: 'failed', agent: 'a' },
    ] },
  });
  assert.equal(failed.workers[0].state, 'failed');
  const pending = buildProjectScene({
    name: 'p',
    agents: [{ name: 'a', agent: 'freehive', role: 'coder' }],
    plan: { status: 'running', tasks: [
      { id: 'task_1', title: 'ok', status: 'succeeded', agent: 'a' },
      { id: 'task_2', title: 'queued', status: 'pending', agent: 'a' },
    ] },
  });
  assert.equal(pending.workers[0].state, 'pending');
});

test('demo data covers every zone and an open task', () => {
  const model = buildWorldModel(DEMO_PAYLOAD, 'hive3d-demo');
  assert.equal(model.projects.length, 3);
  const scene = model.selected;
  assert.equal(scene.name, 'hive3d-demo');
  const counts = ZONE_ORDER.map((zoneId) => scene.zones[zoneId].workers.length);
  assert.deepEqual(counts, [2, 2, 2, 2, 1]);
  assert.equal(scene.unassignedTasks.length, 1);
  assert.equal(scene.zones.pending.taskCount, 3);
  assert.equal(scene.workers.length, 9);
  assert.equal(scene.planning, false);
  assert.equal(scene.planStatus, 'running');
  for (const worker of scene.workers) {
    assert.ok(worker.id.includes('::'));
    assert.ok(ZONE_ORDER.includes(worker.state));
  }
});

test('world model falls back to the first project and handles empty payloads', () => {
  const fallback = buildWorldModel(DEMO_PAYLOAD, 'does-not-exist');
  assert.equal(fallback.selected.name, 'hive3d-demo');
  const empty = buildWorldModel({ projects: [] }, 'anything');
  assert.equal(empty.selected, null);
  assert.deepEqual(empty.projects, []);
  assert.equal(planColor('running'), '#4ea1ff');
  assert.equal(planColor('unknown'), planColor(null));
});
