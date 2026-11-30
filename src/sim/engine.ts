// Deterministic simulation engine.
//
// compile() turns a scenario + the Mission Control settings + any approval
// decisions into a Plan: a set of timed packet flows, processing spans, agent
// status spans, log events and counters. derive() reads the Plan at a time t.
// Because the Plan is a pure function of its inputs, scrubbing, stepping,
// restarting and changing settings mid-run are all just "recompile and read".

import {
  AGENTS,
  AGENT_ORDER,
  type AgentId,
  type AgentStatus,
  type Kind,
  type NodeId,
  isAgent,
} from './world'
import type { JobDef, ScenarioDef, Sens, TaskDef } from './scenarios'

export type Mode = 'local-only' | 'local-first' | 'cloud-first'
export type ApprovalPolicy = 'never' | 'consequential' | 'always'

export interface Settings {
  mode: Mode
  /** Local model capability, 0..100. */
  capability: number
  /** Available local computing capacity, 0..100. */
  capacity: number
  /** Privacy strictness, 0..100. */
  strictness: number
  /** Cloud budget in simulated credits, 0..100. */
  budget: number
  approval: ApprovalPolicy
  /** Global task complexity, 0..100 (50 = as authored). */
  complexity: number
  agentOn: Record<AgentId, boolean>
  on: { models: boolean; vault: boolean; gateway: boolean; cloud: boolean }
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'local-first',
  capability: 70,
  capacity: 70,
  strictness: 50,
  budget: 60,
  approval: 'consequential',
  complexity: 50,
  agentOn: { fin: true, res: true, biz: true, exe: true, dev: true, kno: true },
  on: { models: true, vault: true, gateway: true, cloud: true },
}

export interface Decision {
  decision: 'approve' | 'deny'
  at: number
}

export interface Seg {
  t0: number
  t1: number
  from: NodeId
  to: NodeId
  kind: Kind
  job: string
  task?: string
}

export interface Proc {
  t0: number
  t1: number
  node: NodeId
  kind: Kind
  where: 'local' | 'cloud' | 'gateway'
  label: string
  job: string
  task?: string
  agent?: AgentId
}

export interface Ev {
  t: number
  text: string
  kind: Kind | 'info'
}

export interface Span {
  agent: AgentId
  t0: number
  t1: number
  status: AgentStatus
  note?: string
}

export interface Hold {
  id: string
  t: number
  agent: AgentId
  node: NodeId
  title: string
  payload: string
  cls: Sens
  sanitized: boolean
  cost: number
  kb: number
  consequential: boolean
  decision?: 'approve' | 'deny'
  resolvedAt?: number
}

export type Route = 'local' | 'cloud' | 'vault' | 'runtime' | 'collab' | 'blocked' | 'skipped'

export interface TaskRun {
  id: string
  job: string
  jobTitle: string
  title: string
  agent: AgentId
  node: NodeId
  t0: number
  t1: number
  route: Route
  reason: string
  sens?: Sens
  cost: number
  need?: number
}

export type CounterKey = 'authorized' | 'blocked' | 'kb' | 'mb' | 'credits' | 'deliver'

export interface Counter {
  t: number
  key: CounterKey
  v: number
}

export interface Marker {
  t: number
  label: string
}

export interface Plan {
  scenario: ScenarioDef
  segs: Seg[]
  procs: Proc[]
  events: Ev[]
  spans: Span[]
  holds: Hold[]
  runs: TaskRun[]
  counters: Counter[]
  markers: Marker[]
  duration: number
  pathway: 'A' | 'B' | 'C' | null
  involved: Set<NodeId>
  budget: number
}

const HOP = 1.25
const GHOP = 1.45

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** Lower-case only the first letter, so names inside a title keep their capitals. */
const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)

export function compile(
  sc: ScenarioDef,
  s: Settings,
  decisions: Record<string, Decision>,
): Plan {
  const ts = sc.timeScale ?? 1
  const segs: Seg[] = []
  const procs: Proc[] = []
  const events: Ev[] = []
  const spans: Span[] = []
  const holds: Hold[] = []
  const runs: TaskRun[] = []
  const counters: Counter[] = []
  const markers: Marker[] = []
  const involved = new Set<NodeId>()
  let spent = 0

  const seg = (t0: number, d: number, from: NodeId, to: NodeId, kind: Kind, job: string, task?: string) => {
    const t1 = t0 + d * ts
    segs.push({ t0, t1, from, to, kind, job, task })
    involved.add(from)
    involved.add(to)
    return t1
  }
  const proc = (
    t0: number,
    d: number,
    node: NodeId,
    kind: Kind,
    where: Proc['where'],
    label: string,
    job: string,
    task?: string,
    agent?: AgentId,
  ) => {
    const t1 = t0 + d * ts
    procs.push({ t0, t1, node, kind, where, label, job, task, agent })
    involved.add(node)
    return t1
  }
  const ev = (t: number, text: string, kind: Ev['kind'] = 'info') => events.push({ t, text, kind })
  const count = (t: number, key: CounterKey, v: number) => counters.push({ t, key, v })
  const mark = (t: number, label: string) => markers.push({ t, label })
  const span = (node: NodeId, t0: number, t1: number, status: AgentStatus, note?: string) => {
    if (isAgent(node) && t1 > t0) spans.push({ agent: node, t0, t1, status, note })
  }

  const cloudOK = s.mode !== 'local-only' && s.on.cloud && s.on.gateway
  const cloudOffReason =
    s.mode === 'local-only'
      ? 'Local Only mode: cloud connections are disabled'
      : !s.on.gateway
        ? 'Gateway offline: the system fails closed'
        : 'Perplexity Cloud is switched off'
  const cap = s.on.models ? s.capability / 100 : 0
  const capK = 1.55 - (s.capacity / 100) * 0.95

  /* ---- per-job bookkeeping ---- */
  interface JobState {
    job: JobDef
    dispatchEnd: number
    ends: Record<string, number>
    firstStart: Partial<Record<AgentId, number>>
    lastEnd: Partial<Record<AgentId, number>>
    dispatchAt: number
  }
  const free: Record<string, number> = {}
  const jobStates: JobState[] = []

  for (const job of [...sc.jobs].sort((a, b) => a.at - b.at)) {
    let t = job.at
    if (job.scheduled) {
      ev(t, `Scheduled task activated: ${job.title}.`, 'human')
      mark(t, 'Scheduled start')
      t = proc(t, 0.7, 'orch', 'human', 'local', 'Scheduler wakes the orchestrator', job.id)
    } else {
      ev(t, `Objective submitted: ${job.title}.`, 'human')
      mark(t, 'Objective submitted')
      t = seg(t, 1.6, 'human', 'orch', 'human', job.id)
    }
    ev(
      t,
      `Local orchestrator scores the objective and decomposes it into ${job.tasks.length} subtasks.`,
      'local',
    )
    mark(t, 'Decompose')
    t = proc(t, 1.5, 'orch', 'local', 'local', 'Scoring and decomposing the objective', job.id)

    const agents = AGENT_ORDER.filter((a) => job.tasks.some((k) => k.agent === a || k.with === a))
    const online = agents.filter((a) => s.agentOn[a])
    const offline = agents.filter((a) => !s.agentOn[a])
    if (online.length) {
      ev(t, `Subtasks dispatched to ${online.map((a) => AGENTS[a].name).join(', ')}.`, 'human')
      mark(t, 'Dispatch')
    }
    for (const a of offline) {
      ev(t, `${AGENTS[a].name} is offline. The orchestrator's general runtime takes its subtasks, more slowly.`, 'pending')
    }
    const dispatchAt = t
    let dispatchEnd = t
    for (const a of online) dispatchEnd = seg(t, 1.2, 'orch', a, 'human', job.id)

    jobStates.push({ job, dispatchEnd, dispatchAt, ends: {}, firstStart: {}, lastEnd: {} })

    if (job.scheduled) {
      for (const a of online) span(a, Math.max(0, job.at - 9 * ts), job.at, 'scheduled')
    }
  }

  /* ---- task execution ---- */
  const runTask = (js: JobState, task: TaskDef, t0: number): number => {
    const job = js.job
    const on = s.agentOn[task.agent]
    const node: NodeId = on ? task.agent : 'orch'
    const slow = on ? 1 : 1.5
    const who = on ? AGENTS[task.agent].name : 'Orchestrator runtime'
    const base = (task.base ?? 2.4) * slow
    const need = clamp((task.cx ?? 0.5) * (0.5 + s.complexity / 100), 0.05, 1.5)
    const run: TaskRun = {
      id: task.id,
      job: job.id,
      jobTitle: job.title,
      title: task.title,
      agent: task.agent,
      node,
      t0,
      t1: t0,
      route: 'local',
      reason: '',
      sens: task.sens,
      cost: 0,
      need: task.type === 'infer' ? need : undefined,
    }
    runs.push(run)
    mark(t0, task.title)

    const localInfer = (t: number, stale: boolean): number => {
      if (!s.on.models) ev(t, `Local models are offline. ${who} falls back to a slow rule-based path.`, 'pending')
      else if (stale) ev(t, `${who} proceeds with cached knowledge. Results may be out of date.`, 'pending')
      const d = base * (0.6 + need * 0.8) * capK * (s.on.models ? 1 : 2.2)
      const a = seg(t, HOP, node, 'models', 'local', job.id, task.id)
      const b = proc(a, d, 'models', 'local', 'local', task.title, job.id, task.id, task.agent)
      const c = seg(b, HOP, 'models', node, 'local', job.id, task.id)
      span(node, t, c, 'working', task.title)
      return c
    }

    if (task.type === 'vault') {
      if (!s.on.vault) {
        ev(t0, `Vault is switched off. ${who} continues without ${task.payload ?? 'private context'}.`, 'pending')
        run.route = 'skipped'
        run.reason = 'Vault offline'
        return (run.t1 = t0 + 0.3 * ts)
      }
      ev(t0, `${who} retrieves ${task.payload ?? 'records'} from the Private Knowledge Vault.`, 'vault')
      const a = seg(t0, HOP, node, 'vault', 'vault', job.id, task.id)
      const b = proc(a, 0.9 * slow, 'vault', 'vault', 'local', task.title, job.id, task.id, task.agent)
      const c = seg(b, HOP, 'vault', node, 'vault', job.id, task.id)
      count(b, 'mb', task.mb ?? 4)
      span(node, t0, c, 'working', task.title)
      run.route = 'vault'
      run.reason = 'Authorized local retrieval. Data stays on the machine.'
      return (run.t1 = c)
    }

    if (task.type === 'code') {
      ev(t0, `${who}: ${task.title}.`, 'local')
      const a = seg(t0, HOP, node, 'runtime', 'local', job.id, task.id)
      const b = proc(a, base * capK, 'runtime', 'local', 'local', task.title, job.id, task.id, task.agent)
      const c = seg(b, HOP, 'runtime', node, 'local', job.id, task.id)
      span(node, t0, c, 'working', task.title)
      run.route = 'runtime'
      run.reason = 'Code runs in the local sandbox.'
      return (run.t1 = c)
    }

    if (task.type === 'collab') {
      const partner = task.with!
      const pNode: NodeId = s.agentOn[partner] ? partner : 'orch'
      if (pNode === node) {
        run.route = 'skipped'
        run.reason = 'Both sides are handled by the orchestrator runtime.'
        return (run.t1 = t0 + 0.2 * ts)
      }
      ev(t0, `${who} and ${s.agentOn[partner] ? AGENTS[partner].name : 'the orchestrator runtime'}: ${lc(task.title)}.`, 'collab')
      const a = seg(t0, HOP, node, pNode, 'collab', job.id, task.id)
      const b = proc(a, 0.8, pNode, 'collab', 'local', task.title, job.id, task.id, partner)
      const c = seg(b, HOP * 0.9, pNode, node, 'collab', job.id, task.id)
      span(node, t0, c, 'collab', task.title)
      span(pNode, t0, c, 'collab', task.title)
      run.route = 'collab'
      run.reason = 'Agents exchange authorized information locally.'
      return (run.t1 = c)
    }

    if (task.type === 'leak') {
      if (!cloudOK) {
        run.route = 'skipped'
        run.reason = cloudOffReason
        return (run.t1 = t0)
      }
      ev(t0, `${who} drafts an outbound request that contains ${task.payload}.`, 'pending')
      const a = seg(t0, GHOP, node, 'gateway', 'pending', job.id, task.id)
      const b = proc(a, 0.9, 'gateway', 'pending', 'gateway', 'Sensitive information detection', job.id, task.id, task.agent)
      ev(b, `Privacy gateway detects ${task.payload}. Transfer blocked and written to the audit log.`, 'blocked')
      count(b, 'blocked', 1)
      const c = seg(b, GHOP, 'gateway', node, 'blocked', job.id, task.id)
      ev(c, `${who} rewrites the request without private identifiers.`, 'local')
      span(node, t0, c, 'cloud', task.title)
      run.route = 'blocked'
      run.reason = 'Sensitive data detected at the gateway. Blocked by policy.'
      return (run.t1 = c)
    }

    /* ---- infer: the routing decision ---- */
    const sens: Sens = task.sens ?? 'internal'
    let route: 'local' | 'cloud' = 'local'
    let reason = ''
    if (sens === 'private') {
      reason = 'Private data: processed locally by policy.'
    } else if (!cloudOK) {
      reason = cloudOffReason + '.'
    } else if (task.fresh) {
      route = 'cloud'
      reason = 'Needs current information the local model does not have.'
    } else if (s.mode === 'cloud-first') {
      route = 'cloud'
      reason = 'Cloud First: non-sensitive task sent to remote compute.'
    } else if (need > cap + 0.12) {
      route = 'cloud'
      reason = `Complexity ${Math.round(need * 100)} exceeds local model capability ${Math.round(cap * 100)}.`
    } else if (s.capacity < 25 && need > 0.5 && sens === 'public') {
      route = 'cloud'
      reason = 'Local compute is saturated; public task offloaded.'
    } else {
      reason = `Within local model capability (${Math.round(need * 100)} of ${Math.round(cap * 100)}).`
    }
    const cost = Math.round(4 + need * 10)
    if (route === 'cloud' && spent + cost > s.budget) {
      route = 'local'
      reason = `Cloud budget exhausted (${spent} of ${s.budget} credits used).`
      ev(t0, `Cloud budget exhausted. "${task.title}" stays local.`, 'pending')
    }

    if (route === 'local') {
      if (sens === 'private') ev(t0, `${who}: ${lc(task.title)} on the local model.`, 'local')
      else ev(t0, `${who}: ${lc(task.title)} locally. ${reason}`, 'local')
      run.route = 'local'
      run.reason = reason
      return (run.t1 = localInfer(t0, !!task.fresh))
    }

    // Cloud route: everything passes the gateway first.
    ev(t0, `${who} requests cloud assistance: ${lc(task.title)}. ${reason}`, 'cloud')
    const tA = seg(t0, GHOP, node, 'gateway', 'cloud', job.id, task.id)
    const tG = proc(tA, 0.9, 'gateway', 'pending', 'gateway', 'Classifying outbound request', job.id, task.id, task.agent)
    span(node, t0, tG, 'cloud', task.title)
    const sanitize = sens === 'internal' && s.strictness >= 34
    const payload = task.payload ?? 'request text'

    if (sens === 'internal' && s.strictness >= 90 && !task.forceApproval) {
      ev(tG, `Privacy gateway blocks internal data at strictness ${s.strictness}. Task returns to the local model.`, 'blocked')
      count(tG, 'blocked', 1)
      const back = seg(tG, GHOP, 'gateway', node, 'blocked', job.id, task.id)
      span(node, tG, back, 'cloud', task.title)
      run.route = 'local'
      run.reason = 'Blocked at the gateway by strict privacy policy; handled locally.'
      return (run.t1 = localInfer(back, !!task.fresh))
    }

    const needApproval =
      !!task.forceApproval ||
      s.approval === 'always' ||
      (s.approval === 'consequential' && (!!task.consequential || (sens === 'internal' && s.strictness >= 67)))

    let t = tG
    if (needApproval) {
      const id = `${sc.id}:${job.id}:${task.id}`
      const d = decisions[id]
      const hold: Hold = {
        id,
        t: tG,
        agent: task.agent,
        node,
        title: task.title,
        payload,
        cls: sens,
        sanitized: sanitize,
        cost,
        kb: task.kb ?? 2,
        consequential: !!task.consequential,
        decision: d?.decision,
        resolvedAt: d ? Math.max(d.at, tG) : undefined,
      }
      holds.push(hold)
      ev(
        tG,
        `Gateway holds "${task.title}" for the owner. ${task.consequential ? 'It has real-world consequences.' : 'Policy requires approval.'}`,
        'pending',
      )
      if (!d) {
        span(node, tG, Infinity, 'awaiting', task.title)
        run.route = 'cloud'
        run.reason = 'Held at the gateway, awaiting human approval.'
        return (run.t1 = Infinity)
      }
      const tR = hold.resolvedAt!
      span(node, tG, tR, 'awaiting', task.title)
      if (d.decision === 'deny') {
        ev(tR, `Owner denied the transfer. "${task.title}" is not sent; a local draft is prepared instead.`, 'blocked')
        count(tR, 'blocked', 1)
        const back = seg(tR, GHOP, 'gateway', node, 'blocked', job.id, task.id)
        span(node, tR, back, 'cloud', task.title)
        run.route = 'local'
        run.reason = 'Owner denied the cloud transfer; handled locally.'
        return (run.t1 = localInfer(back, true))
      }
      ev(tR, `Owner approved the transfer.`, 'human')
      t = seg(tR, 0.9, 'human', 'gateway', 'human', job.id, task.id)
      span(node, tR, t, 'awaiting', task.title)
    }

    spent += cost
    run.cost = cost
    if (sens === 'public') ev(t, `Privacy gateway authorizes public-data request.`, 'cloud')
    else if (sanitize) ev(t, `Gateway minimizes the request (sends only: ${payload}) and authorizes it.`, 'cloud')
    else ev(t, `Gateway authorizes the internal request under the relaxed policy.`, 'cloud')
    count(t, 'authorized', 1)
    count(t, 'kb', task.kb ?? 2)
    count(t, 'credits', cost)
    const c1 = seg(t, 1.5, 'gateway', 'cloud', 'cloud', job.id, task.id)
    const c2 = proc(c1, base * (0.55 + need * 0.4), 'cloud', 'cloud', 'cloud', task.title, job.id, task.id, task.agent)
    ev(c2, `Perplexity Cloud returns results for "${lc(task.title)}".`, 'cloud')
    const c3 = seg(c2, 1.5, 'cloud', 'gateway', 'cloud', job.id, task.id)
    const c4 = proc(c3, 0.45, 'gateway', 'cloud', 'gateway', 'Logging inbound response', job.id, task.id, task.agent)
    const c5 = seg(c4, GHOP, 'gateway', node, 'cloud', job.id, task.id)
    span(node, t, c5, 'cloud', task.title)
    run.route = 'cloud'
    run.reason = reason + (sanitize ? ' Request minimized at the gateway.' : '')
    return (run.t1 = c5)
  }

  /* ---- global scheduler: dependency-aware, parallel across agents ---- */
  interface Pending {
    js: JobState
    task: TaskDef
  }
  const pending: Pending[] = []
  for (const js of jobStates) for (const task of js.job.tasks) pending.push({ js, task })

  while (pending.length) {
    let best = -1
    let bestT = Infinity
    for (let i = 0; i < pending.length; i++) {
      const { js, task } = pending[i]
      const deps = task.deps ?? []
      if (deps.some((d) => js.ends[d] === undefined)) continue
      const key = s.agentOn[task.agent] ? task.agent : 'orch'
      let ready = Math.max(js.dispatchEnd, free[key] ?? 0)
      for (const d of deps) ready = Math.max(ready, js.ends[d])
      if (task.type === 'collab' && task.with) {
        const pk = s.agentOn[task.with] ? task.with : 'orch'
        ready = Math.max(ready, free[pk] ?? 0)
      }
      if (ready < bestT || best === -1) {
        best = i
        bestT = ready
      }
    }
    if (best === -1) break
    const { js, task } = pending.splice(best, 1)[0]
    if (!isFinite(bestT)) {
      js.ends[task.id] = Infinity
      continue
    }
    const end = runTask(js, task, bestT)
    js.ends[task.id] = end
    const key = s.agentOn[task.agent] ? task.agent : 'orch'
    if (isFinite(end)) {
      free[key] = Math.max(free[key] ?? 0, end)
      if (task.type === 'collab' && task.with) {
        const pk = s.agentOn[task.with] ? task.with : 'orch'
        free[pk] = Math.max(free[pk] ?? 0, end)
      }
    } else {
      free[key] = Infinity
    }
    const a = task.agent
    if (s.agentOn[a]) {
      if (js.firstStart[a] === undefined) js.firstStart[a] = bestT
      js.lastEnd[a] = Math.max(js.lastEnd[a] ?? 0, end)
    }
    if (task.with && s.agentOn[task.with]) {
      const w = task.with
      if (js.firstStart[w] === undefined) js.firstStart[w] = bestT
      js.lastEnd[w] = Math.max(js.lastEnd[w] ?? 0, end)
    }
  }

  /* ---- delivery ---- */
  for (const js of jobStates) {
    const { job } = js
    const agents = Object.keys(js.firstStart) as AgentId[]
    for (const a of agents) span(a, js.dispatchAt, js.firstStart[a]!, 'planning', 'Receiving subtasks')
    const ends = job.tasks.map((k) => js.ends[k.id] ?? Infinity)
    const tEnd = ends.length ? Math.max(...ends) : js.dispatchEnd
    if (!isFinite(tEnd) || !job.tasks.length) continue
    const multi = agents.length > 1
    let t = tEnd
    if (agents.length) {
      ev(t, multi ? `Agents send their results to the orchestrator.` : `${AGENTS[agents[0]].name} returns its result to the orchestrator.`, multi ? 'collab' : 'local')
      mark(t, 'Results converge')
      let e = t
      for (const a of agents) e = seg(t, HOP, a, 'orch', multi ? 'collab' : 'local', job.id)
      t = e
    }
    ev(t, `Orchestrator synthesizes the output: ${job.deliverable}.`, multi ? 'collab' : 'local')
    t = proc(t, 1.2, 'orch', multi ? 'collab' : 'local', 'local', `Synthesizing: ${job.deliverable}`, job.id)
    t = seg(t, 1.2, 'orch', 'output', 'output', job.id)
    t = proc(t, 0.4, 'output', 'output', 'local', `Packaging: ${job.deliverable}`, job.id)
    t = seg(t, 1.0, 'output', 'human', 'output', job.id)
    ev(t, `${job.deliverable} delivered to the Command Center.`, 'output')
    mark(t, 'Delivered')
    count(t, 'deliver', 1)
    for (const a of agents) span(a, js.lastEnd[a] ?? tEnd, t + 3 * ts, 'done', job.deliverable)
  }

  events.sort((a, b) => a.t - b.t)
  counters.sort((a, b) => a.t - b.t)
  const uniq: Marker[] = []
  for (const m of markers.sort((a, b) => a.t - b.t)) {
    if (!uniq.length || m.t - uniq[uniq.length - 1].t > 0.25) uniq.push(m)
  }

  let duration = 0
  for (const x of segs) if (isFinite(x.t1)) duration = Math.max(duration, x.t1)
  for (const x of procs) if (isFinite(x.t1)) duration = Math.max(duration, x.t1)
  for (const x of holds) duration = Math.max(duration, x.resolvedAt ?? x.t)
  duration = Math.max(duration + (sc.jobs.length ? 1.5 : 0), sc.minDuration ?? 0)

  const usedCloud = procs.some((p) => p.where === 'cloud') || holds.length > 0
  const agentCount = new Set(runs.map((r) => r.agent)).size
  const pathway: Plan['pathway'] = !sc.jobs.length ? null : !usedCloud ? 'A' : agentCount > 1 ? 'C' : 'B'

  return {
    scenario: sc,
    segs,
    procs,
    events,
    spans,
    holds,
    runs,
    counters,
    markers: uniq,
    duration,
    pathway,
    involved,
    budget: s.budget,
  }
}

/* ------------------------------------------------------------------ */
/* Reading a plan at time t                                            */
/* ------------------------------------------------------------------ */

const STATUS_RANK: Record<AgentStatus, number> = {
  idle: 0,
  scheduled: 1,
  done: 2,
  planning: 3,
  working: 4,
  collab: 5,
  cloud: 6,
  awaiting: 7,
}

export interface Metrics {
  localUtil: number
  cloudUtil: number
  activeAgents: number
  inProgress: number
  completed: number
  totalTasks: number
  pendingApprovals: number
  localShare: number
  cloudShare: number
  credits: number
  budget: number
  localMB: number
  authorized: number
  authorizedKB: number
  blocked: number
  delivered: number
}

export interface Snapshot {
  t: number
  status: Record<AgentId, { status: AgentStatus; note?: string }>
  activeSegs: Seg[]
  activeProcs: Proc[]
  pendingHolds: Hold[]
  eventCount: number
  metrics: Metrics
  progress: number
  finished: boolean
}

export function agentStatusAt(plan: Plan, t: number) {
  const out = {} as Record<AgentId, { status: AgentStatus; note?: string }>
  for (const a of AGENT_ORDER) out[a] = { status: 'idle' }
  for (const sp of plan.spans) {
    if (t >= sp.t0 && t < sp.t1) {
      const cur = out[sp.agent]
      if (STATUS_RANK[sp.status] >= STATUS_RANK[cur.status]) out[sp.agent] = { status: sp.status, note: sp.note }
    }
  }
  return out
}

export function derive(plan: Plan, t: number, s: Settings): Snapshot {
  const activeSegs = plan.segs.filter((x) => t >= x.t0 && t < x.t1)
  const activeProcs = plan.procs.filter((x) => t >= x.t0 && t < x.t1)
  const pendingHolds = plan.holds.filter((h) => !h.decision && t >= h.t)
  const status = agentStatusAt(plan, t)

  let eventCount = 0
  while (eventCount < plan.events.length && plan.events[eventCount].t <= t) eventCount++

  const sum = (key: CounterKey) => {
    let v = 0
    for (const c of plan.counters) if (c.key === key && c.t <= t) v += c.v
    return v
  }

  const capF = 0.45 + (s.capacity / 100) * 0.9
  const W: Partial<Record<NodeId, number>> = { models: 34, runtime: 24, orch: 14, vault: 9, gateway: 5 }
  let local = 6 + 2 * Math.sin(t * 1.3)
  let cloud = 0
  for (const p of activeProcs) {
    if (p.where === 'cloud') cloud += 36
    else local += (W[p.node] ?? 8) / capF
  }
  for (const x of activeSegs) if (x.kind === 'cloud') cloud += 3

  let localWork = 0
  let cloudWork = 0
  for (const p of plan.procs) {
    if (p.t0 >= t) continue
    const d = Math.min(t, p.t1) - p.t0
    if (p.where === 'cloud') cloudWork += d
    else if (p.node === 'models' || p.node === 'runtime' || p.node === 'orch') localWork += d
  }
  const totalWork = localWork + cloudWork

  const real = plan.runs.filter((r) => r.route !== 'skipped')
  const completed = real.filter((r) => r.t1 <= t).length
  const inProgress = real.filter((r) => r.t0 <= t && r.t1 > t).length
  const activeAgents = AGENT_ORDER.filter((a) => !['idle', 'done', 'scheduled'].includes(status[a].status)).length

  const metrics: Metrics = {
    localUtil: clamp(Math.round(local), 0, 100),
    cloudUtil: clamp(Math.round(cloud), 0, 100),
    activeAgents,
    inProgress,
    completed,
    totalTasks: real.length,
    pendingApprovals: pendingHolds.length,
    localShare: totalWork > 0 ? Math.round((localWork / totalWork) * 100) : 100,
    cloudShare: totalWork > 0 ? 100 - Math.round((localWork / totalWork) * 100) : 0,
    credits: sum('credits'),
    budget: plan.budget,
    localMB: sum('mb'),
    authorized: sum('authorized'),
    authorizedKB: sum('kb'),
    blocked: sum('blocked'),
    delivered: sum('deliver'),
  }

  return {
    t,
    status,
    activeSegs,
    activeProcs,
    pendingHolds,
    eventCount,
    metrics,
    progress: plan.duration > 0 ? clamp(t / plan.duration, 0, 1) : 0,
    finished: plan.duration > 0 && t >= plan.duration && pendingHolds.length === 0,
  }
}

export function clockString(sc: ScenarioDef, t: number) {
  const total = Math.floor(sc.clock0 + t * sc.clockScale)
  const day = ((total % 86400) + 86400) % 86400
  const hh = Math.floor(day / 3600)
  const mm = Math.floor((day % 3600) / 60)
  const ss = day % 60
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(hh)}:${p(mm)}:${p(ss)}`
}

/** Hour of day (0..24) at time t, for the day/night cycle. */
export function hourAt(sc: ScenarioDef, t: number) {
  const total = sc.clock0 + t * sc.clockScale
  return (((total % 86400) + 86400) % 86400) / 3600
}
