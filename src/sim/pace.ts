// Pacing for narrated sequences.
//
// The mission in the intro has stretches where nothing is being said: a request travelling to
// the cloud and back, agents handing work over. Played at real speed those are several seconds
// of silence. The clock therefore runs faster between spoken lines, so every silent stretch
// lasts about a second, and returns to real speed while a line is spoken.

import type { ScenarioDef } from './scenarios'

/** Longest a silent stretch should last, in real seconds, and the fastest the clock may run. */
const TARGET_GAP = 0.9
const MAX_RATE = 4
/** A spoken window is padded slightly so speech never overlaps a fast stretch. */
const LEAD = 0.15
const TAIL = 0.2

/** Clock rate at simulation time t, and the time at which that rate stops applying. */
export function paceAt(sc: ScenarioDef, t: number, duration: number): { rate: number; until: number } {
  const list = sc.narration
  if (!list || !list.length) return { rate: 1, until: duration }
  let prevEnd = 0
  let nextStart = duration
  for (const n of list) {
    const a = n.at - LEAD
    const b = n.at + n.dur + TAIL
    if (t >= a && t < b) return { rate: 1, until: b }
    if (b <= t) prevEnd = Math.max(prevEnd, b)
    else if (a > t) {
      nextStart = a
      break
    }
  }
  const gap = Math.max(0.001, nextStart - prevEnd)
  return { rate: Math.max(1, Math.min(MAX_RATE, gap / TARGET_GAP)), until: nextStart }
}

/** Real seconds the sequence takes with pacing applied. */
export function realSeconds(sc: ScenarioDef, duration: number) {
  let t = 0
  let real = 0
  while (t < duration - 1e-6) {
    const { rate, until } = paceAt(sc, t, duration)
    const end = Math.min(duration, Math.max(until, t + 0.01))
    real += (end - t) / rate
    t = end
  }
  return real
}

/** Silent stretches as [simStart, simLength, realLength], for checking the pacing. */
export function silences(sc: ScenarioDef, duration: number) {
  const out: [number, number, number][] = []
  const list = sc.narration ?? []
  for (let i = 0; i < list.length; i++) {
    const end = list[i].at + list[i].dur
    const next = i + 1 < list.length ? list[i + 1].at : duration
    const { rate } = paceAt(sc, Math.min(end + TAIL + 0.01, next - LEAD - 0.01), duration)
    const sim = next - end
    const fast = Math.max(0, sim - LEAD - TAIL)
    out.push([end, sim, sim - fast + fast / rate])
  }
  return out
}
