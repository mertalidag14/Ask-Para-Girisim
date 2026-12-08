import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { MATS } from './vessels';
import { WATER_Y, mulberry32, terrainHeightAt, uvToWorld, type TerrainField } from './terrain';

/* ------------------------------------------------------------------ */
/*  Materials                                                          */
/* ------------------------------------------------------------------ */

const m = (color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.2, ...extra });

const CAR_PAINTS = [
  m('#f1f3f6'), // pearl white
  m('#1e2430'), // obsidian
  m('#d4af37', { metalness: 0.65, roughness: 0.3 }), // APG gold
  m('#c0392b'), // crimson
  m('#2563eb'), // sapphire
  m('#0d9488'), // emerald teal
  m('#9ca3af', { metalness: 0.55 }), // silver
];

const TAXI_YELLOW = m('#f5b700', { roughness: 0.4 });
const BUS_WHITE = m('#e9edf2', { roughness: 0.4 });
const TRUCK_CAB = m('#1f3a5f', { roughness: 0.45 });
const ARMOR_MAT = m('#3c434d', { roughness: 0.7, metalness: 0.3 });
const TIRE_MAT = m('#121316', { roughness: 0.9, metalness: 0.05 });

const HEADLIGHT_MAT = new THREE.MeshBasicMaterial({ color: '#fff7d6' });
const TAILLIGHT_MAT = new THREE.MeshBasicMaterial({ color: '#ff2b3a' });
const SIREN_BLUE = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
const SIREN_RED = new THREE.MeshBasicMaterial({ color: '#ff334b' });

/* ------------------------------------------------------------------ */
/*  Vehicle models (front -> +Z, bottom at y = 0)                      */
/* ------------------------------------------------------------------ */

function Wheels({ x, zFront, zRear, r = 0.007 }: { x: number; zFront: number; zRear: number; r?: number }) {
  const positions: [number, number, number][] = [
    [-x, r, zFront],
    [x, r, zFront],
    [-x, r, zRear],
    [x, r, zRear],
  ];
  return (
    <>
      {positions.map((p, i) => (
        <mesh key={i} position={p} rotation-z={Math.PI / 2} material={TIRE_MAT}>
          <cylinderGeometry args={[r, r, 0.006, 8]} />
        </mesh>
      ))}
    </>
  );
}

function Sedan({ paint, isTaxi = false }: { paint: THREE.Material; isTaxi?: boolean }) {
  return (
    <group>
      <Wheels x={0.017} zFront={0.023} zRear={-0.023} />
      {/* Body */}
      <mesh position={[0, 0.012, 0]} material={paint} castShadow>
        <boxGeometry args={[0.035, 0.013, 0.078]} />
      </mesh>
      {/* Cabin */}
      <mesh position={[0, 0.022, -0.004]} material={paint} castShadow>
        <boxGeometry args={[0.029, 0.011, 0.04]} />
      </mesh>
      {/* Glass band */}
      <mesh position={[0, 0.022, -0.004]} material={MATS.glass}>
        <boxGeometry args={[0.03, 0.007, 0.041]} />
      </mesh>
      {isTaxi && (
        <mesh position={[0, 0.03, -0.002]} material={MATS.white}>
          <boxGeometry args={[0.012, 0.005, 0.008]} />
        </mesh>
      )}
      {/* Headlights & taillights */}
      <mesh position={[0.011, 0.012, 0.0395]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.011, 0.012, 0.0395]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[0.011, 0.012, -0.0395]} material={TAILLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.011, 0.012, -0.0395]} material={TAILLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
    </group>
  );
}

function Bus() {
  return (
    <group>
      <Wheels x={0.019} zFront={0.036} zRear={-0.036} r={0.008} />
      <mesh position={[0, 0.022, 0]} material={BUS_WHITE} castShadow>
        <boxGeometry args={[0.039, 0.03, 0.108]} />
      </mesh>
      <mesh position={[0, 0.026, 0.002]} material={MATS.glass}>
        <boxGeometry args={[0.04, 0.012, 0.098]} />
      </mesh>
      <mesh position={[0, 0.014, 0]} material={MATS.gold}>
        <boxGeometry args={[0.04, 0.005, 0.106]} />
      </mesh>
      <mesh position={[0.012, 0.012, 0.0545]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.012, 0.012, 0.0545]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[0.012, 0.012, -0.0545]} material={TAILLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.012, 0.012, -0.0545]} material={TAILLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
    </group>
  );
}

function Truck({ trailerMat }: { trailerMat: THREE.Material }) {
  return (
    <group>
      <Wheels x={0.019} zFront={0.034} zRear={-0.036} r={0.008} />
      {/* Cab */}
      <mesh position={[0, 0.02, 0.036]} material={TRUCK_CAB} castShadow>
        <boxGeometry args={[0.036, 0.025, 0.028]} />
      </mesh>
      <mesh position={[0, 0.024, 0.043]} material={MATS.glass}>
        <boxGeometry args={[0.037, 0.009, 0.016]} />
      </mesh>
      {/* Cargo container */}
      <mesh position={[0, 0.024, -0.018]} material={trailerMat} castShadow>
        <boxGeometry args={[0.039, 0.032, 0.074]} />
      </mesh>
      <mesh position={[0.012, 0.011, 0.0505]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.012, 0.011, 0.0505]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[0.012, 0.011, -0.0555]} material={TAILLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.012, 0.011, -0.0555]} material={TAILLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
    </group>
  );
}

function PatrolCar({ sirenRef }: { sirenRef: React.RefObject<THREE.Group | null> }) {
  return (
    <group>
      <Wheels x={0.018} zFront={0.027} zRear={-0.027} r={0.008} />
      <mesh position={[0, 0.015, 0]} material={ARMOR_MAT} castShadow>
        <boxGeometry args={[0.038, 0.018, 0.088]} />
      </mesh>
      <mesh position={[0, 0.026, -0.004]} material={ARMOR_MAT} castShadow>
        <boxGeometry args={[0.033, 0.012, 0.05]} />
      </mesh>
      <mesh position={[0, 0.026, 0.008]} material={MATS.glass}>
        <boxGeometry args={[0.034, 0.007, 0.022]} />
      </mesh>
      <group ref={sirenRef} position={[0, 0.034, 0.004]}>
        <mesh position={[-0.006, 0, 0]} material={SIREN_BLUE}>
          <boxGeometry args={[0.008, 0.005, 0.007]} />
        </mesh>
        <mesh position={[0.006, 0, 0]} material={SIREN_RED}>
          <boxGeometry args={[0.008, 0.005, 0.007]} />
        </mesh>
      </group>
      <mesh position={[0.012, 0.014, 0.0445]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
      <mesh position={[-0.012, 0.014, 0.0445]} material={HEADLIGHT_MAT}>
        <boxGeometry args={[0.007, 0.004, 0.002]} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Road & bridge routes traced in image UV coordinates (0..1)         */
/* ------------------------------------------------------------------ */

export interface RoadRoute {
  id: string;
  closed: boolean;
  /** Minimum world height along the route so bridges never dip below water */
  bridgeDeckY: number;
  points: [number, number][];
}

export const ROAD_ROUTES: RoadRoute[] = [
  // 1. Central Finance Island ring boulevard
  {
    id: 'central-loop',
    closed: true,
    bridgeDeckY: WATER_Y + 0.25,
    points: [
      [0.535, 0.365],
      [0.598, 0.388],
      [0.625, 0.438],
      [0.616, 0.515],
      [0.572, 0.532],
      [0.502, 0.488],
      [0.484, 0.458],
      [0.488, 0.405],
    ],
  },
  // 2. Trans-island highway: Defense Harbor -> bridge -> Central -> NE bridge -> East Coast
  {
    id: 'east-west-corridor',
    closed: false,
    bridgeDeckY: WATER_Y + 0.25,
    points: [
      [0.215, 0.485],
      [0.265, 0.495],
      [0.322, 0.466],
      [0.485, 0.460],
      [0.502, 0.488],
      [0.572, 0.525],
      [0.620, 0.450],
      [0.626, 0.395],
      [0.736, 0.298],
      [0.742, 0.236],
      [0.702, 0.188],
      [0.642, 0.128],
      [0.614, 0.060],
    ],
  },
  // 3. South-West Mainland grand coastal loop + Defense & Central bridge loop
  {
    id: 'sw-grand-loop',
    closed: true,
    bridgeDeckY: WATER_Y + 0.25,
    points: [
      [0.574, 0.530],
      [0.555, 0.675],
      [0.514, 0.746],
      [0.478, 0.872],
      [0.402, 0.892],
      [0.312, 0.885],
      [0.214, 0.860],
      [0.134, 0.812],
      [0.078, 0.736],
      [0.092, 0.664],
      [0.165, 0.635],
      [0.238, 0.652],
      [0.268, 0.665],
      [0.322, 0.652],
      [0.425, 0.555],
      [0.502, 0.488],
    ],
  },
  // 4. Defense Harbor Island -> South bridge -> SW Mainland -> SW bridge -> Defense Harbor
  {
    id: 'defense-bridge-loop',
    closed: true,
    bridgeDeckY: WATER_Y + 0.25,
    points: [
      [0.258, 0.518],
      [0.268, 0.665],
      [0.322, 0.652],
      [0.425, 0.555],
      [0.486, 0.460],
      [0.325, 0.466],
      [0.260, 0.495],
    ],
  },
  // 5. South-East Islands & Bridges route (Central -> SE Islands -> Marina)
  {
    id: 'se-archipelago',
    closed: false,
    bridgeDeckY: WATER_Y + 0.25,
    points: [
      [0.572, 0.525],
      [0.618, 0.522],
      [0.722, 0.602],
      [0.778, 0.642],
      [0.848, 0.722],
      [0.910, 0.735],
      [0.934, 0.805],
      [0.885, 0.880],
      [0.815, 0.875],
      [0.775, 0.835],
      [0.678, 0.832],
      [0.635, 0.905],
    ],
  },
  // 6. Top-Left Stadium Island ring road
  {
    id: 'stadium-ring',
    closed: true,
    bridgeDeckY: WATER_Y + 0.25,
    points: [
      [0.074, 0.132],
      [0.118, 0.088],
      [0.195, 0.080],
      [0.264, 0.098],
      [0.278, 0.148],
      [0.228, 0.205],
      [0.160, 0.240],
      [0.086, 0.220],
    ],
  },
  // 7. East Mainland coastal & upper terrace road
  {
    id: 'east-coast',
    closed: false,
    bridgeDeckY: WATER_Y + 0.25,
    points: [
      [0.614, 0.060],
      [0.642, 0.128],
      [0.702, 0.188],
      [0.738, 0.236],
      [0.736, 0.298],
      [0.754, 0.366],
      [0.822, 0.388],
      [0.905, 0.405],
      [0.958, 0.425],
    ],
  },
];

/* ------------------------------------------------------------------ */
/*  Road traffic simulation                                            */
/* ------------------------------------------------------------------ */

export type VehicleKind = 'sedan' | 'taxi' | 'bus' | 'truck' | 'patrol';

interface CarSpec {
  kind: VehicleKind;
  routeIndex: number;
  direction: 1 | -1;
  offset: number; // 0..1 start phase along curve
  speed: number;  // world units / sec
  paintIdx: number;
}

const LANE_OFFSET = 0.022; // right-hand driving lane offset
const UP = new THREE.Vector3(0, 1, 0);

export function buildRouteCurve(route: RoadRoute, field: TerrainField) {
  const pts = route.points.map(([u, v]) => {
    const { x, z } = uvToWorld(field, u, v);
    const y = Math.max(route.bridgeDeckY, terrainHeightAt(field, x, z));
    return new THREE.Vector3(x, y, z);
  });
  const curve = new THREE.CatmullRomCurve3(pts, route.closed, 'catmullrom', 0.25);
  const length = curve.getLength();
  return { curve, length, closed: route.closed, bridgeDeckY: route.bridgeDeckY };
}

function RoadCar({
  spec,
  curves,
  field,
}: {
  spec: CarSpec;
  curves: ReturnType<typeof buildRouteCurve>[];
  field: TerrainField;
}) {
  const group = useRef<THREE.Group>(null);
  const sirenRef = useRef<THREE.Group>(null);
  const route = curves[spec.routeIndex];
  const progress = useRef(spec.offset);
  const dirRef = useRef<1 | -1>(spec.direction);

  const tmp = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      ahead: new THREE.Vector3(),
      tan: new THREE.Vector3(),
      right: new THREE.Vector3(),
    }),
    []
  );

  useFrame((state, delta) => {
    const g = group.current;
    if (!g || route.length < 0.1) return;
    const dt = Math.min(delta, 0.05);

    progress.current += ((spec.speed * dt) / route.length) * dirRef.current;

    if (route.closed) {
      progress.current = ((progress.current % 1) + 1) % 1;
    } else {
      if (progress.current >= 1) {
        progress.current = 1 - (progress.current - 1);
        dirRef.current = -1;
      } else if (progress.current <= 0) {
        progress.current = -progress.current;
        dirRef.current = 1;
      }
    }

    const u = THREE.MathUtils.clamp(progress.current, 0.001, 0.999);
    const du = 0.015 / route.length;
    const uAhead = route.closed
      ? (((u + du * dirRef.current) % 1) + 1) % 1
      : THREE.MathUtils.clamp(u + du * dirRef.current, 0, 1);

    route.curve.getPointAt(u, tmp.pos);
    route.curve.getPointAt(uAhead, tmp.ahead);

    tmp.tan.subVectors(tmp.ahead, tmp.pos);
    if (tmp.tan.lengthSq() < 1e-8) {
      route.curve.getTangentAt(u, tmp.tan).multiplyScalar(dirRef.current);
    }
    tmp.tan.normalize();

    // Right-hand lane offset perpendicular to horizontal travel direction
    tmp.right.crossVectors(tmp.tan, UP).normalize();
    const wx = tmp.pos.x + tmp.right.x * LANE_OFFSET;
    const wz = tmp.pos.z + tmp.right.z * LANE_OFFSET;

    // Sample terrain height while respecting minimum bridge deck height
    const groundY = Math.max(route.bridgeDeckY, terrainHeightAt(field, wx, wz));
    const aheadX = tmp.ahead.x + tmp.right.x * LANE_OFFSET;
    const aheadZ = tmp.ahead.z + tmp.right.z * LANE_OFFSET;
    const aheadGroundY = Math.max(route.bridgeDeckY, terrainHeightAt(field, aheadX, aheadZ));

    g.position.set(wx, groundY + 0.002, wz);
    tmp.ahead.set(aheadX, aheadGroundY + 0.002, aheadZ);
    g.lookAt(tmp.ahead);

    if (sirenRef.current) {
      const flash = Math.floor(state.clock.elapsedTime * 7 + spec.paintIdx) % 2 === 0;
      sirenRef.current.rotation.y = flash ? 0 : Math.PI;
    }
  });

  return (
    <group ref={group}>
      {spec.kind === 'sedan' && <Sedan paint={CAR_PAINTS[spec.paintIdx % CAR_PAINTS.length]} />}
      {spec.kind === 'taxi' && <Sedan paint={TAXI_YELLOW} isTaxi />}
      {spec.kind === 'bus' && <Bus />}
      {spec.kind === 'truck' && <Truck trailerMat={CAR_PAINTS[spec.paintIdx % CAR_PAINTS.length]} />}
      {spec.kind === 'patrol' && <PatrolCar sirenRef={sirenRef} />}
    </group>
  );
}

export function RoadTraffic({ field, tension }: { field: TerrainField; tension: number }) {
  const curves = useMemo(() => ROAD_ROUTES.map((r) => buildRouteCurve(r, field)), [field]);
  const war = tension >= 70;
  const alert = tension >= 40;

  const cars = useMemo<CarSpec[]>(() => {
    const rand = mulberry32(88421);
    const list: CarSpec[] = [];

    const add = (kind: VehicleKind, routeIndex: number, count: number, baseSpeed: number) => {
      for (let i = 0; i < count; i++) {
        list.push({
          kind,
          routeIndex,
          direction: i % 2 === 0 ? 1 : -1,
          offset: (i / count + rand() * 0.12) % 1,
          speed: baseSpeed * (0.85 + rand() * 0.3),
          paintIdx: Math.floor(rand() * CAR_PAINTS.length),
        });
      }
    };

    // Everyday city & bridge traffic
    add('sedan', 0, 5, 0.36); // Central ring
    add('taxi', 0, 2, 0.42);
    add('sedan', 1, 6, 0.46); // East-West bridges + highway
    add('truck', 1, 2, 0.30);
    add('sedan', 2, 8, 0.44); // SW Mainland + bridges
    add('bus', 2, 2, 0.32);
    add('taxi', 2, 2, 0.48);
    add('sedan', 3, 4, 0.42); // Defense bridge loop
    add('truck', 3, 2, 0.29);
    add('sedan', 4, 5, 0.40); // SE Archipelago bridges
    add('taxi', 4, 2, 0.45);
    add('sedan', 5, 4, 0.36); // Stadium island
    add('bus', 5, 1, 0.28);
    add('sedan', 6, 4, 0.42); // East coast
    add('truck', 6, 2, 0.30);

    // Security / armored patrol convoys appear as geopolitical tension rises
    if (alert) {
      add('patrol', 1, war ? 4 : 2, 0.54);
      add('patrol', 3, war ? 3 : 2, 0.52);
    }
    if (war) {
      add('patrol', 0, 2, 0.48);
      add('patrol', 2, 2, 0.55);
    }

    return list;
  }, [alert, war]);

  return (
    <group>
      {cars.map((spec, i) => (
        <RoadCar key={`${spec.kind}-${spec.routeIndex}-${i}`} spec={spec} curves={curves} field={field} />
      ))}
    </group>
  );
}

export function countRoadVehicles(tension: number) {
  const war = tension >= 70;
  const alert = tension >= 40;
  const civilian = 5 + 2 + 6 + 2 + 8 + 2 + 2 + 4 + 2 + 5 + 2 + 4 + 1 + 4 + 2; // 51
  const patrols = (alert ? 2 + 2 : 0) + (war ? 2 + 1 + 2 + 2 : 0);
  return civilian + patrols;
}
