// Voice narration for the intro. The clips are short MP3s inlined into the bundle at build time,
// so narration works offline and from a single HTML file. One <audio> element is reused for
// every clip: browsers only allow sound after a user gesture, and reusing the element that the
// gesture unlocked keeps later clips allowed.

import title from './assets/vo/title.mp3'
import n1 from './assets/vo/n1.mp3'
import n2 from './assets/vo/n2.mp3'
import n3 from './assets/vo/n3.mp3'
import n4 from './assets/vo/n4.mp3'
import n5 from './assets/vo/n5.mp3'
import m1 from './assets/vo/m1.mp3'
import m2 from './assets/vo/m2.mp3'
import m3 from './assets/vo/m3.mp3'
import c1 from './assets/vo/c1.mp3'
import m4 from './assets/vo/m4.mp3'
import m5 from './assets/vo/m5.mp3'
import m6 from './assets/vo/m6.mp3'
import close from './assets/vo/close.mp3'

const CLIPS: Record<string, string> = { title, n1, n2, n3, n4, n5, m1, m2, m3, c1, m4, m5, m6, close }

let el: HTMLAudioElement | null = null
let speaking = false
let muted = false

/** Set when the browser refused to play sound; the intro then carries on with captions only. */
export const voiceState = { failed: false, lastClip: '', started: [] as string[], finished: 0 }

function element() {
  if (!el) {
    el = new Audio()
    el.preload = 'auto'
    el.addEventListener('ended', () => {
      speaking = false
      voiceState.finished++
    })
    el.addEventListener('error', () => (speaking = false))
  }
  return el
}

/** Start a clip. Call the first one from inside a click handler. */
export function playClip(key: string) {
  const src = CLIPS[key]
  if (!src) return
  const a = element()
  a.pause()
  a.src = src
  a.muted = muted
  a.currentTime = 0
  speaking = true
  voiceState.lastClip = key
  voiceState.started.push(key)
  const p = a.play()
  if (p && typeof p.catch === 'function') {
    p.catch(() => {
      speaking = false
      voiceState.failed = true
    })
  }
}

/** True while a clip is still being spoken (also while paused mid-clip). */
export const isSpeaking = () => speaking

export function pauseVoice() {
  if (el && speaking) el.pause()
}

export function resumeVoice() {
  if (el && speaking && el.paused) void el.play().catch(() => (speaking = false))
}

export function stopVoice() {
  if (el) el.pause()
  speaking = false
}

export function setVoiceMuted(m: boolean) {
  muted = m
  if (el) el.muted = m
}
