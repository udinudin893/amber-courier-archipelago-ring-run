// Flight model: arcade physics, ring detection, landing and crash rules.
import { COURSE_RINGS, RUNWAY, START, TUNING, WORLD } from './config.js';
import { groundHeight, onRunway } from './world.js';

export function createFlight() {
  return {
    x: START.x, y: START.y, z: START.z,
    heading: START.heading, pitch: 0, roll: 0,
    speed: START.speed, throttle: 0.62, boost: 1, boosting: false,
    verticalSpeed: 0, stalled: false, grounded: false,
  };
}

export function headingVector(heading, pitch) {
  const cp = Math.cos(pitch);
  return { x: Math.sin(heading) * cp, y: Math.sin(pitch), z: -Math.cos(heading) * cp };
}

export function ringNormal(index) {
  const ring = COURSE_RINGS[index];
  const prev = index === 0 ? START : COURSE_RINGS[index - 1];
  const dx = ring.x - prev.x, dz = ring.z - prev.z;
  const len = Math.hypot(dx, dz) || 1;
  return { x: dx / len, z: dz / len };
}

// control: { pitchInput, rollInput, yawInput, throttleDelta, boostHeld }
export function updateFlight(plane, control, dt) {
  const targetRoll = control.rollInput * TUNING.maxRoll;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4);
  const targetPitch = control.pitchInput * TUNING.maxPitch;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 2.6);
  plane.heading += (Math.sin(plane.roll) * TUNING.turnRate + control.yawInput * 0.45) * dt;
  plane.throttle = clamp(plane.throttle + control.throttleDelta * dt, 0, 1);

  plane.boosting = control.boostHeld && plane.boost > 0.02;
  if (plane.boosting) plane.boost = Math.max(0, plane.boost - dt / TUNING.boostSeconds);
  else plane.boost = Math.min(1, plane.boost + dt * TUNING.boostRecharge);

  const targetSpeed = plane.boosting
    ? TUNING.boostSpeed
    : TUNING.minSpeed + plane.throttle * (TUNING.cruiseSpeed - TUNING.minSpeed)
      - Math.sin(plane.pitch) * 26;
  plane.speed += (targetSpeed - plane.speed) * Math.min(1, dt * 0.55);

  plane.stalled = plane.speed < TUNING.stallSpeed && !plane.grounded;
  if (plane.stalled) plane.pitch = Math.max(-0.42, plane.pitch - dt * 0.5);

  const fwd = headingVector(plane.heading, plane.pitch);
  const sink = plane.stalled ? 15 : Math.abs(Math.sin(plane.roll)) * 3.2;
  plane.x += fwd.x * plane.speed * dt;
  plane.z += fwd.z * plane.speed * dt;
  plane.verticalSpeed = fwd.y * plane.speed - sink;
  plane.y += plane.verticalSpeed * dt;
  if (plane.y > WORLD.ceiling) { plane.y = WORLD.ceiling; plane.pitch = Math.min(plane.pitch, 0); }
  plane.x = clamp(plane.x, WORLD.minX - 500, WORLD.maxX + 500);
  plane.z = clamp(plane.z, WORLD.minZ - 500, WORLD.maxZ + 500);
}

// Returns 'ring' | 'near-miss' | null for the active ring crossing.
export function checkRingPass(plane, prev, index) {
  if (index >= COURSE_RINGS.length) return null;
  const ring = COURSE_RINGS[index];
  const n = ringNormal(index);
  const before = (prev.x - ring.x) * n.x + (prev.z - ring.z) * n.z;
  const after = (plane.x - ring.x) * n.x + (plane.z - ring.z) * n.z;
  if (before === 0 || Math.sign(before) === Math.sign(after)) return null;
  const t = before / (before - after);
  const cx = prev.x + (plane.x - prev.x) * t;
  const cy = prev.y + (plane.y - prev.y) * t;
  const cz = prev.z + (plane.z - prev.z) * t;
  const dist = Math.hypot(cx - ring.x, cy - ring.y, cz - ring.z);
  if (dist <= ring.r) return { result: 'ring', centreOffset: dist / ring.r };
  if (dist <= ring.r * 1.7) return { result: 'near-miss', centreOffset: dist / ring.r };
  return null;
}

// Returns null while airborne, else { landed, reason, quality }.
export function checkTouchdown(plane) {
  const ground = groundHeight(plane.x, plane.z);
  const clearance = plane.y - ground;
  if (clearance > 7) return null;
  if (onRunway(plane.x, plane.z, 6) && Math.abs(plane.y - RUNWAY.y) < 14) {
    const align = Math.abs(angleDiff(plane.heading, RUNWAY.heading));
    const alignBack = Math.abs(angleDiff(plane.heading, RUNWAY.heading + Math.PI));
    const aligned = Math.min(align, alignBack) < 0.38;
    if (!aligned) return { landed: false, reason: 'You touched down across the runway.' };
    if (Math.abs(plane.roll) > 0.38) return { landed: false, reason: 'A wingtip caught the tarmac.' };
    if (plane.pitch < -0.24) return { landed: false, reason: 'Nose-first arrival. The courier is bent.' };
    if (plane.speed > 82) return { landed: false, reason: 'Far too fast — the runway ran out.' };
    if (plane.verticalSpeed < -26) return { landed: false, reason: 'That descent was a controlled crash.' };
    const quality = Math.max(0, 1
      - Math.abs(plane.verticalSpeed) / 30
      - Math.abs(plane.x - RUNWAY.x) / 90
      - Math.max(0, plane.speed - 52) / 90);
    return { landed: true, reason: 'Touchdown!', quality };
  }
  if (ground <= 1) return { landed: false, reason: 'You ditched in the sea. The parcel is soggy.' };
  return { landed: false, reason: 'You flew into the island. The parcel is confetti.' };
}

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const knots = (speed) => Math.round(speed * 1.94);
export const feet = (y) => Math.round(y * 3.28);
export const headingDegrees = (heading) =>
  Math.round(((heading * 180 / Math.PI) % 360 + 360) % 360);
