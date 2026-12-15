"use client";
/**
 * THE LIVING RELAY — TAVYRA's proprietary 3D engine (React Three Fiber).
 *
 * Art direction: a mineral planet of community signals. The globe surface is
 * procedural topography (custom GLSL), nodes are the ACTUAL loaded dataset
 * (positions, kinds and weights — never fabricated activity), arcs are the
 * real relationships in that dataset with a flow shader for directionality.
 *
 * Degradation ladder (all sanctioned):
 *   1. Full scene (quality high/low by device capability or user choice).
 *   2. Reduced motion  → static composed frame, no rotation, no flow.
 *   3. WebGL lost      → context-restored listener + static fallback.
 *   4. No WebGL        → data-grounded static SVG projection.
 *   5. Hidden tab      → render loop pauses.
 * The 3D scene is never required for essential operations: the same dataset
 * is always available as structured, accessible content in the parent view.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";

/* ------------------------------- data contract ------------------------------ */

export interface RelayNode {
  id: string;
  label: string;
  kind: "incident" | "verified" | "resolved" | "organization" | "agent";
  lat: number;
  lon: number;
  weight?: number;
}
export interface RelayLink {
  id: string;
  from: string;
  to: string;
  kind: "route" | "evidence" | "proof";
}

export const NODE_KIND_COLOR_VAR: Record<RelayNode["kind"], string> = {
  incident: "--tvy-color-signal-incoming",
  verified: "--tvy-color-signal-verified",
  resolved: "--tvy-color-signal-resolved",
  organization: "--tvy-color-signal-action",
  agent: "--tvy-color-signal-ai",
};

/* --------------------------------- utilities -------------------------------- */

function cssColorVar(name: string): THREE.Color {
  if (typeof window === "undefined") return new THREE.Color("#27D5BF");
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return new THREE.Color(v || "#27D5BF");
}

function latLonToVec3(lat: number, lon: number, r: number): THREE.Vector3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta)
  );
}

let webglProbeCache: boolean | null = null;
function probeWebGL(): boolean {
  if (webglProbeCache === null) {
    try {
      const c = document.createElement("canvas");
      webglProbeCache = Boolean(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webglProbeCache = false;
    }
  }
  return webglProbeCache;
}

function useWebGLAvailable(): boolean {
  // Honest one-shot capability probe read through an external store.
  return useSyncExternalStore(subscribeNever, probeWebGL, () => false);
}

function subscribeNever(onChange: () => void): () => void {
  void onChange;
  return () => undefined; // capability is stable for the document lifetime
}

/**
 * Scene disposal contract (Phase 5, DS §10/§20): arc geometries and shader
 * materials are created imperatively (TubeGeometry, ShaderMaterial), so React
 * Three Fiber does not own their GPU lifetimes — this helper does. Called on
 * unmount and when the WebGL context is lost, so navigating away from the
 * Living Relay never leaks GPU memory.
 */
export function disposeScene(
  geometries: Array<{ dispose: () => void }>,
  materials: Array<{ dispose: () => void } | null | undefined>,
): void {
  for (const g of geometries) {
    try { g.dispose(); } catch { /* already disposed */ }
  }
  for (const m of materials) {
    try { m?.dispose(); } catch { /* already disposed */ }
  }
}

/* ------------------------------- GLSL: terrain ------------------------------- */

const TERRAIN_VERT = /* glsl */ `
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vPos = position;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

const TERRAIN_FRAG = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;
uniform float uTime;
uniform float uMotion;
uniform vec3 uTerrainLow;
uniform vec3 uTerrainHigh;
uniform vec3 uCoastline;
uniform vec3 uAtmosphere;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 n = normalize(vPos);
  float h = fbm(n * 2.6 + 11.3);

  // Topographic contour banding — the cartographic linework of the identity.
  float bands = h * 16.0;
  float bandDist = abs(fract(bands) - 0.5);
  float contour = smoothstep(0.42, 0.5, bandDist);

  // Graticule: lat/long reference lines.
  float lat = asin(clamp(n.y, -1.0, 1.0)) * 57.2958;
  float lon = atan(n.z, n.x) * 57.2958;
  float latLine = smoothstep(0.92, 1.0, abs(sin(lat * 3.14159 / 6.0)));
  float lonLine = smoothstep(0.94, 1.0, abs(sin(lon * 3.14159 / 6.0)));
  float graticule = max(latLine, lonLine) * 0.10;

  vec3 base = mix(uTerrainLow, uTerrainHigh, smoothstep(0.25, 0.85, h));
  base = mix(base, uCoastline, contour * 0.35);
  base += graticule;

  // Gentle breathing of the contour field (disabled under reduced motion).
  float breathe = 1.0 + uMotion * 0.02 * sin(uTime * 0.6 + h * 4.0);
  base *= breathe;

  // Fresnel atmosphere rim.
  float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.6);
  base += uAtmosphere * fres * 0.55;

  // Simple headlight shading.
  float light = 0.55 + 0.45 * max(dot(normalize(vNormal), normalize(vView)), 0.0);
  gl_FragColor = vec4(base * light, 1.0);
}
`;

/* ------------------------------- GLSL: flow arcs ----------------------------- */

const FLOW_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FLOW_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uMotion;
uniform vec3 uColor;
void main() {
  float speed = 0.55 * uMotion;
  float t = vUv.x * 6.0 - uTime * speed;
  float pulse = smoothstep(0.42, 0.5, abs(fract(t) - 0.5));
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  float a = 0.22 * edge + (0.55 * pulse + 0.12) * edge * uMotion;
  if (uMotion < 0.5) a = 0.3 * edge;
  gl_FragColor = vec4(uColor, a);
}
`;

/* ------------------------------- GLSL: atmosphere ---------------------------- */

const ATMO_FRAG = /* glsl */ `
precision highp float;
varying vec3 vNormal;
varying vec3 vView;
uniform vec3 uColor;
void main() {
  float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.2);
  gl_FragColor = vec4(uColor, fres * 0.5);
}
`;

/* ------------------------------- scene pieces ------------------------------- */

function TerrainGlobe({ motionOn, radius, themeKey }: { motionOn: boolean; radius: number; themeKey: string }) {
  // All mutation flows through the material ref (three.js owns uniform objects).
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const initialUniforms = useMemo(() => ({
    uTime: { value: 0 },
    uMotion: { value: 0 },
    uTerrainLow: { value: cssColorVar("--tvy-color-map-terrainLow") },
    uTerrainHigh: { value: cssColorVar("--tvy-color-map-terrainHigh") },
    uCoastline: { value: cssColorVar("--tvy-color-map-coastline") },
    uAtmosphere: { value: cssColorVar("--tvy-color-brand-accent") },
  }), []);

  useEffect(() => {
    const mat = matRef.current;
    if (!mat) return;
    mat.uniforms.uTerrainLow.value = cssColorVar("--tvy-color-map-terrainLow");
    mat.uniforms.uTerrainHigh.value = cssColorVar("--tvy-color-map-terrainHigh");
    mat.uniforms.uCoastline.value = cssColorVar("--tvy-color-map-coastline");
    mat.uniforms.uAtmosphere.value = cssColorVar("--tvy-color-brand-accent");
  }, [themeKey]);

  useFrame((_, delta) => {
    const mat = matRef.current;
    if (!mat) return;
    mat.uniforms.uMotion.value = motionOn ? 1 : 0;
    if (motionOn && document.visibilityState === "visible") mat.uniforms.uTime.value += delta;
  });

  return (
    <mesh>
      <sphereGeometry args={[radius, 96, 96]} />
      <shaderMaterial ref={matRef} vertexShader={TERRAIN_VERT} fragmentShader={TERRAIN_FRAG} uniforms={initialUniforms} />
    </mesh>
  );
}

function Atmosphere({ radius, themeKey }: { radius: number; themeKey: string }) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const initialUniforms = useMemo(() => ({ uColor: { value: cssColorVar("--tvy-color-brand-accent") } }), []);

  useEffect(() => {
    const mat = matRef.current;
    if (!mat) return;
    mat.uniforms.uColor.value = cssColorVar("--tvy-color-brand-accent");
  }, [themeKey]);

  return (
    <mesh scale={1.18}>
      <sphereGeometry args={[radius, 48, 48]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={TERRAIN_VERT}
        fragmentShader={ATMO_FRAG}
        uniforms={initialUniforms}
        transparent
        side={THREE.BackSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

function FlowArcs({ links, nodes, motionOn, radius, count, themeKey }: {
  links: RelayLink[]; nodes: RelayNode[]; motionOn: boolean; radius: number; count: number; themeKey: string;
}) {
  const byId = useMemo(() => Object.fromEntries(nodes.map((n) => [n.id, n])), [nodes]);
  const arcs = useMemo(() => {
    return links
      .filter((l) => byId[l.from] && byId[l.to])
      .slice(0, count)
      .map((l) => {
        const a = latLonToVec3(byId[l.from].lat, byId[l.from].lon, radius * 1.01);
        const b = latLonToVec3(byId[l.to].lat, byId[l.to].lon, radius * 1.01);
        const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(radius * (1.18 + a.distanceTo(b) * 0.06));
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
        const colorVar = l.kind === "proof" ? "--tvy-color-signal-verified" : l.kind === "evidence" ? "--tvy-color-signal-ai" : "--tvy-color-signal-action";
        return { id: l.id, curve, colorVar };
      });
  }, [links, byId, radius, count]);

  // Geometries and uniform sets are created once per arc set; disposal is explicit.
  const geometries = useMemo(
    () => arcs.map((arc) => new THREE.TubeGeometry(arc.curve, 40, 0.008, 6, false)),
    [arcs]
  );
  const uniformSets = useMemo(
    () => arcs.map((arc, i) => ({
      uTime: { value: i * 0.7 },
      uMotion: { value: 0 },
      uColor: { value: cssColorVar(arc.colorVar) },
    })),
    [arcs]
  );
  const prevGeos = useRef<THREE.TubeGeometry[] | null>(null);
  const matsRef = useRef<Array<THREE.ShaderMaterial | null>>([]);

  useEffect(() => {
    // Dispose replaced geometries (arc set changed).
    if (prevGeos.current) prevGeos.current.forEach((g) => g.dispose());
    prevGeos.current = geometries;
    // Refresh colours for the active theme.
    matsRef.current.forEach((m, i) => {
      if (m && arcs[i]) m.uniforms.uColor.value = cssColorVar(arcs[i].colorVar);
    });
  }, [geometries, arcs, themeKey]);

  // Unmount disposal (Phase 5): geometries + shader materials never leak.
  useEffect(() => {
    return () => {
      disposeScene(geometries, matsRef.current);
    };
  }, [geometries]);

  useFrame((_, delta) => {
    matsRef.current.forEach((m) => {
      if (!m) return;
      m.uniforms.uMotion.value = motionOn ? 1 : 0;
      if (motionOn && document.visibilityState === "visible") m.uniforms.uTime.value += delta;
    });
  });

  return (
    <group>
      {arcs.map((arc, i) => (
        <mesh key={arc.id} geometry={geometries[i]}>
          <shaderMaterial
            ref={(m) => { matsRef.current[i] = m as THREE.ShaderMaterial | null; }}
            vertexShader={FLOW_VERT}
            fragmentShader={FLOW_FRAG}
            uniforms={uniformSets[i]}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}

function DataNodes({ nodes, motionOn, radius, onSelect, selectedId, themeKey }: {
  nodes: RelayNode[]; motionOn: boolean; radius: number;
  onSelect: (n: RelayNode | null) => void; selectedId: string | null; themeKey: string;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const { camera } = useThree();

  const positions = useMemo(
    () => nodes.map((n) => latLonToVec3(n.lat, n.lon, radius * 1.02)),
    [nodes, radius]
  );

  useEffect(() => {
    const mesh = meshRef.current;
    const halo = haloRef.current;
    if (!mesh || !halo) return;
    const m = new THREE.Matrix4();
    const color = new THREE.Color();
    nodes.forEach((n, i) => {
      const scale = 0.016 + (n.weight ?? 0.5) * 0.02;
      m.makeScale(scale, scale, scale).setPosition(positions[i]);
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, color.set(cssColorVar(NODE_KIND_COLOR_VAR[n.kind])));
      const hs = scale * 2.6;
      m.makeScale(hs, hs, hs).setPosition(positions[i]);
      halo.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [nodes, positions, themeKey]);

  useFrame(({ clock }) => {
    if (!motionOn) return;
    if (document.visibilityState !== "visible") return;
    const t = clock.elapsedTime;
    const mesh = meshRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    nodes.forEach((n, i) => {
      const pulse = 1 + 0.18 * Math.sin(t * 2.1 + i * 1.7);
      const scale = (0.016 + (n.weight ?? 0.5) * 0.02) * pulse * (hovered === i ? 1.5 : 1);
      m.makeScale(scale, scale, scale).setPosition(positions[i]);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    []
  );

  return (
    <group>
      <instancedMesh
        ref={meshRef}
        args={[undefined, undefined, nodes.length]}
        onPointerMove={(e) => {
          e.stopPropagation();
          const id = e.instanceId ?? null;
          setHovered(id);
          onSelect(id != null ? nodes[id] : null);
        }}
        onPointerOut={() => { setHovered(null); onSelect(null); }}
        onClick={(e) => {
          e.stopPropagation();
          const id = e.instanceId ?? null;
          onSelect(id != null ? nodes[id] : null);
        }}
      >
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={haloRef} args={[undefined, undefined, nodes.length]} material={haloMat} raycast={() => null}>
        <sphereGeometry args={[1, 8, 8]} />
      </instancedMesh>
      {camera && null}
      {selectedId && null}
    </group>
  );
}

function RelayScene({ nodes, links, motionOn, quality, onSelect, selectedId, themeKey }: {
  nodes: RelayNode[]; links: RelayLink[]; motionOn: boolean; quality: "high" | "low";
  onSelect: (n: RelayNode | null) => void; selectedId: string | null; themeKey: string;
}) {
  const group = useRef<THREE.Group>(null);
  const radius = 1;
  useFrame((_, delta) => {
    if (!motionOn) return;
    if (document.visibilityState !== "visible") return;
    group.current?.rotateOnAxis(new THREE.Vector3(0, 1, 0).normalize(), delta * 0.05);
  });
  return (
    <>
      <group ref={group}>
        <TerrainGlobe motionOn={motionOn} radius={radius} themeKey={themeKey} />
        <FlowArcs links={links} nodes={nodes} motionOn={motionOn} radius={radius} count={quality === "high" ? 18 : 8} themeKey={themeKey} />
        <DataNodes nodes={nodes} motionOn={motionOn} radius={radius} onSelect={onSelect} selectedId={selectedId} themeKey={themeKey} />
      </group>
      <Atmosphere radius={radius} themeKey={themeKey} />
      {/* Composition light — subtle, non-animated. */}
      <ambientLight intensity={0.4} />
    </>
  );
}

/* ------------------------------ static fallback ------------------------------ */

/** Data-grounded 2D projection of the same dataset (equal-area style). */
export function RelayStaticFallback({ nodes, links, height = 360 }: { nodes: RelayNode[]; links: RelayLink[]; height?: number }) {
  const W = 560, H = 300;
  const project = (n: RelayNode) => {
    const x = ((n.lon + 180) / 360) * (W - 40) + 20;
    const y = ((90 - n.lat) / 180) * (H - 40) + 20;
    return { x, y };
  };
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  return (
    <div className="tvy-mat-carto relative overflow-hidden rounded-[var(--tvy-radius-lg)]" style={{ minHeight: height }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Static relay diagram of the loaded dataset">
        <defs>
          <radialGradient id="tvy-fallback-atmos" cx="30%" cy="20%" r="80%">
            <stop offset="0%" stopColor="var(--tvy-color-brand-accent)" stopOpacity="0.10" />
            <stop offset="100%" stopColor="var(--tvy-color-brand-accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill="url(#tvy-fallback-atmos)" />
        {/* graticule */}
        {Array.from({ length: 7 }).map((_, i) => (
          <line key={`h${i}`} x1="0" y1={20 + (i * (H - 40)) / 6} x2={W} y2={20 + (i * (H - 40)) / 6} stroke="var(--tvy-color-map-graticule)" strokeWidth="1" />
        ))}
        {Array.from({ length: 9 }).map((_, i) => (
          <line key={`v${i}`} x1={20 + (i * (W - 40)) / 8} y1="0" x2={20 + (i * (W - 40)) / 8} y2={H} stroke="var(--tvy-color-map-graticule)" strokeWidth="1" />
        ))}
        {/* links */}
        {links.slice(0, 24).map((l) => {
          const a = byId[l.from]; const b = byId[l.to];
          if (!a || !b) return null;
          const pa = project(a); const pb = project(b);
          const mx = (pa.x + pb.x) / 2; const my = (pa.y + pb.y) / 2 - Math.abs(pa.x - pb.x) * 0.18;
          return (
            <path key={l.id} d={`M ${pa.x} ${pa.y} Q ${mx} ${my} ${pb.x} ${pb.y}`} fill="none"
              stroke="var(--tvy-color-signal-action)" strokeWidth="1" opacity="0.35" strokeDasharray="3 4" />
          );
        })}
        {/* nodes */}
        {nodes.map((n) => {
          const p = project(n);
          const colorVar = NODE_KIND_COLOR_VAR[n.kind];
          const r = 3 + (n.weight ?? 0.5) * 3;
          return (
            <g key={n.id}>
              <circle cx={p.x} cy={p.y} r={r + 4} fill={`var(${colorVar})`} opacity="0.18" />
              <circle cx={p.x} cy={p.y} r={r} fill={`var(${colorVar})`} />
            </g>
          );
        })}
      </svg>
      <p className="tvy-micro absolute bottom-2.5 left-3 text-ink-3">
        Static projection of the loaded dataset — rendered when the 3D scene is unavailable or motion is reduced.
      </p>
    </div>
  );
}

/* --------------------------------- public API -------------------------------- */

export type RelayQuality = "high" | "low";

/* --------------------------- frame-budget monitor --------------------------- */

/**
 * Sustained-slow-frame detector (F10 closure).
 *
 * Pure accumulator over frame deltas: once at least WINDOW_FRAMES frames
 * have been observed after warm-up and the rolling mean frame time exceeds
 * BUDGET_MS, the scene is over budget and the caller should degrade
 * quality (fewer arcs, capped DPR, no antialias). One-way by design —
 * quality never oscillates back up mid-session; remounting re-probes.
 *
 * The first WARMUP_FRAMES are ignored (shader compile / first-render hitch
 * is not evidence about sustained throughput).
 */
export const FRAME_BUDGET = {
  BUDGET_MS: 33, // ~30fps floor for an ambient visualization
  WINDOW_FRAMES: 60,
  WARMUP_FRAMES: 30,
} as const;

export class FrameBudgetMonitor {
  private frameCount = 0;
  private sumMs = 0;
  private windowCount = 0;
  private overBudget = false;

  /** Feed one frame delta (seconds, as R3F provides). Returns true once over budget. */
  observe(deltaSeconds: number): boolean {
    if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return this.overBudget;
    this.frameCount += 1;
    if (this.frameCount <= FRAME_BUDGET.WARMUP_FRAMES) return this.overBudget;
    this.sumMs += deltaSeconds * 1000;
    this.windowCount += 1;
    if (this.windowCount >= FRAME_BUDGET.WINDOW_FRAMES) {
      const meanMs = this.sumMs / this.windowCount;
      if (meanMs > FRAME_BUDGET.BUDGET_MS) this.overBudget = true;
      // Slide the window: keep evaluating, but a single verdict is enough.
      this.sumMs = 0;
      this.windowCount = 0;
    }
    return this.overBudget;
  }

  get isOverBudget(): boolean {
    return this.overBudget;
  }
}

/** In-canvas frame-time probe: reports sustained over-budget rendering once. */
function FrameBudgetProbe({ monitor, onOverBudget }: { monitor: FrameBudgetMonitor; onOverBudget: () => void }) {
  const firedRef = useRef(false);
  useFrame((_, delta) => {
    if (firedRef.current) return;
    if (monitor.observe(delta)) {
      firedRef.current = true;
      onOverBudget();
    }
  });
  return null;
}

export function LivingRelay3D({
  nodes, links, motionOn = true, quality = "high", onSelect, selectedId, height = 420, onQualityChange,
}: {
  nodes: RelayNode[];
  links: RelayLink[];
  motionOn?: boolean;
  quality?: RelayQuality;
  onSelect?: (n: RelayNode | null) => void;
  selectedId?: string | null;
  height?: number;
  /** Fired once when the frame budget forces a downgrade to "low". */
  onQualityChange?: (effective: RelayQuality, reason: string) => void;
}) {
  const webgl = useWebGLAvailable();
  const [ctxLost, setCtxLost] = useState(false);
  const [themeKey, setThemeKey] = useState("abyss");
  const [autoQuality, setAutoQuality] = useState<RelayQuality | null>(null);
  // Lazy-init state (not a ref): the monitor instance is stable for the
  // component's life and may be read during render without violating the
  // refs-during-render rule.
  const [frameMonitor] = useState(() => new FrameBudgetMonitor());

  // Effective quality: an auto-downgrade always wins over the prop (the
  // device has proven it cannot sustain the requested tier), and the
  // caller is told exactly once via onQualityChange.
  const effectiveQuality: RelayQuality = autoQuality ?? quality;
  const handleFrameBudget = useCallback(() => {
    setAutoQuality((prev) => {
      if (prev === "low") return prev;
      return "low";
    });
  }, []);
  const qualityNotifiedRef = useRef(false);
  useEffect(() => {
    if (autoQuality === "low" && quality === "high" && !qualityNotifiedRef.current) {
      qualityNotifiedRef.current = true;
      onQualityChange?.("low", `frame budget exceeded (>${FRAME_BUDGET.BUDGET_MS}ms mean over ${FRAME_BUDGET.WINDOW_FRAMES} frames) — render quality reduced`);
    }
  }, [autoQuality, quality, onQualityChange]);

  // Track the active theme so shader colours follow the operating environment.
  useEffect(() => {
    const read = () => setThemeKey(document.documentElement.getAttribute("data-theme") ?? "abyss");
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);

  if (webgl === false || ctxLost) {
    return <RelayStaticFallback nodes={nodes} links={links} height={height} />;
  }

  return (
    <div style={{ height }} className="overflow-hidden rounded-[var(--tvy-radius-lg)] border border-line-subtle">
      <Canvas
        dpr={effectiveQuality === "high" ? [1, 1.5] : [1, 1]}
        camera={{ position: [0, 0.9, 3.1], fov: 42 }}
        gl={{ antialias: effectiveQuality === "high", alpha: true }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            // Phase 5 disposal contract: free the renderer on context loss so
            // the static fallback never sits on top of leaked GPU resources.
            try { gl.dispose(); } catch { /* context already gone */ }
            setCtxLost(true);
          }, false);
          gl.domElement.addEventListener("webglcontextrestored", () => setCtxLost(false), false);
        }}
        style={{ touchAction: "none" }}
        aria-hidden
      >
        {effectiveQuality === "high" && <FrameBudgetProbe monitor={frameMonitor} onOverBudget={handleFrameBudget} />}
        <RelayScene
          nodes={nodes}
          links={links}
          motionOn={motionOn}
          quality={effectiveQuality}
          onSelect={(n) => onSelect?.(n)}
          selectedId={selectedId ?? null}
          themeKey={themeKey}
        />
      </Canvas>
    </div>
  );
}

/* ------------------------------ device capability ---------------------------- */

let relayQualityCache: RelayQuality | null = null;
function probeRelayQuality(): RelayQuality {
  if (relayQualityCache === null) {
    try {
      const c = document.createElement("canvas");
      const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
      if (!gl) {
        relayQualityCache = "high";
      } else {
        const dbg = gl.getExtension("WEBGL_debug_renderer_info");
        const renderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : "";
        const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
        relayQualityCache = mobile || /SwiftShader|llvmpipe|Software/i.test(renderer) ? "low" : "high";
      }
    } catch {
      relayQualityCache = "high";
    }
  }
  return relayQualityCache;
}

/** GPU-tier probe for the performance controller (mobile constraint support). */
export function useRelayQuality(): { quality: RelayQuality; reason: string } {
  const quality = useSyncExternalStore(subscribeNever, probeRelayQuality, () => "high" as RelayQuality);
  return { quality, reason: quality === "low" ? "device capability — reduced geometry and pixel ratio" : "default" };
}

export function SceneContainer({ children, label }: { children: ReactNode; label: string }) {
  return <div className="relative">{children}<span className="sr-only">{label}</span></div>;
}
