// Shared campus layout: walkable bounds, hub, Arrival Plaza, buildings, area
// metadata, floor heights, blockers and area hit-testing. Pure module
// (no DOM/Three.js).

import { ZONE_LAYOUT, ZONE_META, ZONE_ORDER } from './model.js';

export const PLATFORM_Y = 0.42;
export const ZONE_PROP_STRIP = 1.7;

export const HUB = {
  id: 'hub',
  x: 0,
  z: 0.4,
  padR: 2.85,
  discR: 2.05,
  padTop: 0.24,
  discTop: 0.315,
  coreR: 0.95,
};

export const ARRIVAL_PLAZA = {
  id: 'plaza',
  x: 0,
  z: 25.2,
  r: 3.6,
  baseR: 4.0,
  top: 0.18,
};

export const WORLD_BOUNDS = Object.freeze({
  minX: -30,
  maxX: 30,
  minZ: -27,
  maxZ: 31,
});

export const EXPLORE_SPAWN = Object.freeze({ x: 0, z: 26.2, yaw: 0 });

// Walk-up terminal on the hub pad that opens the Project Console in explore
// mode. It is a solid blocker and is drawn on the hub platform.
export const PROJECT_CONSOLE = Object.freeze({
  id: 'console',
  x: 1.9,
  z: 2.05,
  w: 1.15,
  d: 0.65,
  yaw: -0.5,
});

// The Workshop is a walk-in office building around the working zone. The
// south wall has a door opening at the zone's walk-to spot. All 20 desks sit
// inside the room; each working agent stands at one desk.
export const WORKSHOP_BUILDING = Object.freeze({
  id: 'workshop-office',
  x: -15.6,
  z: -14.4,
  w: 13.2,
  d: 12.0,
  wallH: 3.2,
  wallT: 0.28,
  doorW: 2.4,
});

function makeWorkstation(index, side, deskX, deskZ) {
  const north = side === 'north';
  let agentX = deskX;
  let agentZ = deskZ;
  let monitorX = deskX;
  let monitorZ = deskZ;
  let screenYaw = 0;
  if (side === 'north') {
    agentX = deskX + 0.42;
    agentZ = deskZ + 0.86;
    monitorZ = deskZ - 0.06;
  } else if (side === 'west') {
    agentX = deskX + 0.86;
    agentZ = deskZ + 0.42;
    monitorX = deskX - 0.06;
    screenYaw = Math.PI / 2;
  } else {
    agentX = deskX - 0.86;
    agentZ = deskZ + 0.42;
    monitorX = deskX + 0.06;
    screenYaw = -Math.PI / 2;
  }
  const yaw = Math.atan2(monitorX - agentX, monitorZ - agentZ);
  return Object.freeze({
    index,
    side,
    deskX,
    deskZ,
    deskW: north ? 1.2 : 0.6,
    deskD: north ? 0.6 : 1.2,
    monitorX,
    monitorZ,
    screenYaw,
    agentX,
    agentZ,
    yaw,
  });
}

function buildWorkstations() {
  const out = [];
  const northCount = 8;
  const northSpan = 10;
  for (let i = 0; i < northCount; i++) {
    out.push(makeWorkstation(out.length, 'north', -20.6 + (i * northSpan) / (northCount - 1), -19.78));
  }
  const sideZs = [-16.8, -15.42, -14.04, -12.66, -11.28, -9.9];
  for (const z of sideZs) out.push(makeWorkstation(out.length, 'west', -21.56, z));
  for (const z of sideZs) out.push(makeWorkstation(out.length, 'east', -9.64, z));
  return out;
}

export const WORKSTATION_COUNT = 20;
export const WORKSTATIONS = Object.freeze(buildWorkstations());

export function inWorkshopBuilding(x, z, margin = 0) {
  return (
    Math.abs(x - WORKSHOP_BUILDING.x) <= WORKSHOP_BUILDING.w / 2 + margin &&
    Math.abs(z - WORKSHOP_BUILDING.z) <= WORKSHOP_BUILDING.d / 2 + margin
  );
}

// Landmark buildings around the campus. Each one is a solid blocker in
// explore mode and is drawn on the full map. Gate towers frame the south
// entrance; an arch beam connects them in world.js.
export const BUILDINGS = Object.freeze([
  {
    id: 'vault', kind: 'vault', name: 'Data Vault',
    x: -26.0, z: -4.6, w: 6.0, d: 9.2, h: 5.0, accent: '#4ea1ff',
  },
  {
    id: 'observatory', kind: 'observatory', name: 'Observatory',
    x: 26.0, z: -4.8, w: 6.0, d: 9.0, h: 6.2, accent: '#b48cff',
  },
  {
    id: 'reactor', kind: 'reactor', name: 'Power Station',
    x: 0, z: -24.5, w: 10.0, d: 3.4, h: 4.6, accent: '#ffb454',
  },
  {
    id: 'crew', kind: 'crew', name: 'Crew Quarters',
    x: -20.8, z: 23.8, w: 10.0, d: 6.0, h: 5.4, accent: '#7bd88f',
  },
  {
    id: 'hangar', kind: 'hangar', name: 'Supply Hangar',
    x: 20.8, z: 23.8, w: 10.0, d: 6.0, h: 4.8, accent: '#5aa9ff',
  },
  {
    id: 'gate-w', kind: 'gate', name: '',
    x: -5.8, z: 29.2, w: 2.0, d: 2.0, h: 5.0, accent: '#5fd8ff',
  },
  {
    id: 'gate-e', kind: 'gate', name: '',
    x: 5.8, z: 29.2, w: 2.0, d: 2.0, h: 5.0, accent: '#5fd8ff',
  },
]);

const ZONE_DESCRIPTIONS = {
  working: 'Walk-in office. Working agents type at desk computers that show their tasks.',
  pending: 'Queued agents wait on benches and watch the clock.',
  failed: 'Blocked agents wait in the repair bay for a retry.',
  succeeded: 'Finished agents celebrate among trees and the trophy.',
  idle: 'Agents without a task rest at the standby dock.',
};

const ZONE_SHORT = {
  working: 'Workshop',
  pending: 'Waiting',
  failed: 'Repair',
  succeeded: 'Garden',
  idle: 'Standby',
};

export const AREA_META = {
  hub: {
    id: 'hub',
    kind: 'hub',
    name: 'Project Hub',
    short: 'Hub',
    color: '#4ea1ff',
    desc: 'Project core. Plan status, progress and the central crystal.',
  },
  plaza: {
    id: 'plaza',
    kind: 'plaza',
    name: 'Arrival Plaza',
    short: 'Start',
    color: '#5fd8ff',
    desc: 'South gate and spawn point. Start here to walk the campus.',
  },
};
for (const zoneId of ZONE_ORDER) {
  const meta = ZONE_META[zoneId];
  AREA_META[zoneId] = {
    id: zoneId,
    kind: 'zone',
    name: meta.zoneName,
    short: ZONE_SHORT[zoneId] || meta.zoneName,
    color: meta.color,
    desc: ZONE_DESCRIPTIONS[zoneId] || meta.legendSub,
  };
}

export const AREA_ORDER = ['hub', ...ZONE_ORDER, 'plaza'];

function workshopBlockers() {
  const b = WORKSHOP_BUILDING;
  const left = b.x - b.w / 2;
  const right = b.x + b.w / 2;
  const top = b.z - b.d / 2;
  const bottom = b.z + b.d / 2;
  const doorL = b.x - b.doorW / 2;
  const doorR = b.x + b.doorW / 2;
  const t = b.wallT;
  const walls = [
    { id: 'workshop-wall-n', minX: left, maxX: right, minZ: top, maxZ: top + t },
    { id: 'workshop-wall-w', minX: left, maxX: left + t, minZ: top, maxZ: bottom },
    { id: 'workshop-wall-e', minX: right - t, maxX: right, minZ: top, maxZ: bottom },
    { id: 'workshop-wall-sw', minX: left, maxX: doorL, minZ: bottom - t, maxZ: bottom },
    { id: 'workshop-wall-se', minX: doorR, maxX: right, minZ: bottom - t, maxZ: bottom },
  ].map((box) => Object.assign({ type: 'box' }, box));
  const desks = WORKSTATIONS.map((s) => ({
    type: 'box',
    id: 'desk-' + s.index,
    minX: s.deskX - s.deskW / 2,
    maxX: s.deskX + s.deskW / 2,
    minZ: s.deskZ - s.deskD / 2,
    maxZ: s.deskZ + s.deskD / 2,
  }));
  return [...walls, ...desks];
}

// Static solids: the back strip of every zone except the walk-in Workshop,
// the Workshop walls and desks, the hub core and every landmark building.
// All are treated as full-height walls.
export const BLOCKERS = [
  ...ZONE_ORDER.filter((zoneId) => zoneId !== 'working').map((zoneId) => {
    const lay = ZONE_LAYOUT[zoneId];
    return {
      type: 'box',
      id: 'props-' + zoneId,
      minX: lay.x - lay.w / 2 - 0.2,
      maxX: lay.x + lay.w / 2 + 0.2,
      minZ: lay.z - lay.d / 2 - 0.6,
      maxZ: lay.z - lay.d / 2 + ZONE_PROP_STRIP,
    };
  }),
  ...workshopBlockers(),
  { type: 'circle', id: 'hub-core', x: HUB.x, z: HUB.z, r: HUB.coreR },
  {
    type: 'box',
    id: 'project-console',
    minX: PROJECT_CONSOLE.x - PROJECT_CONSOLE.w / 2,
    maxX: PROJECT_CONSOLE.x + PROJECT_CONSOLE.w / 2,
    minZ: PROJECT_CONSOLE.z - PROJECT_CONSOLE.d / 2,
    maxZ: PROJECT_CONSOLE.z + PROJECT_CONSOLE.d / 2,
  },
  ...BUILDINGS.map((b) => ({
    type: 'box',
    id: 'building-' + b.id,
    minX: b.x - b.w / 2,
    maxX: b.x + b.w / 2,
    minZ: b.z - b.d / 2,
    maxZ: b.z + b.d / 2,
  })),
];

export function floorHeightAt(x, z) {
  let h = 0;

  const pdx = x - ARRIVAL_PLAZA.x;
  const pdz = z - ARRIVAL_PLAZA.z;
  if (pdx * pdx + pdz * pdz <= ARRIVAL_PLAZA.r * ARRIVAL_PLAZA.r) {
    h = Math.max(h, ARRIVAL_PLAZA.top);
  }

  const hdx = x - HUB.x;
  const hdz = z - HUB.z;
  const hd2 = hdx * hdx + hdz * hdz;
  if (hd2 <= HUB.padR * HUB.padR) h = Math.max(h, HUB.padTop);
  if (hd2 <= HUB.discR * HUB.discR) h = Math.max(h, HUB.discTop);

  for (const zoneId of ZONE_ORDER) {
    const lay = ZONE_LAYOUT[zoneId];
    if (
      Math.abs(x - lay.x) <= lay.w / 2 - 0.18 &&
      Math.abs(z - lay.z) <= lay.d / 2 - 0.18
    ) {
      h = Math.max(h, PLATFORM_Y);
    }
  }
  if (inWorkshopBuilding(x, z, 0)) h = Math.max(h, PLATFORM_Y);

  return h;
}

function pointInZone(zoneId, x, z, margin) {
  const lay = ZONE_LAYOUT[zoneId];
  return (
    Math.abs(x - lay.x) <= lay.w / 2 + margin &&
    Math.abs(z - lay.z) <= lay.d / 2 + margin
  );
}

export function areaAt(x, z) {
  for (const zoneId of ZONE_ORDER) {
    if (pointInZone(zoneId, x, z, 0)) return zoneId;
  }
  if (inWorkshopBuilding(x, z, 0)) return 'working';
  if (Math.hypot(x - HUB.x, z - HUB.z) <= HUB.padR) return 'hub';
  if (Math.hypot(x - ARRIVAL_PLAZA.x, z - ARRIVAL_PLAZA.z) <= ARRIVAL_PLAZA.r) return 'plaza';
  return null;
}

export function areaName(areaId) {
  return areaId && AREA_META[areaId] ? AREA_META[areaId].name : 'Campus grounds';
}

function circleInPlaza(x, z, margin) {
  return Math.hypot(x - ARRIVAL_PLAZA.x, z - ARRIVAL_PLAZA.z) <= ARRIVAL_PLAZA.r + margin;
}

function circleInHub(x, z, margin) {
  return Math.hypot(x - HUB.x, z - HUB.z) <= HUB.padR + margin;
}

// Map/list hit-testing. The margin makes the smaller areas easy to click.
export function pickAreaAt(x, z, margin = 0.35) {
  for (const zoneId of ZONE_ORDER) {
    if (pointInZone(zoneId, x, z, margin)) return zoneId;
  }
  if (inWorkshopBuilding(x, z, margin)) return 'working';
  if (circleInHub(x, z, margin)) return 'hub';
  if (circleInPlaza(x, z, margin)) return 'plaza';
  return null;
}

// Walk-to spot for each area in explore mode. Zone spots are inside the front
// half of the platform, facing the workers and props.
export function areaSpot(areaId) {
  if (areaId === 'plaza') return { x: EXPLORE_SPAWN.x, z: EXPLORE_SPAWN.z, yaw: 0 };
  if (areaId === 'hub') return { x: HUB.x, z: HUB.z + 4.3, yaw: 0 };
  const lay = ZONE_LAYOUT[areaId];
  if (!lay) return { x: EXPLORE_SPAWN.x, z: EXPLORE_SPAWN.z, yaw: 0 };
  return { x: lay.x, z: lay.z + lay.d / 2 - 0.48, yaw: 0 };
}
