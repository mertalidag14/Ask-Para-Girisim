import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  LAND_ELEVATION,
  WATER_Y,
  type TerrainField,
} from './terrain';

/* ------------------------------------------------------------------ */
/*  Palette                                                            */
/* ------------------------------------------------------------------ */

const C = {
  sandLight: new THREE.Color('#e7cf9b'),
  sandDark: new THREE.Color('#c3a771'),
  grassLight: new THREE.Color('#84b166'),
  grassMid: new THREE.Color('#628f50'),
  grassDark: new THREE.Color('#436e43'),
  rockLight: new THREE.Color('#a2937c'),
  rockMid: new THREE.Color('#7f7160'),
  rockDark: new THREE.Color('#5b5145'),
  urbanLight: new THREE.Color('#8b8478'),
  urbanDark: new THREE.Color('#615b50'),
  wetSand: new THREE.Color('#b59a6b'),
  cliff: new THREE.Color('#4e453a'),
  seaDeep: new THREE.Color('#12506b'),
  seaShallow: new THREE.Color('#37b0bd'),
};

/* ------------------------------------------------------------------ */
/*  Terrain geometry (real displaced mesh, vertex-coloured)            */
/* ------------------------------------------------------------------ */

function buildTerrainGeometry(field: TerrainField) {
  const { gw, gh, mapW, mapH, height, urban, park, coastDist } = field;
  const count = gw * gh;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const cellW = mapW / (gw - 1);
  const cellH = mapH / (gh - 1);
  const tmp = new THREE.Color();
  const base = new THREE.Color();

  const heightAt = (x: number, y: number) => {
    const xx = Math.max(0, Math.min(gw - 1, x));
    const yy = Math.max(0, Math.min(gh - 1, y));
    return height[yy * gw + xx];
  };

  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      const o = i * 3;
      const h = height[i];
      const hx = heightAt(x + 1, y) - heightAt(x - 1, y);
      const hz = heightAt(x, y + 1) - heightAt(x, y - 1);
      const slope = Math.hypot((hx * LAND_ELEVATION) / (2 * cellW), (hz * LAND_ELEVATION) / (2 * cellH));
      const n1 = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const noise = n1 - Math.floor(n1);
      const u = x / (gw - 1);
      const v = y / (gh - 1);

      positions[o] = (u - 0.5) * mapW;
      positions[o + 1] = h * LAND_ELEVATION;
      positions[o + 2] = (v - 0.5) * mapH;
      uvs[i * 2] = u;
      uvs[i * 2 + 1] = 1 - v;

      // Sea bed: keep the vertices just below the water line and paint them
      // deep teal so the transparent water shader reads as real depth.
      if (field.land[i] < 0.5) {
        positions[o + 1] = -0.02;
        base.copy(C.seaDeep).lerp(C.seaShallow, 0.18 + noise * 0.3);
        const shade = 0.97 + noise * 0.04;
        colors[o] = base.r * shade;
        colors[o + 1] = base.g * shade;
        colors[o + 2] = base.b * shade;
        continue;
      }

      // Base ground tone
      if (h < 0.5) {
        base.copy(C.grassDark).lerp(C.grassLight, 0.35 + noise * 0.5);
      } else {
        base.copy(C.grassMid).lerp(C.grassDark, noise);
      }

      // Beaches around the coastline
      const beach = 1 - Math.min(1, coastDist[i] / 3.2);
      if (beach > 0.01 && h < 0.26) {
        tmp.copy(C.sandDark).lerp(C.sandLight, 0.32 + noise * 0.6);
        base.lerp(tmp, Math.min(1, beach * 1.3));
        // Wet sand right at the waterline
        if (coastDist[i] < 1.1) base.lerp(C.wetSand, 0.42);
      }

      // Urban terraces
      const uw = Math.min(1, urban[i] * 1.6);
      if (uw > 0.05) {
        tmp.copy(C.urbanDark).lerp(C.urbanLight, 0.28 + noise * 0.58);
        base.lerp(tmp, uw * 0.78);
      }

      // Parks, gardens and green pockets breaking up the city
      const pw = park[i];
      if (pw > 0.06 && coastDist[i] > 2.2) {
        tmp.copy(C.grassMid).lerp(C.grassLight, 0.25 + noise * 0.45);
        base.lerp(tmp, Math.min(0.9, pw * 0.95));
      }

      // Rock / cliffs
      const rocky = Math.min(1, Math.max(slope * 0.62, (h - 0.5) * 1.35));
      if (rocky > 0.02) {
        tmp.copy(C.rockMid).lerp(C.rockLight, 0.3 + noise * 0.45);
        if (slope > 1.5) tmp.lerp(C.rockDark, Math.min(1, (slope - 1.5) * 0.6));
        base.lerp(tmp, Math.min(1, rocky));
      }

      // Dark vertical cliff faces
      if (slope > 2.1) {
        base.lerp(C.cliff, Math.min(0.65, (slope - 2.1) * 0.35));
      }

      // Subtle per-vertex brightness variation
      const shade = 0.9 + noise * 0.2;
      colors[o] = base.r * shade;
      colors[o + 1] = base.g * shade;
      colors[o + 2] = base.b * shade;
    }
  }

  const indices = new Uint32Array((gw - 1) * (gh - 1) * 6);
  let k = 0;
  for (let y = 0; y < gh - 1; y++) {
    for (let x = 0; x < gw - 1; x++) {
      const a = y * gw + x;
      const b = a + 1;
      const c = a + gw;
      const d = c + 1;
      indices[k++] = a;
      indices[k++] = c;
      indices[k++] = b;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function IslandTerrain({
  field,
  onHover,
}: {
  field: TerrainField;
  onHover?: (u: number, v: number) => void;
}) {
  const geometry = useMemo(() => buildTerrainGeometry(field), [field]);
  const lastHover = useRef(0);
  return (
    <mesh
      geometry={geometry}
      receiveShadow
      castShadow
      onPointerMove={(e) => {
        if (!onHover || !e.uv) return;
        const now = performance.now();
        if (now - lastHover.current < 60) return;
        lastHover.current = now;
        onHover(e.uv.x, 1 - e.uv.y);
      }}
    >
      <meshStandardMaterial vertexColors roughness={0.93} metalness={0.03} flatShading />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/*  Water                                                              */
/* ------------------------------------------------------------------ */

const waterVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const waterFragment = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uMask;
  uniform vec3 uSunDir;
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uShallow;
  uniform vec3 uFoam;
  uniform vec3 uSkyTint;
  varying vec2 vUv;
  varying vec3 vWorld;

  // Wavelength-aware wave gradient: fades a wave out once its wavelength
  // gets close to the pixel footprint, which kills the moire striping that
  // high-frequency normals produce across the open sea.
  vec2 waveGrad(vec2 p, vec2 d, float f, float s, float a, float t, float px) {
    float wavelength = 6.28318 / f;
    float aa = smoothstep(wavelength * 0.35, wavelength * 1.1, px * 2.2);
    return d * f * a * cos(dot(p, d) * f + t * s) * aa;
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  void main() {
    vec4 m = texture2D(uMask, vUv);
    float water = m.a;   // clean water mask (alpha channel)
    float prox = m.r;    // 1 right on the coast -> 0 out in the open sea
    float far = m.b;     // very wide blur = distance from land, keeps a gradient at sea
    if (water < 0.06) discard;

    vec2 p = vWorld.xz;
    // world-space size of one pixel: used to fade out sub-pixel wave detail
    float px = length(dFdx(vWorld.xz)) + length(dFdy(vWorld.xz));
    float t = uTime;
    vec2 g = vec2(0.0);
    g += waveGrad(p, normalize(vec2(1.0, 0.35)), 6.2, 1.3, 0.30, t, px);
    g += waveGrad(p, normalize(vec2(-0.6, 1.0)), 9.4, 1.9, 0.19, t, px);
    g += waveGrad(p, normalize(vec2(0.2, -1.0)), 17.0, 2.7, 0.09, t, px);
    g += waveGrad(p, normalize(vec2(-1.0, -0.4)), 28.0, 3.6, 0.035, t, px);

    // swells only build up away from the coast
    float fetch = smoothstep(0.0, 0.75, far);
    g *= mix(0.34, 1.0, fetch);
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));

    vec3 V = normalize(cameraPosition - vWorld);
    vec3 N = normalize(uSunDir);
    vec3 H = normalize(V + N);
    float ndh = max(dot(n, H), 0.0);
    float sunPow = pow(ndh, 300.0);
    float glitter = pow(ndh, 40.0);
    float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);

    // ---- depth ramp: wet sand -> turquoise shelf -> mid -> open sea ----
    // "far" is the only field that still varies offshore, so it drives the ramp.
    float dOff = smoothstep(0.12, 0.92, far);
    vec3 col = mix(uShallow, uMid, smoothstep(0.0, 0.42, dOff));
    col = mix(col, uDeep, smoothstep(0.40, 1.0, dOff));
    // turquoise halo hugging the coastline
    float shoreBand = smoothstep(0.34, 0.80, prox);
    col = mix(col, uShallow, shoreBand * 0.7);

    // sky reflection + sun glitter
    col = mix(col, uSkyTint, fres * 0.30);
    col += uSkyTint * glitter * 0.09 * (0.35 + fetch);
    col += vec3(1.0, 0.95, 0.82) * sunPow * 2.2;

    // ---- surf zone: white water, then broken foam fingers ----
    float surf = smoothstep(0.58, 0.86, prox);
    float ripple = sin(dot(p, vec2(2.1, 1.4)) * 3.4 - t * 1.6)
      + sin(dot(p, vec2(-1.4, 2.3)) * 2.6 + t * 1.15)
      + sin(dot(p, vec2(0.7, -2.9)) * 4.1 + t * 2.2);
    float foam = smoothstep(0.70, 0.95, prox)
      * smoothstep(0.10, 0.95, 0.5 + 0.34 * ripple);
    col = mix(col, uFoam, clamp(foam, 0.0, 1.0) * 0.8);
    col = mix(col, uFoam * 0.93, surf * 0.30);

    col += n.y * 0.015;
    // dither kills the 8-bit banding across the flat open sea
    col += (hash12(gl_FragCoord.xy) - 0.5) * 0.006;
    col = clamp(col, 0.0, 1.0);
    gl_FragColor = vec4(col, clamp(water * 1.4, 0.0, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function Water({ field, sunDir }: { field: TerrainField; sunDir: THREE.Vector3 }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: waterVertex,
        fragmentShader: waterFragment,
        uniforms: {
          uTime: { value: 0 },
          uMask: { value: field.shoreTex },
          uSunDir: { value: sunDir.clone().normalize() },
          uDeep: { value: new THREE.Color('#12506b') },
          uMid: { value: new THREE.Color('#2fa8bd') },
          uShallow: { value: new THREE.Color('#37b0bd') },
          uFoam: { value: new THREE.Color('#e8f6f4') },
          uSkyTint: { value: new THREE.Color('#8fd3e8') },
        },
        transparent: true,
        depthWrite: false,
      }),
    [field, sunDir]
  );
  useFrame((s) => {
    material.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={WATER_Y} material={material} renderOrder={2}>
      <planeGeometry args={[field.mapW, field.mapH, 1, 1]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/*  Sea floor (gives the water depth and a rich teal glow)             */
/* ------------------------------------------------------------------ */

const floorFragment = /* glsl */ `
  uniform sampler2D uMask;
  uniform vec3 uDeep;
  uniform vec3 uMid;
  uniform vec3 uShallow;
  varying vec2 vUv;
  void main() {
    vec4 m = texture2D(uMask, vUv);
    float shore = m.r;
    float far = m.b;   // wide blur = distance from land, so the bed keeps a gradient
    vec3 col = mix(uShallow, uMid, smoothstep(0.0, 0.45, far));
    col = mix(col, uDeep, smoothstep(0.42, 1.0, far));
    col *= 0.8 + 0.2 * smoothstep(0.0, 0.45, shore);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function SeaFloor({ field }: { field: TerrainField }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: floorFragment,
        uniforms: {
          uMask: { value: field.shoreTex },
          uDeep: { value: new THREE.Color('#0a3946') },
          uMid: { value: new THREE.Color('#176570') },
          uShallow: { value: new THREE.Color('#4e8f8a') },
        },
      }),
    [field]
  );
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={-0.18} material={material} receiveShadow>
      <planeGeometry args={[field.mapW, field.mapH]} />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/*  Diorama base & command table                                       */
/* ------------------------------------------------------------------ */

const tableFragment = /* glsl */ `
  varying vec2 vUv;
  uniform vec3 uBase;
  uniform vec3 uGlow;
  uniform vec3 uLine;
  void main() {
    vec2 c = vUv - 0.5;
    float d = length(c) * 2.0;
    vec2 gv = vUv * 120.0;
    vec2 grid = abs(fract(gv - 0.5) - 0.5) / fwidth(gv);
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);
    vec3 col = mix(uGlow, uBase, smoothstep(0.0, 0.68, d));
    col += uLine * line * 0.018 * (1.0 - smoothstep(0.15, 0.95, d));
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function DioramaBase({ field }: { field: TerrainField }) {
  const { mapW, mapH } = field;
  const pad = 0.34;
  const bw = mapW + pad * 2;
  const bh = mapH + pad * 2;
  const tableMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
        fragmentShader: tableFragment,
        uniforms: {
          uBase: { value: new THREE.Color('#03060b') },
          uGlow: { value: new THREE.Color('#08202e') },
          uLine: { value: new THREE.Color('#d4af37') },
        },
      }),
    []
  );
  const trim = 0.045;
  const trims: { p: [number, number, number]; s: [number, number, number] }[] = [
    { p: [0, 0.01, -bh / 2], s: [bw + trim, 0.035, trim] },
    { p: [0, 0.01, bh / 2], s: [bw + trim, 0.035, trim] },
    { p: [-bw / 2, 0.01, 0], s: [trim, 0.035, bh + trim] },
    { p: [bw / 2, 0.01, 0], s: [trim, 0.035, bh + trim] },
  ];

  return (
    <group>
      {/* Dark command table */}
      <mesh position-y={-0.75} rotation-x={-Math.PI / 2} material={tableMat}>
        <planeGeometry args={[70, 70]} />
      </mesh>

      {/* Diorama plinth */}
      <mesh position={[0, -0.34, 0]} receiveShadow>
        <boxGeometry args={[bw, 0.64, bh]} />
        <meshStandardMaterial color="#090d15" metalness={0.45} roughness={0.42} />
      </mesh>

      {/* Gold trim around the sea board */}
      {trims.map((b, i) => (
        <mesh key={i} position={b.p}>
          <boxGeometry args={b.s} />
          <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} emissive="#3a2a08" emissiveIntensity={0.5} />
        </mesh>
      ))}

      {/* Thin inner light line */}
      <mesh position={[0, 0.012, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[mapW + 0.1, mapH + 0.1]} />
        <meshBasicMaterial color="#0e2c3d" transparent opacity={0.35} />
      </mesh>

      {/* Soft under-glow */}
      <mesh position-y={-0.73} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[13, 64]} />
        <meshBasicMaterial color="#0a2a3d" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Sky dome + stars                                                   */
/* ------------------------------------------------------------------ */

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const skyFragment = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uHorizon, uTop, smoothstep(0.42, 0.9, h));
    float sun = pow(max(dot(normalize(vDir), normalize(uSunDir)), 0.0), 24.0);
    col += uSunColor * sun * 0.28;
    float horizonGlow = pow(1.0 - abs(vDir.y), 5.0);
    col += uSunColor * horizonGlow * 0.08;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function SkyDome({ sunDir }: { sunDir: THREE.Vector3 }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment,
        uniforms: {
          uTop: { value: new THREE.Color('#04101e') },
          uHorizon: { value: new THREE.Color('#0f3548') },
          uSunColor: { value: new THREE.Color('#ffc27a') },
          uSunDir: { value: sunDir.clone().normalize() },
        },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [sunDir]
  );
  return (
    <mesh material={material} frustumCulled={false}>
      <sphereGeometry args={[60, 32, 20]} />
    </mesh>
  );
}

export function Stars() {
  const geometry = useMemo(() => {
    const count = 420;
    const pos = new Float32Array(count * 3);
    let seed = 7301;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < count; i++) {
      const theta = rand() * Math.PI * 2;
      const y = 0.18 + rand() * 0.75;
      const r = Math.sqrt(1 - y * y);
      const radius = 52;
      pos[i * 3] = Math.cos(theta) * r * radius;
      pos[i * 3 + 1] = y * radius;
      pos[i * 3 + 2] = Math.sin(theta) * r * radius;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);
  return (
    <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial color="#cfe3ff" size={0.16} sizeAttenuation transparent opacity={0.6} depthWrite={false} />
    </points>
  );
}
