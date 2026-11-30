import { Suspense } from 'react'
import Scene from './scene/Scene'
import { ControlBar, TopBar, useKeyboard } from './ui/Chrome'
import { ApprovalDialog, DayOverlay, EventTicker, IntroOverlay, MetricsHud, TourCaption } from './ui/Hud'
import { RightPanel } from './ui/RightPanel'
import { Sidebar } from './ui/Sidebar'
import { useStore } from './store'

export default function App() {
  useKeyboard()
  const tour = useStore((s) => s.tour.active)
  const intro = useStore((s) => s.intro)
  // While the intro plays the 3D world fills the window; the interface mounts when it hands over.
  return (
    <div className="flex h-full flex-col">
      {!intro && (
        <div className="ui-in flex-none">
          <TopBar />
        </div>
      )}
      <div className="relative flex min-h-0 flex-1">
        {!intro && <Sidebar />}
        <main className="stage relative min-w-0 flex-1 overflow-hidden" aria-label="Interactive 3D model of the ecosystem">
          <div className="absolute inset-0">
            <Suspense fallback={null}>
              <Scene />
            </Suspense>
          </div>
          <DayOverlay />
          {!intro && <MetricsHud />}
          {!tour && !intro && <EventTicker />}
          <TourCaption />
          <ApprovalDialog />
          <IntroOverlay />
        </main>
        {!intro && <RightPanel />}
      </div>
      {!intro && (
        <div className="ui-in flex-none">
          <ControlBar />
        </div>
      )}
    </div>
  )
}
