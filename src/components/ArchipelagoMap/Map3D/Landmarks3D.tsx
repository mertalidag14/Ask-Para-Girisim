import { useMemo, useRef, type ReactElement } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MATS } from './vessels';
import { LANDMARKS } from './world';
import { WATER_Y, sampleField, terrainHeightAt, uvToWorld, type TerrainField } from './terrain';

/* ------------------------------------------------------------------ */
/*  Shared materials & soft glow helpers                               */
/* ------------------------------------------------------------------ */

const M = {
  concrete: new THREE.MeshStandardMaterial({ color: '#cfc9bc', roughness: 0.85, metalness: 0.05 }),
  concreteDark: new THREE.MeshStandardMaterial({ color: '#565a60', roughness: 0.9 }),
  plaza: new THREE.MeshStandardMaterial({ color: '#a49b8b', roughness: 0.82, metalness: 0.05 }),
  plazaDark: new THREE.MeshStandardMaterial({ color: '#6d6a60', roughness: 0.9, metalness: 0.04 }),
  white: new THREE.MeshStandardMaterial({ color: '#f1efe8', roughness: 0.55, metalness: 0.05 }),
  glass: new THREE.MeshStandardMaterial({
    color: '#a6c9dc',
    roughness: 0.22,
    metalness: 0.42,
    emissive: '#14384f',
    emissiveIntensity: 0.55,
  }),
  glassWarm: new THREE.MeshStandardMaterial({
    color: '#ded8c8',
    roughness: 0.24,
    metalness: 0.35,
    emissive: '#3a2a10',
    emissiveIntensity: 0.45,
  }),
  greenRoof: new THREE.MeshStandardMaterial({ color: '#416b46', roughness: 0.75 }),
  track: new THREE.MeshStandardMaterial({ color: '#a25a41', roughness: 0.9 }),
  pool: new THREE.MeshStandardMaterial({
    color: '#2fb8c8',
    roughness: 0.1,
    metalness: 0.2,
    emissive: '#0a5560',
    emissiveIntensity: 0.6,
  }),
  wood: new THREE.MeshStandardMaterial({ color: '#7a5a38', roughness: 0.9 }),
  sand: new THREE.MeshStandardMaterial({ color: '#d8bd8c', roughness: 0.92 }),
  sandLight: new THREE.MeshStandardMaterial({ color: '#ecd7a8', roughness: 0.9 }),
  stone: new THREE.MeshStandardMaterial({ color: '#b9ad98', roughness: 0.85 }),
  dark: new THREE.MeshStandardMaterial({ color: '#252a31', roughness: 0.7, metalness: 0.25 }),
  screen: new THREE.MeshStandardMaterial({
    color: '#07151d',
    roughness: 0.25,
    metalness: 0.2,
    emissive: '#35d4e6',
    emissiveIntensity: 1.3,
  }),
  goldScreen: new THREE.MeshStandardMaterial({
    color: '#211a08',
    roughness: 0.3,
    metalness: 0.2,
    emissive: '#ffcf72',
    emissiveIntensity: 1.2,
  }),
  greenhouse: new THREE.MeshStandardMaterial({
    color: '#a9e6d8',
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
};

const GOLD = new THREE.MeshBasicMaterial({ color: '#ffd36a', toneMapped: false });
const RED_GLOW = new THREE.MeshBasicMaterial({ color: '#ff5266', toneMapped: false });

let glowTex: THREE.CanvasTexture | null = null;
function getGlowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

function Glow({
  position,
  color = '#ffd36a',
  size = 0.3,
  opacity = 0.8,
}: {
  position: [number, number, number];
  color?: string;
  size?: number;
  opacity?: number;
}) {
  const map = useMemo(() => getGlowTexture(), []);
  return (
    <sprite position={position} scale={[size, size, 1]} renderOrder={5}>
      <spriteMaterial
        map={map}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </sprite>
  );
}

function LightBeam({
  position,
  height = 3,
  color = '#ffd36a',
  opacity = 0.12,
  radius = 0.05,
}: {
  position: [number, number, number];
  height?: number;
  color?: string;
  opacity?: number;
  radius?: number;
}) {
  return (
    <mesh position={[position[0], position[1] + height / 2, position[2]]} renderOrder={4}>
      <cylinderGeometry args={[radius * 0.35, radius, height, 12, 1, true]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/*  Finance district                                                   */
/* ------------------------------------------------------------------ */

function FinanceTower({
  x,
  z,
  w,
  d,
  h,
  accent = false,
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  accent?: boolean;
}) {
  const bands = Math.max(3, Math.floor(h / 0.28));
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={h / 2} castShadow receiveShadow material={accent ? M.glassWarm : M.glass}>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {Array.from({ length: bands }, (_, i) => (
        <mesh key={i} position-y={0.2 + (i * (h - 0.35)) / bands} material={MATS.gold}>
          <boxGeometry args={[w * 1.015, 0.009, d * 1.015]} />
        </mesh>
      ))}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz], i) => (
        <mesh
          key={i}
          position={[(w / 2) * sx, h / 2, (d / 2) * sz]}
          material={MATS.steel}
          castShadow
        >
          <boxGeometry args={[0.008, h, 0.008]} />
        </mesh>
      ))}
      <mesh position-y={h + 0.035} material={MATS.gold} castShadow>
        <boxGeometry args={[w * 0.82, 0.07, d * 0.82]} />
      </mesh>
      <mesh position-y={h + 0.16} material={MATS.gold} castShadow>
        <cylinderGeometry args={[0.008, 0.03, 0.22, 6]} />
      </mesh>
      <Glow position={[0, h + 0.3, 0]} size={0.42} opacity={0.75} />
    </group>
  );
}

function Finance() {
  const towers = [
    { x: 0.06, z: -0.02, w: 0.2, d: 0.17, h: 2.65, accent: true },
    { x: -0.26, z: 0.13, w: 0.14, d: 0.13, h: 1.7 },
    { x: 0.29, z: 0.1, w: 0.13, d: 0.14, h: 1.95 },
    { x: 0.1, z: -0.31, w: 0.12, d: 0.12, h: 1.42 },
    { x: -0.23, z: -0.24, w: 0.11, d: 0.11, h: 1.22 },
  ];
  return (
    <group>
      <mesh position-y={0.02} receiveShadow material={M.plaza}>
        <cylinderGeometry args={[0.64, 0.7, 0.04, 40]} />
      </mesh>
      <mesh position-y={0.045} rotation-x={-Math.PI / 2} material={MATS.gold}>
        <ringGeometry args={[0.5, 0.53, 48]} />
      </mesh>
      <mesh position-y={0.05} rotation-x={-Math.PI / 2} material={GOLD}>
        <ringGeometry args={[0.33, 0.345, 48]} />
      </mesh>
      <mesh position-y={0.05} rotation-x={-Math.PI / 2} material={M.plazaDark}>
        <circleGeometry args={[0.31, 40]} />
      </mesh>
      {towers.map((t, i) => (
        <FinanceTower key={i} {...t} />
      ))}
      {/* Low podium buildings around the plaza */}
      {[
        [-0.5, 0.32, 0.18, 0.28, 0.14],
        [0.5, 0.3, 0.16, 0.22, 0.13],
        [-0.48, -0.38, 0.15, 0.3, 0.12],
        [0.48, -0.36, 0.17, 0.24, 0.12],
      ].map(([x, z, w, h, d], i) => (
        <mesh key={i} position={[x, h / 2, z]} castShadow receiveShadow material={M.glassWarm}>
          <boxGeometry args={[w, h, d]} />
        </mesh>
      ))}
      <Glow position={[0, 0.12, 0]} color="#ffd36a" size={1.6} opacity={0.18} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Stadium & culture island                                           */
/* ------------------------------------------------------------------ */

function FerryWheel() {
  const wheel = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (wheel.current) wheel.current.rotation.z = s.clock.elapsedTime * 0.12;
  });
  const cabins = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2;
    return { a, x: Math.cos(a) * 0.26, y: Math.sin(a) * 0.26 };
  });
  return (
    <group position={[0.95, 0, 0.28]} scale={0.9}>
      {/* A-frame supports */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0.28, s * 0.08]} rotation-z={s * 0.32} material={M.concreteDark} castShadow>
          <boxGeometry args={[0.018, 0.6, 0.018]} />
        </mesh>
      ))}
      <group ref={wheel} position-y={0.5}>
        {[-0.035, 0.035].map((z) => (
          <mesh key={z} position-z={z} material={MATS.gold}>
            <torusGeometry args={[0.26, 0.006, 6, 40]} />
          </mesh>
        ))}
        {cabins.map((c, i) => (
          <group key={i}>
            <mesh position={[c.x * 0.5, c.y * 0.5, 0]} rotation-z={c.a} material={MATS.steel}>
              <boxGeometry args={[0.004, 0.26, 0.004]} />
            </mesh>
            <mesh position={[c.x, c.y, 0]} material={i % 2 ? MATS.crimson : MATS.gold} castShadow>
              <boxGeometry args={[0.05, 0.04, 0.045]} />
            </mesh>
            <mesh position={[c.x, c.y, 0]} material={MATS.glass}>
              <boxGeometry args={[0.042, 0.018, 0.047]} />
            </mesh>
          </group>
        ))}
        <mesh material={GOLD}>
          <cylinderGeometry args={[0.02, 0.02, 0.09, 10]} />
        </mesh>
      </group>
      <Glow position={[0, 0.5, 0]} size={0.35} opacity={0.35} />
    </group>
  );
}

function Stadium() {
  return (
    <group>
      <mesh position-y={0.015} receiveShadow material={M.concreteDark}>
        <cylinderGeometry args={[0.9, 0.95, 0.03, 40]} />
      </mesh>
      <group scale={[1.18, 1, 0.9]}>
        {/* Outer and inner bowl */}
        <mesh position-y={0.11} material={M.white} castShadow receiveShadow>
          <cylinderGeometry args={[0.58, 0.62, 0.22, 48, 1, true]} />
        </mesh>
        <mesh position-y={0.11} material={M.concrete} castShadow>
          <cylinderGeometry args={[0.44, 0.44, 0.22, 48, 1, true]} />
        </mesh>
        {/* Roof ring */}
        <mesh position-y={0.225} rotation-x={-Math.PI / 2} material={MATS.gold} receiveShadow>
          <ringGeometry args={[0.44, 0.63, 48]} />
        </mesh>
        {/* Running track + pitch */}
        <mesh position-y={0.035} rotation-x={-Math.PI / 2} material={M.track} receiveShadow>
          <circleGeometry args={[0.435, 48]} />
        </mesh>
        <mesh position-y={0.04} rotation-x={-Math.PI / 2} material={M.greenRoof} receiveShadow>
          <planeGeometry args={[0.66, 0.44]} />
        </mesh>
        {/* White pitch markings */}
        <group position-y={0.046} rotation-x={-Math.PI / 2}>
          {[-0.21, 0.21].map((z) => (
            <mesh key={`bz${z}`} position={[0, z, 0.001]} material={M.white}>
              <planeGeometry args={[0.66, 0.005]} />
            </mesh>
          ))}
          {[-0.33, 0, 0.33].map((x) => (
            <mesh key={`bx${x}`} position={[x, 0, 0.001]} material={M.white}>
              <planeGeometry args={[0.005, 0.42]} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.001]} material={M.white}>
            <ringGeometry args={[0.085, 0.092, 40]} />
          </mesh>
          {[-0.345, 0.345].map((x) => (
            <mesh key={`goal${x}`} position={[x, 0, 0.002]} material={M.white}>
              <planeGeometry args={[0.012, 0.1]} />
            </mesh>
          ))}
        </group>
        {/* Tiered seating rings */}
        {[0.47, 0.51, 0.55].map((r, i) => (
          <mesh key={i} position-y={0.08 + i * 0.04} rotation-x={-Math.PI / 2} material={i === 1 ? MATS.gold : M.white}>
            <torusGeometry args={[r, 0.014, 6, 56]} />
          </mesh>
        ))}
        {/* Scoreboard */}
        <group position={[0, 0.24, -0.62]}>
          <mesh material={M.dark} castShadow>
            <boxGeometry args={[0.34, 0.18, 0.04]} />
          </mesh>
          <mesh position-z={0.022} material={M.screen}>
            <boxGeometry args={[0.29, 0.13, 0.005]} />
          </mesh>
        </group>
        {/* Floodlights */}
        {[
          [-0.66, -0.52],
          [0.66, -0.52],
          [-0.66, 0.52],
          [0.66, 0.52],
        ].map(([x, z], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position-y={0.26} material={M.dark} castShadow>
              <cylinderGeometry args={[0.008, 0.012, 0.52, 6]} />
            </mesh>
            <mesh position-y={0.53} material={GOLD}>
              <boxGeometry args={[0.14, 0.055, 0.02]} />
            </mesh>
            <Glow position={[0, 0.55, 0]} size={0.28} opacity={0.65} />
          </group>
        ))}
      </group>
      <FerryWheel />
      {/* Cultural pavilion + dome */}
      <group position={[-0.8, 0, -0.35]}>
        <mesh position-y={0.08} material={M.white} castShadow receiveShadow>
          <boxGeometry args={[0.42, 0.16, 0.3]} />
        </mesh>
        <mesh position-y={0.17} material={MATS.gold} castShadow>
          <boxGeometry args={[0.44, 0.02, 0.32]} />
        </mesh>
        <mesh position={[0.1, 0.18, 0]} material={M.glass}>
          <boxGeometry args={[0.2, 0.08, 0.2]} />
        </mesh>
        <mesh position={[-0.12, 0.18, 0]} material={M.white}>
          <sphereGeometry args={[0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
      <Glow position={[0, 0.3, 0]} size={1.4} opacity={0.18} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Defense harbour                                                    */
/* ------------------------------------------------------------------ */

function RadarDish() {
  const ref = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (ref.current) ref.current.rotation.y = s.clock.elapsedTime * 0.7;
  });
  return (
    <group ref={ref} position={[0.18, 0.3, -0.08]}>
      <mesh position-y={-0.12} material={MATS.steel}>
        <cylinderGeometry args={[0.008, 0.012, 0.24, 6]} />
      </mesh>
      <group rotation-x={-0.55} position-y={0.02}>
        <mesh material={MATS.steel} castShadow>
          <sphereGeometry args={[0.09, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6]} />
        </mesh>
        <mesh position-y={0.045} material={MATS.navalDark}>
          <cylinderGeometry args={[0.006, 0.006, 0.12, 5]} />
        </mesh>
      </group>
      <Glow position={[0, 0.12, 0]} color="#ff5266" size={0.12} opacity={0.7} />
    </group>
  );
}

function Searchlight() {
  const ref = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (ref.current) ref.current.rotation.y = s.clock.elapsedTime * 0.35;
  });
  return (
    <group ref={ref} position={[-0.35, 0.42, 0.28]}>
      <mesh rotation-x={Math.PI / 2} position-z={0.55}>
        <coneGeometry args={[0.09, 1.1, 12, 1, true]} />
        <meshBasicMaterial
          color="#ff4055"
          transparent
          opacity={0.07}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          side={THREE.DoubleSide}
        />
      </mesh>
      <Glow position={[0, 0, 0]} color="#ff4055" size={0.22} opacity={0.8} />
    </group>
  );
}

function Defense() {
  return (
    <group>
      <mesh position-y={0.018} receiveShadow material={M.plaza}>
        <cylinderGeometry args={[0.62, 0.68, 0.036, 36]} />
      </mesh>
      <mesh position-y={0.036} rotation-x={-Math.PI / 2} material={M.plazaDark}>
        <ringGeometry args={[0.46, 0.56, 36]} />
      </mesh>
      {/* Low concrete bastion with a shallow red dome */}
      <mesh position-y={0.075} material={M.concrete} castShadow receiveShadow>
        <cylinderGeometry args={[0.4, 0.46, 0.11, 36]} />
      </mesh>
      <mesh position-y={0.13} scale={[1, 0.58, 1]} material={MATS.crimson} castShadow>
        <sphereGeometry args={[0.33, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {[0.12, 0.31, 0.5].map((a) => (
        <mesh key={a} position-y={0.131} rotation-x={Math.PI / 2} rotation-z={a} material={MATS.navalDark}>
          <torusGeometry args={[0.332, 0.0035, 5, 36, Math.PI]} />
        </mesh>
      ))}
      <mesh position-y={0.14} rotation-x={Math.PI / 2} material={MATS.gold}>
        <torusGeometry args={[0.334, 0.007, 6, 44]} />
      </mesh>
      <mesh position-y={0.32} material={MATS.gold}>
        <cylinderGeometry args={[0.012, 0.02, 0.08, 8]} />
      </mesh>
      <mesh position-y={0.365} material={RED_GLOW}>
        <sphereGeometry args={[0.015, 8, 6]} />
      </mesh>
      <Glow position={[0, 0.4, 0]} color="#ff5266" size={0.34} opacity={0.45} />
      <LightBeam position={[0, 0.38, 0]} height={2.2} color="#ff5266" opacity={0.045} radius={0.1} />

      <RadarDish />
      <Searchlight />

      {/* Missile launchers */}
      {[
        [-0.28, 0.26],
        [-0.38, -0.1],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.038, z]} rotation-y={i * 0.7}>
          <mesh position-y={0.035} material={MATS.navalDark} castShadow>
            <boxGeometry args={[0.13, 0.06, 0.09]} />
          </mesh>
          {[-0.035, 0, 0.035].map((dx) => (
            <mesh key={dx} position={[dx, 0.11, 0.02]} rotation-x={-0.5} material={MATS.navalGrey} castShadow>
              <cylinderGeometry args={[0.012, 0.014, 0.16, 6]} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Breakwater and quay along the seaward edge */}
      <group position={[0.38, 0.02, 0.22]} rotation-y={-0.25}>
        <mesh position-y={0.025} material={M.concrete} receiveShadow>
          <boxGeometry args={[0.55, 0.05, 0.22]} />
        </mesh>
        <mesh position={[0.1, 0.09, -0.04]} material={M.concreteDark} castShadow>
          <boxGeometry args={[0.26, 0.12, 0.15]} />
        </mesh>
        <mesh position={[0.1, 0.155, -0.04]} rotation-z={0.06} material={MATS.steel}>
          <boxGeometry args={[0.28, 0.012, 0.16]} />
        </mesh>
        {[0.02, 0.2, 0.38].map((x) => (
          <mesh key={x} position={[x, 0.02, 0.14]} material={M.wood}>
            <cylinderGeometry args={[0.012, 0.014, 0.09, 6]} />
          </mesh>
        ))}
      </group>
      <group position={[-0.25, 0.03, -0.35]}>
        <mesh position-y={0.05} material={M.concreteDark} castShadow>
          <boxGeometry args={[0.28, 0.1, 0.18]} />
        </mesh>
        <mesh position-y={0.11} material={MATS.navalDark} castShadow>
          <boxGeometry args={[0.3, 0.02, 0.2]} />
        </mesh>
      </group>
      <Glow position={[0, 0.08, 0]} color="#ff5266" size={1.1} opacity={0.12} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Observatory & software valley                                      */
/* ------------------------------------------------------------------ */

function TechBlock({ x, z, w, d, h }: { x: number; z: number; w: number; d: number; h: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={h / 2} material={M.glass} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position-y={h + 0.015} material={M.greenRoof} castShadow>
        <boxGeometry args={[w * 1.04, 0.03, d * 1.04]} />
      </mesh>
      <mesh position={[0, h * 0.55, d / 2 + 0.002]} material={M.goldScreen}>
        <boxGeometry args={[w * 0.55, h * 0.12, 0.004]} />
      </mesh>
      {/* Solar panels */}
      <group position={[w * 0.25, h + 0.05, 0]} rotation-x={-0.35}>
        <mesh material={M.screen}>
          <boxGeometry args={[w * 0.3, 0.008, d * 0.5]} />
        </mesh>
      </group>
    </group>
  );
}

function Observatory() {
  return (
    <group>
      <mesh position-y={0.018} receiveShadow material={M.plaza}>
        <cylinderGeometry args={[0.56, 0.62, 0.036, 40]} />
      </mesh>
      <mesh position-y={0.038} rotation-x={-Math.PI / 2} material={M.plazaDark}>
        <ringGeometry args={[0.5, 0.55, 40]} />
      </mesh>
      {/* Main observatory */}
      <group position={[-0.1, 0, -0.04]} scale={1.16}>
        <mesh position-y={0.1} material={M.concrete} castShadow receiveShadow>
          <cylinderGeometry args={[0.21, 0.24, 0.2, 28]} />
        </mesh>
        <mesh position-y={0.2} material={M.white} castShadow receiveShadow>
          <cylinderGeometry args={[0.19, 0.21, 0.05, 28]} />
        </mesh>
        <mesh position-y={0.22} material={M.white} castShadow>
          <sphereGeometry args={[0.2, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
        <mesh position-y={0.28} rotation-z={0.6} rotation-y={0.4} material={M.dark}>
          <boxGeometry args={[0.045, 0.18, 0.22]} />
        </mesh>
        <mesh position={[0.16, 0.28, 0.1]} rotation-z={-0.75} material={MATS.steel} castShadow>
          <cylinderGeometry args={[0.035, 0.045, 0.34, 12]} />
        </mesh>
        <mesh position={[0.16, 0.28, 0.1]} rotation-z={-0.75} material={M.dark}>
          <cylinderGeometry args={[0.046, 0.046, 0.05, 12]} />
        </mesh>
        <Glow position={[0, 0.24, 0]} color="#68e7ff" size={0.3} opacity={0.35} />
      </group>

      {/* Software campus */}
      <TechBlock x={-0.36} z={0.2} w={0.24} d={0.18} h={0.26} />
      <TechBlock x={0.2} z={-0.3} w={0.2} d={0.16} h={0.2} />
      <TechBlock x={0.36} z={0.16} w={0.18} d={0.2} h={0.32} />
      <TechBlock x={-0.32} z={-0.26} w={0.16} d={0.14} h={0.16} />

      {/* Central plaza, paths and lamps */}
      <mesh position={[0.04, 0.04, 0.08]} rotation-x={-Math.PI / 2} material={M.concrete}>
        <circleGeometry args={[0.16, 28]} />
      </mesh>
      <mesh position={[0.04, 0.045, 0.08]} rotation-x={-Math.PI / 2} material={MATS.gold}>
        <ringGeometry args={[0.1, 0.11, 28]} />
      </mesh>
      <mesh position={[0.04, 0.045, 0.08]} rotation-x={-Math.PI / 2} material={M.pool}>
        <circleGeometry args={[0.055, 20]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={`path${i}`}
          position={[0.04 + Math.cos(i * 1.57 + 0.2) * 0.28, 0.036, 0.08 + Math.sin(i * 1.57 + 0.2) * 0.28]}
          rotation-y={-i * 1.57 - 0.2}
          material={M.stone}
        >
          <boxGeometry args={[0.4, 0.012, 0.05]} />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4].map((i) => {
        const a = (i / 5) * Math.PI * 2;
        return (
          <group key={`lamp${i}`} position={[0.04 + Math.cos(a) * 0.2, 0.04, 0.08 + Math.sin(a) * 0.2]}>
            <mesh position-y={0.05} material={MATS.steel}>
              <cylinderGeometry args={[0.003, 0.004, 0.1, 5]} />
            </mesh>
            <Glow position={[0, 0.105, 0]} color="#9fe9ff" size={0.07} opacity={0.7} />
          </group>
        );
      })}

      {/* Antenna mast */}
      <group position={[-0.4, 0, -0.04]}>
        <mesh position-y={0.3} material={MATS.steel} castShadow>
          <cylinderGeometry args={[0.008, 0.018, 0.6, 6]} />
        </mesh>
        <mesh position-y={0.6} material={MATS.steel}>
          <sphereGeometry args={[0.03, 8, 6]} />
        </mesh>
        <Glow position={[0, 0.64, 0]} color="#ff5266" size={0.14} opacity={0.85} />
      </group>

      {/* Satellite dish */}
      <group position={[0.38, 0.06, -0.28]} rotation-y={0.6}>
        <mesh position-y={0.06} material={MATS.steel}>
          <cylinderGeometry args={[0.006, 0.01, 0.12, 5]} />
        </mesh>
        <mesh position-y={0.14} rotation-x={-0.6} material={M.white} castShadow>
          <sphereGeometry args={[0.075, 16, 8, 0, Math.PI * 2, 0, Math.PI / 3]} />
        </mesh>
      </group>
      <Glow position={[0, 0.1, 0]} color="#68e7ff" size={1.1} opacity={0.12} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Energy port & refinery                                             */
/* ------------------------------------------------------------------ */

function SmokeStack({ x, z, height, seed = 0 }: { x: number; z: number; height: number; seed?: number }) {
  const puffs = useRef<(THREE.Sprite | null)[]>([]);
  const map = useMemo(() => getGlowTexture(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    puffs.current.forEach((p, i) => {
      if (!p) return;
      const k = (t * 0.16 + i / 4 + seed * 0.13) % 1;
      p.position.y = height + k * 0.8;
      p.position.x = Math.sin(k * 6 + seed) * k * 0.16;
      p.position.z = Math.cos(k * 5.2 + seed) * k * 0.12;
      const sc = 0.1 + k * 0.34;
      p.scale.setScalar(sc);
      p.material.opacity = 0.2 * (1 - k) * (1 - k);
    });
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={height / 2} material={M.concreteDark} castShadow>
        <cylinderGeometry args={[0.026, 0.038, height, 10]} />
      </mesh>
      {[0.3, 0.55, 0.8].map((f) => (
        <mesh key={f} position-y={height * f} material={MATS.crimson}>
          <cylinderGeometry args={[0.03 - f * 0.005, 0.031 - f * 0.005, 0.02, 10]} />
        </mesh>
      ))}
      <mesh position-y={height} material={RED_GLOW}>
        <cylinderGeometry args={[0.03, 0.032, 0.012, 10]} />
      </mesh>
      {Array.from({ length: 4 }, (_, i) => (
        <sprite
          key={i}
          ref={(el) => {
            puffs.current[i] = el;
          }}
          position={[0, height, 0]}
          scale={[0.1, 0.1, 1]}
        >
          <spriteMaterial
            map={map}
            color="#aeb6bf"
            transparent
            opacity={0.16}
            depthWrite={false}
          />
        </sprite>
      ))}
    </group>
  );
}

function GantryCrane({ x, z, rot = 0, h = 0.5 }: { x: number; z: number; rot?: number; h?: number }) {
  const w = 0.16;
  return (
    <group position={[x, 0, z]} rotation-y={rot}>
      {[-1, 1].map((sx) => (
        <group key={sx} position-x={(w / 2) * sx}>
          {[-1, 1].map((sz) => (
            <mesh key={sz} position={[0, h / 2, (w / 4) * sz]} material={MATS.steel} castShadow>
              <boxGeometry args={[0.012, h, 0.012]} />
            </mesh>
          ))}
          <mesh position-y={h} material={MATS.gold}>
            <boxGeometry args={[0.02, 0.024, w * 0.62]} />
          </mesh>
        </group>
      ))}
      {/* Boom reaching over the quay */}
      <mesh position={[0, h, -w * 0.36]} material={MATS.gold} castShadow>
        <boxGeometry args={[w + 0.16, 0.02, 0.024]} />
      </mesh>
      <mesh position={[0.04, h - 0.13, -w * 0.36]} material={MATS.steel}>
        <boxGeometry args={[0.012, 0.02, 0.012]} />
      </mesh>
      <mesh position={[0.04, h - 0.2, -w * 0.36]} material={M.dark}>
        <boxGeometry args={[0.028, 0.02, 0.04]} />
      </mesh>
      <Glow position={[0.04, h - 0.2, -w * 0.36]} color="#ffcf72" size={0.16} opacity={0.5} />
    </group>
  );
}

function Tank({ x, z, r, h, tone = '#cfc9bc' }: { x: number; z: number; r: number; h: number; tone?: string }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={h / 2} castShadow receiveShadow>
        <cylinderGeometry args={[r, r, h, 18]} />
        <meshStandardMaterial color={tone} roughness={0.62} metalness={0.3} />
      </mesh>
      <mesh position-y={h} material={MATS.steel}>
        <sphereGeometry args={[r, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {[0.25, 0.65].map((f) => (
        <mesh key={f} position-y={h * f} material={MATS.gold}>
          <torusGeometry args={[r * 1.01, 0.005, 5, 24]} />
        </mesh>
      ))}
      <mesh position-y={h + r * 0.2} material={MATS.steel}>
        <cylinderGeometry args={[0.004, 0.006, r * 1.1, 5]} />
      </mesh>
    </group>
  );
}

function Industry() {
  return (
    <group>
      {/* Quay platform with a pale stone apron */}
      <mesh position={[0.1, 0.008, 0.12]} receiveShadow material={M.stone}>
        <boxGeometry args={[1.45, 0.036, 0.82]} />
      </mesh>
      <mesh position={[0.1, 0.03, 0.12]} receiveShadow material={M.concrete}>
        <boxGeometry args={[1.3, 0.014, 0.7]} />
      </mesh>
      <mesh position={[0.1, 0.04, 0.49]} material={MATS.gold}>
        <boxGeometry args={[1.3, 0.01, 0.02]} />
      </mesh>
      {/* Bollards along the quay edge */}
      {[-0.45, -0.2, 0.06, 0.32, 0.58].map((x) => (
        <mesh key={x} position={[x, 0.05, 0.47]} material={M.dark}>
          <cylinderGeometry args={[0.012, 0.016, 0.03, 6]} />
        </mesh>
      ))}

      {/* Refinery columns */}
      <group position={[-0.34, 0.04, -0.08]}>
        {[
          [0, 0, 0.15, 0.52],
          [0.14, 0.06, 0.11, 0.38],
          [-0.13, 0.09, 0.09, 0.3],
        ].map(([x, z, r, h], i) => (
          <group key={i} position={[x, 0, z]}>
            <mesh position-y={h / 2} material={M.white} castShadow receiveShadow>
              <cylinderGeometry args={[r, r * 1.08, h, 16]} />
            </mesh>
            <mesh position-y={h + 0.01} material={MATS.gold}>
              <cylinderGeometry args={[r * 0.55, r * 0.7, 0.03, 12]} />
            </mesh>
            {[0.3, 0.55, 0.78].map((f) => (
              <mesh key={f} position-y={h * f} material={MATS.steel}>
                <torusGeometry args={[r * 1.02, 0.004, 5, 20]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* Pipe bridge */}
        <mesh position={[0.05, 0.2, -0.1]} rotation-z={Math.PI / 2} material={MATS.steel}>
          <cylinderGeometry args={[0.01, 0.01, 0.55, 6]} />
        </mesh>
        <mesh position={[0.05, 0.26, -0.1]} rotation-z={Math.PI / 2} material={MATS.gold}>
          <cylinderGeometry args={[0.007, 0.007, 0.55, 6]} />
        </mesh>
        <Glow position={[0, 0.36, 0]} color="#ffb066" size={0.5} opacity={0.25} />
      </group>

      {/* Storage tanks */}
      <Tank x={0.3} z={0.28} r={0.105} h={0.14} />
      <Tank x={0.54} z={0.3} r={0.078} h={0.115} tone="#b9b3a5" />
      <Tank x={0.35} z={0.06} r={0.064} h={0.1} tone="#d8d2c4" />
      <Tank x={0.56} z={0.07} r={0.07} h={0.105} />

      {/* Chimneys */}
      <SmokeStack x={-0.05} z={-0.26} height={0.66} seed={1} />
      <SmokeStack x={0.14} z={-0.3} height={0.5} seed={2} />

      {/* Gantry cranes on the water side */}
      <GantryCrane x={-0.15} z={0.46} rot={0} h={0.48} />
      <GantryCrane x={0.28} z={0.48} rot={0} h={0.42} />
      <GantryCrane x={0.62} z={0.45} rot={0.08} h={0.36} />

      {/* Container stacks */}
      {[
        [-0.36, 0.32, '#c0392b'],
        [-0.22, 0.34, '#2471a3'],
        [-0.09, 0.31, '#d68910'],
        [-0.3, 0.22, '#1e8449'],
        [0.7, 0.22, '#7d3c98'],
      ].map(([x, z, c], i) => (
        <group key={i} position={[x as number, 0.045, z as number]}>
          <mesh position-y={0.035} castShadow receiveShadow>
            <boxGeometry args={[0.11, 0.06, 0.055]} />
            <meshStandardMaterial color={c as string} roughness={0.72} metalness={0.18} />
          </mesh>
          {i % 2 === 0 && (
            <mesh position-y={0.1} castShadow>
              <boxGeometry args={[0.11, 0.06, 0.055]} />
              <meshStandardMaterial color="#2f6f92" roughness={0.72} metalness={0.18} />
            </mesh>
          )}
        </group>
      ))}

      {/* Jetty lights */}
      {[-0.5, -0.2, 0.1, 0.4, 0.7].map((x) => (
        <group key={x} position={[x, 0.02, 0.53]}>
          <mesh position-y={0.08} material={MATS.steel}>
            <cylinderGeometry args={[0.004, 0.005, 0.16, 5]} />
          </mesh>
          <Glow position={[0, 0.17, 0]} color="#ffd36a" size={0.09} opacity={0.85} />
        </group>
      ))}
      <Glow position={[0, 0.1, 0.1]} color="#ff9d4d" size={1.5} opacity={0.15} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Marina & resort                                                    */
/* ------------------------------------------------------------------ */

function MarinaYacht({ x, z, rot = 0, sail = false }: { x: number; z: number; rot?: number; sail?: boolean }) {
  return (
    <group position={[x, 0, z]} rotation-y={rot}>
      <mesh position-y={0.025} material={MATS.white} castShadow>
        <boxGeometry args={[0.055, 0.028, 0.2]} />
      </mesh>
      <mesh position={[0, 0.008, 0]} material={MATS.navy}>
        <boxGeometry args={[0.057, 0.012, 0.202]} />
      </mesh>
      <mesh position={[0, 0.04, -0.04]} material={MATS.white} castShadow>
        <boxGeometry args={[0.036, 0.02, 0.07]} />
      </mesh>
      <mesh position={[0, 0.045, -0.04]} material={MATS.glass}>
        <boxGeometry args={[0.037, 0.008, 0.071]} />
      </mesh>
      <mesh position={[0, 0.024, 0.106]} rotation-x={Math.PI / 2} material={MATS.white}>
        <coneGeometry args={[0.027, 0.06, 4]} />
      </mesh>
      {sail ? (
        <>
          <mesh position-y={0.13} material={MATS.steel}>
            <cylinderGeometry args={[0.002, 0.0025, 0.19, 5]} />
          </mesh>
          <mesh position={[0, 0.12, -0.02]} material={MATS.sail}>
            <boxGeometry args={[0.002, 0.16, 0.09]} />
          </mesh>
        </>
      ) : (
        <mesh position-y={0.065} material={MATS.gold}>
          <cylinderGeometry args={[0.004, 0.005, 0.06, 5]} />
        </mesh>
      )}
    </group>
  );
}

function Lighthouse({ position = [1.02, -0.02, 0.62] as [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position-y={0.01} material={M.concreteDark} receiveShadow>
        <cylinderGeometry args={[0.13, 0.16, 0.06, 10]} />
      </mesh>
      <mesh position-y={0.2} material={M.white} castShadow>
        <cylinderGeometry args={[0.035, 0.06, 0.36, 12]} />
      </mesh>
      {[0.09, 0.19, 0.29].map((y) => (
        <mesh key={y} position-y={y} material={MATS.crimson}>
          <cylinderGeometry args={[0.049 - y * 0.055, 0.052 - y * 0.055, 0.03, 12]} />
        </mesh>
      ))}
      <mesh position-y={0.4} material={MATS.gold}>
        <cylinderGeometry args={[0.05, 0.05, 0.012, 12]} />
      </mesh>
      <mesh position-y={0.43} material={M.glass}>
        <cylinderGeometry args={[0.032, 0.032, 0.04, 10]} />
      </mesh>
      <mesh position-y={0.46} material={MATS.gold}>
        <coneGeometry args={[0.04, 0.05, 10]} />
      </mesh>
      <Glow position={[0, 0.43, 0]} color="#ffe6a0" size={0.22} opacity={0.85} />
    </group>
  );
}

function Resort({ waterRel }: { waterRel: number }) {
  const deckY = waterRel + 0.02;
  return (
    <group>
      {/* Landscaped resort terrace with a narrow sand lip */}
      <mesh position-y={0.006} receiveShadow material={M.sand}>
        <cylinderGeometry args={[0.54, 0.6, 0.026, 44]} />
      </mesh>
      <mesh position-y={0.016} receiveShadow material={M.greenRoof}>
        <cylinderGeometry args={[0.5, 0.55, 0.02, 44]} />
      </mesh>
      <mesh position-y={0.027} rotation-x={-Math.PI / 2} material={M.sandLight}>
        <ringGeometry args={[0.53, 0.6, 44]} />
      </mesh>
      <mesh position-y={0.029} rotation-x={-Math.PI / 2} material={M.stone}>
        <ringGeometry args={[0.3, 0.38, 40, 1, 0, Math.PI * 1.35]} />
      </mesh>

      {/* Hotel: two white wings + a taller central block, gold bands, sea-facing glass */}
      <group position={[-0.16, 0, -0.1]} rotation-y={-0.08}>
        <mesh position-y={0.17} material={M.white} castShadow receiveShadow>
          <boxGeometry args={[0.26, 0.34, 0.2]} />
        </mesh>
        <mesh position-y={0.17} position-x={0.132} material={M.glass} castShadow>
          <boxGeometry args={[0.008, 0.3, 0.17]} />
        </mesh>
        {[0.09, 0.2, 0.31].map((y) => (
          <mesh key={y} position-y={y} material={MATS.gold}>
            <boxGeometry args={[0.268, 0.01, 0.208]} />
          </mesh>
        ))}
        <mesh position-y={0.375} material={M.white} castShadow>
          <boxGeometry args={[0.19, 0.05, 0.16]} />
        </mesh>
        <mesh position-y={0.405} material={MATS.gold}>
          <boxGeometry args={[0.2, 0.012, 0.17]} />
        </mesh>
        {[-0.24, 0.22].map((x, i) => (
          <group key={i} position={[x, 0, 0.03]}>
            <mesh position-y={0.09} material={M.white} castShadow receiveShadow>
              <boxGeometry args={[0.2, 0.18, 0.17]} />
            </mesh>
            <mesh position-y={0.183} material={MATS.gold}>
              <boxGeometry args={[0.206, 0.01, 0.176]} />
            </mesh>
            {[-0.06, 0.02, 0.1].map((wy) => (
              <mesh key={wy} position={[0.101, wy, 0]} material={M.glassWarm}>
                <boxGeometry args={[0.004, 0.045, 0.14]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* rooftop pool and terrace */}
        <mesh position={[0.0, 0.365, 0.032]} rotation-x={-Math.PI / 2} material={M.pool}>
          <circleGeometry args={[0.045, 18]} />
        </mesh>
        <mesh position={[0, 0.365, 0.032]} rotation-x={-Math.PI / 2} material={MATS.gold}>
          <ringGeometry args={[0.045, 0.055, 18]} />
        </mesh>
      </group>

      {/* Beach club + pool + cabanas */}
      <group position={[0.26, 0, -0.22]} rotation-y={0.3}>
        <mesh position-y={0.045} material={M.white} castShadow receiveShadow>
          <boxGeometry args={[0.26, 0.09, 0.12]} />
        </mesh>
        <mesh position-y={0.097} material={MATS.gold}>
          <boxGeometry args={[0.27, 0.012, 0.13]} />
        </mesh>
        <mesh position-z={0.061} material={M.glassWarm}>
          <boxGeometry args={[0.2, 0.04, 0.004]} />
        </mesh>
      </group>
      <mesh position={[0.12, 0.03, 0.16]} rotation-x={-Math.PI / 2} material={M.pool}>
        <circleGeometry args={[0.095, 24]} />
      </mesh>
      <mesh position={[0.12, 0.033, 0.16]} rotation-x={-Math.PI / 2} material={MATS.gold}>
        <ringGeometry args={[0.09, 0.102, 24]} />
      </mesh>
      {[
        [0.28, 0.08],
        [0.34, -0.02],
        [0.22, -0.06],
      ].map(([x, z], i) => (
        <group key={i} position={[x, 0.025, z]}>
          <mesh position-y={0.05} material={MATS.steel}>
            <cylinderGeometry args={[0.003, 0.003, 0.1, 5]} />
          </mesh>
          <mesh position-y={0.105} material={i % 2 ? MATS.crimson : MATS.gold}>
            <coneGeometry args={[0.05, 0.026, 8, 1, true]} />
          </mesh>
        </group>
      ))}

      {/* Seaward boardwalk, finger docks and moored yachts */}
      <group position={[0, deckY, 0]}>
        <mesh position={[0.78, 0, 0]} material={M.wood} receiveShadow>
          <boxGeometry args={[1.16, 0.022, 0.1]} />
        </mesh>
        <mesh position={[1.37, -0.01, 0]} material={M.stone} receiveShadow>
          <boxGeometry args={[0.09, 0.05, 0.16]} />
        </mesh>
        {[0.55, 0.78, 1.01, 1.24].map((x) => (
          <group key={x}>
            <mesh position={[x, -0.004, 0]} material={M.wood} receiveShadow>
              <boxGeometry args={[0.045, 0.016, 0.58]} />
            </mesh>
            {[-0.29, 0.29].map((z) => (
              <mesh key={z} position={[x, -0.05, z]} material={MATS.woodDark}>
                <cylinderGeometry args={[0.006, 0.008, 0.1, 5]} />
              </mesh>
            ))}
          </group>
        ))}
        {[0.34, 0.55, 0.78, 1.01, 1.24].map((x) => (
          <group key={`post${x}`}>
            {[-0.09, 0.09].map((z) => (
              <mesh key={z} position={[x, -0.045, z]} material={MATS.woodDark}>
                <cylinderGeometry args={[0.005, 0.007, 0.09, 5]} />
              </mesh>
            ))}
          </group>
        ))}
        <MarinaYacht x={0.66} z={0.3} sail />
        <MarinaYacht x={0.9} z={0.31} />
        <MarinaYacht x={1.13} z={0.3} sail />
        <MarinaYacht x={0.66} z={-0.3} />
        <MarinaYacht x={0.9} z={-0.31} sail />
        <MarinaYacht x={1.13} z={-0.3} />
        <Lighthouse position={[1.38, 0.0, 0.02]} />
      </group>

      {/* Warm beach lights */}
      {[[0.2, -0.02], [0.5, -0.02], [0.36, 0.1]].map(([x, z], i) => (
        <Glow key={i} position={[x, 0.07, z]} color="#ffd36a" size={0.1} opacity={0.5} />
      ))}
      <Glow position={[0, 0.06, 0]} color="#ffd36a" size={1.2} opacity={0.13} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Registry                                                           */
/* ------------------------------------------------------------------ */

const REGISTRY: Record<string, (props: { waterRel: number }) => ReactElement> = {
  finance: Finance,
  culture: Stadium,
  military: Defense,
  tech: Observatory,
  industry: Industry,
  resort: Resort,
};

const LANDMARK_SCALE: Record<string, number> = {
  finance: 1,
  culture: 1.12,
  military: 1.1,
  tech: 1.22,
  industry: 1.18,
  resort: 1.15,
};

/** Pick the yaw that points local +X toward the largest stretch of open water. */
function seaFacingYaw(field: TerrainField, x: number, z: number) {
  let best = 0;
  let bestScore = -1;
  const outX = x / Math.hypot(x, z);
  const outZ = z / Math.hypot(x, z);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    let water = 0;
    for (let r = 1.2; r <= 4.4; r += 0.4) {
      const u = (x + cos * r) / field.mapW + 0.5;
      const v = (z + sin * r) / field.mapH + 0.5;
      water += 1 - sampleField(field, field.land, u, v);
    }
    // Prefer the open sea on the outer side of the board.
    const outward = 0.72 + 0.28 * (cos * outX + sin * outZ);
    const score = water * outward;
    if (score > bestScore) {
      bestScore = score;
      best = a;
    }
  }
  return -best;
}

export function Landmarks({ field }: { field: TerrainField }) {
  return (
    <group>
      {LANDMARKS.map((lm) => {
        const { x, z } = uvToWorld(field, lm.u, lm.v);
        const y = Math.max(WATER_Y, terrainHeightAt(field, x, z));
        const Comp = REGISTRY[lm.style];
        if (!Comp) return null;
        const yaw = lm.id === 'yesilim-marina' ? seaFacingYaw(field, x, z) : lm.rotation;
        return (
          <group
            key={lm.id}
            position={[x, y, z]}
            rotation-y={yaw}
            scale={LANDMARK_SCALE[lm.style] ?? 1}
          >
            <Comp waterRel={WATER_Y - y} />
          </group>
        );
      })}
    </group>
  );
}

