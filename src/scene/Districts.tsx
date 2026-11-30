import { useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, type Group, type Mesh, type MeshStandardMaterial } from 'three'
import { live, useStore } from '../store'
import { AGENTS, CLOUD_Y, NODES, STATUS_COLOR, type AgentId, type DistrictId } from '../sim/world'
import { B, C, L, PAL, Part, Reveal, S, Spin, Tag, type V3 } from './parts'

/** Non-selectable scenery that hides with a district. */
function Ground({ d, at, children }: { d: DistrictId; at: V3; children: ReactNode }) {
  const visible = useStore((s) => s.visible[d])
  return (
    <group visible={visible} position={at}>
      <Reveal k={d}>{children}</Reveal>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Base, plates and roads                                              */
/* ------------------------------------------------------------------ */

export function BasePlate() {
  return (
    <group>
      {/* a plus-shaped plinth: one arm runs command to gateway, the other vault to workforce */}
      <B p={[1.5, -0.62, 1]} s={[18.6, 0.6, 34.6]} c={PAL.base} r={0.28} rough={0.9} />
      <B p={[0.75, -0.64, 1]} s={[41.1, 0.6, 17.4]} c={PAL.base} r={0.28} rough={0.9} />
      {/* roads */}
      <B p={[0, -0.3, 8.6]} s={[2.4, 0.06, 6]} c={PAL.road} r={0.02} shadow={false} />
      <B p={[-8.6, -0.3, 0]} s={[5, 0.06, 2.4]} c={PAL.road} r={0.02} shadow={false} />
      <B p={[8, -0.3, 0.6]} s={[4, 0.06, 2.4]} c={PAL.road} r={0.02} shadow={false} />
      <B p={[0, -0.3, -8.4]} s={[2.4, 0.06, 4.4]} c={PAL.road} r={0.02} shadow={false} />
      <B p={[5.1, -0.3, 14]} s={[1.4, 0.06, 1.6]} c={PAL.road} r={0.02} shadow={false} />
    </group>
  )
}

const Plate = ({ p, s, c = PAL.plate }: { p: V3; s: V3; c?: string }) => (
  <B p={[p[0], p[1] - s[1] / 2, p[2]]} s={s} c={c} r={0.14} rough={0.85} />
)

/* ------------------------------------------------------------------ */
/* A. Human Command Center                                             */
/* ------------------------------------------------------------------ */

function Operator() {
  const ref = useRef<Group>(null)
  useFrame((_, dt) => {
    if (!ref.current) return
    const goal = live.ownerAway ? 0.001 : 1
    const s = ref.current.scale.x + (goal - ref.current.scale.x) * Math.min(1, dt * 5)
    ref.current.scale.setScalar(s)
  })
  return (
    <group ref={ref} position={[-1.5, 0, 0.9]}>
      <mesh position={[0, 1.02, 0]} castShadow>
        <capsuleGeometry args={[0.27, 0.42, 6, 16]} />
        <meshStandardMaterial color="#3d4c61" roughness={0.7} />
      </mesh>
      <S p={[0, 1.72, 0]} r={0.22} c="#e3bb97" />
    </group>
  )
}

export function CommandCenter() {
  const holdGlow = (col: Color) => {
    col.set('#e8762b')
    return live.holds > 0 ? 0.6 + 0.4 * Math.sin(live.time * 6) : 0.05
  }
  return (
    <Part node="human" district="command" dim="command">
      <Plate p={[-0.2, 0, 0]} s={[10, 0.32, 6.4]} />
      {/* mission control dashboard wall */}
      <B p={[-1.2, 1.55, -2.5]} s={[5.8, 2.7, 0.3]} c={PAL.graphite} />
      <L node="human" p={[-1.2, 1.6, -2.33]} s={[5.3, 2.2, 0.04]} c="#31465e" idle={0.5} gain={0.5} />
      {[-3.2, -2.5, -1.8].map((x, i) => (
        <L key={x} node="orch" p={[x, 1.0 + i * 0.22, -2.29]} s={[0.42, 0.6 + i * 0.44, 0.04]} idle={0.9} gain={1} phase={i} />
      ))}
      <L node="models" p={[-0.2, 2.1, -2.29]} s={[1.5, 0.5, 0.04]} c="#2f9e5b" idle={0.7} />
      <L node="cloud" p={[-0.2, 1.4, -2.29]} s={[1.5, 0.5, 0.04]} c="#2f6fdb" idle={0.25} />
      <L node="gateway" p={[-0.2, 0.84, -2.29]} s={[1.5, 0.32, 0.04]} idle={0.4} />
      <L node="output" p={[1.05, 1.55, -2.29]} s={[0.6, 1.9, 0.04]} c="#f2efe6" idle={0.5} />
      <Tag p={[-1.2, 3.3, -2.5]}>Mission control dashboard</Tag>
      {/* desk, workstation, laptop */}
      <B p={[-1.5, 0.82, -0.25]} s={[3.6, 0.12, 1.3]} c={PAL.wood} />
      <B p={[-3.1, 0.4, -0.25]} s={[0.14, 0.8, 1.1]} c={PAL.stone} />
      <B p={[0.1, 0.4, -0.25]} s={[0.14, 0.8, 1.1]} c={PAL.stone} />
      <B p={[-2, 1.5, -0.6]} s={[1.5, 0.86, 0.08]} c={PAL.ink} />
      <L node="human" p={[-2, 1.5, -0.55]} s={[1.38, 0.74, 0.02]} c="#d9a21b" idle={0.3} gain={1.2} />
      <B p={[-2, 1.0, -0.6]} s={[0.12, 0.3, 0.08]} c={PAL.ink} />
      <B p={[-0.55, 0.9, -0.1]} s={[0.74, 0.04, 0.5]} c={PAL.steel} />
      <B p={[-0.55, 1.13, -0.36]} s={[0.74, 0.48, 0.03]} c={PAL.steel} rot={[-0.25, 0, 0]} />
      <Tag p={[-2, 2.2, -0.6]}>Workstation</Tag>
      {/* chair and operator */}
      <B p={[-1.5, 0.48, 0.95]} s={[0.7, 0.12, 0.7]} c={PAL.stone} />
      <C p={[-1.5, 0.24, 0.95]} r={0.08} h={0.44} c={PAL.mid} />
      <Operator />
      {/* smartphone */}
      <B p={[0.9, 0.5, 0.7]} s={[0.5, 1.0, 0.5]} c={PAL.cream} />
      <B p={[0.9, 1.24, 0.7]} s={[0.26, 0.48, 0.05]} c={PAL.ink} rot={[-0.35, 0.3, 0]} />
      <L node="human" p={[0.905, 1.245, 0.725]} s={[0.21, 0.4, 0.02]} rot={[-0.35, 0.3, 0]} drive={holdGlow} />
      <Tag p={[0.9, 1.85, 0.7]}>Smartphone</Tag>
      {/* task submission terminal */}
      <B p={[2.5, 0.65, -1.2]} s={[0.9, 1.3, 0.7]} c={PAL.white} />
      <L node="human" p={[2.5, 1.36, -1.1]} s={[0.74, 0.04, 0.5]} c="#d9a21b" idle={0.5} gain={1.6} rot={[0.3, 0, 0]} />
      <Tag p={[2.5, 1.95, -1.2]}>Task terminal</Tag>
      {/* notification center */}
      <C p={[3.7, 0.9, 0.2]} r={0.07} h={1.8} c={PAL.mid} />
      <L node="human" p={[3.7, 1.95, 0.2]} s={[0.26, 0, 0]} shape="sphere" drive={holdGlow} />
      <Tag p={[3.7, 2.5, 0.2]}>Notifications</Tag>
      {/* approval interface */}
      <C p={[2.2, 0.38, 1.6]} r={0.5} h={0.76} c={PAL.white} />
      <L
        node="human"
        p={[2.2, 0.82, 1.6]}
        s={[0.32, 0.14, 0]}
        shape="cyl"
        drive={(col) => {
          col.set(live.holds > 0 ? '#e8762b' : '#d9a21b')
          return live.holds > 0 ? 0.7 + 0.3 * Math.sin(live.time * 6) : 0.18
        }}
      />
      <Tag p={[2.2, 1.4, 1.6]}>Approval</Tag>
    </Part>
  )
}

function Docs() {
  const refs = useRef<(Mesh | null)[]>([])
  useFrame((_, dt) => {
    refs.current.forEach((m, i) => {
      if (!m) return
      const goal = i < Math.min(6, live.delivered) ? 1 : 0.001
      const s = m.scale.x + (goal - m.scale.x) * Math.min(1, dt * 6)
      m.scale.setScalar(s)
    })
  })
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={i}
          ref={(m) => (refs.current[i] = m)}
          position={[(i % 2) * 0.16 - 0.08, 0.36 + i * 0.1, ((i * 7) % 3) * 0.08 - 0.08]}
          rotation={[0, (i * 0.37) % 0.5, 0]}
          castShadow
        >
          <boxGeometry args={[1.1, 0.08, 1.5]} />
          <meshStandardMaterial color="#fffdf8" roughness={0.5} />
        </mesh>
      ))}
    </>
  )
}

export function OutputDock() {
  return (
    <Part node="output" district="output" dim="output">
      <Plate p={[0, 0, 0]} s={[4.4, 0.32, 4.4]} />
      <B p={[0, 0.14, 0]} s={[2.6, 0.28, 2.6]} c={PAL.cream} />
      <B p={[0, 0.3, 0]} s={[2.2, 0.06, 2.2]} c={PAL.white} />
      <L node="output" p={[0, 0.29, 0]} s={[2.4, 0.02, 2.4]} c="#ffffff" idle={0.1} gain={1.2} />
      <B p={[-1.5, 0.8, -1.5]} s={[0.22, 1.6, 0.22]} c={PAL.stone} />
      <B p={[1.5, 0.8, -1.5]} s={[0.22, 1.6, 0.22]} c={PAL.stone} />
      <B p={[0, 1.66, -1.5]} s={[3.3, 0.22, 0.3]} c={PAL.white} />
      <L node="output" p={[0, 1.66, -1.34]} s={[2.6, 0.08, 0.02]} c="#ffffff" idle={0.3} />
      <Docs />
    </Part>
  )
}

/* ------------------------------------------------------------------ */
/* B. Local AI Headquarters                                            */
/* ------------------------------------------------------------------ */

function MonitorBars() {
  const refs = useRef<(Mesh | null)[]>([])
  useFrame(() => {
    refs.current.forEach((m, i) => {
      if (!m) return
      const a = (live.act.models ?? 0) * 0.6 + (live.act.runtime ?? 0) * 0.4 + (live.act.orch ?? 0) * 0.3
      const h = 0.2 + Math.min(1, a) * (0.5 + 0.4 * Math.sin(live.time * (2 + i) + i)) + 0.12 * Math.sin(live.time * 1.3 + i * 2)
      m.scale.y = Math.max(0.12, h)
      m.position.y = 0.95 + (m.scale.y * 0.8) / 2
    })
  })
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} ref={(m) => (refs.current[i] = m)} position={[0.26, 1, -0.45 + i * 0.3]}>
          <boxGeometry args={[0.05, 0.8, 0.18]} />
          <meshStandardMaterial color="#2f9e5b" emissive="#2f9e5b" emissiveIntensity={0.9} userData={{ dynamic: true }} />
        </mesh>
      ))}
    </>
  )
}

export function Headquarters() {
  return (
    <>
      <Part node="orch" district="hq" dim="hq">
        <Plate p={[0, 0, 0]} s={[13.4, 0.5, 13]} c="#f7f4ed" />
        {/* orchestrator core */}
        <C p={[0, 0.16, 0]} r={2.7} h={0.32} seg={6} c={PAL.cream} />
        <C p={[0, 0.46, 0]} r={2.1} h={0.28} seg={6} c={PAL.white} />
        <C p={[0, 1.9, 0]} r={1.25} h={2.6} seg={6} c={PAL.white} rough={0.45} />
        <C p={[0, 3.32, 0]} r={1.42} h={0.24} seg={6} c={PAL.cream} />
        {[1.0, 1.85, 2.7].map((y, i) => (
          <L key={y} node="orch" p={[0, y, 0]} s={[1.3, 0.055, 0]} rot={[Math.PI / 2, 0, 0]} shape="torus" idle={0.8} gain={2} phase={i * 1.4} />
        ))}
        <Spin node="orch" p={[0, 3.85, 0]} rot={[0.35, 0, 0.2]} speed={0.5} boost={3}>
          <L node="orch" s={[1.75, 0.06, 0]} rot={[Math.PI / 2, 0, 0]} shape="torus" idle={0.8} gain={1.6} />
        </Spin>
        <Spin node="orch" p={[0, 4.0, 0]} speed={0.8} boost={3}>
          <L node="orch" s={[0.46, 0, 0]} shape="octa" idle={1.2} gain={2.2} />
        </Spin>
        <Tag p={[0, 0.9, 2.9]}>Local orchestrator</Tag>

        {/* GPU infrastructure */}
        <group position={[-3.9, 0, -3.6]}>
          <B p={[0, 0.16, 0]} s={[2.8, 0.32, 2.8]} c={PAL.stone} />
          {[-0.9, -0.3, 0.3, 0.9].map((x, i) => (
            <group key={x} position={[x, 0, 0]}>
              <B p={[0, 1.2, 0]} s={[0.36, 1.8, 2.2]} c={PAL.graphite} rough={0.4} metal={0.3} />
              <L node="models" p={[0, 1.2, 1.11]} s={[0.1, 1.4, 0.03]} c="#2f9e5b" idle={0.5} gain={2} phase={i * 1.7} />
              <L node="runtime" p={[0, 2.11, 0]} s={[0.12, 0.03, 1.8]} c="#2f9e5b" idle={0.3} gain={2} phase={i} />
            </group>
          ))}
          <Tag p={[0, 2.7, 0]}>GPU cluster</Tag>
        </group>

        {/* CPU with fan */}
        <group position={[0, 0, -4.8]}>
          <B p={[0, 0.3, 0]} s={[2, 0.6, 2]} c={PAL.steel} metal={0.35} rough={0.4} />
          {[-0.6, -0.3, 0, 0.3, 0.6].map((x) => (
            <B key={x} p={[x, 0.78, 0]} s={[0.1, 0.36, 1.7]} c={PAL.mid} r={0.02} />
          ))}
          <Spin node="models" p={[0, 1.04, 0]} speed={2.5} boost={4}>
            {[0, 1, 2, 3].map((i) => (
              <B key={i} p={[0, 0, 0]} s={[1.5, 0.04, 0.24]} c={PAL.white} rot={[0.25, (i * Math.PI) / 4, 0]} r={0.01} shadow={false} />
            ))}
          </Spin>
          <Tag p={[0, 1.6, 0]}>CPU</Tag>
        </group>

        {/* scheduler */}
        <group position={[4.7, 0, 4.2]}>
          <B p={[0, 0.5, 0]} s={[0.4, 1, 0.4]} c={PAL.stone} />
          <C p={[0, 1.7, 0]} r={0.9} h={0.24} rot={[Math.PI / 2, 0, 0]} c={PAL.white} />
          <C p={[0, 1.7, 0.13]} r={0.76} h={0.02} rot={[Math.PI / 2, 0, 0]} c={PAL.cream} />
          <Spin node="orch" axis="z" p={[0, 1.7, 0.16]} speed={-0.8} boost={2}>
            <B p={[0, 0.28, 0]} s={[0.07, 0.6, 0.04]} c={PAL.ink} r={0.01} shadow={false} />
          </Spin>
          <L node="orch" p={[0, 1.7, 0.17]} s={[0.08, 0, 0]} shape="sphere" c="#d9a21b" idle={0.8} />
          <Tag p={[0, 2.95, 0]}>Scheduler</Tag>
        </group>

        {/* workflow engine */}
        <group position={[2.3, 0, 4.9]}>
          <B p={[0, 0.2, 0]} s={[2.2, 0.4, 1.4]} c={PAL.stone} />
          <Spin node="orch" p={[-0.5, 0.56, 0]} speed={1} boost={3}>
            <C r={0.52} h={0.2} seg={8} c={PAL.steel} metal={0.3} />
          </Spin>
          <Spin node="orch" p={[0.38, 0.56, 0.1]} speed={-1.4} boost={3}>
            <C r={0.38} h={0.2} seg={8} c={PAL.wood} />
          </Spin>
          <Spin node="orch" p={[0.3, 0.8, -0.36]} speed={2} boost={3}>
            <C r={0.24} h={0.16} seg={8} c={PAL.white} />
          </Spin>
          <Tag p={[0, 1.5, 0]}>Workflow engine</Tag>
        </group>

        {/* working memory */}
        <group position={[-5.2, 0, 0.4]}>
          <B p={[0, 0.14, 0]} s={[1.9, 0.28, 1.9]} c={PAL.stone} />
          {[-0.5, 0, 0.5].map((x, i) =>
            [-0.5, 0, 0.5].map((z, j) => (
              <L key={`${x}${z}`} node="orch" p={[x, 0.5, z]} s={[0.34, 0.34, 0.34]} idle={0.5} gain={2.2} phase={i * 2.1 + j * 3.3} />
            )),
          )}
          <Tag p={[0, 1.25, 0]}>Working memory</Tag>
        </group>

        {/* system monitoring */}
        <group position={[5.5, 0, 0.2]}>
          <B p={[0, 0.5, 0]} s={[0.4, 1, 1.6]} c={PAL.white} />
          <B p={[0, 1.4, 0]} s={[0.3, 1.1, 1.7]} c={PAL.ink} />
          <MonitorBars />
          <Tag p={[0, 2.4, 0]}>System monitoring</Tag>
        </group>
      </Part>

      <Part node="runtime" district="hq" dim="hq">
        <B p={[0, 0.16, 0]} s={[3, 0.32, 2.6]} c={PAL.stone} />
        <B p={[0, 1.05, -0.2]} s={[2.4, 1.5, 1.5]} c={PAL.graphite} rough={0.45} />
        <L node="runtime" p={[0, 1.1, 0.57]} s={[2.1, 1.1, 0.03]} c="#16311f" idle={0.6} gain={0.4} />
        {[0, 1, 2, 3].map((i) => (
          <L key={i} node="runtime" p={[-0.5 + (i % 2) * 0.24, 1.45 - i * 0.22, 0.6]} s={[0.7 + ((i * 5) % 3) * 0.3, 0.07, 0.02]} c="#2f9e5b" idle={0.8} gain={2} phase={i * 2} />
        ))}
        <B p={[0, 0.4, 0.95]} s={[1.4, 0.08, 0.5]} c={PAL.steel} rot={[0.2, 0, 0]} />
        <Tag p={[0, 2.4, 0]}>Code execution</Tag>
      </Part>

      <Part node="models" district="models" dim="models">
        <B p={[0, 0.16, 0]} s={[3.2, 0.32, 3.2]} c={PAL.stone} />
        {(
          [
            [-0.7, 2.8, -0.5, 1.15],
            [0.75, 2.0, -0.6, 0.95],
            [0.3, 1.3, 0.8, 0.8],
          ] as const
        ).map(([x, h, z, w], i) => (
          <group key={i} position={[x, 0.32, z]}>
            <B p={[0, h / 2, 0]} s={[w, h, w]} c={PAL.white} rough={0.35} r={0.14} />
            {Array.from({ length: Math.floor(h / 0.5) }).map((_, k) => (
              <L key={k} node="models" dim="models" p={[0, 0.4 + k * 0.5, w / 2 + 0.005]} s={[w * 0.62, 0.09, 0.02]} c="#2f9e5b" idle={0.6} gain={2.2} phase={i * 2 + k * 1.3} />
            ))}
            {Array.from({ length: Math.floor(h / 0.5) }).map((_, k) => (
              <L key={`x${k}`} node="models" dim="models" p={[w / 2 + 0.005, 0.4 + k * 0.5, 0]} s={[0.02, 0.09, w * 0.62]} c="#2f9e5b" idle={0.6} gain={2.2} phase={i * 2 + k * 1.3 + 1} />
            ))}
          </group>
        ))}
        <Tag p={[-0.7, 3.5, -0.5]}>Language model</Tag>
        <Tag p={[0.3, 2.0, 0.8]}>Embedding model</Tag>
      </Part>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* C. Private Knowledge Vault                                          */
/* ------------------------------------------------------------------ */

const DbStack = ({ p, n = 3, c = '#0f9aa0' }: { p: V3; n?: number; c?: string }) => (
  <group position={p}>
    {Array.from({ length: n }).map((_, i) => (
      <group key={i} position={[0, 0.3 + i * 0.52, 0]}>
        <C r={0.62} h={0.42} c={PAL.white} rough={0.4} />
        <L node="vault" dim="vault" p={[0, 0, 0]} s={[0.635, 0.07, 0]} shape="cyl" c={c} idle={0.5} gain={1.8} phase={i * 2} />
      </group>
    ))}
  </group>
)

export function Vault() {
  return (
    <Part node="vault" district="vault" dim="vault">
      <Plate p={[0, 0, 0]} s={[8.4, 0.32, 9.6]} />
      <B p={[0, 0.1, 0]} s={[7.2, 0.2, 8.4]} c="#e4eeec" />
      {/* databases */}
      <DbStack p={[-2.2, 0.2, -2.6]} n={4} />
      <DbStack p={[-0.7, 0.2, -2.9]} n={3} />
      <DbStack p={[-2.4, 0.2, -1.0]} n={2} />
      <Tag p={[-1.7, 2.9, -2.6]}>Private databases</Tag>
      {/* vector database lattice */}
      <group position={[2.0, 0.2, -2.5]}>
        <B p={[0, 0.12, 0]} s={[1.9, 0.24, 1.9]} c={PAL.stone} />
        {[-0.5, 0, 0.5].flatMap((x, i) =>
          [0.6, 1.1, 1.6].flatMap((y, j) =>
            [-0.5, 0, 0.5].map((z, k) =>
              (i + j + k) % 2 === 0 ? (
                <L key={`${i}${j}${k}`} node="vault" dim="vault" p={[x, y, z]} s={[0.12, 0, 0]} shape="sphere" c="#0f9aa0" idle={0.7} gain={2.4} phase={i + j * 2 + k * 3} />
              ) : null,
            ),
          ),
        )}
        <Tag p={[0, 2.3, 0]}>Vector database</Tag>
      </group>
      {/* long-term memory */}
      <group position={[2.3, 0.2, 0.3]}>
        <B p={[0, 0.9, 0]} s={[1.5, 1.8, 1.3]} c={PAL.white} />
        {[0.4, 0.9, 1.4].map((y, i) => (
          <L key={y} node="vault" dim="vault" p={[0, y, 0.66]} s={[1.1, 0.12, 0.02]} c="#0f9aa0" idle={0.5} gain={2} phase={i} />
        ))}
        <Tag p={[0, 2.25, 0]}>Long-term memory</Tag>
      </group>
      {/* financial records: a safe */}
      <group position={[-2.2, 0.2, 1.4]}>
        <B p={[0, 0.8, 0]} s={[1.7, 1.6, 1.4]} c={PAL.steel} metal={0.4} rough={0.4} />
        <C p={[0, 0.85, 0.72]} r={0.46} h={0.08} rot={[Math.PI / 2, 0, 0]} c={PAL.graphite} metal={0.5} />
        <C p={[0, 0.85, 0.78]} r={0.12} h={0.1} rot={[Math.PI / 2, 0, 0]} c={PAL.wood} />
        <Tag p={[0, 2.05, 0]}>Financial records</Tag>
      </group>
      {/* documents and business knowledge: filing cabinets */}
      <group position={[0.1, 0.2, 2.9]}>
        {[-0.85, 0, 0.85].map((x, i) => (
          <group key={x} position={[x, 0, 0]}>
            <B p={[0, 0.7 + i * 0.08, 0]} s={[0.76, 1.4 + i * 0.16, 0.9]} c={i === 1 ? PAL.cream : PAL.white} />
            {[0.35, 0.75, 1.15].map((y) => (
              <B key={y} p={[0, y, 0.46]} s={[0.36, 0.06, 0.03]} c={PAL.mid} r={0.01} shadow={false} />
            ))}
          </group>
        ))}
        <Tag p={[0, 2.1, 0]}>Documents and business knowledge</Tag>
      </group>
      {/* local file system */}
      <group position={[-0.2, 0.2, 0]}>
        {[0, 1, 2, 3].map((i) => (
          <B key={i} p={[(i % 2) * 0.5 - 0.25, 0.14 + i * 0.2, Math.floor(i / 2) * 0.3 - 0.15]} s={[0.9, 0.16, 0.7]} c={['#f6e7c4', '#fbf9f5', '#dcebe9', '#fbf9f5'][i]} rot={[0, i * 0.2, 0]} />
        ))}
        <Tag p={[0, 1.3, 0]}>Local file system</Tag>
      </group>
      {/* encrypted backups */}
      <group position={[2.4, 0.2, 3.0]}>
        <B p={[-0.4, 0.4, 0]} s={[0.6, 0.8, 0.9]} c={PAL.graphite} />
        <B p={[0.4, 0.4, 0]} s={[0.6, 0.8, 0.9]} c={PAL.graphite} />
        <L node="vault" dim="vault" p={[-0.4, 0.55, 0.46]} s={[0.08, 0, 0]} shape="sphere" c="#0f9aa0" idle={1} />
        <L node="vault" dim="vault" p={[0.4, 0.55, 0.46]} s={[0.08, 0, 0]} shape="sphere" c="#0f9aa0" idle={1} phase={2} />
        <Tag p={[0, 1.3, 0]}>Encrypted backups</Tag>
      </group>
      {/* protective enclosure */}
      <mesh position={[0, 1.95, 0]}>
        <boxGeometry args={[7.2, 3.5, 8.4]} />
        <meshPhysicalMaterial color="#bfe6e6" transparent opacity={0.14} roughness={0.05} depthWrite={false} userData={{ dynamic: true }} />
      </mesh>
      {(
        [
          [-3.6, -4.2],
          [3.6, -4.2],
          [-3.6, 4.2],
          [3.6, 4.2],
        ] as const
      ).map(([x, z]) => (
        <B key={`${x}${z}`} p={[x, 1.95, z]} s={[0.14, 3.5, 0.14]} c="#9fcfd0" r={0.04} />
      ))}
      <B p={[0, 3.72, -4.2]} s={[7.34, 0.14, 0.14]} c="#9fcfd0" r={0.04} />
      <B p={[0, 3.72, 4.2]} s={[7.34, 0.14, 0.14]} c="#9fcfd0" r={0.04} />
      <B p={[-3.6, 3.72, 0]} s={[0.14, 0.14, 8.54]} c="#9fcfd0" r={0.04} />
      <B p={[3.6, 3.72, 0]} s={[0.14, 0.14, 8.54]} c="#9fcfd0" r={0.04} />
      <Spin node="vault" p={[0, 4.5, 0]} speed={0.4} boost={3}>
        <L node="vault" dim="vault" s={[0.7, 0.07, 0]} rot={[Math.PI / 2, 0, 0]} shape="torus" c="#0f9aa0" idle={0.8} gain={2} />
        <L node="vault" dim="vault" s={[0.2, 0, 0]} shape="octa" c="#0f9aa0" idle={1} gain={2} />
      </Spin>
    </Part>
  )
}

/* ------------------------------------------------------------------ */
/* D. Autonomous AI Workforce                                          */
/* ------------------------------------------------------------------ */

function Beacon({ id, y }: { id: AgentId; y: number }) {
  const mat = useRef<MeshStandardMaterial>(null)
  const col = useRef(new Color())
  useFrame(() => {
    if (!mat.current) return
    const st = live.status[id]
    col.current.set(STATUS_COLOR[st])
    mat.current.color.lerp(col.current, 0.2)
    mat.current.emissive.copy(mat.current.color)
    const busy = st !== 'idle' && st !== 'scheduled'
    mat.current.emissiveIntensity = (busy ? 1.1 + 0.5 * Math.sin(live.time * 6) : 0.25) * (1 - (live.dim[id] ?? 0) * 0.8)
  })
  return (
    <>
      <C p={[1.15, y / 2 + 0.3, -1.15]} r={0.05} h={y} c={PAL.mid} />
      <mesh position={[1.15, y + 0.42, -1.15]}>
        <sphereGeometry args={[0.2, 20, 16]} />
        <meshStandardMaterial ref={mat} roughness={0.3} userData={{ dynamic: true }} />
      </mesh>
    </>
  )
}

function AgentPad({ id, children, beacon = 2.4 }: { id: AgentId; children: ReactNode; beacon?: number }) {
  const color = AGENTS[id].color
  return (
    <Part node={id} district="workforce" dim={id}>
      <B p={[0, 0.1, 0]} s={[3.5, 0.2, 3.5]} c={PAL.white} />
      <B p={[0, 0.22, 0]} s={[3.1, 0.06, 3.1]} c={color} rough={0.7} />
      <B p={[0, 0.26, 0]} s={[2.8, 0.06, 2.8]} c={PAL.cream} />
      {children}
      <Beacon id={id} y={beacon} />
    </Part>
  )
}

function Financial() {
  const c = AGENTS.fin.color
  return (
    <AgentPad id="fin">
      <B p={[0, 0.46, 0]} s={[2.3, 0.34, 2]} c={PAL.white} />
      <B p={[0, 1.2, -0.2]} s={[1.9, 1.2, 1.3]} c={PAL.cream} />
      {[-0.75, -0.25, 0.25, 0.75].map((x) => (
        <C key={x} p={[x, 1.2, 0.62]} r={0.11} h={1.2} c={PAL.white} />
      ))}
      <B p={[0, 1.92, 0.1]} s={[2.2, 0.2, 1.9]} c={PAL.white} />
      <C p={[0, 2.22, 0.1]} r={1.0} h={1.9} seg={3} rot={[Math.PI / 2, 0, 0]} c={c} rough={0.7} />
      {[0, 1, 2].map((i) => (
        <L key={i} node="fin" dim="fin" p={[-0.35 + i * 0.35, 1.0 + i * 0.16, 0.48]} s={[0.2, 0.5 + i * 0.32, 0.06]} c="#2f9e5b" idle={0.5} gain={2} phase={i} />
      ))}
    </AgentPad>
  )
}

function Research() {
  const c = AGENTS.res.color
  return (
    <AgentPad id="res" beacon={2.6}>
      <C p={[0, 0.9, 0]} r={1.05} h={1.3} c={PAL.white} />
      <L node="res" dim="res" p={[0, 1.2, 0]} s={[1.065, 0.1, 0]} shape="cyl" idle={0.6} gain={2} />
      <mesh position={[0, 1.55, 0]} castShadow>
        <sphereGeometry args={[1.0, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={c} roughness={0.5} />
      </mesh>
      <Spin node="res" p={[0, 2.1, 0]} speed={0.4} boost={3}>
        <C p={[0.25, 0.5, 0.25]} r={0.2} r2={0.26} h={1.3} rot={[0.5, 0, -0.6]} c={PAL.white} />
        <L node="res" dim="res" p={[0.62, 1.03, 0.47]} s={[0.2, 0, 0]} shape="sphere" idle={0.8} gain={2} />
      </Spin>
    </AgentPad>
  )
}

function Business() {
  const c = AGENTS.biz.color
  return (
    <AgentPad id="biz" beacon={3.2}>
      <B p={[0, 0.85, 0]} s={[2.1, 1.1, 2.1]} c={PAL.white} />
      <B p={[0.15, 1.85, -0.15]} s={[1.6, 0.9, 1.6]} c={PAL.cream} />
      <B p={[0.3, 2.7, -0.3]} s={[1.1, 0.8, 1.1]} c={c} rough={0.7} />
      {[0.7, 1.0].map((y, i) => (
        <L key={y} node="biz" dim="biz" p={[0, y, 1.06]} s={[1.7, 0.12, 0.02]} idle={0.6} gain={2} phase={i} />
      ))}
      {[1.7, 2.0].map((y, i) => (
        <L key={y} node="biz" dim="biz" p={[0.96, y, -0.15]} s={[0.02, 0.12, 1.2]} idle={0.6} gain={2} phase={i + 2} />
      ))}
      <L node="biz" dim="biz" p={[0.15, 1.85, 0.66]} s={[1.2, 0.12, 0.02]} idle={0.6} gain={2} phase={4} />
    </AgentPad>
  )
}

function Executive() {
  const c = AGENTS.exe.color
  return (
    <AgentPad id="exe" beacon={3.0}>
      <B p={[-0.3, 0.7, 0.2]} s={[1.9, 0.8, 1.6]} c={PAL.white} />
      <B p={[0.5, 1.7, -0.4]} s={[0.95, 2.8, 0.95]} c={PAL.cream} />
      <C p={[0.5, 2.5, 0.09]} r={0.36} h={0.06} rot={[Math.PI / 2, 0, 0]} c={PAL.white} />
      <Spin node="exe" axis="z" p={[0.5, 2.5, 0.13]} speed={-0.7} boost={4}>
        <B p={[0, 0.13, 0]} s={[0.05, 0.28, 0.03]} c={PAL.ink} r={0.01} shadow={false} />
      </Spin>
      <C p={[0.5, 3.3, -0.4]} r={0.72} h={0.5} seg={4} rot={[0, Math.PI / 4, 0]} r2={0.05} c={c} rough={0.7} />
      {[0, 1, 2].map((i) => (
        <L key={i} node="exe" dim="exe" p={[-0.85 + i * 0.5, 0.75, 1.01]} s={[0.36, 0.36, 0.02]} idle={0.6} gain={2} phase={i * 1.5} />
      ))}
    </AgentPad>
  )
}

function Developer() {
  const c = AGENTS.dev.color
  return (
    <AgentPad id="dev" beacon={2.8}>
      <B p={[-0.3, 0.9, 0]} s={[1.7, 1.2, 2.1]} c={PAL.graphite} rough={0.5} />
      <B p={[0.75, 0.65, 0.25]} s={[0.9, 0.7, 1.5]} c={PAL.white} />
      <B p={[-0.3, 1.62, 0]} s={[1.9, 0.16, 2.3]} c={c} rot={[0, 0, 0.12]} rough={0.7} />
      <L node="dev" dim="dev" p={[-0.3, 0.95, 1.06]} s={[1.3, 0.8, 0.02]} c="#1a2140" idle={0.7} gain={0.3} />
      {[0, 1, 2].map((i) => (
        <L key={i} node="dev" dim="dev" p={[-0.55 + (i % 2) * 0.2, 1.15 - i * 0.2, 1.08]} s={[0.5 + ((i * 2) % 3) * 0.2, 0.07, 0.02]} idle={0.9} gain={2} phase={i * 2} />
      ))}
      <Spin node="dev" p={[0.75, 1.0, 0.25]} speed={0.6} boost={4}>
        <C p={[0, 0.25, 0]} r={0.09} h={0.5} c={PAL.mid} />
        <B p={[0.3, 0.5, 0]} s={[0.7, 0.1, 0.1]} c={PAL.wood} />
        <L node="dev" dim="dev" p={[0.65, 0.42, 0]} s={[0.09, 0, 0]} shape="sphere" idle={0.8} gain={2} />
      </Spin>
    </AgentPad>
  )
}

function Knowledge() {
  const c = AGENTS.kno.color
  const spines = [1.2, 1.5, 1.0, 1.7, 1.3, 1.55, 1.1]
  const tones = [PAL.white, c, PAL.cream, PAL.white, '#d9c8e3', PAL.cream, c]
  return (
    <AgentPad id="kno" beacon={2.6}>
      <B p={[0, 0.5, 0]} s={[2.5, 0.4, 1.7]} c={PAL.white} />
      {spines.map((h, i) => (
        <B key={i} p={[-0.96 + i * 0.32, 0.7 + h / 2, -0.1]} s={[0.26, h, 1.2]} c={tones[i]} r={0.05} rough={0.7} />
      ))}
      <B p={[0, 2.5, -0.1]} s={[2.6, 0.14, 1.5]} c={PAL.white} />
      <B p={[-1.22, 1.5, -0.1]} s={[0.12, 2.0, 1.5]} c={PAL.white} />
      <B p={[1.22, 1.5, -0.1]} s={[0.12, 2.0, 1.5]} c={PAL.white} />
      {spines.map((h, i) => (
        <L key={i} node="kno" dim="kno" p={[-0.96 + i * 0.32, 0.86, 0.51]} s={[0.16, 0.08, 0.02]} idle={0.6} gain={2.2} phase={i * 1.1} />
      ))}
    </AgentPad>
  )
}

export function Workforce() {
  return (
    <>
      <Ground d="workforce" at={[14.8, 0, 1]}>
        <Plate p={[0, 0, 0]} s={[10.8, 0.32, 15.2]} />
      </Ground>
      <Financial />
      <Research />
      <Business />
      <Executive />
      <Developer />
      <Knowledge />
    </>
  )
}

/* ------------------------------------------------------------------ */
/* E. Privacy and Cloud Gateway                                        */
/* ------------------------------------------------------------------ */

function Barrier() {
  const ref = useRef<Group>(null)
  useFrame((_, dt) => {
    if (!ref.current) return
    const goal = live.gate === 'pass' ? -1.25 : 0
    ref.current.rotation.z += (goal - ref.current.rotation.z) * Math.min(1, dt * 6)
  })
  return (
    <group ref={ref} position={[-2.05, 1.0, 0.95]}>
      <B p={[1.9, 0, 0]} s={[3.8, 0.14, 0.14]} c="#f4efe6" r={0.04} />
      <B p={[1.0, 0, 0.001]} s={[0.5, 0.15, 0.15]} c="#d43d3d" r={0.04} shadow={false} />
      <B p={[2.4, 0, 0.001]} s={[0.5, 0.15, 0.15]} c="#d43d3d" r={0.04} shadow={false} />
    </group>
  )
}

function HeldPacket() {
  const ref = useRef<Group>(null)
  useFrame((_, dt) => {
    if (!ref.current) return
    const goal = live.holds > 0 ? 1 : 0.001
    const s = ref.current.scale.x + (goal - ref.current.scale.x) * Math.min(1, dt * 8)
    ref.current.scale.setScalar(s)
    ref.current.position.y = 1.5 + 0.12 * Math.sin(live.time * 3)
    ref.current.rotation.y += dt * 1.5
  })
  return (
    <group ref={ref} position={[0, 1.5, 0.4]}>
      <mesh>
        <octahedronGeometry args={[0.34, 0]} />
        <meshStandardMaterial color="#e8762b" emissive="#e8762b" emissiveIntensity={1.6} userData={{ dynamic: true }} />
      </mesh>
    </group>
  )
}

export function Gateway() {
  const sig = (which: 'pass' | 'hold' | 'block', hex: string) => (col: Color) => {
    col.set(hex)
    return live.gate === which ? 0.8 + 0.2 * Math.sin(live.time * 8) : 0.04
  }
  const scan = (col: Color) => {
    const g = live.gate
    col.set(g === 'block' ? '#d43d3d' : g === 'hold' ? '#e8762b' : g === 'pass' ? '#2f9e5b' : '#2f6fdb')
    return g === 'idle' ? 0.12 : 0.9
  }
  return (
    <Part node="gateway" district="gateway" dim="gateway">
      <Plate p={[0, 0, 0]} s={[9.6, 0.32, 5.4]} />
      <B p={[-2.7, 1.45, 0]} s={[1.0, 2.9, 1.6]} c={PAL.white} />
      <B p={[2.7, 1.45, 0]} s={[1.0, 2.9, 1.6]} c={PAL.white} />
      <B p={[0, 3.1, 0]} s={[6.6, 0.6, 1.7]} c={PAL.cream} />
      <B p={[0, 0.06, 0]} s={[4.4, 0.12, 1.5]} c={PAL.stone} />
      {/* scanner ring */}
      <Spin node="gateway" axis="z" p={[0, 1.55, 0]} speed={0.5} boost={5}>
        <L node="gateway" dim="gateway" s={[1.22, 0.07, 0]} shape="torus" drive={scan} />
        {[0, 1, 2, 3].map((i) => (
          <L key={i} node="gateway" dim="gateway" p={[Math.cos((i * Math.PI) / 2) * 1.22, Math.sin((i * Math.PI) / 2) * 1.22, 0]} s={[0.1, 0, 0]} shape="sphere" drive={scan} />
        ))}
      </Spin>
      {/* signals: pass, hold, block */}
      <L node="gateway" dim="gateway" p={[-0.8, 3.1, 0.87]} s={[0.2, 0, 0]} shape="sphere" drive={sig('pass', '#2f9e5b')} />
      <L node="gateway" dim="gateway" p={[0, 3.1, 0.87]} s={[0.2, 0, 0]} shape="sphere" drive={sig('hold', '#e8762b')} />
      <L node="gateway" dim="gateway" p={[0.8, 3.1, 0.87]} s={[0.2, 0, 0]} shape="sphere" drive={sig('block', '#d43d3d')} />
      <Barrier />
      <HeldPacket />
      {/* data classification bins */}
      <group position={[-3.9, 0, 1.6]}>
        {(['#2f9e5b', '#d9a21b', '#d43d3d'] as const).map((c, i) => (
          <B key={c} p={[i * 0.6 - 0.6, 0.3, 0]} s={[0.5, 0.6, 0.7]} c={c} rough={0.7} />
        ))}
        <Tag p={[0, 1.05, 0]}>Data classification</Tag>
      </group>
      {/* audit log */}
      <group position={[3.9, 0, 1.6]}>
        <B p={[0, 0.5, 0]} s={[1.3, 1, 0.9]} c={PAL.graphite} />
        {[0.25, 0.5, 0.75].map((y, i) => (
          <L key={y} node="gateway" dim="gateway" p={[0, y, 0.46]} s={[1.0, 0.08, 0.02]} c="#f2efe6" idle={0.5} gain={1.5} phase={i * 2} />
        ))}
        <Tag p={[0, 1.5, 0]}>Audit log</Tag>
      </group>
      <Tag p={[-2.7, 3.9, 0]}>Privacy filter</Tag>
      <Tag p={[2.7, 3.9, 0]}>Cloud routing</Tag>
    </Part>
  )
}

/* ------------------------------------------------------------------ */
/* F. Perplexity Cloud Intelligence                                    */
/* ------------------------------------------------------------------ */

function Bob({ children }: { children: ReactNode }) {
  const ref = useRef<Group>(null)
  useFrame(() => {
    if (!ref.current) return
    ref.current.position.y = useStore.getState().reducedMotion ? 0 : 0.18 * Math.sin(live.time * 0.8)
  })
  return <group ref={ref}>{children}</group>
}

export function Cloud() {
  const blue = '#2f6fdb'
  return (
    <>
      <Part node="cloud" district="cloud" dim="cloud">
        <Bob>
          <B p={[0, -0.25, 0]} s={[13.6, 0.5, 9]} c="#f5f7fb" r={0.22} />
          <B p={[0, -0.62, 0]} s={[11.4, 0.3, 7]} c="#e3e8f1" r={0.14} />
          <C p={[0, -1.6, 0]} r={0.5} r2={3.2} h={1.7} c="#edf0f6" />
          <L node="cloud" dim="cloud" p={[0, -2.5, 0]} s={[0.36, 0, 0]} shape="sphere" c={blue} idle={0.6} gain={2} />
          {/* Perplexity Computer core */}
          <C p={[0, 0.2, 0]} r={1.9} h={0.4} seg={8} c="#e6ebf4" />
          <C p={[0, 1.4, 0]} r={1.05} h={2.2} seg={8} c={PAL.white} rough={0.4} />
          {[0.8, 1.4, 2.0].map((y, i) => (
            <L key={y} node="cloud" dim="cloud" p={[0, y, 0]} s={[1.09, 0.05, 0]} rot={[Math.PI / 2, 0, 0]} shape="torus" c={blue} idle={0.7} gain={2} phase={i * 1.5} />
          ))}
          <Spin node="cloud" p={[0, 3.1, 0]} speed={0.6} boost={4}>
            <L node="cloud" dim="cloud" s={[0.55, 0, 0]} shape="ico" c={blue} idle={0.9} gain={2} />
          </Spin>
          <Spin node="cloud" p={[0, 3.1, 0]} rot={[0.4, 0, 0.3]} speed={-0.5} boost={4}>
            <L node="cloud" dim="cloud" s={[1.0, 0.04, 0]} rot={[Math.PI / 2, 0, 0]} shape="torus" c={blue} idle={0.7} gain={2} />
          </Spin>
          <Tag p={[0, 0.9, 2.1]}>Perplexity Computer</Tag>

          {/* Search */}
          <group position={[-4.6, 0, 2.2]}>
            <C p={[0, 0.5, 0]} r={0.5} h={1} c={PAL.white} />
            <Spin node="cloud" p={[0, 1.3, 0]} speed={0.7} boost={3}>
              <L node="cloud" dim="cloud" p={[0, 0.3, 0]} s={[0.55, 0.07, 0]} rot={[0.5, 0, 0]} shape="torus" c={blue} idle={0.8} gain={2} />
              <C p={[0, -0.05, 0.42]} r={0.06} h={0.6} rot={[0.9, 0, 0]} c={PAL.mid} />
            </Spin>
            <Tag p={[0, 2.5, 0]}>Search</Tag>
          </group>
          {/* Deep research */}
          <group position={[-4.8, 0, -2.0]}>
            {[0, 1, 2, 3, 4].map((i) => (
              <C key={i} p={[0, 0.16 + i * 0.36, 0]} r={1.0 - i * 0.16} h={0.26} c={i % 2 ? '#dfe7f5' : PAL.white} />
            ))}
            <L node="cloud" dim="cloud" p={[0, 2.1, 0]} s={[0.16, 0, 0]} shape="sphere" c={blue} idle={0.9} gain={2} />
            <Tag p={[0, 2.7, 0]}>Deep research</Tag>
          </group>
          {/* Frontier models */}
          <group position={[4.2, 0, -2.2]}>
            {(
              [
                [-0.5, -0.4, 2.2],
                [0.4, -0.5, 1.6],
                [-0.4, 0.5, 1.3],
                [0.5, 0.4, 1.9],
              ] as const
            ).map(([x, z, h], i) => (
              <group key={i} position={[x, 0, z]}>
                <B p={[0, h / 2, 0]} s={[0.66, h, 0.66]} c={PAL.white} rough={0.35} />
                <L node="cloud" dim="cloud" p={[0, h + 0.03, 0]} s={[0.44, 0.04, 0.44]} c={blue} idle={0.7} gain={2.2} phase={i * 1.7} />
              </group>
            ))}
            <Tag p={[0, 2.9, 0]}>Frontier models</Tag>
          </group>
          {/* Advanced reasoning */}
          <group position={[4.8, 0, 1.8]}>
            <C p={[0, 0.15, 0]} r={0.9} h={0.3} c="#e6ebf4" />
            <Spin node="cloud" p={[0, 1.2, 0]} speed={0.9} boost={3}>
              <L node="cloud" dim="cloud" s={[0.6, 0.05, 0]} shape="torus" c={blue} idle={0.8} gain={2} />
              <L node="cloud" dim="cloud" s={[0.6, 0.05, 0]} rot={[Math.PI / 2, 0, 0]} shape="torus" c={blue} idle={0.8} gain={2} />
              <L node="cloud" dim="cloud" s={[0.6, 0.05, 0]} rot={[0, Math.PI / 2, 0]} shape="torus" c={blue} idle={0.8} gain={2} />
            </Spin>
            <Tag p={[0, 2.3, 0]}>Advanced reasoning</Tag>
          </group>
          {/* Web browsing */}
          <group position={[2.0, 0, 3.2]}>
            <C p={[0, 0.2, 0]} r={0.36} h={0.4} c={PAL.white} />
            <Spin node="cloud" p={[0, 0.95, 0]} speed={0.5} boost={3}>
              <S r={0.5} c="#dfe7f5" />
              <L node="cloud" dim="cloud" s={[0.52, 0.03, 0]} rot={[Math.PI / 2, 0, 0]} shape="torus" c={blue} idle={0.8} />
              <L node="cloud" dim="cloud" s={[0.52, 0.03, 0]} shape="torus" c={blue} idle={0.8} />
            </Spin>
            <Tag p={[0, 1.9, 0]}>Web browsing</Tag>
          </group>
          {/* External sources */}
          <group position={[-2.0, 0, 3.3]}>
            <Spin node="cloud" p={[0, 0.7, 0]} speed={0.6} boost={3}>
              {[0, 1, 2].map((i) => (
                <B key={i} p={[Math.cos((i * 2 * Math.PI) / 3) * 0.75, i * 0.2, Math.sin((i * 2 * Math.PI) / 3) * 0.75]} s={[0.4, 0.5, 0.08]} c={PAL.white} rot={[0, -(i * 2 * Math.PI) / 3 + Math.PI / 2, 0]} />
              ))}
            </Spin>
            <C p={[0, 0.1, 0]} r={0.3} h={0.2} c="#e6ebf4" />
            <Tag p={[0, 1.8, 0]}>External sources</Tag>
          </group>
          {/* Cloud agents */}
          <group position={[0, 0, -3.3]}>
            {[-1.5, -0.5, 0.5, 1.5].map((x, i) => (
              <group key={x} position={[x, 0, 0]}>
                <mesh position={[0, 0.45, 0]} castShadow>
                  <capsuleGeometry args={[0.24, 0.36, 6, 14]} />
                  <meshStandardMaterial color={PAL.white} roughness={0.4} />
                </mesh>
                <L node="cloud" dim="cloud" p={[0, 0.6, 0.23]} s={[0.07, 0, 0]} shape="sphere" c={blue} idle={0.9} gain={2} phase={i * 2} />
              </group>
            ))}
            <Tag p={[0, 1.4, 0]}>Cloud agents</Tag>
          </group>
        </Bob>
      </Part>
    </>
  )
}

export { CLOUD_Y }
