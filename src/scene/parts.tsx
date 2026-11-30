import { createContext, useContext, useMemo, useRef, type ReactNode } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import { Color, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { live, useStore } from '../store'
import { KIND_COLOR, NODES, revealKey, type DistrictId, type NodeId } from '../sim/world'

export type V3 = [number, number, number]

/** Material palette for the miniature world. */
export const PAL = {
  base: '#ddd5c7',
  road: '#ece6db',
  plate: '#f4f0e8',
  white: '#fbf9f5',
  cream: '#efe8db',
  stone: '#d6cfc2',
  mid: '#a8a297',
  graphite: '#3b3d42',
  ink: '#26272b',
  wood: '#c8a57b',
  steel: '#c5c8cc',
  glass: '#cfe9ea',
}

/** District of the enclosing Part, so DOM captions can hide with it. */
export const PartCtx = createContext<DistrictId | null>(null)

const GHOST = new Color('#d9d3c7')
const NEUTRAL = new Color('#cfc8ba')
const tmp = new Color()

interface BoxProps {
  p?: V3
  s?: V3
  c?: string
  r?: number
  rot?: V3
  rough?: number
  metal?: number
  shadow?: boolean
}

/** Rounded box: the basic building block. */
export function B({ p = [0, 0, 0], s = [1, 1, 1], c = PAL.white, r, rot, rough = 0.62, metal = 0.04, shadow = true }: BoxProps) {
  const radius = r ?? Math.min(0.12, Math.min(...s) * 0.32)
  return (
    <RoundedBox args={s} radius={radius} smoothness={3} position={p} rotation={rot} castShadow={shadow} receiveShadow>
      <meshStandardMaterial color={c} roughness={rough} metalness={metal} />
    </RoundedBox>
  )
}

interface CylProps {
  p?: V3
  r?: number
  r2?: number
  h?: number
  c?: string
  seg?: number
  rot?: V3
  rough?: number
  metal?: number
}

export function C({ p = [0, 0, 0], r = 0.5, r2, h = 1, c = PAL.white, seg = 40, rot, rough = 0.6, metal = 0.04 }: CylProps) {
  return (
    <mesh position={p} rotation={rot} castShadow receiveShadow>
      <cylinderGeometry args={[r2 ?? r, r, h, seg]} />
      <meshStandardMaterial color={c} roughness={rough} metalness={metal} />
    </mesh>
  )
}

export function S({ p = [0, 0, 0] as V3, r = 0.5, c = PAL.white, rough = 0.5 }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <sphereGeometry args={[r, 32, 24]} />
      <meshStandardMaterial color={c} roughness={rough} />
    </mesh>
  )
}

type LampShape = 'box' | 'sphere' | 'cyl' | 'torus' | 'octa' | 'ico'

interface LampProps {
  /** Node whose activity drives the glow. */
  node: NodeId
  /** Key in live.dim that mutes this lamp. */
  dim?: string
  p?: V3
  s?: V3
  rot?: V3
  shape?: LampShape
  /** Fixed colour. Without it the lamp takes the colour of the current activity. */
  c?: string
  idle?: number
  gain?: number
  phase?: number
  /** Optional override: returns 0..1 brightness and may set the colour. */
  drive?: (col: Color) => number
}

/** A surface that glows with its node's activity. */
export function L({ node, dim, p = [0, 0, 0], s = [0.2, 0.2, 0.2], rot, shape = 'box', c, idle = 0.22, gain = 1.5, phase = 0, drive }: LampProps) {
  const mat = useRef<MeshStandardMaterial>(null)
  const fixed = useMemo(() => (c ? new Color(c) : null), [c])
  useFrame(() => {
    const m = mat.current
    if (!m) return
    let a = live.act[node] ?? 0
    if (drive) {
      a = drive(tmp)
    } else if (fixed) {
      tmp.copy(fixed)
    } else {
      tmp.set(KIND_COLOR[live.kind[node] ?? 'local'])
    }
    const mute = 1 - (live.dim[dim ?? ''] ?? 0) * 0.85
    const mix = Math.min(1, (fixed || drive ? 0.55 : 0.12) + a * 1.3) * mute
    m.color.copy(NEUTRAL).lerp(tmp, mix)
    m.emissive.copy(tmp)
    m.emissiveIntensity = (idle * (fixed || drive ? 1 : 0.4) + a * gain * (0.78 + 0.22 * Math.sin(live.time * 7 + phase))) * mute
  })
  return (
    <mesh position={p} rotation={rot} castShadow={shape !== 'torus'}>
      {shape === 'box' && <boxGeometry args={s} />}
      {shape === 'sphere' && <sphereGeometry args={[s[0], 24, 18]} />}
      {shape === 'cyl' && <cylinderGeometry args={[s[0], s[0], s[1], 32]} />}
      {shape === 'torus' && <torusGeometry args={[s[0], s[1], 12, 56]} />}
      {shape === 'octa' && <octahedronGeometry args={[s[0], 0]} />}
      {shape === 'ico' && <icosahedronGeometry args={[s[0], 0]} />}
      <meshStandardMaterial ref={mat} roughness={0.35} toneMapped={false} userData={{ dynamic: true }} />
    </mesh>
  )
}

/** Rotates its children. Speeds up with the node's activity; still when reduced motion is on. */
export function Spin({
  node,
  axis = 'y',
  speed = 0.6,
  boost = 2,
  p,
  rot,
  children,
}: {
  node?: NodeId
  axis?: 'x' | 'y' | 'z'
  speed?: number
  boost?: number
  p?: V3
  rot?: V3
  children: ReactNode
}) {
  const ref = useRef<Group>(null)
  useFrame((_, dt) => {
    if (!ref.current || useStore.getState().reducedMotion) return
    const a = node ? live.act[node] ?? 0 : 0
    ref.current.rotation[axis] += dt * speed * (1 + boost * a)
  })
  return (
    <group position={p} rotation={rot}>
      <group ref={ref}>{children}</group>
    </group>
  )
}

/** Fades its meshes toward the ground colour when the component is inactive. */
export function Dimmable({ id, children }: { id: string; children: ReactNode }) {
  const ref = useRef<Group>(null)
  const cur = useRef(-1)
  useFrame(() => {
    const d = live.dim[id] ?? 0
    if (!ref.current || Math.abs(d - cur.current) < 0.004) return
    cur.current = d
    ref.current.traverse((o) => {
      const m = (o as Mesh).material as MeshStandardMaterial | undefined
      if (!m || !m.color || m.userData.dynamic) return
      if (!m.userData.base) m.userData.base = m.color.clone()
      m.color.copy(m.userData.base).lerp(GHOST, d * 0.74)
    })
  })
  return <group ref={ref}>{children}</group>
}

/** Scales its children with the intro's pop-in progress for a component. */
export function Reveal({ k, children }: { k: string; children: ReactNode }) {
  const ref = useRef<Group>(null)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const v = live.reveal[k] ?? 1
    g.visible = v > 0
    g.scale.setScalar(v > 0 ? v : 0.001)
  })
  return <group ref={ref}>{children}</group>
}

/** A selectable, hideable component of the world. */
export function Part({
  node,
  district,
  dim,
  children,
}: {
  node: NodeId
  district: DistrictId
  dim: string
  children: ReactNode
}) {
  const visible = useStore((s) => s.visible[district])
  const select = useStore((s) => s.select)
  const pos = NODES[node].pos
  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    document.body.style.cursor = 'pointer'
  }
  const out = () => {
    document.body.style.cursor = ''
  }
  return (
    <group
      position={pos}
      visible={visible}
      onClick={(e) => {
        if (!visible) return
        e.stopPropagation()
        select(node)
      }}
      onPointerOver={visible ? over : undefined}
      onPointerOut={out}
    >
      <PartCtx.Provider value={district}>
        <Reveal k={revealKey(node)}>
          <Dimmable id={dim}>{children}</Dimmable>
        </Reveal>
      </PartCtx.Provider>
    </group>
  )
}

/** Small caption for a sub-component. Shown only when zoomed in. */
export function Tag({ p, children }: { p: V3; children: ReactNode }) {
  const district = useContext(PartCtx)
  const labels = useStore((s) => s.labels)
  const shown = useStore((s) => (district ? s.visible[district] && !s.hidden[district] : true))
  if (!labels || !shown) return null
  return (
    <Html position={p} center zIndexRange={[8, 0]} style={{ pointerEvents: 'none' }}>
      <div className="tag">{children}</div>
    </Html>
  )
}
