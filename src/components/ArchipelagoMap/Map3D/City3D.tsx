import { useMemo } from 'react';
import * as THREE from 'three';
import { CITY_ZONES, LANDMARKS } from './world';
import {
  WATER_Y,
  mulberry32,
  sampleField,
  terrainHeightAt,
  uvToWorld,
  type TerrainField,
} from './terrain';
import { ROAD_ROUTES, buildRouteCurve } from './vehicles';

/* ------------------------------------------------------------------ */
/*  Procedural facade texture (windows + tiled roof band)              */
/* ------------------------------------------------------------------ */

let facadeCache: Map<string, { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture }> | null = null;

function getFacadeTextures(kind: 'tower' | 'low') {
  if (!facadeCache) facadeCache = new Map();
  const cached = facadeCache.get(kind);
  if (cached) return cached;
  const size = 128;
  const canvas = document.createElement('canvas');
  const ecanvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  ecanvas.width = ecanvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const ectx = ecanvas.getContext('2d')!;
  const rand = mulberry32(20261207);
  const wall = kind === 'tower' ? '#eae7e0' : '#efe7d6';
  const frame = kind === 'tower' ? '#c3c9cd' : '#cdbfa4';
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, size, size);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);

  // Soft mortar mottling so a tiled wall never reads as flat paper
  for (let i = 0; i < 240; i++) {
    const a = 0.03 + rand() * 0.05;
    ctx.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '90,96,104'},${a.toFixed(3)})`;
    ctx.fillRect(rand() * size, rand() * size, 3 + rand() * 9, 2 + rand() * 5);
  }

  // The tile maps to a fixed world patch (see makeBuildingGeometry), so every
  // window keeps the same real-world size no matter how tall the building is.
  const rows = 4;
  const cols = 4;
  const margin = 5;
  const pitchX = (size - margin * 2) / cols;
  const pitchY = (size - margin * 2) / rows;
  const winW = pitchX - 10;
  const winH = pitchY - 11;
  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const x = margin + cx * pitchX + 5;
      const y = margin + ry * pitchY + 6;
      const r = rand();
      const lit = r < 0.26;
      const cool = r > 0.9;

      // window frame / mullion
      ctx.fillStyle = frame;
      ctx.fillRect(x - 2, y - 2, winW + 4, winH + 4);

      // glass: sky reflection at the head, dark at the sill
      const g = ctx.createLinearGradient(0, y, 0, y + winH);
      if (lit) {
        g.addColorStop(0, '#ffd79a');
        g.addColorStop(1, '#e59b4e');
      } else if (cool) {
        g.addColorStop(0, '#bfe4ef');
        g.addColorStop(1, '#5d8494');
      } else {
        g.addColorStop(0, '#7e929d');
        g.addColorStop(0.55, '#4a5763');
        g.addColorStop(1, '#2f3841');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x, y, winW, winH);

      // mullion bar + head shadow so the glass has a frame in shadow
      ctx.fillStyle = 'rgba(255,255,255,0.30)';
      ctx.fillRect(x, y, winW, 1);
      ctx.fillStyle = 'rgba(30,36,42,0.30)';
      ctx.fillRect(x, y + winH - 1, winW, 1);
      ctx.fillRect(x + winW / 2 - 0.5, y, 1, winH);

      // slab edge line between floors
      ctx.fillStyle = 'rgba(84,90,98,0.16)';
      ctx.fillRect(0, Math.round(margin + ry * pitchY + pitchY - 3), size, 2);

      if (lit || cool) {
        ectx.fillStyle = lit ? '#ffbe68' : '#5fa8c8';
        ectx.fillRect(x, y, winW, winH);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  const emissive = new THREE.CanvasTexture(ecanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  emissive.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  emissive.anisotropy = 4;
  map.needsUpdate = true;
  emissive.needsUpdate = true;
  const result = { map, emissive };
  facadeCache.set(kind, result);
  return result;
}

/* ------------------------------------------------------------------ */
/*  Shared geometry                                                    */
/* ------------------------------------------------------------------ */

function makeBuildingGeometry() {
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  // +Y and -Y faces sample the plain roof band (top 6 px of the texture)
  for (let i = 8; i < 16; i++) uv.setXY(i, 0.5, 0.985);
  geo.translate(0, 0.5, 0);
  return geo;
}

/* ------------------------------------------------------------------ */
/*  Building placement                                                 */
/* ------------------------------------------------------------------ */

type BuildingType = 'tower' | 'mid' | 'low';

interface BuildingDef {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rot: number;
  color: THREE.Color;
  type: BuildingType;
}

interface RoofDef {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rot: number;
  color: string;
}

interface AntennaDef {
  x: number;
  y: number;
  z: number;
  h: number;
}

// Soluk kum-gri yerine hafif yesil/mavi tonlu, aydinik bir palet: ada dokusu
// icinde binalar "beton yigini" degil, sicak gunes altinda yikanan sehir gibi okunssun.
const TOWER_COLORS = ['#dfeaf0', '#c8dce8', '#e9f2f6', '#aec8d9', '#eeddb0', '#c2d9e2'];
const MID_COLORS = ['#efe8da', '#e0dacd', '#d8d2c7', '#f6f0e2', '#d2cec6', '#eadcc4'];
const LOW_COLORS = ['#f0dfc2', '#e2cdae', '#f7ecd9', '#dbb59b', '#efe5d4', '#d8c8ae'];

function pick(rand: () => number, arr: string[]) {
  return new THREE.Color(arr[Math.floor(rand() * arr.length)]);
}

function buildRoadIndex(field: TerrainField) {
  const cell = 0.5;
  const map = new Map<string, { x: number; z: number }[]>();
  const key = (cx: number, cz: number) => `${cx},${cz}`;
  for (const route of ROAD_ROUTES) {
    const { curve, length } = buildRouteCurve(route, field);
    const n = Math.max(24, Math.round(length * 24));
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt((i / n) % 1);
      const cx = Math.floor(p.x / cell);
      const cz = Math.floor(p.z / cell);
      const k = key(cx, cz);
      const arr = map.get(k);
      if (arr) arr.push({ x: p.x, z: p.z });
      else map.set(k, [{ x: p.x, z: p.z }]);
    }
  }
  return (x: number, z: number, radius: number) => {
    const r = Math.ceil(radius / cell);
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    for (let dx = -r; dx <= r; dx++) {
      for (let dz = -r; dz <= r; dz++) {
        const arr = map.get(key(cx + dx, cz + dz));
        if (!arr) continue;
        for (const p of arr) {
          if ((p.x - x) ** 2 + (p.z - z) ** 2 < radius * radius) return true;
        }
      }
    }
    return false;
  };
}

function slopeOk(field: TerrainField, x: number, z: number) {
  const a = terrainHeightAt(field, x + 0.08, z);
  const b = terrainHeightAt(field, x - 0.08, z);
  const c = terrainHeightAt(field, x, z + 0.08);
  const d = terrainHeightAt(field, x, z - 0.08);
  return Math.max(a, b, c, d) - Math.min(a, b, c, d) < 0.2;
}

function generateCity(field: TerrainField) {
  const rand = mulberry32(481516);
  const nearRoad = buildRoadIndex(field);
  const buildings: BuildingDef[] = [];
  const roofs: RoofDef[] = [];
  const antennas: AntennaDef[] = [];

  const add = (
    x: number,
    z: number,
    zoneStyle: string,
    zoneMax: number,
    zoneAngle?: number,
    typeHint?: BuildingType
  ) => {
    const u = x / field.mapW + 0.5;
    const v = z / field.mapH + 0.5;
    if (u < 0.02 || u > 0.98 || v < 0.02 || v > 0.98) return;
    if (sampleField(field, field.land, u, v) < 0.5) return;
    if (sampleField(field, field.coastDist, u, v) < 2.4) return;
    const parkHere = sampleField(field, field.park, u, v);
    if (parkHere > 0.5) return;
    const y = terrainHeightAt(field, x, z);
    if (y < WATER_Y + 0.08) return;
    if (!slopeOk(field, x, z)) return;
    if (nearRoad(x, z, 0.15)) return;
    for (const lm of LANDMARKS) {
      const c = uvToWorld(field, lm.u, lm.v);
      const clear = lm.style === 'resort' ? lm.radius * 1.12 : lm.style === 'culture' ? lm.radius * 1.04 : lm.radius * 0.8;
      if ((c.x - x) ** 2 + (c.z - z) ** 2 < clear * clear) return;
    }

    let type: BuildingType = typeHint ?? 'low';
    if (!typeHint) {
      const r = rand();
      if (zoneStyle === 'finance') type = r < 0.55 ? 'tower' : 'mid';
      else if (zoneStyle === 'culture') type = r < 0.18 ? 'mid' : 'low';
      else if (zoneStyle === 'military' || zoneStyle === 'industry') type = r < 0.22 ? 'mid' : 'low';
      else if (zoneStyle === 'tech') type = r < 0.3 ? 'mid' : 'low';
      else if (zoneStyle === 'resort') type = r < 0.16 ? 'mid' : 'low';
      else type = r < 0.28 ? 'mid' : 'low';
    }

    let w: number;
    let d: number;
    let h: number;
    if (type === 'tower') {
      w = 0.11 + rand() * 0.085;
      d = 0.11 + rand() * 0.085;
      h = 1.15 + rand() * 1.2;
      if (rand() < 0.22) h += 0.5;
      h = Math.min(h, Math.max(0.95, zoneMax));
      if (zoneStyle !== 'finance') h *= 0.78;
    } else if (type === 'mid') {
      w = 0.105 + rand() * 0.06;
      d = 0.105 + rand() * 0.06;
      h = 0.38 + rand() * 0.46;
      h = Math.min(h, Math.max(0.34, zoneMax * 0.72));
    } else {
      w = 0.085 + rand() * 0.06;
      d = 0.085 + rand() * 0.06;
      h = 0.17 + rand() * 0.22;
      h = Math.min(h, Math.max(0.17, zoneMax * 0.45));
    }
    if (w > 0.15) d = Math.min(d, 0.15);

    const color =
      type === 'tower'
        ? pick(rand, TOWER_COLORS)
        : type === 'mid'
        ? pick(rand, MID_COLORS)
        : pick(rand, LOW_COLORS);
    const rot = (zoneAngle ?? 0) + (rand() - 0.5) * 0.18;

    buildings.push({ x, y, z, w, h, d, rot, color, type });
    const roofTone =
      type === 'low'
        ? rand() < 0.55
          ? ['#9a5d45', '#8d5742', '#a76a4d', '#7e5a4a'][Math.floor(rand() * 4)]
          : ['#aca293', '#9a9286', '#c0b4a2'][Math.floor(rand() * 3)]
        : ['#aeb6be', '#c3cad1', '#8e97a0', '#d4d8dc'][Math.floor(rand() * 4)];
    roofs.push({
      x,
      y: y + h,
      z,
      w: type === 'low' ? w * 1.03 : w * (0.4 + rand() * 0.25),
      h: type === 'low' ? 0.018 : 0.025 + rand() * 0.03,
      d: type === 'low' ? d * 1.03 : d * (0.4 + rand() * 0.25),
      rot,
      color: roofTone,
    });
    if (type === 'tower' && rand() < 0.6) {
      antennas.push({ x, y: y + h, z, h: 0.12 + rand() * 0.34 });
    }
  };

  // Dense, grid-aligned districts around the six strategic locations
  for (const zone of CITY_ZONES) {
    const c = uvToWorld(field, zone.u, zone.v);
    const cos = Math.cos(zone.angle);
    const sin = Math.sin(zone.angle);
    const r = zone.radius;
    const step = zone.step;
    for (let gx = -r; gx <= r; gx += step) {
      for (let gz = -r; gz <= r; gz += step) {
        if (gx * gx + gz * gz > r * r) continue;
        const lx = gx + (rand() - 0.5) * step * 0.32;
        const lz = gz + (rand() - 0.5) * step * 0.32;
        const x = c.x + lx * cos - lz * sin;
        const z = c.z + lx * sin + lz * cos;
        const dist = Math.hypot(lx, lz) / r;
        const falloff = 1 - Math.max(0, (dist - 0.55) / 0.45);
        if (rand() > zone.density * falloff) continue;
        add(x, z, zone.style, zone.maxHeight, zone.angle);
      }
    }
  }

  // Filler fabric in the painted city areas outside the main districts
  const inZone = (x: number, z: number) => {
    for (const zone of CITY_ZONES) {
      const c = uvToWorld(field, zone.u, zone.v);
      if ((c.x - x) ** 2 + (c.z - z) ** 2 < (zone.radius * 1.05) ** 2) return true;
    }
    return false;
  };
  const step = 0.27;
  for (let x = -field.mapW / 2 + 0.4; x < field.mapW / 2 - 0.4; x += step) {
    for (let z = -field.mapH / 2 + 0.4; z < field.mapH / 2 - 0.4; z += step) {
      const px = x + (rand() - 0.5) * step * 0.6;
      const pz = z + (rand() - 0.5) * step * 0.6;
      if (inZone(px, pz)) continue;
      const u = px / field.mapW + 0.5;
      const v = pz / field.mapH + 0.5;
      const urban = sampleField(field, field.urban, u, v);
      if (urban < 0.3) continue;
      if (rand() > urban * 0.82) continue;
      add(px, pz, 'urban', 0.62);
    }
  }

  return { buildings, roofs, antennas };
}

function makeInstanced(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  items: BuildingDef[],
  opts: { castShadow?: boolean; receiveShadow?: boolean } = {}
) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const dummy = new THREE.Object3D();
  items.forEach((b, i) => {
    dummy.position.set(b.x, b.y - 0.01, b.z);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, b.color);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = opts.castShadow ?? true;
  mesh.receiveShadow = opts.receiveShadow ?? true;
  mesh.frustumCulled = false;
  mesh.name = 'APG-Buildings';
  return mesh;
}

export function City({ field }: { field: TerrainField }) {
  const data = useMemo(() => generateCity(field), [field]);
  const towerTextures = useMemo(() => getFacadeTextures('tower'), []);
  const lowTextures = useMemo(() => getFacadeTextures('low'), []);
  const buildingGeo = useMemo(() => makeBuildingGeometry(), []);

  const towerMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: towerTextures.map,
        emissiveMap: towerTextures.emissive,
        emissive: new THREE.Color('#ffd9a0'),
        emissiveIntensity: 1.25,
        roughness: 0.3,
        metalness: 0.35,
      }),
    [towerTextures]
  );
  const midMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: towerTextures.map,
        emissiveMap: towerTextures.emissive,
        emissive: new THREE.Color('#ffd9a0'),
        emissiveIntensity: 1.0,
        roughness: 0.55,
        metalness: 0.12,
      }),
    [towerTextures]
  );
  const lowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: lowTextures.map,
        emissiveMap: lowTextures.emissive,
        emissive: new THREE.Color('#ffcf94'),
        emissiveIntensity: 0.75,
        roughness: 0.72,
        metalness: 0.05,
      }),
    [lowTextures]
  );

  const towers = useMemo(
    () => data.buildings.filter((b) => b.type === 'tower'),
    [data.buildings]
  );
  const mids = useMemo(() => data.buildings.filter((b) => b.type === 'mid'), [data.buildings]);
  const lows = useMemo(() => data.buildings.filter((b) => b.type === 'low'), [data.buildings]);

  const towerMesh = useMemo(
    () => (towers.length ? makeInstanced(buildingGeo, towerMat, towers) : null),
    [buildingGeo, towerMat, towers]
  );
  const midMesh = useMemo(
    () => (mids.length ? makeInstanced(buildingGeo, midMat, mids) : null),
    [buildingGeo, midMat, mids]
  );
  const lowMesh = useMemo(
    () => (lows.length ? makeInstanced(buildingGeo, lowMat, lows, { castShadow: false }) : null),
    [buildingGeo, lowMat, lows]
  );

  const roofMesh = useMemo(() => {
    if (!data.roofs.length) return null;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.72, metalness: 0.12 });
    const mesh = new THREE.InstancedMesh(geo, mat, data.roofs.length);
    const dummy = new THREE.Object3D();
    data.roofs.forEach((r, i) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(0, r.rot, 0);
      dummy.scale.set(r.w, r.h, r.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mesh.setColorAt(i, new THREE.Color(r.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [data.roofs]);

  const antennaMesh = useMemo(() => {
    if (!data.antennas.length) return null;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 5);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({ color: '#c9d2da', metalness: 0.7, roughness: 0.35 });
    const mesh = new THREE.InstancedMesh(geo, mat, data.antennas.length);
    const dummy = new THREE.Object3D();
    data.antennas.forEach((a, i) => {
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.006, a.h, 0.006);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [data.antennas]);

  return (
    <group>
      {towerMesh && <primitive object={towerMesh} />}
      {midMesh && <primitive object={midMesh} />}
      {lowMesh && <primitive object={lowMesh} />}
      {roofMesh && <primitive object={roofMesh} />}
      {antennaMesh && <primitive object={antennaMesh} />}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Trees & palms                                                      */
/* ------------------------------------------------------------------ */

function generateTrees(field: TerrainField) {
  const rand = mulberry32(77441);
  const nearRoad = buildRoadIndex(field);
  const trees: { x: number; y: number; z: number; s: number; c: THREE.Color }[] = [];
  const step = 0.3;
  for (let x = -field.mapW / 2 + 0.5; x < field.mapW / 2 - 0.5; x += step) {
    for (let z = -field.mapH / 2 + 0.5; z < field.mapH / 2 - 0.5; z += step) {
      const px = x + (rand() - 0.5) * step * 0.8;
      const pz = z + (rand() - 0.5) * step * 0.8;
      const u = px / field.mapW + 0.5;
      const v = pz / field.mapH + 0.5;
      if (sampleField(field, field.land, u, v) < 0.5) continue;
      if (sampleField(field, field.coastDist, u, v) < 2.6) continue;
      const urban = sampleField(field, field.urban, u, v);
      const park = sampleField(field, field.park, u, v);
      if (urban > 0.3 && park < 0.4) continue;
      if (park < 0.4 && rand() > 0.44) continue;
      if (urban > 0.3 && rand() > 0.72) continue;
      const y = terrainHeightAt(field, px, pz);
      if (y < WATER_Y + 0.1) continue;
      if (!slopeOk(field, px, pz)) continue;
      if (nearRoad(px, pz, 0.17)) continue;
      let blocked = false;
      for (const lm of LANDMARKS) {
        const c = uvToWorld(field, lm.u, lm.v);
        if ((c.x - px) ** 2 + (c.z - pz) ** 2 < (lm.radius * 1.02) ** 2) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      const tones = ['#4f8a45', '#63a850', '#3f7540', '#7ab95d', '#57a05a'];
      trees.push({
        x: px,
        y,
        z: pz,
        s: 0.5 + rand() * 0.35,
        c: new THREE.Color(tones[Math.floor(rand() * tones.length)]),
      });
    }
  }
  return trees.slice(0, 780);
}

export function Trees({ field }: { field: TerrainField }) {
  const trees = useMemo(() => generateTrees(field), [field]);

  const { trunkMesh, crownMesh } = useMemo(() => {
    const trunkGeo = new THREE.CylinderGeometry(0.0034, 0.0055, 0.066, 5);
    trunkGeo.translate(0, 0.033, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6b4c2f', roughness: 0.95 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trees.length);

    const crownGeo = new THREE.IcosahedronGeometry(0.048, 0);
    crownGeo.scale(1, 1.36, 1);
    crownGeo.translate(0, 0.11, 0);
    const crownMat = new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true });
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, trees.length);

    const dummy = new THREE.Object3D();
    trees.forEach((t, i) => {
      dummy.position.set(t.x, t.y - 0.01, t.z);
      dummy.rotation.set(0, (t.x * 7 + t.z * 13) % (Math.PI * 2), 0);
      dummy.scale.setScalar(t.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      crowns.setMatrixAt(i, dummy.matrix);
      crowns.setColorAt(i, t.c);
    });
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.castShadow = true;
    crowns.castShadow = true;
    trunks.frustumCulled = false;
    crowns.frustumCulled = false;
    return { trunkMesh: trunks, crownMesh: crowns };
  }, [trees]);

  return (
    <group>
      <primitive object={trunkMesh} />
      <primitive object={crownMesh} />
    </group>
  );
}

export function Palms({ field }: { field: TerrainField }) {
  const palms = useMemo(() => {
    const rand = mulberry32(99413);
    const nearRoad = buildRoadIndex(field);
    const marina = LANDMARKS.find((l) => l.id === 'yesilim-marina')!;
    const c = uvToWorld(field, marina.u, marina.v);
    const list: { x: number; y: number; z: number; s: number }[] = [];
    for (let i = 0; i < 160 && list.length < 34; i++) {
      const a = rand() * Math.PI * 2;
      const r = 0.7 + rand() * 2.1;
      const x = c.x + Math.cos(a) * r;
      const z = c.z + Math.sin(a) * r;
      const u = x / field.mapW + 0.5;
      const v = z / field.mapH + 0.5;
      if (sampleField(field, field.land, u, v) < 0.5) continue;
      if (sampleField(field, field.urban, u, v) > 0.35) continue;
      if (nearRoad(x, z, 0.1)) continue;
      const y = terrainHeightAt(field, x, z);
      if (y < WATER_Y + 0.05) continue;
      list.push({ x, y, z, s: 0.42 + rand() * 0.2 });
    }
    return list;
  }, [field]);

  const { trunkMesh, leafMesh } = useMemo(() => {
    const trunkGeo = new THREE.CylinderGeometry(0.0055, 0.009, 0.14, 5);
    trunkGeo.translate(0, 0.07, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#6f5336', roughness: 0.95 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);

    const leafGeo = new THREE.BoxGeometry(0.019, 0.0025, 0.11);
    leafGeo.translate(0, 0, 0.055);
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4f8f55', roughness: 0.85, flatShading: true });
    const leaves = new THREE.InstancedMesh(leafGeo, leafMat, palms.length * 7);

    const dummy = new THREE.Object3D();
    let li = 0;
    palms.forEach((p, i) => {
      dummy.position.set(p.x, p.y - 0.01, p.z);
      dummy.rotation.set(0.06, (p.x + p.z) % Math.PI, 0.05);
      dummy.scale.setScalar(p.s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2 + i * 0.4;
        dummy.position.set(p.x, p.y + 0.135 * p.s, p.z);
        dummy.rotation.set(-0.18, a, 0, 'YXZ');
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        leaves.setMatrixAt(li++, dummy.matrix);
        leaves.setColorAt(li - 1, new THREE.Color(k % 2 ? '#4c8a4f' : '#3d7444'));
      }
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
    trunks.castShadow = true;
    leaves.castShadow = true;
    trunks.frustumCulled = false;
    leaves.frustumCulled = false;
    return { trunkMesh: trunks, leafMesh: leaves };
  }, [palms]);

  if (!palms.length) return null;
  return (
    <group>
      <primitive object={trunkMesh} />
      <primitive object={leafMesh} />
    </group>
  );
}
