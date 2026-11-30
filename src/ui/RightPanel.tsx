import { useMemo, type ReactNode } from 'react'
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  Code2,
  Library,
  LineChart,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Power,
  RotateCcw,
  Telescope,
  Crosshair,
  Github,
  X,
} from 'lucide-react'
import { REPO_URL } from '../config'
import { clock, useSnapshot, useStore } from '../store'
import { EventLog } from './Hud'
import { compile, type Mode, type Plan, type Route, type Settings, type Snapshot, type TaskRun } from '../sim/engine'
import { PATHWAYS, SCENARIOS, TOUR, getScenario } from '../sim/scenarios'
import {
  AGENTS,
  AGENT_ORDER,
  KIND_COLOR,
  KIND_LABEL,
  NODES,
  STATUS_COLOR,
  STATUS_LABEL,
  isAgent,
  type AgentId,
  type Kind,
  type NodeId,
} from '../sim/world'

const AGENT_ICON = { fin: LineChart, res: Telescope, biz: Briefcase, exe: CalendarClock, dev: Code2, kno: Library }

const ROUTE_META: Record<Route, { label: string; kind: Kind }> = {
  local: { label: 'Local model', kind: 'local' },
  cloud: { label: 'Cloud', kind: 'cloud' },
  vault: { label: 'Vault', kind: 'vault' },
  runtime: { label: 'Local sandbox', kind: 'local' },
  collab: { label: 'Agent to agent', kind: 'collab' },
  blocked: { label: 'Blocked', kind: 'blocked' },
  skipped: { label: 'Skipped', kind: 'pending' },
}

const css = (c: string) => ({ ['--c' as string]: c })

function Pill({ c, children, wrap }: { c: string; children: ReactNode; wrap?: boolean }) {
  return (
    <span className="pill" style={{ ...css(c), ...(wrap ? { whiteSpace: 'normal', borderRadius: 10, alignItems: 'baseline' } : null) }}>
      <i />
      {children}
    </span>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[104px_1fr] gap-2 border-t border-line py-1.5">
      <dt className="text-[11.5px] text-faint">{label}</dt>
      <dd className="min-w-0 text-[12.5px]">{children}</dd>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Context: selected component                                         */
/* ------------------------------------------------------------------ */

function cloudPermission(node: NodeId, s: Settings, snap: Snapshot, plan: Plan): { text: string; c: string } {
  const off = s.mode === 'local-only' || !s.on.cloud || !s.on.gateway
  if (node === 'vault') return { text: 'Never. Vault contents are local only.', c: KIND_COLOR.vault }
  if (node === 'models' || node === 'runtime') return { text: 'Not applicable. Runs offline.', c: KIND_COLOR.local }
  if (isAgent(node)) {
    if (snap.pendingHolds.some((h) => h.agent === node)) return { text: 'Awaiting your approval', c: KIND_COLOR.pending }
    const runs = plan.runs.filter((r) => r.agent === node && r.t0 <= snap.t)
    const last = runs[runs.length - 1]
    if (last?.route === 'blocked') return { text: 'Last request blocked at the gateway', c: KIND_COLOR.blocked }
    if (runs.some((r) => r.route === 'cloud' && r.cost > 0)) return { text: 'Authorized for this mission', c: KIND_COLOR.cloud }
    return { text: off ? 'Cloud disabled' : 'Not requested', c: '#8d8a82' }
  }
  if (off) {
    const why = s.mode === 'local-only' ? 'Local Only mode' : !s.on.gateway ? 'gateway is off' : 'cloud is off'
    return { text: `Disabled (${why})`, c: KIND_COLOR.blocked }
  }
  if (s.mode === 'cloud-first') return { text: 'Preferred for non-sensitive tasks, via the gateway', c: KIND_COLOR.cloud }
  return { text: 'On demand, when the gateway authorizes', c: KIND_COLOR.cloud }
}

function NodeContext({ node }: { node: NodeId }) {
  const snap = useSnapshot()
  const plan = useStore((s) => s.plan)
  const settings = useStore((s) => s.settings)
  const select = useStore((s) => s.select)
  const info = NODES[node]
  const agent = isAgent(node) ? node : null

  const procs = snap.activeProcs.filter((p) => p.node === node)
  const working = agent ? snap.activeProcs.filter((p) => p.agent === agent) : []
  const inbound = snap.activeSegs.filter((x) => x.to === node)
  const outbound = snap.activeSegs.filter((x) => x.from === node)
  const title = (n: NodeId) => (isAgent(n) ? AGENTS[n].name : NODES[n].title)

  let activity = 'Standing by'
  let kind: Kind | null = null
  if (procs.length) {
    activity = procs.map((p) => p.label).join(' · ')
    kind = procs[0].kind
  } else if (working.length) {
    activity = `${working[0].label} (at ${title(working[0].node)})`
    kind = working[0].kind
  } else if (inbound.length) {
    activity = `Receiving from ${title(inbound[0].from)}`
    kind = inbound[0].kind
  } else if (outbound.length) {
    activity = `Sending to ${title(outbound[0].to)}`
    kind = outbound[0].kind
  }

  const owner = agent ?? procs.find((p) => p.agent)?.agent ?? null
  const task = procs[0]?.task ?? working[0]?.task
  const run = task ? plan.runs.find((r) => r.id === task && r.job === (procs[0] ?? working[0]).job) : undefined
  const taskProgress = run && isFinite(run.t1) ? Math.max(0, Math.min(1, (snap.t - run.t0) / (run.t1 - run.t0))) : null
  const perm = cloudPermission(node, settings, snap, plan)
  const st = agent ? snap.status[agent] : null
  const disabled = agent ? !settings.agentOn[agent] : false

  return (
    <div>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="eyebrow">District {info.letter}</p>
          <h2 className="h-display text-[18px] leading-tight">{info.title}</h2>
        </div>
        <button type="button" className="icon-btn" onClick={() => select(null)} aria-label="Clear selection" title="Clear selection (Esc)">
          <X size={15} />
        </button>
      </div>
      <p className="mt-1.5 text-[12.5px] text-soft">{info.description}</p>

      {st && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Pill c={disabled ? '#d43d3d' : STATUS_COLOR[st.status]}>{disabled ? 'Switched off' : STATUS_LABEL[st.status]}</Pill>
          {st.note && !disabled && <span className="text-[11.5px] text-soft">{st.note}</span>}
        </div>
      )}

      <dl className="mt-3">
        <Field label="Current activity">
          <span className="flex items-start gap-1.5">
            {kind && <span className="dot mt-[5px]" style={css(KIND_COLOR[kind])} />}
            <span>{activity}</span>
          </span>
        </Field>
        <Field label="Assigned agent">{owner ? AGENTS[owner].name : 'None right now'}</Field>
        <Field label="Execution location">{info.location}</Field>
        <Field label="Data inputs">{info.inputs}</Field>
        <Field label="Data outputs">{info.outputs}</Field>
        <Field label="Dependencies">{info.depends}</Field>
        <Field label="Privacy class">{info.privacy}</Field>
        <Field label="Est. progress">
          <div className="flex items-center gap-2">
            <div className="bar flex-1">
              <span style={{ width: `${Math.round((taskProgress ?? snap.progress) * 100)}%` }} />
            </div>
            <span className="num w-[58px] text-right text-[11px] text-soft">
              {Math.round((taskProgress ?? snap.progress) * 100)}% {taskProgress !== null ? 'task' : 'run'}
            </span>
          </div>
        </Field>
        <Field label="Cloud permission">
          <Pill c={perm.c} wrap>
            {perm.text}
          </Pill>
        </Field>
      </dl>

      {info.parts.length > 0 && (
        <>
          <p className="eyebrow mt-3">Inside</p>
          <ul className="mt-1 flex flex-wrap gap-1">
            {info.parts.map((p) => (
              <li key={p} className="rounded-md border border-line bg-[var(--panel-raised)] px-1.5 py-0.5 text-[11.5px]">
                {p}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Context: active mission                                             */
/* ------------------------------------------------------------------ */

const PATHWAY_TEXT = {
  A: { name: 'Pathway A: Local Only', c: KIND_COLOR.local },
  B: { name: 'Pathway B: Cloud Assisted', c: KIND_COLOR.cloud },
  C: { name: 'Pathway C: Hybrid Multi-Agent', c: KIND_COLOR.collab },
}

function RunRow({ r, t }: { r: TaskRun; t: number }) {
  const meta = ROUTE_META[r.route]
  const state = r.t1 <= t ? 'done' : r.t0 <= t ? 'now' : 'next'
  const held = !isFinite(r.t1) && r.t0 <= t
  return (
    <li className={`rounded-lg border px-2 py-1.5 ${state === 'now' ? 'border-ink bg-[var(--panel-raised)]' : 'border-line'} ${state === 'next' ? 'opacity-55' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-[12px] font-medium">{r.title}</span>
        <Pill c={held ? KIND_COLOR.pending : KIND_COLOR[meta.kind]}>{held ? 'Held' : meta.label}</Pill>
      </div>
      <p className="mt-0.5 text-[11px] leading-snug text-soft">
        <span style={{ color: AGENTS[r.agent].color }} className="font-semibold">
          {AGENTS[r.agent].short}
          {r.node === 'orch' ? ' (offline, orchestrator)' : ''}
        </span>{' '}
        {r.reason}
      </p>
    </li>
  )
}

function MissionContext() {
  const snap = useSnapshot()
  const plan = useStore((s) => s.plan)
  const setNav = useStore((s) => s.setNav)
  const sc = plan.scenario

  if (sc.id === 'idle') {
    return (
      <div>
          <h2 className="h-display text-[18px] leading-tight">The world is standing by</h2>
        <p className="mt-1.5 text-[12.5px] text-soft">
          Click any building to inspect it, or start a mission to watch instructions, data and results move through the ecosystem.
        </p>
        <div className="mt-3 grid gap-2">
          <button type="button" className="btn btn-primary" onClick={() => setNav('scenarios')}>
            <Play size={14} /> Choose a scenario
          </button>
          <button type="button" className="btn" onClick={() => setNav('tour')}>
            Take the guided tour
          </button>
          <a className="btn" href={REPO_URL} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>
            <Github size={14} aria-hidden /> View the source on GitHub
          </a>
        </div>
        <p className="eyebrow mt-4">What the colours mean</p>
        <Legend />
      </div>
    )
  }

  const p = plan.pathway ? PATHWAY_TEXT[plan.pathway] : null
  const jobs = sc.jobs.length
  return (
    <div>
      <p className="eyebrow">Active mission</p>
      <h2 className="h-display text-[18px] leading-tight">{sc.title}</h2>
      {sc.objective && <p className="mt-1 text-[12.5px] text-soft">Objective: {sc.objective}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {p && <Pill c={p.c}>{p.name}</Pill>}
        {snap.pendingHolds.length > 0 && <Pill c={KIND_COLOR.pending}>Waiting for approval</Pill>}
        {snap.finished && <Pill c="#25272b">Complete</Pill>}
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        <div className="bar flex-1">
          <span style={{ width: `${snap.progress * 100}%` }} />
        </div>
        <span className="num text-[11px] text-soft">
          {snap.metrics.completed}/{snap.metrics.totalTasks} subtasks
        </span>
      </div>
      {plan.runs.length > 0 && (
        <>
          <p className="eyebrow mt-4">Routing decisions{jobs > 1 ? ` across ${jobs} jobs` : ''}</p>
          <ul className="mt-1.5 space-y-1">
            {(jobs > 1 ? plan.runs.filter((r) => r.t0 <= snap.t + 8 && (r.t1 > snap.t - 6 || !isFinite(r.t1))) : plan.runs).map((r) => (
              <RunRow key={`${r.job}-${r.id}`} r={r} t={snap.t} />
            ))}
          </ul>
          {jobs > 1 && <p className="mt-1.5 text-[11px] text-faint">Showing subtasks near the current time.</p>}
        </>
      )}
    </div>
  )
}

function Legend() {
  return (
    <ul className="mt-1.5 grid grid-cols-1 gap-1">
      {(Object.keys(KIND_LABEL) as Kind[]).map((k) => (
        <li key={k} className="flex items-center gap-2 text-[12px]">
          <span className="dot" style={css(KIND_COLOR[k])} />
          {KIND_LABEL[k]}
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------------------------------------------ */
/* Scenarios                                                           */
/* ------------------------------------------------------------------ */

function ScenarioPanel() {
  const current = useStore((s) => s.scenarioId)
  const { loadScenario, clearScenario } = useStore.getState()
  return (
    <div>
      <h2 className="h-display text-[18px] leading-tight">Run a mission</h2>
      <p className="mt-1 text-[12.5px] text-soft">Each one is a step-by-step simulation. Mission Control settings change how it routes.</p>
      <ul className="mt-3 space-y-2">
        {SCENARIOS.map((sc) => {
          const on = current === sc.id
          return (
            <li key={sc.id} className={`card p-2.5 ${on ? '!border-ink' : ''}`}>
              <div className="flex items-start gap-2">
                <span className="num grid h-6 w-6 flex-none place-items-center rounded-full bg-ink text-[11px] text-[#fbf9f5]">{sc.n}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-[13px] font-semibold leading-snug">{sc.title}</h3>
                  <p className="text-[12px] text-soft">{sc.objective}</p>
                  <p className="mt-0.5 text-[11.5px] text-faint">{sc.summary}</p>
                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1" aria-label="Agents involved">
                      {sc.agents.map((a) => (
                        <span key={a} className="dot" style={css(AGENTS[a].color)} title={AGENTS[a].name} />
                      ))}
                      <span className="ml-1 text-[11px] text-faint">
                        {sc.agents.length} agent{sc.agents.length > 1 ? 's' : ''}
                      </span>
                    </span>
                    <button type="button" className={`btn !h-7 ${on ? '' : 'btn-primary'}`} onClick={() => loadScenario(sc.id)}>
                      {on ? <RotateCcw size={13} /> : <Play size={13} />}
                      {on ? 'Run again' : 'Run'}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      {current !== 'idle' && (
        <button type="button" className="btn mt-3 w-full" onClick={clearScenario}>
          Stop and clear the mission
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Workforce                                                           */
/* ------------------------------------------------------------------ */

function WorkforcePanel() {
  const snap = useSnapshot()
  const settings = useStore((s) => s.settings)
  const { toggleAgent, select, setAgentCount } = useStore.getState()
  const count = AGENT_ORDER.filter((a) => settings.agentOn[a]).length
  return (
    <div>
      <p className="eyebrow">District D</p>
      <h2 className="h-display text-[18px] leading-tight">Autonomous AI Workforce</h2>
      <p className="mt-1 text-[12.5px] text-soft">Six specialists. Each takes subtasks from the orchestrator, works locally, and asks the gateway before anything leaves.</p>
      <div className="mt-3">
        <Slider id="wf-agents" label="Active agents" value={count} min={0} max={6} step={1} onChange={setAgentCount} format={(v) => `${v} of 6`} />
      </div>
      <ul className="mt-2 space-y-2">
        {AGENT_ORDER.map((a) => {
          const info = AGENTS[a]
          const Icon = AGENT_ICON[a]
          const on = settings.agentOn[a]
          const st = snap.status[a]
          return (
            <li key={a} className={`card p-2.5 ${on ? '' : 'opacity-60'}`}>
              <div className="flex items-start gap-2">
                <span className="grid h-8 w-8 flex-none place-items-center rounded-lg text-white" style={{ background: info.color }}>
                  <Icon size={16} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-[13px] font-semibold">{info.name}</h3>
                    <Pill c={on ? STATUS_COLOR[st.status] : '#d43d3d'}>{on ? STATUS_LABEL[st.status] : 'Off'}</Pill>
                  </div>
                  <p className="text-[11.5px] leading-snug text-soft">{info.does}</p>
                  {on && st.note && <p className="mt-0.5 truncate text-[11.5px] font-medium">{st.note}</p>}
                  <div className="mt-1.5 flex gap-1.5">
                    <button type="button" className="btn !h-7 flex-1" onClick={() => select(a)}>
                      <Crosshair size={13} /> Inspect
                    </button>
                    <button type="button" className="btn !h-7 flex-1" aria-pressed={on} onClick={() => toggleAgent(a)}>
                      <Power size={13} style={{ color: on ? 'var(--local)' : 'var(--blocked)' }} /> {on ? 'Switch off' : 'Switch on'}
                    </button>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Architecture                                                        */
/* ------------------------------------------------------------------ */

const PATH_STEPS: Record<string, string[]> = {
  pathA: ['Human', 'Local Orchestrator', 'Local Agent', 'Local Model', 'Private Data', 'Completed Output'],
  pathB: ['Human', 'Local Orchestrator', 'Privacy Gateway', 'Perplexity Cloud', 'Local Agent', 'Completed Output'],
  pathC: ['Human', 'Local Orchestrator', 'Multiple Agents', 'Local Models + Perplexity Cloud', 'Agent Collaboration', 'Synthesized Output'],
}
const PATH_NOTE: Record<string, string> = {
  pathA: 'No information leaves the local environment.',
  pathB: 'Only authorized information is transferred.',
  pathC: 'Agents work at the same time, exchange information and combine results.',
}
const PATH_COLOR: Record<string, string> = { pathA: KIND_COLOR.local, pathB: KIND_COLOR.cloud, pathC: KIND_COLOR.collab }

const CRITERIA = [
  'Task complexity',
  'Data sensitivity',
  'Local model capability',
  'Need for current information',
  'Available computing resources',
  'Estimated cost',
  'User permissions',
  'Required accuracy',
]

function ArchitecturePanel() {
  const current = useStore((s) => s.scenarioId)
  const mode = useStore((s) => s.settings.mode)
  const { loadScenario } = useStore.getState()
  return (
    <div>
      <h2 className="h-display text-[18px] leading-tight">Three ways work can flow</h2>
      <p className="mt-1 text-[12.5px] text-soft">The local computer is the permanent foundation. Perplexity Computer adds orchestration and cloud intelligence when a task calls for it.</p>
      <ul className="mt-3 space-y-2">
        {PATHWAYS.map((p) => {
          const on = current === p.id
          return (
            <li key={p.id} className={`card p-2.5 ${on ? '!border-ink' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-[13px] font-semibold">
                  <span className="dot" style={css(PATH_COLOR[p.id])} />
                  {p.title}
                </h3>
                <button type="button" className={`btn !h-7 ${on ? '' : 'btn-primary'}`} onClick={() => loadScenario(p.id, { loop: true })}>
                  <Play size={13} /> {on ? 'Replay' : 'Show'}
                </button>
              </div>
              <ol className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-0.5 text-[11.5px] text-soft">
                {PATH_STEPS[p.id].map((s, i) => (
                  <li key={s} className="flex items-center gap-1">
                    {i > 0 && <ArrowRight size={11} className="text-faint" aria-hidden />}
                    {s}
                  </li>
                ))}
              </ol>
              <p className="mt-1 text-[11.5px] font-medium">{PATH_NOTE[p.id]}</p>
            </li>
          )
        })}
      </ul>
      {mode === 'local-only' && (
        <p className="mt-2 rounded-lg border border-line bg-[var(--panel-raised)] p-2 text-[11.5px] text-soft">
          Local Only mode is on, so the cloud legs of pathways B and C resolve locally. Change the mode in Mission Control to see them.
        </p>
      )}
      <p className="eyebrow mt-4">How the orchestrator scores an objective</p>
      <ol className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
        {CRITERIA.map((c, i) => (
          <li key={c} className="flex items-baseline gap-1.5">
            <span className="num text-[10px] text-faint">{i + 1}</span>
            {c}
          </li>
        ))}
      </ol>
      <p className="eyebrow mt-4">Visual vocabulary</p>
      <Legend />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Mission Control                                                     */
/* ------------------------------------------------------------------ */

export function Slider({
  id,
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  onChange,
  format,
  hint,
}: {
  id: string
  label: string
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (v: number) => void
  format?: (v: number) => string
  hint?: string
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <div className="py-1">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[12.5px] font-medium">
          {label}
        </label>
        <span className="num text-[11.5px] text-soft">{format ? format(value) : value}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} style={{ ['--fill' as string]: `${pct}%` }} />
      {hint && <p className="-mt-0.5 text-[11px] leading-snug text-faint">{hint}</p>}
    </div>
  )
}

const MODES: { id: Mode; label: string; note: string }[] = [
  { id: 'local-only', label: 'Local Only', note: 'All cloud intelligence connections are disabled.' },
  { id: 'local-first', label: 'Local First', note: 'Local by default. Approved cloud help only when a task needs it.' },
  { id: 'cloud-first', label: 'Cloud First', note: 'Suitable non-sensitive tasks go to remote compute. Private data still stays local.' },
]

function strictLabel(v: number) {
  if (v >= 90) return `${v} · block internal data`
  if (v >= 67) return `${v} · minimize, then ask me`
  if (v >= 34) return `${v} · minimize internal data`
  return `${v} · relaxed`
}

function MissionPanel() {
  const settings = useStore((s) => s.settings)
  const scenarioId = useStore((s) => s.scenarioId)
  const decisions = useStore((s) => s.decisions)
  const { setSettings, setAgentCount, resetSettings } = useStore.getState()
  const count = AGENT_ORDER.filter((a) => settings.agentOn[a]).length

  // Preview how the current settings would route a mission.
  const previewId = scenarioId === 'idle' || scenarioId.startsWith('tour') ? 's3' : scenarioId
  const preview = useMemo(() => compile(getScenario(previewId), settings, previewId === scenarioId ? decisions : {}), [previewId, scenarioId, settings, decisions])
  const real = preview.runs.filter((r) => r.need !== undefined)
  const nLocal = real.filter((r) => r.route === 'local').length
  const nCloud = real.filter((r) => r.route === 'cloud').length
  const credits = preview.runs.reduce((a, r) => a + r.cost, 0)
  const changed = real.filter((r) => r.route === 'cloud' || /exhausted|Blocked|denied|disabled|offline|switched off/i.test(r.reason))

  return (
    <div>
      <h2 className="h-display text-[18px] leading-tight">Operating mode</h2>
      <div className="seg mt-2" role="group" aria-label="Operating mode">
        {MODES.map((m) => (
          <button key={m.id} type="button" aria-pressed={settings.mode === m.id} onClick={() => setSettings({ mode: m.id })}>
            {m.label}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-[12px] text-soft">{MODES.find((m) => m.id === settings.mode)!.note}</p>

      <div className="card mt-3 p-2.5">
        <p className="eyebrow">
          Orchestration preview · {getScenario(previewId).title}
        </p>
        <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-[var(--paper-deep)]" role="img" aria-label={`${nLocal} inference tasks local, ${nCloud} cloud`}>
          <span style={{ width: `${(nLocal / Math.max(1, nLocal + nCloud)) * 100}%`, background: 'var(--local)' }} />
          <span style={{ width: `${(nCloud / Math.max(1, nLocal + nCloud)) * 100}%`, background: 'var(--cloud)' }} />
        </div>
        <div className="mt-1.5 grid grid-cols-4 gap-1 text-center">
          {[
            [nLocal, 'local'],
            [nCloud, 'cloud'],
            [preview.holds.length, 'held'],
            [`${credits}/${settings.budget}`, 'credits'],
          ].map(([v, l]) => (
            <div key={l as string}>
              <div className="num text-[14px] font-medium">{v}</div>
              <div className="text-[10.5px] text-faint">{l}</div>
            </div>
          ))}
        </div>
        {changed.length > 0 && (
          <ul className="mt-1.5 space-y-1 border-t border-line pt-1.5">
            {changed.slice(0, 4).map((r) => (
              <li key={`${r.job}${r.id}`} className="text-[11.5px] leading-snug">
                <span className="dot mr-1.5 inline-block" style={css(KIND_COLOR[r.route === 'cloud' ? 'cloud' : 'local'])} />
                <span className="font-medium">{r.title}:</span> <span className="text-soft">{r.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-3 space-y-0.5">
        <Slider id="mc-cap" label="Local model capability" value={settings.capability} onChange={(v) => setSettings({ capability: v })} hint="Tasks more complex than this escalate to the cloud." />
        <Slider id="mc-capacity" label="Available local compute" value={settings.capacity} onChange={(v) => setSettings({ capacity: v })} format={(v) => `${v}%`} hint="Less capacity means slower local work." />
        <Slider id="mc-strict" label="Privacy strictness" value={settings.strictness} onChange={(v) => setSettings({ strictness: v })} format={strictLabel} />
        <Slider id="mc-budget" label="Cloud budget" value={settings.budget} max={120} onChange={(v) => setSettings({ budget: v })} format={(v) => `${v} credits`} hint="When credits run out, work stays local." />
        <Slider id="mc-agents" label="Active agents" value={count} min={0} max={6} onChange={setAgentCount} format={(v) => `${v} of 6`} />
        <Slider id="mc-complex" label="Task complexity" value={settings.complexity} onChange={(v) => setSettings({ complexity: v })} format={(v) => (v === 50 ? '50 · as designed' : String(v))} />
        <div className="py-1">
          <p className="text-[12.5px] font-medium" id="mc-approval">
            Human approval
          </p>
          <div className="seg mt-1" role="group" aria-labelledby="mc-approval">
            {(
              [
                ['never', 'Never'],
                ['consequential', 'Consequential'],
                ['always', 'Every transfer'],
              ] as const
            ).map(([id, label]) => (
              <button key={id} type="button" aria-pressed={settings.approval === id} onClick={() => setSettings({ approval: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <button type="button" className="btn mt-2 w-full" onClick={resetSettings}>
        <RotateCcw size={13} /> Reset to defaults
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tour chapters                                                       */
/* ------------------------------------------------------------------ */

function TourPanel() {
  const tour = useStore((s) => s.tour)
  const { tourGo, endTour } = useStore.getState()
  return (
    <div>
      <h2 className="h-display text-[18px] leading-tight">Six chapters</h2>
      <ol className="mt-2 space-y-1">
        {TOUR.map((c, i) => (
          <li key={c.id}>
            <button
              type="button"
              className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-left ${tour.chapter === i ? 'border-ink bg-[var(--panel-raised)]' : 'border-line hover:border-[var(--ink-faint)]'}`}
              onClick={() => tourGo(i)}
              aria-current={tour.chapter === i ? 'step' : undefined}
            >
              <span className="num grid h-5 w-5 flex-none place-items-center rounded-full bg-ink text-[10px] text-[#fbf9f5]">{i + 1}</span>
              <span className="text-[12.5px] font-medium">{c.title.replace(/^Chapter \d: /, '')}</span>
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn mt-3 w-full" onClick={endTour}>
        Exit the tour
      </button>
      <div className="mt-4 border-t border-line pt-3">
        <MissionContext />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */

const TITLES = {
  explore: 'Context',
  tour: 'Guided tour',
  scenarios: 'Scenarios',
  workforce: 'Workforce',
  architecture: 'Architecture',
  mission: 'Mission Control',
}

export function RightPanel() {
  const open = useStore((s) => s.rightOpen)
  const nav = useStore((s) => s.nav)
  const selected = useStore((s) => s.selected)
  const toggle = useStore((s) => s.toggle)

  if (!open) {
    return (
      <aside className="panel flex w-10 flex-none flex-col items-center border-l py-2">
        <button type="button" className="icon-btn" onClick={() => toggle('rightOpen')} aria-label={`Open ${TITLES[nav]} panel`} title={`Open ${TITLES[nav]} panel`}>
          <PanelRightOpen size={16} />
        </button>
      </aside>
    )
  }

  let body: ReactNode
  if (selected && (nav === 'explore' || nav === 'tour')) body = <NodeContext node={selected} />
  else if (nav === 'scenarios') body = <ScenarioPanel />
  else if (nav === 'workforce') body = <WorkforcePanel />
  else if (nav === 'architecture') body = <ArchitecturePanel />
  else if (nav === 'mission') body = <MissionPanel />
  else if (nav === 'tour') body = <TourPanel />
  else body = <MissionContext />

  return (
    <aside className="panel absolute inset-y-0 right-0 z-30 flex w-[336px] max-w-[92vw] flex-none flex-col border-l md:static" aria-label={`${TITLES[nav]} panel`}>
      <div className="flex flex-none items-center justify-between border-b border-line py-1 pl-3.5 pr-2">
        <p className="eyebrow">{selected && (nav === 'explore' || nav === 'tour') ? 'Context' : TITLES[nav]}</p>
        <button type="button" className="icon-btn" onClick={() => toggle('rightOpen')} aria-label="Collapse panel" title="Collapse panel">
          <PanelRightClose size={16} />
        </button>
      </div>
      <div className="scroll min-h-0 flex-1 px-3.5 pb-4 pt-3">{body}</div>
      <EventLog />
    </aside>
  )
}

export { clock }
