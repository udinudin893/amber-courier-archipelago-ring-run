// Chase-camera 3D renderer on Canvas 2D: sky, low-poly archipelago, rings,
// runway, props and the courier plane itself. No libraries, no assets.
import { COURSE_RINGS, RUNWAY, SUN } from './config.js';
import { headingVector, ringNormal } from './flight.js';
import { buildProps, buildTerrainMesh, groundHeight } from './world.js';

export function makeCamera(plane, view, width, height) {
  const fwd = headingVector(plane.heading, plane.pitch);
  let right = normalize(cross(fwd, { x: 0, y: 1, z: 0 }));
  let up = cross(right, fwd);
  const cr = Math.cos(plane.roll), sr = Math.sin(plane.roll);
  const rolledRight = add(scale(right, cr), scale(up, -sr));
  const rolledUp = add(scale(right, sr), scale(up, cr));
  right = rolledRight; up = rolledUp;
  const pos = view === 'cockpit'
    ? add(add(plane, scale(fwd, 5)), scale(up, 3.2))
    : add(add(plane, scale(fwd, -52)), scale(up, 15));
  return { pos, fwd, right, up, focal: height * 1.08, width, height };
}

export function project(cam, p) {
  const d = { x: p.x - cam.pos.x, y: p.y - cam.pos.y, z: p.z - cam.pos.z };
  const cz = dot(d, cam.fwd);
  if (cz < 4) return null;
  return {
    x: cam.width / 2 + (dot(d, cam.right) * cam.focal) / cz,
    y: cam.height / 2 - (dot(d, cam.up) * cam.focal) / cz,
    depth: cz,
  };
}

function cameraSpace(cam, p) {
  const d = { x: p.x - cam.pos.x, y: p.y - cam.pos.y, z: p.z - cam.pos.z };
  return { x: dot(d, cam.right), y: dot(d, cam.up), z: dot(d, cam.fwd) };
}

function drawPolygon3D(ctx, cam, points, fill, stroke) {
  // Clip against the near plane in camera space, then project.
  let poly = points.map((p) => cameraSpace(cam, p));
  const clipped = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if (a.z >= 6) clipped.push(a);
    if ((a.z >= 6) !== (b.z >= 6)) {
      const t = (6 - a.z) / (b.z - a.z);
      clipped.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: 6 });
    }
  }
  poly = clipped;
  if (poly.length < 3) return false;
  ctx.beginPath();
  poly.forEach((p, i) => {
    const sx = cam.width / 2 + (p.x * cam.focal) / p.z;
    const sy = cam.height / 2 - (p.y * cam.focal) / p.z;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
  return true;
}

export function drawWorld(ctx, state, width, height) {
  const cam = makeCamera(state.plane, state.view, width, height);
  drawSky(ctx, cam, state);
  drawTerrain(ctx, cam);
  drawRunway(ctx, cam, state.time);
  drawProps(ctx, cam, state.time);
  drawRings(ctx, cam, state);
  drawPlaneShadow(ctx, cam, state.plane);
  if (state.view === 'chase') drawPlane(ctx, state, width, height);
  return cam;
}

function drawSky(ctx, cam, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, cam.height);
  grad.addColorStop(0, '#2b4a8f');
  grad.addColorStop(0.34, '#5f8fd0');
  grad.addColorStop(0.58, '#f2b879');
  grad.addColorStop(0.72, '#ffd9a0');
  grad.addColorStop(1, '#f7c489');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cam.width, cam.height);
  // Sun disc + glow in its true direction.
  const sunDir = {
    x: Math.sin(SUN.azimuth) * Math.cos(SUN.elevation),
    y: Math.sin(SUN.elevation),
    z: -Math.cos(SUN.azimuth) * Math.cos(SUN.elevation),
  };
  const ahead = dot(sunDir, cam.fwd);
  if (ahead > 0.05) {
    const sx = cam.width / 2 + (dot(sunDir, cam.right) * cam.focal) / ahead;
    const sy = cam.height / 2 - (dot(sunDir, cam.up) * cam.focal) / ahead;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, cam.height * 0.55);
    glow.addColorStop(0, 'rgba(255,244,200,0.95)');
    glow.addColorStop(0.12, 'rgba(255,205,120,0.55)');
    glow.addColorStop(1, 'rgba(255,180,100,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, cam.width, cam.height);
    ctx.beginPath();
    ctx.arc(sx, sy, cam.height * 0.045, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3c4';
    ctx.fill();
  }
  // Distant mountain silhouettes on the horizon ring.
  ctx.fillStyle = 'rgba(84,92,140,0.45)';
  ctx.beginPath();
  const horizonY = cam.height * 0.62 + state.plane.pitch * cam.height * 0.5;
  ctx.moveTo(0, horizonY);
  for (let x = 0; x <= cam.width; x += 32) {
    const a = state.plane.heading + (x / cam.width - 0.5) * 1.9;
    const peak = Math.max(0, Math.sin(a * 7.3) * 0.6 + Math.sin(a * 13.7 + 2) * 0.4);
    ctx.lineTo(x, horizonY - peak * cam.height * 0.16);
  }
  ctx.lineTo(cam.width, horizonY);
  ctx.closePath();
  ctx.fill();
}

const FOG = [250, 196, 145];

function drawTerrain(ctx, cam) {
  const quads = buildTerrainMesh();
  const visible = [];
  for (const quad of quads) {
    const dx = quad.cx - cam.pos.x, dz = quad.cz - cam.pos.z;
    const dist2 = dx * dx + dz * dz;
    if (dist2 > 4400 * 4400) continue;
    const centreDepth = (quad.cx - cam.pos.x) * cam.fwd.x
      + (quad.cz - cam.pos.z) * cam.fwd.z;
    if (centreDepth < -320) continue;
    visible.push({ quad, dist: Math.sqrt(dist2) });
  }
  visible.sort((a, b) => b.dist - a.dist);
  for (const { quad, dist } of visible) {
    const fog = Math.min(0.78, 1 - Math.exp(-dist / 3600));
    const [r, g, b] = quad.color.map((v, i) => Math.round(v + (FOG[i] - v) * fog));
    drawPolygon3D(ctx, cam, quad.pts, `rgb(${r},${g},${b})`);
  }
}

function drawRunway(ctx, cam, time) {
  const { x, z, y, length, width } = RUNWAY;
  const hw = width / 2, hl = length / 2;
  const quad = (x0, z0, x1, z1, yy) => [
    { x: x0, y: yy, z: z0 }, { x: x1, y: yy, z: z0 },
    { x: x1, y: yy, z: z1 }, { x: x0, y: yy, z: z1 },
  ];
  drawPolygon3D(ctx, cam, quad(x - hw - 26, z - hl - 30, x + hw + 26, z + hl + 30, y + 0.4), '#8a9a5b');
  drawPolygon3D(ctx, cam, quad(x - hw, z - hl, x + hw, z + hl, y + 1), '#33383f');
  drawPolygon3D(ctx, cam, quad(x - hw, z - hl, x - hw + 3, z + hl, y + 1.4), '#f5f2e8');
  drawPolygon3D(ctx, cam, quad(x + hw - 3, z - hl, x + hw, z + hl, y + 1.4), '#f5f2e8');
  // Threshold piano keys + centreline dashes.
  for (let i = -2; i <= 2; i++) {
    drawPolygon3D(ctx, cam, quad(x + i * 11 - 3, z + hl - 52, x + i * 11 + 3, z + hl - 8, y + 1.5), '#ffffff');
    drawPolygon3D(ctx, cam, quad(x + i * 11 - 3, z - hl + 8, x + i * 11 + 3, z - hl + 52, y + 1.5), '#ffffff');
  }
  for (let dz = -hl + 90; dz < hl - 70; dz += 76) {
    drawPolygon3D(ctx, cam, quad(x - 2.2, z + dz, x + 2.2, z + dz + 38, y + 1.5), '#ffe9a8');
  }
  // Edge lights, gently pulsing.
  const pulse = 0.65 + 0.35 * Math.sin(time * 3);
  for (let dz = -hl; dz <= hl; dz += 65) {
    for (const side of [-1, 1]) {
      const p = project(cam, { x: x + side * (hw + 7), y: y + 3, z: z + dz });
      if (!p || p.depth > 3200) continue;
      const r = Math.max(1.4, Math.min(6, (cam.focal * 2.4) / p.depth));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,196,64,${pulse})`;
      ctx.fill();
    }
  }
  // Terminal, hangar and houses beside the strip.
  drawBox(ctx, cam, x + 150, y, z + 120, 110, 34, 70, '#e8dcc4', '#b5533c');
  drawBox(ctx, cam, x + 165, y, z - 60, 90, 46, 120, '#7d94a6', '#4d6474');
  drawBox(ctx, cam, x - 170, y, z + 190, 56, 26, 48, '#f2e3c2', '#c96f4a');
  drawBox(ctx, cam, x - 185, y, z + 40, 48, 22, 42, '#e5d3ae', '#a85b3f');
  drawBox(ctx, cam, x + 210, y, z + 300, 44, 20, 40, '#efe0bd', '#b5533c');
}

function drawBox(ctx, cam, x, baseY, z, w, h, d, wall, roof) {
  const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
  const top = baseY + h;
  drawPolygon3D(ctx, cam, [
    { x: x0, y: baseY, z: z1 }, { x: x1, y: baseY, z: z1 },
    { x: x1, y: top, z: z1 }, { x: x0, y: top, z: z1 },
  ], shade(wall, 0.92));
  drawPolygon3D(ctx, cam, [
    { x: x1, y: baseY, z: z0 }, { x: x1, y: baseY, z: z1 },
    { x: x1, y: top, z: z1 }, { x: x1, y: top, z: z0 },
  ], shade(wall, 0.72));
  drawPolygon3D(ctx, cam, [
    { x: x0 - 4, y: top, z: z0 - 4 }, { x: x1 + 4, y: top, z: z0 - 4 },
    { x: x1 + 4, y: top + h * 0.32, z }, { x: x0 - 4, y: top + h * 0.32, z },
  ], roof);
  drawPolygon3D(ctx, cam, [
    { x: x0 - 4, y: top, z: z1 + 4 }, { x: x1 + 4, y: top, z: z1 + 4 },
    { x: x1 + 4, y: top + h * 0.32, z }, { x: x0 - 4, y: top + h * 0.32, z },
  ], shade(roof, 0.85));
}

function drawProps(ctx, cam, time) {
  const props = buildProps();
  // Clouds first (they sit above everything else in the sky).
  const clouds = props.clouds
    .map((c) => ({ c, p: project(cam, { x: c.x + ((time * c.drift) % 400), y: c.y, z: c.z }) }))
    .filter((e) => e.p && e.p.depth < 5200)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of clouds) {
    const w = (cam.focal * c.s) / p.depth;
    if (w < 8) continue;
    ctx.fillStyle = 'rgba(255,238,222,0.82)';
    for (const [ox, oy, s] of [[-0.42, 0.08, 0.55], [-0.15, -0.1, 0.8], [0.18, -0.14, 0.9], [0.45, 0.06, 0.6], [0, 0.12, 0.95]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * w, p.y + oy * w * 0.4, w * s * 0.5, w * s * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(244,178,140,0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.12, w * 0.46, w * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pine trees, sailboats and the lighthouse, far to near.
  const items = [];
  for (const tree of props.trees) {
    const p = project(cam, tree);
    if (p && p.depth < 2700) items.push({ kind: 'tree', p, tree });
  }
  for (const boat of props.boats) {
    const p = project(cam, { x: boat.x, y: 4, z: boat.z });
    if (p && p.depth < 3400) items.push({ kind: 'boat', p, boat });
  }
  const lh = props.lighthouse;
  const lhP = project(cam, lh);
  if (lhP && lhP.depth < 4200) items.push({ kind: 'lighthouse', p: lhP, lh });
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const item of items) {
    if (item.kind === 'tree') drawPine(ctx, cam, item.p, item.tree);
    else if (item.kind === 'boat') drawBoat(ctx, cam, item.p, time);
    else drawLighthouse(ctx, cam, item.p, item.lh, time);
  }
  drawBirds(ctx, cam, time);
}

function drawPine(ctx, cam, p, tree) {
  const h = Math.min(64, (cam.focal * 30 * tree.s) / p.depth);
  if (h < 3) return;
  const w = h * 0.42;
  ctx.fillStyle = tree.tone > 0.5 ? '#1e6b3c' : '#175c34';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h);
  ctx.lineTo(p.x + w / 2, p.y - h * 0.32);
  ctx.lineTo(p.x + w * 0.3, p.y - h * 0.32);
  ctx.lineTo(p.x + w * 0.62, p.y);
  ctx.lineTo(p.x - w * 0.62, p.y);
  ctx.lineTo(p.x - w * 0.3, p.y - h * 0.32);
  ctx.lineTo(p.x - w / 2, p.y - h * 0.32);
  ctx.closePath();
  ctx.fill();
}

function drawBoat(ctx, cam, p, time) {
  const s = Math.min(52, (cam.focal * 34) / p.depth);
  if (s < 4) return;
  const bob = Math.sin(time * 1.4 + p.x) * s * 0.04;
  ctx.fillStyle = '#8a4b32';
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.55, p.y + bob);
  ctx.lineTo(p.x + s * 0.55, p.y + bob);
  ctx.lineTo(p.x + s * 0.36, p.y + s * 0.22 + bob);
  ctx.lineTo(p.x - s * 0.36, p.y + s * 0.22 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - s * 1.05 + bob);
  ctx.lineTo(p.x, p.y + bob);
  ctx.lineTo(p.x + s * 0.48, p.y + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3d9b0';
  ctx.beginPath();
  ctx.moveTo(p.x - s * 0.06, p.y - s * 0.92 + bob);
  ctx.lineTo(p.x - s * 0.06, p.y + bob);
  ctx.lineTo(p.x - s * 0.4, p.y + bob);
  ctx.closePath(); ctx.fill();
}

function drawLighthouse(ctx, cam, p, lh, time) {
  const top = project(cam, { x: lh.x, y: lh.y + 95, z: lh.z });
  if (!top) return;
  const wBase = Math.max(2, (cam.focal * 15) / p.depth);
  const wTop = wBase * 0.62;
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    const y0 = p.y + (top.y - p.y) * t0, y1 = p.y + (top.y - p.y) * t1;
    const wa = wBase + (wTop - wBase) * t0, wb = wBase + (wTop - wBase) * t1;
    ctx.fillStyle = i % 2 ? '#d64541' : '#fdf6ec';
    ctx.beginPath();
    ctx.moveTo(p.x - wa, y0); ctx.lineTo(p.x + wa, y0);
    ctx.lineTo(p.x + wb, y1); ctx.lineTo(p.x - wb, y1);
    ctx.closePath(); ctx.fill();
  }
  const glow = 0.55 + 0.45 * Math.sin(time * 2.2);
  ctx.beginPath();
  ctx.arc(top.x, top.y - wTop * 0.7, Math.max(2.5, wTop * 0.85), 0, Math.PI * 2);
  ctx.fillStyle = `rgba(255,224,130,${glow})`;
  ctx.fill();
}

function drawBirds(ctx, cam, time) {
  ctx.strokeStyle = 'rgba(38,44,66,0.8)';
  ctx.lineWidth = Math.max(1.2, cam.height / 360);
  for (let i = 0; i < 7; i++) {
    const a = time * 0.07 + i * 0.9;
    const pos = {
      x: 650 + Math.cos(a) * (300 + i * 46),
      y: 430 + Math.sin(time * 0.6 + i) * 22,
      z: 150 + Math.sin(a) * (300 + i * 46),
    };
    const p = project(cam, pos);
    if (!p || p.depth > 2600) continue;
    const s = Math.max(3, Math.min(17, (cam.focal * 9) / p.depth));
    const flap = Math.sin(time * 7 + i * 1.7) * s * 0.45;
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y + flap);
    ctx.quadraticCurveTo(p.x - s * 0.4, p.y - s * 0.3, p.x, p.y);
    ctx.quadraticCurveTo(p.x + s * 0.4, p.y - s * 0.3, p.x + s, p.y + flap);
    ctx.stroke();
  }
}

function drawRings(ctx, cam, state) {
  const order = COURSE_RINGS
    .map((ring, index) => {
      const p = project(cam, ring);
      return { ring, index, depth: p ? p.depth : -1 };
    })
    .filter((e) => e.depth > 0 && e.index <= state.nextRing + 2)
    .sort((a, b) => b.depth - a.depth);
  for (const { ring, index, depth } of order) {
    const n = ringNormal(index);
    const right = { x: -n.z, z: n.x };
    const points = [];
    for (let i = 0; i <= 44; i++) {
      const a = (i / 44) * Math.PI * 2;
      points.push({
        x: ring.x + right.x * Math.cos(a) * ring.r,
        y: ring.y + Math.sin(a) * ring.r,
        z: ring.z + right.z * Math.cos(a) * ring.r,
      });
    }
    const isActive = index === state.nextRing;
    const isDone = index < state.nextRing;
    const pulse = isActive ? 0.78 + 0.22 * Math.sin(state.time * 4.5) : 1;
    // Translucent disc so the gate reads at thumbnail size.
    ctx.save();
    if (isActive) { ctx.shadowColor = '#ffb52e'; ctx.shadowBlur = 26; }
    drawPolygon3D(ctx, cam, points.slice(0, -1),
      isActive ? 'rgba(255,181,46,0.13)' : isDone ? 'rgba(74,222,128,0.05)' : 'rgba(64,200,235,0.06)');
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    let started = false;
    for (const point of points) {
      const p = project(cam, point);
      if (!p) { started = false; continue; }
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.lineWidth = Math.max(2, Math.min(30, (cam.focal * (isActive ? 8.5 : 5)) / depth)) * pulse;
    ctx.strokeStyle = isActive ? '#ffb52e' : isDone ? 'rgba(74,222,128,0.55)' : 'rgba(94,216,245,0.8)';
    if (isActive) { ctx.shadowColor = '#ff9d1c'; ctx.shadowBlur = 22; }
    ctx.stroke();
    ctx.restore();
    // Beacon studs + ring number on the active gate.
    if (isActive) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + state.time * 0.7;
        const p = project(cam, {
          x: ring.x + right.x * Math.cos(a) * ring.r,
          y: ring.y + Math.sin(a) * ring.r,
          z: ring.z + right.z * Math.cos(a) * ring.r,
        });
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2, Math.min(8, (cam.focal * 4) / depth)), 0, Math.PI * 2);
        ctx.fillStyle = '#fff3c4';
        ctx.fill();
      }
      const label = project(cam, { x: ring.x, y: ring.y + ring.r + 26, z: ring.z });
      if (label && depth < 2600) {
        ctx.font = `800 ${Math.max(15, Math.min(40, (cam.focal * 30) / depth))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff7df';
        ctx.strokeStyle = 'rgba(90,50,0,0.75)';
        ctx.lineWidth = 4;
        const text = `RING ${index + 1}`;
        ctx.strokeText(text, label.x, label.y);
        ctx.fillText(text, label.x, label.y);
      }
      // Light pillar so the gate is findable from far away.
      const base = project(cam, { x: ring.x, y: ring.y - ring.r, z: ring.z });
      const topP = project(cam, { x: ring.x, y: ring.y + ring.r + 330, z: ring.z });
      if (base && topP) {
        const grad = ctx.createLinearGradient(0, topP.y, 0, base.y);
        grad.addColorStop(0, 'rgba(255,181,46,0)');
        grad.addColorStop(1, 'rgba(255,181,46,0.4)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(2, Math.min(14, (cam.focal * 7) / depth));
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(topP.x, topP.y); ctx.stroke();
      }
    }
  }
}

function drawPlaneShadow(ctx, cam, plane) {
  const ground = groundHeight(plane.x, plane.z);
  const p = project(cam, { x: plane.x, y: ground + 2, z: plane.z });
  if (!p) return;
  const altitude = Math.max(0, plane.y - ground);
  const w = Math.max(6, Math.min(150, (cam.focal * 42) / p.depth));
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, w, w * 0.24, 0, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(10,30,40,${Math.max(0.05, 0.34 - altitude / 1400)})`;
  ctx.fill();
}

// The courier plane, drawn big in chase view: cream-and-orange livery,
// teal canopy, blurred prop, lit wingtips, boost flames.
function drawPlane(ctx, state, width, height) {
  const plane = state.plane;
  const u = height / 480;
  const cx = width / 2;
  const cy = height * 0.685 - plane.pitch * 46 * u;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(u * 0.84, u * 0.84);

  if (plane.boosting) {
    for (const side of [-1, 1]) {
      const flicker = 46 + Math.sin(state.time * 46 + side) * 14;
      const flame = ctx.createLinearGradient(0, 34, 0, 34 + flicker + 40);
      flame.addColorStop(0, 'rgba(160,230,255,0.95)');
      flame.addColorStop(0.4, 'rgba(255,170,60,0.85)');
      flame.addColorStop(1, 'rgba(255,90,30,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(side * 34 - 9, 36);
      ctx.lineTo(side * 34 + 9, 36);
      ctx.lineTo(side * 34, 40 + flicker + 42);
      ctx.closePath(); ctx.fill();
    }
  }

  // Main wings with orange tips and teal stripe.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 16, -26);
    ctx.lineTo(side * 238, 6);
    ctx.lineTo(side * 246, 26);
    ctx.lineTo(side * 120, 34);
    ctx.lineTo(side * 18, 30);
    ctx.closePath();
    const wingGrad = ctx.createLinearGradient(0, -26, 0, 36);
    wingGrad.addColorStop(0, '#fff6e3');
    wingGrad.addColorStop(1, '#e8cf9f');
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,40,0.45)';
    ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); // tip cap
    ctx.moveTo(side * 196, -3); ctx.lineTo(side * 238, 6);
    ctx.lineTo(side * 246, 26); ctx.lineTo(side * 202, 29);
    ctx.closePath();
    ctx.fillStyle = '#f2762e'; ctx.fill();
    ctx.beginPath(); // stripe
    ctx.moveTo(side * 60, -14); ctx.lineTo(side * 190, 2);
    ctx.lineTo(side * 192, 12); ctx.lineTo(side * 62, 0);
    ctx.closePath();
    ctx.fillStyle = '#12808c'; ctx.fill();
    // Aileron line + roundel
    ctx.strokeStyle = 'rgba(120,80,40,0.5)';
    ctx.beginPath(); ctx.moveTo(side * 130, 12); ctx.lineTo(side * 228, 22); ctx.stroke();
    ctx.beginPath(); ctx.arc(side * 150, 8, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#f2762e'; ctx.fill();
    ctx.beginPath(); ctx.arc(side * 150, 8, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6e3'; ctx.fill();
    // Wingtip navigation light
    ctx.beginPath(); ctx.arc(side * 242, 16, 6, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? '#ff4444' : '#38e06c';
    ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = 16;
    ctx.fill(); ctx.shadowBlur = 0;
  }

  // Horizontal stabilisers.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 10, 78);
    ctx.lineTo(side * 104, 96);
    ctx.lineTo(side * 106, 110);
    ctx.lineTo(side * 12, 104);
    ctx.closePath();
    ctx.fillStyle = '#f2762e'; ctx.fill();
    ctx.strokeStyle = 'rgba(120,80,40,0.4)'; ctx.stroke();
  }

  // Fuselage: nose far (top), tail near (bottom).
  ctx.beginPath();
  ctx.moveTo(0, -122);
  ctx.bezierCurveTo(20, -104, 27, -62, 28, -18);
  ctx.bezierCurveTo(29, 34, 26, 78, 17, 112);
  ctx.lineTo(-17, 112);
  ctx.bezierCurveTo(-26, 78, -29, 34, -28, -18);
  ctx.bezierCurveTo(-27, -62, -20, -104, 0, -122);
  const bodyGrad = ctx.createLinearGradient(-30, 0, 30, 0);
  bodyGrad.addColorStop(0, '#d9b77c');
  bodyGrad.addColorStop(0.32, '#fff6e3');
  bodyGrad.addColorStop(0.62, '#ffe9c4');
  bodyGrad.addColorStop(1, '#c99e5f');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,40,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Livery cheatline
  ctx.beginPath();
  ctx.moveTo(-27, 18); ctx.quadraticCurveTo(0, 30, 27, 18);
  ctx.lineTo(26, 38); ctx.quadraticCurveTo(0, 50, -26, 38);
  ctx.closePath();
  ctx.fillStyle = '#f2762e'; ctx.fill();
  // Parcel pod under the tail — the delivery!
  ctx.beginPath();
  ctx.roundRect(-15, 58, 30, 34, 7);
  ctx.fillStyle = '#12808c'; ctx.fill();
  ctx.strokeStyle = '#0b5a63'; ctx.stroke();
  ctx.fillStyle = '#fff6e3';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('✉', 0, 81);

  // Vertical fin rising behind the canopy.
  ctx.beginPath();
  ctx.moveTo(-4, 96);
  ctx.lineTo(0, 6);
  ctx.lineTo(9, 34);
  ctx.lineTo(10, 96);
  ctx.closePath();
  ctx.fillStyle = '#e85f1e'; ctx.fill();
  ctx.strokeStyle = 'rgba(120,50,20,0.55)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(3, 52, 7, 0, Math.PI * 2);
  ctx.fillStyle = '#fff6e3'; ctx.fill();

  // Canopy with glossy highlight.
  ctx.beginPath();
  ctx.ellipse(0, -58, 19, 40, 0, 0, Math.PI * 2);
  const canopy = ctx.createLinearGradient(-19, -98, 19, -18);
  canopy.addColorStop(0, '#bfeef5');
  canopy.addColorStop(0.45, '#2e7f96');
  canopy.addColorStop(1, '#14424f');
  ctx.fillStyle = canopy; ctx.fill();
  ctx.strokeStyle = 'rgba(20,60,70,0.7)'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(-7, -76, 6, 20, -0.25, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, -58); ctx.lineTo(18, -58);
  ctx.strokeStyle = 'rgba(20,60,70,0.65)'; ctx.stroke();

  // Propeller blur + spinner at the nose.
  ctx.beginPath();
  ctx.ellipse(0, -120, 86, 13, Math.sin(state.time * 31) * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,36,34,0.34)'; ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -120, 86, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40,36,34,0.3)'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, -120, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#e85f1e'; ctx.fill();
  ctx.beginPath(); ctx.arc(-3, -123, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd9a0'; ctx.fill();

  ctx.restore();

  // Boost speed streaks at the screen edges.
  if (plane.boosting) {
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2.4 * u;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + state.time * 0.6;
      const r0 = height * 0.5, r1 = height * (0.6 + (i % 3) * 0.06);
      ctx.beginPath();
      ctx.moveTo(width / 2 + Math.cos(a) * r0 * 1.7, height / 2 + Math.sin(a) * r0);
      ctx.lineTo(width / 2 + Math.cos(a) * r1 * 1.7, height / 2 + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
}

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * factor);
  const g = Math.min(255, ((n >> 8) & 255) * factor);
  const b = Math.min(255, (n & 255) * factor);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a, s) => ({ x: a.x * s, y: a.y * s, z: a.z * s });
function normalize(v) {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return scale(v, 1 / len);
}
