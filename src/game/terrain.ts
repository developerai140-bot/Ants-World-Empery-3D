import { WORLD_PLAY_RADIUS } from './types';

export type BiomeType = 'meadow' | 'forest' | 'riverbank' | 'water' | 'resin_grove' | 'ridge';

// Deterministic smooth 2D hash-value noise (pure TS, no browser globals)
function hash2(ix: number, iz: number): number {
  const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

export function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smoothstep(x - ix);
  const fz = smoothstep(z - iz);

  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);

  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export const WATER_LEVEL = -0.35;

/**
 * Winding stream cutting across the southeastern meadow toward a tranquil pond.
 * Returns signed distance from the river centerline in meters.
 */
export function distanceToStream(x: number, z: number): number {
  // Stream center curve: x_stream(z)
  const curveX = 28 + Math.sin(z * 0.055) * 14 + Math.cos(z * 0.025) * 6;
  const distStream = Math.abs(x - curveX);

  // Small natural pond around (34, -22)
  const dxP = x - 34;
  const dzP = z + 22;
  const distPond = Math.sqrt(dxP * dxP + dzP * dzP) - 10.5;

  // Approximate width of the stream channel
  const halfWidth = 4.6 + Math.sin(z * 0.09) * 1.1;
  return Math.min(distStream - halfWidth, distPond);
}

/**
 * Shared terrain heightfield used by terrain mesh, props, buildings, and actors.
 * Everything sits strictly grounded on groundHeightAt(x, z).
 */
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);

  // Rolling meadow & forest hills
  const n1 = (fbm2D(x * 0.018 + 3.1, z * 0.018 + 1.7, 4) - 0.5) * 6.8;
  const n2 = (fbm2D(x * 0.065 + 11.4, z * 0.065 + 7.2, 3) - 0.5) * 1.15;
  let h = n1 + n2;

  // Flatten the central clearing around the anthill (radius ~20m) for great sightlines & building
  if (r < 24) {
    const t = smoothstep(Math.max(0, Math.min(1, r / 24)));
    h = h * (t * 0.85 + 0.15) * t;
    // Slight proud plateau right under the main mound
    if (r < 10) {
      const moundBase = (1 - smoothstep(r / 10)) * 0.45;
      h += moundBase;
    }
  }

  // Carve the natural stream bed & pond
  const sd = distanceToStream(x, z);
  if (sd < 7.5) {
    const bankT = Math.max(0, Math.min(1, (sd + 2.5) / 10.0));
    const smoothBank = smoothstep(bankT);
    const bedDepth = WATER_LEVEL - 1.15;
    h = bedDepth + (h - bedDepth) * smoothBank;
  }

  // Natural gentle rise forming outer ridges beyond the playable world
  if (r > WORLD_PLAY_RADIUS - 12) {
    const ridgeT = Math.max(0, (r - (WORLD_PLAY_RADIUS - 12)) / 36);
    const ridgeNoise = fbm2D(x * 0.04 + 21, z * 0.04 - 5, 3);
    h += ridgeT * ridgeT * (14 + ridgeNoise * 16);
  }

  return h;
}

export function isWaterAt(x: number, z: number): boolean {
  return groundHeightAt(x, z) < WATER_LEVEL - 0.06;
}

export function terrainNormalAt(x: number, z: number): { x: number; y: number; z: number } {
  const eps = 0.45;
  const hL = groundHeightAt(x - eps, z);
  const hR = groundHeightAt(x + eps, z);
  const hD = groundHeightAt(x, z - eps);
  const hU = groundHeightAt(x, z + eps);

  const nx = hL - hR;
  const ny = 2 * eps;
  const nz = hD - hU;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

export function slopeAt(x: number, z: number): number {
  const n = terrainNormalAt(x, z);
  return Math.sqrt(Math.max(0, 1 - n.y * n.y));
}

export function biomeAt(x: number, z: number): BiomeType {
  const r = Math.hypot(x, z);
  const h = groundHeightAt(x, z);
  const sd = distanceToStream(x, z);

  if (h < WATER_LEVEL - 0.04) return 'water';
  if (sd < 4.5) return 'riverbank';
  if (r > WORLD_PLAY_RADIUS - 6) return 'ridge';

  // Pine/resin grove on the northern-western highlands
  if (x < -14 && z < -10 && r > 22) return 'resin_grove';
  if (r > 38) return 'forest';
  return 'meadow';
}

/**
 * Compute gentle trail factor (0..1) radiating from the anthill toward key landmarks.
 */
export function trailFactorAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r < 6 || r > 64) return 0;

  // 3 soft natural trails: toward water (SE), toward clover meadow (SW), toward pine grove (NW)
  const angles = [0.42, 2.35, -2.25];
  let best = 0;
  for (const ang of angles) {
    const wiggle = Math.sin(r * 0.14 + ang * 2) * 0.12;
    const tx = Math.cos(ang + wiggle) * r;
    const tz = Math.sin(ang + wiggle) * r;
    const d = Math.hypot(x - tx, z - tz);
    const width = 2.4 + r * 0.015;
    if (d < width) {
      const f = (1 - d / width) * (1 - Math.max(0, (r - 48) / 16));
      if (f > best) best = f;
    }
  }
  return smoothstep(Math.max(0, Math.min(1, best)));
}
