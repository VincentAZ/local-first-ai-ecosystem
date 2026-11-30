import { createRoot } from 'react-dom/client'
import App from './App'
import { clock, live, useStore } from './store'
import { voiceState } from './narration'
import './index.css'

// Open on the intro's title card. Browsers only allow sound after a click, so the narrated intro
// starts from its Play button and then hands over to the app in its ready state.
// With reduced motion the app opens ready straight away; the intro stays available from the top bar.
if (!useStore.getState().reducedMotion) useStore.getState().startIntro({ gate: true })

createRoot(document.getElementById('root')!).render(<App />)

// Testing hook: open the page with #qa to jump the simulation clock from the console.
if (location.hash === '#qa') {
  ;(window as unknown as { __live: typeof live }).__live = live
  ;(window as unknown as { __voice: typeof voiceState }).__voice = voiceState
  ;(window as unknown as { __clock: typeof clock }).__clock = clock
  ;(window as unknown as { __seek: (t: number) => void }).__seek = (t) => {
    clock.t = t
    useStore.setState({ tick: useStore.getState().tick + 1 })
  }
}
