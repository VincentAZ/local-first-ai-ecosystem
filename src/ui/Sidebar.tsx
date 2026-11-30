import { useState } from 'react'
import { ChevronDown, ChevronRight, Eye, EyeOff, PanelLeftClose, PanelLeftOpen, Power } from 'lucide-react'
import { live, useStore } from '../store'
import { AGENTS, AGENT_ORDER, DISTRICTS, NODES, STATUS_COLOR, STATUS_LABEL, type DistrictId } from '../sim/world'

function useActive(d: DistrictId) {
  return useStore((s) => {
    if (d === 'models') return s.settings.on.models
    if (d === 'vault') return s.settings.on.vault
    if (d === 'gateway') return s.settings.on.gateway
    if (d === 'cloud') return s.settings.on.cloud
    if (d === 'workforce') return AGENT_ORDER.some((a) => s.settings.agentOn[a])
    return true
  })
}

function Row({ d, open, onOpen }: { d: (typeof DISTRICTS)[number]; open?: boolean; onOpen?: () => void }) {
  const node = NODES[d.node]
  const visible = useStore((s) => s.visible[d.id])
  const active = useActive(d.id)
  const selected = useStore((s) => (d.id === 'workforce' ? false : s.selected === d.node))
  const { select, toggleVisible, toggleOn, setAgentCount, setNav } = useStore.getState()
  const letter = d.id === 'workforce' ? 'D' : node.letter

  const power = () => {
    if (d.id === 'workforce') setAgentCount(active ? 0 : 6)
    else toggleOn(d.id as 'models' | 'vault' | 'gateway' | 'cloud')
  }

  return (
    <li>
      <div
        className={`group flex items-center gap-1 rounded-lg pl-1.5 pr-1 ${selected ? 'bg-ink text-[#fbf9f5]' : 'hover:bg-paper'} ${!active ? 'opacity-60' : ''}`}
      >
        {d.id === 'workforce' ? (
          <button type="button" className="grid h-7 w-5 place-items-center" onClick={onOpen} aria-expanded={open} aria-label="Show agents">
            {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        ) : (
          <span className="w-5" />
        )}
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 py-1.5 text-left"
          onClick={() => (d.id === 'workforce' ? setNav('workforce') : select(d.node))}
          title={d.id === 'workforce' ? 'Open the workforce view' : `Fly to ${d.title}`}
        >
          <span className={`num grid h-[18px] w-[18px] flex-none place-items-center rounded-full text-[9.5px] ${selected ? 'bg-[#fbf9f5] text-ink' : 'bg-ink text-[#fbf9f5]'}`}>
            {letter}
          </span>
          <span className="truncate font-medium">{d.title}</span>
        </button>
        <button
          type="button"
          className="grid h-7 w-7 flex-none place-items-center rounded-md opacity-70 hover:opacity-100"
          onClick={() => toggleVisible(d.id)}
          aria-pressed={visible}
          aria-label={`${visible ? 'Hide' : 'Show'} ${d.title}`}
          title={visible ? 'Hide in the scene' : 'Show in the scene'}
        >
          {visible ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
        {d.canDisable ? (
          <button
            type="button"
            className="grid h-7 w-7 flex-none place-items-center rounded-md hover:opacity-100"
            style={{ color: active ? 'var(--local)' : 'var(--blocked)' }}
            onClick={power}
            aria-pressed={active}
            aria-label={`${active ? 'Switch off' : 'Switch on'} ${d.title}`}
            title={active ? `Switch off. ${d.offNote ?? ''}` : 'Switch on'}
          >
            <Power size={14} />
          </button>
        ) : null}
      </div>
      {d.id === 'workforce' && open && <Agents />}
    </li>
  )
}

function Agents() {
  useStore((s) => s.tick)
  const agentOn = useStore((s) => s.settings.agentOn)
  const selected = useStore((s) => s.selected)
  const { select, toggleAgent } = useStore.getState()
  return (
    <ul className="mb-1 ml-[26px] mt-0.5 border-l border-line pl-1.5">
      {AGENT_ORDER.map((a) => {
        const st = live.status[a]
        const on = agentOn[a]
        return (
          <li key={a} className={`flex items-center gap-1 rounded-md pl-1.5 ${selected === a ? 'bg-ink text-[#fbf9f5]' : 'hover:bg-paper'} ${on ? '' : 'opacity-55'}`}>
            <button type="button" className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left" onClick={() => select(a)}>
              <span className="dot" style={{ ['--c' as string]: AGENTS[a].color }} />
              <span className="truncate">{AGENTS[a].name}</span>
            </button>
            <span className="num hidden text-[9.5px] xl:inline" style={{ color: selected === a ? '#d9d5cc' : 'var(--ink-faint)' }}>
              <span className="dot mr-1 inline-block align-middle" style={{ ['--c' as string]: STATUS_COLOR[st], width: 6, height: 6 }} />
              {on ? STATUS_LABEL[st].split(' ')[0] : 'Off'}
            </span>
            <button
              type="button"
              className="grid h-6 w-7 flex-none place-items-center rounded-md"
              style={{ color: on ? 'var(--local)' : 'var(--blocked)' }}
              onClick={() => toggleAgent(a)}
              aria-pressed={on}
              aria-label={`${on ? 'Switch off' : 'Switch on'} ${AGENTS[a].name}`}
              title={on ? 'Switch off: the orchestrator takes over its subtasks' : 'Switch on'}
            >
              <Power size={13} />
            </button>
          </li>
        )
      })}
    </ul>
  )
}

export function Sidebar() {
  const open = useStore((s) => s.leftOpen)
  const toggle = useStore((s) => s.toggle)
  const [agents, setAgents] = useState(true)

  if (!open) {
    return (
      <aside className="panel flex w-10 flex-none flex-col items-center border-r py-2">
        <button type="button" className="icon-btn" onClick={() => toggle('leftOpen')} aria-label="Open architecture explorer" title="Open architecture explorer">
          <PanelLeftOpen size={16} />
        </button>
      </aside>
    )
  }

  return (
    <aside className="panel absolute inset-y-0 left-0 z-30 flex w-[288px] flex-none flex-col border-r md:static" aria-label="Architecture explorer">
      <div className="flex items-center justify-between px-3 pb-1 pt-2.5">
        <div>
          <p className="eyebrow">Architecture explorer</p>
          <p className="text-[11.5px] text-soft">Select to fly there. Eye hides, power switches off.</p>
        </div>
        <button type="button" className="icon-btn" onClick={() => toggle('leftOpen')} aria-label="Collapse architecture explorer" title="Collapse">
          <PanelLeftClose size={16} />
        </button>
      </div>
      <ul className="scroll flex-1 space-y-0.5 px-2 py-1">
        {DISTRICTS.map((d) => (
          <Row key={d.id} d={d} open={agents} onOpen={() => setAgents((v) => !v)} />
        ))}
      </ul>
      <div className="border-t border-line px-3 py-2.5">
        <p className="h-display text-[13px] leading-snug">Local First. Cloud on Demand. Human in Control.</p>
        <p className="mt-1 text-[11px] leading-snug text-faint">
          An educational simulation of one possible hybrid setup. It does not claim that every link shown is a native Perplexity integration.
        </p>
      </div>
    </aside>
  )
}
