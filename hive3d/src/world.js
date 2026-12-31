// Three.js world for FreeHive Projects: five state zones around a central hub,
// Arrival Plaza, animated robot workers, a walkable first-person mode with
// Quake-style movement, map state, worker picking and in-world interactions.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ZONE_LAYOUT, ZONE_META, ZONE_ORDER, planColor } from './model.js';
import {
  ARRIVAL_PLAZA,
  BLOCKERS,
  BUILDINGS,
  EXPLORE_SPAWN,
  HUB,
  PLATFORM_Y,
  PROJECT_CONSOLE,
  WORKSHOP_BUILDING,
  WORLD_BOUNDS,
  areaAt,
  areaSpot,
  floorHeightAt,
} from './layout.js';
import { buildWorkshopOffice, drawDeskScreen } from './office.js';
import {
  CROUCH_EYE_DROP,
  EYE_HEIGHT,
  LOOK_SENSITIVITY,
  PLAYER_RADIUS,
  RUN_SPEED,
  applyLook,
  createPlayer,
  horizontalSpeed,
  resetPlayer,
  stepPlayer,
} from './movement.js';

const MAX_VISIBLE_PER_ZONE = 20;
const OVERVIEW_FOV = 46;
const EXPLORE_FOV = 74;
const DRAG_LOOK_SENSITIVITY = 0.003;
const WORKER_BODY_RADIUS = 0.58;
const SUIT_COLORS = ['#3f7fbf', '#7a63c9', '#c46a8f', '#3f9c86', '#c58a45', '#5d7fe0', '#9a6bd1', '#4b93b8'];
// On desktop the camera is shifted right in world space so the diorama sits
// left of the legend panel; compact screens use a centered, wider view.
const CAMERA_HOME_DESKTOP = { pos: [4.8, 42, 64], target: [4.8, 0.5, 2.5] };
const CAMERA_HOME_COMPACT = { pos: [0, 50, 74], target: [0, 0, 2.5] };
const BUILDING_KIND_LABEL = {
  vault: 'Data storage',
  observatory: 'Sky watch',
  reactor: 'Power',
  crew: 'Rest and meals',
  hangar: 'Supply depot',
  gate: 'Campus gate',
};

function getHome(width) {
  return width >= 900 ? CAMERA_HOME_DESKTOP : CAMERA_HOME_COMPACT;
}

function hashString(value) {
  let h = 2166136261;
  const s = String(value || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shorten(value, max) {
  const s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, Math.max(1, max - 1)) + '…' : s;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function makeSprite(canvas, scaleH) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(scaleH * (canvas.width / canvas.height), scaleH, 1);
  return { texture, material, sprite };
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function createZoneSign(scaleH) {
  const { canvas, ctx } = makeCanvas(1024, 224);
  const { texture, material, sprite } = makeSprite(canvas, scaleH);
  let last = '';
  function draw(title, subtitle, color) {
    const key = title + '|' + subtitle + '|' + color;
    if (key === last) return;
    last = key;
    ctx.clearRect(0, 0, 1024, 224);
    roundRectPath(ctx, 6, 6, 1012, 212, 46);
    ctx.fillStyle = 'rgba(8,14,23,0.88)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.globalAlpha = 1;
    roundRectPath(ctx, 28, 40, 16, 144, 8);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2f7ff';
    ctx.font = '700 74px ' + FONT;
    ctx.fillText(shorten(title, 21), 70, 94);
    ctx.fillStyle = '#9fb2c9';
    ctx.font = '500 40px ' + FONT;
    ctx.fillText(shorten(subtitle, 36), 72, 160);
    texture.needsUpdate = true;
  }
  return { sprite, draw };
}

function createHubSign(scaleH) {
  const { canvas, ctx } = makeCanvas(1024, 384);
  const { texture, material, sprite } = makeSprite(canvas, scaleH);
  let last = '';
  function draw(title, status, detail, color) {
    const key = [title, status, detail, color].join('|');
    if (key === last) return;
    last = key;
    ctx.clearRect(0, 0, 1024, 384);
    roundRectPath(ctx, 6, 6, 1012, 372, 52);
    ctx.fillStyle = 'rgba(8,14,23,0.9)';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2f7ff';
    ctx.font = '700 66px ' + FONT;
    ctx.fillText(shorten(title, 24), 54, 92);
    ctx.beginPath();
    ctx.arc(72, 190, 14, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = color;
    ctx.font = '700 42px ' + FONT;
    ctx.fillText(shorten(status, 30), 100, 192);
    ctx.fillStyle = '#9fb2c9';
    ctx.font = '500 36px ' + FONT;
    ctx.fillText(shorten(detail, 48), 54, 276);
    texture.needsUpdate = true;
  }
  return { sprite, draw };
}

function createTag(scaleH) {
  const { canvas, ctx } = makeCanvas(512, 160);
  const { texture, material, sprite } = makeSprite(canvas, scaleH);
  let last = '';
  function draw(name, line2, color) {
    const key = [name, line2, color].join('|');
    if (key === last) return;
    last = key;
    ctx.clearRect(0, 0, 512, 160);
    roundRectPath(ctx, 4, 4, 504, 152, 38);
    ctx.fillStyle = 'rgba(8,13,21,0.88)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(50, 58, 14, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2f7ff';
    ctx.font = '700 46px ' + FONT;
    ctx.fillText(shorten(name, 15), 78, 58);
    ctx.fillStyle = '#9fb2c9';
    ctx.font = '500 29px ' + FONT;
    ctx.fillText(shorten(line2, 27), 34, 114);
    texture.needsUpdate = true;
  }
  return { sprite, draw, texture, material };
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const word of words) {
    const test = cur ? cur + ' ' + word : word;
    if (!cur || ctx.measureText(test).width <= maxWidth) cur = test;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  let last = kept[maxLines - 1];
  while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1);
  kept[maxLines - 1] = last + '…';
  return kept;
}

function createBubble() {
  const { canvas, ctx } = makeCanvas(640, 232);
  const { texture, material, sprite } = makeSprite(canvas, 0.92);
  const baseW = 0.92 * (canvas.width / canvas.height);
  const baseH = 0.92;
  sprite.visible = false;
  function draw(text, color) {
    ctx.clearRect(0, 0, 640, 232);
    roundRectPath(ctx, 8, 8, 624, 196, 44);
    ctx.fillStyle = 'rgba(7,13,22,0.95)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(292, 200);
    ctx.lineTo(348, 200);
    ctx.lineTo(320, 230);
    ctx.closePath();
    ctx.fillStyle = 'rgba(7,13,22,0.95)';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.font = '600 38px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f2f7ff';
    const lines = wrapLines(ctx, text, 564, 3);
    const lineH = lines.length > 2 ? 44 : 50;
    const startY = 104 - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, i) => ctx.fillText(line, 320, startY + i * lineH));
    texture.needsUpdate = true;
  }
  return { sprite, material, texture, draw, baseW, baseH };
}

function createFloorLabel() {
  const { canvas, ctx } = makeCanvas(1024, 224);
  ctx.clearRect(0, 0, 1024, 224);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.font = '800 88px ' + FONT;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(4,10,18,0.85)';
  ctx.strokeText('ARRIVAL PLAZA', 512, 86);
  ctx.fillStyle = '#c8f1ff';
  ctx.fillText('ARRIVAL PLAZA', 512, 86);
  ctx.font = '600 34px ' + FONT;
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(4,10,18,0.85)';
  ctx.strokeText('START HERE · EXPLORE ON FOOT', 512, 166);
  ctx.fillStyle = '#8fd0e8';
  ctx.fillText('START HERE · EXPLORE ON FOOT', 512, 166);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0.95 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 1.32), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

function createConsoleScreenTexture() {
  const { canvas, ctx } = makeCanvas(512, 320);
  ctx.fillStyle = '#06182a';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#5fd8ff';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 300);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#c8f1ff';
  ctx.font = '700 44px ' + FONT;
  ctx.fillText('PROJECT CONSOLE', 34, 72);
  ctx.fillStyle = '#5fd8ff';
  ctx.fillRect(34, 104, 444, 4);
  ctx.font = '500 29px ' + FONT;
  ctx.fillStyle = '#9fe0ff';
  ['> plan a project', '> approve the plan', '> add or remove agents', '> create a project'].forEach((line, i) => {
    ctx.fillText(line, 40, 152 + i * 42);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function addBox(parent, w, h, d, x, y, z, material, opts) {
  const o = opts || {};
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  if (o.rx) mesh.rotation.x = o.rx;
  if (o.ry) mesh.rotation.y = o.ry;
  if (o.rz) mesh.rotation.z = o.rz;
  mesh.castShadow = !!o.cast;
  mesh.receiveShadow = !!o.receive;
  parent.add(mesh);
  return mesh;
}

function computeSlots(zoneId, count) {
  const lay = ZONE_LAYOUT[zoneId];
  const visible = Math.min(count, MAX_VISIBLE_PER_ZONE);
  if (!visible) return [];
  const cols = Math.max(1, Math.ceil(Math.sqrt(visible * 1.3)));
  const rows = Math.max(1, Math.ceil(visible / cols));
  const zMin = -lay.d / 2 + 1.95;
  const zMax = lay.d / 2 - 0.9;
  const availW = lay.w - 1.1;
  const availD = Math.max(0.1, zMax - zMin);
  const sx = cols > 1 ? Math.min(1.75, availW / (cols - 1)) : 0;
  const sz = rows > 1 ? Math.min(1.85, availD / (rows - 1)) : 0;
  const centerZ = (zMin + zMax) / 2;
  const out = [];
  for (let i = 0; i < visible; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    const inRow = Math.min(cols, visible - row * cols);
    out.push({
      x: (col - (inRow - 1) / 2) * sx,
      z: centerZ + (row - (rows - 1) / 2) * sz,
    });
  }
  return out;
}

function buildZone(zoneId, scene, tickers) {
  const meta = ZONE_META[zoneId];
  const lay = ZONE_LAYOUT[zoneId];
  const group = new THREE.Group();
  group.name = 'zone-' + zoneId;
  group.position.set(lay.x, 0, lay.z);
  scene.add(group);

  const color = new THREE.Color(meta.color);
  const sm = (c, o) => {
    const opts = o || {};
    return new THREE.MeshStandardMaterial({
      color: c,
      roughness: opts.roughness === undefined ? 0.8 : opts.roughness,
      metalness: opts.metalness === undefined ? 0.1 : opts.metalness,
      emissive: opts.emissive === undefined ? 0x000000 : opts.emissive,
      emissiveIntensity: opts.emissiveIntensity === undefined ? 0 : opts.emissiveIntensity,
      flatShading: !!opts.flat,
    });
  };

  const slabMat = sm(meta.floor, { roughness: 0.86, metalness: 0.18 });
  const topColor = new THREE.Color(meta.floor).lerp(new THREE.Color(0xffffff), 0.08);
  const topMat = sm(topColor, { roughness: 0.8, metalness: 0.2, emissive: color, emissiveIntensity: 0.06 });
  const glowMat = new THREE.MeshBasicMaterial({ color });

  const base = new THREE.Mesh(new RoundedBoxGeometry(lay.w, 0.34, lay.d, 4, 0.22), slabMat);
  base.position.y = 0.17;
  base.receiveShadow = true;
  group.add(base);
  const top = new THREE.Mesh(new RoundedBoxGeometry(lay.w - 0.36, 0.1, lay.d - 0.36, 3, 0.16), topMat);
  top.position.y = 0.37;
  top.receiveShadow = true;
  group.add(top);

  const stripY = 0.425;
  addBox(group, lay.w - 0.5, 0.05, 0.07, 0, stripY, lay.d / 2 - 0.13, glowMat);
  addBox(group, lay.w - 0.5, 0.05, 0.07, 0, stripY, -lay.d / 2 + 0.13, glowMat);
  addBox(group, 0.07, 0.05, lay.d - 0.5, lay.w / 2 - 0.13, stripY, 0, glowMat);
  addBox(group, 0.07, 0.05, lay.d - 0.5, -lay.w / 2 + 0.13, stripY, 0, glowMat);

  const light = new THREE.PointLight(color, 36, 17, 2);
  light.position.set(0, 3.8, 0);
  group.add(light);

  const backZ = -lay.d / 2 + 1.0;

  if (zoneId === 'pending') {
    const fabric = sm(0x2f4a66, { roughness: 0.85 });
    const metal = sm(0x3a4658, { roughness: 0.5, metalness: 0.5 });
    const cream = sm(0xe8eef7, { roughness: 0.6, emissive: 0x223247, emissiveIntensity: 0.4 });
    for (const bx of [-3.75, 3.75]) {
      addBox(group, 3.1, 0.14, 0.62, bx, PLATFORM_Y + 0.5, backZ, fabric, { cast: true });
      addBox(group, 3.1, 0.58, 0.12, bx, PLATFORM_Y + 0.86, backZ - 0.3, fabric, { cast: true });
      for (const lx of [-1.35, 1.35]) addBox(group, 0.12, 0.5, 0.5, bx + lx, PLATFORM_Y + 0.25, backZ, metal);
    }
    // Side tables with lamps between the benches and the centre clock.
    for (const bx of [-1.6, 1.6]) {
      addBox(group, 0.75, 0.5, 0.6, bx, PLATFORM_Y + 0.25, backZ - 0.1, metal, { cast: true });
      addBox(group, 0.16, 0.32, 0.16, bx, PLATFORM_Y + 0.66, backZ - 0.1, cream, { emissive: 0x5aa9ff, emissiveIntensity: 0.6 });
    }
    addBox(group, 0.12, 2.0, 0.12, 0, PLATFORM_Y + 1.0, backZ - 0.08, metal, { cast: true });
    const clock = new THREE.Group();
    clock.position.set(0, PLATFORM_Y + 2.35, backZ - 0.02);
    group.add(clock);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 28), cream);
    face.rotation.x = Math.PI / 2;
    face.castShadow = true;
    clock.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.05, 10, 32), metal);
    rim.position.z = 0.05;
    clock.add(rim);
    const handMat = new THREE.MeshBasicMaterial({ color: 0x162230 });
    const minute = new THREE.Group();
    minute.position.z = 0.078;
    clock.add(minute);
    addBox(minute, 0.055, 0.34, 0.025, 0, 0.15, 0, handMat);
    const hourHand = new THREE.Group();
    hourHand.position.z = 0.098;
    clock.add(hourHand);
    addBox(hourHand, 0.07, 0.23, 0.025, 0, 0.1, 0, handMat);
    addBox(clock, 0.09, 0.09, 0.04, 0, 0, 0.11, glowMat);
    tickers.push((t) => {
      minute.rotation.z = -t * 0.6;
      hourHand.rotation.z = -t * 0.05;
    });
    const potMat = sm(0x4a3b33, { roughness: 0.9 });
    const leafMat = sm(0x3f8f5b, { roughness: 0.8, flat: true });
    for (const px of [-4.75, 4.75]) {
      addBox(group, 0.42, 0.4, 0.42, px, PLATFORM_Y + 0.2, backZ + 0.2, potMat, { cast: true });
      const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), leafMat);
      leaf.position.set(px, PLATFORM_Y + 0.72, backZ + 0.2);
      leaf.castShadow = true;
      group.add(leaf);
    }
    // A row of waiting chairs at the front of the lounge.
    for (const cx of [-3.6, -2.5, 2.5, 3.6]) {
      addBox(group, 0.7, 0.1, 0.6, cx, PLATFORM_Y + 0.38, -backZ + 0.5, fabric, { cast: true });
      addBox(group, 0.7, 0.55, 0.1, cx, PLATFORM_Y + 0.68, -backZ + 0.22, fabric, { cast: true });
      for (const lx of [-0.25, 0.25]) addBox(group, 0.08, 0.34, 0.48, cx + lx, PLATFORM_Y + 0.17, -backZ + 0.5, metal);
    }
  }

  if (zoneId === 'failed') {
    const steel = sm(0x3a3f4a, { roughness: 0.5, metalness: 0.55 });
    const dark = sm(0x22262f, { roughness: 0.8 });
    const orange = sm(0xd97a2b, { roughness: 0.6, emissive: 0x4a2200, emissiveIntensity: 0.35 });
    addBox(group, 2.2, 0.9, 0.72, 0, PLATFORM_Y + 0.5, backZ - 0.05, dark, { cast: true, rz: 0.1 });
    addBox(group, 1.8, 0.42, 0.06, 0, PLATFORM_Y + 0.66, backZ + 0.33, sm(0x161b24, { roughness: 0.4, emissive: 0x420b0b, emissiveIntensity: 0.5 }), { rz: 0.1 });
    for (const px of [-4.55, 4.55]) {
      addBox(group, 0.16, 1.25, 0.16, px, PLATFORM_Y + 0.62, backZ + 0.15, orange, { cast: true });
      addBox(group, 0.52, 0.16, 0.2, px, PLATFORM_Y + 1.05, backZ + 0.15, sm(0x1b1f27, { roughness: 0.6 }));
    }
    addBox(group, 0.1, 1.85, 0.1, 3.4, PLATFORM_Y + 0.92, backZ + 0.25, steel, { cast: true });
    const beaconMat = sm(meta.color, { emissive: meta.color, emissiveIntensity: 1.4, roughness: 0.3 });
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), beaconMat);
    beacon.position.set(3.4, PLATFORM_Y + 1.95, backZ + 0.25);
    // Repair stands with hanging tools on both sides.
    for (const sx of [-1, 1]) {
      addBox(group, 0.12, 1.7, 0.12, sx * 4.0, PLATFORM_Y + 0.85, -backZ + 0.6, steel, { cast: true });
      addBox(group, 1.1, 0.12, 0.12, sx * 4.0, PLATFORM_Y + 1.7, -backZ + 0.6, steel, { cast: true });
      for (let i = 0; i < 3; i++) {
        addBox(group, 0.08, 0.5, 0.08, sx * 4.0 - 0.35 + i * 0.35, PLATFORM_Y + 1.4, -backZ + 0.6, orange);
      }
    }
    // Spare tyre stack.
    for (let i = 0; i < 3; i++) {
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 10, 20), sm(0x181c23, { roughness: 0.95 }));
      tyre.rotation.x = Math.PI / 2;
      tyre.position.set(-1.9, PLATFORM_Y + 0.15 + i * 0.26, backZ + 0.2);
      tyre.castShadow = true;
      group.add(tyre);
    }
    beacon.castShadow = true;
    group.add(beacon);
    tickers.push((t) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
      beaconMat.emissiveIntensity = 0.5 + 1.9 * pulse;
      beacon.scale.setScalar(0.9 + 0.18 * pulse);
    });
  }

  if (zoneId === 'succeeded') {
    const trunk = sm(0x6b4f35, { roughness: 0.85 });
    const leafA = sm(0x3f8f5b, { roughness: 0.8, flat: true });
    const leafB = sm(0x5cae70, { roughness: 0.8, flat: true });
    const gold = sm(0xe0b04a, { roughness: 0.22, metalness: 0.85, emissive: 0x6a4a00, emissiveIntensity: 0.3 });
    const stone = sm(0x55606e, { roughness: 0.8 });
    const trees = [
      [-4.3, backZ + 0.05, 1.05, leafA],
      [4.3, backZ + 0.05, 1.15, leafB],
      [-3.2, backZ - 0.12, 0.78, leafB],
      [3.25, backZ - 0.12, 0.82, leafA],
    ];
    for (const [tx, tz, sc, leafMat] of trees) {
      addBox(group, 0.24 * sc, 0.9 * sc, 0.24 * sc, tx, PLATFORM_Y + 0.45 * sc, tz, trunk, { cast: true });
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62 * sc, 0), leafMat);
      crown.position.set(tx, PLATFORM_Y + 1.25 * sc, tz);
      crown.scale.set(1, 1.15, 1);
      crown.castShadow = true;
      group.add(crown);
      const crown2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 * sc, 0), leafMat);
      crown2.position.set(tx + 0.28 * sc, PLATFORM_Y + 1.62 * sc, tz - 0.05);
      crown2.castShadow = true;
      group.add(crown2);
    }
    addBox(group, 0.95, 0.5, 0.95, 0, PLATFORM_Y + 0.25, backZ - 0.05, stone, { cast: true });
    const trophy = new THREE.Group();
    trophy.position.set(0, PLATFORM_Y + 0.5, backZ - 0.05);
    group.add(trophy);
    const tbase = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.09, 20), gold);
    tbase.position.y = 0.05;
    trophy.add(tbase);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.26, 16), gold);
    stem.position.y = 0.22;
    trophy.add(stem);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 14), gold);
    cup.position.y = 0.58;
    cup.scale.set(1, 1.15, 1);
    cup.castShadow = true;
    trophy.add(cup);
    for (const sx of [-1, 1]) {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 20, Math.PI), gold);
      handle.position.set(sx * 0.34, 0.6, 0);
      handle.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
      trophy.add(handle);
    }
    tickers.push((t) => {
      trophy.rotation.y = t * 0.45;
      trophy.position.y = PLATFORM_Y + 0.5 + Math.sin(t * 1.5) * 0.02;
    });
    const flowerColors = [0xffd166, 0xff8fab, 0xffffff];
    const rng = seeded(21);
    for (let i = 0; i < 18; i++) {
      const fm = new THREE.MeshBasicMaterial({ color: flowerColors[i % flowerColors.length] });
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), fm);
      flower.position.set((rng() - 0.5) * (lay.w - 1.2), 0.48, lay.d / 2 - 0.95 + (rng() - 0.5) * 0.8);
      group.add(flower);
    }
  }

  if (zoneId === 'idle') {
    const steel = sm(0x3b3a52, { roughness: 0.55, metalness: 0.4 });
    const crate = sm(0x4a4664, { roughness: 0.8 });
    const capMat = sm(meta.color, { emissive: meta.color, emissiveIntensity: 1.0, roughness: 0.3 });
    for (const px of [-4.2, 4.2]) {
      const pbase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.26, 20), steel);
      pbase.position.set(px, PLATFORM_Y + 0.13, backZ + 0.15);
      pbase.castShadow = true;
      group.add(pbase);
      addBox(group, 0.3, 1.55, 0.3, px, PLATFORM_Y + 0.26 + 0.775, backZ + 0.15, steel, { cast: true });
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), capMat);
      cap.position.set(px, PLATFORM_Y + 1.95, backZ + 0.15);
      cap.castShadow = true;
      group.add(cap);
    }
    addBox(group, 0.85, 0.85, 0.85, -1.9, PLATFORM_Y + 0.425, backZ - 0.05, crate, { cast: true, ry: 0.2 });
    addBox(group, 0.6, 0.6, 0.6, -1.1, PLATFORM_Y + 0.3, backZ + 0.1, crate, { cast: true, ry: -0.3 });
    addBox(group, 0.55, 0.55, 0.55, -1.2, PLATFORM_Y + 0.875, backZ + 0.05, crate, { cast: true, ry: 0.5 });
    addBox(group, 0.8, 0.8, 0.8, 1.5, PLATFORM_Y + 0.4, backZ + 0.05, crate, { cast: true, ry: 0.35 });
    addBox(group, 0.6, 0.6, 0.6, 2.35, PLATFORM_Y + 0.3, backZ - 0.05, crate, { cast: true, ry: -0.2 });
    // A charging pad ring in the middle of the dock.
    const padRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 8, 40), new THREE.MeshBasicMaterial({ color: meta.color, transparent: true, opacity: 0.6 }));
    padRing.rotation.x = Math.PI / 2;
    padRing.position.set(0, PLATFORM_Y + 0.11, backZ + 0.9);
    group.add(padRing);
    tickers.push((t) => {
      padRing.rotation.z = t * 0.4;
      padRing.scale.setScalar(1 + Math.sin(t * 2.1) * 0.04);
    });
    tickers.push((t) => {
      capMat.emissiveIntensity = 0.55 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4));
    });
  }

  const sign = createZoneSign(1.3);
  // Front-row signs sit lower so they do not cover the back-row platforms.
  const signY = lay.z > 0 ? 3.05 : 4.15;
  sign.sprite.position.set(0, signY, -lay.d / 2 + 0.25);
  if (zoneId === 'working') {
    sign.sprite.position.set(
      WORKSHOP_BUILDING.x - lay.x,
      PLATFORM_Y + WORKSHOP_BUILDING.wallH + 0.72,
      WORKSHOP_BUILDING.z + WORKSHOP_BUILDING.d / 2 - lay.z + 0.05,
    );
  }
  sign.sprite.renderOrder = 1;
  group.add(sign.sprite);

  return { group, sign, light };
}

function buildArrivalPlaza(scene, tickers) {
  const group = new THREE.Group();
  group.name = 'arrival-plaza';
  group.position.set(ARRIVAL_PLAZA.x, 0, ARRIVAL_PLAZA.z);
  scene.add(group);

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x111c2a, roughness: 0.7, metalness: 0.28 });
  const topMat = new THREE.MeshStandardMaterial({
    color: 0x173a4d,
    roughness: 0.55,
    metalness: 0.3,
    emissive: 0x0c3950,
    emissiveIntensity: 0.55,
  });
  const cyan = new THREE.MeshBasicMaterial({ color: 0x5fd8ff });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x5fd8ff, transparent: true, opacity: 0.85 });

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(ARRIVAL_PLAZA.baseR, ARRIVAL_PLAZA.baseR + 0.12, 0.15, 56),
    baseMat,
  );
  base.position.y = 0.075;
  base.receiveShadow = true;
  group.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(ARRIVAL_PLAZA.r, ARRIVAL_PLAZA.r, 0.05, 56), topMat);
  top.position.y = 0.155;
  top.receiveShadow = true;
  group.add(top);

  const pScale = ARRIVAL_PLAZA.r / 2.55;
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.2 * pScale, 0.04, 8, 64), ringMat);
  ringA.rotation.x = Math.PI / 2;
  ringA.position.y = 0.19;
  group.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.95 * pScale, 0.028, 8, 40), ringMat);
  ringB.rotation.x = Math.PI / 2;
  ringB.position.y = 0.19;
  group.add(ringB);

  // Three chevrons on the hub side show the walking direction.
  for (let i = 0; i < 3; i++) {
    const chevron = addBox(group, 0.8 - i * 0.12, 0.018, 0.09, 0, 0.188, -2.4 - i * 0.32, cyan);
    chevron.material = cyan;
  }

  const floorLabel = createFloorLabel();
  floorLabel.position.set(0, 0.187, 0.7);
  group.add(floorLabel);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const px = sx * 2.5 * pScale;
      const pz = sz * 2.5 * pScale;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.15, 12), baseMat);
      post.position.set(px, 0.575, pz);
      post.castShadow = true;
      group.add(post);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), cyan);
      cap.position.set(px, 1.3, pz);
      group.add(cap);
    }
  }

  const light = new THREE.PointLight(0x5fd8ff, 16, 15, 2);
  light.position.set(0, 2.8, 0);
  group.add(light);

  tickers.push((t) => {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.1);
    ringMat.opacity = 0.52 + 0.35 * pulse;
    ringA.rotation.z = t * 0.12;
    ringB.rotation.z = -t * 0.24;
  });
  return group;
}

function buildPerimeter(scene) {
  const group = new THREE.Group();
  group.name = 'campus-perimeter';
  scene.add(group);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0x2c5a80, transparent: true, opacity: 0.62 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x22364f, roughness: 0.5, metalness: 0.5 });
  const capMat = new THREE.MeshBasicMaterial({ color: 0x5fd8ff });
  const { minX, maxX, minZ, maxZ } = WORLD_BOUNDS;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const w = maxX - minX;
  const d = maxZ - minZ;

  addBox(group, w, 0.035, 0.085, cx, 0.03, minZ, lineMat);
  addBox(group, w, 0.035, 0.085, cx, 0.03, maxZ, lineMat);
  addBox(group, 0.085, 0.035, d, minX, 0.03, cz, lineMat);
  addBox(group, 0.085, 0.035, d, maxX, 0.03, cz, lineMat);

  const smallPost = new THREE.CylinderGeometry(0.07, 0.11, 1.15, 10);
  const cornerPost = new THREE.CylinderGeometry(0.11, 0.16, 2.5, 12);
  const capGeo = new THREE.OctahedronGeometry(0.16, 0);

  function addPost(x, z, corner) {
    const h = corner ? 2.5 : 1.15;
    const post = new THREE.Mesh(corner ? cornerPost : smallPost, postMat);
    post.position.set(x, h / 2, z);
    post.castShadow = true;
    group.add(post);
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(x, h + 0.18, z);
    cap.scale.setScalar(corner ? 1.1 : 0.72);
    group.add(cap);
  }

  const edgeZ = [minZ, maxZ];
  const edgeX = [minX, maxX];
  for (const x of edgeX) {
    for (const z of edgeZ) addPost(x, z, true);
    const stepCount = Math.round(d / 7);
    for (let i = 1; i < stepCount; i++) addPost(x, minZ + (d * i) / stepCount, false);
  }
  for (const z of edgeZ) {
    const stepCount = Math.round(w / 7);
    for (let i = 1; i < stepCount; i++) addPost(minX + (w * i) / stepCount, z, false);
  }

  // Low glowing curb along the inside of the perimeter.
  const curbMat = new THREE.MeshBasicMaterial({ color: 0x1d4364 });
  addBox(group, w - 0.6, 0.06, 0.16, cx, 0.03, minZ + 0.25, curbMat);
  addBox(group, w - 0.6, 0.06, 0.16, cx, 0.03, maxZ - 0.25, curbMat);
  addBox(group, 0.16, 0.06, d - 0.6, minX + 0.25, 0.03, cz, curbMat);
  addBox(group, 0.16, 0.06, d - 0.6, maxX - 0.25, 0.03, cz, curbMat);
  return group;
}

// Landmark buildings: each is a solid prop matched to BUILDINGS in layout.js.
function buildLandmarks(scene, tickers) {
  const group = new THREE.Group();
  group.name = 'campus-buildings';
  scene.add(group);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x18283b, roughness: 0.72, metalness: 0.28 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x263b53, roughness: 0.5, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0e1826, roughness: 0.6, metalness: 0.4 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3c4f66, roughness: 0.4, metalness: 0.62 });
  let beam = null;

  function buildingLabel(name, sub, color) {
    const sign = createZoneSign(1.2);
    sign.draw(name, sub, color);
    sign.sprite.position.set(0, 0, 0);
    sign.sprite.renderOrder = 1;
    return sign.sprite;
  }

  for (const b of BUILDINGS) {
    const bg = new THREE.Group();
    bg.position.set(b.x, 0, b.z);
    group.add(bg);
    const accent = new THREE.Color(b.accent);
    const glowMat = new THREE.MeshBasicMaterial({ color: accent });
    const softMat = new THREE.MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.8, roughness: 0.4 });
    const baseY = 0.3;

    addBox(bg, b.w + 0.7, 0.3, b.d + 0.7, 0, 0.15, 0, darkMat, { cast: true, receive: true });

    if (b.kind === 'gate') {
      addBox(bg, b.w - 0.2, b.h - 0.5, b.d - 0.2, 0, 0.3 + (b.h - 0.5) / 2, 0, wallMat, { cast: true, receive: true });
      for (let i = 0; i < 4; i++) {
        addBox(bg, b.w - 0.05, 0.1, b.d - 0.05, 0, 0.9 + i * 1.15, 0, glowMat);
      }
      addBox(bg, b.w + 0.3, 0.26, b.d + 0.3, 0, 0.3 + b.h - 0.5 + 0.13, 0, roofMat, { cast: true });
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), softMat);
      cap.position.set(0, b.h + 0.55, 0);
      cap.castShadow = true;
      bg.add(cap);
      tickers.push((t) => {
        cap.rotation.y = t * 0.9;
      });
      continue;
    }

    addBox(bg, b.w, b.h, b.d, 0, baseY + b.h / 2, 0, wallMat, { cast: true, receive: true });
    addBox(bg, b.w + 0.4, 0.24, b.d + 0.4, 0, baseY + b.h + 0.12, 0, roofMat, { cast: true });

    // Window grids on the front (south, +Z) and both sides.
    const rows = Math.max(2, Math.floor(b.h / 1.6));
    const cols = Math.max(2, Math.floor(b.w / 1.8));
    const winW = (b.w / cols) * 0.56;
    const winH = 0.52;
    for (let r = 0; r < rows; r++) {
      const wy = baseY + 1.05 + (r * (b.h - 1.4)) / rows;
      for (let i = 0; i < cols; i++) {
        const wx = -b.w / 2 + ((i + 0.5) * b.w) / cols;
        const mat = (i + r) % 4 === 0 ? softMat : glowMat;
        addBox(bg, winW, winH, 0.05, wx, wy, b.d / 2 + 0.03, mat);
        addBox(bg, winW, winH, 0.05, wx, wy, -b.d / 2 - 0.03, mat);
      }
    }
    for (let r = 0; r < Math.max(1, rows - 1); r++) {
      const wy = baseY + 1.2 + (r * (b.h - 1.5)) / Math.max(1, rows - 1);
      addBox(bg, 0.05, 0.34, b.d * 0.7, b.w / 2 + 0.03, wy, 0, softMat);
      addBox(bg, 0.05, 0.34, b.d * 0.7, -b.w / 2 - 0.03, wy, 0, softMat);
    }

    // Front door and awning face the campus interior (+Z for north-side
    // buildings, -Z for the south-side ones).
    const doorZ = b.z > 10 ? -b.d / 2 - 0.05 : b.d / 2 + 0.05;
    const doorDir = doorZ > 0 ? 1 : -1;
    addBox(bg, Math.min(1.5, b.w * 0.22), 1.9, 0.09, 0, baseY + 0.95, doorZ, softMat);
    addBox(bg, Math.min(2.6, b.w * 0.36), 0.12, 0.8, 0, baseY + 2.08, doorZ + doorDir * 0.35, roofMat, { cast: true });

    if (b.kind === 'vault') {
      for (const dx of [-b.w / 2 + 0.35, b.w / 2 - 0.35]) {
        addBox(bg, 0.12, b.h * 0.75, 0.12, dx, baseY + b.h * 0.4, b.d / 2 + 0.08, glowMat);
      }
      for (const dz of [-2.4, 2.2]) {
        addBox(bg, 1.7, 0.7, 1.9, 0, baseY + b.h + 0.6, dz, metalMat, { cast: true });
        addBox(bg, 1.1, 0.1, 1.3, 0, baseY + b.h + 0.99, dz, darkMat);
      }
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), softMat);
      beacon.position.set(-1.4, baseY + b.h + 1.3, 0);
      bg.add(beacon);
      tickers.push((t) => {
        softMat.emissiveIntensity = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.1));
      });
    } else if (b.kind === 'observatory') {
      const domeMat = new THREE.MeshStandardMaterial({ color: 0x6677a8, roughness: 0.35, metalness: 0.55, emissive: 0x2a2350, emissiveIntensity: 0.4 });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(Math.min(b.w, b.d) * 0.36, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      dome.position.set(0, baseY + b.h + 0.2, 0);
      dome.castShadow = true;
      bg.add(dome);
      const scope = new THREE.Group();
      scope.position.set(0, baseY + b.h + 0.55, 0);
      bg.add(scope);
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 2.1, 16), metalMat);
      tube.rotation.x = -0.85;
      tube.position.set(0, 0.82, 0.65);
      tube.castShadow = true;
      scope.add(tube);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), softMat);
      lens.rotation.x = -0.85;
      lens.position.set(0, 1.52, 1.32);
      scope.add(lens);
      tickers.push((t) => {
        scope.rotation.y = Math.sin(t * 0.3) * 0.9;
      });
    } else if (b.kind === 'reactor') {
      for (const dx of [-3.1, 3.1]) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.78, 2.4, 20), metalMat);
        stack.position.set(dx, baseY + b.h + 1.3, -0.2);
        stack.castShadow = true;
        bg.add(stack);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 24), glowMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(dx, baseY + b.h + 2.45, -0.2);
        bg.add(ring);
      }
      addBox(bg, 2.2, 0.8, 1.4, 0, baseY + b.h + 0.6, 0.4, darkMat, { cast: true });
      tickers.push((t) => {
        glowMat.color.copy(accent).multiplyScalar(0.75 + 0.25 * Math.sin(t * 4.2));
      });
    } else if (b.kind === 'crew') {
      // Rooftop garden planters and string lights.
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x4d9a63, roughness: 0.85, flatShading: true });
      for (const dx of [-3.2, -1.1, 1.1, 3.2]) {
        addBox(bg, 1.4, 0.42, 1.0, dx, baseY + b.h + 0.45, 1.4, metalMat, { cast: true });
        const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 0), leafMat);
        bush.position.set(dx, baseY + b.h + 0.94, 1.4);
        bush.castShadow = true;
        bg.add(bush);
      }
      for (const dx of [-2.2, 0, 2.2]) {
        addBox(bg, 0.06, 0.06, 0.06, dx, baseY + b.h + 0.85, -1.6, glowMat);
      }
      addBox(bg, 4.4, 0.1, 0.1, 0, baseY + 1.0, b.d / 2 + 0.45, metalMat);
    } else if (b.kind === 'hangar') {
      for (let i = 0; i < 3; i++) {
        addBox(bg, b.w * 0.86, 0.1, 0.24, 0, baseY + b.h + 0.3, -1.6 + i * 1.6, roofMat);
      }
      const bigDoor = addBox(bg, 3.6, 2.8, 0.1, 0, baseY + 1.4, -b.d / 2 - 0.08, darkMat);
      for (let i = 0; i < 6; i++) {
        addBox(bg, 3.4, 0.09, 0.12, 0, baseY + 0.35 + i * 0.46, -b.d / 2 - 0.14, softMat);
      }
      bigDoor.castShadow = false;
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), softMat);
      beacon.position.set(0, baseY + b.h + 1.0, 0);
      bg.add(beacon);
    }

    const label = buildingLabel(b.name.toUpperCase(), BUILDING_KIND_LABEL[b.kind] || '', b.accent);
    label.position.set(0, baseY + b.h + (b.kind === 'observatory' ? 2.9 : b.kind === 'reactor' ? 2.9 : 2.0), 0);
    bg.add(label);
  }

  // Arch beam over the south gate.
  const gate = BUILDINGS.find((b) => b.kind === 'gate');
  if (gate) {
    const gateZ = gate.z;
    const halfSpan = Math.abs(gate.x) + gate.w / 2 - 0.2;
    beam = new THREE.Group();
    beam.position.set(0, 0, gateZ);
    group.add(beam);
    addBox(beam, halfSpan * 2, 0.7, 0.9, 0, 4.55, 0, roofMat, { cast: true });
    addBox(beam, halfSpan * 2 - 0.8, 0.12, 0.14, 0, 5.02, 0.36, new THREE.MeshBasicMaterial({ color: 0x5fd8ff }));
    addBox(beam, halfSpan * 2 - 0.8, 0.12, 0.14, 0, 5.02, -0.36, new THREE.MeshBasicMaterial({ color: 0x5fd8ff }));
    const sign = createZoneSign(1.25);
    sign.draw('HIVE 3D', 'Explore the campus', '#5fd8ff');
    sign.sprite.position.set(0, 6.3, 0);
    sign.sprite.renderOrder = 1;
    beam.add(sign.sprite);
  }
  return group;
}

function createSharedResources() {
  return {
    geos: {
      thigh: new THREE.BoxGeometry(0.17, 0.24, 0.2),
      shin: new THREE.BoxGeometry(0.15, 0.22, 0.18),
      foot: new RoundedBoxGeometry(0.2, 0.1, 0.32, 2, 0.045),
      pelvis: new RoundedBoxGeometry(0.48, 0.16, 0.34, 2, 0.07),
      torso: new RoundedBoxGeometry(0.66, 0.5, 0.44, 3, 0.15),
      chest: new THREE.BoxGeometry(0.32, 0.14, 0.045),
      shoulder: new THREE.SphereGeometry(0.115, 12, 10),
      upperArm: new THREE.CapsuleGeometry(0.065, 0.16, 4, 10),
      forearm: new THREE.CapsuleGeometry(0.058, 0.16, 4, 10),
      hand: new THREE.SphereGeometry(0.075, 10, 8),
      neck: new THREE.CylinderGeometry(0.1, 0.12, 0.12, 12),
      head: new THREE.SphereGeometry(0.27, 20, 14),
      visor: new RoundedBoxGeometry(0.42, 0.17, 0.1, 2, 0.065),
      eye: new THREE.BoxGeometry(0.07, 0.09, 0.035),
      ear: new THREE.CylinderGeometry(0.075, 0.075, 0.07, 12),
      helmet: new THREE.SphereGeometry(0.31, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      brim: new THREE.BoxGeometry(0.42, 0.045, 0.26),
      antenna: new THREE.CylinderGeometry(0.018, 0.024, 0.28, 8),
      antennaTip: new THREE.SphereGeometry(0.055, 10, 8),
      backpack: new RoundedBoxGeometry(0.42, 0.4, 0.2, 2, 0.06),
      packStrip: new THREE.BoxGeometry(0.26, 0.05, 0.02),
      partyHat: new THREE.ConeGeometry(0.16, 0.34, 14),
      cup: new THREE.CylinderGeometry(0.055, 0.045, 0.13, 10),
      headband: new THREE.TorusGeometry(0.29, 0.035, 8, 22, Math.PI),
      bandage: new RoundedBoxGeometry(0.34, 0.12, 0.04, 2, 0.02),
      laptopBase: new THREE.BoxGeometry(0.46, 0.035, 0.3),
      laptopScreen: new THREE.BoxGeometry(0.46, 0.3, 0.035),
      ring: new THREE.TorusGeometry(0.58, 0.045, 8, 44),
      dot: new THREE.CircleGeometry(0.55, 28),
    },
    mats: {
      dark: new THREE.MeshStandardMaterial({ color: 0x1c2430, roughness: 0.75, metalness: 0.25 }),
      boot: new THREE.MeshStandardMaterial({ color: 0x121923, roughness: 0.8, metalness: 0.2 }),
      metal: new THREE.MeshStandardMaterial({ color: 0x56657c, roughness: 0.4, metalness: 0.65 }),
      pack: new THREE.MeshStandardMaterial({ color: 0x243248, roughness: 0.6, metalness: 0.3 }),
      head: new THREE.MeshStandardMaterial({ color: 0xd4dce8, roughness: 0.55, metalness: 0.1 }),
      visor: new THREE.MeshStandardMaterial({ color: 0x070d16, roughness: 0.25, metalness: 0.5 }),
      laptopBase: new THREE.MeshStandardMaterial({ color: 0x273244, roughness: 0.6, metalness: 0.3 }),
      laptopScreen: new THREE.MeshBasicMaterial({ color: 0x57d7ff }),
      selection: new THREE.MeshBasicMaterial({ color: 0xaee2ff, transparent: true, opacity: 0.95, depthWrite: false }),
    },
  };
}

export function createHiveWorld(options) {
  const { canvas, onSelect, onAim, onModeChange, onLockChange, onLockError, onExploreClick, reducedMotion, frozenTime } = options;
  const frozen = frozenTime !== null && frozenTime !== undefined;
  const container = canvas.parentElement || document.body;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    const e = new Error('WebGL is not available in this browser.');
    e.cause = err;
    throw e;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070b11);
  scene.fog = new THREE.Fog(0x070b11, 62, 150);

  const camera = new THREE.PerspectiveCamera(OVERVIEW_FOV, 1, 0.05, 320);
  camera.rotation.order = 'YXZ';
  const home = getHome(window.innerWidth || 1440);
  camera.position.set(home.pos[0], home.pos[1], home.pos[2]);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(home.target[0], home.target[1], home.target[2]);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 5.5;
  controls.maxDistance = 120;
  controls.minPolarAngle = 0.22;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.update();

  // -- lights -------------------------------------------------------------
  scene.add(new THREE.HemisphereLight(0xb9d4ff, 0x1a2333, 1.15));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.3);
  sun.position.set(24, 48, 32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -38;
  sun.shadow.camera.right = 38;
  sun.shadow.camera.top = 38;
  sun.shadow.camera.bottom = -38;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 130;
  sun.shadow.bias = -0.0006;
  scene.add(sun);

  // -- ground, grid, stars, paths ------------------------------------------
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 320),
    new THREE.MeshStandardMaterial({ color: 0x070c13, roughness: 0.96, metalness: 0.04 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.012;
  ground.receiveShadow = true;
  scene.add(ground);

  const grid = new THREE.GridHelper(200, 100, 0x1e3550, 0x0f1c2c);
  grid.position.y = 0.012;
  grid.material.transparent = true;
  grid.material.opacity = 0.42;
  grid.material.depthWrite = false;
  scene.add(grid);

  const starRng = seeded(4242);
  const starCount = 420;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const angle = starRng() * Math.PI * 2;
    const radius = 62 + starRng() * 95;
    starPositions[i * 3] = Math.cos(angle) * radius;
    starPositions[i * 3 + 1] = 14 + starRng() * 52;
    starPositions[i * 3 + 2] = Math.sin(angle) * radius;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0x7aa7d9, size: 0.28, transparent: true, opacity: 0.6, depthWrite: false, fog: false, sizeAttenuation: true }),
  );
  stars.frustumCulled = false;
  scene.add(stars);

  const pathMat = new THREE.MeshStandardMaterial({ color: 0x142436, roughness: 0.9, metalness: 0.1, emissive: 0x0a1a2b, emissiveIntensity: 0.5 });
  const pathTargets = ZONE_ORDER.map((zoneId) => {
    const lay = ZONE_LAYOUT[zoneId];
    return { x: lay.x, z: lay.z, hw: lay.w / 2, hd: lay.d / 2 };
  });
  pathTargets.push({ x: ARRIVAL_PLAZA.x, z: ARRIVAL_PLAZA.z, hw: ARRIVAL_PLAZA.r, hd: ARRIVAL_PLAZA.r });
  for (const target of pathTargets) {
    const hx = HUB.x;
    const hz = HUB.z;
    const dx = target.x - hx;
    const dz = target.z - hz;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) continue;
    const ux = dx / dist;
    const uz = dz / dist;
    const edge = Math.min(
      Math.abs(ux) > 1e-6 ? target.hw / Math.abs(ux) : Infinity,
      Math.abs(uz) > 1e-6 ? target.hd / Math.abs(uz) : Infinity,
    );
    const start = HUB.padR;
    const end = Math.max(start + 0.2, dist - edge - 0.05);
    const len = end - start;
    const path = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.02, len), pathMat);
    path.position.set(hx + ux * (start + len / 2), 0.02, hz + uz * (start + len / 2));
    path.rotation.y = Math.atan2(ux, uz);
    scene.add(path);
  }

  // -- zones, hub, plaza and perimeter ------------------------------------
  const tickers = [];
  const zones = {};
  for (const zoneId of ZONE_ORDER) zones[zoneId] = buildZone(zoneId, scene, tickers);
  buildArrivalPlaza(scene, tickers);
  buildPerimeter(scene);
  buildLandmarks(scene, tickers);
  const workshop = buildWorkshopOffice(scene);

  const hubState = { planning: false };
  const hubGroup = new THREE.Group();
  hubGroup.position.set(HUB.x, 0, HUB.z);
  scene.add(hubGroup);

  const padMat = new THREE.MeshStandardMaterial({ color: 0x111c2a, roughness: 0.6, metalness: 0.3 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0x0b1522, roughness: 0.55, metalness: 0.35, emissive: 0x4ea1ff, emissiveIntensity: 0.05 });
  const hubPad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.85, 0.24, 48), padMat);
  hubPad.position.y = 0.12;
  hubPad.receiveShadow = true;
  hubGroup.add(hubPad);
  const hubDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.07, 48), discMat);
  hubDisc.position.y = 0.28;
  hubDisc.receiveShadow = true;
  hubGroup.add(hubDisc);

  const ringMat = new THREE.MeshBasicMaterial({ color: 0x4ea1ff });
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff });
  const ringAGroup = new THREE.Group();
  const ringBGroup = new THREE.Group();
  hubGroup.add(ringAGroup, ringBGroup);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.04, 10, 72), ringMat);
  ringA.rotation.x = Math.PI / 2;
  ringA.position.y = 0.36;
  ringAGroup.add(ringA);
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.03, 10, 56), ringMat);
  ringB.rotation.x = Math.PI / 2;
  ringB.position.y = 0.42;
  ringBGroup.add(ringB);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8), markerMat);
    marker.position.set(Math.cos(a) * 2.05, 0.36, Math.sin(a) * 2.05);
    ringAGroup.add(marker);
  }
  for (let i = 0; i < 2; i++) {
    const a = (i / 2) * Math.PI * 2 + 0.6;
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), markerMat);
    marker.position.set(Math.cos(a) * 1.38, 0.42, Math.sin(a) * 1.38);
    ringBGroup.add(marker);
  }

  const pedestalMat = new THREE.MeshStandardMaterial({ color: 0x1c2a3c, roughness: 0.45, metalness: 0.5 });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.72, 0.5, 24), pedestalMat);
  pedestal.position.y = 0.56;
  pedestal.castShadow = true;
  hubGroup.add(pedestal);

  const crystalMat = new THREE.MeshStandardMaterial({ color: 0x4ea1ff, emissive: 0x4ea1ff, emissiveIntensity: 1.7, roughness: 0.15, metalness: 0.4 });
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), crystalMat);
  crystal.position.y = 1.5;
  crystal.scale.set(1, 1.25, 1);
  crystal.castShadow = true;
  hubGroup.add(crystal);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x4ea1ff,
    transparent: true,
    opacity: 0.06,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.62, 6.4, 24, 1, true), beamMat);
  beam.position.y = 3.55;
  hubGroup.add(beam);

  const hubSign = createHubSign(1.38);
  hubSign.sprite.position.set(0, 3.15, 0);
  hubSign.sprite.renderOrder = 1;
  hubGroup.add(hubSign.sprite);

  const hubLight = new THREE.PointLight(0x4ea1ff, 34, 18, 2);
  hubLight.position.set(0, 3.2, 0);
  hubGroup.add(hubLight);

  tickers.push((t) => {
    ringAGroup.rotation.y = t * 0.24;
    ringBGroup.rotation.y = -t * 0.38;
    crystal.rotation.y = t * 0.55;
    crystal.position.y = 1.5 + Math.sin(t * 1.6) * 0.08;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.0);
    beamMat.opacity = hubState.planning ? 0.13 + 0.1 * pulse : 0.05 + 0.015 * pulse;
    hubLight.intensity = hubState.planning ? 40 + 14 * pulse : 34;
  });

  function setHubAccent(hex) {
    const c = new THREE.Color(hex);
    ringMat.color.copy(c);
    markerMat.color.copy(c).lerp(new THREE.Color(0xffffff), 0.35);
    crystalMat.color.copy(c);
    crystalMat.emissive.copy(c);
    beamMat.color.copy(c);
    hubLight.color.copy(c);
    discMat.emissive.copy(c);
  }

  // -- project console (walk-up terminal for the Projects system) ----------
  const consoleGroup = new THREE.Group();
  consoleGroup.name = 'project-console';
  consoleGroup.userData.console = true;
  consoleGroup.position.set(PROJECT_CONSOLE.x, HUB.padTop, PROJECT_CONSOLE.z);
  consoleGroup.rotation.y = PROJECT_CONSOLE.yaw;
  scene.add(consoleGroup);

  const consoleMetal = new THREE.MeshStandardMaterial({ color: 0x2a3c54, roughness: 0.4, metalness: 0.62 });
  const consoleDark = new THREE.MeshStandardMaterial({ color: 0x121c29, roughness: 0.6, metalness: 0.35 });
  const consoleBase = new THREE.Mesh(new RoundedBoxGeometry(1.05, 0.82, 0.5, 3, 0.06), consoleDark);
  consoleBase.position.set(0, 0.41, 0);
  consoleBase.castShadow = true;
  consoleBase.receiveShadow = true;
  consoleGroup.add(consoleBase);
  addBox(consoleGroup, 1.09, 0.05, 0.54, 0, 0.84, 0, consoleMetal);
  const consoleScreenMat = new THREE.MeshBasicMaterial({ map: createConsoleScreenTexture() });
  const consoleScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.6, 0.05),
    [consoleMetal, consoleMetal, consoleMetal, consoleMetal, consoleScreenMat, consoleMetal],
  );
  consoleScreen.position.set(0, 1.16, 0.07);
  consoleScreen.rotation.x = -0.28;
  consoleGroup.add(consoleScreen);
  const consoleKeys = addBox(consoleGroup, 0.86, 0.05, 0.26, 0, 0.92, 0.27, consoleMetal, { rx: 0.35 });
  consoleKeys.castShadow = true;
  const consoleGlowMat = new THREE.MeshBasicMaterial({ color: 0x5fd8ff });
  addBox(consoleGroup, 0.9, 0.035, 0.03, 0, 0.9, 0.255, consoleGlowMat);
  for (const kx of [-0.3, -0.1, 0.1, 0.3]) {
    addBox(consoleGroup, 0.1, 0.02, 0.07, kx, 0.955, 0.255, consoleGlowMat, { rx: 0.35 });
  }
  const consoleTag = createTag(0.52);
  consoleTag.draw('PROJECT CONSOLE', 'E · plan, agents, projects', '#5fd8ff');
  consoleTag.sprite.position.set(0, 2.12, 0.05);
  consoleTag.sprite.renderOrder = 1;
  consoleGroup.add(consoleTag.sprite);
  const consoleLight = new THREE.PointLight(0x5fd8ff, 6, 4.5, 2);
  consoleLight.position.set(0, 1.3, 0.45);
  consoleGroup.add(consoleLight);
  tickers.push((t) => {
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    consoleScreenMat.color.setScalar(0.78 + 0.22 * pulse);
    consoleLight.intensity = 4.5 + 2.5 * pulse;
  });

  // -- workers -------------------------------------------------------------
  const shared = createSharedResources();
  const workers = new Map();
  let currentScene = null;

  function createWorker(model) {
    const root = new THREE.Group();
    root.userData.workerId = model.id;
    const rig = new THREE.Group();
    root.add(rig);

    const seed = hashString(model.id);
    const phase = ((hashString(model.id + ':phase') % 1000) / 1000) * Math.PI * 2;
    const suitColor = new THREE.Color(SUIT_COLORS[hashString(model.name) % SUIT_COLORS.length]);
    const suitMat = new THREE.MeshStandardMaterial({ color: suitColor, roughness: 0.62, metalness: 0.12 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0.3, roughness: 0.45, metalness: 0.2 });
    const chestMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.4 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const dotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2, depthWrite: false });
    const sparkMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, transparent: true, opacity: 0.9, depthWrite: false, sizeAttenuation: true });
    const tag = createTag(0.68);
    const tagBase = { w: tag.sprite.scale.x, h: tag.sprite.scale.y };

    function makeLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.16, 0.4, 0);
      const thigh = new THREE.Mesh(shared.geos.thigh, shared.mats.dark);
      thigh.position.y = -0.1;
      thigh.castShadow = true;
      hip.add(thigh);
      const knee = new THREE.Group();
      knee.position.y = -0.22;
      hip.add(knee);
      const shin = new THREE.Mesh(shared.geos.shin, shared.mats.dark);
      shin.position.y = -0.1;
      shin.castShadow = true;
      knee.add(shin);
      const foot = new THREE.Mesh(shared.geos.foot, shared.mats.boot);
      foot.position.set(0, -0.25, 0.05);
      foot.castShadow = true;
      knee.add(foot);
      rig.add(hip);
      return { hip, knee };
    }
    const legObjL = makeLeg(-1);
    const legObjR = makeLeg(1);
    const legL = legObjL.hip;
    const legR = legObjR.hip;
    const kneeL = legObjL.knee;
    const kneeR = legObjR.knee;

    const pelvis = new THREE.Mesh(shared.geos.pelvis, shared.mats.pack);
    pelvis.position.y = 0.43;
    pelvis.castShadow = true;
    rig.add(pelvis);

    const torso = new THREE.Mesh(shared.geos.torso, suitMat);
    torso.position.y = 0.74;
    torso.castShadow = true;
    rig.add(torso);
    const chest = new THREE.Mesh(shared.geos.chest, chestMat);
    chest.position.set(0, 0.79, 0.237);
    rig.add(chest);

    // Backpack with a glowing status strip.
    const pack = new THREE.Mesh(shared.geos.backpack, shared.mats.pack);
    pack.position.set(0, 0.76, -0.27);
    pack.castShadow = true;
    rig.add(pack);
    const packStrip = new THREE.Mesh(shared.geos.packStrip, chestMat);
    packStrip.position.set(0, 0.82, -0.375);
    rig.add(packStrip);

    const neck = new THREE.Mesh(shared.geos.neck, shared.mats.metal);
    neck.position.y = 1.02;
    rig.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 1.24, 0);
    rig.add(headGroup);
    const head = new THREE.Mesh(shared.geos.head, shared.mats.head);
    head.castShadow = true;
    headGroup.add(head);
    const visor = new THREE.Mesh(shared.geos.visor, shared.mats.visor);
    visor.position.set(0, 0.02, 0.2);
    headGroup.add(visor);
    const eyeL = new THREE.Mesh(shared.geos.eye, eyeMat);
    eyeL.position.set(-0.1, 0.02, 0.258);
    headGroup.add(eyeL);
    const eyeR = new THREE.Mesh(shared.geos.eye, eyeMat);
    eyeR.position.set(0.1, 0.02, 0.258);
    headGroup.add(eyeR);
    const helmet = new THREE.Mesh(shared.geos.helmet, helmetMat);
    helmet.position.set(0, 0.1, 0);
    helmet.scale.set(1, 0.82, 1);
    helmet.castShadow = true;
    headGroup.add(helmet);
    const brim = new THREE.Mesh(shared.geos.brim, helmetMat);
    brim.position.set(0, 0.125, 0.24);
    headGroup.add(brim);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(shared.geos.ear, shared.mats.metal);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(sx * 0.27, 0.0, 0);
      headGroup.add(ear);
    }
    // Antenna with a state-coloured tip.
    const antenna = new THREE.Group();
    antenna.position.set(0.12, 0.24, -0.05);
    headGroup.add(antenna);
    const antennaRod = new THREE.Mesh(shared.geos.antenna, shared.mats.metal);
    antennaRod.position.y = 0.14;
    antenna.add(antennaRod);
    const antennaTip = new THREE.Mesh(shared.geos.antennaTip, eyeMat);
    antennaTip.position.y = 0.3;
    antenna.add(antennaTip);

    function makeArm(side) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.42, 0.93, 0);
      const pad = new THREE.Mesh(shared.geos.shoulder, suitMat);
      pad.castShadow = true;
      pivot.add(pad);
      const upper = new THREE.Mesh(shared.geos.upperArm, suitMat);
      upper.position.y = -0.13;
      upper.castShadow = true;
      pivot.add(upper);
      const elbow = new THREE.Group();
      elbow.position.y = -0.27;
      elbow.rotation.x = -0.32;
      pivot.add(elbow);
      const forearm = new THREE.Mesh(shared.geos.forearm, shared.mats.metal);
      forearm.position.y = -0.11;
      forearm.castShadow = true;
      elbow.add(forearm);
      const hand = new THREE.Mesh(shared.geos.hand, shared.mats.head);
      hand.position.y = -0.24;
      hand.castShadow = true;
      elbow.add(hand);
      rig.add(pivot);
      return { pivot, elbow, hand };
    }
    const armObjL = makeArm(-1);
    const armObjR = makeArm(1);
    const armL = armObjL.pivot;
    const armR = armObjR.pivot;
    armL.rotation.z = -0.14;
    armR.rotation.z = 0.14;

    // State accessories: cup for waiting, bandage for repairs, party hat for
    // done and headphones for idle.
    const cup = new THREE.Group();
    cup.position.set(0, -0.29, 0.12);
    const cupMesh = new THREE.Mesh(shared.geos.cup, new THREE.MeshStandardMaterial({ color: 0xf2f7ff, roughness: 0.5 }));
    cup.add(cupMesh);
    const cupBand = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.04, 10), new THREE.MeshStandardMaterial({ color: 0x5aa9ff, roughness: 0.5 }));
    cup.add(cupBand);
    armObjR.elbow.add(cup);
    cup.visible = false;

    const bandage = new THREE.Mesh(shared.geos.bandage, new THREE.MeshStandardMaterial({ color: 0xf4f1e6, roughness: 0.8 }));
    bandage.position.set(0, 0.19, 0.2);
    bandage.rotation.z = 0.35;
    headGroup.add(bandage);
    bandage.visible = false;

    const partyHat = new THREE.Mesh(shared.geos.partyHat, new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.5, emissive: 0x5a3a00, emissiveIntensity: 0.35 }));
    partyHat.position.set(0, 0.42, 0);
    headGroup.add(partyHat);
    partyHat.visible = false;

    const headphones = new THREE.Group();
    const band = new THREE.Mesh(shared.geos.headband, shared.mats.metal);
    band.position.y = 0.08;
    headphones.add(band);
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(shared.geos.ear, shared.mats.pack);
      pad.rotation.z = Math.PI / 2;
      pad.position.set(sx * 0.31, 0.03, 0);
      pad.scale.set(1.2, 1.5, 1.2);
      headphones.add(pad);
    }
    headGroup.add(headphones);
    headphones.visible = false;

    const laptop = new THREE.Group();
    laptop.position.set(0, 0.68, 0.47);
    const laptopBase = new THREE.Mesh(shared.geos.laptopBase, shared.mats.laptopBase);
    laptop.add(laptopBase);
    const laptopScreen = new THREE.Mesh(shared.geos.laptopScreen, shared.mats.laptopScreen);
    laptopScreen.position.set(0, 0.15, -0.13);
    laptopScreen.rotation.x = 0.32;
    laptop.add(laptopScreen);
    laptop.visible = false;
    rig.add(laptop);

    const dot = new THREE.Mesh(shared.geos.dot, dotMat);
    dot.rotation.x = -Math.PI / 2;
    dot.position.y = 0.02;
    dot.renderOrder = 1;
    root.add(dot);

    const selRing = new THREE.Mesh(shared.geos.ring, shared.mats.selection);
    selRing.rotation.x = Math.PI / 2;
    selRing.position.y = 0.045;
    selRing.visible = false;
    root.add(selRing);

    const aimMat = new THREE.MeshBasicMaterial({ color: 0xaee2ff, transparent: true, opacity: 0.92, depthWrite: false });
    const aimRing = new THREE.Mesh(shared.geos.ring, aimMat);
    aimRing.rotation.x = Math.PI / 2;
    aimRing.position.y = 0.05;
    aimRing.scale.setScalar(0.86);
    aimRing.visible = false;
    root.add(aimRing);

    const bubble = createBubble();
    bubble.sprite.renderOrder = 3;
    root.add(bubble.sprite);

    const pCount = 8;
    const pGeo = new THREE.BufferGeometry();
    const pArr = new Float32Array(pCount * 3);
    pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3).setUsage(THREE.DynamicDrawUsage));
    const particles = new THREE.Points(pGeo, sparkMat);
    particles.frustumCulled = false;
    particles.raycast = () => {};
    particles.visible = false;
    root.add(particles);

    tag.sprite.position.set(0, 2.34, 0);
    tag.sprite.renderOrder = 2;
    root.add(tag.sprite);

    const spawnAngle = (seed % 360) * (Math.PI / 180);
    root.position.set(Math.cos(spawnAngle) * 1.6, PLATFORM_Y, 0.4 + Math.sin(spawnAngle) * 1.6);

    const worker = {
      id: model.id,
      model,
      root,
      dispose() {
        const sharedGeos = new Set(Object.values(shared.geos));
        const sharedMats = new Set(Object.values(shared.mats));
        const geos = new Set();
        const mats = new Set();
        const textures = new Set();
        root.traverse((obj) => {
          if (obj.geometry && !sharedGeos.has(obj.geometry)) geos.add(obj.geometry);
          if (obj.material) {
            const list = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const material of list) {
              if (!sharedMats.has(material)) mats.add(material);
              for (const key in material) {
                const value = material[key];
                if (value && value.isTexture) textures.add(value);
              }
            }
          }
        });
        geos.forEach((geometry) => geometry.dispose());
        mats.forEach((material) => material.dispose());
        textures.forEach((texture) => texture.dispose());
      },
      state: null,
      selected: false,
      aimed: false,
      emote: null,
      bubbleUntil: 0,
      bubbleStart: 0,
      target: new THREE.Vector3(),
      home: { x: 0, z: 0 },
      homeYaw: 0,
      roam: { next: 0, pauseUntil: 0, x: 0, z: 0 },
      rng: seeded(hashString(model.id + ':roam')),
      pose: { leanX: 0, leanZ: 0, armLx: 0, armLz: -0.14, armRx: 0, armRz: 0.14, headYaw: 0, headNod: 0, legL: 0, legR: 0, eye: 1 },
      setState(nextState) {
        if (worker.state === nextState) return;
        worker.state = nextState;
        const meta = ZONE_META[nextState];
        const c = new THREE.Color(meta.color);
        helmetMat.color.copy(c);
        helmetMat.emissive.copy(c);
        helmetMat.emissiveIntensity = 0.25;
        chestMat.color.copy(c);
        chestMat.emissive.copy(c);
        chestMat.emissiveIntensity = 1.1;
        eyeMat.color.copy(c);
        dotMat.color.copy(c);
        sparkMat.color.copy(c);
        aimMat.color.copy(c).lerp(new THREE.Color(0xffffff), 0.45);
        // Working agents type at their desk computer; the hand laptop stays hidden.
        laptop.visible = false;
        cup.visible = nextState === 'pending';
        bandage.visible = nextState === 'failed';
        partyHat.visible = nextState === 'succeeded';
        headphones.visible = nextState === 'idle';
        particles.visible = ['working', 'failed', 'succeeded'].includes(nextState) && !reducedMotion;
        if (worker.roam) worker.roam.next = 0;
        tag.draw(model.name, (model.role || 'agent') + ' · ' + meta.stateLabel, meta.color);
      },
      setSelected(flag) {
        worker.selected = !!flag;
        selRing.visible = worker.selected;
        aimRing.visible = worker.aimed && !worker.selected;
      },
      setAimed(flag) {
        worker.aimed = !!flag;
        aimRing.visible = worker.aimed && !worker.selected;
      },
      showSpeech(text, color, nowSec) {
        bubble.draw(text, color);
        bubble.sprite.visible = true;
        bubble.sprite.position.y = tag.sprite.position.y + (mode === 'explore' ? 0.5 : 1.08);
        bubble.sprite.scale.set(bubble.baseW, bubble.baseH, 1);
        bubble.material.opacity = 1;
        worker.bubbleStart = nowSec;
        worker.bubbleUntil = nowSec + 4.8;
      },
      playEmote(kind, nowSec) {
        const dur = kind === 'highfive' ? 1.45 : kind === 'cheer' ? 1.7 : 1.9;
        worker.emote = { kind, start: nowSec, until: nowSec + dur };
      },
      setSlot(x, z, visible, stagger, facing, snap) {
        worker.homeYaw = typeof facing === 'number' ? facing : 0;
        worker.target.set(x, PLATFORM_Y, z);
        worker.home.x = x;
        worker.home.z = z;
        worker.roam.x = x;
        worker.roam.z = z;
        worker.roam.next = 0;
        worker.roam.pauseUntil = 0;
        root.visible = visible;
        tag.sprite.position.y = stagger ? 2.98 : 2.34;
        if (visible && (frozen || snap)) {
          root.position.copy(worker.target);
          root.rotation.y = worker.homeYaw;
        }
      },
      update(dt, t) {
        if (!root.visible) return;
        const s = worker.state;
        if (!s) return;
        const viewDist = mode === 'explore' ? Math.hypot(player.x - root.position.x, player.z - root.position.z) : 99;
        const tagK = mode === 'explore' ? Math.min(1, Math.max(0.3, viewDist / 7.2)) : 1;
        tag.sprite.scale.set(tagBase.w * tagK, tagBase.h * tagK, 1);
        // Agent behaviour: each worker stays near its home slot and roams the
        // front of its zone when the player is not close. Workers turn to face
        // the player in explore mode and pause while the UI is paused.
        const lay = ZONE_LAYOUT[s];
        const nearPlayer = mode === 'explore' && !paused && viewDist < 4.6;
        // Working agents stay at their desk computers; other states roam.
        const canRoam = dt > 0 && !frozen && !paused && s !== 'working';
        let goalX = worker.home.x;
        let goalZ = worker.home.z;
        let goalSpeed = 0;
        if (canRoam && lay) {
          const roam = worker.roam;
          const minX = lay.x - lay.w / 2 + 0.9;
          const maxX = lay.x + lay.w / 2 - 0.9;
          const minZ = lay.z - lay.d / 2 + 2.0;
          const maxZ = lay.z + lay.d / 2 - 0.75;
          if (nearPlayer) {
            goalX = root.position.x;
            goalZ = root.position.z;
          } else {
            if (!roam.next) roam.next = t + 0.4 + worker.rng() * 2.4;
            if (t >= roam.next) {
              const radius = s === 'working' ? 1.3 : s === 'pending' ? 2.0 : s === 'failed' ? 1.2 : s === 'succeeded' ? 3.8 : 3.2;
              const angle = worker.rng() * Math.PI * 2;
              const dist = radius * (0.35 + worker.rng() * 0.65);
              roam.x = Math.max(minX, Math.min(maxX, worker.home.x + Math.cos(angle) * dist));
              roam.z = Math.max(minZ, Math.min(maxZ, worker.home.z + Math.sin(angle) * dist));
              const chance = s === 'working' ? 0.4 : s === 'failed' ? 0.5 : 0.8;
              const pause = 0.9 + worker.rng() * 2.2;
              const moveTime = 2.4 + worker.rng() * 4.2;
              if (worker.rng() < chance) {
                roam.next = t + moveTime + pause;
                roam.pauseUntil = t + moveTime;
              } else {
                roam.x = root.position.x;
                roam.z = root.position.z;
                roam.next = t + 1.2 + worker.rng() * 2.8;
                roam.pauseUntil = roam.next;
              }
            }
            goalX = roam.x;
            goalZ = roam.z;
            const speedByState = s === 'succeeded' ? 2.2 : s === 'idle' ? 1.3 : s === 'pending' ? 1.55 : s === 'failed' ? 1.05 : 1.75;
            goalSpeed = speedByState * (reducedMotion ? 0.3 : 1);
            if (t < roam.pauseUntil && Math.hypot(goalX - root.position.x, goalZ - root.position.z) < 0.12) goalSpeed = 0;
          }
        }
        let movedDist = 0;
        if (dt > 0) {
          const gx = goalX - root.position.x;
          const gz = goalZ - root.position.z;
          const gd = Math.hypot(gx, gz);
          if (goalSpeed > 0 && gd > 0.02) {
            const step = Math.min(gd, goalSpeed * dt);
            const beforeX = root.position.x;
            const beforeZ = root.position.z;
            root.position.x += (gx / gd) * step;
            root.position.z += (gz / gd) * step;
            if (lay) {
              root.position.x = Math.max(lay.x - lay.w / 2 + 0.8, Math.min(lay.x + lay.w / 2 - 0.8, root.position.x));
              root.position.z = Math.max(lay.z - lay.d / 2 + 2.25, Math.min(lay.z + lay.d / 2 - 0.55, root.position.z));
            }
            movedDist = Math.hypot(root.position.x - beforeX, root.position.z - beforeZ);
          }
          root.position.y = PLATFORM_Y;
          let targetYaw = root.rotation.y;
          if (nearPlayer) {
            targetYaw = Math.atan2(player.x - root.position.x, player.z - root.position.z);
          } else if (movedDist > 0.003) {
            targetYaw = Math.atan2(gx, gz);
          } else if (s === 'working') {
            targetYaw = worker.homeYaw || 0;
          } else if (mode === 'explore') {
            const pdx = player.x - root.position.x;
            const pdz = player.z - root.position.z;
            if (pdx * pdx + pdz * pdz < 42.25) targetYaw = Math.atan2(pdx, pdz);
          }
          let diff = targetYaw - root.rotation.y;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          root.rotation.y += diff * (1 - Math.exp(-8 * dt));
        } else {
          root.position.copy(worker.target);
          root.rotation.y = worker.homeYaw || 0;
        }
        const moving = movedDist > 0.0015;

        const calm = reducedMotion ? 0.2 : 1;
        let armLx = 0;
        let armLz = -0.14;
        let armRx = 0;
        let armRz = 0.14;
        let headYaw = 0;
        let headNod = 0;
        let bounce = 0;
        let leanX = 0;
        let leanZ = 0;

        if (s === 'working') {
          leanX = 0.07;
          const typing = Math.sin(t * 8.5 + phase) * 0.25 * calm;
          armLx = -1.05 + typing;
          armLz = -0.2;
          armRx = -1.05 - typing;
          armRz = 0.2;
          headNod = 0.16 + Math.sin(t * 2.2 + phase) * 0.03 * calm;
          headYaw = Math.sin(t * 1.1 + phase) * 0.12 * calm;
        } else if (s === 'pending') {
          armLx = Math.sin(t * 1.1 + phase) * 0.05 * calm;
          armRx = -armLx;
          headYaw = Math.sin(t * 0.75 + phase) * 0.42 * calm;
          headNod = Math.sin(t * 1.3 + phase) * 0.05 * calm;
          bounce = Math.sin(t * 1.6 + phase) * 0.015 * calm;
          leanZ = Math.sin(t * 0.8 + phase) * 0.03 * calm;
        } else if (s === 'failed') {
          leanX = 0.24;
          leanZ = 0.16;
          armLx = 0.18;
          armLz = -0.1;
          armRx = 0.18;
          armRz = 0.1;
          headNod = 0.34;
          headYaw = Math.sin(t * 0.5 + phase) * 0.12 * calm;
          bounce = -0.02;
        } else if (s === 'succeeded') {
          bounce = Math.abs(Math.sin(t * 4.2 + phase)) * 0.14 * calm;
          armRz = 2.15 + Math.sin(t * 7 + phase) * 0.32 * calm;
          armRx = -0.15;
          armLz = -0.2;
          armLx = Math.sin(t * 4.2 + phase) * 0.15 * calm;
          headYaw = Math.sin(t * 2.1 + phase) * 0.2 * calm;
          leanZ = Math.sin(t * 2.1 + phase) * 0.04 * calm;
        } else {
          armLx = Math.sin(t * 0.9 + phase) * 0.04 * calm;
          armRx = -armLx;
          headYaw = Math.sin(t * 0.55 + phase) * 0.3 * calm;
          bounce = Math.sin(t * 1.4 + phase) * 0.012 * calm;
        }

        const em = worker.emote && t < worker.emote.until ? worker.emote : null;
        if (worker.emote && !em) worker.emote = null;
        if (em) {
          const et = Math.max(0, t - em.start);
          if (em.kind === 'cheer' || em.kind === 'highfive') {
            const energy = Math.max(0.25, 1 - et / 1.4);
            bounce += Math.abs(Math.sin(et * 9)) * 0.24 * energy * calm;
            armRz = 2.45 + Math.sin(et * 13) * 0.28 * calm;
            armRx = 0.05;
            armLz = -2.45 - Math.sin(et * 13) * 0.28 * calm;
            armLx = 0.05;
            headNod = -0.1;
            headYaw = 0;
            leanX = 0;
            leanZ = 0;
          } else {
            const wave = Math.sin(et * 10) * 0.28 * calm;
            armRz = 2.2 + wave;
            armRx = -0.2;
            armLx += Math.sin(et * 6) * 0.18 * calm;
            headNod = 0.08 + Math.sin(et * 7) * 0.05 * calm;
            headYaw = 0;
            bounce += Math.abs(Math.sin(et * 5)) * 0.035 * calm;
          }
        }

        let legLTarget = 0;
        let legRTarget = 0;
        if (moving) {
          const swing = Math.sin(t * 9 + phase) * 0.55 * calm;
          legLTarget = swing;
          legRTarget = -swing;
          armLx += -swing * 0.5;
          armRx += swing * 0.5;
          bounce += Math.abs(Math.sin(t * 9 + phase)) * 0.04 * calm;
        }

        const kp = dt > 0 ? 1 - Math.exp(-10 * dt) : 1;
        const p = worker.pose;
        p.leanX += (leanX - p.leanX) * kp;
        p.leanZ += (leanZ - p.leanZ) * kp;
        p.armLx += (armLx - p.armLx) * kp;
        p.armLz += (armLz - p.armLz) * kp;
        p.armRx += (armRx - p.armRx) * kp;
        p.armRz += (armRz - p.armRz) * kp;
        p.headYaw += (headYaw - p.headYaw) * kp;
        p.headNod += (headNod - p.headNod) * kp;
        p.legL += (legLTarget - p.legL) * kp;
        p.legR += (legRTarget - p.legR) * kp;
        const blink = !reducedMotion && Math.sin(t * 1.9 + phase * 3.1) > 0.985 ? 0.15 : 1;
        p.eye += (blink - p.eye) * kp;

        rig.rotation.x = p.leanX;
        rig.rotation.z = p.leanZ;
        rig.position.y = bounce;
        armL.rotation.x = p.armLx;
        armL.rotation.z = p.armLz;
        armR.rotation.x = p.armRx;
        armR.rotation.z = p.armRz;
        headGroup.rotation.y = p.headYaw;
        headGroup.rotation.x = p.headNod;
        legL.rotation.x = p.legL;
        legR.rotation.x = p.legR;
        kneeL.rotation.x = Math.max(0, -p.legL) * 0.85;
        kneeR.rotation.x = Math.max(0, -p.legR) * 0.85;
        antenna.rotation.z = Math.sin(t * 3.1 + phase) * 0.12 * calm;
        antenna.rotation.x = Math.sin(t * 2.3 + phase) * 0.08 * calm;
        eyeL.scale.y = p.eye;
        eyeR.scale.y = p.eye;

        const pulse = 0.5 + 0.5 * Math.sin(t * 2.0 + phase);
        if (s === 'working') dotMat.opacity = 0.26;
        else if (s === 'pending') dotMat.opacity = 0.14 + 0.06 * pulse;
        else if (s === 'failed') dotMat.opacity = 0.12 + 0.16 * (0.5 + 0.5 * Math.sin(t * 5 + phase));
        else if (s === 'succeeded') dotMat.opacity = 0.24;
        else dotMat.opacity = 0.12;

        if (worker.selected && selRing.visible) {
          const sc = 1 + Math.sin(t * 4) * 0.06 * calm;
          selRing.scale.set(sc, sc, 1);
        }
        if (worker.aimed && aimRing.visible) {
          const sc = 0.88 + Math.sin(t * 5.2) * 0.06 * calm;
          aimRing.scale.set(sc, sc, 1);
        }
        if (worker.bubbleUntil) {
          if (t >= worker.bubbleUntil) {
            bubble.sprite.visible = false;
            worker.bubbleUntil = 0;
          } else if (bubble.sprite.visible) {
            const age = Math.max(0, t - worker.bubbleStart);
            const remain = worker.bubbleUntil - t;
            const pop = age < 0.16 ? 0.72 + (age / 0.16) * 0.28 : 1;
            const fade = remain < 0.35 ? Math.max(0.3, remain / 0.35) : 1;
            const bubbleK = mode === 'explore' ? Math.min(1, Math.max(0.42, viewDist / 7.2)) : 1;
            bubble.sprite.scale.set(bubble.baseW * pop * bubbleK, bubble.baseH * pop * bubbleK, 1);
            bubble.material.opacity = fade;
            bubble.sprite.position.y = tag.sprite.position.y + (mode === 'explore' ? 0.45 + 0.15 * bubbleK : 1.08);
          }
        }

        const celebrating = !!em && (em.kind === 'cheer' || em.kind === 'highfive') && !reducedMotion;
        particles.visible = celebrating || (['working', 'failed', 'succeeded'].includes(s) && !reducedMotion);
        if (particles.visible) {
          const arr = pGeo.attributes.position.array;
          for (let i = 0; i < pCount; i++) {
            const f = i / pCount;
            if (celebrating) {
              const prog = (t * 0.55 + f) % 1;
              const raw = Math.sin(i * 12.9898 + phase * 3.1) * 43758.5453;
              const rnd = raw - Math.floor(raw);
              const rnd2 = (rnd * 7.13) % 1;
              arr[i * 3] = (rnd - 0.5) * 1.7;
              arr[i * 3 + 1] = 2.4 - prog * 2.1;
              arr[i * 3 + 2] = (rnd2 - 0.5) * 1.2;
            } else if (s === 'working') {
              const a = t * 2.4 + i * 0.9 + phase;
              arr[i * 3] = Math.sin(a) * (0.34 + 0.08 * Math.sin(a * 1.7));
              arr[i * 3 + 1] = 0.86 + ((t * 0.55 + f) % 1) * 0.85;
              arr[i * 3 + 2] = 0.42 + Math.cos(a) * 0.2;
            } else if (s === 'failed') {
              const prog = (t * 0.28 + f) % 1;
              arr[i * 3] = Math.sin(t * 0.5 + i * 1.9 + phase) * (0.12 + prog * 0.3);
              arr[i * 3 + 1] = 1.25 + prog * 1.25;
              arr[i * 3 + 2] = 0.12 + Math.cos(t * 0.4 + i * 1.3) * (0.08 + prog * 0.16);
            } else {
              const prog = (t * 0.4 + f) % 1;
              const raw = Math.sin(i * 12.9898 + phase * 3.1) * 43758.5453;
              const rnd = raw - Math.floor(raw);
              const rnd2 = (rnd * 7.13) % 1;
              arr[i * 3] = (rnd - 0.5) * 1.5;
              arr[i * 3 + 1] = 2.1 - prog * 1.8;
              arr[i * 3 + 2] = (rnd2 - 0.5) * 1.1;
            }
          }
          pGeo.attributes.position.needsUpdate = true;
        }
      },
    };

    worker.setState(model.state);
    return worker;
  }

  // -- project sync ---------------------------------------------------------
  function stationSignature(model) {
    if (!model) return 'free';
    const t = model.primaryTask || {};
    return JSON.stringify([
      model.id, model.name, model.route, model.state,
      t.id, t.title, t.rawStatus, t.phase, t.prompt, t.answer, t.error, t.hint,
      t.retries, t.attempt, t.files, t.changedFilesList, t.requirements, t.tests,
      t.reviewFeedback, t.startedAt, t.finishedAt,
    ]);
  }

  function syncWorkstations(models) {
    for (let i = 0; i < workshop.workstations.length; i++) {
      const station = workshop.workstations[i];
      const model = models[i] || null;
      const nextId = model ? model.id : null;
      const sig = stationSignature(model);
      if (station.signature !== sig) {
        station.signature = sig;
        drawDeskScreen(station, model);
      }
      station.workerId = nextId;
      station.hitGroup.userData.workerId = nextId;
    }
  }

  function setProject(nextScene) {
    currentScene = nextScene || null;
    const desired = new Map();
    if (currentScene && Array.isArray(currentScene.workers)) {
      for (const workerModel of currentScene.workers) desired.set(workerModel.id, workerModel);
    }
    for (const [id, worker] of workers) {
      if (!desired.has(id)) {
        scene.remove(worker.root);
        if (worker.dispose) worker.dispose();
        workers.delete(id);
      }
    }
    if (aimedId && !workers.has(aimedId)) setAim(null, true);
    if (aimedStation !== null && (!workshop.workstations[aimedStation] || !workshop.workstations[aimedStation].workerId)) {
      setAim(null, true);
    }
    for (const workerModel of desired.values()) {
      let worker = workers.get(workerModel.id);
      if (!worker) {
        worker = createWorker(workerModel);
        workers.set(workerModel.id, worker);
        scene.add(worker.root);
      }
      worker.model = workerModel;
      worker.setState(workerModel.state);
      if (!frozen && worker.root.visible === false) worker.root.visible = true;
    }

    const zoneWorkers = {};
    for (const zoneId of ZONE_ORDER) zoneWorkers[zoneId] = [];
    for (const workerModel of desired.values()) {
      if (zoneWorkers[workerModel.state]) zoneWorkers[workerModel.state].push(workerModel);
    }
    // The first working agents take the office desks in order; their screens
    // show that agent's task. Extra agents beyond the desk count are hidden.
    syncWorkstations(zoneWorkers.working || []);
    for (const zoneId of ZONE_ORDER) {
      const meta = ZONE_META[zoneId];
      const lay = ZONE_LAYOUT[zoneId];
      const list = zoneWorkers[zoneId];
      if (zoneId === 'working') {
        list.forEach((workerModel, index) => {
          const worker = workers.get(workerModel.id);
          const station = workshop.workstations[index];
          const visible = index < MAX_VISIBLE_PER_ZONE && !!station;
          if (visible) worker.setSlot(station.agentX, station.agentZ, true, false, station.yaw, true);
          else worker.setSlot(lay.x, lay.z, false, false, 0);
        });
      } else {
        const slots = computeSlots(zoneId, list.length);
        list.forEach((workerModel, index) => {
          const worker = workers.get(workerModel.id);
          const slot = slots[index];
          const visible = index < MAX_VISIBLE_PER_ZONE && slot;
          const stagger = index % 2 === 1;
          if (visible) worker.setSlot(lay.x + slot.x, lay.z + slot.z, true, stagger);
          else worker.setSlot(lay.x, lay.z, false, false);
        });
      }
      const shown = Math.min(list.length, MAX_VISIBLE_PER_ZONE);
      const overflow = list.length - shown;
      const taskCount = currentScene && currentScene.zones[zoneId] ? currentScene.zones[zoneId].taskCount : 0;
      let subtitle = meta.signSub;
      if (list.length || taskCount) {
        subtitle =
          list.length + ' worker' + (list.length === 1 ? '' : 's') +
          ' · ' + taskCount + ' task' + (taskCount === 1 ? '' : 's') +
          (overflow > 0 ? ' · +' + overflow + ' more' : '');
      }
      zones[zoneId].sign.draw(meta.zoneName, subtitle, meta.color);
    }

    const status = currentScene ? currentScene.planStatus : null;
    const color = planColor(status);
    hubState.planning = !!(currentScene && currentScene.planning);
    setHubAccent(color);
    if (!currentScene) {
      hubSign.draw('No project', 'No plan', 'Create a project in FreeHive to start.', color);
    } else {
      const p = currentScene.progress;
      const statusLabel = currentScene.planning
        ? 'Planning…'
        : currentScene.planStatus
          ? 'Plan ' + currentScene.planStatus
          : 'No plan yet';
      let detail = 'Start a plan in FreeHive Projects to assign work';
      if (currentScene.planning) detail = 'The orchestrator is writing the task plan';
      else if (currentScene.planError) detail = 'Error: ' + currentScene.planError;
      else if (p.total > 0) {
        detail = p.done + '/' + p.total + ' done · ' + p.running + ' running · ' + p.pending + ' pending · ' + p.failed + ' failed';
      }
      hubSign.draw(currentScene.name, statusLabel, detail, color);
    }

    if (frozen) renderFrozen(frozenTime);
  }

  // -- explore state and camera --------------------------------------------
  const player = createPlayer(EXPLORE_SPAWN);
  let mode = 'overview';
  let paused = false;
  let pointerLocked = false;
  let selectedId = null;
  let aimedId = null;
  let aimedConsole = false;
  let aimedStation = null;
  let input = { forward: 0, right: 0, jump: false, sprint: false, slide: false };
  let bhopChain = 0;
  let bobPhase = 0;
  let currentFov = OVERVIEW_FOV;
  let lastAimCheck = 0;
  let overviewPose = null;
  let dragLook = null;
  const camGoal = { active: false, pos: new THREE.Vector3(), target: new THREE.Vector3() };

  function moveCamera(pos, target) {
    if (mode !== 'overview') return;
    camGoal.pos.copy(pos);
    camGoal.target.copy(target);
    camGoal.active = true;
    if (reducedMotion || frozen) {
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.update();
      camGoal.active = false;
    }
  }

  function focusZone(zoneId) {
    if (mode !== 'overview') return;
    const lay = ZONE_LAYOUT[zoneId];
    if (!lay) return;
    moveCamera(
      new THREE.Vector3(lay.x * 0.72, 12.5, lay.z + lay.d / 2 + 9.5),
      new THREE.Vector3(lay.x, 1.0, lay.z),
    );
  }

  function focusWorker(id) {
    if (mode !== 'overview') return;
    const worker = workers.get(id);
    if (!worker) return;
    const p = worker.root.position;
    moveCamera(
      new THREE.Vector3(p.x + 2.6, 4.8, Math.min(p.z + 7.4, WORLD_BOUNDS.maxZ - 1.5)),
      new THREE.Vector3(p.x, 1.0, p.z),
    );
  }

  function focusHub() {
    if (mode !== 'overview') return;
    moveCamera(new THREE.Vector3(0, 13.5, 16.5), new THREE.Vector3(HUB.x, 1.2, HUB.z));
  }

  function focusPlaza() {
    if (mode !== 'overview') return;
    moveCamera(
      new THREE.Vector3(ARRIVAL_PLAZA.x, 14.5, ARRIVAL_PLAZA.z + 12.5),
      new THREE.Vector3(ARRIVAL_PLAZA.x, 0.8, ARRIVAL_PLAZA.z - 0.6),
    );
  }

  function setAimState(id, consoleAimed, stationIndex, force) {
    const nextId = id || null;
    const nextStation = typeof stationIndex === 'number' ? stationIndex : null;
    const nextConsole = !nextId && nextStation === null && !!consoleAimed;
    if (nextId === aimedId && nextConsole === aimedConsole && nextStation === aimedStation && !force) return;
    aimedId = nextId;
    aimedConsole = nextConsole;
    aimedStation = nextStation;
    for (const worker of workers.values()) worker.setAimed(worker.id === aimedId);
    for (const station of workshop.workstations) {
      if (station.highlight) station.highlight.visible = station.index === aimedStation;
    }
    if (typeof onAim === 'function') onAim(aimedId, aimedConsole, aimedStation);
  }

  function setAim(id, force) {
    setAimState(id, false, null, force);
  }

  function applyExploreCamera(dt, t, snap) {
    const speed = horizontalSpeed(player);
    if (!snap && dt > 0 && player.onGround && speed > 0.3) {
      bobPhase += dt * (5.2 + speed * 1.0) * (player.sliding ? 0.35 : 1);
    }
    const bobScale = reducedMotion ? 0.25 : 1;
    const bobAmt = player.onGround ? Math.min(1, speed / RUN_SPEED) * 0.045 * bobScale * (1 - 0.7 * player.crouch) : 0;
    const bobY = snap ? 0 : Math.sin(bobPhase * 2) * bobAmt;
    const eye = EYE_HEIGHT - CROUCH_EYE_DROP * player.crouch;
    camera.position.set(player.x, player.y + eye + bobY, player.z);
    camera.rotation.set(player.pitch, player.yaw, -0.055 * player.crouch);
    const sprintKick = player.sprinting ? 3.2 : 0;
    const slideKick = player.sliding ? 2.2 : 0;
    const targetFov =
      EXPLORE_FOV +
      Math.min(12, Math.max(0, speed - RUN_SPEED) * 0.95) +
      sprintKick +
      slideKick * player.crouch +
      (!player.onGround && player.vy > 0.5 ? 1.2 : 0);
    if (snap) currentFov = targetFov;
    else currentFov += (targetFov - currentFov) * (dt > 0 ? 1 - Math.exp(-7 * dt) : 1);
    if (Math.abs(camera.fov - currentFov) > 0.005) {
      camera.fov = currentFov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  function resetExplore() {
    resetPlayer(player, EXPLORE_SPAWN);
    bhopChain = 0;
    bobPhase = 0;
    lastAimCheck = 0;
    if (mode === 'explore') applyExploreCamera(0, elapsed, true);
  }

  function resetView() {
    if (mode === 'explore') {
      resetExplore();
      return;
    }
    const h = getHome(window.innerWidth || 1440);
    moveCamera(
      new THREE.Vector3(h.pos[0], h.pos[1], h.pos[2]),
      new THREE.Vector3(h.target[0], h.target[1], h.target[2]),
    );
  }

  function setMode(nextMode) {
    const next = nextMode === 'explore' ? 'explore' : 'overview';
    if (next === mode) return;
    setAim(null, true);
    input = { forward: 0, right: 0, jump: false, sprint: false, slide: false };
    if (next === 'explore') {
      overviewPose = { pos: camera.position.clone(), target: controls.target.clone() };
      camGoal.active = false;
      controls.enabled = false;
      mode = 'explore';
      paused = false;
      bhopChain = 0;
      bobPhase = 0;
      lastAimCheck = 0;
      currentFov = EXPLORE_FOV;
      camera.fov = EXPLORE_FOV;
      camera.updateProjectionMatrix();
      applyExploreCamera(0, elapsed, true);
      if (!reducedMotion) canvas.style.cursor = 'grab';
      if (frozen) renderFrozen(elapsed);
    } else {
      exitPointerLock();
      mode = 'overview';
      paused = false;
      camera.fov = OVERVIEW_FOV;
      currentFov = OVERVIEW_FOV;
      camera.updateProjectionMatrix();
      controls.enabled = true;
      if (overviewPose) {
        camera.position.copy(overviewPose.pos);
        controls.target.copy(overviewPose.target);
      }
      controls.update();
      canvas.style.cursor = 'grab';
      if (frozen) renderFrozen(elapsed);
    }
    workshop.roof.visible = mode === 'explore';
    if (typeof onModeChange === 'function') onModeChange(mode);
  }

  function enterExplore() {
    setMode('explore');
  }

  function exitExplore() {
    setMode('overview');
  }

  function setSelected(id) {
    selectedId = id || null;
    for (const worker of workers.values()) worker.setSelected(worker.id === selectedId);
  }

  function setPaused(flag) {
    paused = !!flag;
    if (paused) {
      input = { forward: 0, right: 0, jump: false, sprint: false, slide: false };
      exitPointerLock();
      setAim(null, true);
    }
  }

  function setInput(next) {
    const n = next || {};
    input = {
      forward: Math.max(-1, Math.min(1, Number(n.forward) || 0)),
      right: Math.max(-1, Math.min(1, Number(n.right) || 0)),
      jump: !!n.jump,
      sprint: !!n.sprint,
      slide: !!n.slide,
    };
  }

  function look(dx, dy) {
    if (mode !== 'explore' || paused || frozen) return;
    applyLook(player, dx, dy, LOOK_SENSITIVITY);
  }

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downPoint = null;
  let lastHover = 0;

  function stationIndexFromObject(object) {
    let obj = object;
    while (obj) {
      if (obj.userData && obj.userData.stationIndex !== undefined) return obj.userData.stationIndex;
      obj = obj.parent;
    }
    return null;
  }

  function workerIdFromObject(object) {
    let obj = object;
    while (obj && !(obj.userData && obj.userData.workerId)) obj = obj.parent;
    return obj ? obj.userData.workerId : null;
  }

  function visibleWorkerRoots() {
    const roots = [];
    for (const worker of workers.values()) {
      if (worker.root.visible) roots.push(worker.root);
    }
    return roots;
  }

  function assignedStationGroups() {
    const groups = [];
    for (const station of workshop.workstations) {
      if (station.workerId) groups.push(station.hitGroup);
    }
    return groups;
  }

  function pickTarget(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const roots = visibleWorkerRoots();
    const wHits = roots.length ? raycaster.intersectObjects(roots, true) : [];
    const stations = assignedStationGroups();
    const sHits = stations.length ? raycaster.intersectObjects(stations, true) : [];
    const wId = wHits.length ? workerIdFromObject(wHits[0].object) : null;
    let sIndex = sHits.length ? stationIndexFromObject(sHits[0].object) : null;
    if (sIndex !== null && (!workshop.workstations[sIndex] || !workshop.workstations[sIndex].workerId)) sIndex = null;
    const wDist = wHits.length && wId ? wHits[0].distance : Infinity;
    const sDist = sHits.length && sIndex !== null ? sHits[0].distance : Infinity;
    if (sIndex !== null) {
      const station = workshop.workstations[sIndex];
      // In the overview the agent stands in front of its monitor, so a click
      // on the pair opens the computer for that station's working agent.
      if (wId === null || (station && wId === station.workerId)) {
        return { kind: 'station', index: sIndex };
      }
      if (sDist < wDist) return { kind: 'station', index: sIndex };
    }
    if (wId) return { kind: 'worker', id: wId };
    return null;
  }

  function findAimedTarget() {
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc.set(0, 0), camera);
    const roots = visibleWorkerRoots();
    // Floating name tags and speech bubbles are sprites. Leave them out of the
    // direct aim ray so a tag never hides a desk computer behind the agent.
    const rawWorkerHits = roots.length ? raycaster.intersectObjects(roots, true) : [];
    const wHits = rawWorkerHits.filter((hit) => !hit.object.isSprite);
    let workerId = null;
    let workerDist = Infinity;
    if (wHits.length && wHits[0].distance <= 6) {
      const id = workerIdFromObject(wHits[0].object);
      if (id) {
        workerId = id;
        workerDist = wHits[0].distance;
      }
    }
    const stations = assignedStationGroups();
    const sHits = stations.length ? raycaster.intersectObjects(stations, true) : [];
    let stationIndex = null;
    let stationDist = Infinity;
    if (sHits.length && sHits[0].distance <= 6) {
      const idx = stationIndexFromObject(sHits[0].object);
      if (idx !== null && workshop.workstations[idx] && workshop.workstations[idx].workerId) {
        stationIndex = idx;
        stationDist = sHits[0].distance;
      }
    }
    if (workerId && stationIndex !== null) {
      if (stationDist + 0.15 < workerDist) workerId = null;
      else stationIndex = null;
    }
    if (workerId || stationIndex !== null) return { workerId, stationIndex };
    // Forgiving fallback: pick a worker close to the crosshair and within reach.
    const fx = -Math.sin(player.yaw);
    const fz = -Math.cos(player.yaw);
    let best = null;
    let bestScore = 0.34;
    for (const worker of workers.values()) {
      if (!worker.root.visible) continue;
      const dx = worker.root.position.x - player.x;
      const dz = worker.root.position.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.3 || dist > 4.8) continue;
      const dot = (dx * fx + dz * fz) / dist;
      const score = 1 - dot;
      if (score < bestScore) {
        bestScore = score;
        best = worker.id;
      }
    }
    if (best) return { workerId: best, stationIndex: null };
    // Forgiving fallback for desk computers: look near an assigned screen.
    let bestStation = null;
    let bestStationScore = 0.2;
    for (const station of workshop.workstations) {
      if (!station.workerId) continue;
      const dx = station.monitorX - player.x;
      const dz = station.monitorZ - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.5 || dist > 4.4) continue;
      const dot = (dx * fx + dz * fz) / dist;
      const score = 1 - dot;
      if (score < bestStationScore) {
        bestStationScore = score;
        bestStation = station.index;
      }
    }
    return { workerId: null, stationIndex: bestStation };
  }

  function findAimedConsole() {
    camera.updateMatrixWorld();
    raycaster.setFromCamera(ndc.set(0, 0), camera);
    const hits = raycaster.intersectObject(consoleGroup, true);
    if (hits.length && hits[0].distance <= 6) return true;
    // Forgiving fallback: stand close to the console and look toward it.
    const dx = PROJECT_CONSOLE.x - player.x;
    const dz = PROJECT_CONSOLE.z - player.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.5 || dist > 3.8) return false;
    const fx = -Math.sin(player.yaw);
    const fz = -Math.cos(player.yaw);
    return (dx * fx + dz * fz) / dist > 0.7;
  }

  function requestLook() {
    if (mode !== 'explore' || paused || frozen) return;
    if (document.pointerLockElement === canvas) return;
    try {
      const result = canvas.requestPointerLock();
      if (result && typeof result.catch === 'function') result.catch(() => {});
    } catch (err) {
      // Drag-look stays available when Pointer Lock is blocked.
    }
  }

  function exitPointerLock() {
    if (document.pointerLockElement === canvas) {
      try {
        document.exitPointerLock();
      } catch (err) {
        // Ignore browsers that throw when no lock is active.
      }
    }
  }

  function onPointerLockChange() {
    const locked = document.pointerLockElement === canvas;
    if (locked === pointerLocked) return;
    pointerLocked = locked;
    if (locked) {
      dragLook = null;
      canvas.style.cursor = 'none';
    } else if (mode === 'explore') {
      canvas.style.cursor = paused ? 'default' : 'grab';
    }
    if (typeof onLockChange === 'function') onLockChange(pointerLocked);
  }

  function onPointerLockError() {
    pointerLocked = false;
    if (typeof onLockChange === 'function') onLockChange(false);
    if (typeof onLockError === 'function') onLockError();
  }

  function onDocumentMouseMove(event) {
    if (mode !== 'explore' || paused || frozen || !pointerLocked) return;
    applyLook(player, event.movementX || 0, event.movementY || 0, LOOK_SENSITIVITY);
  }

  function onPointerDown(event) {
    if (mode === 'explore') {
      if (paused || frozen) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      downPoint = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, type: event.pointerType };
      if (document.pointerLockElement !== canvas) {
        dragLook = { x: event.clientX, y: event.clientY, moved: false };
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch (err) {
          // Pointer capture is optional.
        }
      } else {
        dragLook = null;
      }
      return;
    }
    if (event.button === 0 || event.pointerType === 'touch') {
      downPoint = { x: event.clientX, y: event.clientY, pointerId: event.pointerId, type: event.pointerType };
    } else {
      downPoint = null;
    }
  }

  function onPointerMove(event) {
    if (mode === 'explore') {
      if (!dragLook || !downPoint || paused || frozen) return;
      if (event.pointerId !== downPoint.pointerId) return;
      const dx = event.clientX - dragLook.x;
      const dy = event.clientY - dragLook.y;
      dragLook.x = event.clientX;
      dragLook.y = event.clientY;
      if (!dragLook.moved && Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y) > 4) {
        dragLook.moved = true;
      }
      if (dragLook.moved) applyLook(player, dx * 1.45, dy * 1.45, DRAG_LOOK_SENSITIVITY);
      return;
    }
    if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
    const now = performance.now();
    if (now - lastHover < 45) return;
    lastHover = now;
    const target = pickTarget(event.clientX, event.clientY);
    canvas.style.cursor = target ? 'pointer' : 'grab';
  }

  function onPointerUp(event) {
    if (mode === 'explore') {
      const drag = dragLook;
      const down = downPoint;
      dragLook = null;
      downPoint = null;
      if (down) {
        try {
          if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
            canvas.releasePointerCapture(event.pointerId);
          }
        } catch (err) {
          // Ignore capture release errors.
        }
      }
      if (paused || frozen) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (drag && drag.moved) return;
      const hasAim = aimedId || aimedConsole || aimedStation !== null;
      if (event.pointerType === 'touch') {
        if (hasAim && typeof onExploreClick === 'function') onExploreClick(aimedId, aimedConsole, aimedStation);
        return;
      }
      if (document.pointerLockElement === canvas) {
        if (hasAim && typeof onExploreClick === 'function') onExploreClick(aimedId, aimedConsole, aimedStation);
      } else {
        requestLook();
      }
      return;
    }
    if (!downPoint) return;
    const moved = Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y);
    downPoint = null;
    if (moved > 7) return;
    if (event.button !== 0 && event.pointerType !== 'touch') return;
    const target = pickTarget(event.clientX, event.clientY);
    if (typeof onSelect === 'function') {
      if (target && target.kind === 'station') onSelect(null, target.index);
      else if (target && target.kind === 'worker') onSelect(target.id, null);
      else onSelect(null, null);
    }
  }

  function onPointerCancel() {
    dragLook = null;
    downPoint = null;
  }

  function onControlsStart() {
    if (mode === 'overview') camGoal.active = false;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);
  document.addEventListener('mousemove', onDocumentMouseMove);
  document.addEventListener('pointerlockchange', onPointerLockChange);
  document.addEventListener('pointerlockerror', onPointerLockError);
  controls.addEventListener('start', onControlsStart);

  function resize() {
    const w = container.clientWidth || window.innerWidth || 1;
    const h = container.clientHeight || window.innerHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  if (resizeObserver) resizeObserver.observe(container);
  window.addEventListener('resize', resize);
  resize();

  let elapsed = frozen ? frozenTime : 0;
  let lastNow = 0;
  let disposed = false;

  function teleportTo(spot) {
    resetPlayer(player, spot);
    bhopChain = 0;
    bobPhase = 0;
    lastAimCheck = 0;
    input = { forward: 0, right: 0, jump: false, sprint: false, slide: false };
    if (mode === 'explore') applyExploreCamera(0, elapsed, true);
  }

  function travelToArea(areaId) {
    if (mode === 'explore') {
      teleportTo(areaSpot(areaId));
      return;
    }
    if (areaId === 'hub') focusHub();
    else if (areaId === 'plaza') focusPlaza();
    else focusZone(areaId);
  }

  function approachWorker(id) {
    const worker = workers.get(id);
    if (!worker) return;
    if (mode !== 'explore') {
      focusWorker(id);
      return;
    }
    const wx = worker.root.position.x;
    const wz = worker.root.position.z;
    const hx = HUB.x - wx;
    const hz = HUB.z - wz;
    const hl = Math.hypot(hx, hz) || 1;
    const margin = 0.6;
    const candidates = [
      [hx / hl, hz / hl],
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];
    function blocked(x, z) {
      if (x < WORLD_BOUNDS.minX + margin || x > WORLD_BOUNDS.maxX - margin) return true;
      if (z < WORLD_BOUNDS.minZ + margin || z > WORLD_BOUNDS.maxZ - margin) return true;
      for (const b of BLOCKERS) {
        if (b.type === 'circle') {
          if (Math.hypot(x - b.x, z - b.z) < b.r + 0.55) return true;
        } else if (x > b.minX - 0.35 && x < b.maxX + 0.35 && z > b.minZ - 0.35 && z < b.maxZ + 0.35) {
          return true;
        }
      }
      return false;
    }
    let spot = null;
    for (const [ux, uz] of candidates) {
      const x = wx + ux * 1.75;
      const z = wz + uz * 1.75;
      if (!blocked(x, z)) {
        spot = { x, z };
        break;
      }
    }
    if (!spot) {
      spot = {
        x: Math.max(WORLD_BOUNDS.minX + 1, Math.min(WORLD_BOUNDS.maxX - 1, wx + (hx / hl) * 1.6)),
        z: Math.max(WORLD_BOUNDS.minZ + 1, Math.min(WORLD_BOUNDS.maxZ - 1, wz + (hz / hl) * 1.6)),
      };
    }
    const yaw = Math.atan2(-(wx - spot.x), -(wz - spot.z));
    teleportTo({ x: spot.x, z: spot.z, yaw });
  }

  function emoteWorker(id, kind, line) {
    const worker = workers.get(id);
    if (!worker || !worker.root.visible) return;
    const meta = ZONE_META[worker.state] || ZONE_META.idle;
    worker.playEmote(kind || 'talk', elapsed);
    if (line) worker.showSpeech(line, meta.color, elapsed);
  }

  function getMapState() {
    const workerList = [];
    for (const worker of workers.values()) {
      if (!worker.root.visible) continue;
      workerList.push({
        id: worker.id,
        name: worker.model.name,
        state: worker.state,
        x: worker.root.position.x,
        z: worker.root.position.z,
      });
    }
    return {
      mode,
      paused,
      pointerLocked,
      time: elapsed,
      player: {
        x: player.x,
        y: player.y,
        z: player.z,
        yaw: player.yaw,
        pitch: player.pitch,
        speed: horizontalSpeed(player),
        onGround: player.onGround,
        bhop: bhopChain,
        sprinting: player.sprinting,
        sliding: player.sliding,
        crouch: player.crouch,
        slideCooldown: player.slideCooldown,
        area: areaAt(player.x, player.z),
      },
      workers: workerList,
      selectedId,
      aimedId,
      aimedConsole,
      aimedStation,
      stations: workshop.workstations.map((station) => ({
        index: station.index,
        side: station.side,
        x: station.monitorX,
        z: station.monitorZ,
        deskX: station.deskX,
        deskZ: station.deskZ,
        agentX: station.agentX,
        agentZ: station.agentZ,
        workerId: station.workerId || null,
      })),
      console: { x: PROJECT_CONSOLE.x, z: PROJECT_CONSOLE.z },
      projectName: currentScene ? currentScene.name : '',
      projectColor: planColor(currentScene ? currentScene.planStatus : null),
    };
  }

  function renderAt(t, dt) {
    const tickTime = t * (reducedMotion ? 0.3 : 1);
    if (mode === 'explore') applyExploreCamera(dt, t, dt === 0);
    for (const fn of tickers) fn(tickTime);
    for (const worker of workers.values()) worker.update(dt, t);
    if (mode === 'overview') controls.update();
    renderer.render(scene, camera);
  }

  function renderFrozen(t) {
    elapsed = t;
    lastNow = 0;
    renderAt(t, 0);
  }

  function frame(now) {
    if (disposed) return;
    if (!lastNow) lastNow = now;
    const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;

    if (mode === 'explore') {
      if (!paused && dt > 0) {
        const events = {};
        stepPlayer(player, input, dt, events);
        // Gently slide around robot bodies so you cannot walk through workers.
        for (const worker of workers.values()) {
          if (!worker.root.visible) continue;
          const ox = player.x - worker.root.position.x;
          const oz = player.z - worker.root.position.z;
          const od = Math.hypot(ox, oz);
          const minDist = WORKER_BODY_RADIUS + PLAYER_RADIUS;
          if (od > 1e-4 && od < minDist) {
            const push = minDist - od;
            player.x += (ox / od) * push;
            player.z += (oz / od) * push;
          }
        }
        if (events.landed) {
          bhopChain = input.jump ? Math.max(1, bhopChain + 1) : 0;
        } else if (player.onGround && !input.jump) {
          bhopChain = 0;
        }
      }
    } else if (camGoal.active) {
      const k = 1 - Math.exp(-4.2 * dt);
      camera.position.lerp(camGoal.pos, k);
      controls.target.lerp(camGoal.target, k);
      if (camera.position.distanceTo(camGoal.pos) < 0.04 && controls.target.distanceTo(camGoal.target) < 0.04) {
        camGoal.active = false;
      }
    }

    renderAt(elapsed, dt);

    if (mode === 'explore' && !paused && now - lastAimCheck > 75) {
      lastAimCheck = now;
      const target = findAimedTarget();
      const consoleAim = !target.workerId && target.stationIndex === null ? findAimedConsole() : false;
      setAimState(target.workerId, consoleAim, target.stationIndex, false);
    }
  }

  if (frozen) {
    renderer.setAnimationLoop(null);
    renderFrozen(frozenTime);
  } else {
    renderer.setAnimationLoop(frame);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    renderer.setAnimationLoop(null);
    if (resizeObserver) resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    exitPointerLock();
    canvas.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('pointercancel', onPointerCancel);
    document.removeEventListener('mousemove', onDocumentMouseMove);
    document.removeEventListener('pointerlockchange', onPointerLockChange);
    document.removeEventListener('pointerlockerror', onPointerLockError);
    controls.removeEventListener('start', onControlsStart);
    controls.dispose();

    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    scene.traverse((obj) => {
      if (obj.geometry) geometries.add(obj.geometry);
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const material of list) {
          materials.add(material);
          for (const key in material) {
            const value = material[key];
            if (value && value.isTexture) textures.add(value);
          }
        }
      }
    });
    geometries.forEach((geometry) => geometry.dispose());
    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
    renderer.dispose();
    if (renderer.forceContextLoss) renderer.forceContextLoss();
  }

  return {
    setProject,
    focusZone,
    focusHub,
    focusPlaza,
    focusWorker,
    resetView,
    resetExplore,
    enterExplore,
    exitExplore,
    getMode: () => mode,
    setPaused,
    setInput,
    look,
    requestLook,
    exitPointerLock,
    travelToArea,
    approachWorker,
    emoteWorker,
    getMapState,
    setSelected,
    dispose,
    get workerCount() { return workers.size; },
    get sceneName() { return currentScene ? currentScene.name : null; },
    get pointerLocked() { return pointerLocked; },
  };
}
