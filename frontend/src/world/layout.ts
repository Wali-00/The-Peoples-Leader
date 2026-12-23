/**
 * The shape of the village, in metres. The road runs along Z through x = 0.
 * Everything people walk on is at y = 0, so characters need no ground checks.
 */

/** Half the width of the dirt road. */
export const ROAD_HALF = 2.1;
/** The harvested corner of the old farmer's field, beside the road. */
export const PLOT = { x0: 1.6, x1: 13, z0: -7.5, z1: 7.5 };
/** All raised yards: the farmer's, and the neighbours' further down the road. */
const YARDS = [
  { x: -19, z: -34, r: 9 },
  { x: -8, z: -35, r: 4 }, // from the farmer's yard to the road
  { x: -15, z: -55, r: 9 },
  { x: 14, z: -48, r: 8 },
];
/** How far the modelled land reaches from the middle. */
export const LAND = 95;

/** Mud banks (ail) between the paddy fields. */
const BANKS_Z = [-62, -40, -20, 21, 44, 66];
const BANKS_X = [-46, -24, 26, 50];

export function smoothstep(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Repeatable random numbers, so the village looks the same every time. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lattice(x: number, z: number): number {
  const h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  const k = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise from 0 to 1. */
export function noise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(0, 1, x - ix);
  const fz = smoothstep(0, 1, z - iz);
  const a = lattice(ix, iz) + (lattice(ix + 1, iz) - lattice(ix, iz)) * fx;
  const b =
    lattice(ix, iz + 1) + (lattice(ix + 1, iz + 1) - lattice(ix, iz + 1)) * fx;
  return a + (b - a) * fz;
}

/** The road edge is not a straight line. */
export function roadEdge(z: number, side: number): number {
  return ROAD_HALF + (noise(z * 0.45, side * 9.3) - 0.5) * 0.7;
}

/** 1 inside the harvested plot, 0 outside, with an uneven border. */
export function plotMask(x: number, z: number): number {
  const wobble = (noise(x * 0.5 + 40, z * 0.5) - 0.5) * 2.4;
  const dx = Math.max(PLOT.x0 - x, x - PLOT.x1 + wobble);
  const dz = Math.max(PLOT.z0 - z + wobble, z - PLOT.z1 + wobble);
  return 1 - smoothstep(-0.35, 0.35, Math.max(dx, dz));
}

/** 1 in a yard, 0 outside, with an uneven border. */
export function yardMask(x: number, z: number): number {
  const wobble = noise(x * 0.4, z * 0.4) * 2;
  let best = 0;
  for (const yard of YARDS) {
    const d = Math.hypot(x - yard.x, z - yard.z) + wobble;
    best = Math.max(best, 1 - smoothstep(yard.r - 1, yard.r + 1.5, d));
  }
  return best;
}

/** 1 on top of a mud bank, 0 in the field. */
export function bankMask(x: number, z: number): number {
  let best = 0;
  const w = (noise(x * 0.3, z * 0.3) - 0.5) * 0.5;
  for (const bz of BANKS_Z)
    best = Math.max(best, 1 - smoothstep(0.18, 0.55, Math.abs(z - bz + w)));
  for (const bx of BANKS_X)
    best = Math.max(best, 1 - smoothstep(0.18, 0.55, Math.abs(x - bx + w)));
  return best;
}

/** How much of this spot is road: 1 on the road, 0 past the shoulder. */
export function roadMask(x: number, z: number): number {
  const edge = roadEdge(z, Math.sign(x));
  return 1 - smoothstep(edge - 0.35, edge + 0.3, Math.abs(x));
}

/** Ground height at a point. */
export function groundHeight(x: number, z: number): number {
  const ax = Math.abs(x);
  const edge = roadEdge(z, Math.sign(x));
  const onLand = Math.max(
    1 - smoothstep(edge, edge + 1.5, ax),
    plotMask(x, z),
    yardMask(x, z),
  );
  let y = -0.42 * (1 - onLand);
  y += bankMask(x, z) * 0.34 * (1 - onLand);
  // two wheel tracks, and small bumps
  const rut = Math.exp(-(((ax - 0.78) / 0.24) ** 2)) * 0.018;
  y -= rut * roadMask(x, z);
  y += (noise(x * 1.7, z * 1.7) - 0.5) * 0.02;
  return y + 0.004;
}

/** True where rice is standing. */
export function isPaddy(x: number, z: number): boolean {
  if (Math.abs(x) < roadEdge(z, Math.sign(x)) + 1.0) return false;
  return (
    plotMask(x, z) < 0.05 && yardMask(x, z) < 0.05 && bankMask(x, z) < 0.15
  );
}
