/* ------------------------------------------------------------------ */
/*  World data for the 3D APG archipelago                              */
/*  Coordinates are UV (u: 0 left → 1 right, v: 0 top → 1 bottom)      */
/* ------------------------------------------------------------------ */

export interface LandmarkDef {
  id: string;
  name: string;
  u: number;
  v: number;
  /** Flattened plateau height, normalised 0..1 (multiplied by LAND_ELEVATION) */
  plateau: number;
  /** Flatten radius in world units */
  radius: number;
  /** Height of the floating beacon / label above the terrain, world units */
  beaconLift: number;
  /** Y rotation of the landmark group */
  rotation: number;
  style: 'finance' | 'culture' | 'military' | 'tech' | 'industry' | 'resort';
}

export const LANDMARKS: LandmarkDef[] = [
  {
    id: 'central-finance',
    name: 'Merkez Finans Kuleleri',
    u: 0.52,
    v: 0.41,
    plateau: 0.16,
    radius: 0.9,
    beaconLift: 3.45,
    rotation: 0.35,
    style: 'finance',
  },
  {
    id: 'stadium-island',
    name: 'Kuzey Stadyum & Kültür Adası',
    u: 0.16,
    v: 0.17,
    plateau: 0.12,
    radius: 1.05,
    beaconLift: 1.1,
    rotation: -0.2,
    style: 'culture',
  },
  {
    id: 'defense-harbor',
    name: 'Kızıl Kubbe Savunma Limanı',
    u: 0.24,
    v: 0.47,
    plateau: 0.12,
    radius: 0.85,
    beaconLift: 1.15,
    rotation: 0.18,
    style: 'military',
  },
  {
    id: 'observatory-hills',
    name: 'Gözlemevi & Yazılım Vadisi',
    u: 0.17,
    v: 0.74,
    plateau: 0.4,
    radius: 0.75,
    beaconLift: 1.5,
    rotation: 0.5,
    style: 'tech',
  },
  {
    id: 'eastern-energy',
    name: 'Doğu Enerji & Maden Kıyısı',
    u: 0.78,
    v: 0.25,
    plateau: 0.12,
    radius: 1.0,
    beaconLift: 1.5,
    rotation: -0.28,
    style: 'industry',
  },
  {
    id: 'yesilim-marina',
    name: 'Yeşilim Yat Limanı & İkiz Adalar',
    u: 0.82,
    v: 0.79,
    plateau: 0.09,
    radius: 0.95,
    beaconLift: 1.45,
    rotation: 0.15,
    style: 'resort',
  },
];

export interface CityZone {
  u: number;
  v: number;
  /** Radius in world units */
  radius: number;
  angle: number;
  density: number;
  maxHeight: number;
  style: 'finance' | 'culture' | 'military' | 'tech' | 'industry' | 'resort' | 'urban';
  /** Grid spacing in world units */
  step: number;
}

export const CITY_ZONES: CityZone[] = [
  { u: 0.52, v: 0.42, radius: 1.45, angle: 0.3, density: 0.98, maxHeight: 2.6, style: 'finance', step: 0.19 },
  { u: 0.16, v: 0.17, radius: 1.7, angle: -0.18, density: 0.72, maxHeight: 0.75, style: 'culture', step: 0.2 },
  { u: 0.24, v: 0.47, radius: 1.25, angle: 0.12, density: 0.78, maxHeight: 0.7, style: 'military', step: 0.19 },
  { u: 0.17, v: 0.74, radius: 1.55, angle: 0.4, density: 0.55, maxHeight: 0.8, style: 'tech', step: 0.22 },
  { u: 0.23, v: 0.8, radius: 2.0, angle: 0.08, density: 0.66, maxHeight: 0.65, style: 'urban', step: 0.2 },
  { u: 0.78, v: 0.25, radius: 1.6, angle: -0.24, density: 0.78, maxHeight: 0.9, style: 'industry', step: 0.2 },
  { u: 0.72, v: 0.18, radius: 1.7, angle: 0.42, density: 0.68, maxHeight: 0.9, style: 'urban', step: 0.21 },
  { u: 0.82, v: 0.79, radius: 1.5, angle: 0.16, density: 0.58, maxHeight: 0.5, style: 'resort', step: 0.23 },
];

export const LANDMARK_BY_ID = Object.fromEntries(LANDMARKS.map((l) => [l.id, l])) as Record<
  string,
  LandmarkDef
>;
