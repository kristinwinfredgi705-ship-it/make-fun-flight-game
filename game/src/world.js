// world.js — the Ember Coast: course layout, terrain height, landmarks.
// Pure data and maths, no DOM, so the whole course can be inspected headlessly.

export const WORLD = {
  seaLevelX: 900, // east of this line the ground gives way to the sea
  coastCurve: 260,
  runway: { x: -120, z: 5600, length: 900, width: 64, heading: 0 },
  start: { x: -120, y: 240, z: -420, heading: 0, speed: 62 },
  fuelSeconds: 185,
  ringRadius: 46, // fallback for any ring without its own radius
};

// Eight sky rings threaded down the coast: climb, weave over the harbour,
// swing inland past the turbines, then line up for home. The rings taper
// as the course goes on — a forgiving harbour gate first, a tight final
// approach last — so the difficulty curve is visible in the sky itself.
export const RINGS = [
  { x: -120, y: 250, z: 350, radius: 56, label: 'Harbour Gate' },
  { x: 260, y: 310, z: 1050, radius: 52, label: 'Lighthouse Turn' },
  { x: -340, y: 380, z: 1750, radius: 50, label: 'Pine Ridge' },
  { x: -60, y: 300, z: 2450, radius: 48, label: 'River Bend' },
  { x: 420, y: 360, z: 3150, radius: 46, label: 'Balloon Lane' },
  { x: -420, y: 430, z: 3850, radius: 44, label: 'Turbine Gap' },
  { x: 80, y: 340, z: 4550, radius: 42, label: 'Ember Cliffs' },
  { x: -120, y: 260, z: 5150, radius: 40, label: 'Final Approach' },
];

// Solid things to miss: lighthouse, harbour cranes, turbines, balloons, mast.
export const OBSTACLES = [
  { kind: 'lighthouse', x: 520, z: 1180, height: 210, radius: 26 },
  { kind: 'crane', x: 180, z: 620, height: 150, radius: 20 },
  { kind: 'crane', x: 330, z: 820, height: 165, radius: 20 },
  { kind: 'turbine', x: -640, z: 3680, height: 300, radius: 30 },
  { kind: 'turbine', x: -210, z: 3980, height: 315, radius: 30 },
  { kind: 'turbine', x: -700, z: 4200, height: 290, radius: 30 },
  { kind: 'mast', x: -520, z: 2050, height: 340, radius: 14 },
  { kind: 'balloon', x: 240, y: 330, z: 2950, height: 0, radius: 42 },
  { kind: 'balloon', x: 600, y: 410, z: 3350, height: 0, radius: 42 },
  { kind: 'balloon', x: -260, y: 470, z: 4350, height: 0, radius: 42 },
];

export const TOWNS = [
  { name: 'Emberport', x: 60, z: 700 },
  { name: 'Pinefall', x: -560, z: 1900 },
  { name: 'Millbrook', x: -180, z: 2700 },
  { name: 'Cliffhaven', x: 300, z: 4700 },
];

// Deterministic hash so fields, trees and houses never shuffle between frames.
export function hash2(a, b) {
  let h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

export function coastX(z) {
  return WORLD.seaLevelX + Math.sin(z * 0.00045) * WORLD.coastCurve;
}

export function isSea(x, z) {
  return x > coastX(z);
}

// Rolling hills inland, flattening to the shore and to the airfield apron.
export function terrainHeight(x, z) {
  if (isSea(x, z)) return -6;
  const inland = Math.max(0, Math.min(1, (coastX(z) - x) / 1400));
  let h =
    26 +
    inland * 150 * (0.55 + 0.45 * Math.sin(x * 0.0016 + z * 0.0009)) +
    34 * Math.sin(z * 0.0021 + 1.7) * inland +
    18 * Math.sin(x * 0.004 - z * 0.0013);
  // Flatten a generous apron around the runway so a landing is fair.
  const r = WORLD.runway;
  const dx = Math.abs(x - r.x);
  const dz = Math.abs(z - (r.z + r.length / 2));
  const apron = Math.max(0, 1 - Math.max(dx / 420, dz / 900));
  if (apron > 0) h = h * (1 - apron) + 8 * apron;
  // Flatten the harbour basin at the start of the course.
  const harbour = Math.max(0, 1 - Math.hypot(x - 80, z - 650) / 700);
  if (harbour > 0) h = h * (1 - harbour * 0.8) + 10 * harbour * 0.8;
  return Math.max(4, h);
}

export function ringAt(index) {
  return RINGS[index] ?? null;
}

export function distanceToRing(plane, ring) {
  return Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
}

// True when the plane is over the runway strip, low and roughly aligned.
export function overRunway(plane) {
  const r = WORLD.runway;
  const along = plane.z - r.z;
  const across = Math.abs(plane.x - r.x);
  return along > -40 && along < r.length + 60 && across < r.width * 0.85;
}

export function headingDegrees(heading) {
  const deg = (heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}

export function compassPoint(heading) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(headingDegrees(heading) / 45) % 8];
}

export function bearingTo(plane, target) {
  return Math.atan2(target.x - plane.x, target.z - plane.z);
}

export function angleGap(a, b) {
  let gap = a - b;
  while (gap > Math.PI) gap -= Math.PI * 2;
  while (gap < -Math.PI) gap += Math.PI * 2;
  return gap;
}
