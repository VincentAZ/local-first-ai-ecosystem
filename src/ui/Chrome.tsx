import { useEffect, useState } from 'react'
import {
  Activity,
  Compass,
  Home,
  Layers,
  Maximize,
  Minimize,
  Orbit,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Tags,
  Users,
  Waypoints,
  Workflow,
  ZoomIn,
  ZoomOut,
  Accessibility,
  Clapperboard,
  Github,
} from 'lucide-react'
import { CREATOR_URL, REPO_URL } from '../config'
import { clock, useSnapshot, useStore, type Nav, type ViewName } from '../store'
import { clockString } from '../sim/engine'

const NAV: { id: Nav; label: string; icon: typeof Compass }[] = [
  { id: 'explore', label: 'Explore', icon: Compass },
  { id: 'tour', label: 'Guided Tour', icon: PlayCircle },
  { id: 'scenarios', label: 'Scenarios', icon: Workflow },
  { id: 'workforce', label: 'Workforce', icon: Users },
  { id: 'architecture', label: 'Architecture', icon: Layers },
  { id: 'mission', label: 'Mission Control', icon: SlidersHorizontal },
]

export function TopBar() {
  const nav = useStore((s) => s.nav)
  const setNav = useStore((s) => s.setNav)
  const reduced = useStore((s) => s.reducedMotion)
  const toggle = useStore((s) => s.toggle)
  return (
    <header className="panel flex items-center gap-3 border-b px-3 py-2 sm:px-4">
      <div className="flex min-w-0 flex-col leading-tight">
        <h1 className="h-display truncate text-[14px] sm:text-[17px]">Local First — The Personal AI Ecosystem</h1>
        <p className="hidden truncate text-[11.5px] text-soft sm:block">Your Infrastructure. Your Intelligence. Your Digital Workforce.</p>
      </div>
      <nav aria-label="Views" className="scroll ml-auto flex flex-none items-center gap-0.5 overflow-x-auto sm:gap-1">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" className="icon-btn" aria-pressed={nav === id} onClick={() => setNav(id)}>
            <Icon size={15} aria-hidden />
            <span className="hidden lg:inline">{label}</span>
            <span className="sr-only lg:hidden">{label}</span>
          </button>
        ))}
      </nav>
      <button type="button" className="icon-btn" onClick={() => useStore.getState().startIntro({ voice: true })} title="Replay the narrated intro">
        <Clapperboard size={15} aria-hidden />
        <span className="hidden xl:inline">Intro</span>
        <span className="sr-only xl:hidden">Replay intro</span>
      </button>
      <a className="icon-btn" href={REPO_URL} target="_blank" rel="noopener noreferrer" title="Source code on GitHub">
        <Github size={15} aria-hidden />
        <span className="hidden xl:inline">GitHub</span>
        <span className="sr-only xl:hidden">Source code on GitHub</span>
      </a>
      <button
        type="button"
        className="icon-btn"
        aria-pressed={reduced}
        onClick={() => toggle('reducedMotion')}
        title="Reduced motion: instant camera moves, still machinery, fewer packets"
      >
        <Accessibility size={15} aria-hidden />
        <span className="hidden xl:inline">Reduced motion</span>
        <span className="sr-only xl:hidden">Reduced motion</span>
      </button>
    </header>
  )
}

/* ------------------------------------------------------------------ */
/* Bottom control bar                                                  */
/* ------------------------------------------------------------------ */

const SPEEDS = [0.5, 1, 2, 4]
const VIEWS: { id: ViewName; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'top', label: 'Top' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
]

function Timeline() {
  const snap = useSnapshot()
  const plan = useStore((s) => s.plan)
  const seek = useStore((s) => s.seek)
  const idle = plan.scenario.id === 'idle'
  const d = Math.max(plan.duration, 0.001)
  const pct = (snap.t / d) * 100
  const day = plan.scenario.day
  return (
    <div className="flex items-center gap-3">
      <span className="num w-[62px] text-[12px]" aria-label="Simulation clock">
        {idle ? '--:--:--' : clockString(plan.scenario, snap.t)}
      </span>
      <div className="relative flex-1">
        {day && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-[7px] h-1 rounded-full opacity-70"
            style={{
              background:
                'linear-gradient(to right,#3b4563 0%,#3b4563 22%,#e8b765 30%,#f3e6c4 45%,#f3e6c4 62%,#e89a5b 76%,#3b4563 86%,#3b4563 100%)',
            }}
          />
        )}
        <input
          id="timeline"
          type="range"
          min={0}
          max={d}
          step={0.01}
          value={Math.min(snap.t, d)}
          disabled={idle}
          aria-label="Timeline"
          onChange={(e) => seek(parseFloat(e.target.value))}
          style={{ ['--fill' as string]: `${pct}%`, position: 'relative' }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-x-[7px] top-[13px] h-2">
          {!day &&
            plan.markers.map((m, i) => (
              <span key={i} className="absolute h-1.5 w-px bg-faint" style={{ left: `${(m.t / d) * 100}%` }} title={m.label} />
            ))}
          {day &&
            [0, 3, 6, 9, 12, 15, 18, 21, 24].map((h) => (
              <span key={h} className="num absolute -translate-x-1/2 text-[9px] text-faint" style={{ left: `${(h / 24) * 100}%`, top: 2 }}>
                {String(h).padStart(2, '0')}
              </span>
            ))}
          {plan.holds.map((h) => (
            <span
              key={h.id}
              className="absolute -top-[9px] h-2 w-2 -translate-x-1/2 rotate-45"
              style={{ left: `${(h.t / d) * 100}%`, background: h.decision === 'deny' ? 'var(--blocked)' : h.decision ? 'var(--human)' : 'var(--pending)' }}
              title="Approval point"
            />
          ))}
        </div>
      </div>
      <span className="num w-[86px] text-right text-[11px] text-faint">
        {idle ? 'No mission' : day ? '24 h in 2 min' : `${snap.t.toFixed(1)} / ${d.toFixed(1)} s`}
      </span>
    </div>
  )
}

export function ControlBar() {
  const playing = useStore((s) => s.playing)
  const speed = useStore((s) => s.speed)
  const view = useStore((s) => s.view)
  const orbit = useStore((s) => s.orbit)
  const labels = useStore((s) => s.labels)
  const paths = useStore((s) => s.paths)
  const traffic = useStore((s) => s.traffic)
  const idle = useStore((s) => s.scenarioId === 'idle')
  const { togglePlay, restart, step, setSpeed, setView, toggle, zoomBy, resetCamera } = useStore.getState()
  const [full, setFull] = useState(false)

  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  return (
    <footer className="panel border-t px-4 pb-2 pt-1.5">
      <Timeline />
      <div className="scroll mt-1 flex items-center gap-1 overflow-x-auto pb-0.5">
        <div className="flex items-center gap-0.5" role="group" aria-label="Playback">
          <button type="button" className="icon-btn" onClick={() => step(-1)} disabled={idle} title="Previous step (Left arrow)" aria-label="Previous step">
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            className="icon-btn is-on !px-3"
            onClick={togglePlay}
            disabled={idle}
            title="Play or pause (Space)"
            aria-label={playing ? 'Pause' : 'Play'}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
          <button type="button" className="icon-btn" onClick={() => step(1)} disabled={idle} title="Next step (Right arrow)" aria-label="Next step">
            <SkipForward size={15} />
          </button>
          <button type="button" className="icon-btn" onClick={restart} disabled={idle} title="Restart (R)" aria-label="Restart">
            <RotateCcw size={15} />
          </button>
        </div>

        <div className="seg ml-2" role="group" aria-label="Animation speed">
          {SPEEDS.map((v) => (
            <button key={v} type="button" aria-pressed={speed === v} onClick={() => setSpeed(v)} title={`Speed ${v}x`}>
              <span className="num text-[11px]">{v}x</span>
            </button>
          ))}
        </div>

        <span className="mx-2 h-5 w-px bg-line" aria-hidden />

        <div className="seg" role="group" aria-label="Camera view">
          {VIEWS.map((v, i) => (
            <button key={v.id} type="button" aria-pressed={view === v.id && !orbit} onClick={() => setView(v.id)} title={`${v.label} view (${i + 1})`}>
              {v.label}
            </button>
          ))}
        </div>
        <button type="button" className="icon-btn" aria-pressed={orbit} onClick={() => toggle('orbit')} title="Free orbit: drag to rotate (O)">
          <Orbit size={15} aria-hidden />
          <span className="hidden md:inline">Free orbit</span>
          <span className="sr-only md:hidden">Free orbit</span>
        </button>
        <button type="button" className="icon-btn" onClick={() => zoomBy(1 / 1.3)} title="Zoom out (-)" aria-label="Zoom out">
          <ZoomOut size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={() => zoomBy(1.3)} title="Zoom in (+)" aria-label="Zoom in">
          <ZoomIn size={15} />
        </button>
        <button type="button" className="icon-btn" onClick={resetCamera} title="Reset camera (0)">
          <Home size={15} aria-hidden />
          <span className="hidden md:inline">Reset camera</span>
          <span className="sr-only md:hidden">Reset camera</span>
        </button>

        <span className="mx-2 h-5 w-px bg-line" aria-hidden />

        <button type="button" className="icon-btn" aria-pressed={labels} onClick={() => toggle('labels')} title="Toggle labels (L)">
          <Tags size={15} aria-hidden />
          <span className="hidden md:inline">Labels</span>
          <span className="sr-only md:hidden">Labels</span>
        </button>
        <button type="button" className="icon-btn" aria-pressed={paths} onClick={() => toggle('paths')} title="Toggle data pathways (P)">
          <Waypoints size={15} aria-hidden />
          <span className="hidden md:inline">Pathways</span>
          <span className="sr-only md:hidden">Pathways</span>
        </button>
        <button type="button" className="icon-btn" aria-pressed={traffic} onClick={() => toggle('traffic')} title="Toggle traffic (T)">
          <Activity size={15} aria-hidden />
          <span className="hidden md:inline">Traffic</span>
          <span className="sr-only md:hidden">Traffic</span>
        </button>

        <a className="credit ml-auto hidden md:block" href={CREATOR_URL} target="_blank" rel="noopener noreferrer">
          Created by <span>Serpico.ai</span>
        </a>
        <button
          type="button"
          className="icon-btn ml-auto md:ml-1"
          title="Fullscreen (F)"
          aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
          onClick={() => toggleFullscreen()}
        >
          {full ? <Minimize size={15} /> : <Maximize size={15} />}
        </button>
      </div>
      {/* On narrow screens the control row scrolls sideways, so the credit gets its own line. */}
      <a className="credit block pt-1 text-center md:hidden" href={CREATOR_URL} target="_blank" rel="noopener noreferrer">
        Created by <span>Serpico.ai</span>
      </a>
    </footer>
  )
}

export function toggleFullscreen() {
  try {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void document.documentElement.requestFullscreen().catch(() => {})
  } catch {
    /* fullscreen is not available in this frame */
  }
}

/** Keyboard controls for the whole app. */
export function useKeyboard() {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA')) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const s = useStore.getState()
      const k = e.key
      if (s.intro) {
        if (k === 'Escape') s.endIntro()
        else if (s.introGate) {
          if ((k === 'Enter' || k === ' ') && el?.tagName !== 'BUTTON') {
            e.preventDefault()
            s.startIntro({ voice: true })
          }
        } else if (k === ' ' && el?.tagName !== 'BUTTON') {
          e.preventDefault()
          s.togglePlay()
        } else if (k === 'm' || k === 'M') s.toggleVoiceMuted()
        return
      }
      if (k === ' ') {
        if (el?.tagName === 'BUTTON') return
        e.preventDefault()
        s.togglePlay()
      } else if (k === 'ArrowRight') s.step(1)
      else if (k === 'ArrowLeft') s.step(-1)
      else if (k === 'r' || k === 'R') s.restart()
      else if (k === 'l' || k === 'L') s.toggle('labels')
      else if (k === 'p' || k === 'P') s.toggle('paths')
      else if (k === 't' || k === 'T') s.toggle('traffic')
      else if (k === 'o' || k === 'O') s.toggle('orbit')
      else if (k === 'f' || k === 'F') toggleFullscreen()
      else if (k === '+' || k === '=') s.zoomBy(1.3)
      else if (k === '-' || k === '_') s.zoomBy(1 / 1.3)
      else if (k === '0') s.resetCamera()
      else if (k === '1') s.setView('overview')
      else if (k === '2') s.setView('top')
      else if (k === '3') s.setView('front')
      else if (k === '4') s.setView('side')
      else if (k === 'Escape') {
        if (s.tour.active) s.endTour()
        else s.select(null)
      }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
}

export { clock }
