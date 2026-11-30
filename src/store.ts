import { create } from 'zustand'
import { useMemo } from 'react'
import {
  compile,
  derive,
  DEFAULT_SETTINGS,
  hourAt,
  type Decision,
  type Plan,
  type Settings,
  type Snapshot,
} from './sim/engine'
import { getScenario, INTRO, INTRO_APPROVE_AFTER, TOUR, type ScenarioDef } from './sim/scenarios'
import { paceAt } from './sim/pace'
import { isSpeaking, pauseVoice, playClip, resumeVoice, setVoiceMuted, stopVoice, voiceState } from './narration'
import {
  AGENT_ORDER,
  NODE_IDS,
  NODES,
  REVEAL_KEYS,
  isAgent,
  type AgentId,
  type AgentStatus,
  type DistrictId,
  type Kind,
  type NodeId,
} from './sim/world'

export type Nav = 'explore' | 'tour' | 'scenarios' | 'workforce' | 'architecture' | 'mission'
export type ViewName = 'overview' | 'top' | 'front' | 'side'

export interface Focus {
  nonce: number
  node?: NodeId
  view?: ViewName
  zoomBy?: number
  /** Camera move duration in seconds; the intro uses slower moves. */
  dur?: number
}

/** Mutable simulation clock. Read by the 3D scene every frame; never causes React renders. */
export const clock = { t: 0 }

/** Per-frame values the 3D scene reads directly. */
export const live = {
  time: 0,
  act: {} as Record<string, number>,
  kind: {} as Record<string, Kind>,
  status: {} as Record<AgentId, AgentStatus>,
  dim: {} as Record<string, number>,
  holds: 0,
  gate: 'idle' as 'idle' | 'pass' | 'block' | 'hold' | 'scan',
  daylight: 1,
  ownerAway: false,
  delivered: 0,
  /** 0..1 pop-in progress per component (intro). */
  reveal: {} as Record<string, number>,
}
for (const id of NODE_IDS) {
  live.act[id] = 0
  live.kind[id] = 'local'
}
for (const a of AGENT_ORDER) live.status[a] = 'idle'
for (const k of REVEAL_KEYS) live.reveal[k] = 1

interface State {
  scenarioId: string
  settings: Settings
  decisions: Record<string, Decision>
  plan: Plan
  playing: boolean
  speed: number
  loop: boolean

  nav: Nav
  selected: NodeId | null
  leftOpen: boolean
  rightOpen: boolean
  logOpen: boolean
  metricsOpen: boolean
  labels: boolean
  paths: boolean
  traffic: boolean
  visible: Record<DistrictId, boolean>
  view: ViewName
  orbit: boolean
  focus: Focus
  reducedMotion: boolean
  tour: { active: boolean; chapter: number; saved: Settings | null; holdSince: number | null }
  tick: number
  /** The intro explainer is playing; the interface is hidden until it ends. */
  intro: boolean
  /** The intro is waiting on its title card for the viewer to press play. */
  introGate: boolean
  /** Narration is on for this run of the intro. */
  voice: boolean
  voiceMuted: boolean
  introSaved: Settings | null
  /** Components not yet revealed by the intro. */
  hidden: Record<string, boolean>

  /** gate: wait on the title card. voice: play narration (must be called from a click). */
  startIntro: (opts?: { gate?: boolean; voice?: boolean }) => void
  endIntro: () => void
  toggleVoiceMuted: () => void
  setNav: (n: Nav) => void
  select: (n: NodeId | null, focus?: boolean) => void
  loadScenario: (id: string, opts?: { play?: boolean; loop?: boolean }) => void
  clearScenario: () => void
  setSettings: (p: Partial<Settings>) => void
  setAgentCount: (n: number) => void
  toggleAgent: (a: AgentId) => void
  toggleOn: (k: keyof Settings['on']) => void
  resetSettings: () => void
  play: () => void
  pause: () => void
  togglePlay: () => void
  restart: () => void
  seek: (t: number) => void
  step: (dir: 1 | -1) => void
  setSpeed: (v: number) => void
  decide: (id: string, decision: 'approve' | 'deny') => void
  setView: (v: ViewName) => void
  resetCamera: () => void
  /** Re-frame the current whole-world view, e.g. after the canvas changes size. */
  refit: () => void
  zoomBy: (f: number) => void
  toggle: (k: 'leftOpen' | 'rightOpen' | 'logOpen' | 'metricsOpen' | 'labels' | 'paths' | 'traffic' | 'orbit' | 'reducedMotion') => void
  toggleVisible: (d: DistrictId) => void
  startTour: (chapter?: number) => void
  tourGo: (chapter: number) => void
  endTour: () => void
}

const prefersReduced =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const idlePlan = compile(getScenario('idle'), DEFAULT_SETTINGS, {})
const narrow = typeof window !== 'undefined' && window.innerWidth < 1000

let nonce = 1

export const useStore = create<State>((set, get) => {
  const recompile = (patch: Partial<State> = {}) => {
    const st = { ...get(), ...patch }
    const plan = compile(getScenario(st.scenarioId), st.settings, st.decisions)
    if (clock.t > plan.duration) clock.t = plan.duration
    set({ ...patch, plan, tick: get().tick + 1 })
  }

  return {
    scenarioId: 'idle',
    settings: DEFAULT_SETTINGS,
    decisions: {},
    plan: idlePlan,
    playing: false,
    speed: 1,
    loop: false,

    nav: 'explore',
    selected: null,
    leftOpen: !narrow,
    rightOpen: !narrow,
    logOpen: !narrow,
    metricsOpen: false,
    labels: true,
    paths: true,
    traffic: true,
    visible: {
      command: true,
      hq: true,
      models: true,
      vault: true,
      workforce: true,
      gateway: true,
      cloud: true,
      output: true,
    },
    view: 'overview',
    orbit: false,
    focus: { nonce: 0, view: 'overview' },
    reducedMotion: !!prefersReduced,
    tour: { active: false, chapter: 0, saved: null, holdSince: null },
    tick: 0,
    intro: false,
    introGate: false,
    voice: false,
    voiceMuted: false,
    introSaved: null,
    hidden: {},

    toggleVoiceMuted: () => {
      const voiceMuted = !get().voiceMuted
      setVoiceMuted(voiceMuted)
      set({ voiceMuted })
    },

    startIntro: (opts = {}) => {
      const st = get()
      const gate = !!opts.gate
      const voice = !!opts.voice && !gate
      stopVoice()
      voiceIndex = 0
      voiceState.failed = false
      if (voice) {
        // Started inside the click that asked for it, so the browser allows sound from here on.
        setVoiceMuted(st.voiceMuted)
        playClip(INTRO.narration![0].clip)
        voiceIndex = 1
      }
      const saved = st.introSaved ?? st.tour.saved ?? st.settings
      clock.t = 0
      const hidden: Record<string, boolean> = {}
      if (!gate) {
        for (const r of INTRO.reveals ?? []) {
          hidden[r.key] = true
          live.reveal[r.key] = 0
        }
      }
      set({
        intro: true,
        introGate: gate,
        voice,
        hidden,
        introSaved: saved,
        nav: 'explore',
        selected: null,
        tour: { active: false, chapter: 0, saved: null, holdSince: null },
        settings: DEFAULT_SETTINGS,
        scenarioId: INTRO.id,
        decisions: {},
        plan: compile(INTRO, DEFAULT_SETTINGS, {}),
        playing: !gate,
        loop: false,
        view: 'overview',
        orbit: false,
        focus: { nonce: nonce++, view: 'overview' },
        tick: st.tick + 1,
      })
    },

    endIntro: () => {
      const st = get()
      if (!st.intro) return
      stopVoice()
      const settings = st.introSaved ?? st.settings
      clock.t = 0
      for (const k of REVEAL_KEYS) live.reveal[k] = 1
      set({
        intro: false,
        introGate: false,
        voice: false,
        introSaved: null,
        hidden: {},
        settings,
        scenarioId: 'idle',
        decisions: {},
        plan: compile(getScenario('idle'), settings, {}),
        playing: false,
        nav: 'explore',
        selected: null,
        view: 'overview',
        focus: { nonce: nonce++, view: 'overview' },
        tour: { active: false, chapter: 0, saved: null, holdSince: null },
        tick: st.tick + 1,
      })
    },

    setNav: (nav) => {
      const st = get()
      if (nav === 'tour') {
        if (!st.tour.active) st.startTour(0)
        set({ nav, rightOpen: st.rightOpen })
        return
      }
      if (st.tour.active) st.endTour()
      set({ nav, rightOpen: nav === 'explore' ? get().rightOpen : true })
      if (nav === 'workforce') set({ focus: { nonce: nonce++, node: 'biz' } })
      if (nav === 'architecture') set({ focus: { nonce: nonce++, view: 'overview' }, view: 'overview' })
    },

    select: (selected, focus = true) => {
      if (get().intro) return
      set({ selected })
      if (selected) {
        if (get().nav !== 'explore' && get().nav !== 'tour') set({ nav: 'explore' })
        set({ rightOpen: true })
        if (focus) set({ focus: { nonce: nonce++, node: selected } })
      }
    },

    loadScenario: (id, opts = {}) => {
      clock.t = 0
      recompile({ scenarioId: id, decisions: {}, playing: opts.play ?? true, loop: !!opts.loop })
    },

    clearScenario: () => {
      clock.t = 0
      recompile({ scenarioId: 'idle', decisions: {}, playing: false, loop: false })
    },

    setSettings: (p) => recompile({ settings: { ...get().settings, ...p } }),

    setAgentCount: (n) => {
      const agentOn = { ...get().settings.agentOn }
      AGENT_ORDER.forEach((a, i) => (agentOn[a] = i < n))
      recompile({ settings: { ...get().settings, agentOn } })
    },

    toggleAgent: (a) => {
      const s = get().settings
      recompile({ settings: { ...s, agentOn: { ...s.agentOn, [a]: !s.agentOn[a] } } })
    },

    toggleOn: (k) => {
      const s = get().settings
      recompile({ settings: { ...s, on: { ...s.on, [k]: !s.on[k] } } })
    },

    resetSettings: () => recompile({ settings: DEFAULT_SETTINGS }),

    play: () => {
      const st = get()
      if (st.scenarioId === 'idle') return
      if (st.introGate) return
      if (clock.t >= st.plan.duration && !st.plan.holds.some((h) => !h.decision)) clock.t = 0
      if (st.intro && st.voice) resumeVoice()
      set({ playing: true })
    },
    pause: () => {
      if (get().intro) pauseVoice()
      set({ playing: false })
    },
    togglePlay: () => (get().playing ? get().pause() : get().play()),

    restart: () => {
      clock.t = 0
      recompile({ decisions: {}, playing: get().scenarioId !== 'idle' })
    },

    seek: (t) => {
      clock.t = Math.max(0, Math.min(get().plan.duration, t))
      set({ tick: get().tick + 1 })
    },

    step: (dir) => {
      const { plan } = get()
      const ms = plan.markers.map((m) => m.t)
      const t = clock.t
      let target = dir === 1 ? plan.duration : 0
      if (dir === 1) {
        const next = ms.find((m) => m > t + 0.05)
        if (next !== undefined) target = next
      } else {
        const prev = [...ms].reverse().find((m) => m < t - 0.6)
        if (prev !== undefined) target = prev
      }
      clock.t = Math.min(target + 0.01, plan.duration)
      set({ playing: false, tick: get().tick + 1 })
    },

    setSpeed: (speed) => set({ speed }),

    decide: (id, decision) => {
      const decisions = { ...get().decisions, [id]: { decision, at: clock.t } }
      recompile({ decisions, playing: true, tour: { ...get().tour, holdSince: null } })
    },

    setView: (view) => set({ view, orbit: false, focus: { nonce: nonce++, view } }),
    resetCamera: () => set({ view: 'overview', orbit: false, focus: { nonce: nonce++, view: 'overview' } }),
    refit: () => set({ focus: { nonce: nonce++, view: get().view } }),
    zoomBy: (f) => set({ focus: { nonce: nonce++, zoomBy: f } }),

    toggle: (k) => set({ [k]: !get()[k] } as Partial<State>),
    toggleVisible: (d) => set({ visible: { ...get().visible, [d]: !get().visible[d] } }),

    startTour: (chapter = 0) => {
      const st = get()
      clock.t = 0
      const saved = st.tour.saved ?? st.settings
      const plan = compile(TOUR[chapter], DEFAULT_SETTINGS, {})
      set({
        nav: 'tour',
        selected: null,
        tour: { active: true, chapter, saved, holdSince: null },
        settings: DEFAULT_SETTINGS,
        scenarioId: TOUR[chapter].id,
        decisions: {},
        plan,
        playing: true,
        loop: false,
        tick: st.tick + 1,
      })
    },

    tourGo: (chapter) => {
      if (chapter < 0 || chapter >= TOUR.length) return
      get().startTour(chapter)
    },

    endTour: () => {
      const st = get()
      const settings = st.tour.saved ?? st.settings
      clock.t = 0
      set({
        tour: { active: false, chapter: 0, saved: null, holdSince: null },
        settings,
        scenarioId: 'idle',
        decisions: {},
        plan: compile(getScenario('idle'), settings, {}),
        playing: false,
        nav: st.nav === 'tour' ? 'explore' : st.nav,
        focus: { nonce: nonce++, view: 'overview' },
        view: 'overview',
        tick: st.tick + 1,
      })
    },
  }
})

/* ------------------------------------------------------------------ */
/* Frame loop: advances the clock and refreshes live values            */
/* ------------------------------------------------------------------ */

let lastTick = 0
let lastCue = -1
let lastScenario = ''
let lastHidden = ''
/** Index of the next narration clip to start. */
let voiceIndex = 0

const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2)

const districtOf = (n: NodeId): string => (isAgent(n) ? n : NODES[n].district)

export function frame(dt: number) {
  const st = useStore.getState()
  const { plan, settings } = st
  const sc: ScenarioDef = plan.scenario
  live.time += dt

  if (st.playing) {
    const step = Math.min(dt, 0.25)
    let next: number
    if (st.intro) {
      // Run faster through silent stretches, at real speed while a line is spoken.
      const pace = paceAt(sc, clock.t, plan.duration)
      next = clock.t + step * pace.rate
      if (pace.rate > 1) next = Math.min(next, pace.until)
    } else {
      next = clock.t + step * st.speed
    }
    next = Math.min(next, plan.duration)
    const talk = st.intro && st.voice && !voiceState.failed ? sc.narration : undefined
    if (talk) {
      // The clock waits for a line that is still being spoken before reaching the next one,
      // and before the intro ends, so narration and picture cannot drift apart.
      const limit = voiceIndex < talk.length ? talk[voiceIndex].at : plan.duration
      if (isSpeaking() && next >= limit) next = Math.max(clock.t, limit - 0.001)
      else if (voiceIndex < talk.length && next >= talk[voiceIndex].at) {
        playClip(talk[voiceIndex].clip)
        voiceIndex++
      }
    }
    clock.t = next
    if (clock.t >= plan.duration) {
      const pending = plan.holds.some((h) => !h.decision)
      if (!pending) {
        if (st.intro) {
          st.endIntro()
        } else if (st.tour.active) {
          if (st.tour.chapter < TOUR.length - 1) st.tourGo(st.tour.chapter + 1)
          else useStore.setState({ playing: false })
        } else if (st.loop) {
          st.restart()
        } else {
          useStore.setState({ playing: false })
        }
        return
      }
    }
  }

  const t = clock.t

  // Tour camera cues follow the clock, including when scrubbed.
  if (sc.id !== lastScenario) {
    lastScenario = sc.id
    lastCue = -1
  }
  if ((st.tour.active || st.intro) && sc.cues) {
    let idx = -1
    sc.cues.forEach((c, i) => {
      if (t >= c.at) idx = i
    })
    if (idx !== lastCue) {
      lastCue = idx
      if (idx >= 0) {
        const c = sc.cues[idx]
        useStore.setState({ focus: { nonce: nonce++, node: c.node, view: c.view, dur: st.intro ? 1.9 : undefined } })
      }
    }
  }

  // Intro: components pop into the world on schedule.
  const reveals = st.intro && !st.introGate ? sc.reveals : undefined
  let hiddenSig = ''
  for (const key of REVEAL_KEYS) {
    let v = 1
    const r = reveals?.find((x) => x.key === key)
    if (r) {
      const x = Math.max(0, Math.min(1, (t - r.at) / 0.8))
      v = x <= 0 ? 0 : x >= 1 ? 1 : Math.max(0.001, easeOutBack(x))
      // In the first half second the finished world behind the title card folds away.
      if (t < 0.5 && r.at > 0.5) v = Math.max(0.001, 1 - t / 0.5)
    }
    live.reveal[key] = v
    if (v <= 0) hiddenSig += key + ','
  }
  if (hiddenSig !== lastHidden) {
    lastHidden = hiddenSig
    const hidden: Record<string, boolean> = {}
    for (const key of hiddenSig.split(',')) if (key) hidden[key] = true
    useStore.setState({ hidden })
  }

  // Node activity and colour.
  const target: Record<string, number> = {}
  for (const p of plan.procs) {
    if (t >= p.t0 && t < p.t1) {
      target[p.node] = 1
      live.kind[p.node] = p.kind
    }
  }
  for (const x of plan.segs) {
    if (t >= x.t0 && t < x.t1) {
      if (!target[x.to]) {
        target[x.to] = 0.45
        live.kind[x.to] = x.kind
      }
      if (!target[x.from]) {
        target[x.from] = 0.45
        live.kind[x.from] = x.kind
      }
    }
  }
  const k = 1 - Math.exp(-dt * 7)
  for (const id of NODE_IDS) live.act[id] += ((target[id] ?? 0) - live.act[id]) * k

  // Gateway state.
  const pendingHolds = plan.holds.filter((h) => !h.decision && t >= h.t)
  live.holds = pendingHolds.length
  let gate: typeof live.gate = 'idle'
  if (pendingHolds.length) gate = 'hold'
  else {
    for (const x of plan.segs) {
      if (t < x.t0 || t >= x.t1) continue
      if (x.from === 'gateway' && x.kind === 'blocked') gate = 'block'
      else if (x.from === 'gateway' && x.to === 'cloud' && gate !== 'block') gate = 'pass'
    }
    if (gate === 'idle' && plan.procs.some((p) => p.node === 'gateway' && t >= p.t0 && t < p.t1)) gate = 'scan'
  }
  live.gate = gate

  // Agent status.
  for (const a of AGENT_ORDER) live.status[a] = 'idle'
  const rank: Record<AgentStatus, number> = { idle: 0, scheduled: 1, done: 2, planning: 3, working: 4, collab: 5, cloud: 6, awaiting: 7 }
  for (const sp of plan.spans) {
    if (t >= sp.t0 && t < sp.t1 && rank[sp.status] >= rank[live.status[sp.agent]]) live.status[sp.agent] = sp.status
  }

  // Dimming: switched-off components, plus anything the current mission does not touch.
  const firstJob = sc.jobs.length ? Math.min(...sc.jobs.map((j) => j.at)) : 0
  const running = plan.runs.length > 0 && (!st.intro || t >= firstJob - 0.5)
  const dimOf = (id: string, involved: boolean, off: boolean) => {
    const goal = off ? 1 : running && !involved ? 0.62 : 0
    live.dim[id] = (live.dim[id] ?? 0) + (goal - (live.dim[id] ?? 0)) * k
  }
  const inv = plan.involved
  dimOf('command', true, false)
  dimOf('output', true, false)
  dimOf('hq', true, false)
  dimOf('models', inv.has('models'), !settings.on.models)
  dimOf('vault', inv.has('vault'), !settings.on.vault)
  dimOf('gateway', inv.has('gateway'), !settings.on.gateway || settings.mode === 'local-only')
  dimOf('cloud', inv.has('cloud'), !settings.on.cloud || !settings.on.gateway || settings.mode === 'local-only')
  for (const a of AGENT_ORDER) dimOf(a, inv.has(a), !settings.agentOn[a])

  // Day and night for the 24-hour run.
  if (sc.day) {
    const hr = hourAt(sc, t)
    const sun = Math.max(0, Math.sin(((hr - 6) / 12) * Math.PI))
    live.daylight += (0.25 + 0.75 * sun - live.daylight) * k
    live.ownerAway = hr < 6.5 || (hr >= 9 && hr < 17.5) || hr >= 23
  } else {
    live.daylight += (1 - live.daylight) * k
    live.ownerAway = false
  }

  let delivered = 0
  for (const c of plan.counters) if (c.key === 'deliver' && c.t <= t) delivered += c.v
  live.delivered = delivered

  // Tour: approve automatically after a short wait so the tour never stalls.
  if (st.intro && pendingHolds.length && st.playing) {
    // The intro approves on the simulation clock so its timeline matches the narration.
    if (t >= pendingHolds[0].t + INTRO_APPROVE_AFTER) st.decide(pendingHolds[0].id, 'approve')
  } else if (st.tour.active && pendingHolds.length && st.playing) {
    if (st.tour.holdSince === null) useStore.setState({ tour: { ...st.tour, holdSince: live.time } })
    else if (live.time - st.tour.holdSince > 6) st.decide(pendingHolds[0].id, 'approve')
  }

  // Refresh the DOM interface about 8 times a second.
  if (live.time - lastTick > 0.12) {
    lastTick = live.time
    useStore.setState({ tick: st.tick + 1 })
  }
}

export { districtOf }

/** Snapshot of the simulation for DOM components. Re-derived on every UI tick. */
export function useSnapshot(): Snapshot {
  const tick = useStore((s) => s.tick)
  const plan = useStore((s) => s.plan)
  const settings = useStore((s) => s.settings)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => derive(plan, clock.t, settings), [tick, plan, settings])
}
