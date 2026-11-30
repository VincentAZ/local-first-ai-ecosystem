import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Line } from '@react-three/drei'
import { BackSide, CapsuleGeometry, Color, CubicBezierCurve3, Object3D, SphereGeometry, Vector3, type InstancedMesh } from 'three'
import type { Line2 } from 'three-stdlib'
import { clock, live, useStore } from '../store'
import { AGENT_ORDER, KIND_COLOR, NODES, anchor, isAgent, revealKey, type Kind, type NodeId } from '../sim/world'

/* ------------------------------------------------------------------ */
/* Routes: one Bézier curve per pair of nodes                          */
/* ------------------------------------------------------------------ */

interface Route {
  key: string
  a: NodeId
  b: NodeId
  curve: CubicBezierCurve3
  points: Vector3[]
  trunk: boolean
}

const keyOf = (a: NodeId, b: NodeId) => (a < b ? `${a}|${b}` : `${b}|${a}`)

function makeCurve(a: NodeId, b: NodeId) {
  const A = new Vector3(...anchor(a))
  const B = new Vector3(...anchor(b))
  const d = A.distanceTo(B)
  const h = Math.min(6.5, 1.1 + d * 0.2)
  const dir = B.clone().sub(A)
  const side = new Vector3(-dir.z, 0, dir.x).normalize().multiplyScalar(Math.min(1.6, d * 0.05))
  const c1 = A.clone().add(dir.clone().multiplyScalar(0.18)).add(side).setY(Math.max(A.y, B.y * 0.4) + h)
  const c2 = A.clone().add(dir.clone().multiplyScalar(0.82)).add(side).setY(Math.max(B.y, A.y * 0.4) + h)
  return new CubicBezierCurve3(A, c1, c2, B)
}

function buildRoutes(): Route[] {
  const pairs: [NodeId, NodeId, boolean][] = [
    ['human', 'orch', true],
    ['orch', 'output', true],
    ['output', 'human', true],
    ['human', 'gateway', false],
    ['gateway', 'cloud', true],
    ['orch', 'vault', false],
    ['orch', 'models', true],
    ['orch', 'runtime', true],
    ['orch', 'gateway', false],
  ]
  for (const a of AGENT_ORDER) {
    pairs.push(['orch', a, true], [a, 'vault', false], [a, 'models', false], [a, 'runtime', false], [a, 'gateway', false])
  }
  for (let i = 0; i < AGENT_ORDER.length; i++)
    for (let j = i + 1; j < AGENT_ORDER.length; j++) pairs.push([AGENT_ORDER[i], AGENT_ORDER[j], false])
  const seen = new Set<string>()
  const out: Route[] = []
  for (const [x, y, trunk] of pairs) {
    const key = keyOf(x, y)
    if (seen.has(key)) continue
    seen.add(key)
    const [a, b] = x < y ? [x, y] : [y, x]
    const curve = makeCurve(a, b)
    out.push({ key, a, b, curve, points: curve.getPoints(44), trunk })
  }
  return out
}

export const ROUTES = buildRoutes()
const ROUTE_MAP = new Map(ROUTES.map((r) => [r.key, r]))

const visibleNode = (n: NodeId, vis: Record<string, boolean>) =>
  vis[isAgent(n) ? 'workforce' : NODES[n].district] && (live.reveal[revealKey(n)] ?? 1) > 0.6

const IDLE = new Color('#a79f8f')
const col = new Color()

/* ------------------------------------------------------------------ */
/* Pathways                                                            */
/* ------------------------------------------------------------------ */

export function Pathways() {
  const refs = useRef<(Line2 | null)[]>([])
  const level = useRef<number[]>(ROUTES.map(() => 0))
  const kinds = useRef<Kind[]>(ROUTES.map(() => 'local'))

  useFrame((_, dt) => {
    const st = useStore.getState()
    const t = clock.t
    const active = new Map<string, Kind>()
    for (const s of st.plan.segs) {
      if (t >= s.t0 && t < s.t1) active.set(keyOf(s.from, s.to), s.kind)
    }
    const k = 1 - Math.exp(-dt * 8)
    ROUTES.forEach((r, i) => {
      const line = refs.current[i]
      if (!line) return
      const kind = active.get(r.key)
      if (kind) kinds.current[i] = kind
      level.current[i] += ((kind ? 1 : 0) - level.current[i]) * k
      const lv = level.current[i]
      const dimA = live.dim[isAgent(r.a) ? r.a : NODES[r.a].district] ?? 0
      const dimB = live.dim[isAgent(r.b) ? r.b : NODES[r.b].district] ?? 0
      const mute = 1 - Math.max(dimA, dimB) * 0.75
      const base = r.trunk ? 0.5 * mute : 0
      const opacity = base + lv * (0.62 - base)
      const show = st.paths && opacity > 0.02 && visibleNode(r.a, st.visible) && visibleNode(r.b, st.visible)
      line.visible = show
      if (!show) return
      const m = line.material
      m.opacity = opacity
      col.set(KIND_COLOR[kinds.current[i]])
      if (kinds.current[i] === 'output') col.set('#8d877b')
      m.color.copy(IDLE).lerp(col, Math.min(1, lv * 1.4))
      m.linewidth = 1.4 + lv * 1.1
    })
  })

  return (
    <group>
      {ROUTES.map((r, i) => (
        <Line
          key={r.key}
          ref={(l) => (refs.current[i] = l as unknown as Line2 | null)}
          points={r.points}
          color="#a79f8f"
          lineWidth={1.4}
          transparent
          opacity={r.trunk ? 0.5 : 0}
          depthWrite={false}
        />
      ))}
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Data packets: instanced capsules that travel along the curves       */
/* ------------------------------------------------------------------ */

const MAX = 480
const PER_SEG = 4
const GAP = 0.13
const dummy = new Object3D()
const pos = new Vector3()
const tan = new Vector3()
const look = new Vector3()

function place(route: Route, forward: boolean, u: number) {
  const x = forward ? u : 1 - u
  route.curve.getPoint(x, pos)
  route.curve.getTangent(x, tan)
  if (!forward) tan.multiplyScalar(-1)
  dummy.position.copy(pos)
  look.copy(pos).add(tan)
  dummy.lookAt(look)
}

const ease = (p: number) => p * p * (3 - 2 * p)

/** Idle heartbeat traffic inside the headquarters, so the world is alive between missions. */
const AMBIENT: [NodeId, NodeId, number][] = [
  ['orch', 'models', 0],
  ['models', 'orch', 2.2],
  ['orch', 'runtime', 1.1],
  ['runtime', 'orch', 3.4],
]

export function Packets() {
  const core = useRef<InstancedMesh>(null)
  const shell = useRef<InstancedMesh>(null)
  const halo = useRef<InstancedMesh>(null)
  const camera = useThree((s) => s.camera)

  const geom = useMemo(() => {
    const g = new CapsuleGeometry(0.17, 0.42, 4, 12)
    g.rotateX(Math.PI / 2) // lie along +Z so lookAt() points the capsule down the curve
    return g
  }, [])
  const haloGeom = useMemo(() => new SphereGeometry(0.5, 16, 12), [])

  useEffect(() => {
    const white = new Color('#ffffff')
    for (const m of [core.current, halo.current]) {
      if (!m) continue
      for (let i = 0; i < MAX; i++) m.setColorAt(i, white)
      m.count = 0
      ;(m.material as { needsUpdate: boolean }).needsUpdate = true
    }
    if (shell.current) shell.current.count = 0
  }, [])

  const colors = useMemo(() => {
    const c = {} as Record<Kind | 'ambient', Color>
    ;(Object.keys(KIND_COLOR) as Kind[]).forEach((k) => (c[k] = new Color(KIND_COLOR[k])))
    c.ambient = new Color('#a9c9b2')
    return c
  }, [])

  useFrame(() => {
    const a = core.current
    const b = shell.current
    const h = halo.current
    if (!a || !b || !h) return
    const st = useStore.getState()
    // Keep packets readable from far away: they grow a little as the camera zooms out.
    const zoomScale = Math.max(0.85, Math.min(2.1, 34 / camera.zoom))
    let n = 0
    const put = (size: number, color: Color) => {
      if (n >= MAX) return
      const scale = size * zoomScale
      dummy.scale.setScalar(scale)
      dummy.updateMatrix()
      a.setMatrixAt(n, dummy.matrix)
      a.setColorAt(n, color)
      dummy.scale.setScalar(scale * 1.3)
      dummy.updateMatrix()
      b.setMatrixAt(n, dummy.matrix)
      dummy.scale.setScalar(size > 0.9 ? scale : 0.001)
      dummy.updateMatrix()
      h.setMatrixAt(n, dummy.matrix)
      h.setColorAt(n, color)
      n++
    }

    if (st.traffic) {
      const t = clock.t
      for (const s of st.plan.segs) {
        if (t < s.t0 || t >= s.t1) continue
        const route = ROUTE_MAP.get(keyOf(s.from, s.to))
        if (!route) continue
        if (!visibleNode(s.from, st.visible) || !visibleNode(s.to, st.visible)) continue
        const forward = route.a === s.from
        const p = (t - s.t0) / (s.t1 - s.t0)
        const count = st.reducedMotion ? 2 : PER_SEG
        const span = 1 + (count - 1) * GAP
        for (let i = 0; i < count; i++) {
          const u = p * span - i * GAP
          if (u <= 0 || u >= 1) continue
          place(route, forward, ease(u))
          put(i === 0 ? 1 : 0.74, colors[s.kind])
        }
      }
      if (!st.reducedMotion && st.visible.hq && st.visible.models) {
        for (const [from, to, off] of AMBIENT) {
          if (to === 'models' || from === 'models') if ((live.dim.models ?? 0) > 0.5) continue
          const route = ROUTE_MAP.get(keyOf(from, to))!
          const u = ((live.time * 0.22 + off * 0.25) % 1 + 1) % 1
          place(route, route.a === from, u)
          put(0.42, colors.ambient)
        }
      }
    }

    a.count = n
    b.count = n
    h.count = n
    a.instanceMatrix.needsUpdate = true
    b.instanceMatrix.needsUpdate = true
    h.instanceMatrix.needsUpdate = true
    if (a.instanceColor) a.instanceColor.needsUpdate = true
    if (h.instanceColor) h.instanceColor.needsUpdate = true
  })

  return (
    <group>
      <instancedMesh ref={halo} args={[haloGeom, undefined, MAX]} frustumCulled={false}>
        <meshBasicMaterial transparent opacity={0.2} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={shell} args={[geom, undefined, MAX]} frustumCulled={false}>
        <meshBasicMaterial color="#1f1d1a" transparent opacity={0.45} side={BackSide} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={core} args={[geom, undefined, MAX]} frustumCulled={false}>
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  )
}
