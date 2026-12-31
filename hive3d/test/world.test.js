import test from 'node:test';
import assert from 'node:assert/strict';

import { ZONE_LAYOUT, ZONE_ORDER } from '../src/model.js';
import {
  ARRIVAL_PLAZA,
  AREA_META,
  AREA_ORDER,
  BLOCKERS,
  BUILDINGS,
  EXPLORE_SPAWN,
  HUB,
  PLATFORM_Y,
  PROJECT_CONSOLE,
  WORKSHOP_BUILDING,
  WORKSTATIONS,
  WORKSTATION_COUNT,
  WORLD_BOUNDS,
  areaAt,
  areaSpot,
  floorHeightAt,
  inWorkshopBuilding,
  pickAreaAt,
} from '../src/layout.js';
import {
  MAX_HORIZONTAL_SPEED,
  PITCH_LIMIT,
  PLAYER_RADIUS,
  RUN_SPEED,
  SLIDE_MAX_SPEED,
  SPRINT_SPEED,
  applyLook,
  createPlayer,
  horizontalSpeed,
  resetPlayer,
  stepPlayer,
  wishVector,
} from '../src/movement.js';
import { buildAgentLine, nextHighFiveCount, planControls } from '../src/interactions.js';
import { FULL_MAP_SIZE, mapPointToWorld } from '../src/mapview.js';

const DT = 1 / 60;

function run(player, input, frames) {
  const ev = { jumped: false, landed: false };
  for (let i = 0; i < frames; i++) stepPlayer(player, input, DT, ev);
  return ev;
}

function openGroundPlayer(yaw = -Math.PI / 2) {
  // Open foreground strip, facing +X when yaw is -PI/2.
  return createPlayer({ x: -10, z: 10.5, yaw });
}

test('wish direction follows camera yaw and normalizes diagonals', () => {
  const forward = wishVector(0, 1, 0);
  assert.ok(Math.abs(forward.x) < 1e-9);
  assert.equal(forward.z, -1);
  const right = wishVector(0, 0, 1);
  assert.equal(right.x, 1);
  assert.ok(Math.abs(right.z) < 1e-9);
  const west = wishVector(Math.PI / 2, 1, 0);
  assert.equal(Math.round(west.x), -1);
  const diag = wishVector(0, 1, 1);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.z) - 1) < 1e-9);
  assert.ok(Math.abs(diag.speed - RUN_SPEED) < 1e-9);
  assert.equal(wishVector(0, 0, 0).speed, 0);
});

test('ground acceleration reaches run speed and friction stops the player', () => {
  const p = openGroundPlayer();
  p.y = floorHeightAt(p.x, p.z);
  run(p, { forward: 1 }, 30);
  assert.ok(Math.abs(horizontalSpeed(p) - RUN_SPEED) < 0.05, 'speed ' + horizontalSpeed(p));
  const xBefore = p.x;
  run(p, { forward: 0 }, 120);
  assert.ok(horizontalSpeed(p) < 0.02);
  assert.ok(p.x - xBefore < 5.2, 'should not coast far after release');
  assert.equal(p.y, 0);
});

test('jump leaves the ground and gravity brings the player back', () => {
  const p = openGroundPlayer();
  run(p, { forward: 1 }, 30);
  const ev = {};
  stepPlayer(p, { forward: 1, jump: true }, DT, ev);
  assert.equal(ev.jumped, true);
  assert.equal(p.onGround, false);
  assert.ok(p.vy > 0);
  let peak = p.y;
  let landed = false;
  for (let i = 0; i < 90; i++) {
    stepPlayer(p, { forward: 1, jump: false }, DT, ev);
    peak = Math.max(peak, p.y);
    if (ev.landed) landed = true;
  }
  assert.ok(peak > 0.9, 'jump peak ' + peak);
  assert.equal(landed, true);
  assert.equal(p.onGround, true);
  assert.equal(p.y, floorHeightAt(p.x, p.z));
  run(p, { forward: 0 }, 90);
  assert.ok(Math.abs(horizontalSpeed(p)) < 0.05, 'speed after coasting ' + horizontalSpeed(p));
});

test('holding jump auto-bunny-hops on landing', () => {
  const p = openGroundPlayer();
  run(p, { forward: 1 }, 30);
  const ev = {};
  let jumps = 0;
  let landings = 0;
  let maxSpeed = 0;
  for (let i = 0; i < 180; i++) {
    stepPlayer(p, { forward: 1, jump: true }, DT, ev);
    if (ev.jumped) jumps += 1;
    if (ev.landed) landings += 1;
    maxSpeed = Math.max(maxSpeed, horizontalSpeed(p));
  }
  assert.ok(jumps >= 4, 'jumps ' + jumps);
  assert.ok(landings >= 3, 'landings ' + landings);
  assert.ok(maxSpeed >= RUN_SPEED - 0.05, 'bhop keeps speed: ' + maxSpeed);
});

test('holding Space and forward from a standstill recovers ground speed and hops', () => {
  const p = openGroundPlayer();
  p.x = -13;
  p.y = 0;
  const ev = {};
  let jumps = 0;
  let maxSpeed = 0;
  for (let i = 0; i < 150; i++) {
    stepPlayer(p, { forward: 1, jump: true }, DT, ev);
    if (ev.jumped) jumps += 1;
    maxSpeed = Math.max(maxSpeed, horizontalSpeed(p));
  }
  assert.ok(maxSpeed >= RUN_SPEED - 0.15, 'recovered speed: ' + maxSpeed);
  assert.ok(jumps >= 2, 'jumps from standstill: ' + jumps);
  assert.ok(p.x > -4, 'made progress across the map, x=' + p.x);
});

test('air strafing while turning gains speed beyond run speed', () => {
  const p = openGroundPlayer(-Math.PI / 2);
  p.y = 0;
  run(p, { forward: 1 }, 30);
  const startSpeed = horizontalSpeed(p);
  assert.ok(Math.abs(startSpeed - RUN_SPEED) < 0.05);

  const ev = {};
  let maxSpeed = 0;
  stepPlayer(p, { forward: 0, right: 1, jump: true }, DT, ev);
  assert.equal(ev.jumped, true);
  for (let i = 0; i < 60 && !p.onGround; i++) {
    applyLook(p, 8, 0); // turn right
    stepPlayer(p, { forward: 0, right: 1, jump: true }, DT, ev);
    maxSpeed = Math.max(maxSpeed, horizontalSpeed(p));
  }
  assert.ok(maxSpeed > startSpeed + 0.2, 'air strafe gain: ' + (maxSpeed - startSpeed));
});

test('horizontal speed is capped', () => {
  const p = openGroundPlayer(0);
  p.x = 0;
  p.z = 10.5;
  p.y = 0;
  p.vx = 40;
  p.vz = 0;
  stepPlayer(p, { forward: 0 }, DT, {});
  assert.ok(horizontalSpeed(p) <= MAX_HORIZONTAL_SPEED + 1e-9);
});

test('hub core and zone prop strips block the player; platforms can be stepped onto', () => {
  const hubWalk = createPlayer({ x: 0, z: 3.8, yaw: 0 });
  run(hubWalk, { forward: 1 }, 180);
  assert.ok(
    hubWalk.z >= HUB.z + HUB.coreR + PLAYER_RADIUS - 0.02,
    'stopped at hub core, z=' + hubWalk.z,
  );
  assert.ok(Math.abs(hubWalk.y - HUB.discTop) < 0.03, 'steps onto hub pad, y=' + hubWalk.y);

  // The pending zone still has a prop strip at the back that blocks walking.
  const pending = ZONE_LAYOUT.pending;
  const zoneWalk = createPlayer({ x: pending.x, z: pending.z + pending.d / 2 + 1.0, yaw: 0 });
  run(zoneWalk, { forward: 1 }, 240);
  assert.ok(Math.abs(zoneWalk.y - PLATFORM_Y) < 1e-6, 'on platform, y=' + zoneWalk.y);
  const propEdge = pending.z - pending.d / 2 + 1.7;
  assert.ok(zoneWalk.z >= propEdge + PLAYER_RADIUS - 0.03, 'blocked by props, z=' + zoneWalk.z);
});

test('workshop is a walk-in office: walls block, the door lets the player in', () => {
  const b = WORKSHOP_BUILDING;
  const doorX = b.x;
  const blockers = new Map(BLOCKERS.map((item) => [item.id, item]));
  for (const id of ['workshop-wall-n', 'workshop-wall-w', 'workshop-wall-e', 'workshop-wall-sw', 'workshop-wall-se']) {
    assert.ok(blockers.has(id), 'missing blocker ' + id);
  }
  assert.ok(!blockers.has('props-working'), 'the old prop strip blocker is gone');

  // Beside the door the low front wall blocks the player.
  const outside = createPlayer({ x: doorX - 3.4, z: b.z + b.d / 2 + 1.8, yaw: 0 });
  run(outside, { forward: 1 }, 150);
  assert.ok(outside.z >= b.z + b.d / 2 + PLAYER_RADIUS - 0.05, 'front wall blocks at z=' + outside.z);
  assert.equal(outside.y, 0);

  // Through the door: enter the office, stand on the office floor and stop at
  // the north desk row.
  const inside = createPlayer({ x: doorX + 0.5, z: b.z + b.d / 2 + 1.8, yaw: 0 });
  run(inside, { forward: 1 }, 240);
  assert.ok(inside.z < b.z + b.d / 2 - 1.0, 'walked through the door, z=' + inside.z);
  assert.ok(Math.abs(inside.y - PLATFORM_Y) < 1e-6, 'on office floor, y=' + inside.y);
  assert.ok(inside.z >= -19.48 + PLAYER_RADIUS - 0.05, 'stopped at the north desks, z=' + inside.z);
  assert.equal(areaAt(inside.x, inside.z), 'working');

  // Inside the room the west wall blocks the player.
  const west = createPlayer({ x: -17.2, z: -18.3, yaw: Math.PI / 2 });
  run(west, { forward: 1 }, 180);
  const wallX = b.x - b.w / 2 + b.wallT + PLAYER_RADIUS;
  assert.ok(Math.abs(west.x - wallX) < 0.08, 'west wall blocks at x=' + west.x);
  assert.equal(west.y, PLATFORM_Y);
});

test('workshop office holds 20 desk computers with clear agent spots and blockers', () => {
  const b = WORKSHOP_BUILDING;
  assert.equal(WORKSTATION_COUNT, 20);
  assert.equal(WORKSTATIONS.length, 20);
  const inner = {
    minX: b.x - b.w / 2 + b.wallT,
    maxX: b.x + b.w / 2 - b.wallT,
    minZ: b.z - b.d / 2 + b.wallT,
    maxZ: b.z + b.d / 2 - b.wallT,
  };
  const blockers = new Map(BLOCKERS.map((item) => [item.id, item]));
  const seen = new Set();
  for (const s of WORKSTATIONS) {
    const id = 'desk-' + s.index;
    assert.ok(blockers.has(id), 'missing blocker ' + id);
    for (const [x, z] of [[s.deskX, s.deskZ], [s.agentX, s.agentZ], [s.monitorX, s.monitorZ]]) {
      assert.ok(x > inner.minX && x < inner.maxX, 'station ' + s.index + ' inside the side walls');
      assert.ok(z > inner.minZ && z < inner.maxZ, 'station ' + s.index + ' inside the front and back walls');
    }
    const desk = blockers.get(id);
    const agentClear =
      s.agentX < desk.minX || s.agentX > desk.maxX || s.agentZ < desk.minZ || s.agentZ > desk.maxZ;
    assert.ok(agentClear, 'agent ' + s.index + ' stands clear of its desk blocker');
    // The monitor faces the agent: the desk sits between them.
    const key = s.side + ':' + s.deskX.toFixed(2) + ':' + s.deskZ.toFixed(2);
    assert.ok(!seen.has(key), 'duplicate station ' + key);
    seen.add(key);
  }
  for (const zoneId of ZONE_ORDER) {
    if (zoneId === 'working') continue;
    const lay = ZONE_LAYOUT[zoneId];
    const overlapX = Math.abs(b.x - lay.x) < b.w / 2 + lay.w / 2;
    const overlapZ = Math.abs(b.z - lay.z) < b.d / 2 + lay.d / 2;
    assert.ok(!(overlapX && overlapZ), 'workshop overlaps zone ' + zoneId);
  }
  for (const other of BUILDINGS) {
    const overlapX = Math.abs(b.x - other.x) < b.w / 2 + other.w / 2;
    const overlapZ = Math.abs(b.z - other.z) < b.d / 2 + other.d / 2;
    assert.ok(!(overlapX && overlapZ), 'workshop overlaps building ' + other.id);
  }
  assert.equal(inWorkshopBuilding(b.x, b.z), true);
  assert.equal(areaAt(-19, -17), 'working');
  assert.equal(areaAt(b.x, b.z + b.d / 2 + 0.6), null);
  assert.equal(floorHeightAt(-19, -17), PLATFORM_Y);
  assert.equal(floorHeightAt(b.x, b.z + b.d / 2 + 0.6), 0);
});

test('world bounds clamp the player and leaving a platform snaps down', () => {
  const edge = createPlayer({ x: 0, z: 0, yaw: Math.PI });
  edge.x = 0;
  edge.z = 12.5;
  edge.y = floorHeightAt(edge.x, edge.z);
  // Walk south from open ground near the plaza to the front bound.
  edge.x = 0;
  edge.z = 13.5;
  edge.y = 0;
  run(edge, { forward: 1 }, 300);
  assert.ok(Math.abs(edge.z - (WORLD_BOUNDS.maxZ - PLAYER_RADIUS)) < 0.02, 'z=' + edge.z);
  assert.ok(Math.abs(edge.x) <= WORLD_BOUNDS.maxX);

  const spawn = createPlayer(EXPLORE_SPAWN);
  assert.equal(spawn.y, ARRIVAL_PLAZA.top);
  run(spawn, { forward: 1 }, 75);
  assert.ok(spawn.z < ARRIVAL_PLAZA.z - ARRIVAL_PLAZA.r, 'left the plaza, z=' + spawn.z);
  assert.equal(spawn.y, 0);
});

test('look input turns the camera and clamps pitch', () => {
  const p = createPlayer({ x: 0, z: 10, yaw: 0 });
  applyLook(p, 100, 0);
  assert.ok(p.yaw < 0, 'mouse right turns right (negative yaw)');
  applyLook(p, 0, -100000);
  assert.equal(p.pitch, PITCH_LIMIT);
  applyLook(p, 0, 100000);
  assert.equal(p.pitch, -PITCH_LIMIT);
  applyLook(p, -1000000, 0);
  assert.ok(p.yaw >= -Math.PI - 1e-9 && p.yaw <= Math.PI + 1e-9);
  resetPlayer(p, { x: 2, z: 10, yaw: 0.5 });
  assert.equal(p.yaw, 0.5);
  assert.equal(p.pitch, 0);
  assert.equal(horizontalSpeed(p), 0);
});

test('all seven areas exist, have metadata, blockers and walk-to spots', () => {
  assert.deepEqual(AREA_ORDER, ['hub', ...ZONE_ORDER, 'plaza']);
  assert.equal(AREA_ORDER.length, 7);
  for (const id of AREA_ORDER) {
    assert.ok(AREA_META[id], 'missing metadata for ' + id);
    assert.ok(AREA_META[id].name);
    assert.ok(AREA_META[id].color);
    const spot = areaSpot(id);
    const expectedY = id === 'hub' ? 0 : id === 'plaza' ? ARRIVAL_PLAZA.top : PLATFORM_Y;
    assert.ok(Math.abs(floorHeightAt(spot.x, spot.z) - expectedY) < 1e-9, id + ' spot height');
    if (id === 'plaza') assert.equal(pickAreaAt(spot.x, spot.z), 'plaza');
    if (id === 'hub') assert.equal(pickAreaAt(spot.x, spot.z), null);
    if (ZONE_ORDER.includes(id)) assert.equal(pickAreaAt(spot.x, spot.z), id);
  }
  assert.ok(BLOCKERS.length >= 6);
  for (const zoneId of ZONE_ORDER) {
    const lay = ZONE_LAYOUT[zoneId];
    assert.equal(pickAreaAt(lay.x, lay.z), zoneId);
    assert.equal(floorHeightAt(lay.x, lay.z + 1.6), PLATFORM_Y);
  }
  assert.equal(pickAreaAt(HUB.x, HUB.z), 'hub');
  assert.equal(pickAreaAt(ARRIVAL_PLAZA.x, ARRIVAL_PLAZA.z), 'plaza');
  assert.equal(pickAreaAt(26, 20), null);
});

test('campus is large, buildings sit inside bounds and are solid blockers', () => {
  const width = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const depth = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  assert.ok(width >= 55, 'campus width ' + width);
  assert.ok(depth >= 52, 'campus depth ' + depth);
  assert.ok(BUILDINGS.length >= 6, 'landmark buildings ' + BUILDINGS.length);
  const blockers = new Map(BLOCKERS.map((b) => [b.id, b]));
  for (const b of BUILDINGS) {
    assert.ok(b.x - b.w / 2 > WORLD_BOUNDS.minX, b.id + ' west edge');
    assert.ok(b.x + b.w / 2 < WORLD_BOUNDS.maxX, b.id + ' east edge');
    assert.ok(b.z - b.d / 2 > WORLD_BOUNDS.minZ, b.id + ' north edge');
    assert.ok(b.z + b.d / 2 < WORLD_BOUNDS.maxZ, b.id + ' south edge');
    assert.ok(blockers.has('building-' + b.id), 'blocker for ' + b.id);
    for (const zoneId of ZONE_ORDER) {
      const lay = ZONE_LAYOUT[zoneId];
      const overlapX = Math.abs(b.x - lay.x) < b.w / 2 + lay.w / 2;
      const overlapZ = Math.abs(b.z - lay.z) < b.d / 2 + lay.d / 2;
      assert.ok(!(overlapX && overlapZ), b.id + ' overlaps zone ' + zoneId);
    }
    assert.ok(Math.hypot(b.x - ARRIVAL_PLAZA.x, b.z - ARRIVAL_PLAZA.z) > b.w / 2 + ARRIVAL_PLAZA.r, b.id + ' clear of plaza');
  }
});

test('holding sprint raises top speed above run speed', () => {
  assert.ok(SPRINT_SPEED > RUN_SPEED + 2);
  assert.equal(wishVector(0, 1, 0, true).speed, SPRINT_SPEED);
  const p = openGroundPlayer();
  run(p, { forward: 1, sprint: true }, 45);
  assert.ok(Math.abs(horizontalSpeed(p) - SPRINT_SPEED) < 0.05, 'sprint speed ' + horizontalSpeed(p));
  assert.equal(p.sprinting, true);
  run(p, { forward: 1, sprint: false }, 45);
  assert.ok(Math.abs(horizontalSpeed(p) - RUN_SPEED) < 0.05, 'back to run speed ' + horizontalSpeed(p));
  assert.equal(p.sprinting, false);
});

test('Ctrl slides with a boost, lowers the camera and then ends', () => {
  const p = openGroundPlayer();
  run(p, { forward: 1, sprint: true }, 45);
  const before = horizontalSpeed(p);
  const ev = {};
  stepPlayer(p, { forward: 1, sprint: true, slide: true }, DT, ev);
  assert.equal(ev.slid, true);
  assert.equal(p.sliding, true);
  assert.ok(horizontalSpeed(p) > before + 1.5, 'slide boost ' + (horizontalSpeed(p) - before));
  assert.ok(horizontalSpeed(p) <= SLIDE_MAX_SPEED + 1e-9);
  let peakCrouch = p.crouch;
  let frames = 1;
  while (p.sliding && frames < 120) {
    stepPlayer(p, { forward: 1, sprint: true, slide: true }, DT, ev);
    peakCrouch = Math.max(peakCrouch, p.crouch);
    frames += 1;
  }
  assert.equal(p.sliding, false, 'slide ends on its own');
  assert.ok(frames < 80, 'slide duration frames ' + frames);
  assert.ok(peakCrouch > 0.7, 'camera crouch ' + peakCrouch);
  assert.ok(p.slideCooldown > 0, 'slide cooldown is set');
  run(p, { forward: 0, sprint: false }, 30);
  assert.ok(p.crouch < 0.05, 'camera returns to eye height');
});

test('slide needs speed and a jump cancels it', () => {
  const still = openGroundPlayer();
  stepPlayer(still, { slide: true }, DT, {});
  assert.equal(still.sliding, false, 'cannot slide from standstill');

  const p = openGroundPlayer();
  run(p, { forward: 1, sprint: true }, 45);
  stepPlayer(p, { forward: 1, sprint: true, slide: true }, DT, {});
  assert.equal(p.sliding, true);
  const ev = {};
  stepPlayer(p, { forward: 1, sprint: true, slide: true, jump: true }, DT, ev);
  assert.equal(ev.jumped, true);
  assert.equal(p.sliding, false, 'jump cancels the slide');
  assert.equal(p.onGround, false);
});

test('project console sits on the hub pad with a blocker', () => {
  const blocker = BLOCKERS.find((b) => b.id === 'project-console');
  assert.ok(blocker, 'console blocker');
  const dist = Math.hypot(PROJECT_CONSOLE.x - HUB.x, PROJECT_CONSOLE.z - HUB.z);
  assert.ok(dist < HUB.padR - 0.2, 'console on the hub pad, dist=' + dist);
  assert.ok(dist > HUB.coreR + 0.5, 'console clear of the hub core, dist=' + dist);
  assert.equal(blocker.type, 'box');
  assert.ok(blocker.minX >= WORLD_BOUNDS.minX && blocker.maxX <= WORLD_BOUNDS.maxX);
  assert.ok(blocker.minZ >= WORLD_BOUNDS.minZ && blocker.maxZ <= WORLD_BOUNDS.maxZ);
  assert.ok(floorHeightAt(PROJECT_CONSOLE.x - 1, PROJECT_CONSOLE.z) >= HUB.padTop);
});

test('project console enables plan actions by plan status', () => {
  const scene = (planStatus, total, planning) => ({
    planStatus,
    planning: !!planning,
    progress: { total },
  });
  const running = planControls(scene('running', 3));
  assert.equal(running.busy, true);
  assert.equal(running.canPlan, false);
  assert.equal(running.canApprove, false);
  assert.equal(running.canStop, true);

  const planning = planControls(scene('running', 0, true));
  assert.equal(planning.busy, true);
  assert.equal(planning.canStop, true);

  const waiting = planControls(scene('awaiting_approval', 4));
  assert.equal(waiting.busy, false);
  assert.equal(waiting.canPlan, true);
  assert.equal(waiting.canApprove, true);
  assert.equal(waiting.canRevise, true);
  assert.equal(waiting.canStop, false);

  const failed = planControls(scene('failed', 2));
  assert.equal(failed.canApprove, true);
  assert.equal(failed.canRevise, true);
  assert.equal(failed.canStop, false);

  const none = planControls(scene(null, 0));
  assert.equal(none.canPlan, true);
  assert.equal(none.canApprove, false);
  assert.equal(none.canRevise, false);
  assert.equal(none.canStop, false);
  assert.equal(planControls(null).canApprove, false);
});

test('map point inverse maps the canvas centre to the campus centre', () => {
  const centre = mapPointToWorld(FULL_MAP_SIZE.width / 2, FULL_MAP_SIZE.height / 2, FULL_MAP_SIZE.width, FULL_MAP_SIZE.height, false);
  assert.ok(Math.abs(centre.x) < 1e-6, 'x=' + centre.x);
  const boundsCenterZ = (WORLD_BOUNDS.minZ + WORLD_BOUNDS.maxZ) / 2;
  assert.ok(Math.abs(centre.z - boundsCenterZ) < 1e-6, 'z=' + centre.z);
  assert.equal(pickAreaAt(centre.x, centre.z), 'hub');
  const p = mapPointToWorld(500, 800, 1000, 940, false);
  assert.ok(p.z > 5 && p.x > WORLD_BOUNDS.minX && p.x < WORLD_BOUNDS.maxX);
});

test('agent dialogue responds to state, task, errors and high-five counts', () => {
  const failed = {
    state: 'failed',
    primaryTask: { title: 'Run browser checks', rawStatus: 'failed', error: 'Timed out.', hint: '' },
  };
  const line = buildAgentLine(failed, 'talk', { count: 0 });
  assert.match(line, /Run browser checks/);
  assert.match(line, /Timed out/);

  const working = { state: 'working', primaryTask: { title: 'Build terrain', rawStatus: 'running', error: '' } };
  assert.match(buildAgentLine(working, 'talk', { count: 1 }), /Build terrain/);

  const pending = {
    state: 'pending',
    primaryTask: { title: 'Wire legend', rawStatus: 'pending', dependsOn: ['task_1'], error: '' },
  };
  assert.match(buildAgentLine(pending, 'talk', { count: 0 }), /task_1/);

  const done = { state: 'succeeded', primaryTask: { title: 'Docs', rawStatus: 'succeeded' } };
  assert.match(buildAgentLine(done, 'talk', { count: 0 }), /garden|Docs/);

  const idle = { state: 'idle', primaryTask: null };
  assert.ok(buildAgentLine(idle, 'talk', { count: 0 }).length > 5);

  assert.match(buildAgentLine(idle, 'cheer', { count: 0 }), /./);
  assert.match(buildAgentLine(idle, 'highfive', { count: 2, highFives: 2 }), /#2/);
  assert.match(buildAgentLine(done, 'retry', { count: 0 }), /Restarting "Docs"/);
  assert.match(buildAgentLine(working, 'cancel', { count: 0 }), /stopping "Build terrain"/);

  const first = nextHighFiveCount({}, 'p::a');
  assert.equal(first.count, 1);
  assert.equal(first.map['p::a'], 1);
  const second = nextHighFiveCount(first.map, 'p::a');
  assert.equal(second.count, 2);
  assert.equal(first.map['p::a'], 1, 'original count map is not mutated');
});
