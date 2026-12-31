// Quake-style first-person movement: ground friction + acceleration, sprinting,
// crouch-sliding, air strafing (Quake air acceleration with the 30-unit wish
// cap), auto bunny-hop when Space is held, gravity, step-up/snap-down and
// circle collision. Pure module (no DOM/Three.js), so it runs under node --test.

import { BLOCKERS, WORLD_BOUNDS, floorHeightAt } from './layout.js';

export const RUN_SPEED = 6.4;
export const SPRINT_SPEED = 9.8;
export const GROUND_ACCEL = 10;
export const AIR_ACCEL = 10;
export const FRICTION = 6;
export const STOP_SPEED = 2.0;
export const JUMP_SPEED = 7.0;
export const GRAVITY = 21;
// Quake caps air acceleration projection at 30 units/s. Our run speed is 6.4,
// so 30/320 * 6.4 = 0.6 m/s. Slightly higher for a friendlier strafe gain.
export const AIR_WISH_CAP = 0.6;
export const MAX_HORIZONTAL_SPEED = 16;
export const MAX_VERTICAL_SPEED = 24;
export const STEP_HEIGHT = 0.52;
// When jump is held with movement keys from a standstill, wait for ground
// acceleration to reach this speed before auto-hopping again. This keeps the
// "hold Space to bunny-hop" control fun instead of trapping you at air-cap speed.
export const MIN_AUTO_JUMP_SPEED = 6.3;
export const PLAYER_RADIUS = 0.36;
export const EYE_HEIGHT = 1.68;
export const MAX_SUBSTEP = 1 / 120;
export const LOOK_SENSITIVITY = 0.0022;
export const PITCH_LIMIT = 1.45;

// Slide tuning. Ctrl while moving on the ground starts a short low-friction
// slide with a speed boost. Releasing Ctrl after a moment or jumping ends it.
export const SLIDE_MIN_SPEED = 4.2;
export const SLIDE_BOOST = 1.32;
export const SLIDE_MAX_SPEED = 14.5;
export const SLIDE_MIN_END = 4.6;
export const SLIDE_DURATION = 0.85;
export const SLIDE_COOLDOWN = 0.3;
export const SLIDE_FRICTION = 1.15;
export const SLIDE_STEER = 2.4;
export const SLIDE_END_SPEED = 2.8;
export const CROUCH_EYE_DROP = 0.72;
export const CROUCH_SPEED = 7.5;

export function createPlayer(spawn) {
  const s = spawn || { x: 0, z: 0, yaw: 0 };
  return {
    x: s.x,
    y: floorHeightAt(s.x, s.z),
    z: s.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: s.yaw || 0,
    pitch: 0,
    onGround: true,
    prevJump: false,
    prevSlide: false,
    sprinting: false,
    sliding: false,
    slideTime: 0,
    slideCooldown: 0,
    slideDirX: 0,
    slideDirZ: 0,
    crouch: 0,
    bob: 0,
  };
}

export function resetPlayer(player, spawn) {
  const s = spawn || { x: 0, z: 0, yaw: 0 };
  player.x = s.x;
  player.z = s.z;
  player.y = floorHeightAt(s.x, s.z);
  player.vx = 0;
  player.vy = 0;
  player.vz = 0;
  player.yaw = s.yaw || 0;
  player.pitch = 0;
  player.onGround = true;
  player.prevJump = false;
  player.prevSlide = false;
  player.sprinting = false;
  player.sliding = false;
  player.slideTime = 0;
  player.slideCooldown = 0;
  player.slideDirX = 0;
  player.slideDirZ = 0;
  player.crouch = 0;
  player.bob = 0;
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const clampInput = (v) => clamp(Number(v) || 0, -1, 1);

// Forward and right on the X/Z plane for a camera yaw (radians). At yaw 0 the
// camera looks along -Z, matching Three.js, and right is +X.
export function wishVector(yaw, forward, right, sprint) {
  const f = clampInput(forward);
  const r = clampInput(right);
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  let wx = fx * f + rx * r;
  let wz = fz * f + rz * r;
  const len = Math.hypot(wx, wz);
  if (len < 1e-9) return { x: 0, z: 0, speed: 0, mag: 0 };
  const mag = Math.min(1, len);
  const top = sprint ? SPRINT_SPEED : RUN_SPEED;
  return { x: wx / len, z: wz / len, speed: top * mag, mag };
}

export function applyLook(player, dx, dy, sensitivity = LOOK_SENSITIVITY) {
  player.yaw -= (Number(dx) || 0) * sensitivity;
  player.pitch = clamp(player.pitch - (Number(dy) || 0) * sensitivity, -PITCH_LIMIT, PITCH_LIMIT);
  const twoPi = Math.PI * 2;
  let wrapped = player.yaw % twoPi;
  if (wrapped > Math.PI) wrapped -= twoPi;
  if (wrapped < -Math.PI) wrapped += twoPi;
  player.yaw = wrapped;
}

function applyFriction(player, dt) {
  const speed = Math.hypot(player.vx, player.vz);
  if (speed < 1e-6) return;
  const control = Math.max(speed, STOP_SPEED);
  const next = Math.max(0, speed - control * FRICTION * dt);
  const scale = next / speed;
  player.vx *= scale;
  player.vz *= scale;
}

function applySlideFriction(player, dt) {
  const speed = Math.hypot(player.vx, player.vz);
  if (speed < 1e-6) return;
  const next = Math.max(0, speed - speed * SLIDE_FRICTION * dt);
  const scale = next / speed;
  player.vx *= scale;
  player.vz *= scale;
}

function accelerate(player, wish, wishSpeedLimit, accel, dt) {
  const current = player.vx * wish.x + player.vz * wish.z;
  const add = wishSpeedLimit - current;
  if (add <= 0) return;
  const accelSpeed = Math.min(accel * wish.speed * dt, add);
  player.vx += wish.x * accelSpeed;
  player.vz += wish.z * accelSpeed;
}

function startSlide(player, ev) {
  const speed = Math.hypot(player.vx, player.vz);
  if (speed < 1e-6) return false;
  const target = Math.min(SLIDE_MAX_SPEED, Math.max(speed * SLIDE_BOOST, speed + 1.2));
  player.sliding = true;
  player.slideTime = 0;
  player.slideDirX = player.vx / speed;
  player.slideDirZ = player.vz / speed;
  player.vx = player.slideDirX * target;
  player.vz = player.slideDirZ * target;
  ev.slid = true;
  return true;
}

function endSlide(player, cooldown) {
  if (!player.sliding) return;
  player.sliding = false;
  player.slideTime = 0;
  player.slideCooldown = cooldown ? SLIDE_COOLDOWN : 0;
}

function collideBlockers(player) {
  const r = PLAYER_RADIUS;
  for (const b of BLOCKERS) {
    if (b.type === 'circle') {
      let dx = player.x - b.x;
      let dz = player.z - b.z;
      const minDist = b.r + r;
      let d = Math.hypot(dx, dz);
      if (d >= minDist) continue;
      if (d < 1e-6) {
        dx = 0;
        dz = 1;
        d = 1;
      }
      const nx = dx / d;
      const nz = dz / d;
      const push = minDist - (Math.hypot(player.x - b.x, player.z - b.z) || 0);
      player.x += nx * Math.max(push, 0);
      player.z += nz * Math.max(push, 0);
      const vn = player.vx * nx + player.vz * nz;
      if (vn < 0) {
        player.vx -= vn * nx;
        player.vz -= vn * nz;
      }
      continue;
    }

    const cx = clamp(player.x, b.minX, b.maxX);
    const cz = clamp(player.z, b.minZ, b.maxZ);
    const dx = player.x - cx;
    const dz = player.z - cz;
    const d = Math.hypot(dx, dz);
    if (d >= r) continue;

    if (d > 1e-6) {
      const nx = dx / d;
      const nz = dz / d;
      const push = r - d;
      player.x += nx * push;
      player.z += nz * push;
      const vn = player.vx * nx + player.vz * nz;
      if (vn < 0) {
        player.vx -= vn * nx;
        player.vz -= vn * nz;
      }
    } else {
      const left = player.x - b.minX;
      const right = b.maxX - player.x;
      const top = player.z - b.minZ;
      const bottom = b.maxZ - player.z;
      const m = Math.min(left, right, top, bottom);
      let nx = 0;
      let nz = 0;
      if (m === left) nx = -1;
      else if (m === right) nx = 1;
      else if (m === top) nz = -1;
      else nz = 1;
      const push = m + r;
      player.x += nx * push;
      player.z += nz * push;
      const vn = player.vx * nx + player.vz * nz;
      if (vn < 0) {
        player.vx -= vn * nx;
        player.vz -= vn * nz;
      }
    }
  }
}

function clampToBounds(player) {
  const r = PLAYER_RADIUS;
  if (player.x < WORLD_BOUNDS.minX + r) {
    player.x = WORLD_BOUNDS.minX + r;
    if (player.vx < 0) player.vx = 0;
  } else if (player.x > WORLD_BOUNDS.maxX - r) {
    player.x = WORLD_BOUNDS.maxX - r;
    if (player.vx > 0) player.vx = 0;
  }
  if (player.z < WORLD_BOUNDS.minZ + r) {
    player.z = WORLD_BOUNDS.minZ + r;
    if (player.vz < 0) player.vz = 0;
  } else if (player.z > WORLD_BOUNDS.maxZ - r) {
    player.z = WORLD_BOUNDS.maxZ - r;
    if (player.vz > 0) player.vz = 0;
  }
}

function substep(player, input, dt, ev) {
  const jumpHeld = !!input.jump;
  const freshJump = jumpHeld && !player.prevJump;
  const slideHeld = !!input.slide;
  const freshSlide = slideHeld && !player.prevSlide;
  const sprintHeld = !!input.sprint;
  const hasMoveInput = Math.abs(Number(input.forward) || 0) > 0.01 || Math.abs(Number(input.right) || 0) > 0.01;
  const speedNow = Math.hypot(player.vx, player.vz);
  const canAutoJump = !hasMoveInput || speedNow >= MIN_AUTO_JUMP_SPEED;
  let jumpedNow = false;
  player.prevJump = jumpHeld;
  player.prevSlide = slideHeld;
  if (player.slideCooldown > 0) player.slideCooldown = Math.max(0, player.slideCooldown - dt);

  // Jump first so the jump frame keeps all speed (auto bunny-hop). A fresh jump
  // press always works; a held jump waits for ground speed to recover first.
  if (player.onGround && jumpHeld && (freshJump || canAutoJump)) {
    if (player.sliding) endSlide(player, false);
    player.vy = JUMP_SPEED;
    player.onGround = false;
    jumpedNow = true;
    ev.jumped = true;
  }

  // Start a slide on a fresh Ctrl press while moving on the ground.
  if (freshSlide && player.onGround && !player.sliding && !jumpedNow && player.slideCooldown <= 0) {
    if (speedNow >= SLIDE_MIN_SPEED) startSlide(player, ev);
  }

  // Steer and decay a slide. Leaving the ground or running out of speed ends it.
  if (player.sliding) {
    if (!player.onGround) {
      endSlide(player, false);
    } else {
      player.slideTime += dt;
      const wishSlide = wishVector(player.yaw, input.forward, input.right, false);
      if (wishSlide.speed > 0) {
        const cur = Math.hypot(player.vx, player.vz);
        if (cur > 1e-6) {
          const k = Math.min(1, SLIDE_STEER * dt);
          let nx = (player.vx / cur) * (1 - k) + wishSlide.x * k;
          let nz = (player.vz / cur) * (1 - k) + wishSlide.z * k;
          const nl = Math.hypot(nx, nz) || 1;
          player.vx = (nx / nl) * cur;
          player.vz = (nz / nl) * cur;
        }
      }
      applySlideFriction(player, dt);
      const nowSpeed = Math.hypot(player.vx, player.vz);
      const released = !slideHeld && player.slideTime > 0.12;
      if (
        player.slideTime >= SLIDE_DURATION ||
        nowSpeed < SLIDE_END_SPEED ||
        released
      ) {
        endSlide(player, true);
      }
    }
  }

  const wish = wishVector(player.yaw, input.forward, input.right, sprintHeld && !player.sliding);
  player.sprinting = sprintHeld && !player.sliding && player.onGround && wish.mag > 0;

  if (player.onGround && !jumpedNow && !player.sliding) applyFriction(player, dt);

  if (wish.speed > 0 && !player.sliding) {
    if (player.onGround) {
      accelerate(player, wish, wish.speed, GROUND_ACCEL, dt);
    } else {
      // Quake air acceleration: projection along the wish direction is capped
      // at AIR_WISH_CAP, so turning while strafing adds sideways speed.
      accelerate(player, wish, Math.min(wish.speed, AIR_WISH_CAP), AIR_ACCEL, dt);
    }
  }

  // Lower the eye height while sliding and raise it back smoothly.
  const crouchTarget = player.sliding ? 1 : 0;
  const crouchDiff = crouchTarget - player.crouch;
  if (Math.abs(crouchDiff) > 1e-4) {
    const step = CROUCH_SPEED * dt;
    player.crouch += Math.abs(crouchDiff) <= step ? crouchDiff : Math.sign(crouchDiff) * step;
  } else {
    player.crouch = crouchTarget;
  }

  player.x += player.vx * dt;
  player.z += player.vz * dt;
  collideBlockers(player);
  clampToBounds(player);

  const hs = Math.hypot(player.vx, player.vz);
  if (hs > MAX_HORIZONTAL_SPEED) {
    const k = MAX_HORIZONTAL_SPEED / hs;
    player.vx *= k;
    player.vz *= k;
  }

  if (player.onGround) {
    const floor = floorHeightAt(player.x, player.z);
    const dy = floor - player.y;
    if (dy > 0 && dy <= STEP_HEIGHT) {
      player.y = floor;
    } else if (dy < 0 && -dy <= STEP_HEIGHT) {
      player.y = floor;
    } else if (dy < -STEP_HEIGHT) {
      player.onGround = false;
      player.vy = 0;
    }
    player.vy = 0;
  } else {
    player.vy -= GRAVITY * dt;
    if (player.vy < -MAX_VERTICAL_SPEED) player.vy = -MAX_VERTICAL_SPEED;
    player.y += player.vy * dt;
    const floor = floorHeightAt(player.x, player.z);
    if (player.y <= floor && player.vy <= 0) {
      player.y = floor;
      player.vy = 0;
      player.onGround = true;
      if (player.sliding) endSlide(player, false);
      ev.landed = true;
    }
  }
}

// Advance the player by dt seconds. Input: { forward, right, jump, sprint, slide }.
// Events: { jumped, landed, slid } booleans for this call.
export function stepPlayer(player, input, dt, events) {
  const ev = events || {};
  ev.jumped = false;
  ev.landed = false;
  ev.slid = false;
  const inp = input || {};
  let remaining = clamp(Number(dt) || 0, 0, 0.1);
  while (remaining > 1e-6) {
    const h = Math.min(remaining, MAX_SUBSTEP);
    substep(player, inp, h, ev);
    remaining -= h;
  }
  return ev;
}

export function horizontalSpeed(player) {
  return Math.hypot(player.vx, player.vz);
}
