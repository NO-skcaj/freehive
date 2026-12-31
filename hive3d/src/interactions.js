// Contextual agent dialogue and small helpers for in-world interactions.
// Pure module so it can be tested under node --test.

function shorten(value, max) {
  const s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s;
}

function pick(list, n) {
  const i = ((Math.trunc(n) % list.length) + list.length) % list.length;
  return list[i];
}

const CHEERS = [
  "Woo! You've got this!",
  'Let\'s go, FreeHive!',
  'Speed run time! Nice moves.',
  'Keep exploring. The campus is yours!',
];

const HIGH_FIVES = [
  'High five!',
  'Up top! Nice one.',
  'Yeah! That is the spirit.',
  'Robots love a good high five.',
];

export function buildAgentLine(worker, kind, ctx) {
  const w = worker || {};
  const c = ctx || {};
  const n = Math.max(0, Math.trunc(Number(c.count) || 0));
  const task = w.primaryTask || null;
  const title = task && task.title ? shorten(task.title, 42) : 'my next task';
  const state = w.state || 'idle';

  if (kind === 'cheer') return pick(CHEERS, n);
  if (kind === 'highfive') {
    if (n > 1) return 'High five #' + n + '! Keep them coming.';
    return pick(HIGH_FIVES, n);
  }
  if (kind === 'retry') return 'Restarting "' + title + '" now. Thanks, friend!';
  if (kind === 'cancel') return 'Okay, stopping "' + title + '".';

  if (state === 'working') {
    return pick(
      [
        'On it: "' + title + '". Watch the sparks fly.',
        'Deep in "' + title + '". I am in the zone!',
        'Building "' + title + '" right now. Speed is good.',
      ],
      n,
    );
  }

  if (state === 'pending') {
    if (task && Array.isArray(task.dependsOn) && task.dependsOn.length) {
      return 'Waiting on ' + shorten(task.dependsOn[0], 14) + ' before "' + title + '".';
    }
    return pick(
      [
        'Queued for "' + title + '". I will be up soon.',
        'Waiting my turn for "' + title + '".',
        'Next in line for "' + title + '". Wish me luck!',
      ],
      n,
    );
  }

  if (state === 'failed') {
    const error = task && task.error ? shorten(task.error, 34) : '';
    if (error) return '"' + title + '" hit a snag: ' + error.replace(/[.…]+$/, '') + '. Retry me?';
    return pick(
      [
        '"' + title + '" is blocked. Press Retry and I will go again.',
        'In the Repair Bay after "' + title + '". One retry, please.',
      ],
      n,
    );
  }

  if (state === 'succeeded') {
    return pick(
      [
        '"' + title + '" is done. Come see the garden!',
        'All green on "' + title + '". High five?',
        'Finished "' + title + '". What a run!',
      ],
      n,
    );
  }

  return pick(
    [
      'No task yet. I am ready when the plan is.',
      'Standing by. Give me a task and watch me go.',
      'Idle but charged up. Explore the campus!',
    ],
    n,
  );
}

// Which Project Console plan buttons apply to the selected project. Mirrors
// the Projects page: a plan can be edited, approved or revised after the
// orchestrator drafts it, and stopped while planning or running.
export function planControls(scene) {
  const s = scene || {};
  const status = s.planStatus ? String(s.planStatus).toLowerCase() : '';
  const total = s.progress ? Number(s.progress.total) || 0 : 0;
  const busy = !!s.planning || status === 'running' || status === 'planning';
  const canEdit = total > 0 && ['awaiting_approval', 'draft', 'failed'].includes(status);
  return {
    status,
    busy,
    canPlan: !busy,
    canApprove: canEdit,
    canRevise: canEdit,
    canStop: busy,
  };
}

export function nextHighFiveCount(counts, workerId) {
  const map = counts && typeof counts === 'object' ? counts : {};
  const next = (Number(map[workerId]) || 0) + 1;
  return { map: { ...map, [workerId]: next }, count: next };
}
