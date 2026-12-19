// Terrain height field, low-poly mesh, scattered props (trees, clouds, boats).
import { ISLANDS, RUNWAY, SUN, WORLD } from './config.js';

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function ridgeNoise(x, z) {
  return Math.sin(x * 0.0041 + z * 0.0023) * Math.cos(z * 0.0037 - x * 0.0019)
       + 0.55 * Math.sin(x * 0.011 - z * 0.007);
}

export function terrainHeight(x, z) {
  let h = -26;
  for (const isl of ISLANDS) {
    const dx = x - isl.x, dz = z - isl.z;
    const d2 = (dx * dx + dz * dz) / (isl.r * isl.r);
    if (d2 < 4.5) h += isl.h * Math.exp(-d2 * 2.15);
  }
  if (h > 4) h += ridgeNoise(x, z) * Math.min(46, h * 0.16);
  // Flatten a plateau for the destination runway.
  const rx = Math.abs(x - RUNWAY.x), rz = Math.abs(z - RUNWAY.z);
  const flat = smoothBox(rx, rz, RUNWAY.width * 2.6, RUNWAY.length * 0.72, 340);
  if (flat > 0) h = h * (1 - flat) + RUNWAY.y * flat;
  return h;
}

function smoothBox(dx, dz, hx, hz, feather) {
  const fx = clamp01((hx + feather - dx) / feather);
  const fz = clamp01((hz + feather - dz) / feather);
  const s = Math.min(fx, fz);
  return s * s * (3 - 2 * s);
}

export function groundHeight(x, z) {
  return Math.max(WORLD.seaLevel, terrainHeight(x, z));
}

export function onRunway(x, z, margin = 0) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.width / 2 + margin
      && Math.abs(z - RUNWAY.z) <= RUNWAY.length / 2 + margin;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---- precomputed low-poly terrain mesh with baked golden-hour shading ----
const STEP = 180;
let meshCache = null;

export function buildTerrainMesh() {
  if (meshCache) return meshCache;
  const rng = makeRng(20261219);
  const quads = [];
  const sunDir = {
    x: Math.sin(SUN.azimuth) * Math.cos(SUN.elevation),
    y: Math.sin(SUN.elevation),
    z: -Math.cos(SUN.azimuth) * Math.cos(SUN.elevation),
  };
  for (let x = WORLD.minX; x < WORLD.maxX; x += STEP) {
    for (let z = WORLD.minZ; z < WORLD.maxZ; z += STEP) {
      const corners = [
        [x, z], [x + STEP, z], [x + STEP, z + STEP], [x, z + STEP],
      ].map(([cx, cz]) => ({ x: cx, z: cz, h: terrainHeight(cx, cz) }));
      const avg = corners.reduce((a, c) => a + c.h, 0) / 4;
      // Surface normal from height gradient for slope shading.
      const e = 60;
      const gx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
      const gz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
      const inv = 1 / Math.hypot(gx, 1, gz);
      const light = clamp01((-gx * sunDir.x + sunDir.y - gz * sunDir.z) * inv);
      quads.push({
        pts: corners.map((c) => ({ x: c.x, y: Math.max(0, c.h), z: c.z })),
        cx: x + STEP / 2, cz: z + STEP / 2, avg,
        color: terrainColor(avg, Math.hypot(gx, gz), light, rng()),
      });
    }
  }
  meshCache = quads;
  return quads;
}

function terrainColor(h, slope, light, jitter) {
  const shade = 0.62 + light * 0.62 + (jitter - 0.5) * 0.07;
  let rgb;
  if (h < 5) {           // sea facets, teal to deep blue
    const t = clamp01((h + 26) / 31);
    rgb = mix([9, 74, 116], [26, 148, 168], t);
    if (jitter > 0.93) rgb = mix(rgb, [120, 220, 225], 0.35); // sparkle facet
  } else if (h < 16) rgb = [238, 205, 140];                    // sand
  else if (h < 90) rgb = mix([86, 168, 74], [52, 138, 66], jitter);
  else if (h < 265) rgb = mix([44, 128, 62], [34, 110, 60], jitter);
  else if (h < 375) rgb = mix([104, 116, 86], [138, 116, 92], clamp01(slope));
  else rgb = mix([158, 146, 134], [245, 240, 232], clamp01((h - 375) / 110));
  if (slope > 1.05 && h >= 16) rgb = mix(rgb, [140, 112, 92], 0.55); // cliff rock
  return rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * shade))));
}

function mix(a, b, t) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

// ---- deterministic scatter: pine trees, clouds, sailboats, lighthouse ----
let propsCache = null;

export function buildProps() {
  if (propsCache) return propsCache;
  const rng = makeRng(987654);
  const trees = [];
  for (let i = 0; i < 2600 && trees.length < 420; i++) {
    const x = WORLD.minX + rng() * (WORLD.maxX - WORLD.minX);
    const z = WORLD.minZ + rng() * (WORLD.maxZ - WORLD.minZ);
    const h = terrainHeight(x, z);
    if (h > 24 && h < 215 && !onRunway(x, z, 130)) {
      trees.push({ x, y: h, z, s: 0.75 + rng() * 0.9, tone: rng() });
    }
  }
  const clouds = [];
  for (let i = 0; i < 46; i++) {
    clouds.push({
      x: -3400 + rng() * 6800, y: 560 + rng() * 330,
      z: -4600 + rng() * 7800, s: 130 + rng() * 240, drift: 2 + rng() * 4,
    });
  }
  const boats = [];
  for (let i = 0; i < 200 && boats.length < 14; i++) {
    const x = -3000 + rng() * 6000, z = -4300 + rng() * 7000;
    if (terrainHeight(x, z) < -8) boats.push({ x, z, heading: rng() * Math.PI * 2 });
  }
  propsCache = {
    trees, clouds, boats,
    lighthouse: { x: 820, z: -3220, y: Math.max(8, terrainHeight(820, -3220)) },
  };
  return propsCache;
}
