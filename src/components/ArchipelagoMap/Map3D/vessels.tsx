import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { WATER_Y, mulberry32, sampleField, sampleWorld, uvToWorld, type TerrainField } from './terrain';

/* ------------------------------------------------------------------ */
/*  Shared materials & geometry helpers                                */
/* ------------------------------------------------------------------ */

const mat = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...extra });

export const MATS = {
  white: mat('#f4f5f7', { roughness: 0.45 }),
  offWhite: mat('#e3e0d6'),
  navy: mat('#1b2a44'),
  hullRed: mat('#8c2a2a'),
  glass: mat('#13202f', { roughness: 0.15, metalness: 0.6 }),
  gold: mat('#d4af37', { metalness: 0.7, roughness: 0.3 }),
  crimson: mat('#b81d2e'),
  wood: mat('#7a4b2a', { roughness: 0.85 }),
  woodDark: mat('#4f2f19', { roughness: 0.9 }),
  steel: mat('#7d8794', { metalness: 0.5, roughness: 0.45 }),
  navalGrey: mat('#6b7480', { metalness: 0.3, roughness: 0.55 }),
  navalDark: mat('#3f4650', { metalness: 0.3, roughness: 0.6 }),
  black: mat('#15171c'),
  skin: mat('#e0b48c'),
  orange: mat('#e0782b'),
  pool: mat('#3cc3d6', { roughness: 0.1 }),
  sail: new THREE.MeshStandardMaterial({ color: '#fbfaf5', roughness: 0.8, side: THREE.DoubleSide }),
  sailGold: new THREE.MeshStandardMaterial({ color: '#e6c25a', roughness: 0.7, side: THREE.DoubleSide }),
  sailCrimson: new THREE.MeshStandardMaterial({ color: '#c93445', roughness: 0.7, side: THREE.DoubleSide }),
};

const CONTAINER_COLORS = ['#c0392b', '#2471a3', '#d68910', '#1e8449', '#7d3c98', '#e5e7e9', '#ba4a00'].map(
  (c) => mat(c, { roughness: 0.7 })
);

const hullCache = new Map<string, THREE.BufferGeometry>();
/** Top-down hull outline extruded upwards. Bow points to local +Z, bottom at y = 0. */
function hullGeometry(length: number, width: number, depth: number, bowFrac = 0.28, sternRound = 0.15) {
  const key = [length, width, depth, bowFrac, sternRound].join('|');
  const cached = hullCache.get(key);
  if (cached) return cached;

  const w = width / 2;
  const L = length / 2;
  const bowStart = -L + length * bowFrac;
  const s = new THREE.Shape();
  s.moveTo(-w * (1 - sternRound), L);
  s.lineTo(w * (1 - sternRound), L);
  s.quadraticCurveTo(w, L, w, L - length * 0.05);
  s.lineTo(w, bowStart);
  s.quadraticCurveTo(w, -L + length * 0.04, 0, -L);
  s.quadraticCurveTo(-w, -L + length * 0.04, -w, bowStart);
  s.lineTo(-w, L - length * 0.05);
  s.quadraticCurveTo(-w, L, -w * (1 - sternRound), L);

  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  hullCache.set(key, geo);
  return geo;
}

function triangleSailGeometry(height: number, foot: number) {
  const g = new THREE.BufferGeometry();
  // mast at x=0, sail extends aft (−Z)
  const verts = new Float32Array([0, 0, 0, 0, height, 0, 0, 0, -foot]);
  g.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ */
/*  Wake shader (V-shaped foam trail behind each vessel)               */
/* ------------------------------------------------------------------ */

const wakeVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const wakeFragment = /* glsl */ `
  uniform float uTime;
  uniform float uStrength;
  varying vec2 vUv;
  void main() {
    float along = vUv.y;                     // 0 at stern → 1 far behind
    float across = abs(vUv.x - 0.5) * 2.0;   // 0 centre → 1 edge
    float spread = 0.12 + along * 0.88;
    float arms = 1.0 - smoothstep(0.0, 0.10 + along * 0.08, abs(across - spread));
    float churn = (1.0 - smoothstep(0.0, 0.18 + along * 0.25, across)) * (1.0 - along);
    float ripple = 0.7 + 0.3 * sin(along * 48.0 - uTime * 7.0 + across * 6.0);
    float fade = pow(1.0 - along, 1.6);
    float a = (arms * 0.75 + churn * 0.9) * fade * ripple * uStrength;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(0.96, 0.98, 1.0), a);
  }
`;

function Wake({ length, width, strength = 0.8 }: { length: number; width: number; strength?: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: wakeVertex,
        fragmentShader: wakeFragment,
        uniforms: { uTime: { value: 0 }, uStrength: { value: strength } },
        transparent: true,
        depthWrite: false,
      }),
    [strength]
  );
  useFrame((s) => {
    material.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, -length / 2]} material={material} renderOrder={2}>
      <planeGeometry args={[width, length]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/*  Vessel models (bow → +Z)                                          */
/* ------------------------------------------------------------------ */

function CargoShip({ seed }: { seed: number }) {
  const containers = useMemo(() => {
    const rand = mulberry32(seed * 977 + 13);
    const items: { pos: [number, number, number]; h: number; m: THREE.Material }[] = [];
    for (let row = 0; row < 7; row++) {
      for (let col = -1; col <= 1; col++) {
        const stacks = 1 + Math.floor(rand() * 3);
        const h = 0.022 * stacks;
        items.push({
          pos: [col * 0.034, 0.055 + h / 2, -0.12 + row * 0.044],
          h,
          m: CONTAINER_COLORS[Math.floor(rand() * CONTAINER_COLORS.length)],
        });
      }
    }
    return items;
  }, [seed]);

  return (
    <group>
      <mesh geometry={hullGeometry(0.52, 0.12, 0.028, 0.2)} material={MATS.hullRed} castShadow />
      <mesh geometry={hullGeometry(0.52, 0.12, 0.028, 0.2)} material={MATS.navy} position-y={0.027} castShadow />
      {containers.map((c, i) => (
        <mesh key={i} position={c.pos} material={c.m} castShadow>
          <boxGeometry args={[0.031, c.h, 0.04]} />
        </mesh>
      ))}
      {/* Bridge tower at the stern */}
      <mesh position={[0, 0.095, -0.2]} material={MATS.white} castShadow>
        <boxGeometry args={[0.1, 0.075, 0.05]} />
      </mesh>
      <mesh position={[0, 0.118, -0.174]} material={MATS.glass}>
        <boxGeometry args={[0.102, 0.012, 0.004]} />
      </mesh>
      <mesh position={[0, 0.15, -0.215]} material={MATS.crimson} castShadow>
        <cylinderGeometry args={[0.012, 0.014, 0.045, 10]} />
      </mesh>
    </group>
  );
}

function CruiseShip() {
  return (
    <group>
      <mesh geometry={hullGeometry(0.6, 0.13, 0.03, 0.26)} material={MATS.navy} castShadow />
      <mesh geometry={hullGeometry(0.6, 0.13, 0.04, 0.26)} material={MATS.white} position-y={0.029} castShadow />
      <mesh geometry={hullGeometry(0.5, 0.11, 0.032, 0.22)} material={MATS.white} position={[0, 0.069, -0.03]} castShadow />
      <mesh geometry={hullGeometry(0.4, 0.095, 0.03, 0.2)} material={MATS.offWhite} position={[0, 0.1, -0.05]} castShadow />
      <mesh geometry={hullGeometry(0.26, 0.08, 0.026, 0.2)} material={MATS.white} position={[0, 0.13, -0.06]} castShadow />
      {/* Window bands */}
      {[0.05, 0.085, 0.115].map((y, i) => (
        <group key={i}>
          <mesh position={[0.0545 - i * 0.008, y, -0.02 - i * 0.02]} material={MATS.glass}>
            <boxGeometry args={[0.003, 0.009, 0.4 - i * 0.09]} />
          </mesh>
          <mesh position={[-0.0545 + i * 0.008, y, -0.02 - i * 0.02]} material={MATS.glass}>
            <boxGeometry args={[0.003, 0.009, 0.4 - i * 0.09]} />
          </mesh>
        </group>
      ))}
      {/* Pool deck */}
      <mesh position={[0, 0.157, 0.04]} material={MATS.pool}>
        <boxGeometry args={[0.04, 0.003, 0.05]} />
      </mesh>
      {/* Funnels */}
      <mesh position={[0, 0.185, -0.1]} material={MATS.crimson} castShadow>
        <boxGeometry args={[0.035, 0.06, 0.05]} />
      </mesh>
      <mesh position={[0, 0.218, -0.1]} material={MATS.black}>
        <boxGeometry args={[0.036, 0.008, 0.051]} />
      </mesh>
      <mesh position={[0, 0.168, -0.1]} material={MATS.gold}>
        <boxGeometry args={[0.036, 0.008, 0.051]} />
      </mesh>
    </group>
  );
}

function Ferry() {
  return (
    <group>
      <mesh geometry={hullGeometry(0.32, 0.1, 0.03, 0.22, 0.4)} material={MATS.navy} castShadow />
      <mesh geometry={hullGeometry(0.32, 0.1, 0.03, 0.22, 0.4)} material={MATS.white} position-y={0.029} castShadow />
      <mesh position={[0, 0.08, -0.01]} material={MATS.white} castShadow>
        <boxGeometry args={[0.085, 0.04, 0.2]} />
      </mesh>
      <mesh position={[0, 0.082, -0.01]} material={MATS.glass}>
        <boxGeometry args={[0.087, 0.012, 0.19]} />
      </mesh>
      <mesh position={[0, 0.112, 0.03]} material={MATS.gold} castShadow>
        <boxGeometry args={[0.05, 0.022, 0.05]} />
      </mesh>
    </group>
  );
}

function Yacht({ accent }: { accent: THREE.Material }) {
  return (
    <group>
      <mesh geometry={hullGeometry(0.2, 0.055, 0.02, 0.4)} material={MATS.white} castShadow />
      <mesh geometry={hullGeometry(0.2, 0.056, 0.006, 0.4)} material={accent} position-y={0.004} />
      <mesh geometry={hullGeometry(0.11, 0.04, 0.018, 0.4)} material={MATS.white} position={[0, 0.02, -0.02]} castShadow />
      <mesh geometry={hullGeometry(0.112, 0.042, 0.008, 0.4)} material={MATS.glass} position={[0, 0.028, -0.02]} />
      <mesh geometry={hullGeometry(0.06, 0.03, 0.012, 0.3)} material={MATS.white} position={[0, 0.038, -0.03]} castShadow />
    </group>
  );
}

function Sailboat({ sail }: { sail: THREE.Material }) {
  const mainSail = useMemo(() => triangleSailGeometry(0.15, 0.07), []);
  const jib = useMemo(() => triangleSailGeometry(0.11, 0.045), []);
  return (
    <group>
      <mesh geometry={hullGeometry(0.13, 0.04, 0.018, 0.42)} material={MATS.white} castShadow />
      <mesh geometry={hullGeometry(0.06, 0.026, 0.01, 0.3)} material={MATS.wood} position={[0, 0.018, -0.02]} />
      <mesh position={[0, 0.095, 0.01]} material={MATS.steel}>
        <cylinderGeometry args={[0.0018, 0.0022, 0.16, 6]} />
      </mesh>
      <mesh geometry={mainSail} material={sail} position={[0, 0.03, 0.006]} castShadow />
      <mesh geometry={jib} material={MATS.sail} position={[0, 0.03, 0.06]} castShadow />
    </group>
  );
}

function Rowboat({ oarsRef }: { oarsRef: React.RefObject<THREE.Group | null> }) {
  return (
    <group>
      <mesh geometry={hullGeometry(0.08, 0.03, 0.014, 0.35, 0.5)} material={MATS.wood} castShadow />
      <mesh position={[0, 0.013, 0]} material={MATS.woodDark}>
        <boxGeometry args={[0.028, 0.003, 0.008]} />
      </mesh>
      {/* Rower */}
      <mesh position={[0, 0.026, -0.006]} material={MATS.crimson} castShadow>
        <boxGeometry args={[0.012, 0.018, 0.009]} />
      </mesh>
      <mesh position={[0, 0.04, -0.006]} material={MATS.skin}>
        <sphereGeometry args={[0.0055, 8, 6]} />
      </mesh>
      <group ref={oarsRef} position={[0, 0.02, 0]}>
        <mesh position={[0.03, 0, 0]} rotation-z={-0.35} material={MATS.woodDark}>
          <boxGeometry args={[0.05, 0.002, 0.004]} />
        </mesh>
        <mesh position={[-0.03, 0, 0]} rotation-z={0.35} material={MATS.woodDark}>
          <boxGeometry args={[0.05, 0.002, 0.004]} />
        </mesh>
      </group>
    </group>
  );
}

function FishingBoat() {
  return (
    <group>
      <mesh geometry={hullGeometry(0.12, 0.042, 0.022, 0.35)} material={MATS.crimson} castShadow />
      <mesh geometry={hullGeometry(0.12, 0.043, 0.006, 0.35)} material={MATS.white} position-y={0.02} />
      <mesh position={[0, 0.04, -0.012]} material={MATS.white} castShadow>
        <boxGeometry args={[0.03, 0.03, 0.035]} />
      </mesh>
      <mesh position={[0, 0.046, 0.006]} material={MATS.glass}>
        <boxGeometry args={[0.031, 0.008, 0.002]} />
      </mesh>
      <mesh position={[0, 0.07, -0.04]} rotation-x={-0.5} material={MATS.steel}>
        <cylinderGeometry args={[0.0015, 0.0015, 0.08, 5]} />
      </mesh>
    </group>
  );
}

function Warship({ radarRef }: { radarRef: React.RefObject<THREE.Group | null> }) {
  return (
    <group>
      <mesh geometry={hullGeometry(0.44, 0.08, 0.04, 0.38)} material={MATS.navalGrey} castShadow />
      <mesh geometry={hullGeometry(0.44, 0.081, 0.008, 0.38)} material={MATS.navalDark} position-y={0.0} />
      <mesh position={[0, 0.065, -0.04]} material={MATS.navalGrey} castShadow>
        <boxGeometry args={[0.06, 0.05, 0.14]} />
      </mesh>
      <mesh position={[0, 0.1, -0.02]} material={MATS.navalGrey} castShadow>
        <boxGeometry args={[0.045, 0.03, 0.06]} />
      </mesh>
      <mesh position={[0, 0.104, 0.008]} material={MATS.glass}>
        <boxGeometry args={[0.046, 0.007, 0.002]} />
      </mesh>
      {/* Main gun */}
      <mesh position={[0, 0.05, 0.12]} material={MATS.navalDark} castShadow>
        <cylinderGeometry args={[0.014, 0.017, 0.016, 10]} />
      </mesh>
      <mesh position={[0, 0.052, 0.145]} rotation-x={Math.PI / 2} material={MATS.navalDark}>
        <cylinderGeometry args={[0.0025, 0.0025, 0.04, 6]} />
      </mesh>
      {/* Mast + spinning radar */}
      <mesh position={[0, 0.14, -0.03]} material={MATS.navalDark}>
        <cylinderGeometry args={[0.003, 0.004, 0.06, 6]} />
      </mesh>
      <group ref={radarRef} position={[0, 0.172, -0.03]}>
        <mesh material={MATS.steel}>
          <boxGeometry args={[0.04, 0.008, 0.004]} />
        </mesh>
      </group>
      {/* Helipad */}
      <mesh position={[0, 0.0405, -0.18]} rotation-x={-Math.PI / 2} material={MATS.navalDark}>
        <circleGeometry args={[0.025, 16]} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Navigation: vessels steer through open water using the depth field */
/* ------------------------------------------------------------------ */

export type VesselKind = 'cargo' | 'cruise' | 'ferry' | 'yacht' | 'sailboat' | 'rowboat' | 'fishing' | 'warship';

interface VesselSpec {
  speed: number;
  turnRate: number;
  look: number;
  minDepth: number;
  length: number;
  width: number;
  bob: number;
  wake: number;
}

const SPECS: Record<VesselKind, VesselSpec> = {
  cargo: { speed: 0.22, turnRate: 0.32, look: 1.05, minDepth: 0.9, length: 0.52, width: 0.12, bob: 0.003, wake: 0.75 },
  cruise: { speed: 0.26, turnRate: 0.32, look: 1.1, minDepth: 0.88, length: 0.6, width: 0.13, bob: 0.003, wake: 0.8 },
  ferry: { speed: 0.34, turnRate: 0.55, look: 0.8, minDepth: 0.78, length: 0.32, width: 0.1, bob: 0.004, wake: 0.85 },
  yacht: { speed: 0.55, turnRate: 0.9, look: 0.6, minDepth: 0.68, length: 0.2, width: 0.055, bob: 0.005, wake: 1 },
  sailboat: { speed: 0.17, turnRate: 0.75, look: 0.45, minDepth: 0.6, length: 0.13, width: 0.04, bob: 0.007, wake: 0.45 },
  rowboat: { speed: 0.075, turnRate: 1.1, look: 0.25, minDepth: 0.42, length: 0.08, width: 0.03, bob: 0.006, wake: 0.3 },
  fishing: { speed: 0.13, turnRate: 0.8, look: 0.4, minDepth: 0.55, length: 0.12, width: 0.042, bob: 0.007, wake: 0.45 },
  warship: { speed: 0.42, turnRate: 0.55, look: 0.85, minDepth: 0.84, length: 0.44, width: 0.08, bob: 0.003, wake: 0.9 },
};

const OFFSETS = [-1.1, -0.75, -0.45, -0.2, 0, 0.2, 0.45, 0.75, 1.1];

interface Agent {
  x: number;
  z: number;
  heading: number;
  spawnT: number;
  stuck: number;
}

function findSpawn(field: TerrainField, spec: VesselSpec, rand: () => number) {
  for (let threshold = spec.minDepth + 0.04; threshold > 0.2; threshold -= 0.08) {
    for (let tries = 0; tries < 400; tries++) {
      const u = 0.04 + rand() * 0.92;
      const v = 0.04 + rand() * 0.92;
      if (sampleField(field, field.deep, u, v) >= threshold) {
        const { x, z } = uvToWorld(field, u, v);
        return { x, z };
      }
    }
  }
  return { x: 0, z: 0 };
}

function Vessel({ kind, field, seed, variant = 0 }: { kind: VesselKind; field: TerrainField; seed: number; variant?: number }) {
  const spec = SPECS[kind];
  const group = useRef<THREE.Group>(null);
  const oarsRef = useRef<THREE.Group>(null);
  const radarRef = useRef<THREE.Group>(null);
  const rand = useMemo(() => mulberry32(seed * 7919 + 31), [seed]);
  const agent = useRef<Agent | null>(null);
  const wander = useMemo(() => ({ freq: 0.12 + rand() * 0.18, phase: rand() * Math.PI * 2 }), [rand]);

  const respawn = (t: number): Agent => {
    const p = findSpawn(field, spec, rand);
    return { x: p.x, z: p.z, heading: rand() * Math.PI * 2, spawnT: t, stuck: 0 };
  };

  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    if (!agent.current) agent.current = respawn(t - 2);
    const a = agent.current;

    // --- steering ---
    const wanderOffset = Math.sin(t * wander.freq + wander.phase) * 0.35;
    let bestOffset = 0;
    let bestScore = -Infinity;
    for (const o of OFFSETS) {
      const h = a.heading + o;
      const cx = Math.cos(h);
      const cz = Math.sin(h);
      const near = sampleWorld(field, field.deep, a.x + cx * spec.look * 0.45, a.z + cz * spec.look * 0.45);
      const far = sampleWorld(field, field.deep, a.x + cx * spec.look, a.z + cz * spec.look);
      const depth = Math.min(near, far);
      let score = Math.min(depth, spec.minDepth + 0.06) - Math.abs(o - wanderOffset) * 0.05;
      if (depth < spec.minDepth) score -= (spec.minDepth - depth) * 4;
      if (score > bestScore) {
        bestScore = score;
        bestOffset = o;
      }
    }

    const hereDepth = sampleWorld(field, field.deep, a.x, a.z);
    const blocked = bestScore < spec.minDepth - 0.5;
    const turnMul = blocked ? 2.4 : hereDepth < spec.minDepth * 0.75 ? 1.6 : 1;
    const maxTurn = spec.turnRate * turnMul * dt;
    const desired = blocked ? Math.PI : bestOffset;
    a.heading += Math.max(-maxTurn, Math.min(maxTurn, desired));

    const speedMul = blocked ? 0.35 : 1;
    a.x += Math.cos(a.heading) * spec.speed * speedMul * dt;
    a.z += Math.sin(a.heading) * spec.speed * speedMul * dt;

    // Respawn if a vessel ends up beached or leaves the board
    a.stuck = hereDepth < 0.18 ? a.stuck + dt : Math.max(0, a.stuck - dt);
    if (a.stuck > 1.5) agent.current = respawn(t);

    // --- pose ---
    const fadeIn = Math.min(1, (t - a.spawnT) / 1.2);
    const bob = Math.sin(t * 2.1 + wander.phase) * spec.bob;
    g.position.set(a.x, WATER_Y + bob, a.z);
    g.rotation.set(
      Math.sin(t * 1.7 + wander.phase) * spec.bob * 6,
      Math.PI / 2 - a.heading,
      Math.sin(t * 1.3 + wander.phase * 2) * spec.bob * 9 - Math.max(-1, Math.min(1, desired)) * 0.05,
      'YXZ'
    );
    g.scale.setScalar(fadeIn);

    if (oarsRef.current) oarsRef.current.rotation.y = Math.sin(t * 3.2 + wander.phase) * 0.45;
    if (radarRef.current) radarRef.current.rotation.y = t * 3;
  });

  const sails = [MATS.sail, MATS.sailGold, MATS.sailCrimson];
  const accents = [MATS.navy, MATS.gold, MATS.crimson];

  return (
    <group ref={group}>
      <Wake length={spec.length * 2.6} width={spec.width * 3.2} strength={spec.wake} />
      {kind === 'cargo' && <CargoShip seed={seed} />}
      {kind === 'cruise' && <CruiseShip />}
      {kind === 'ferry' && <Ferry />}
      {kind === 'yacht' && <Yacht accent={accents[variant % accents.length]} />}
      {kind === 'sailboat' && <Sailboat sail={sails[variant % sails.length]} />}
      {kind === 'rowboat' && <Rowboat oarsRef={oarsRef} />}
      {kind === 'fishing' && <FishingBoat />}
      {kind === 'warship' && <Warship radarRef={radarRef} />}
    </group>
  );
}

export interface FleetPlan {
  kind: VesselKind;
  count: number;
}

export function Fleet({ field, plan }: { field: TerrainField; plan: FleetPlan[] }) {
  const vessels = useMemo(() => {
    const list: { key: string; kind: VesselKind; seed: number; variant: number }[] = [];
    plan.forEach((p, pi) => {
      for (let i = 0; i < p.count; i++) {
        list.push({ key: `${p.kind}-${i}`, kind: p.kind, seed: (pi + 1) * 101 + i * 17, variant: i });
      }
    });
    return list;
  }, [plan]);

  return (
    <group>
      {vessels.map((v) => (
        <Vessel key={v.key} kind={v.kind} field={field} seed={v.seed} variant={v.variant} />
      ))}
    </group>
  );
}
