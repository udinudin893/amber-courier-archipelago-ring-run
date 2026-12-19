// Amber Courier — course, islands and tuning constants.
export const WORLD = {
  minX: -3600, maxX: 3600, minZ: -4700, maxZ: 3400,
  ceiling: 1150, seaLevel: 0,
};

export const START = { x: 0, y: 305, z: 2620, heading: -0.06, speed: 62 };

// Eight glowing delivery rings in an S-curve north over the archipelago.
export const COURSE_RINGS = [
  { x: 0,    y: 300, z: 1750, r: 92 },
  { x: -560, y: 365, z: 1050, r: 90 },
  { x: -1010, y: 450, z: 250,  r: 88 },
  { x: -460, y: 340, z: -560, r: 88 },
  { x: 400,  y: 425, z: -1160, r: 86 },
  { x: 960,  y: 335, z: -1860, r: 86 },
  { x: 470,  y: 285, z: -2520, r: 84 },
  { x: 180,  y: 245, z: -2980, r: 82 },
];

// Islands: gaussian peaks. Peaks stay clear of the ring line so the course
// reads as weaving between mountains, not through them.
export const ISLANDS = [
  { x: 150,   z: 2950,  r: 780, h: 150 },  // home island
  { x: -1250, z: 1900,  r: 850, h: 330 },
  { x: 1150,  z: 1550,  r: 760, h: 260 },
  { x: 250,   z: 820,   r: 620, h: 190 },
  { x: -1650, z: 350,   r: 900, h: 430 },
  { x: 650,   z: 150,   r: 700, h: 240 },
  { x: 1650,  z: -450,  r: 850, h: 380 },
  { x: -1150, z: -750,  r: 800, h: 360 },
  { x: -250,  z: -1450, r: 650, h: 210 },
  { x: 1500,  z: -1500, r: 780, h: 320 },
  { x: -950,  z: -1950, r: 850, h: 400 },
  { x: 250,   z: -2150, r: 560, h: 170 },
  { x: 1350,  z: -2650, r: 800, h: 300 },
  { x: -1250, z: -2900, r: 820, h: 350 },
  { x: -100,  z: -3720, r: 1050, h: 120 }, // destination island (flattened)
  { x: 1050,  z: -3600, r: 700, h: 240 },
  { x: -1500, z: -3900, r: 760, h: 300 },
  { x: 400,   z: -4400, r: 900, h: 280 },
];

export const RUNWAY = {
  x: -100, z: -3720, y: 18, length: 780, width: 64, heading: 0,
};

export const TUNING = {
  minSpeed: 24, cruiseSpeed: 88, boostSpeed: 118, stallSpeed: 34,
  maxPitch: 0.52, maxRoll: 1.05, turnRate: 0.85,
  // Boost recharges a touch faster so a missed ring can be recovered
  // without the run feeling dead while the meter refills.
  boostSeconds: 4.5, boostRecharge: 0.19,
};

// Golden-hour sun, low in the west so ring glow reads against the sea.
export const SUN = { azimuth: -0.95, elevation: 0.34 };
