// Deterministic sample projects for ?demo=1. The data mirrors the shape of
// GET /api/projects and covers every worker state, planning and open tasks.

function task(id, title, role, status, extra) {
  return Object.assign(
    {
      id,
      title,
      prompt: title,
      role,
      status,
      agent: null,
      agent_type: null,
      provider: null,
      model: null,
      files: [],
      file_mode: 'write',
      read_only: false,
      depends_on: [],
    },
    extra || {},
  );
}

// Running demo tasks start shortly before the page loads so elapsed times on
// the Workshop computer screens stay realistic.
function startedMinutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60000).toISOString();
}

const demoPlan = {
  status: 'running',
  goal: 'Build an interactive 3D campus for FreeHive Projects.',
  plan_path: null,
  plan_file: null,
  summary:
    'Five workstreams: the zone terrain, animated workers, the overlay UI, the production bundle, and browser checks. Release notes are written after the checks pass.',
  tasks: [
    task('task_1', 'Build the zone terrain generator', 'coder', 'running', {
      agent: 'atlas',
      agent_type: 'freebuff-tui',
      provider: 'freebuff-tui',
      model: 'freebuff-tui',
      prompt: 'Build the walk-in Workshop office floor plan and the zone terrain generator. Keep the campus bounds, platform heights and movement rules unchanged.',
      requirements: [
        'All 20 workstations sit inside the Workshop room',
        'Platform height stays at 0.42 m',
        'Campus bounds stay inside the map view',
      ],
      tests: [
        { name: 'World tests', type: 'command', command: 'node --test test/world.test.js' },
      ],
      phase: 'working',
      attempt: 1,
      files: ['src/world.js', 'src/layout.js'],
      changed_files: ['hive3d/src/layout.js'],
      started_at: startedMinutesAgo(7),
    }),
    task('task_2', 'Animate workers per state', 'coder', 'running', {
      agent: 'bolt',
      agent_type: 'freehive',
      provider: 'groq',
      model: 'openai/gpt-oss-120b',
      prompt: 'Animate each agent state: typing at the desk computers, waiting, repairs, celebration and standby. Keep reduced motion calm.',
      requirements: [
        'Each state has a clear animation loop',
        'Working agents type at their desk and face their monitor',
        'Reduced motion stays calm',
      ],
      tests: [
        { name: 'Model tests', type: 'command', command: 'node --test test/model.test.js' },
      ],
      phase: 'verifying',
      attempt: 2,
      retries: 1,
      files: ['src/world.js'],
      changed_files: ['hive3d/src/world.js'],
      started_at: startedMinutesAgo(3),
    }),
    task('task_3', 'Wire the zone legend and counts', 'coder', 'pending', {
      agent: 'brick',
      agent_type: 'freehive',
      provider: 'openrouter',
      model: 'qwen/qwen3-coder:free',
      files: ['src/main.js'],
      depends_on: ['task_1'],
    }),
    task('task_4', 'Review worker state mapping', 'reviewer', 'pending', {
      agent: 'crane',
      agent_type: 'freehive',
      provider: 'freebuff',
      model: 'freebuff/mini',
      file_mode: 'read',
      files: ['src/model.js'],
      depends_on: ['task_2'],
    }),
    task('task_5', 'Run browser render checks', 'tester', 'failed', {
      agent: 'diesel',
      agent_type: 'omp',
      provider: 'omp',
      model: 'omp/default',
      files: ['test/'],
      prompt: 'Run the headless browser render checks for the 3D campus and report any page errors.',
      requirements: ['Open the demo and a live project', 'Check for page errors and missing assets'],
      tests: [{ name: 'Browser checks', type: 'command', command: 'node /tmp/pw/render.mjs' }],
      error: 'Browser render check timed out after 3 attempts.',
      hint: 'Start a fake FreeHive service and retry the task.',
      retries: 2,
      attempt: 4,
    }),
    task('task_6', 'Review the project data mapping', 'reviewer', 'succeeded', {
      agent: 'clover',
      agent_type: 'freehive',
      provider: 'groq',
      model: 'openai/gpt-oss-120b',
      file_mode: 'read',
      files: ['src/model.js'],
      answer: 'State priority and zone mapping match the API fields.',
    }),
    task('task_7', 'Document the state-to-zone mapping', 'researcher', 'succeeded', {
      agent: 'dune',
      agent_type: 'freehive',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      files: ['hive3d/README.md'],
      answer: 'Added the state table and API contract.',
    }),
    task('task_8', 'Publish the release notes', 'general', 'pending', {
      agent: null,
      file_mode: 'write',
      files: ['docs/release.md'],
      depends_on: ['task_5'],
    }),
    task('task_9', 'Archive the failed render logs', 'general', 'skipped', {
      agent: 'flint',
      agent_type: 'interpreter',
      provider: 'interpreter',
      model: 'interpreter',
      depends_on: ['task_5'],
      error: 'Skipped because task_5 failed.',
    }),
  ],
  error: null,
  hint: null,
  max_parallel: null,
  orchestrator: { id: 'freebuff', provider: 'freebuff', model: 'freebuff/terra' },
  started_at: '2026-12-30T09:40:12Z',
  finished_at: null,
  elapsed_ms: null,
};

const gardenPlan = {
  status: 'succeeded',
  goal: 'Refresh the FreeHive landing page.',
  summary: 'Rebuilt the landing page copy and reviewed it.',
  tasks: [
    task('task_1', 'Rewrite the landing page copy', 'coder', 'succeeded', {
      agent: 'juniper',
      agent_type: 'freehive',
      provider: 'groq',
      model: 'openai/gpt-oss-120b',
      answer: 'Updated index copy.',
    }),
    task('task_2', 'Check the quick start steps', 'reviewer', 'succeeded', {
      agent: 'maple',
      agent_type: 'freehive',
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      file_mode: 'read',
      answer: 'All commands work as written.',
    }),
    task('task_3', 'Review the final page', 'reviewer', 'succeeded', {
      agent: 'willow',
      agent_type: 'freebuff-tui',
      provider: 'freebuff-tui',
      model: 'freebuff-tui',
      file_mode: 'read',
      answer: 'Looks good.',
    }),
  ],
  error: null,
  orchestrator: { id: 'freebuff', provider: 'freebuff', model: 'freebuff/terra' },
  started_at: '2026-12-29T14:02:00Z',
  finished_at: '2026-12-29T14:18:44Z',
  elapsed_ms: 1004000,
};

export const DEMO_PAYLOAD = {
  projects: [
    {
      name: 'hive3d-demo',
      description: 'Interactive 3D campus for FreeHive Projects. Demo data shows every worker state.',
      directory: '~/Documents/hive3d-demo',
      exists: true,
      orchestrator: 'freebuff',
      model: 'freebuff/terra',
      created_at: '2026-12-29T10:00:00Z',
      updated_at: '2026-12-30T09:45:00Z',
      agents: [
        { name: 'atlas', agent: 'freebuff-tui', role: 'coder', provider: null, model: null },
        { name: 'bolt', agent: 'freehive', role: 'coder', provider: 'groq', model: 'openai/gpt-oss-120b' },
        { name: 'brick', agent: 'freehive', role: 'coder', provider: 'openrouter', model: 'qwen/qwen3-coder:free' },
        { name: 'crane', agent: 'freehive', role: 'reviewer', provider: 'freebuff', model: 'freebuff/mini' },
        { name: 'diesel', agent: 'omp', role: 'tester', provider: null, model: 'omp/default' },
        { name: 'clover', agent: 'freehive', role: 'reviewer', provider: 'groq', model: 'openai/gpt-oss-120b' },
        { name: 'dune', agent: 'freehive', role: 'researcher', provider: 'gemini', model: 'gemini-2.5-flash' },
        { name: 'echo', agent: 'freehive', role: 'planner', provider: 'auto', model: null },
        { name: 'flint', agent: 'interpreter', role: 'general', provider: null, model: null },
      ],
      plan: demoPlan,
      plan_status: 'running',
    },
    {
      name: 'garden-website',
      description: 'Refresh the FreeHive landing page. A finished project rests in the garden.',
      directory: '~/Documents/garden-website',
      exists: true,
      orchestrator: 'freebuff',
      model: 'freebuff/terra',
      created_at: '2026-12-29T13:40:00Z',
      updated_at: '2026-12-29T14:18:44Z',
      agents: [
        { name: 'juniper', agent: 'freehive', role: 'coder', provider: 'groq', model: 'openai/gpt-oss-120b' },
        { name: 'maple', agent: 'freehive', role: 'reviewer', provider: 'gemini', model: 'gemini-2.5-flash' },
        { name: 'willow', agent: 'freebuff-tui', role: 'reviewer', provider: null, model: null },
      ],
      plan: gardenPlan,
      plan_status: 'succeeded',
    },
    {
      name: 'new-idea',
      description: 'An empty project with no agents and no plan yet.',
      directory: '~/Documents/new-idea',
      exists: true,
      orchestrator: 'freebuff',
      model: null,
      created_at: '2026-12-30T08:00:00Z',
      updated_at: '2026-12-30T08:00:00Z',
      agents: [],
      plan: null,
      plan_status: null,
    },
  ],
};
