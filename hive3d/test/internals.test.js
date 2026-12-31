import test from 'node:test';
import assert from 'node:assert/strict';

import { ZONE_META } from '../src/model.js';
import {
  agentActivityLines,
  buildInternals,
  computerScreenModel,
  formatDuration,
  taskElapsedMs,
} from '../src/internals.js';

const NOW = Date.parse('2026-12-31T10:00:00Z');

test('formatDuration and taskElapsedMs handle seconds, minutes and stored elapsed', () => {
  assert.equal(formatDuration(0), '0s');
  assert.equal(formatDuration(65000), '1m 5s');
  assert.equal(formatDuration(3725000), '1h 2m');
  assert.equal(formatDuration(-5), '');
  assert.equal(taskElapsedMs({ startedAt: '2026-12-31T09:59:30Z' }, NOW), 30000);
  assert.equal(taskElapsedMs({ startedAt: '2026-12-31T09:59:00Z', finishedAt: '2026-12-31T09:59:20Z' }, NOW), 20000);
  assert.equal(taskElapsedMs({ startedAt: '2026-12-31T09:00:00Z', elapsedMs: 45000 }, NOW), 45000);
  assert.equal(taskElapsedMs(null, NOW), 0);
});

test('activity lines describe a running task from real fields', () => {
  const worker = {
    id: 'p::a',
    name: 'atlas',
    state: 'working',
    route: 'groq / m',
    primaryTask: {
      id: 'task_1',
      title: 'Build the office',
      rawStatus: 'running',
      phase: 'working',
      files: ['src/world.js', 'src/office.js'],
      changedFilesList: ['src/office.js'],
      tests: [{ name: 'unit', type: 'command', command: 'npm test' }],
      requirements: ['20 desks'],
      dependsOn: ['task_0'],
      attempt: 2,
      retries: 1,
      startedAt: '2026-12-31T09:57:00Z',
    },
  };
  const lines = agentActivityLines(worker, NOW);
  assert.ok(lines.some((line) => /Working on "Build the office"/.test(line)));
  assert.ok(lines.some((line) => /Files: src\/world\.js, src\/office\.js/.test(line)));
  assert.ok(lines.some((line) => /1 file changed so far/.test(line)));
  assert.ok(lines.some((line) => /1 check listed/.test(line)));
  assert.ok(lines.some((line) => /Attempt 2 · 1 retry/.test(line)));
  assert.ok(lines.some((line) => /Depends on task_0/.test(line)));
  assert.ok(lines.some((line) => /Started 3m 0s ago/.test(line)));
  const info = buildInternals(worker, { now: NOW });
  assert.equal(info.hasTask, true);
  assert.equal(info.task.elapsedLabel, '3m 0s');
  assert.equal(info.task.activeFiles.length, 2);
  assert.equal(info.color, ZONE_META.working.color);
});

test('failed, succeeded, pending and idle tasks show honest summaries', () => {
  const failed = {
    state: 'failed',
    primaryTask: { id: 't1', title: 'Check render', rawStatus: 'failed', error: 'Timed out.', retries: 2, attempt: 4 },
  };
  const failedLines = agentActivityLines(failed, NOW).join('\n');
  assert.match(failedLines, /Stopped on "Check render"/);
  assert.match(failedLines, /Error: Timed out/);
  assert.match(failedLines, /2 retries/);

  const done = {
    state: 'succeeded',
    primaryTask: {
      id: 't2',
      title: 'Docs',
      rawStatus: 'succeeded',
      answer: 'Added the state table.',
      changedFilesList: ['README.md'],
    },
  };
  const doneLines = agentActivityLines(done, NOW).join('\n');
  assert.match(doneLines, /Finished "Docs"/);
  assert.match(doneLines, /Output: Added the state table/);
  assert.match(doneLines, /1 file changed/);

  const pending = {
    state: 'pending',
    primaryTask: { id: 't3', title: 'Wire UI', rawStatus: 'pending', dependsOn: ['t1', 't2'] },
  };
  const pendingLines = agentActivityLines(pending, NOW).join('\n');
  assert.match(pendingLines, /Queued: "Wire UI"/);
  assert.match(pendingLines, /Waits for t1, t2/);

  const idle = { state: 'idle', primaryTask: null };
  assert.match(agentActivityLines(idle, NOW)[0], /No task assigned/);
  const idleInfo = buildInternals(idle, { now: NOW });
  assert.equal(idleInfo.hasTask, false);
  const freeScreen = computerScreenModel(idle, NOW);
  assert.equal(freeScreen.free, true);
  assert.match(freeScreen.lines.join(' '), /Workstation free/);
});

test('buildInternals lists checks, verification and other tasks for the pop-up', () => {
  const worker = {
    id: 'p::a',
    name: 'a',
    state: 'working',
    route: 'groq / m',
    role: 'coder',
    agentType: 'freehive',
    primaryTask: {
      id: 'task_1',
      title: 'Build office',
      rawStatus: 'running',
      phase: 'verifying',
      files: ['src/world.js'],
      changedFilesList: ['src/world.js'],
      requirements: ['20 desks'],
      tests: [{ name: 'unit', type: 'command', command: 'npm test' }],
      reviewFeedback: 'Keep the door open.',
      verification: { passed: true, tests: [{ name: 'unit', passed: true }] },
    },
    tasks: [
      { id: 'task_1', title: 'Build office', rawStatus: 'running', status: 'working' },
      { id: 'task_2', title: 'Docs', rawStatus: 'pending', status: 'pending' },
    ],
  };
  const info = buildInternals(worker, { now: NOW });
  assert.equal(info.task.phase, 'verifying');
  assert.equal(info.task.verification.tests[0].passed, true);
  assert.equal(info.task.reviewFeedback, 'Keep the door open.');
  assert.deepEqual(info.otherTasks, [{ id: 'task_2', title: 'Docs', rawStatus: 'pending', status: 'pending' }]);
  assert.ok(info.activity.some((line) => /Running checks for "Build office"/.test(line)));
  const screen = computerScreenModel(worker, NOW);
  assert.equal(screen.free, false);
  assert.equal(screen.agentName, 'a');
  assert.equal(screen.taskId, 'task_1');
  assert.ok(screen.lines.length <= 4);
  assert.match(screen.statusLine, /running · verifying/);
});
