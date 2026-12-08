import * as THREE from 'three';
import { LANDMARKS } from './world';

/** World width of the island board (height derived from the image aspect ratio). */
export const MAP_WORLD_WIDTH = 16;
/** Maximum land elevation in world units. */
export const LAND_ELEVATION = 1.6;
/** Sea level the water surface and all vessels sit on. */
export const WATER_Y = 0.05;

export interface TerrainField {
  /** Grid resolution */
  gw: number;
  gh: number;
  /** World dimensions */
  mapW: number;
  mapH: number;
  /** Normalised land elevation 0..1 (row 0 = top of the image) */
  height: Float32Array;
  /** Binary land mask (1 = land, 0 = sea) */
  land: Float32Array;
  /** Blurred "built-up city" mask from the painted map, 0..1 */
  urban: Float32Array;
  /** Green pockets / parks inside the city fabric, 0..1 */
  park: Float32Array;
  /** Distance (in grid cells) from the coastline, 0 at the sea */
  coastDist: Float32Array;
  /** Water mask, 1 at the coast -> 0 in the open sea. Drives surf & foam */
  nearShore: Float32Array;
  /** Clean water mask (1 = water) */
  water: Float32Array;
  /** Heavily blurred water mask = "open water depth", used for ship steering */
  deep: Float32Array;
  /** GPU texture of the shore mask (rows flipped for UV space) */
  shoreTex: THREE.DataTexture;
}

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  if (r <= 0) return src.slice();
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  const win = r * 2 + 1;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += src[row + Math.min(w - 1, Math.max(0, k))];
    for (let x = 0; x < w; x++) {
      tmp[row + x] = acc / win;
      const add = src[row + Math.min(w - 1, x + r + 1)];
      const sub = src[row + Math.max(0, x - r)];
      acc += add - sub;
    }
  }

  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let k = -r; k <= r; k++) acc += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / win;
      const add = tmp[Math.min(h - 1, y + r + 1) * w + x];
      const sub = tmp[Math.max(0, y - r) * w + x];
      acc += add - sub;
    }
  }
  return out;
}

/** Box blur followed by a hard threshold — the base of every morphology step. */
function blurThreshold(src: Float32Array, w: number, h: number, r: number, cutoff: number): Float32Array {
  const blurred = boxBlur(src, w, h, r);
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = blurred[i] > cutoff ? 1 : 0;
  return out;
}

/** Dilation: grows land by roughly `r` cells, closing hairline water cracks. */
function dilate(mask: Float32Array, w: number, h: number, r: number) {
  return blurThreshold(mask, w, h, r, 0.07);
}

/** Erosion: shrinks land by roughly `r` cells, deleting paint specks. */
function erode(mask: Float32Array, w: number, h: number, r: number) {
  return blurThreshold(mask, w, h, r, 0.72);
}

/**
 * Closing (dilate + erode) merges islands that almost touch and seals thin
 * painted roads/cracks that cut the landmass apart.
 */
function morphClose(mask: Float32Array, w: number, h: number, r: number) {
  return erode(dilate(mask, w, h, r), w, h, r);
}

/** Opening (erode + dilate) removes specks and islands too small to matter. */
function morphOpen(mask: Float32Array, w: number, h: number, r: number) {
  return dilate(erode(mask, w, h, r), w, h, r);
}

/**
 * Drops connected land components below `minCells` (8-neighbourhood). The painted
 * map is full of single-cell islets and boats that would become floating rocks.
 */
function dropSmallIslands(mask: Float32Array, w: number, h: number, minCells: number): Float32Array {
  const n = w * h;
  const labels = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  const out = new Float32Array(n);
  let nextLabel = 0;

  for (let seed = 0; seed < n; seed++) {
    if (mask[seed] < 0.5 || labels[seed] >= 0) continue;
    const label = nextLabel++;
    labels[seed] = label;
    let top = 0;
    let cells = 0;
    stack[top++] = seed;
    const touched: number[] = [seed];

    while (top > 0) {
      const i = stack[--top];
      cells++;
      const x = i % w;
      const y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const xx = x + dx;
          if (xx < 0 || xx >= w) continue;
          const j = yy * w + xx;
          if (mask[j] < 0.5 || labels[j] >= 0) continue;
          labels[j] = label;
          stack[top++] = j;
          touched.push(j);
        }
      }
    }

    if (cells >= minCells) {
      for (const j of touched) out[j] = 1;
    }
  }
  return out;
}

function clamp01(x: number) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function smoothstep(e0: number, e1: number, x: number) {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

function hash2(x: number, y: number) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

/** Two-pass chamfer distance transform: distance in cells to the nearest sea cell. */
function coastDistance(land: Float32Array, w: number, h: number) {
  const INF = 1e9;
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = land[i] > 0.5 ? INF : 0;
  const D1 = 1;
  const D2 = Math.SQRT2;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      let v = d[i];
      if (x > 0) v = Math.min(v, d[i - 1] + D1);
      if (y > 0) {
        v = Math.min(v, d[i - w] + D1);
        if (x > 0) v = Math.min(v, d[i - w - 1] + D2);
        if (x < w - 1) v = Math.min(v, d[i - w + 1] + D2);
      }
      d[i] = v;
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      let v = d[i];
      if (x < w - 1) v = Math.min(v, d[i + 1] + D1);
      if (y < h - 1) {
        v = Math.min(v, d[i + w] + D1);
        if (x < w - 1) v = Math.min(v, d[i + w + 1] + D2);
        if (x > 0) v = Math.min(v, d[i + w - 1] + D2);
      }
      d[i] = v;
    }
  }
  return d;
}

/**
 * Analyses the painted map image to derive the island silhouette, elevation,
 * city density and water masks. The image is only used as a layout mask now —
 * the visible terrain, buildings, roads and landmarks are real 3D geometry.
 */
export function buildTerrainField(image: HTMLImageElement | ImageBitmap): TerrainField {
  const iw = image.width;
  const ih = image.height;
  const gw = 320;
  const gh = Math.round((gw * ih) / iw);

  const canvas = document.createElement('canvas');
  canvas.width = gw;
  canvas.height = gh;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.drawImage(image as CanvasImageSource, 0, 0, gw, gh);
  const { data } = ctx.getImageData(0, 0, gw, gh);

  const n = gw * gh;
  const rawLand = new Float32Array(n);
  const mountain = new Float32Array(n);
  const urbanRaw = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    const mx = Math.max(r, g, b);
    const mn = Math.min(r, g, b);
    const sat = mx > 8 ? (mx - mn) / mx : 0;
    const isWater = b - r > 24 && b > 42;
    const isBrownRock = !isWater && r > b + 22 && r >= g - 4;

    rawLand[i] = isWater ? 0 : 1;
    mountain[i] = isBrownRock ? 1 : 0;
    // Grey roofs, concrete and asphalt = dense city fabric
    urbanRaw[i] =
      !isWater && !isBrownRock && sat < 0.2 && mx > 52 && mx < 228 ? 1 : 0;
  }

  // Morphological clean-up. The painted map has hairline water cracks cutting
  // through the landmass and dozens of one-pixel boats/islets on the sea, so we:
  //   1. soften then threshold to kill salt-and-pepper noise,
  //   2. close (dilate+erode) to seal cracks and merge near-touching islands,
  //   3. open (erode+dilate) to shave off thin painted tendrils,
  //   4. drop connected components too small to be a real island.
  const landSoft = boxBlur(rawLand, gw, gh, 1);
  let land: Float32Array = new Float32Array(n);
  for (let i = 0; i < n; i++) land[i] = landSoft[i] > 0.5 ? 1 : 0;
  land = morphOpen(land, gw, gh, 1);
  land = morphClose(land, gw, gh, 2);
  land = dropSmallIslands(land, gw, gh, 90);

  const urban = boxBlur(boxBlur(urbanRaw, gw, gh, 1), gw, gh, 1);
  const mountainSoft = boxBlur(boxBlur(mountain, gw, gh, 4), gw, gh, 3);
  const coastDist = coastDistance(land, gw, gh);

  // Green pockets inside the grey city fabric: a mix of soft noise and the
  // painted green (parks, gardens) already present in the source map.
  const park = new Float32Array(n);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      if (land[i] < 0.5) continue;
      const u = x / (gw - 1);
      const v = y / (gh - 1);
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const green = !(b - r > 24 && b > 42) && g > r + 6 && g > b + 4 && urban[i] > 0.06;
      const n1 = valueNoise(u * 9 + 3.1, v * 8 + 7.4);
      const n2 = valueNoise(u * 23 + 13.7, v * 19 + 2.2);
      const pocket =
        smoothstep(0.56, 0.7, n1 * 0.65 + n2 * 0.35) * smoothstep(0.12, 0.4, urban[i]);
      park[i] = Math.min(1, (green ? 0.55 : 0) + pocket * 0.9);
    }
  }
  const parkSoft = boxBlur(park, gw, gh, 1);

  const height = new Float32Array(n);
  const mapW = MAP_WORLD_WIDTH;
  const mapH = (MAP_WORLD_WIDTH * ih) / iw;

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      if (land[i] < 0.5) {
        height[i] = 0;
        continue;
      }
      const u = x / (gw - 1);
      const v = y / (gh - 1);
      const d = coastDist[i];
      const coast = smoothstep(0, 1.6, d);
      const beach = smoothstep(0, 3.5, d);
      const inland = smoothstep(4, 26, d);
      const base = 0.055 + beach * 0.07 + inland * 0.075;
      const peak = Math.pow(Math.min(1, mountainSoft[i] * 1.15), 1.3) * 0.72;
      let h = (base + peak) * coast;

      // Gentle broad noise so plateaus do not look perfectly flat
      h += (valueNoise(u * 22, v * 17) - 0.5) * 0.028 * coast;
      h += (valueNoise(u * 61, v * 47) - 0.5) * 0.012 * coast;

      // Urban areas are levelled into walkable city terraces
      const uw = clamp01(urban[i] * 1.5);
      h = h * (1 - uw * 0.5) + 0.155 * (uw * 0.5);

      // Flatten landmark compounds
      for (const lm of LANDMARKS) {
        const dx = (u - lm.u) * mapW;
        const dz = (v - lm.v) * mapH;
        const dist = Math.hypot(dx, dz);
        const w = 1 - smoothstep(lm.radius * 0.3, lm.radius, dist);
        h = h * (1 - w) + lm.plateau * w;
      }

      // Taper the board edges down to the sea so the diorama sits cleanly
      const edge = 4;
      const ed = Math.min(x, y, gw - 1 - x, gh - 1 - y);
      h *= smoothstep(0, edge, ed);

      height[i] = clamp01(h);
    }
  }

  const water = new Float32Array(n);
  for (let i = 0; i < n; i++) water[i] = 1 - land[i];

  // How close a water cell is to land. Blur(land) is 0 in the open sea, so this
  // is the only mask that can hold surf right on the coastline.
  const landNear = boxBlur(land, gw, gh, 5);
  const landFar = boxBlur(land, gw, gh, 14);
  const near = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const nl = Math.max(landNear[i], landFar[i] * 0.6);
    near[i] = clamp01((0.26 + nl * 1.0) * water[i]);
  }
  const deep = boxBlur(boxBlur(boxBlur(water, gw, gh, 4), gw, gh, 4), gw, gh, 3);
  // Very wide water field: the only mask that keeps a gradient far from shore.
  // Without it the whole sea saturates at 1 and reads as one flat colour.
  const offshore = boxBlur(
    boxBlur(boxBlur(boxBlur(water, gw, gh, 9), gw, gh, 9), gw, gh, 12),
    gw,
    gh,
    14,
  );

  // Shore mask texture (flip rows so UV v=1 is the top of the image)
  //   r = how close the water is to land (surf / foam band)
  //   g = medium depth field
  //   b = very wide offshore field (keeps a gradient in the open sea)
  //   a = clean water mask (1 = water, 0 = land)
  const texData = new Uint8Array(n * 4);
  for (let y = 0; y < gh; y++) {
    const srcRow = y * gw;
    const dstRow = (gh - 1 - y) * gw;
    for (let x = 0; x < gw; x++) {
      const o = (dstRow + x) * 4;
      texData[o] = Math.round(near[srcRow + x] * 255);
      texData[o + 1] = Math.round(deep[srcRow + x] * 255);
      texData[o + 2] = Math.round(offshore[srcRow + x] * 255);
      texData[o + 3] = Math.round(water[srcRow + x] * 255);
    }
  }
  const shoreTex = new THREE.DataTexture(texData, gw, gh, THREE.RGBAFormat);
  shoreTex.magFilter = THREE.LinearFilter;
  shoreTex.minFilter = THREE.LinearFilter;
  shoreTex.needsUpdate = true;

  return {
    gw,
    gh,
    mapW,
    mapH,
    height,
    land,
    urban: urban,
    park: parkSoft,
    coastDist,
    nearShore: near,
    water,
    deep,
    shoreTex,
  };
}

/** Bilinear sample of a field at image-space UV (u: 0 left → 1 right, v: 0 top → 1 bottom). */
export function sampleField(field: TerrainField, arr: Float32Array, u: number, v: number): number {
  if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
  const fx = u * (field.gw - 1);
  const fy = v * (field.gh - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(field.gw - 1, x0 + 1);
  const y1 = Math.min(field.gh - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const a = arr[y0 * field.gw + x0];
  const b = arr[y0 * field.gw + x1];
  const c = arr[y1 * field.gw + x0];
  const d = arr[y1 * field.gw + x1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

export function worldToUV(field: TerrainField, x: number, z: number) {
  return { u: x / field.mapW + 0.5, v: z / field.mapH + 0.5 };
}

export function uvToWorld(field: TerrainField, u: number, v: number) {
  return { x: (u - 0.5) * field.mapW, z: (v - 0.5) * field.mapH };
}

export function sampleWorld(field: TerrainField, arr: Float32Array, x: number, z: number) {
  const { u, v } = worldToUV(field, x, z);
  return sampleField(field, arr, u, v);
}

export function terrainHeightAt(field: TerrainField, x: number, z: number) {
  return sampleWorld(field, field.height, x, z) * LAND_ELEVATION;
}

/** Deterministic PRNG so the fleet layout is stable between renders. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
