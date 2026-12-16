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
import { NODE_KIND_COLOR_VAR, type RelayLink, type RelayNode } from "./contracts";
import { buildRelayGeometry, type RelayGeometry } from "./geometry";
import { projectEquirectangular } from "../maps/projection";

/* --------------------------------- utilities -------------------------------- */

function cssColorVar(name: string): THREE.Color {
  if (typeof window === "undefined") return new THREE.Color("#27D5BF");
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return new THREE.Color(v || "#27D5BF");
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

const WORKER_ITEM_THRESHOLD = 40;

function relayGeometryKey(nodes: readonly RelayNode[], links: readonly RelayLink[], radius: number): string {
  const n = nodes.map((x) => `${x.id}:${x.lat}:${x.lon}`).join(",");
  const l = links.map((x) => `${x.id}:${x.from}:${x.to}:${x.kind}`).join(",");
  return `${radius}|${n}|${l}`;
}

/**
 * Relay geometry computation. Small datasets compute synchronously; larger
 * datasets are offloaded to the geometry Worker (with synchronous fallback).
 */
function useRelayGeometry(nodes: readonly RelayNode[], links: readonly RelayLink[], radius: number): RelayGeometry {
  const key = relayGeometryKey(nodes, links, radius);
  const sync = useMemo(() => buildRelayGeometry(nodes, links, radius), [nodes, links, radius]);
  const [workerResult, setWorkerResult] = useState<{ key: string; geometry: RelayGeometry } | null>(null);

  useEffect(() => {
    if (nodes.length + links.length <= WORKER_ITEM_THRESHOLD || typeof Worker === "undefined") return;
    let worker: Worker;
    try {
      worker = new Worker(new URL("./relay-geometry.worker.ts", import.meta.url), { type: "module" });
    } catch {
      return;
    }
    const requestId = 1;
    worker.onmessage = (event: MessageEvent<{ requestId: number; geometry: RelayGeometry }>) => {
      if (event.data.requestId !== requestId) return;
      setWorkerResult({ key, geometry: event.data.geometry });
    };
    worker.onerror = () => {
      worker.terminate();
    };
    worker.postMessage({ requestId, nodes, links, radius });
    return () => {
      worker.terminate();
    };
  }, [key, nodes, links, radius]);

  return workerResult && workerResult.key === key ? workerResult.geometry : sync;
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

import { TERRAIN_VERT, TERRAIN_FRAG, FLOW_VERT, FLOW_FRAG, ATMO_FRAG } from "../shaders";
import { RELAY_MOTION } from "../motion";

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

function FlowArcs({ geometry, motionOn, count, themeKey }: {
  geometry: RelayGeometry; motionOn: boolean; count: number; themeKey: string;
}) {
  const arcs = useMemo(() => {
    return geometry.arcs.slice(0, count).map((arc) => {
      const a = new THREE.Vector3(arc.start[0], arc.start[1], arc.start[2]);
      const b = new THREE.Vector3(arc.end[0], arc.end[1], arc.end[2]);
      const mid = new THREE.Vector3(arc.mid[0], arc.mid[1], arc.mid[2]);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const colorVar = arc.kind === "proof" ? "--tvy-color-signal-verified" : arc.kind === "evidence" ? "--tvy-color-signal-ai" : "--tvy-color-signal-action";
      return { id: arc.id, curve, colorVar };
    });
  }, [geometry, count]);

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

function DataNodes({ nodes, geometry, motionOn, onSelect, selectedId, themeKey }: {
  nodes: RelayNode[]; geometry: RelayGeometry; motionOn: boolean;
  onSelect: (n: RelayNode | null) => void; selectedId: string | null; themeKey: string;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const { camera } = useThree();
  const focusScales = useRef<number[]>([]);

  useEffect(() => {
    focusScales.current = nodes.map(() => 1);
  }, [nodes]);

  const positions = useMemo(
    () => nodes.map((n) => {
      const p = geometry.positions[n.id];
      return new THREE.Vector3(p[0], p[1], p[2]);
    }),
    [nodes, geometry]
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

  useFrame(({ clock }, delta) => {
    if (!motionOn) return;
    if (document.visibilityState !== "visible") return;
    const t = clock.elapsedTime;
    const mesh = meshRef.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const focusDuration = Math.max(0.001, RELAY_MOTION.nodeFocus.duration);
    const alpha = 1 - Math.exp(-delta / focusDuration);
    nodes.forEach((n, i) => {
      const pulse = 1 + 0.18 * Math.sin(t * 2.1 + i * 1.7);
      const target = hovered === i || selectedId === n.id ? 1.5 : 1;
      const current = focusScales.current[i] ?? 1;
      const next = current + (target - current) * alpha;
      focusScales.current[i] = next;
      const scale = (0.016 + (n.weight ?? 0.5) * 0.02) * pulse * next;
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
  const geometry = useRelayGeometry(nodes, links, radius);
  useFrame((_, delta) => {
    if (!motionOn) return;
    if (document.visibilityState !== "visible") return;
    group.current?.rotateOnAxis(new THREE.Vector3(0, 1, 0).normalize(), delta * RELAY_MOTION.rotationRadPerSec);
  });
  return (
    <>
      <group ref={group}>
        <TerrainGlobe motionOn={motionOn} radius={radius} themeKey={themeKey} />
        <FlowArcs geometry={geometry} motionOn={motionOn} count={quality === "high" ? 18 : 8} themeKey={themeKey} />
        <DataNodes nodes={nodes} geometry={geometry} motionOn={motionOn} onSelect={onSelect} selectedId={selectedId} themeKey={themeKey} />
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
  const project = (n: RelayNode) => projectEquirectangular(n.lat, n.lon, W, H, 20);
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
