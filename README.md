<div align="center">

# Local First — The Personal AI Ecosystem

**Your Infrastructure. Your Intelligence. Your Digital Workforce.**

An interactive 3D simulation of a personal AI setup where a computer you own does the work,<br>
Perplexity Computer is called in only when a task needs it, and you approve anything that matters.

### [Open the live demo →](https://local-first-ai-ecosystem.vercel.app)

![React](https://img.shields.io/badge/React-18-25272b?logo=react&logoColor=61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-25272b?logo=typescript&logoColor=3178c6)
![Three.js](https://img.shields.io/badge/Three.js-React_Three_Fiber-25272b?logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-5-25272b?logo=vite&logoColor=ffc92e)
![No backend](https://img.shields.io/badge/backend-none-2f9e5b)
![Runs offline](https://img.shields.io/badge/runs-offline-2f9e5b)
[![Deployed on Vercel](https://img.shields.io/badge/deployed_on-Vercel-25272b?logo=vercel&logoColor=white)](https://local-first-ai-ecosystem.vercel.app)

![The ecosystem mid-mission: three agents working, one cloud request passing the privacy gateway](docs/hero.jpg)

</div>

> **Local First. Cloud on Demand. Human in Control.**

Everything here is simulated. There are no API keys, no real AI services, no access to personal files and no third-party 3D assets. The link between a local orchestrator and Perplexity Computer is an illustrative deployment, not a claim about native Perplexity integrations. This project is not affiliated with Perplexity.

## What you can do with it

| | |
| --- | --- |
| **Watch the narrated intro** | A 70-second explainer assembles the world district by district, runs one mission, then hands you the controls. |
| **Run six missions** | Private document analysis, investment intelligence, opportunity research, building software, a daily briefing, and a full 24-hour day compressed into two minutes. |
| **Change the rules mid-run** | Switch between Local Only, Local First and Cloud First. Move sliders for model capability, compute, privacy strictness, cloud budget, agent count, approvals and task complexity. The mission replans at the current moment. |
| **Approve or deny** | Consequential requests stop at the gateway and wait for you. Deny one and the task reroutes to the local model. |
| **Inspect anything** | Click a building for its inputs, outputs, dependencies, privacy class, current activity and cloud permission. |
| **Take the guided tour** | Six chapters with camera moves and captions. |

<table>
<tr>
<td width="50%"><img src="docs/intro-agents.jpg" alt="Intro: six agent buildings appear one by one"><br><sub>The intro builds the world piece by piece, with voice narration and captions.</sub></td>
<td width="50%"><img src="docs/approval.jpg" alt="A request held at the privacy gateway with an approval dialog"><br><sub>A request with real-world consequences waits at the gateway for the owner.</sub></td>
</tr>
<tr>
<td><img src="docs/intro-blocked.jpg" alt="A red packet returning from the gateway"><br><sub>A request carrying account numbers is stopped and sent back in red.</sub></td>
<td><img src="docs/intro-title.jpg" alt="Title card with a Play the intro button"><br><sub>The title card. Sound needs one click, so the intro starts from a button.</sub></td>
</tr>
</table>

## The world

Six districts, built entirely from procedural geometry.

```mermaid
flowchart LR
    H["A · Human Command Center"] -->|objective| O["B · Local AI Headquarters<br/>orchestrator"]
    O -->|subtasks| W["D · Six agents"]
    W <-->|authorized retrieval| V[("C · Private Knowledge Vault")]
    W <-->|inference| M["B · Local models"]
    W -->|outbound request| G{"E · Privacy Gateway"}
    G -->|authorized, minimized| C["F · Perplexity Cloud"]
    C -->|response| G
    G -.->|blocked| W
    G -.->|held for approval| H
    W -->|results| O
    O -->|synthesized output| D["Output and Delivery"]
    D --> H
```

**The agents:** Financial, Research, Business, Executive Assistant, Developer, Knowledge. Each has its own building, colour and status beacon: idle, planning, working, collaborating, awaiting approval, requesting cloud assistance, completed or scheduled.

**The colours:**

| Colour | Meaning |
| --- | --- |
| Green | Local AI processing |
| Blue | Cloud intelligence |
| Purple | Agent collaboration |
| Gold | Human instructions and approvals |
| Teal | Private knowledge retrieval |
| Orange | Pending decisions |
| Red | Blocked transfers |
| White | Completed outputs |

## How the simulation decides

A scenario is a list of jobs; a job is a graph of tasks with dependencies. For every model task the orchestrator picks local or cloud, in this order:

1. Private data always stays local.
2. If the cloud is unavailable (Local Only mode, gateway or cloud switched off), it stays local.
3. If the task needs current information, it goes to the cloud.
4. In Cloud First mode, non-sensitive tasks go to the cloud.
5. In Local First mode, a task escalates only when its complexity exceeds local model capability, or local compute is saturated.
6. If the cloud budget would be exceeded, it stays local.

Every cloud request passes the gateway, which classifies it, minimizes internal data (strictness 34+), asks the owner (consequential actions, strictness 67+, or "every transfer"), or blocks it (strictness 90+, or private data detected).

The engine is deterministic. `compile()` turns a scenario, the settings and any approval decisions into a timed plan; `derive()` reads that plan at a time `t`. Scrubbing, stepping, restarting and changing settings mid-run are all "recompile and read". Agents run one task at a time; different agents run in parallel.

## Run it

The quickest way is the [live demo](https://local-first-ai-ecosystem.vercel.app). Every push to `main` deploys there through Vercel. To run it locally:

```bash
git clone https://github.com/VincentAZ/local-first-ai-ecosystem.git
cd local-first-ai-ecosystem
npm install
npm run dev      # development server
npm run build    # type-check and build to dist/
npm run preview  # serve the production build
```

### One file, no server

[`standalone.html`](standalone.html) is the whole app in a single file: script, styles, fonts and narration all inlined. Download it and double-click. It needs no server, no install and no network, so it can be copied to any computer with a current browser.

Rebuild it after changing the source:

```bash
npm run build:standalone
```

`index.html` in the project root is the Vite source entry. Opened straight from disk it shows a blank page, because browsers block module scripts on `file://`. Use the dev server or `standalone.html`.

## Controls

| Key | Action |
| --- | --- |
| Space | Play or pause |
| Left / Right | Previous / next step |
| R | Restart |
| 1 2 3 4 | Overview, top, front, side |
| O | Free orbit |
| + / - | Zoom |
| 0 | Reset camera |
| L / P / T | Labels, pathways, traffic |
| F | Fullscreen |
| M | Mute narration (intro) |
| Esc | Clear selection, skip the intro, or exit the tour |

Mouse: drag to pan (or rotate in free orbit), wheel to zoom, click a building or label to inspect it. A reduced-motion toggle makes camera moves instant and stills the machinery.

## Project layout

| Path | What it holds |
| --- | --- |
| `src/sim/world.ts` | Nodes, districts, agents, colour vocabulary, copy |
| `src/sim/scenarios.ts` | The six missions, three pathway demos, six tour chapters and the intro, as data |
| `src/sim/engine.ts` | `compile()` and `derive()`: routing, gateway policy, scheduling, metrics |
| `src/sim/pace.ts` | Speeds the clock through silent stretches of the narrated intro |
| `src/store.ts` | Zustand store, the frame loop, live values read by the 3D scene |
| `src/narration.ts` | Voice clip playback |
| `src/scene/` | Canvas, orthographic camera rig, districts, Bézier pathways, instanced packets, labels |
| `src/ui/` | Navigation, architecture explorer, context panel, Mission Control, metrics, event log, approval dialog, intro and tour overlays, control bar |
| `src/assets/vo/` | Narration clips and their script (`lines.json`) |
| `scripts/` | Single-file build, narration generator |

**Add a scenario:** add a `ScenarioDef` to `src/sim/scenarios.ts` and include it in `SCENARIOS`. Nothing else changes.

**Change the intro:** `INTRO` in `src/sim/scenarios.ts` holds the reveal schedule, camera cues, captions, narration times and the mission.

**Change the voice or script:** `scripts/narration/gen.py` regenerates the clips with the open Kokoro text-to-speech model (needs `pip install kokoro-onnx soundfile`, the two model files named in the script, and ffmpeg). Copy the results into `src/assets/vo/` and adjust the times in `INTRO` to the new lengths.

Opening the page with `#qa` exposes `window.__seek(t)` and a few state objects for testing.

## Built with

React 18, TypeScript, Three.js, React Three Fiber, Drei, GSAP, Zustand, Tailwind CSS, Lucide icons, Vite.

Fonts: Bricolage Grotesque, IBM Plex Sans and IBM Plex Mono (SIL Open Font License), bundled through `@fontsource`. Narration: generated with Kokoro-82M (Apache 2.0).

---

<div align="center">

Created by [Serpico.ai](https://serpico.ai)

</div>
