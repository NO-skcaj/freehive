// Full campus map and minimap drawing on 2D canvases. All areas are drawn
// from shared layout metadata. The map is north-up: back-row zones at the top,
// Arrival Plaza at the bottom. Clicking maps back through mapPointToWorld().

import { ZONE_LAYOUT, ZONE_META, ZONE_ORDER, planColor } from './model.js';
import {
  ARRIVAL_PLAZA,
  AREA_META,
  AREA_ORDER,
  BUILDINGS,
  HUB,
  WORKSHOP_BUILDING,
  WORLD_BOUNDS,
  areaAt,
} from './layout.js';

export const FULL_MAP_SIZE = { width: 1000, height: 940 };
export const MINIMAP_SIZE = { width: 320, height: 300 };

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

function shorten(value, max) {
  const s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s;
}

function hexToRgba(hex, alpha) {
  const value = String(hex || '#4ea1ff').replace('#', '');
  const full = value.length === 3 ? value.split('').map((ch) => ch + ch).join('') : value;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return 'rgba(78,161,255,' + alpha + ')';
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function transform(width, height, compact) {
  const pad = compact ? 10 : 38;
  const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const worldD = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  const scale = Math.min((width - pad * 2) / worldW, (height - pad * 2) / worldD);
  const offX = (width - worldW * scale) / 2;
  const offY = (height - worldD * scale) / 2;
  return {
    scale,
    toX: (x) => offX + (x - WORLD_BOUNDS.minX) * scale,
    toY: (z) => offY + (z - WORLD_BOUNDS.minZ) * scale,
    pad,
  };
}

export function mapPointToWorld(px, py, width, height, compact) {
  const t = transform(width, height, compact);
  const worldW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
  const worldD = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
  const offX = (width - worldW * t.scale) / 2;
  const offY = (height - worldD * t.scale) / 2;
  return {
    x: WORLD_BOUNDS.minX + (px - offX) / t.scale,
    z: WORLD_BOUNDS.minZ + (py - offY) / t.scale,
  };
}

function label(ctx, text, x, y, opts) {
  const o = opts || {};
  ctx.font = (o.weight || 600) + ' ' + (o.size || 13) + 'px ' + FONT;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'middle';
  if (o.stroke !== false) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = o.strokeWidth || 3;
    ctx.strokeStyle = 'rgba(4,9,15,0.85)';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = o.color || '#dce5f0';
  ctx.fillText(text, x, y);
}

function pathSegment(t, target) {
  const dx = target.x - HUB.x;
  const dz = target.z - HUB.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.01) return null;
  const ux = dx / dist;
  const uz = dz / dist;
  const edge = Math.min(
    Math.abs(ux) > 1e-6 ? target.hw / Math.abs(ux) : Infinity,
    Math.abs(uz) > 1e-6 ? target.hd / Math.abs(uz) : Infinity,
  );
  const start = HUB.padR;
  const end = Math.max(start + 0.2, dist - edge);
  return {
    x1: t.toX(HUB.x + ux * start),
    y1: t.toY(HUB.z + uz * start),
    x2: t.toX(HUB.x + ux * end),
    y2: t.toY(HUB.z + uz * end),
  };
}

function drawPaths(ctx, t, compact) {
  const targets = ZONE_ORDER.map((zoneId) => {
    const lay = ZONE_LAYOUT[zoneId];
    return { x: lay.x, z: lay.z, hw: lay.w / 2, hd: lay.d / 2 };
  });
  targets.push({ x: ARRIVAL_PLAZA.x, z: ARRIVAL_PLAZA.z, hw: ARRIVAL_PLAZA.r, hd: ARRIVAL_PLAZA.r });

  ctx.lineCap = 'round';
  for (const target of targets) {
    const seg = pathSegment(t, target);
    if (!seg) continue;
    ctx.strokeStyle = 'rgba(25,51,80,0.92)';
    ctx.lineWidth = 1.45 * t.scale;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(94,160,226,0.26)';
    ctx.lineWidth = 0.18 * t.scale;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }
}

function drawBuildings(ctx, t, compact) {
  for (const b of BUILDINGS) {
    const x = t.toX(b.x - b.w / 2);
    const y = t.toY(b.z - b.d / 2);
    const w = b.w * t.scale;
    const h = b.d * t.scale;
    roundRect(ctx, x, y, w, h, 0.3 * t.scale);
    ctx.fillStyle = compact ? hexToRgba(b.accent, 0.22) : 'rgba(17,28,43,0.94)';
    ctx.fill();
    ctx.lineWidth = compact ? 1 : 1.8;
    ctx.strokeStyle = hexToRgba(b.accent, compact ? 0.75 : 0.8);
    ctx.stroke();
    if (b.kind === 'gate') continue;
    if (compact) {
      const short = b.name.split(' ')[0];
      label(ctx, short, x + w / 2, y + h / 2, {
        align: 'center',
        size: Math.max(6.5, Math.min(8.5, w * 0.17)),
        weight: 700,
        color: hexToRgba(b.accent, 0.95),
        strokeWidth: 2,
      });
    } else {
      label(ctx, b.name.toUpperCase(), x + w / 2, y + h / 2, {
        align: 'center',
        size: Math.min(12, Math.max(8.5, w * 0.14)),
        weight: 700,
        color: hexToRgba(b.accent, 0.95),
        strokeWidth: 3,
      });
    }
  }
}

function drawWorkshopBuilding(ctx, t, compact) {
  const b = WORKSHOP_BUILDING;
  const x = t.toX(b.x - b.w / 2);
  const y = t.toY(b.z - b.d / 2);
  const w = b.w * t.scale;
  const h = b.d * t.scale;
  roundRect(ctx, x, y, w, h, 0.22 * t.scale);
  ctx.fillStyle = compact ? 'rgba(28,62,92,0.28)' : 'rgba(16,30,46,0.94)';
  ctx.fill();
  ctx.lineWidth = compact ? 1.1 : 2;
  ctx.strokeStyle = 'rgba(255,180,84,0.8)';
  ctx.stroke();
}

function drawZone(ctx, t, zoneId, state, hoverArea, compact) {
  const lay = ZONE_LAYOUT[zoneId];
  const meta = ZONE_META[zoneId];
  const x = t.toX(lay.x - lay.w / 2);
  const y = t.toY(lay.z - lay.d / 2);
  const w = lay.w * t.scale;
  const h = lay.d * t.scale;
  const hovered = hoverArea === zoneId;

  roundRect(ctx, x, y, w, h, 0.38 * t.scale);
  ctx.fillStyle = hexToRgba(meta.color, hovered ? 0.2 : 0.115);
  ctx.fill();
  ctx.lineWidth = hovered ? (compact ? 2.5 : 4) : compact ? 1.2 : 2.2;
  ctx.strokeStyle = hovered ? '#f4f9ff' : hexToRgba(meta.color, 0.9);
  ctx.stroke();

  // Prop strip at the back of the zone (blocked area in explore mode). The
  // Workshop is a walk-in office, so it has desks instead of a prop strip.
  if (zoneId !== 'working') {
    ctx.fillStyle = hexToRgba(meta.color, 0.09);
    const stripH = 1.7 * t.scale;
    roundRect(ctx, x + 2, y + 2, w - 4, stripH, 0.28 * t.scale);
    ctx.fill();
  }

  const count = state.workers.filter((worker) => worker.state === zoneId).length;
  if (compact) {
    const shortName = (AREA_META[zoneId] && AREA_META[zoneId].short) || meta.zoneName;
    const text = shortName + (count > 0 ? ' · ' + count : '');
    label(ctx, text, x + w / 2, y + h * 0.3, {
      align: 'center',
      size: Math.max(8, Math.min(10, w * 0.18)),
      weight: 700,
      color: meta.color,
      strokeWidth: 2.5,
    });
  } else {
    label(ctx, meta.zoneName, x + w / 2, y + 22, {
      align: 'center',
      size: 18,
      weight: 700,
      color: meta.color,
      strokeWidth: 4,
    });
    const sub = count + ' worker' + (count === 1 ? '' : 's') + ' · ' + meta.stateLabel;
    label(ctx, sub, x + w / 2, y + 42, {
      align: 'center',
      size: 12,
      weight: 500,
      color: '#a9bdd4',
      strokeWidth: 3,
    });
  }
}

function drawHub(ctx, t, state, hoverArea, compact) {
  const cx = t.toX(HUB.x);
  const cy = t.toY(HUB.z);
  const color = state.projectColor || planColor(null);
  const hovered = hoverArea === 'hub';

  ctx.beginPath();
  ctx.arc(cx, cy, HUB.padR * t.scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(14,24,38,0.95)';
  ctx.fill();
  ctx.lineWidth = hovered ? (compact ? 2.5 : 4) : compact ? 1.4 : 2.4;
  ctx.strokeStyle = hovered ? '#f4f9ff' : color;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, HUB.discR * t.scale, 0, Math.PI * 2);
  ctx.lineWidth = compact ? 1 : 1.5;
  ctx.strokeStyle = hexToRgba(color, 0.55);
  ctx.stroke();

  const r = (compact ? 0.72 : 0.8) * t.scale;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.64, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.64, cy);
  ctx.closePath();
  ctx.fillStyle = hexToRgba(color, 0.9);
  ctx.fill();
  ctx.lineWidth = Math.max(1, 0.09 * t.scale);
  ctx.strokeStyle = '#f4f9ff';
  ctx.stroke();

  if (!compact) {
    label(ctx, 'PROJECT HUB', cx, cy + HUB.discR * t.scale + 18, {
      align: 'center',
      size: 14,
      weight: 700,
      color: '#eaf4ff',
      strokeWidth: 4,
    });
    label(ctx, shorten(state.projectName || 'No project', 30), cx, cy + HUB.discR * t.scale + 36, {
      align: 'center',
      size: 11,
      weight: 500,
      color: color,
      strokeWidth: 3,
    });
  } else {
    label(ctx, 'HUB', cx, cy + HUB.padR * t.scale + 9, {
      align: 'center',
      size: 9,
      weight: 700,
      color: '#cfe3ff',
      strokeWidth: 2.5,
    });
  }
}

function drawPlaza(ctx, t, hoverArea, compact) {
  const cx = t.toX(ARRIVAL_PLAZA.x);
  const cy = t.toY(ARRIVAL_PLAZA.z);
  const r = ARRIVAL_PLAZA.r * t.scale;
  const hovered = hoverArea === 'plaza';

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = hovered ? 'rgba(31,77,102,0.9)' : 'rgba(20,44,61,0.86)';
  ctx.fill();
  ctx.save();
  ctx.setLineDash(compact ? [] : [7, 5]);
  ctx.lineWidth = hovered ? (compact ? 2.5 : 4) : compact ? 1.2 : 2.2;
  ctx.strokeStyle = hovered ? '#f4f9ff' : '#5fd8ff';
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  ctx.lineWidth = compact ? 1 : 1.5;
  ctx.strokeStyle = 'rgba(95,216,255,0.5)';
  ctx.stroke();

  if (compact) {
    label(ctx, 'START', cx, cy - r * 0.15, {
      align: 'center',
      size: 8,
      weight: 700,
      color: '#9fe4ff',
      strokeWidth: 2.5,
    });
  } else {
    label(ctx, 'ARRIVAL PLAZA', cx, cy + r + 19, {
      align: 'center',
      size: 15,
      weight: 700,
      color: '#9fe4ff',
      strokeWidth: 4,
    });
    label(ctx, 'Spawn point · explore on foot', cx, cy + r + 38, {
      align: 'center',
      size: 11,
      weight: 500,
      color: '#9fb9cf',
      strokeWidth: 3,
    });
  }
}

function drawWorkers(ctx, t, state, compact) {
  const showNames = !compact && state.workers.length <= 14;
  for (const worker of state.workers) {
    const x = t.toX(worker.x);
    const y = t.toY(worker.z);
    const meta = ZONE_META[worker.state] || ZONE_META.idle;
    const r = compact ? 3.2 : 5;
    if (worker.id === state.selectedId || worker.id === state.aimedId) {
      ctx.beginPath();
      ctx.arc(x, y, r + (compact ? 2.4 : 4), 0, Math.PI * 2);
      ctx.lineWidth = compact ? 1.5 : 2.4;
      ctx.strokeStyle = worker.id === state.aimedId ? '#aee2ff' : '#ffffff';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = meta.color;
    ctx.fill();
    ctx.lineWidth = compact ? 1 : 1.6;
    ctx.strokeStyle = '#07111b';
    ctx.stroke();
    if (showNames) {
      label(ctx, worker.name, x + r + 4, y + 1, {
        size: 10,
        weight: 600,
        color: '#e8f2fc',
        strokeWidth: 3,
      });
    }
  }
}

function drawPlayer(ctx, t, state, compact) {
  const p = state.player;
  if (!p) return;
  const x = t.toX(p.x);
  const y = t.toY(p.z);
  const exploring = state.mode === 'explore';

  ctx.save();
  ctx.translate(x, y);
  if (exploring) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    const cone = compact ? 0.55 : 0.62;
    const reach = compact ? 2.9 : 5.2;
    ctx.arc(0, 0, reach * t.scale, -Math.PI / 2 - cone, -Math.PI / 2 + cone);
    ctx.closePath();
    ctx.fillStyle = 'rgba(120,220,255,0.15)';
    ctx.fill();
  }
  ctx.rotate(-(p.yaw || 0));
  const len = compact ? 8.5 : 14;
  const half = compact ? 5.5 : 9;
  ctx.beginPath();
  ctx.moveTo(0, -len);
  ctx.lineTo(half, len * 0.72);
  ctx.lineTo(0, len * 0.34);
  ctx.lineTo(-half, len * 0.72);
  ctx.closePath();
  ctx.fillStyle = exploring ? '#8fe4ff' : 'rgba(143,228,255,0.5)';
  ctx.fill();
  ctx.lineWidth = compact ? 1.3 : 2;
  ctx.strokeStyle = '#04101b';
  ctx.stroke();
  ctx.restore();

  if (!compact) {
    label(ctx, exploring ? 'YOU' : 'SPAWN / YOU', x + 15, y - 17, {
      size: 11,
      weight: 700,
      color: '#bfeeff',
      strokeWidth: 3,
    });
  }
}

function drawFullChrome(ctx, W, H, t, state) {
  // Grid in 2 m steps.
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(45,78,110,0.24)';
  ctx.beginPath();
  for (let x = Math.ceil(WORLD_BOUNDS.minX / 2) * 2; x <= WORLD_BOUNDS.maxX; x += 2) {
    ctx.moveTo(t.toX(x), t.toY(WORLD_BOUNDS.minZ));
    ctx.lineTo(t.toX(x), t.toY(WORLD_BOUNDS.maxZ));
  }
  for (let z = Math.ceil(WORLD_BOUNDS.minZ / 2) * 2; z <= WORLD_BOUNDS.maxZ; z += 2) {
    ctx.moveTo(t.toX(WORLD_BOUNDS.minX), t.toY(z));
    ctx.lineTo(t.toX(WORLD_BOUNDS.maxX), t.toY(z));
  }
  ctx.stroke();

  // Campus boundary.
  const bx = t.toX(WORLD_BOUNDS.minX);
  const by = t.toY(WORLD_BOUNDS.minZ);
  const bw = (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * t.scale;
  const bh = (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ) * t.scale;
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(78,161,255,0.42)';
  ctx.stroke();

  const corner = 20;
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(143,228,255,0.85)';
  for (const [cx, cy, sx, sy] of [
    [bx, by, 1, 1],
    [bx + bw, by, -1, 1],
    [bx, by + bh, 1, -1],
    [bx + bw, by + bh, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * corner, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * corner);
    ctx.stroke();
  }

  label(ctx, 'CAMPUS BOUNDARY', bx + 14, by + 15, {
    size: 10,
    weight: 600,
    color: '#6f93b5',
    strokeWidth: 3,
  });

  // Legend of worker states along the bottom-left.
  let lx = bx + 14;
  const ly = by + bh - 15;
  for (const zoneId of ZONE_ORDER) {
    const meta = ZONE_META[zoneId];
    ctx.beginPath();
    ctx.arc(lx + 5, ly, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = meta.color;
    ctx.fill();
    label(ctx, meta.stateLabel, lx + 15, ly + 1, {
      size: 11,
      weight: 600,
      color: '#b9cbe0',
      strokeWidth: 3,
    });
    lx += 22 + ctx.measureText(meta.stateLabel).width;
  }
}

export function drawWorldMap(ctx, width, height, state, options) {
  const opts = options || {};
  const compact = !!opts.compact;
  const hoverArea = opts.hoverArea || null;
  const t = transform(width, height, compact);

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, compact ? '#0b1624' : '#0b1624');
  bg.addColorStop(1, '#060b12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  if (!compact) {
    const glow = ctx.createRadialGradient(width * 0.5, height * 0.42, 20, width * 0.5, height * 0.42, width * 0.62);
    glow.addColorStop(0, 'rgba(40,86,133,0.22)');
    glow.addColorStop(1, 'rgba(7,11,17,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  if (!compact) drawFullChrome(ctx, width, height, t, state);

  drawPaths(ctx, t, compact);
  drawBuildings(ctx, t, compact);
  drawWorkshopBuilding(ctx, t, compact);
  drawHub(ctx, t, state, hoverArea, compact);
  for (const zoneId of ZONE_ORDER) drawZone(ctx, t, zoneId, state, hoverArea, compact);
  drawPlaza(ctx, t, hoverArea, compact);
  drawWorkers(ctx, t, state, compact);
  drawPlayer(ctx, t, state, compact);

  ctx.restore();
}

export function mapAreaLabel(areaId) {
  return areaId && AREA_META[areaId] ? AREA_META[areaId].name : 'Campus grounds';
}

export function areaForPoint(x, z) {
  return areaAt(x, z) || AREA_META.idle.id;
}
