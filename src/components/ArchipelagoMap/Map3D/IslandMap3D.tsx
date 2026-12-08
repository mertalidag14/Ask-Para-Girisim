import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  Anchor,
  Car,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Move,
  Orbit,
  Plane,
  RotateCcw,
  Sailboat,
  Ship,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MapLocation } from '../../../data/gameData';
import { WATER_Y, buildTerrainField, terrainHeightAt, uvToWorld } from './terrain';
import { LANDMARK_BY_ID } from './world';
import {
  DioramaBase,
  IslandTerrain,
  SkyDome,
  Stars,
  Water,
} from './Terrain3D';
import { City, Palms, Trees } from './City3D';
import { RoadNetwork } from './Roads3D';
import { Landmarks } from './Landmarks3D';
import { Fleet, MATS, type FleetPlan } from './vessels';
import { AirlinerFlight, FighterFormation, GullFlock, HelicopterPatrol, type OrbitRoute } from './aircraft';
import { RoadTraffic, countRoadVehicles } from './vehicles';
import './IslandMap3D.css';

/* ------------------------------------------------------------------ */
/*  Types                                                               */
/* ------------------------------------------------------------------ */

export interface IslandMap3DProps {
  locations: MapLocation[];
  allLocations: MapLocation[];
  selectedId: string;
  onSelect: (id: string) => void;
  focusRequest: { id: string; n: number } | null;
  tension: number;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onSwitch2D: () => void;
}

interface CameraApi {
  zoom: (factor: number) => void;
  reset: () => void;
  focus: (x: number, y: number, z: number) => void;
}

interface CameraView {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const INITIAL_CAM = new THREE.Vector3(0, 15.4, 16.2);
const INITIAL_TARGET = new THREE.Vector3(0, 0.2, 0);
const MIN_DIST = 2.8;
const MAX_DIST = 34;

/** Project the whole diorama and push the camera back until it fits with margin. */
function computeFitView(camera: THREE.PerspectiveCamera, mapW: number, mapH: number): CameraView {
  const target = new THREE.Vector3(0, 0.32, 0);
  const dir = new THREE.Vector3(0, 1.06, 1.0).normalize();
  const test = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.1, 200);
  const corners = [
    new THREE.Vector3(-mapW / 2, 0.9, -mapH / 2),
    new THREE.Vector3(mapW / 2, 0.9, -mapH / 2),
    new THREE.Vector3(-mapW / 2, 0.9, mapH / 2),
    new THREE.Vector3(mapW / 2, 0.9, mapH / 2),
    new THREE.Vector3(0, 3.2, 0),
  ];
  let dist = 17;
  for (let i = 0; i < 14; i++) {
    test.position.copy(target).addScaledVector(dir, dist);
    test.lookAt(target);
    test.updateMatrixWorld();
    test.updateProjectionMatrix();
    let ext = 0;
    for (const c of corners) {
      const p = c.clone().project(test);
      ext = Math.max(ext, Math.abs(p.x), Math.abs(p.y));
    }
    if (Math.abs(ext - 0.94) < 0.004) break;
    dist *= ext / 0.94;
  }
  return { pos: target.clone().addScaledVector(dir, dist), target };
}

/* ------------------------------------------------------------------ */
/*  Location beacons                                                    */
/* ------------------------------------------------------------------ */

function Beacon({
  loc,
  field,
  selected,
  onSelect,
}: {
  loc: MapLocation;
  field: ReturnType<typeof buildTerrainField>;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const { x, z } = uvToWorld(field, loc.x / 100, loc.y / 100);
  const y = Math.max(WATER_Y, terrainHeightAt(field, x, z));
  const lift = LANDMARK_BY_ID[loc.id]?.beaconLift ?? 1.45;
  const isInov = loc.country === 'İnovanya';
  const color = isInov ? '#e0354b' : '#f1c75b';
  const ring = useRef<THREE.Mesh>(null);
  const gem = useRef<THREE.Mesh>(null);
  const beamMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.3,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    [color]
  );
  const ringMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
    [color]
  );
  const gemMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.25 }),
    [color]
  );

  const beamH = lift + (selected ? 0.5 : 0.3);

  useFrame((s) => {
    const t = s.clock.elapsedTime;
    const pulse = (t * 0.6 + loc.x * 0.01) % 1;
    if (ring.current) {
      ring.current.scale.setScalar(1 + pulse * (selected ? 2.4 : 1.6));
      ringMat.opacity = (1 - pulse) * (selected ? 0.9 : 0.55);
    }
    if (gem.current) {
      gem.current.rotation.y = t * 1.4;
      gem.current.position.y = y + lift + 0.12 + Math.sin(t * 2 + loc.y) * 0.05;
    }
    beamMat.opacity = selected ? 0.42 + Math.sin(t * 3) * 0.08 : 0.2;
  });

  return (
    <group>
      <mesh position={[x, y + beamH / 2, z]} material={beamMat} renderOrder={4}>
        <cylinderGeometry args={[0.018, 0.07, beamH, 16, 1, true]} />
      </mesh>
      <mesh ref={ring} position={[x, y + 0.02, z]} rotation-x={-Math.PI / 2} material={ringMat} renderOrder={4}>
        <ringGeometry args={[0.09, 0.12, 40]} />
      </mesh>
      <mesh ref={gem} position={[x, y + lift + 0.12, z]} material={gemMat} castShadow>
        <octahedronGeometry args={[selected ? 0.085 : 0.065, 0]} />
      </mesh>
      <Html
        position={[x, y + lift + (selected ? 0.44 : 0.3), z]}
        center
        zIndexRange={[7, 0]}
        style={{ pointerEvents: 'auto' }}
      >
        <button
          type="button"
          className={`pin3d ${selected ? 'is-selected' : ''} ${isInov ? 'is-crimson' : ''}`}
          onClick={() => onSelect(loc.id)}
          aria-pressed={selected}
          aria-label={`${loc.name} — ${loc.country}`}
        >
          <span className="pin3d__dot" aria-hidden="true" />
          {loc.name}
        </button>
      </Html>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Camera rig                                                          */
/* ------------------------------------------------------------------ */

function CameraRig({
  apiRef,
  mapW,
  mapH,
  autoRotate,
  enableZoom,
}: {
  apiRef: React.MutableRefObject<CameraApi | null>;
  mapW: number;
  mapH: number;
  autoRotate: boolean;
  enableZoom: boolean;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const anim = useRef<CameraView | null>(null);
  const fallback = useRef<CameraView>({
    pos: INITIAL_CAM.clone(),
    target: INITIAL_TARGET.clone(),
  });
  const interacted = useRef(false);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  const fit = useMemo(() => () => computeFitView(camera, mapW, mapH), [camera, mapW, mapH]);

  useEffect(() => {
    fallback.current = fit();
    if (interacted.current) return;
    const view = fallback.current;
    camera.position.copy(view.pos);
    camera.lookAt(view.target);
    if (controls.current) {
      controls.current.target.copy(view.target);
      controls.current.update();
    }
  }, [fit, camera, size.width, size.height]);

  useEffect(() => {
    apiRef.current = {
      zoom: (factor) => {
        const c = controls.current;
        if (!c) return;
        const dir = tmp.copy(camera.position).sub(c.target);
        const len = THREE.MathUtils.clamp(dir.length() * factor, MIN_DIST, MAX_DIST);
        anim.current = {
          pos: c.target.clone().add(dir.normalize().multiplyScalar(len)),
          target: c.target.clone(),
        };
      },
      reset: () => {
        const view = computeFitView(camera, mapW, mapH);
        fallback.current = view;
        anim.current = { pos: view.pos, target: view.target };
      },
      focus: (x, y, z) => {
        const c = controls.current;
        if (!c) return;
        const az = Math.atan2(camera.position.x - c.target.x, camera.position.z - c.target.z);
        const target = new THREE.Vector3(x, y, z);
        anim.current = {
          target,
          pos: target.clone().add(new THREE.Vector3(Math.sin(az) * 4.4, 4.4, Math.cos(az) * 4.4)),
        };
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, camera, mapW, mapH, tmp]);

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c) return;
    if (anim.current) {
      const k = 1 - Math.pow(0.02, Math.min(delta, 0.05));
      camera.position.lerp(anim.current.pos, k);
      c.target.lerp(anim.current.target, k);
      if (camera.position.distanceTo(anim.current.pos) < 0.01 && c.target.distanceTo(anim.current.target) < 0.01) {
        anim.current = null;
      }
    }
    // Keep the orbit target over the board
    const hx = mapW / 2;
    const hz = mapH / 2;
    const cx = THREE.MathUtils.clamp(c.target.x, -hx, hx) - c.target.x;
    const cz = THREE.MathUtils.clamp(c.target.z, -hz, hz) - c.target.z;
    const cy = THREE.MathUtils.clamp(c.target.y, 0, 2) - c.target.y;
    if (cx || cz || cy) {
      c.target.x += cx;
      c.target.y += cy;
      c.target.z += cz;
      camera.position.x += cx;
      camera.position.y += cy;
      camera.position.z += cz;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={INITIAL_TARGET}
      enableDamping
      dampingFactor={0.08}
      minDistance={MIN_DIST}
      maxDistance={MAX_DIST}
      minPolarAngle={0.12}
      maxPolarAngle={1.32}
      enableZoom={enableZoom}
      zoomSpeed={0.7}
      rotateSpeed={0.6}
      panSpeed={0.8}
      screenSpacePanning={false}
      autoRotate={autoRotate}
      autoRotateSpeed={0.45}
      onStart={() => {
        interacted.current = true;
        anim.current = null;
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  Scene                                                               */
/* ------------------------------------------------------------------ */

const LIVERIES = [MATS.gold, MATS.crimson, MATS.navy];

const AIR_ROUTES: OrbitRoute[] = [
  { cx: 0, cz: 0, rx: 6.6, rz: 4.4, alt: 3.0, speed: 0.11, phase: 0, tilt: 0.2 },
  { cx: -1, cz: 0.5, rx: 5.2, rz: 3.2, alt: 2.5, speed: -0.14, phase: 2.1, tilt: -0.5, wave: 0.25 },
  { cx: 1.5, cz: -0.5, rx: 7.6, rz: 5, alt: 3.7, speed: 0.09, phase: 4.2, tilt: 0.9 },
];

const FIGHTER_ROUTES = [
  { a: 5.2, cx: 0, cz: 0, alt: 1.75, speed: 0.34, phase: 0 },
  { a: 4.2, cx: 1, cz: -0.8, alt: 2.2, speed: -0.4, phase: 1.6 },
];

function Scene({
  locations,
  selectedId,
  onSelect,
  tension,
  apiRef,
  autoRotate,
  enableZoom,
  onHover,
  onReady,
  focusRequest,
  allLocations,
}: {
  locations: MapLocation[];
  allLocations: MapLocation[];
  selectedId: string;
  onSelect: (id: string) => void;
  tension: number;
  apiRef: React.MutableRefObject<CameraApi | null>;
  autoRotate: boolean;
  enableZoom: boolean;
  onHover: (u: number, v: number) => void;
  onReady: () => void;
  focusRequest: { id: string; n: number } | null;
}) {
  // The painted map is only used as a silhouette / density mask.
  const image = useLoader(THREE.ImageLoader, '/assets/map.jpg') as HTMLImageElement;
  const field = useMemo(() => buildTerrainField(image), [image]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  // Fly the camera to a location when requested from the dossier quick-list
  useEffect(() => {
    if (!focusRequest) return;
    const loc = allLocations.find((l) => l.id === focusRequest.id);
    if (!loc || !apiRef.current) return;
    const { x, z } = uvToWorld(field, loc.x / 100, loc.y / 100);
    apiRef.current.focus(x, terrainHeightAt(field, x, z) + 0.35, z);
  }, [focusRequest, allLocations, field, apiRef]);

  const t = THREE.MathUtils.clamp(tension / 100, 0, 1);
  const war = tension >= 70;
  const alert = tension >= 40;

  const sunDir = useMemo(() => new THREE.Vector3(6, 11, 4).normalize(), []);
  const sunColor = useMemo(() => new THREE.Color('#fff2dc').lerp(new THREE.Color('#ffae86'), t), [t]);
  const skyColor = useMemo(() => new THREE.Color('#d6e9ff').lerp(new THREE.Color('#ffb9a6'), t * 0.75), [t]);

  const fleetPlan = useMemo<FleetPlan[]>(
    () => [
      { kind: 'cargo', count: war ? 2 : 3 },
      { kind: 'cruise', count: war ? 0 : alert ? 1 : 2 },
      { kind: 'ferry', count: 2 },
      { kind: 'yacht', count: war ? 2 : 4 },
      { kind: 'sailboat', count: war ? 3 : 6 },
      { kind: 'rowboat', count: 6 },
      { kind: 'fishing', count: 3 },
      { kind: 'warship', count: war ? 4 : alert ? 2 : 0 },
    ],
    [war, alert]
  );

  const civilFlights = war ? 1 : alert ? 2 : 3;
  const fighterFlights = war ? 2 : alert ? 1 : 0;

  const heli = useMemo(() => {
    const hub = allLocations.find((l) => l.id === 'central-finance') ?? allLocations[0];
    return uvToWorld(field, hub.x / 100, hub.y / 100);
  }, [allLocations, field]);

  const gullA = useMemo(() => uvToWorld(field, 0.36, 0.3), [field]);
  const gullB = useMemo(() => uvToWorld(field, 0.68, 0.62), [field]);

  return (
    <>
      <SkyDome sunDir={sunDir} />
      <Stars />

      <hemisphereLight args={[skyColor, '#5a4a33', 0.62]} />
      <ambientLight intensity={0.24} />
      <directionalLight
        position={[sunDir.x * 14, sunDir.y * 14, sunDir.z * 14]}
        intensity={1.68 - t * 0.34}
        color={sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-11}
        shadow-camera-right={11}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={40}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
      />
      <directionalLight position={[-9, 7, -7]} intensity={0.32} color="#8fb9d6" />

      <IslandTerrain field={field} onHover={onHover} />
      <Water field={field} sunDir={sunDir} />
      <DioramaBase field={field} />

      <RoadNetwork field={field} />
      <City field={field} />
      <Trees field={field} />
      <Palms field={field} />
      <Landmarks field={field} />

      <Fleet field={field} plan={fleetPlan} />
      <RoadTraffic field={field} tension={tension} />

      {AIR_ROUTES.slice(0, civilFlights).map((r, i) => (
        <AirlinerFlight key={`air-${i}`} route={r} livery={LIVERIES[i % LIVERIES.length]} />
      ))}
      {FIGHTER_ROUTES.slice(0, fighterFlights).map((r, i) => (
        <FighterFormation key={`fighter-${i}`} route={r} />
      ))}
      <HelicopterPatrol cx={heli.x} cz={heli.z} radius={1.0} alt={1.35} />
      <GullFlock cx={gullA.x} cz={gullA.z} radius={0.9} alt={0.85} seed={11} />
      <GullFlock cx={gullB.x} cz={gullB.z} radius={0.7} alt={0.75} seed={29} size={5} />

      {locations.map((loc) => (
        <Beacon key={loc.id} loc={loc} field={field} selected={loc.id === selectedId} onSelect={onSelect} />
      ))}

      <CameraRig apiRef={apiRef} mapW={field.mapW} mapH={field.mapH} autoRotate={autoRotate} enableZoom={enableZoom} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Error boundary → graceful fallback to the 2D map                    */
/* ------------------------------------------------------------------ */

class WebGLBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: unknown) {
    console.error('3D harita yüklenemedi, 2D moda geçiliyor:', err);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/*  Public component (stage + HUD)                                      */
/* ------------------------------------------------------------------ */

export default function IslandMap3D({
  locations,
  allLocations,
  selectedId,
  onSelect,
  focusRequest,
  tension,
  isFullscreen,
  onToggleFullscreen,
  onSwitch2D,
}: IslandMap3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const coordsRef = useRef<HTMLSpanElement>(null);
  const apiRef = useRef<CameraApi | null>(null);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);

  useEffect(() => {
    if (!hasWebGL()) onSwitch2D();
  }, [onSwitch2D]);

  // Pause rendering while the map is scrolled out of view
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.01 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Ctrl + wheel zoom in page flow (plain wheel keeps scrolling the page)
  useEffect(() => {
    const el = containerRef.current;
    if (!el || isFullscreen) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      apiRef.current?.zoom(e.deltaY < 0 ? 0.82 : 1.22);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [isFullscreen]);

  // Keyboard shortcuts in fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=') apiRef.current?.zoom(0.8);
      if (e.key === '-') apiRef.current?.zoom(1.25);
      if (e.key === '0') apiRef.current?.reset();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  const handleHover = useMemo(
    () => (u: number, v: number) => {
      if (!coordsRef.current) return;
      coordsRef.current.textContent = `${(41.2 - v * 0.45).toFixed(2)}°K · ${(28.8 + u * 0.55).toFixed(2)}°D`;
    },
    []
  );
  const handleReady = useMemo(() => () => setReady(true), []);

  const war = tension >= 70;
  const alert = tension >= 40;
  const airspace = war ? 'Askeri Kontrol' : alert ? 'Kısıtlı' : 'Açık';
  const airspaceClass = war ? 'is-red' : alert ? 'is-amber' : 'is-green';
  const flights = (war ? 1 : alert ? 2 : 3) + (war ? 4 : alert ? 2 : 0) + 1;
  const ships = (war ? 2 : 3) + (war ? 0 : alert ? 1 : 2) + 2 + (war ? 4 : alert ? 2 : 0);
  const boats = (war ? 2 : 4) + (war ? 3 : 6) + 6 + 3;
  const cars = countRoadVehicles(tension);

  return (
    <div
      ref={containerRef}
      className={`map-stage is-3d ${isFullscreen ? 'is-fullscreen' : ''}`}
      role="application"
      aria-label="3D interaktif APG stratejik ada haritası"
    >
      <div className="map3d-canvas">
        <WebGLBoundary onError={onSwitch2D}>
          <Canvas
            shadows
            dpr={[1, 1.75]}
            frameloop={visible ? 'always' : 'never'}
            camera={{ position: INITIAL_CAM.toArray(), fov: 42, near: 0.1, far: 120 }}
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.toneMappingExposure = 1.04;
            }}
          >
            <color attach="background" args={['#05070c']} />
            <fog attach="fog" args={['#05070c', 30, 70]} />
            <Suspense fallback={null}>
              <Scene
                locations={locations}
                allLocations={allLocations}
                selectedId={selectedId}
                onSelect={onSelect}
                tension={tension}
                apiRef={apiRef}
                autoRotate={autoRotate}
                enableZoom={isFullscreen}
                onHover={handleHover}
                onReady={handleReady}
                focusRequest={focusRequest}
              />
            </Suspense>
          </Canvas>
        </WebGLBoundary>
      </div>

      {!ready && (
        <div className="map3d-loading" aria-live="polite">
          <span className="map3d-loading__spinner" aria-hidden="true" />
          <span>3D ada modeli hazırlanıyor…</span>
        </div>
      )}

      <div className="map-stage__vignette map3d-vignette" aria-hidden="true" />

      <div className="map3d-traffic" aria-label="Canlı trafik durumu">
        <div className="map3d-traffic__head">
          <span className="map3d-live-dot" aria-hidden="true" />
          CANLI TRAFİK
        </div>
        <div className="map3d-traffic__row">
          <span title="Hava trafiği">
            <Plane size={13} aria-hidden="true" /> {flights}
          </span>
          <span title="Gemiler">
            <Ship size={13} aria-hidden="true" /> {ships}
          </span>
          <span title="Tekne ve sandallar">
            <Sailboat size={13} aria-hidden="true" /> {boats}
          </span>
          <span title="Arabalar ve konvoylar">
            <Car size={13} aria-hidden="true" /> {cars}
          </span>
        </div>
        <div className={`map3d-traffic__status ${airspaceClass}`}>
          <Anchor size={12} aria-hidden="true" /> Hava Sahası: <strong>{airspace}</strong>
        </div>
      </div>

      <div className="map-stage__hud-top">
        <div className="map-toolbar" role="toolbar" aria-label="3D harita kontrolleri">
          <button type="button" className="map-tool-btn" onClick={() => apiRef.current?.zoom(0.75)} aria-label="Yakınlaştır" title="Yakınlaştır (+)">
            <ZoomIn size={16} aria-hidden="true" />
          </button>
          <button type="button" className="map-tool-btn" onClick={() => apiRef.current?.zoom(1.33)} aria-label="Uzaklaştır" title="Uzaklaştır (-)">
            <ZoomOut size={16} aria-hidden="true" />
          </button>
          <button type="button" className="map-tool-btn" onClick={() => apiRef.current?.reset()} aria-label="Görünümü sıfırla" title="Görünümü Sıfırla (0)">
            <RotateCcw size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`map-tool-btn ${autoRotate ? 'is-on' : ''}`}
            onClick={() => setAutoRotate((v) => !v)}
            aria-pressed={autoRotate}
            aria-label="Otomatik tur"
            title="Otomatik Kamera Turu"
          >
            <Orbit size={16} aria-hidden="true" />
          </button>
          <span className="map-toolbar__sep" aria-hidden="true" />
          <button type="button" className="map-tool-btn map-tool-btn--mode" onClick={onSwitch2D} title="2D Haritaya Geç">
            <MapIcon size={15} aria-hidden="true" />
            <span>2D</span>
          </button>
          <button
            type="button"
            className={`map-tool-btn map-tool-btn--fs ${isFullscreen ? 'is-active' : ''}`}
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran stratejik harita'}
            title={isFullscreen ? 'Tam Ekrandan Çık (ESC)' : 'Tam Ekran Stratejik Mod'}
          >
            {isFullscreen ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
            <span>{isFullscreen ? 'Çıkış' : 'Tam Ekran'}</span>
          </button>
        </div>
      </div>

      <div className="map-stage__hud-bottom">
        <div className="map-stage__legend">
          <span>
            <i className="legend-dot is-gold" /> Lonerise / Tarafsız
          </span>
          <span>
            <i className="legend-dot is-crimson" /> İnovanya
          </span>
        </div>
        <div className="map-stage__telemetry">
          <span className="map-hint">
            <Move size={12} aria-hidden="true" />
            {isFullscreen ? 'Sürükle: döndür · Sağ tık: kaydır · Tekerlek: yakınlaş' : 'Sürükle: döndür · Sağ tık: kaydır · Ctrl+Tekerlek: yakınlaş'}
          </span>
          <span className="map-coords" ref={coordsRef} aria-hidden="true">
            40.98°K · 29.03°D
          </span>
        </div>
      </div>
    </div>
  );
}
