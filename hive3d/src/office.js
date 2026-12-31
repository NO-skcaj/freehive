// Walk-in Workshop office: shell, windows, door, decor and 20 desk computers.
// Each workstation has a CanvasTexture screen that shows what the agent at
// that desk is working on. The roof group is hidden in overview mode so the
// overview stays a readable cutaway, and shown in explore mode.

import * as THREE from 'three';
import { ZONE_META } from './model.js';
import { PLATFORM_Y, WORKSHOP_BUILDING, WORKSTATIONS } from './layout.js';
import { computerScreenModel } from './internals.js';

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

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fitDeskText(ctx, value, maxWidth) {
  let s = String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
  if (ctx.measureText(s).width <= maxWidth) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxWidth) s = s.slice(0, -1);
  return s + '…';
}

function wrapDeskText(ctx, value, maxWidth, maxLines) {
  const words = String(value === null || value === undefined ? '' : value)
    .replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const next = line ? line + ' ' + words[i] : words[i];
    if (line && ctx.measureText(next).width > maxWidth) {
      if (lines.length + 1 >= maxLines) {
        lines.push(fitDeskText(ctx, line + ' ' + words.slice(i).join(' '), maxWidth));
        return lines;
      }
      lines.push(line);
      line = words[i];
    } else {
      line = next;
    }
  }
  if (line) lines.push(fitDeskText(ctx, line, maxWidth));
  return lines;
}

export function drawDeskScreen(station, workerModel) {
  const ctx = station.ctx;
  if (!ctx) return;
  const W = station.canvas.width;
  const H = station.canvas.height;
  const screen = computerScreenModel(workerModel, Date.now());
  const accent = screen.free ? '#4b7da3' : screen.color;
  ctx.clearRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, screen.free ? '#07131f' : '#0b1d30');
  grad.addColorStop(1, '#050c15');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 5);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#6f9fc2';
  ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
  ctx.fillText('WORKSHOP · DESK ' + String(station.index + 1).padStart(2, '0'), 22, 32);

  if (screen.free) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8f4ff';
    ctx.font = '700 32px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('Workstation free', W / 2, 134);
    ctx.fillStyle = '#7fa6c4';
    ctx.font = '500 18px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('Waiting for a working agent', W / 2, 166);
    ctx.strokeStyle = 'rgba(110,170,215,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(W / 2, 224, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(110,170,215,0.3)';
    ctx.beginPath();
    ctx.arc(W / 2, 224, 8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = accent;
    ctx.font = '700 34px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText(fitDeskText(ctx, screen.agentName.toUpperCase(), 330), 22, 68);
    const pill = screen.stateLabel.toUpperCase();
    ctx.font = '700 14px system-ui, -apple-system, "Segoe UI", sans-serif';
    const pillW = Math.min(150, ctx.measureText(pill).width + 22);
    ctx.fillStyle = accent;
    roundRectPath(ctx, W - 22 - pillW, 44, pillW, 28, 14);
    ctx.fill();
    ctx.fillStyle = '#06111c';
    ctx.textAlign = 'center';
    ctx.fillText(fitDeskText(ctx, pill, pillW - 14), W - 22 - pillW / 2, 63);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#6f9fc2';
    ctx.font = '500 15px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(fitDeskText(ctx, screen.taskId + ' · ' + screen.statusLine, 450), 22, 93);

    ctx.fillStyle = '#f2f8ff';
    ctx.font = '700 25px system-ui, -apple-system, "Segoe UI", sans-serif';
    const titleLines = wrapDeskText(ctx, screen.title, W - 44, 2);
    let y = 123;
    for (const line of titleLines) {
      ctx.fillText(line, 22, y);
      y += 29;
    }
    const dividerY = Math.min(y - 2, 168);
    ctx.strokeStyle = 'rgba(120,170,215,0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(22, dividerY);
    ctx.lineTo(W - 22, dividerY);
    ctx.stroke();

    ctx.font = '500 18px system-ui, -apple-system, "Segoe UI", sans-serif';
    let ly = dividerY + 30;
    for (const line of screen.lines.slice(0, 4)) {
      if (ly > H - 46) break;
      ctx.fillStyle = accent;
      ctx.fillText('›', 22, ly);
      ctx.fillStyle = '#b9d9f2';
      ctx.fillText(fitDeskText(ctx, line, W - 66), 42, ly);
      ly += 25;
    }
    ctx.fillStyle = 'rgba(3, 9, 15, 0.55)';
    ctx.fillRect(0, H - 34, W, 34);
    ctx.fillStyle = '#8fb6d6';
    ctx.font = '600 13px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(fitDeskText(ctx, screen.statusLine, 260), 22, H - 12);
    if (screen.route) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#6f93b5';
      ctx.fillText(fitDeskText(ctx, screen.route, 190), W - 22, H - 12);
      ctx.textAlign = 'left';
    }
  }
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 3;
  roundRectPath(ctx, 3, 3, W - 6, H - 6, 10);
  ctx.stroke();
  ctx.globalAlpha = 1;
  station.texture.needsUpdate = true;
}

function makeWhiteboardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#eef4fa';
    ctx.fillRect(0, 0, 1024, 256);
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#1f3a55';
    ctx.font = '700 46px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('WORKSHOP OFFICE', 44, 78);
    ctx.fillStyle = '#3d6386';
    ctx.font = '500 25px system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.fillText('Desk computers show the task each working agent runs.', 44, 124);
    ctx.fillStyle = '#f0b24a';
    ctx.fillRect(44, 156, 190, 14);
    ctx.fillStyle = '#5aa9ff';
    ctx.fillRect(252, 156, 130, 14);
    ctx.fillStyle = '#7bd88f';
    ctx.fillRect(400, 156, 160, 14);
    ctx.fillStyle = '#587a97';
    ctx.font = '500 22px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('Click a computer screen to open its agent details', 44, 216);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function buildWorkshopOffice(scene) {
  const B = WORKSHOP_BUILDING;
  const floorY = PLATFORM_Y;
  const wallH = B.wallH;
  const wallT = B.wallT;
  const left = B.x - B.w / 2;
  const right = B.x + B.w / 2;
  const top = B.z - B.d / 2;
  const bottom = B.z + B.d / 2;
  const innerLeft = left + wallT;
  const innerRight = right - wallT;
  const innerTop = top + wallT;
  const innerBottom = bottom - wallT;
  const doorL = B.x - B.doorW / 2;
  const doorR = B.x + B.doorW / 2;
  const lowH = 1.12;
  const doorH = 2.55;
  const accent = new THREE.Color(ZONE_META.working.color);

  const office = new THREE.Group();
  office.name = 'workshop-office';
  scene.add(office);

  const mat = (color, o) => {
    const opts = o || {};
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.roughness === undefined ? 0.82 : opts.roughness,
      metalness: opts.metalness === undefined ? 0.1 : opts.metalness,
      emissive: opts.emissive === undefined ? 0x000000 : opts.emissive,
      emissiveIntensity: opts.emissiveIntensity === undefined ? 0 : opts.emissiveIntensity,
      transparent: !!opts.transparent,
      opacity: opts.opacity === undefined ? 1 : opts.opacity,
      flatShading: !!opts.flat,
    });
    if (opts.noDepthWrite) material.depthWrite = false;
    return material;
  };

  const foundationMat = mat(0x101b28, { roughness: 0.9, metalness: 0.15 });
  const floorMat = mat(0x273b52, { roughness: 0.93, metalness: 0.04 });
  const wallOuterMat = mat(0x2b425c, { roughness: 0.78, metalness: 0.16 });
  const wallInnerMat = mat(0x1d3046, { roughness: 0.88, metalness: 0.06 });
  const trimMat = mat(0x3f6288, { roughness: 0.5, metalness: 0.4 });
  const metalMat = mat(0x3c4c60, { roughness: 0.42, metalness: 0.62 });
  const deskMat = mat(0x5a4a38, { roughness: 0.62, metalness: 0.18 });
  const monitorMat = mat(0x18222f, { roughness: 0.45, metalness: 0.5 });
  const keyMat = mat(0x2c3a4c, { roughness: 0.6, metalness: 0.25 });
  const chairMat = mat(0x233548, { roughness: 0.8, metalness: 0.12 });
  const roofMat = mat(0x1c2e43, { roughness: 0.62, metalness: 0.3 });
  const ceilingMat = mat(0x152438, { roughness: 0.85, metalness: 0.12 });
  const rugMat = mat(0x1b3c58, { roughness: 0.95, metalness: 0.02 });
  const potMat = mat(0x4a3b33, { roughness: 0.9 });
  const leafMat = mat(0x3f8f5b, { roughness: 0.8, flat: true });
  const glassMat = mat(0x8fd4ff, { transparent: true, opacity: 0.18, roughness: 0.12, metalness: 0.2, noDepthWrite: true });
  const lightPanelMat = new THREE.MeshBasicMaterial({ color: 0xd8f1ff });
  const accentMat = new THREE.MeshBasicMaterial({ color: accent });
  const highlightMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });

  // Foundation, interior floor and entrance steps.
  addBox(office, B.w, floorY - 0.02, B.d, B.x, (floorY - 0.02) / 2, B.z, foundationMat, { receive: true });
  addBox(office, innerRight - innerLeft + 0.04, 0.03, innerBottom - innerTop + 0.04, B.x, floorY - 0.013, B.z, floorMat, { receive: true });
  addBox(office, B.doorW + 0.8, 0.14, 0.5, B.x, 0.07, bottom + 0.42, foundationMat, { receive: true });
  addBox(office, B.doorW + 0.4, 0.28, 0.3, B.x, 0.14, bottom + 0.15, foundationMat, { receive: true });

  // Walls: full north, west and east walls.
  addBox(office, B.w, wallH, wallT, B.x, floorY + wallH / 2, top + wallT / 2, wallOuterMat, { cast: true, receive: true });
  addBox(office, innerRight - innerLeft, wallH - 0.08, 0.02, B.x, floorY + (wallH - 0.08) / 2, innerTop + 0.012, wallInnerMat, { receive: true });
  addBox(office, wallT, wallH, B.d, left + wallT / 2, floorY + wallH / 2, B.z, wallOuterMat, { cast: true, receive: true });
  addBox(office, 0.02, wallH - 0.08, innerBottom - innerTop, innerLeft + 0.012, floorY + (wallH - 0.08) / 2, B.z, wallInnerMat, { receive: true });
  addBox(office, wallT, wallH, B.d, right - wallT / 2, floorY + wallH / 2, B.z, wallOuterMat, { cast: true, receive: true });
  addBox(office, 0.02, wallH - 0.08, innerBottom - innerTop, innerRight - 0.012, floorY + (wallH - 0.08) / 2, B.z, wallInnerMat, { receive: true });

  // South facade: low walls, tall front windows, door posts and upper fascia.
  const facadeZ = bottom - wallT / 2;
  addBox(office, doorL - left, lowH, wallT, (left + doorL) / 2, floorY + lowH / 2, facadeZ, wallOuterMat, { cast: true, receive: true });
  addBox(office, right - doorR, lowH, wallT, (doorR + right) / 2, floorY + lowH / 2, facadeZ, wallOuterMat, { cast: true, receive: true });
  addBox(office, doorL - left, 0.06, wallT + 0.06, (left + doorL) / 2, floorY + lowH + 0.03, facadeZ, trimMat, { cast: true });
  addBox(office, right - doorR, 0.06, wallT + 0.06, (doorR + right) / 2, floorY + lowH + 0.03, facadeZ, trimMat, { cast: true });
  const fasciaH = wallH - doorH;
  addBox(office, B.w, fasciaH, wallT, B.x, floorY + doorH + fasciaH / 2, facadeZ, wallOuterMat, { cast: true, receive: true });
  addBox(office, B.w - 0.6, 0.05, 0.05, B.x, floorY + doorH + 0.05, bottom + 0.03, accentMat);
  for (const px of [left + 0.2, right - 0.2]) {
    addBox(office, 0.4, wallH, 0.4, px, floorY + wallH / 2, bottom - 0.2, wallOuterMat, { cast: true });
  }
  for (const px of [doorL - 0.08, doorR + 0.08]) {
    addBox(office, 0.16, doorH, wallT + 0.1, px, floorY + doorH / 2, facadeZ, trimMat, { cast: true });
  }
  const winH = doorH - lowH;
  const winY = floorY + lowH + winH / 2;
  const addFrontWindow = (x0, x1) => {
    const w = x1 - x0;
    if (w <= 0.3) return;
    addBox(office, w, winH, 0.04, (x0 + x1) / 2, winY, facadeZ, glassMat);
    const bays = Math.max(1, Math.round(w / 1.15));
    for (let i = 0; i <= bays; i++) {
      addBox(office, 0.07, winH, 0.1, x0 + (w * i) / bays, winY, facadeZ, trimMat);
    }
    addBox(office, w, 0.07, 0.1, (x0 + x1) / 2, floorY + lowH + 0.02, facadeZ, trimMat);
  };
  addFrontWindow(left + 0.42, doorL - 0.18);
  addFrontWindow(doorR + 0.18, right - 0.42);

  // Side windows on the outer west and east walls.
  const addSideWindows = (side) => {
    const wx = side === 'west' ? left - 0.02 : right + 0.02;
    for (const wz of [-18.2, -15.4, -12.6, -9.8]) {
      addBox(office, 0.04, 1.15, 1.35, wx, floorY + 1.88, wz, glassMat);
      addBox(office, 0.08, 1.27, 0.07, wx, floorY + 1.88, wz - 0.71, trimMat);
      addBox(office, 0.08, 1.27, 0.07, wx, floorY + 1.88, wz + 0.71, trimMat);
      addBox(office, 0.08, 0.07, 1.49, wx, floorY + 1.88 + 0.63, wz, trimMat);
      addBox(office, 0.08, 0.07, 1.49, wx, floorY + 1.88 - 0.63, wz, trimMat);
      addBox(office, 0.07, 1.15, 0.05, wx, floorY + 1.88, wz, trimMat);
    }
  };
  addSideWindows('west');
  addSideWindows('east');

  // Baseboards, rug, whiteboard, plant, water cooler and interior lights.
  addBox(office, innerRight - innerLeft, 0.12, 0.035, B.x, floorY + 0.06, innerTop + 0.035, trimMat);
  addBox(office, 0.035, 0.12, innerBottom - innerTop, innerLeft + 0.035, floorY + 0.06, B.z, trimMat);
  addBox(office, 0.035, 0.12, innerBottom - innerTop, innerRight - 0.035, floorY + 0.06, B.z, trimMat);
  addBox(office, 2.5, 0.012, 4.4, B.x, floorY + 0.008, B.z + 0.5, rugMat, { receive: true });

  const boardMat = new THREE.MeshBasicMaterial({ map: makeWhiteboardTexture() });
  addBox(office, 4.62, 1.26, 0.06, B.x, floorY + 2.54, innerTop + 0.05, trimMat, { cast: true });
  const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), boardMat);
  board.position.set(B.x, floorY + 2.54, innerTop + 0.085);
  office.add(board);

  const plant = new THREE.Group();
  plant.position.set(innerLeft + 0.42, floorY, innerBottom - 0.34);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 12), potMat);
  pot.position.y = 0.17;
  pot.castShadow = true;
  plant.add(pot);
  for (const [lx, ly, lz, sc] of [[0, 0.62, 0, 0.28], [0.14, 0.52, 0.1, 0.2], [-0.12, 0.55, -0.08, 0.18]]) {
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(sc, 0), leafMat);
    leaf.position.set(lx, ly, lz);
    leaf.castShadow = true;
    plant.add(leaf);
  }
  office.add(plant);

  const cooler = new THREE.Group();
  cooler.position.set(innerRight - 0.42, floorY, innerBottom - 0.34);
  addBox(cooler, 0.42, 0.95, 0.42, 0, 0.475, 0, mat(0x33495f, { roughness: 0.5, metalness: 0.4 }), { cast: true });
  const jug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.18, 0.42, 14),
    mat(0x7fd0ff, { transparent: true, opacity: 0.75, roughness: 0.2, metalness: 0.1 }),
  );
  jug.position.y = 1.17;
  cooler.add(jug);
  office.add(cooler);

  const interiorLights = [];
  for (const lx of [B.x - 3.1, B.x + 3.1]) {
    const light = new THREE.PointLight(0xffe2b8, 26, 10.5, 2);
    light.position.set(lx, floorY + 2.55, B.z + 0.6);
    office.add(light);
    interiorLights.push(light);
  }

  const workstations = [];
  const roofGroup = new THREE.Group();
  roofGroup.name = 'workshop-roof';
  roofGroup.visible = false;
  office.add(roofGroup);

  // Workstations: 20 desks, each with a monitor, keyboard and chair.
  const screenGeo = new THREE.PlaneGeometry(0.74, 0.44);
  const highlightGeo = new THREE.BoxGeometry(0.78, 0.035, 0.025);
  const poleGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.4, 10);
  for (const s of WORKSTATIONS) {
    const group = new THREE.Group();
    group.name = 'workstation-' + s.index;
    office.add(group);

    addBox(group, s.deskW, 0.06, s.deskD, s.deskX, floorY + 0.77, s.deskZ, deskMat, { cast: true, receive: true });
    if (s.side === 'north') {
      for (const dx of [-1, 1]) {
        addBox(group, 0.09, 0.74, s.deskD - 0.08, s.deskX + dx * (s.deskW / 2 - 0.09), floorY + 0.37, s.deskZ, metalMat, { cast: true });
      }
    } else {
      for (const dz of [-1, 1]) {
        addBox(group, s.deskW - 0.08, 0.74, 0.09, s.deskX, floorY + 0.37, s.deskZ + dz * (s.deskD / 2 - 0.09), metalMat, { cast: true });
      }
    }

    const monitor = new THREE.Group();
    monitor.position.set(s.monitorX, floorY + 1.14, s.monitorZ);
    monitor.rotation.y = s.screenYaw;
    monitor.userData.stationIndex = s.index;
    group.add(monitor);
    addBox(monitor, 0.34, 0.03, 0.22, 0, -0.325, 0.02, monitorMat, { cast: true });
    addBox(monitor, 0.09, 0.26, 0.07, 0, -0.17, -0.01, monitorMat);
    addBox(monitor, 0.82, 0.52, 0.06, 0, 0, 0, monitorMat, { cast: true });
    addBox(monitor, 0.6, 0.025, 0.18, 0, -0.327, 0.23, keyMat);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    const screenMesh = new THREE.Mesh(screenGeo, material);
    screenMesh.position.set(0, 0, 0.034);
    monitor.add(screenMesh);
    const highlight = new THREE.Mesh(highlightGeo, highlightMat);
    highlight.position.set(0, -0.3, 0.05);
    highlight.visible = false;
    monitor.add(highlight);

    const chair = new THREE.Group();
    const chairYaw = s.side === 'north' ? Math.PI : s.side === 'west' ? -Math.PI / 2 : Math.PI / 2;
    const chairX = s.side === 'north' ? s.agentX : s.side === 'west' ? s.agentX + 0.7 : s.agentX - 0.7;
    const chairZ = s.side === 'north' ? s.agentZ + 0.7 : s.agentZ;
    chair.position.set(chairX, floorY, chairZ);
    chair.rotation.y = chairYaw;
    group.add(chair);
    addBox(chair, 0.5, 0.08, 0.48, 0, 0.46, 0, chairMat, { cast: true });
    addBox(chair, 0.46, 0.5, 0.07, 0, 0.78, -0.2, chairMat, { cast: true });
    const pole = new THREE.Mesh(poleGeo, metalMat);
    pole.position.y = 0.22;
    pole.castShadow = true;
    chair.add(pole);
    addBox(chair, 0.46, 0.045, 0.1, 0, 0.04, 0, metalMat);
    addBox(chair, 0.1, 0.045, 0.46, 0, 0.04, 0, metalMat);

    const station = Object.assign({}, s, {
      group,
      hitGroup: monitor,
      canvas,
      ctx,
      texture,
      material,
      signature: '',
      workerId: null,
      highlight,
    });
    workstations.push(station);
    drawDeskScreen(station, null);
  }

  // Roof with ceiling, light panels and rooftop units. Shown only in explore.
  addBox(roofGroup, B.w + 0.5, 0.16, B.d + 0.5, B.x, floorY + wallH + 0.08, B.z, roofMat, { cast: true });
  addBox(roofGroup, innerRight - innerLeft, 0.03, innerBottom - innerTop, B.x, floorY + wallH - 0.015, B.z, ceilingMat);
  for (const lz of [B.z - 2.2, B.z + 1.4]) {
    for (const lx of [B.x - 3.5, B.x, B.x + 3.5]) {
      addBox(roofGroup, 1.8, 0.04, 0.28, lx, floorY + wallH - 0.06, lz, lightPanelMat);
    }
  }
  const unitMat = mat(0x24384f, { roughness: 0.6, metalness: 0.35 });
  addBox(roofGroup, 1.5, 0.5, 1.1, B.x + 3.6, floorY + wallH + 0.16 + 0.25, B.z - 2.6, unitMat, { cast: true });
  addBox(roofGroup, 0.9, 0.34, 0.9, B.x - 3.9, floorY + wallH + 0.16 + 0.17, B.z + 2.2, unitMat, { cast: true });

  return { group: office, roof: roofGroup, workstations, lights: interiorLights };
}
