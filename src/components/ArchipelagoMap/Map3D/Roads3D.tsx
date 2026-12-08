import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD_ROUTES, buildRouteCurve } from './vehicles';
import { WATER_Y, terrainHeightAt, type TerrainField } from './terrain';

const UP = new THREE.Vector3(0, 1, 0);
const ROAD_HALF = 0.074;
const ROAD_THICK = 0.018;

interface Sample {
  p: THREE.Vector3;
  t: THREE.Vector3;
  r: THREE.Vector3;
  bridge: boolean;
}

interface PillarDef {
  x: number;
  z: number;
  h: number;
}

interface PostDef {
  x: number;
  y: number;
  z: number;
  h: number;
}

interface BeamDef {
  x: number;
  y: number;
  z: number;
  rotY: number;
}

interface LightDef {
  x: number;
  y: number;
  z: number;
}

function buildRoadData(field: TerrainField) {
  const roadGeos: THREE.BufferGeometry[] = [];
  const centerGeos: THREE.BufferGeometry[] = [];
  const curbGeos: THREE.BufferGeometry[] = [];
  const railGeos: THREE.BufferGeometry[] = [];
  const pillars: PillarDef[] = [];
  const posts: PostDef[] = [];
  const beams: BeamDef[] = [];
  const lights: LightDef[] = [];
  const cablePts: number[] = [];

  for (const route of ROAD_ROUTES) {
    const { curve, length } = buildRouteCurve(route, field);
    const n = Math.max(80, Math.min(520, Math.round(length * 40)));
    const samples: Sample[] = [];

    for (let i = 0; i < n; i++) {
      const t = route.closed ? i / n : i / (n - 1);
      const p = curve.getPointAt(t);
      const terrain = terrainHeightAt(field, p.x, p.z);
      const y = Math.max(route.bridgeDeckY, terrain);
      const bridge = y - terrain > 0.045;
      const tangent = curve.getTangentAt(t);
      tangent.y = 0;
      if (tangent.lengthSq() < 1e-8) tangent.set(0, 0, 1);
      tangent.normalize();
      const right = new THREE.Vector3().crossVectors(tangent, UP).normalize();
      p.y = y;
      samples.push({ p, t: tangent, r: right, bridge });
    }

    // --- road deck with side walls ---
    const verts: number[] = [];
    for (const s of samples) {
      const lx = s.p.x - s.r.x * ROAD_HALF;
      const lz = s.p.z - s.r.z * ROAD_HALF;
      const rx = s.p.x + s.r.x * ROAD_HALF;
      const rz = s.p.z + s.r.z * ROAD_HALF;
      const y = s.p.y + 0.012;
      verts.push(lx, y, lz, rx, y, rz, lx, y - ROAD_THICK, lz, rx, y - ROAD_THICK, rz);
    }
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 4;
      const b = a + 4;
      // top
      idx.push(a, a + 1, b, a + 1, b + 1, b);
      // left side
      idx.push(a, b, a + 2, b, b + 2, a + 2);
      // right side
      idx.push(a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    roadGeo.setIndex(idx);
    roadGeos.push(roadGeo);

    // --- pale stone sidewalks on both sides ---
    const kx: number[] = [];
    for (const s of samples) {
      const y = s.p.y + 0.015;
      const inner = ROAD_HALF;
      const outer = ROAD_HALF + 0.02;
      kx.push(
        s.p.x - s.r.x * outer,
        y,
        s.p.z - s.r.z * outer,
        s.p.x - s.r.x * inner,
        y,
        s.p.z - s.r.z * inner,
        s.p.x + s.r.x * inner,
        y,
        s.p.z + s.r.z * inner,
        s.p.x + s.r.x * outer,
        y,
        s.p.z + s.r.z * outer
      );
    }
    const kIdx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 4;
      const b = a + 4;
      kIdx.push(a, a + 1, b, a + 1, b + 1, b);
      kIdx.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
    }
    const kGeo = new THREE.BufferGeometry();
    kGeo.setAttribute('position', new THREE.Float32BufferAttribute(kx, 3));
    kGeo.setIndex(kIdx);
    curbGeos.push(kGeo);

    // --- dashed gold centre line ---
    const cVerts: number[] = [];
    for (const s of samples) {
      const w = 0.008;
      cVerts.push(
        s.p.x - s.r.x * w,
        s.p.y + 0.026,
        s.p.z - s.r.z * w,
        s.p.x + s.r.x * w,
        s.p.y + 0.026,
        s.p.z + s.r.z * w
      );
    }
    const cIdx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      if (Math.floor(i / 3) % 2 !== 0) continue;
      const a = i * 2;
      const b = a + 2;
      cIdx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const cGeo = new THREE.BufferGeometry();
    cGeo.setAttribute('position', new THREE.Float32BufferAttribute(cVerts, 3));
    cGeo.setIndex(cIdx);
    centerGeos.push(cGeo);

    // --- bridge spans: railings, pillars, towers, cables ---
    let i = 0;
    while (i < n) {
      if (!samples[i].bridge) {
        i++;
        continue;
      }
      const start = i;
      while (i < n && samples[i].bridge) i++;
      const end = i - 1;
      if (end <= start) continue;
      const spanLen = samples[start].p.distanceTo(samples[end].p);

      // Raised gold railings along both deck edges
      const rVerts: number[] = [];
      for (let k = start; k <= end; k++) {
        const s = samples[k];
        const y = s.p.y + 0.075;
        const hw = ROAD_HALF + 0.014;
        const w = 0.008;
        rVerts.push(
          s.p.x - s.r.x * hw - s.r.x * w,
          y,
          s.p.z - s.r.z * hw - s.r.z * w,
          s.p.x - s.r.x * hw + s.r.x * w,
          y,
          s.p.z - s.r.z * hw + s.r.z * w,
          s.p.x + s.r.x * hw - s.r.x * w,
          y,
          s.p.z + s.r.z * hw - s.r.z * w,
          s.p.x + s.r.x * hw + s.r.x * w,
          y,
          s.p.z + s.r.z * hw + s.r.z * w
        );
      }
      const rIdx: number[] = [];
      const segs = end - start;
      for (let k = 0; k < segs; k++) {
        const a = k * 4;
        const b = a + 4;
        rIdx.push(a, a + 1, b, a + 1, b + 1, b);
        rIdx.push(a + 2, b + 2, a + 3, a + 3, b + 2, b + 3);
      }
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
      rGeo.setIndex(rIdx);
      railGeos.push(rGeo);

      // Piers
      const step = 0.55;
      const count = Math.max(1, Math.floor(spanLen / step));
      for (let k = 1; k <= count; k++) {
        const idxF = start + ((end - start) * k) / (count + 1);
        const s0 = samples[Math.floor(idxF)];
        const s1 = samples[Math.min(end, Math.floor(idxF) + 1)];
        const fr = idxF - Math.floor(idxF);
        const x = s0.p.x + (s1.p.x - s0.p.x) * fr;
        const z = s0.p.z + (s1.p.z - s0.p.z) * fr;
        const deck = s0.p.y + (s1.p.y - s0.p.y) * fr;
        const h = deck - WATER_Y + 0.02;
        for (const side of [-1, 1]) {
          pillars.push({
            x: x + s0.r.x * side * ROAD_HALF * 0.72,
            z: z + s0.r.z * side * ROAD_HALF * 0.72,
            h,
          });
        }
      }

      // Cable-stayed towers on long spans
      if (spanLen > 0.9) {
        const towerH = 0.5;
        for (const frac of [0.32, 0.68]) {
          const idxF = start + (end - start) * frac;
          const s0 = samples[Math.floor(idxF)];
          const s1 = samples[Math.min(end, Math.floor(idxF) + 1)];
          const fr = idxF - Math.floor(idxF);
          const x = s0.p.x + (s1.p.x - s0.p.x) * fr;
          const z = s0.p.z + (s1.p.z - s0.p.z) * fr;
          const deck = s0.p.y + (s1.p.y - s0.p.y) * fr;
          const rotY = Math.atan2(s0.t.x, s0.t.z);

          for (const side of [-1, 1]) {
            const px = x + s0.r.x * side * (ROAD_HALF + 0.012);
            const pz = z + s0.r.z * side * (ROAD_HALF + 0.012);
            posts.push({ x: px, y: deck, z: pz, h: towerH });
            const topX = px;
            const topY = deck + towerH;
            const topZ = pz;
            // fan of cables down to the deck
            for (let k = -6; k <= 6; k++) {
              if (k === 0) continue;
              const targetF = frac + k * 0.028;
              if (targetF < 0 || targetF > 1) continue;
              const tIdx = start + (end - start) * targetF;
              const a0 = samples[Math.max(start, Math.min(end, Math.floor(tIdx)))];
              const a1 = samples[Math.max(start, Math.min(end, Math.floor(tIdx) + 1))];
              const af = tIdx - Math.floor(tIdx);
              const dx = a0.p.x + (a1.p.x - a0.p.x) * af;
              const dz = a0.p.z + (a1.p.z - a0.p.z) * af;
              const dy = a0.p.y + (a1.p.y - a0.p.y) * af + 0.045;
              cablePts.push(topX, topY, topZ, dx + a0.r.x * side * ROAD_HALF, dy, dz + a0.r.z * side * ROAD_HALF);
            }
          }
          beams.push({ x, y: deck + towerH - 0.015, z, rotY });
        }
      }
    }

    // --- street lights along every segment (bridges get a golden run too) ---
    const lightStep = Math.max(8, Math.round(0.5 / (length / n)));
    for (let k = 4; k < n - 4; k += lightStep) {
      const s = samples[k];
      const side = (k / lightStep) % 2 < 1 ? 1 : -1;
      lights.push({
        x: s.p.x + s.r.x * side * (ROAD_HALF + 0.014),
        y: s.p.y + 0.012,
        z: s.p.z + s.r.z * side * (ROAD_HALF + 0.014),
      });
    }
  }

  const road = mergeGeometries(roadGeos, false);
  if (road) road.computeVertexNormals();
  const center = mergeGeometries(centerGeos, false);
  const curb = mergeGeometries(curbGeos, false);
  const rail = mergeGeometries(railGeos, false);
  const cables = new Float32Array(cablePts);

  return { road, center, curb, rail, cables, pillars, posts, beams, lights };
}

export function RoadNetwork({ field }: { field: TerrainField }) {
  const data = useMemo(() => buildRoadData(field), [field]);

  const roadMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#3a414a',
        roughness: 0.8,
        metalness: 0.14,
        side: THREE.DoubleSide,
      }),
    []
  );
  const curbMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#c9c0ad',
        roughness: 0.9,
        metalness: 0.02,
        side: THREE.DoubleSide,
      }),
    []
  );
  const centerMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f0c75e',
        toneMapped: false,
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
      }),
    []
  );
  const railMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#f6d98c',
        toneMapped: false,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      }),
    []
  );

  const pillarMesh = useMemo(() => {
    if (!data.pillars.length) return null;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 6);
    const mat = new THREE.MeshStandardMaterial({ color: '#6e737a', roughness: 0.85, metalness: 0.1 });
    const mesh = new THREE.InstancedMesh(geo, mat, data.pillars.length);
    const dummy = new THREE.Object3D();
    data.pillars.forEach((p, i) => {
      dummy.position.set(p.x, WATER_Y + p.h / 2 - 0.02, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.019, p.h, 0.019);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [data.pillars]);

  const postMesh = useMemo(() => {
    if (!data.posts.length) return null;
    const geo = new THREE.CylinderGeometry(1, 1, 1, 6);
    geo.translate(0, 0.5, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: '#c9a34a',
      metalness: 0.75,
      roughness: 0.3,
      emissive: '#3a2a08',
      emissiveIntensity: 0.5,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, data.posts.length);
    const dummy = new THREE.Object3D();
    data.posts.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.012, p.h, 0.012);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [data.posts]);

  const beamMesh = useMemo(() => {
    if (!data.beams.length) return null;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.8, roughness: 0.28 });
    const mesh = new THREE.InstancedMesh(geo, mat, data.beams.length);
    const dummy = new THREE.Object3D();
    data.beams.forEach((b, i) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, b.rotY, 0);
      dummy.scale.set(0.19, 0.018, 0.022);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [data.beams]);

  const cableMesh = useMemo(() => {
    if (!data.cables.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data.cables, 3));
    const mat = new THREE.LineBasicMaterial({
      color: '#e9c15c',
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    return new THREE.LineSegments(geo, mat);
  }, [data.cables]);

  const lightPoleMesh = useMemo(() => {
    if (!data.lights.length) return null;
    const geo = new THREE.CylinderGeometry(0.0035, 0.0045, 0.115, 5);
    geo.translate(0, 0.0575, 0);
    const mat = new THREE.MeshStandardMaterial({ color: '#3f4752', metalness: 0.5, roughness: 0.5 });
    const mesh = new THREE.InstancedMesh(geo, mat, data.lights.length);
    const dummy = new THREE.Object3D();
    data.lights.forEach((l, i) => {
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [data.lights]);

  const lampMesh = useMemo(() => {
    if (!data.lights.length) return null;
    const geo = new THREE.SphereGeometry(0.014, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: '#ffd98b', toneMapped: false });
    const mesh = new THREE.InstancedMesh(geo, mat, data.lights.length);
    const dummy = new THREE.Object3D();
    data.lights.forEach((l, i) => {
      dummy.position.set(l.x, l.y + 0.118, l.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.frustumCulled = false;
    return mesh;
  }, [data.lights]);

  return (
    <group>
      {data.road && (
        <mesh geometry={data.road} material={roadMat} receiveShadow castShadow />
      )}
      {data.curb && <mesh geometry={data.curb} material={curbMat} receiveShadow />}
      {data.center && <mesh geometry={data.center} material={centerMat} renderOrder={3} />}
      {data.rail && <mesh geometry={data.rail} material={railMat} renderOrder={3} />}
      {pillarMesh && <primitive object={pillarMesh} />}
      {postMesh && <primitive object={postMesh} />}
      {beamMesh && <primitive object={beamMesh} />}
      {cableMesh && <primitive object={cableMesh} />}
      {lightPoleMesh && <primitive object={lightPoleMesh} />}
      {lampMesh && <primitive object={lampMesh} />}
    </group>
  );
}
