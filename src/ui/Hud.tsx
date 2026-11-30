import { useEffect, useRef } from 'react'
import { Ban, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Github, Pause, Play, ScrollText, ShieldAlert, SkipForward, Volume2, VolumeX, X } from 'lucide-react'
import { live, useSnapshot, useStore } from '../store'
import { voiceState } from '../narration'
import { realSeconds } from '../sim/pace'
import { CREATOR_URL, REPO_URL } from '../config'
import { clockString } from '../sim/engine'
import { INTRO_CLOSE_AT, INTRO_TITLE_END, TOUR } from '../sim/scenarios'
import { AGENTS, KIND_COLOR, KIND_LABEL, type Kind } from '../sim/world'

const css = (c: string) => ({ ['--c' as string]: c })

/* ------------------------------------------------------------------ */
/* Live metrics                                                        */
/* ------------------------------------------------------------------ */

function Meter({ label, value, c }: { label: string; value: number; c: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[11.5px] text-soft">{label}</span>
        <span className="num text-[11.5px]">{value}%</span>
      </div>
      <div className="bar mt-0.5" style={css(c)}>
        <span style={{ width: `${value}%` }} />
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-line py-[3px]">
      <span className="text-[11.5px] text-soft">{label}</span>
      <span className="num text-[11.5px]">{value}</span>
    </div>
  )
}

export function MetricsHud() {
  const snap = useSnapshot()
  const open = useStore((s) => s.metricsOpen)
  const toggle = useStore((s) => s.toggle)
  const mode = useStore((s) => s.settings.mode)
  const m = snap.metrics
  const modeLabel = { 'local-only': 'Local Only', 'local-first': 'Local First', 'cloud-first': 'Cloud First' }[mode]
  return (
    <section className="float absolute left-3 top-3 z-20 w-[236px] max-w-[calc(100%-24px)] p-2.5" aria-label="Simulated live metrics">
      <button type="button" className="flex w-full items-center justify-between gap-2 text-left" onClick={() => toggle('metricsOpen')} aria-expanded={open}>
        <span className="eyebrow">Live metrics · simulated</span>
        {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
      </button>
      <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1.5">
        <Meter label="Local load" value={m.localUtil} c="var(--local)" />
        <Meter label="Cloud load" value={m.cloudUtil} c="var(--cloud)" />
      </div>
      <div className="mt-1.5 flex flex-wrap gap-1">
        <span className="pill" style={css('#25272b')}>
          {modeLabel}
        </span>
        <span className="pill" style={css(KIND_COLOR.collab)}>
          <i />
          {m.activeAgents} active
        </span>
        <span className="pill" style={css(KIND_COLOR.local)}>
          <i />
          {m.completed}/{m.totalTasks} tasks
        </span>
        {m.pendingApprovals > 0 && (
          <span className="pill" style={css(KIND_COLOR.pending)}>
            <i />
            {m.pendingApprovals} approval
          </span>
        )}
      </div>
      {open && (
        <div className="mt-2">
          <Stat label="Active agents" value={m.activeAgents} />
          <Stat label="Tasks in progress" value={m.inProgress} />
          <Stat label="Completed tasks" value={`${m.completed} of ${m.totalTasks}`} />
          <Stat label="Pending approvals" value={m.pendingApprovals} />
          <div className="border-t border-line py-1">
            <div className="flex items-baseline justify-between">
              <span className="text-[11.5px] text-soft">Workload: local vs cloud</span>
              <span className="num text-[11.5px]">
                {m.localShare} / {m.cloudShare}
              </span>
            </div>
            <div className="mt-0.5 flex h-[5px] overflow-hidden rounded-full bg-[var(--paper-deep)]">
              <span style={{ width: `${m.localShare}%`, background: 'var(--local)' }} />
              <span style={{ width: `${m.cloudShare}%`, background: 'var(--cloud)' }} />
            </div>
          </div>
          <Stat label="Cloud credits used" value={`${m.credits} of ${m.budget}`} />
          <Stat label="Data retained locally" value={`${m.localMB} MB`} />
          <Stat label="Authorized transfers" value={`${m.authorized} (${m.authorizedKB} KB)`} />
          <Stat label="Blocked transfers" value={m.blocked} />
          <Stat label="Outputs delivered" value={m.delivered} />
          <p className="mt-1 text-[10.5px] leading-snug text-faint">Every figure is simulated for illustration.</p>
        </div>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Event log                                                           */
/* ------------------------------------------------------------------ */

/** Full log, docked at the bottom of the right panel. */
export function EventLog() {
  const snap = useSnapshot()
  const plan = useStore((s) => s.plan)
  const open = useStore((s) => s.logOpen)
  const toggle = useStore((s) => s.toggle)
  const box = useRef<HTMLOListElement>(null)
  const events = plan.events.slice(0, snap.eventCount)

  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [snap.eventCount, open])

  return (
    <section className="flex-none border-t border-line bg-[var(--panel-raised)]" aria-label="Event log">
      <button type="button" className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left" onClick={() => toggle('logOpen')} aria-expanded={open}>
        <span className="eyebrow flex items-center gap-1.5">
          <ScrollText size={12} aria-hidden /> Event log · {events.length} {events.length === 1 ? 'entry' : 'entries'}
        </span>
        {open ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
      </button>
      {open && (
        <ol ref={box} className="scroll h-[176px] space-y-1 px-3.5 pb-3">
          {events.length === 0 && <li className="text-[12px] text-faint">Decisions are explained here as they happen.</li>}
          {events.map((e, i) => (
            <li key={i} className="grid grid-cols-[54px_8px_1fr] items-baseline gap-1.5 text-[11.5px] leading-snug">
              <span className="num text-[10.5px] text-faint">{clockString(plan.scenario, e.t)}</span>
              <span className="dot translate-y-[1px]" style={css(e.kind === 'info' ? '#8d8a82' : KIND_COLOR[e.kind as Kind])} />
              <span>{e.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

/** The most recent decision, floating over the scene so the story is visible without the panel. */
export function EventTicker() {
  const snap = useSnapshot()
  const plan = useStore((s) => s.plan)
  const e = plan.events[snap.eventCount - 1]
  if (!e) return null
  const open = () => useStore.setState({ rightOpen: true, logOpen: true })
  return (
    <button
      type="button"
      className="float absolute bottom-3 left-3 z-20 flex max-w-[min(560px,calc(100%-24px))] items-baseline gap-2 px-2.5 py-1.5 text-left"
      onClick={open}
      title="Open the event log"
      aria-live="polite"
    >
      <span className="num text-[10.5px] text-faint">{clockString(plan.scenario, e.t)}</span>
      <span className="dot translate-y-[1px]" style={css(e.kind === 'info' ? '#8d8a82' : KIND_COLOR[e.kind as Kind])} />
      <span className="text-[12px] leading-snug">{e.text}</span>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Human approval                                                      */
/* ------------------------------------------------------------------ */

export function ApprovalDialog() {
  const snap = useSnapshot()
  const decide = useStore((s) => s.decide)
  const tour = useStore((s) => s.tour)
  const intro = useStore((s) => s.intro)
  const hold = intro ? undefined : snap.pendingHolds[0]
  const ref = useRef<HTMLButtonElement>(null)
  const id = hold?.id
  useEffect(() => {
    if (id && !useStore.getState().tour.active) ref.current?.focus()
  }, [id])
  if (!hold) return null
  const left = tour.active && tour.holdSince !== null ? Math.max(0, Math.ceil(6 - (live.time - tour.holdSince))) : null
  return (
    <div
      role="alertdialog"
      aria-labelledby="approval-title"
      aria-describedby="approval-body"
      className="float absolute left-1/2 top-3 z-40 w-[400px] max-w-[calc(100%-24px)] -translate-x-1/2 border-[var(--pending)] p-3"
      style={{ borderColor: 'var(--pending)' }}
    >
      <div className="flex items-start gap-2.5">
        <span className="grid h-8 w-8 flex-none place-items-center rounded-lg text-white" style={{ background: 'var(--pending)' }}>
          <ShieldAlert size={17} aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="eyebrow">Held at the privacy gateway{live.ownerAway ? ' · sent to your phone' : ''}</p>
          <h2 id="approval-title" className="h-display text-[15.5px] leading-snug">
            {AGENTS[hold.agent].name} asks to send data to the cloud
          </h2>
        </div>
      </div>
      <dl id="approval-body" className="mt-2 grid grid-cols-[92px_1fr] gap-x-2 gap-y-1 text-[12px]">
        <dt className="text-faint">Request</dt>
        <dd>{hold.title}</dd>
        <dt className="text-faint">Would send</dt>
        <dd>
          {hold.payload} <span className="num text-faint">(~{hold.kb} KB)</span>
        </dd>
        <dt className="text-faint">Classified</dt>
        <dd>
          {hold.cls === 'public' ? 'Public' : 'Internal'}
          {hold.sanitized ? ', minimized by the gateway' : ''}
          {hold.consequential ? '. Has real-world consequences.' : ''}
        </dd>
        <dt className="text-faint">Destination</dt>
        <dd>
          Perplexity Cloud <span className="num text-faint">· est. {hold.cost} credits</span>
        </dd>
      </dl>
      <div className="mt-2.5 flex gap-2">
        <button ref={ref} type="button" className="btn btn-primary flex-1" onClick={() => decide(hold.id, 'approve')}>
          <Check size={14} /> Approve transfer
        </button>
        <button type="button" className="btn flex-1" onClick={() => decide(hold.id, 'deny')}>
          <Ban size={14} /> Deny, keep it local
        </button>
      </div>
      {left !== null && <p className="mt-1.5 text-center text-[11px] text-faint">The tour approves this for you in {left} s.</p>}
      {snap.pendingHolds.length > 1 && <p className="mt-1.5 text-center text-[11px] text-faint">{snap.pendingHolds.length - 1} more waiting.</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Guided tour captions                                                */
/* ------------------------------------------------------------------ */

export function TourCaption() {
  const snap = useSnapshot()
  const tour = useStore((s) => s.tour)
  const plan = useStore((s) => s.plan)
  const { tourGo, endTour } = useStore.getState()
  if (!tour.active) return null
  const sc = plan.scenario
  const caps = sc.captions ?? []
  let text = caps[0]?.text ?? ''
  for (const c of caps) if (snap.t >= c.at) text = c.text
  const last = tour.chapter === TOUR.length - 1
  return (
    <section className="float absolute bottom-3 left-1/2 z-30 w-[560px] max-w-[calc(100%-24px)] -translate-x-1/2 p-3" aria-label="Guided tour">
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow">
          Chapter {tour.chapter + 1} of {TOUR.length}
        </p>
        <div className="flex items-center gap-1">
          {TOUR.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className="h-1.5 rounded-full transition-all"
              style={{ width: i === tour.chapter ? 22 : 8, background: i <= tour.chapter ? 'var(--ink)' : 'var(--line)' }}
              onClick={() => tourGo(i)}
              aria-label={`Go to chapter ${i + 1}`}
              title={c.title}
            />
          ))}
          <button type="button" className="icon-btn ml-1 !h-6 !min-w-6 !px-1" onClick={endTour} aria-label="Exit the tour" title="Exit the tour (Esc)">
            <X size={14} />
          </button>
        </div>
      </div>
      <h2 className="h-display mt-0.5 text-[16px] leading-snug">{sc.title.replace(/^Chapter \d: /, '')}</h2>
      <p className="mt-1 min-h-[38px] text-[13px] leading-snug text-soft" aria-live="polite">
        {text}
      </p>
      <div className="mt-2 flex items-center gap-2">
        <div className="bar flex-1">
          <span style={{ width: `${snap.progress * 100}%` }} />
        </div>
        <button type="button" className="btn !h-7" onClick={() => tourGo(tour.chapter - 1)} disabled={tour.chapter === 0}>
          <ChevronLeft size={14} /> Back
        </button>
        {last ? (
          <button type="button" className="btn btn-primary !h-7" onClick={endTour}>
            Finish
          </button>
        ) : (
          <button type="button" className="btn btn-primary !h-7" onClick={() => tourGo(tour.chapter + 1)}>
            Next <ChevronRight size={14} />
          </button>
        )}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Night tint and owner status for the 24-hour run                     */
/* ------------------------------------------------------------------ */

export function DayOverlay() {
  useStore((s) => s.tick)
  const day = useStore((s) => s.plan.scenario.day)
  const night = 1 - live.daylight
  return (
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10"
        style={{ background: '#2b3350', opacity: night * 0.42, mixBlendMode: 'multiply', transition: 'opacity .3s linear' }}
      />
      {day && (
        <div className="float absolute right-3 top-3 z-20 px-2.5 py-1.5 text-[12px]">
          <span className="eyebrow mr-2">Owner</span>
          <span className="pill" style={css(live.ownerAway ? '#7d8794' : KIND_COLOR.human)}>
            <i />
            {live.ownerAway ? 'Away' : 'At the desk'}
          </span>
        </div>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Intro explainer: title card, captions, closing card                 */
/* ------------------------------------------------------------------ */

export function IntroOverlay() {
  const intro = useStore((s) => s.intro)
  const gate = useStore((s) => s.introGate)
  const voice = useStore((s) => s.voice)
  const voiceMuted = useStore((s) => s.voiceMuted)
  const playing = useStore((s) => s.playing)
  const plan = useStore((s) => s.plan)
  const snap = useSnapshot()
  const primary = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (intro) primary.current?.focus({ preventScroll: true })
  }, [intro, gate])
  if (!intro) return null
  const { endIntro, togglePlay, startIntro, toggleVoiceMuted } = useStore.getState()
  const t = snap.t
  const title = gate || t < INTRO_TITLE_END + 0.5
  const closing = !gate && t >= INTRO_CLOSE_AT
  let cap = undefined as undefined | NonNullable<typeof plan.scenario.captions>[number]
  for (const c of plan.scenario.captions ?? []) if (t >= c.at) cap = c
  const accent = cap?.kind ? (cap.kind === 'output' ? '#25272b' : KIND_COLOR[cap.kind]) : '#25272b'
  const seconds = Math.round(realSeconds(plan.scenario, plan.duration) / 5) * 5

  return (
    <div className="intro absolute inset-0 z-40" role="region" aria-label="Intro explainer">
      <div aria-hidden className="intro-scrim" />

      {title && (
        <div className={`intro-card ${!gate && t > INTRO_TITLE_END - 0.4 ? 'is-out' : ''}`}>
          <p className="eyebrow">An interactive explainer</p>
          <h1 className="h-display intro-h1">Local First</h1>
          <p className="h-display intro-h2">The Personal AI Ecosystem</p>
          <p className="intro-sub">Your Infrastructure. Your Intelligence. Your Digital Workforce.</p>
          {gate && (
            <div className="mt-5 flex flex-col items-center gap-2">
              <button ref={primary} type="button" className="btn btn-primary !h-11 !px-5 !text-[15px]" onClick={() => startIntro({ voice: true })}>
                <Play size={17} /> Play the intro
              </button>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" className="btn" onClick={() => startIntro({ voice: false })}>
                  <VolumeX size={14} /> Play without sound
                </button>
                <button type="button" className="btn" onClick={endIntro}>
                  Skip to the app <SkipForward size={14} />
                </button>
              </div>
              <p className="text-[11.5px] text-faint">Narrated, with captions. About {seconds} seconds.</p>
              <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                <a className="intro-link" href={REPO_URL} target="_blank" rel="noopener noreferrer">
                  <Github size={13} aria-hidden /> Source on GitHub
                </a>
                <a className="intro-link" href={CREATOR_URL} target="_blank" rel="noopener noreferrer">
                  Created by Serpico.ai
                </a>
              </p>
            </div>
          )}
        </div>
      )}

      {closing && (
        <div className="intro-card">
          <p className="h-display intro-close">
            <span>Local First.</span>
            <span>Cloud on Demand.</span>
            <span>Human in Control.</span>
          </p>
          <p className="intro-sub">The model is yours to run. Opening the controls.</p>
        </div>
      )}

      {!title && !closing && cap && (
        <div className="intro-caption" key={cap.at} aria-live={voice ? 'off' : 'polite'}>
          {cap.kind && (
            <p className="eyebrow flex items-center justify-center gap-1.5" style={{ color: accent }}>
              <span className="dot" style={css(KIND_COLOR[cap.kind])} />
              {KIND_LABEL[cap.kind]}
            </p>
          )}
          <p className="h-display intro-line">{cap.text}</p>
        </div>
      )}

      {!gate && (
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          {voice && voiceState.failed && <span className="float px-2 py-1 text-[11.5px] text-soft">Sound was blocked by the browser. Captions only.</span>}
          {voice && !voiceState.failed && (
            <button type="button" className="btn" onClick={toggleVoiceMuted} aria-pressed={voiceMuted} aria-label={voiceMuted ? 'Unmute narration' : 'Mute narration'} title="Mute or unmute narration (M)">
              {voiceMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
            </button>
          )}
          <button type="button" className="btn" onClick={togglePlay} aria-label={playing ? 'Pause the intro' : 'Play the intro'} title="Pause or play (Space)">
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button ref={primary} type="button" className="btn btn-primary" onClick={endIntro} title="Skip to the app (Esc)">
            Skip intro <SkipForward size={14} />
          </button>
        </div>
      )}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--line)]">
        <div className="h-full bg-ink" style={{ width: `${snap.progress * 100}%`, transition: 'width .2s linear' }} />
      </div>
    </div>
  )
}
