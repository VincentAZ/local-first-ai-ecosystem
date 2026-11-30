import { useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import gsap from 'gsap'
import { MOUSE, TOUCH, Vector3, type DirectionalLight, type Mesh, type OrthographicCamera } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { frame, live, useStore, type ViewName } from '../store'
import { AGENTS, AGENT_ORDER, BOUNDS, NODES, STATUS_COLOR, STATUS_LABEL, isAgent, revealKey, type NodeId } from '../sim/world'
import { BasePlate, Cloud, CommandCenter, Gateway, Headquarters, OutputDock, Vault, Workforce } from './Districts'
import { Packets, Pathways } from './Flow'

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

const DIRS: Record<ViewName, Vector3> = {
  overview: new Vector3(1, 0.86, 1).normalize(),
  top: new Vector3(0, 1, 0.012).normalize(),
  front: new Vector3(0, 0.24, 1).normalize(),
  side: new Vector3(1, 0.24, 0).normalize(),
}
const UP = new Vector3(0, 1, 0)

/** Frame every bounding box for a given view direction: returns the look-at point and the zoom. */
function fit(dir: Vector3, width: number, height: number) {
  const right = new Vector3().crossVectors(UP, dir).normalize()
  const up = new Vector3().crossVectors(dir, right).normalize()
  let x0 = Infinity
  let x1 = -Infinity
  let y0 = Infinity
  let y1 = -Infinity
  const p = new Vector3()
  for (const [a, b] of BOUNDS) {
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2])
      const x = p.dot(right)
      const y = p.dot(up)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      y0 = Math.min(y0, y)
      y1 = Math.max(y1, y)
    }
  }
  // Leave room for floating labels above and the event ticker below.
  const zoom = Math.min((width - 40) / (x1 - x0), (height - 120) / (y1 - y0))
  const cy = (y0 + y1) / 2 + 14 / zoom
  const target = right.multiplyScalar((x0 + x1) / 2).add(up.multiplyScalar(cy))
  return { target, zoom }
}

const DIST = 120

function Rig() {
  const camera = useThree((s) => s.camera) as OrthographicCamera
  const size = useThree((s) => s.size)
  const controls = useRef<OrbitControlsImpl>(null)
  const focus = useStore((s) => s.focus)
  const orbit = useStore((s) => s.orbit)
  const tween = useRef<gsap.core.Tween | null>(null)
  const first = useRef(true)
  const sizeRef = useRef(size)
  sizeRef.current = size
  /** True while the camera still shows an untouched whole-world framing. */
  const framed = useRef(true)

  // When the canvas changes size (panels collapse, window resizes), re-frame the world,
  // but only if the user has not moved the camera themselves.
  useEffect(() => {
    if (first.current || !framed.current) return
    const id = setTimeout(() => useStore.getState().refit(), 120)
    return () => clearTimeout(id)
  }, [size.width, size.height])

  useEffect(() => {
    const ctl = controls.current
    if (!ctl) return
    const { width, height } = sizeRef.current
    const startTarget = ctl.target.clone()
    const startDir = camera.position.clone().sub(ctl.target).normalize()
    const startZoom = camera.zoom
    let endTarget = startTarget.clone()
    let endDir = startDir.clone()
    let endZoom = startZoom

    framed.current = !!focus.view && !focus.node && !focus.zoomBy
    if (focus.zoomBy) {
      endZoom = Math.max(7, Math.min(170, startZoom * focus.zoomBy))
    } else if (focus.node) {
      const n = NODES[focus.node]
      endTarget = new Vector3(n.pos[0], n.pos[1] + n.top * 0.45, n.pos[2])
      endZoom = Math.max(18, Math.min(120, n.zoom * Math.min(width / 1100, height / 760)))
      // Looking straight down at a single building hides it; tilt back to the isometric angle.
      if (startDir.y > 0.97) endDir = DIRS.overview.clone()
    } else if (focus.view) {
      endDir = DIRS[focus.view].clone()
      const f = fit(endDir, width, height)
      endTarget = f.target
      endZoom = f.zoom
    }

    const dir = new Vector3()
    const apply = (k: number) => {
      ctl.target.lerpVectors(startTarget, endTarget, k)
      dir.lerpVectors(startDir, endDir, k).normalize()
      camera.position.copy(ctl.target).addScaledVector(dir, DIST)
      camera.zoom = startZoom + (endZoom - startZoom) * k
      camera.updateProjectionMatrix()
      ctl.update()
    }

    tween.current?.kill()
    const instant = first.current || useStore.getState().reducedMotion
    first.current = false
    if (instant) {
      apply(1)
      return
    }
    const state = { k: 0 }
    tween.current = gsap.to(state, {
      k: 1,
      duration: focus.dur ?? (focus.zoomBy ? 0.35 : 1.15),
      ease: 'power2.inOut',
      onUpdate: () => apply(state.k),
    })
    return () => {
      tween.current?.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus.nonce])

  useFrame(() => {
    const lod = camera.zoom > 27 ? 'near' : 'far'
    const root = document.documentElement
    if (root.dataset.lod !== lod) root.dataset.lod = lod
  })

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={false}
      enableRotate={orbit}
      minZoom={7}
      maxZoom={170}
      maxPolarAngle={Math.PI / 2.08}
      zoomSpeed={0.9}
      mouseButtons={{ LEFT: orbit ? MOUSE.ROTATE : MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN }}
      touches={{ ONE: orbit ? TOUCH.ROTATE : TOUCH.PAN, TWO: TOUCH.DOLLY_PAN }}
      onStart={() => {
        tween.current?.kill()
        framed.current = false
      }}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Lights                                                              */
/* ------------------------------------------------------------------ */

function Lights() {
  const sun = useRef<DirectionalLight>(null)
  useFrame(() => {
    if (sun.current) sun.current.intensity = 0.6 + 1.7 * live.daylight
  })
  return (
    <>
      <ambientLight intensity={0.98} color="#fff6ea" />
      <hemisphereLight args={['#ffffff', '#cbbfa9', 0.5]} />
      <directionalLight
        ref={sun}
        position={[24, 36, 15]}
        intensity={2.3}
        color="#fff3e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
        shadow-radius={5}
      >
        <orthographicCamera attach="shadow-camera" args={[-42, 42, 42, -42, 1, 140]} />
      </directionalLight>
      <directionalLight position={[-20, 14, -12]} intensity={0.35} color="#dfe9ff" />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Labels and selection                                                */
/* ------------------------------------------------------------------ */

const LABEL_TITLE: Partial<Record<NodeId, string>> = {
  human: 'Human Command Center',
  output: 'Output and Delivery',
  orch: 'Local AI Headquarters',
  models: 'Local Models',
  vault: 'Private Knowledge Vault',
  gateway: 'Privacy Gateway',
  cloud: 'Perplexity Cloud',
}

function AgentChip({ id }: { id: (typeof AGENT_ORDER)[number] }) {
  useStore((s) => s.tick)
  const st = live.status[id]
  return (
    <span className="chip" style={{ ['--c' as string]: STATUS_COLOR[st] }} title={STATUS_LABEL[st]}>
      <i />
      <span className="chip-text">{STATUS_LABEL[st]}</span>
    </span>
  )
}

function NodeLabel({ node }: { node: NodeId }) {
  const info = NODES[node]
  const district = info.district
  const labels = useStore((s) => s.labels)
  const visible = useStore((s) => s.visible[district])
  const selected = useStore((s) => s.selected === node)
  const select = useStore((s) => s.select)
  const hidden = useStore((s) => !!s.hidden[revealKey(node)] || s.introGate)
  if (!labels || !visible || hidden) return null
  const agent = isAgent(node)
  return (
    <Html position={[info.pos[0], info.pos[1] + info.top + (agent ? 0.75 : 0.9), info.pos[2]]} center zIndexRange={[12, 0]}>
      <button
        type="button"
        className={`node-label${selected ? ' is-selected' : ''}${agent ? ' is-agent' : ''}`}
        onClick={() => select(node)}
        aria-label={`Select ${info.title}`}
      >
        <span className="badge" style={agent ? { background: AGENTS[node].color } : undefined}>
          {info.letter}
        </span>
        {agent ? AGENTS[node].short : LABEL_TITLE[node]}
        {agent && <AgentChip id={node} />}
      </button>
    </Html>
  )
}

const RING: Partial<Record<NodeId, number>> = {
  human: 3.3,
  output: 2.1,
  orch: 3.1,
  models: 2.1,
  runtime: 2.0,
  vault: 4.5,
  gateway: 2.6,
  cloud: 4.4,
}

function SelectionRing() {
  const selected = useStore((s) => s.selected)
  const ref = useRef<Mesh>(null)
  useFrame(() => {
    if (!ref.current) return
    const pulse = useStore.getState().reducedMotion ? 1 : 1 + 0.03 * Math.sin(live.time * 4)
    ref.current.scale.setScalar(pulse)
  })
  if (!selected) return null
  const n = NODES[selected]
  const r = RING[selected] ?? 2.25
  const y = selected === 'cloud' ? n.pos[1] + 0.06 : selected === 'orch' ? 0.66 : 0.34
  return (
    <mesh ref={ref} position={[n.pos[0], y, n.pos[2]]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[r - 0.09, r, 72]} />
      <meshBasicMaterial color="#26272b" transparent opacity={0.75} depthWrite={false} />
    </mesh>
  )
}

function Driver() {
  useFrame((_, dt) => frame(dt), -1)
  return null
}

const LABELLED: NodeId[] = ['human', 'output', 'orch', 'models', 'vault', 'gateway', 'cloud', ...AGENT_ORDER]

export default function Scene() {
  const select = useStore((s) => s.select)
  return (
    <Canvas
      orthographic
      shadows="soft"
      flat
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true }}
      camera={{ position: [80, 70, 80], zoom: 16, near: 0.1, far: 600 }}
      onPointerMissed={(e) => {
        // Clicks on floating DOM labels also reach the canvas container; only empty canvas clears the selection.
        if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') select(null)
      }}
    >
      <Driver />
      <Rig />
      <Lights />
      <mesh position={[0, -0.94, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[220, 220]} />
        <shadowMaterial transparent opacity={0.16} />
      </mesh>
      <BasePlate />
      <CommandCenter />
      <OutputDock />
      <Headquarters />
      <Vault />
      <Workforce />
      <Gateway />
      <Cloud />
      <Pathways />
      <Packets />
      <SelectionRing />
      {LABELLED.map((n) => (
        <NodeLabel key={n} node={n} />
      ))}
    </Canvas>
  )
}
