// Lit instrument HUD: compass tape, speed/altitude tapes, artificial
// horizon, minimap, objective marker and the cockpit dashboard.
import { COURSE_RINGS, RUNWAY, WORLD } from './config.js';
import { feet, headingDegrees, knots } from './flight.js';
import { project } from './render.js';
import { terrainHeight } from './world.js';

const PANEL = 'rgba(10,22,38,0.72)';
const INK = '#eaf6ff';
const AMBER = '#ffb52e';
const CYAN = '#5ed8f5';

export function drawHud(ctx, state, cam, width, height) {
  const plane = state.plane;
  drawCompassTape(ctx, plane, width);
  drawObjectivePanel(ctx, state, width);
  if (state.view !== 'cockpit') {
    drawTape(ctx, 16, height * 0.24, height * 0.42, knots(plane.speed), 20, 'KT', 'SPEED');
    drawTape(ctx, width - 76, height * 0.24, height * 0.42, feet(plane.y), 200, 'FT', 'ALT');
    drawHorizonGauge(ctx, plane, width - 132, height - 80, 44);
    drawThrottleBoost(ctx, plane, width - 68, height - 138, 50, 122);
  }
  drawMinimap(ctx, state, 16, height - 138, 168, 122);
  drawReticleAndMarker(ctx, state, cam, width, height);
  drawWarnings(ctx, state, width, height);
  if (state.message && state.time < state.messageUntil) {
    drawCentreMessage(ctx, state.message, width, height);
  }
}

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,240,0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawCompassTape(ctx, plane, width) {
  const w = Math.min(460, width * 0.42), x = width / 2 - w / 2, y = 12, h = 38;
  panel(ctx, x, y, w, h, 10);
  const deg = headingDegrees(plane.heading);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 8); ctx.clip();
  ctx.textAlign = 'center';
  const snapped = Math.round(deg / 15) * 15;
  for (let d = -60; d <= 60; d += 15) {
    const value = ((snapped + d) % 360 + 360) % 360;
    const tx = width / 2 + ((snapped + d - deg) / 60) * (w / 2 - 14);
    const label = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' }[value];
    ctx.fillStyle = label ? AMBER : 'rgba(234,246,255,0.75)';
    ctx.font = `800 ${label ? 17 : 12}px system-ui, sans-serif`;
    ctx.fillText(label || String(value).padStart(3, '0'), tx, y + 25);
    ctx.fillRect(tx - 1, y + 29, 2, 6);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, y + h + 1);
  ctx.lineTo(width / 2 + 8, y + h + 1);
  ctx.lineTo(width / 2, y + h + 11);
  ctx.closePath();
  ctx.fillStyle = AMBER; ctx.fill();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.fillText(`${String(deg).padStart(3, '0')}°`, width / 2, y + h + 28);
}

function drawObjectivePanel(ctx, state, width) {
  const w = 252;
  panel(ctx, 16, 12, w, 74, 12);
  ctx.textAlign = 'left';
  ctx.fillStyle = AMBER;
  ctx.font = '900 19px system-ui, sans-serif';
  const objective = state.nextRing < COURSE_RINGS.length
    ? `◎ RING ${state.nextRing + 1} / ${COURSE_RINGS.length}`
    : '🛬 LAND ON THE RUNWAY';
  ctx.fillText(objective, 30, 40);
  ctx.fillStyle = INK;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score.toLocaleString('en-US')}`, 30, 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = CYAN;
  ctx.fillText(formatTime(state.elapsed), 16 + w - 14, 66);
  void width;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawTape(ctx, x, y, h, value, step, unit, label) {
  const w = 60;
  panel(ctx, x, y, w, h, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 2, y + 2, w - 4, h - 4, 8); ctx.clip();
  ctx.textAlign = 'center';
  const pxPerUnit = h / (step * 6);
  const base = Math.round(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) * pxPerUnit;
    ctx.fillStyle = 'rgba(234,246,255,0.8)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(String(v), x + w / 2, ty + 4);
    ctx.fillRect(x + 5, ty - 1, 9, 2);
    ctx.fillRect(x + w - 14, ty - 1, 9, 2);
  }
  ctx.restore();
  // Current value readout in the middle.
  ctx.beginPath();
  ctx.roundRect(x - 3, y + h / 2 - 17, w + 6, 34, 8);
  ctx.fillStyle = '#0d2c46'; ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(value), x + w / 2, y + h / 2 + 7);
  ctx.fillStyle = AMBER;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(`${label} ${unit}`, x + w / 2, y - 7);
}

export function drawHorizonGauge(ctx, plane, cx, cy, r) {
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.5;
  ctx.fillStyle = '#3d7dc4';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-r * 1.6, pitchPx - 1.4, r * 3.2, 2.8);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  for (const off of [-0.5, 0.5]) {
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, pitchPx + off * r);
    ctx.lineTo(r * 0.34, pitchPx + off * r);
    ctx.stroke();
  }
  ctx.restore();
  // Fixed aircraft symbol + bezel.
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.14);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(10,22,38,0.9)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(120,200,240,0.5)'; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawThrottleBoost(ctx, plane, x, y, w, h) {
  panel(ctx, x, y, w, h, 10);
  const bar = (bx, frac, color, label) => {
    const bh = h - 44;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(bx, y + 12, 11, bh, 5); ctx.fill();
    ctx.fillStyle = color;
    const fh = Math.max(0, Math.min(1, frac)) * bh;
    ctx.beginPath(); ctx.roundRect(bx, y + 12 + bh - fh, 11, fh, 5); ctx.fill();
    ctx.fillStyle = INK;
    ctx.font = '800 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, bx + 5.5, y + h - 8);
  };
  bar(x + 7, plane.throttle, '#38e06c', 'THR');
  bar(x + 30, plane.boost, plane.boosting ? '#ffd23e' : CYAN, 'BST');
}

let minimapCache = null;
function minimapBase(w, h) {
  if (minimapCache && minimapCache.w === w && minimapCache.h === h) return minimapCache.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d');
  const cell = 4;
  for (let px = 0; px < w; px += cell) {
    for (let py = 0; py < h; py += cell) {
      const wx = WORLD.minX + (px / w) * (WORLD.maxX - WORLD.minX);
      const wz = WORLD.minZ + (py / h) * (WORLD.maxZ - WORLD.minZ);
      const heightAt = terrainHeight(wx, wz);
      g.fillStyle = heightAt < 13 ? '#14507a'
        : heightAt < 24 ? '#e6c98a'
        : heightAt < 200 ? '#3f8f52' : '#8b7a63';
      g.fillRect(px, py, cell, cell);
    }
  }
  minimapCache = { w, h, canvas };
  return canvas;
}

function mapPoint(x, z, mx, my, w, h) {
  return {
    x: mx + ((x - WORLD.minX) / (WORLD.maxX - WORLD.minX)) * w,
    y: my + ((z - WORLD.minZ) / (WORLD.maxZ - WORLD.minZ)) * h,
  };
}

function drawMinimap(ctx, state, x, y, w, h) {
  panel(ctx, x - 5, y - 5, w + 10, h + 10, 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.clip();
  ctx.drawImage(minimapBase(w, h), x, y);
  // Course line + rings.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  COURSE_RINGS.forEach((ring, i) => {
    const p = mapPoint(ring.x, ring.z, x, y, w, h);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  const rp = mapPoint(RUNWAY.x, RUNWAY.z, x, y, w, h);
  ctx.lineTo(rp.x, rp.y);
  ctx.stroke();
  ctx.setLineDash([]);
  COURSE_RINGS.forEach((ring, i) => {
    const p = mapPoint(ring.x, ring.z, x, y, w, h);
    ctx.beginPath(); ctx.arc(p.x, p.y, i === state.nextRing ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = i < state.nextRing ? '#38e06c' : i === state.nextRing ? AMBER : CYAN;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  });
  // Runway tick.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(rp.x - 2, rp.y - 8, 4, 16);
  // Plane arrow.
  const pp = mapPoint(state.plane.x, state.plane.z, x, y, w, h);
  ctx.save();
  ctx.translate(pp.x, pp.y);
  ctx.rotate(state.plane.heading);
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3.4); ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = '#b5533c'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = INK;
  ctx.font = '800 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('N ↑  ARCHIPELAGO', x + 2, y - 10);
}

function drawReticleAndMarker(ctx, state, cam, width, height) {
  const cx = width / 2, cy = height / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(cx, cy, 15, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 19, cy);
  ctx.moveTo(cx + 19, cy); ctx.lineTo(cx + 30, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 19);
  ctx.moveTo(cx, cy + 19); ctx.lineTo(cx, cy + 30);
  ctx.stroke();
  // Objective diamond, clamped to the screen edge when off-view.
  const target = state.nextRing < COURSE_RINGS.length
    ? COURSE_RINGS[state.nextRing]
    : { x: RUNWAY.x, y: RUNWAY.y + 30, z: RUNWAY.z };
  const dist = Math.round(Math.hypot(
    target.x - state.plane.x, target.y - state.plane.y, target.z - state.plane.z));
  const p = project(cam, target);
  let mx, my, offscreen = false;
  if (p && p.x > 40 && p.x < width - 40 && p.y > 60 && p.y < height - 40) {
    mx = p.x; my = p.y;
  } else {
    offscreen = true;
    const dx = p ? p.x - cx : Math.sin(state.plane.heading) * -400;
    const dy = p ? p.y - cy : -200;
    const scale = Math.min((width / 2 - 70) / Math.max(1, Math.abs(dx)),
      (height / 2 - 80) / Math.max(1, Math.abs(dy)));
    mx = cx + dx * Math.min(1, scale);
    my = cy + dy * Math.min(1, scale);
  }
  const s = 13 + Math.sin(state.time * 5) * 2.4;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3.4;
  ctx.shadowColor = '#ff9d1c'; ctx.shadowBlur = 12;
  ctx.strokeRect(-s / 1.4, -s / 1.4, s * 1.42, s * 1.42);
  ctx.restore();
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff3c4';
  ctx.strokeStyle = 'rgba(60,35,0,0.8)';
  ctx.lineWidth = 3.4;
  const label = `${dist} m${offscreen ? ' ▸' : ''}`;
  ctx.strokeText(label, mx, my + 34);
  ctx.fillText(label, mx, my + 34);
}

function drawWarnings(ctx, state, width, height) {
  const plane = state.plane;
  const warnings = [];
  if (plane.stalled) warnings.push(['⚠ STALL — NOSE DOWN, ADD POWER', '#ff5252']);
  const ground = Math.max(0, terrainHeight(plane.x, plane.z));
  if (!plane.grounded && plane.y - ground < 65 && plane.verticalSpeed < -9) {
    warnings.push(['⚠ TERRAIN — PULL UP', '#ffb52e']);
  }
  if (state.nextRing >= COURSE_RINGS.length && state.phase === 'flying') {
    warnings.push(['GEAR DOWN — LINE UP WITH THE STRIP', '#7dff9a']);
  }
  ctx.textAlign = 'center';
  warnings.forEach(([text, color], i) => {
    const y = 114 + i * 30;
    ctx.font = '900 19px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 34;
    panel(ctx, width / 2 - w / 2, y - 22, w, 30, 9);
    ctx.fillStyle = color;
    ctx.fillText(text, width / 2, y);
  });
  void height;
}

function drawCentreMessage(ctx, text, width, height) {
  ctx.textAlign = 'center';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(60,35,0,0.85)';
  ctx.lineWidth = 6;
  ctx.strokeText(text, width / 2, height * 0.3);
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(text, width / 2, height * 0.3);
}

// Cockpit view: dashboard with lit gauges, yoke and windshield pillars.
export function drawCockpit(ctx, state, width, height) {
  const plane = state.plane;
  const dashY = height * 0.72;
  // Windshield pillars.
  ctx.fillStyle = 'rgba(16,24,36,0.92)';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side < 0 ? 0 : width, 0);
    ctx.lineTo(side < 0 ? width * 0.075 : width * 0.925, 0);
    ctx.lineTo(side < 0 ? width * 0.16 : width * 0.84, dashY + 30);
    ctx.lineTo(side < 0 ? 0 : width, dashY + 46);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillRect(0, 0, width, height * 0.035);
  // Dashboard body.
  const grad = ctx.createLinearGradient(0, dashY, 0, height);
  grad.addColorStop(0, '#26344a');
  grad.addColorStop(0.14, '#182234');
  grad.addColorStop(1, '#0c1420');
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, dashY + 26);
  ctx.quadraticCurveTo(width / 2, dashY - 44, width, dashY + 26);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fillStyle = grad; ctx.fill();
  ctx.strokeStyle = 'rgba(255,181,46,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, dashY + 26);
  ctx.quadraticCurveTo(width / 2, dashY - 44, width, dashY + 26);
  ctx.stroke();
  // Gauge cluster.
  const gy = dashY + height * 0.108;
  const r = Math.min(45, height * 0.094);
  drawHorizonGauge(ctx, plane, width / 2, gy, r);
  drawRoundGauge(ctx, width / 2 - r * 2.7, gy, r * 0.88, knots(plane.speed) / 240,
    String(knots(plane.speed)), 'KNOTS', CYAN);
  drawRoundGauge(ctx, width / 2 + r * 2.7, gy, r * 0.88, (feet(plane.y) % 1000) / 1000,
    String(feet(plane.y)), 'FEET', '#7dff9a');
  drawRoundGauge(ctx, width / 2 - r * 5.1, gy, r * 0.8, headingDegrees(plane.heading) / 360,
    `${String(headingDegrees(plane.heading)).padStart(3, '0')}°`, 'HEADING', AMBER);
  drawRoundGauge(ctx, width / 2 + r * 5.1, gy, r * 0.8, plane.throttle,
    `${Math.round(plane.throttle * 100)}%`, 'THROTTLE', '#ff9d5c');
  // Warning lamps.
  const lamps = [
    ['STALL', plane.stalled, '#ff5252'],
    ['BOOST', plane.boosting, '#ffd23e'],
    ['GEAR', state.nextRing >= COURSE_RINGS.length, '#7dff9a'],
  ];
  lamps.forEach(([label, on, color], i) => {
    const x = width - 92;
    const lampY = dashY + 18 + i * 32;
    ctx.beginPath(); ctx.roundRect(x - 38, lampY, 76, 24, 7);
    ctx.fillStyle = on ? color : 'rgba(255,255,255,0.1)';
    ctx.fill();
    ctx.fillStyle = on ? '#14202e' : 'rgba(234,246,255,0.45)';
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, lampY + 17);
  });
  // Yoke, tilting with roll.
  ctx.save();
  ctx.translate(width / 2, height + 14);
  ctx.rotate(plane.roll * 0.7);
  ctx.strokeStyle = '#0a0f16';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(-86, -34); ctx.quadraticCurveTo(0, -58, 86, -34);
  ctx.stroke();
  ctx.strokeStyle = '#31435e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-86, -34); ctx.quadraticCurveTo(0, -58, 86, -34);
  ctx.stroke();
  ctx.fillStyle = '#f2762e';
  ctx.beginPath(); ctx.arc(0, -44, 13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawRoundGauge(ctx, cx, cy, r, frac, value, label, color) {
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#0a1626'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,240,0.55)'; ctx.lineWidth = 2.4; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = 'rgba(234,246,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    ctx.lineTo(cx + Math.cos(a) * r * 0.93, cy + Math.sin(a) * r * 0.93);
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * r * 0.78, cy + Math.sin(needle) * r * 0.78);
  ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#eaf6ff'; ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(r * 0.42)}px system-ui, sans-serif`;
  ctx.fillText(value, cx, cy + r * 0.62);
  ctx.fillStyle = color;
  ctx.font = `800 ${Math.round(r * 0.26)}px system-ui, sans-serif`;
  ctx.fillText(label, cx, cy - r * 0.42);
}
