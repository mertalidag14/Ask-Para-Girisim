import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MATS } from './vessels';
import { mulberry32 } from './terrain';

/* ------------------------------------------------------------------ */
/*  Contrail ribbon (world-space, fades & widens with age)             */
/* ------------------------------------------------------------------ */

const contrailVertex = /* glsl */ `
  attribute float aAlpha;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const contrailFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.005) discard;
    gl_FragColor = vec4(uColor, vAlpha);
  }
`;

const UP = new THREE.Vector3(0, 1, 0);

export function Contrail({
  emitter,
  count = 80,
  width = 0.035,
  opacity = 0.55,
  color = '#ffffff',
  spread = 2.2,
}: {
  emitter: React.RefObject<THREE.Object3D | null>;
  count?: number;
  width?: number;
  opacity?: number;
  color?: string;
  spread?: number;
}) {
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 2 * 3), 3));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(count * 2), 1));
    const idx: number[] = [];
    for (let i = 0; i < count - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexShader: contrailVertex,
      fragmentShader: contrailFragment,
      uniforms: { uColor: { value: new THREE.Color(color) } },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    return { geometry: g, material: m };
  }, [count, color]);

  const pts = useRef<Float32Array | null>(null);
  const tmp = useMemo(
    () => ({ p: new THREE.Vector3(), dir: new THREE.Vector3(), side: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3() }),
    []
  );

  useFrame(() => {
    const e = emitter.current;
    if (!e) return;
    e.getWorldPosition(tmp.p);
    if (!pts.current) {
      pts.current = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) tmp.p.toArray(pts.current, i * 3);
    } else {
      pts.current.copyWithin(0, 3);
      tmp.p.toArray(pts.current, (count - 1) * 3);
    }
    const P = pts.current;
    const pos = geometry.attributes.position.array as Float32Array;
    const alpha = geometry.attributes.aAlpha.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const i0 = Math.max(0, i - 1) * 3;
      const i1 = Math.min(count - 1, i + 1) * 3;
      tmp.a.set(P[i0], P[i0 + 1], P[i0 + 2]);
      tmp.b.set(P[i1], P[i1 + 1], P[i1 + 2]);
      tmp.dir.subVectors(tmp.b, tmp.a);
      if (tmp.dir.lengthSq() < 1e-10) tmp.dir.set(0, 0, 1);
      tmp.side.crossVectors(tmp.dir, UP).normalize();
      const age = i / (count - 1); // 0 = oldest, 1 = newest
      const w = width * (1 + (1 - age) * spread);
      const x = P[i * 3];
      const y = P[i * 3 + 1];
      const z = P[i * 3 + 2];
      pos[i * 6] = x + tmp.side.x * w;
      pos[i * 6 + 1] = y + tmp.side.y * w;
      pos[i * 6 + 2] = z + tmp.side.z * w;
      pos[i * 6 + 3] = x - tmp.side.x * w;
      pos[i * 6 + 4] = y - tmp.side.y * w;
      pos[i * 6 + 5] = z - tmp.side.z * w;
      const a = opacity * Math.pow(age, 1.4) * (1 - THREE.MathUtils.smoothstep(age, 0.94, 1));
      alpha[i * 2] = a;
      alpha[i * 2 + 1] = a;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aAlpha.needsUpdate = true;
  });

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />;
}

/* ------------------------------------------------------------------ */
/*  Flight path helper                                                  */
/* ------------------------------------------------------------------ */

type PathFn = (theta: number, out: THREE.Vector3) => THREE.Vector3;

function useFlight(
  ref: React.RefObject<THREE.Group | null>,
  path: PathFn,
  speed: number,
  phase: number,
  bankScale = 0.9,
  maxBank = 0.75
) {
  const state = useRef({ theta: phase, prevYaw: 0, bank: 0, init: false });
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), n: new THREE.Vector3() }), []);
  useFrame((_, delta) => {
    const g = ref.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05);
    const s = state.current;
    s.theta += speed * dt;
    path(s.theta, tmp.p);
    path(s.theta + 0.01 * Math.sign(speed || 1), tmp.n);
    g.position.copy(tmp.p);
    g.lookAt(tmp.n);
    const yaw = Math.atan2(tmp.n.x - tmp.p.x, tmp.n.z - tmp.p.z);
    if (!s.init) {
      s.prevYaw = yaw;
      s.init = true;
    }
    let dYaw = yaw - s.prevYaw;
    if (dYaw > Math.PI) dYaw -= Math.PI * 2;
    if (dYaw < -Math.PI) dYaw += Math.PI * 2;
    s.prevYaw = yaw;
    const targetBank = THREE.MathUtils.clamp((-dYaw / Math.max(dt, 1e-4)) * bankScale, -maxBank, maxBank);
    s.bank += (targetBank - s.bank) * Math.min(1, dt * 3);
    g.rotateZ(s.bank);
  });
}

/* ------------------------------------------------------------------ */
/*  Aircraft models (nose → +Z)                                        */
/* ------------------------------------------------------------------ */

const LIGHT_RED = new THREE.MeshBasicMaterial({ color: '#ff2d3a' });
const LIGHT_GREEN = new THREE.MeshBasicMaterial({ color: '#36ff7a' });
const LIGHT_WHITE = new THREE.MeshBasicMaterial({ color: '#ffffff' });
const AFTERBURNER = new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.85 });

const wingGeoCache = new Map<string, THREE.BufferGeometry>();
function sweptWing(span: number, root: number, tip: number, sweep: number, thickness: number) {
  const key = [span, root, tip, sweep, thickness].join('|');
  const c = wingGeoCache.get(key);
  if (c) return c;
  const h = span / 2;
  const s = new THREE.Shape();
  // shape Y → world −Z after rotation, so leading edge uses negative Y for +Z
  s.moveTo(0, -root / 2);
  s.lineTo(h, -root / 2 + sweep);
  s.lineTo(h, -root / 2 + sweep + tip);
  s.lineTo(0, root / 2);
  s.lineTo(-h, -root / 2 + sweep + tip);
  s.lineTo(-h, -root / 2 + sweep);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  wingGeoCache.set(key, g);
  return g;
}

function Airliner({ livery, strobeRef }: { livery: THREE.Material; strobeRef: React.RefObject<THREE.Mesh | null> }) {
  return (
    <group scale={1.15}>
      <mesh rotation-x={Math.PI / 2} material={MATS.white} castShadow>
        <capsuleGeometry args={[0.03, 0.34, 6, 12]} />
      </mesh>
      <mesh position={[0, 0.012, 0.17]} rotation-x={Math.PI / 2} material={MATS.glass}>
        <cylinderGeometry args={[0.022, 0.026, 0.02, 10, 1, true, -1.2, 2.4]} />
      </mesh>
      {/* Livery stripe */}
      <mesh rotation-x={Math.PI / 2} position-y={-0.004} material={livery}>
        <cylinderGeometry args={[0.0305, 0.0305, 0.3, 12, 1, true, Math.PI * 0.35, Math.PI * 0.3]} />
      </mesh>
      <mesh geometry={sweptWing(0.5, 0.11, 0.035, 0.1, 0.008)} position={[0, -0.012, 0.0]} material={MATS.offWhite} castShadow />
      {/* Engines */}
      {[-0.1, 0.1].map((x) => (
        <mesh key={x} position={[x, -0.032, 0.035]} rotation-x={Math.PI / 2} material={MATS.steel} castShadow>
          <cylinderGeometry args={[0.014, 0.012, 0.06, 10]} />
        </mesh>
      ))}
      {/* Tail */}
      <mesh geometry={sweptWing(0.17, 0.06, 0.025, 0.05, 0.006)} position={[0, 0.006, -0.175]} material={MATS.offWhite} castShadow />
      <mesh position={[0, 0.06, -0.19]} rotation-x={-0.45} material={livery} castShadow>
        <boxGeometry args={[0.006, 0.09, 0.055]} />
      </mesh>
      {/* Nav lights */}
      <mesh position={[0.25, -0.006, -0.055]} material={LIGHT_GREEN}>
        <sphereGeometry args={[0.007, 6, 6]} />
      </mesh>
      <mesh position={[-0.25, -0.006, -0.055]} material={LIGHT_RED}>
        <sphereGeometry args={[0.007, 6, 6]} />
      </mesh>
      <mesh ref={strobeRef} position={[0, 0.03, 0]} material={LIGHT_WHITE}>
        <sphereGeometry args={[0.009, 6, 6]} />
      </mesh>
    </group>
  );
}

function FighterJet({ burnerRef }: { burnerRef: React.RefObject<THREE.Mesh | null> }) {
  return (
    <group scale={1.1}>
      <mesh rotation-x={Math.PI / 2} position-z={0.03} material={MATS.navalDark} castShadow>
        <coneGeometry args={[0.018, 0.16, 8]} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position-z={-0.07} material={MATS.navalDark} castShadow>
        <cylinderGeometry args={[0.018, 0.016, 0.06, 8]} />
      </mesh>
      <mesh position={[0, 0.012, 0.05]} scale={[0.7, 0.6, 1.6]} material={MATS.glass}>
        <sphereGeometry args={[0.014, 8, 6]} />
      </mesh>
      <mesh geometry={sweptWing(0.16, 0.11, 0.015, 0.09, 0.005)} position={[0, -0.004, -0.04]} material={MATS.navalGrey} castShadow />
      {[-0.014, 0.014].map((x) => (
        <mesh key={x} position={[x, 0.025, -0.085]} rotation={[-0.5, 0, x > 0 ? -0.35 : 0.35]} material={MATS.navalGrey}>
          <boxGeometry args={[0.004, 0.04, 0.03]} />
        </mesh>
      ))}
      <mesh ref={burnerRef} position-z={-0.11} rotation-x={-Math.PI / 2} material={AFTERBURNER}>
        <coneGeometry args={[0.012, 0.05, 8]} />
      </mesh>
    </group>
  );
}

function Helicopter({ rotorRef, tailRef }: { rotorRef: React.RefObject<THREE.Group | null>; tailRef: React.RefObject<THREE.Group | null> }) {
  return (
    <group scale={1.3}>
      <mesh scale={[0.9, 0.85, 1.4]} material={MATS.crimson} castShadow>
        <sphereGeometry args={[0.035, 14, 10]} />
      </mesh>
      <mesh position={[0, 0.006, 0.03]} scale={[0.75, 0.6, 0.7]} material={MATS.glass}>
        <sphereGeometry args={[0.03, 12, 8]} />
      </mesh>
      <mesh position={[0, 0.01, -0.085]} rotation-x={Math.PI / 2 + 0.08} material={MATS.crimson} castShadow>
        <cylinderGeometry args={[0.006, 0.011, 0.11, 8]} />
      </mesh>
      <mesh position={[0, 0.025, -0.14]} material={MATS.crimson}>
        <boxGeometry args={[0.004, 0.035, 0.02]} />
      </mesh>
      {[-0.025, 0.025].map((x) => (
        <mesh key={x} position={[x, -0.038, 0]} material={MATS.black}>
          <boxGeometry args={[0.004, 0.004, 0.09]} />
        </mesh>
      ))}
      <mesh position={[0, 0.04, 0]} material={MATS.black}>
        <cylinderGeometry args={[0.004, 0.004, 0.02, 6]} />
      </mesh>
      <group ref={rotorRef} position={[0, 0.05, 0]}>
        <mesh material={MATS.black}>
          <boxGeometry args={[0.2, 0.002, 0.009]} />
        </mesh>
        <mesh material={MATS.black}>
          <boxGeometry args={[0.009, 0.002, 0.2]} />
        </mesh>
      </group>
      <group ref={tailRef} position={[0.006, 0.025, -0.145]}>
        <mesh material={MATS.black}>
          <boxGeometry args={[0.002, 0.045, 0.005]} />
        </mesh>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Flying units                                                        */
/* ------------------------------------------------------------------ */

export interface OrbitRoute {
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  alt: number;
  speed: number;
  phase: number;
  /** vertical undulation */
  wave?: number;
  /** ellipse rotation */
  tilt?: number;
}

function orbitPath(r: OrbitRoute): PathFn {
  const ct = Math.cos(r.tilt ?? 0);
  const st = Math.sin(r.tilt ?? 0);
  return (th, out) => {
    const lx = Math.cos(th) * r.rx;
    const lz = Math.sin(th) * r.rz;
    return out.set(r.cx + lx * ct - lz * st, r.alt + Math.sin(th * 2) * (r.wave ?? 0.15), r.cz + lx * st + lz * ct);
  };
}

export function AirlinerFlight({ route, livery }: { route: OrbitRoute; livery: THREE.Material }) {
  const group = useRef<THREE.Group>(null);
  const strobe = useRef<THREE.Mesh>(null);
  const leftEngine = useRef<THREE.Object3D>(null);
  const rightEngine = useRef<THREE.Object3D>(null);
  const path = useMemo(() => orbitPath(route), [route]);
  useFlight(group, path, route.speed, route.phase, 0.9, 0.45);
  useFrame((s) => {
    if (strobe.current) strobe.current.visible = (s.clock.elapsedTime + route.phase) % 1.2 < 0.08;
  });
  return (
    <>
      <group ref={group}>
        <Airliner livery={livery} strobeRef={strobe} />
        <object3D ref={leftEngine} position={[0.115, -0.037, -0.02]} />
        <object3D ref={rightEngine} position={[-0.115, -0.037, -0.02]} />
      </group>
      <Contrail emitter={leftEngine} width={0.007} opacity={0.26} count={90} />
      <Contrail emitter={rightEngine} width={0.007} opacity={0.26} count={90} />
    </>
  );
}

export function FighterFormation({ route }: { route: { a: number; cx: number; cz: number; alt: number; speed: number; phase: number } }) {
  const group = useRef<THREE.Group>(null);
  const burners = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)];
  const emitters = [useRef<THREE.Object3D>(null), useRef<THREE.Object3D>(null)];
  const path = useMemo<PathFn>(
    () => (th, out) => {
      const s = Math.sin(th);
      const c = Math.cos(th);
      const d = 1 + s * s;
      return out.set(route.cx + (route.a * c) / d, route.alt + Math.sin(th * 3) * 0.12, route.cz + (route.a * s * c) / d);
    },
    [route]
  );
  useFlight(group, path, route.speed, route.phase, 0.6, 1.1);
  useFrame((s) => {
    burners.forEach((b, i) => {
      if (b.current) b.current.scale.set(1, 0.8 + Math.sin(s.clock.elapsedTime * 40 + i) * 0.25, 1);
    });
  });
  const offsets: [number, number, number][] = [
    [0, 0, 0],
    [0.16, -0.02, -0.16],
  ];
  return (
    <>
      <group ref={group}>
        {offsets.map((o, i) => (
          <group key={i} position={o}>
            <FighterJet burnerRef={burners[i]} />
            <object3D ref={emitters[i]} position={[0, 0, -0.13]} />
          </group>
        ))}
      </group>
      {emitters.map((e, i) => (
        <Contrail key={i} emitter={e} width={0.005} opacity={0.2} count={45} spread={1.2} />
      ))}
    </>
  );
}

export function HelicopterPatrol({ cx, cz, radius, alt }: { cx: number; cz: number; radius: number; alt: number }) {
  const group = useRef<THREE.Group>(null);
  const rotor = useRef<THREE.Group>(null);
  const tail = useRef<THREE.Group>(null);
  const path = useMemo<PathFn>(
    () => (th, out) => out.set(cx + Math.cos(th) * radius, alt + Math.sin(th * 3) * 0.08, cz + Math.sin(th) * radius * 0.8),
    [cx, cz, radius, alt]
  );
  useFlight(group, path, 0.22, 0.5, 0.5, 0.25);
  useFrame((s, d) => {
    if (rotor.current) rotor.current.rotation.y += d * 28;
    if (tail.current) tail.current.rotation.x += d * 40;
    if (group.current) group.current.rotateX(0.12);
    void s;
  });
  return (
    <group ref={group}>
      <Helicopter rotorRef={rotor} tailRef={tail} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Seagulls                                                            */
/* ------------------------------------------------------------------ */

const GULL_MAT = new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.9, side: THREE.DoubleSide });
const GULL_TIP = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.9, side: THREE.DoubleSide });

function Gull() {
  return (
    <group>
      <mesh material={GULL_MAT} scale={[0.6, 0.6, 1.6]}>
        <sphereGeometry args={[0.008, 6, 5]} />
      </mesh>
      <group name="L">
        <mesh position={[0.022, 0, 0]} material={GULL_MAT}>
          <boxGeometry args={[0.04, 0.001, 0.012]} />
        </mesh>
        <mesh position={[0.046, 0, -0.002]} material={GULL_TIP}>
          <boxGeometry args={[0.01, 0.001, 0.009]} />
        </mesh>
      </group>
      <group name="R">
        <mesh position={[-0.022, 0, 0]} material={GULL_MAT}>
          <boxGeometry args={[0.04, 0.001, 0.012]} />
        </mesh>
        <mesh position={[-0.046, 0, -0.002]} material={GULL_TIP}>
          <boxGeometry args={[0.01, 0.001, 0.009]} />
        </mesh>
      </group>
    </group>
  );
}

export function GullFlock({ cx, cz, radius, alt, seed, size = 6 }: { cx: number; cz: number; radius: number; alt: number; seed: number; size?: number }) {
  const group = useRef<THREE.Group>(null);
  const rand = useMemo(() => mulberry32(seed), [seed]);
  const birds = useMemo(
    () =>
      Array.from({ length: size }, () => ({
        off: [(rand() - 0.5) * 0.5, (rand() - 0.5) * 0.15, (rand() - 0.5) * 0.5] as [number, number, number],
        phase: rand() * Math.PI * 2,
        speed: 7 + rand() * 3,
      })),
    [rand, size]
  );
  const refs = useRef<(THREE.Group | null)[]>([]);
  const path = useMemo<PathFn>(
    () => (th, out) => out.set(cx + Math.cos(th) * radius, alt + Math.sin(th * 2) * 0.1, cz + Math.sin(th) * radius),
    [cx, cz, radius, alt]
  );
  useFlight(group, path, 0.18, seed, 0.4, 0.3);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    birds.forEach((b, i) => {
      const g = refs.current[i];
      if (!g) return;
      const flap = Math.sin(t * b.speed + b.phase) * 0.55;
      const L = g.getObjectByName('L');
      const R = g.getObjectByName('R');
      if (L) L.rotation.z = flap;
      if (R) R.rotation.z = -flap;
      g.position.set(b.off[0] + Math.sin(t * 0.7 + b.phase) * 0.05, b.off[1] + Math.sin(t * 1.3 + b.phase) * 0.03, b.off[2]);
    });
  });
  return (
    <group ref={group}>
      {birds.map((_, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }}>
          <Gull />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Drifting clouds (cast moving shadows on the islands)                */
/* ------------------------------------------------------------------ */

let cloudTexture: THREE.CanvasTexture | null = null;

/**
 * Pure-alpha cumulus puff: soft blobs accumulated additively, blurred, then faded
 * through a round mask so no quad edge survives. RGB stays white, therefore the
 * sprite colour alone decides the shading of each layer.
 */
function getCloudTexture() {
  if (cloudTexture) return cloudTexture;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  ctx.filter = 'blur(7px)';
  const rand = mulberry32(1337);
  for (let i = 0; i < 18; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 0.55) * 0.3;
    const cx = size * (0.5 + Math.cos(ang) * dist * 1.3);
    const cy = size * (0.5 + Math.sin(ang) * dist * 0.6);
    const r = size * (0.09 + rand() * 0.15);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.6, 'rgba(0,0,0,0.92)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';

  cloudTexture = new THREE.CanvasTexture(canvas);
  cloudTexture.colorSpace = THREE.SRGBColorSpace;
  return cloudTexture;
}

export function Clouds({ mapW, mapH, count = 6, tint = '#ffffff' }: { mapW: number; mapH: number; count?: number; tint?: string }) {
  const map = useMemo(() => getCloudTexture(), []);
  const clouds = useMemo(() => {
    const rand = mulberry32(4242);
    return Array.from({ length: count }, (_, i) => ({
      x: -mapW / 2 - 4 + ((i + 0.5) / count) * (mapW + 8),
      z: (rand() - 0.5) * mapH * 0.95,
      y: 3.5 + rand() * 1.4,
      speed: 0.1 + rand() * 0.08,
      puffs: Array.from({ length: 6 + Math.floor(rand() * 4) }, () => ({
        p: [(rand() - 0.5) * 1.5, (rand() - 0.5) * 0.18, (rand() - 0.5) * 0.75] as [number, number, number],
        s: 0.6 + rand() * 0.6,
      })),
    }));
  }, [count, mapW, mapH]);
  const refs = useRef<(THREE.Group | null)[]>([]);

  /* Cool under-shadow and sunlit crown: two layers read as volume. `toneMapped:
     false` keeps the crown above the local sky instead of sinking into it. */
  const shade = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map,
        color: '#9dbcd8',
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        toneMapped: false,
      }),
    [map]
  );
  const crown = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map,
        color: tint,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        toneMapped: false,
      }),
    [map, tint]
  );

  useEffect(() => {
    return () => {
      shade.dispose();
      crown.dispose();
    };
  }, [shade, crown]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const limit = mapW / 2 + 4;
    clouds.forEach((c, i) => {
      c.x += c.speed * dt;
      if (c.x > limit) c.x = -limit;
      const g = refs.current[i];
      if (g) g.position.set(c.x, c.y, c.z);
    });
  });

  return (
    <group>
      {clouds.map((c, i) => (
        <group key={i} ref={(el) => { refs.current[i] = el; }} position={[c.x, c.y, c.z]}>
          {c.puffs.map((p, j) => (
            <group key={j} position={p.p}>
              <sprite position={[0, -p.s * 0.13, -0.03]} scale={[p.s * 2.2, p.s * 1.32, 1]} material={shade} renderOrder={2} />
              <sprite position={[0, p.s * 0.09, 0.03]} scale={[p.s * 1.75, p.s * 1.02, 1]} material={crown} renderOrder={3} />
            </group>
          ))}
        </group>
      ))}
    </group>
  );
}
