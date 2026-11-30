// Static description of the ecosystem: nodes, colours, copy.
// Everything here is illustrative. No real services, files or APIs are involved.

export type AgentId = 'fin' | 'res' | 'biz' | 'exe' | 'dev' | 'kno'
export type NodeId =
  | 'human'
  | 'output'
  | 'orch'
  | 'models'
  | 'runtime'
  | 'vault'
  | 'gateway'
  | 'cloud'
  | AgentId

export type DistrictId =
  | 'command'
  | 'hq'
  | 'models'
  | 'vault'
  | 'workforce'
  | 'gateway'
  | 'cloud'
  | 'output'

/** Visual vocabulary from the brief. */
export type Kind =
  | 'local' // green: local AI processing
  | 'cloud' // blue: cloud intelligence
  | 'collab' // purple: agent collaboration
  | 'human' // gold: human instructions and approvals
  | 'vault' // teal: private knowledge retrieval
  | 'pending' // orange: pending decisions
  | 'blocked' // red: blocked or unauthorized transfers
  | 'output' // white: completed outputs

export const KIND_COLOR: Record<Kind, string> = {
  local: '#2f9e5b',
  cloud: '#2f6fdb',
  collab: '#8a4fd6',
  human: '#d9a21b',
  vault: '#0f9aa0',
  pending: '#e8762b',
  blocked: '#d43d3d',
  output: '#ffffff',
}

export const KIND_LABEL: Record<Kind, string> = {
  local: 'Local AI processing',
  cloud: 'Cloud intelligence',
  collab: 'Agent collaboration',
  human: 'Human instructions and approvals',
  vault: 'Private knowledge retrieval',
  pending: 'Pending decisions',
  blocked: 'Blocked transfers',
  output: 'Completed outputs',
}

export type AgentStatus =
  | 'idle'
  | 'planning'
  | 'working'
  | 'collab'
  | 'awaiting'
  | 'cloud'
  | 'done'
  | 'scheduled'

export const STATUS_LABEL: Record<AgentStatus, string> = {
  idle: 'Idle',
  planning: 'Planning',
  working: 'Working',
  collab: 'Collaborating',
  awaiting: 'Awaiting approval',
  cloud: 'Requesting cloud assistance',
  done: 'Completed',
  scheduled: 'Scheduled',
}

export const STATUS_COLOR: Record<AgentStatus, string> = {
  idle: '#a39c8f',
  planning: '#d9a21b',
  working: '#2f9e5b',
  collab: '#8a4fd6',
  awaiting: '#e8762b',
  cloud: '#2f6fdb',
  done: '#f6f3ec',
  scheduled: '#7d8794',
}

export interface AgentInfo {
  id: AgentId
  name: string
  short: string
  color: string
  does: string
  icon: string
}

export const AGENT_ORDER: AgentId[] = ['fin', 'res', 'biz', 'exe', 'dev', 'kno']

export const AGENTS: Record<AgentId, AgentInfo> = {
  fin: {
    id: 'fin',
    name: 'Financial Agent',
    short: 'Financial',
    color: '#3f8f6b',
    does: 'Analyzes financial records, monitors investments, evaluates risks and prepares reports.',
    icon: 'LineChart',
  },
  res: {
    id: 'res',
    name: 'Research Agent',
    short: 'Research',
    color: '#3b78c4',
    does: 'Conducts research, gathers information, monitors developments and identifies opportunities.',
    icon: 'Telescope',
  },
  biz: {
    id: 'biz',
    name: 'Business Agent',
    short: 'Business',
    color: '#b5683a',
    does: 'Manages business workflows, competitive intelligence, strategic planning and operations.',
    icon: 'Briefcase',
  },
  exe: {
    id: 'exe',
    name: 'Executive Assistant',
    short: 'Executive',
    color: '#c29a2e',
    does: 'Organizes schedules, manages communications, prepares briefings and prioritizes tasks.',
    icon: 'CalendarClock',
  },
  dev: {
    id: 'dev',
    name: 'Developer Agent',
    short: 'Developer',
    color: '#5a61c9',
    does: 'Writes software, builds applications, executes code, tests systems and automates workflows.',
    icon: 'Code2',
  },
  kno: {
    id: 'kno',
    name: 'Knowledge Agent',
    short: 'Knowledge',
    color: '#8a5aa8',
    does: 'Organizes documents, maintains memory, indexes information and retrieves relevant knowledge.',
    icon: 'Library',
  },
}

export const isAgent = (n: string): n is AgentId => n in AGENTS

export interface NodeInfo {
  id: NodeId
  district: DistrictId
  letter: string
  title: string
  /** Ground position of the node. */
  pos: [number, number, number]
  /** Height above pos where packets arrive and labels float. */
  top: number
  /** Camera zoom when focused. */
  zoom: number
  description: string
  parts: string[]
  inputs: string
  outputs: string
  depends: string
  privacy: string
  location: string
}

export const CLOUD_Y = 6.5

const agentNode = (
  id: AgentId,
  pos: [number, number, number],
  inputs: string,
  outputs: string,
): NodeInfo => ({
  id,
  district: 'workforce',
  letter: 'D',
  title: AGENTS[id].name,
  pos,
  top: 2.7,
  zoom: 58,
  description: AGENTS[id].does,
  parts: [],
  inputs,
  outputs,
  depends: 'Local orchestrator, local models, vault permissions',
  privacy: 'Works on local data. Anything outbound must clear the gateway.',
  location: 'Local agent runtime',
})

export const NODES: Record<NodeId, NodeInfo> = {
  human: {
    id: 'human',
    district: 'command',
    letter: 'A',
    title: 'Human Command Center',
    pos: [0, 0, 14],
    top: 1.9,
    zoom: 46,
    description:
      'Where objectives start and finished work lands. The owner submits tasks, reviews notifications and approves anything consequential.',
    parts: [
      'Human operator',
      'Desktop workstation',
      'Laptop',
      'Smartphone',
      'Mission control dashboard',
      'Task submission terminal',
      'Notification center',
      'Approval interface',
    ],
    inputs: 'Completed outputs, notifications, approval requests',
    outputs: 'Objectives, approvals, policy settings',
    depends: 'Nothing. The owner is the root of authority.',
    privacy: 'Owner only',
    location: 'On premises',
  },
  output: {
    id: 'output',
    district: 'output',
    letter: 'A',
    title: 'Output and Delivery',
    pos: [7.4, 0, 14],
    top: 1.3,
    zoom: 60,
    description:
      'The delivery dock. Synthesized reports, briefings and builds are packaged here and handed to the owner.',
    parts: ['Report tray', 'Delivery queue', 'Archive copy to vault'],
    inputs: 'Synthesized results from the orchestrator',
    outputs: 'Reports, briefings, application builds',
    depends: 'Local orchestrator',
    privacy: 'Stays local unless the owner shares it',
    location: 'On premises',
  },
  orch: {
    id: 'orch',
    district: 'hq',
    letter: 'B',
    title: 'Local AI Headquarters',
    pos: [0, 0, 0],
    top: 4.6,
    zoom: 34,
    description:
      'An always-on personal AI computer. Its orchestrator scores every objective, splits it into subtasks and decides what runs locally and what may ask the cloud.',
    parts: [
      'CPU and GPU infrastructure',
      'Local orchestration layer (illustrative Perplexity-compatible bridge)',
      'Local agent runtime',
      'Task scheduler',
      'Workflow engine',
      'Local code execution',
      'System monitoring',
      'Working memory',
    ],
    inputs: 'Objectives, schedules, agent results',
    outputs: 'Subtasks, routing decisions, synthesized results',
    depends: 'Local compute, local models',
    privacy: 'All orchestration state stays local',
    location: 'On premises, always on',
  },
  models: {
    id: 'models',
    district: 'models',
    letter: 'B',
    title: 'Local Models',
    pos: [-4.3, 0, 3.9],
    top: 3.1,
    zoom: 60,
    description:
      'Language and embedding models running on local GPUs. They handle every private task and any task within their capability.',
    parts: ['General language model', 'Small fast model', 'Embedding model'],
    inputs: 'Prompts and private context from agents',
    outputs: 'Analysis, drafts, code, embeddings',
    depends: 'GPU capacity',
    privacy: 'Prompts and outputs never leave the machine',
    location: 'Local GPU',
  },
  runtime: {
    id: 'runtime',
    district: 'hq',
    letter: 'B',
    title: 'Local Code Execution',
    pos: [4.3, 0, -3.6],
    top: 2.2,
    zoom: 60,
    description: 'A sandbox where agents run code, tests and data jobs on the local machine.',
    parts: ['Sandbox', 'Test runner', 'Build cache'],
    inputs: 'Code and data from agents',
    outputs: 'Test results, charts, builds',
    depends: 'CPU capacity',
    privacy: 'Runs offline',
    location: 'Local CPU',
  },
  vault: {
    id: 'vault',
    district: 'vault',
    letter: 'C',
    title: 'Private Knowledge Vault',
    pos: [-14.5, 0, 0],
    top: 3.4,
    zoom: 44,
    description:
      'Documents, databases and long-term memory under a protective enclosure. Sensitive information stays here by default; agents receive only what their task is authorized to read.',
    parts: [
      'Personal documents',
      'Private databases',
      'Long-term AI memory',
      'Vector database',
      'Financial records',
      'Business knowledge',
      'Local file system',
      'Encrypted backups',
    ],
    inputs: 'Authorized retrieval requests, new memories',
    outputs: 'Scoped records for a single task',
    depends: 'Local file system, encryption keys',
    privacy: 'Private. Local by default.',
    location: 'On premises, encrypted at rest',
  },
  gateway: {
    id: 'gateway',
    district: 'gateway',
    letter: 'E',
    title: 'Privacy and Cloud Gateway',
    pos: [0, 0, -12.5],
    top: 3.2,
    zoom: 48,
    description:
      'A checkpoint between the local world and the cloud. Every outbound request is classified, minimized and logged. Safe requests pass, sensitive ones are blocked or sanitized, and consequential ones wait for the owner.',
    parts: [
      'Data classification',
      'Privacy filtering',
      'Permission management',
      'Data minimization',
      'Sensitive information detection',
      'Human approval',
      'Cloud routing',
      'Audit logging',
    ],
    inputs: 'Outbound requests from agents, cloud responses',
    outputs: 'Authorized requests, blocked notices, audit entries',
    depends: 'Privacy policy set by the owner',
    privacy: 'Enforces the policy. Fails closed.',
    location: 'On premises',
  },
  cloud: {
    id: 'cloud',
    district: 'cloud',
    letter: 'F',
    title: 'Perplexity Cloud Intelligence',
    pos: [0, CLOUD_Y, -24],
    top: 3.4,
    zoom: 40,
    description:
      'A remote intelligence platform, used only when a task needs current information or more reasoning than the local models offer. Perplexity Computer is a cloud agent system that orchestrates multiple frontier models; the hybrid link shown here is an illustrative deployment, not a documented native integration.',
    parts: [
      'Perplexity Computer',
      'Perplexity Search',
      'Deep research',
      'Frontier AI models',
      'Advanced reasoning',
      'Web browsing',
      'External information sources',
      'Specialized cloud agents',
    ],
    inputs: 'Authorized, minimized requests',
    outputs: 'Research, current information, advanced reasoning',
    depends: 'Gateway authorization, cloud budget',
    privacy: 'Receives only what the gateway releases',
    location: 'Remote',
  },
  fin: agentNode('fin', [12.4, 0, -3.8], 'Financial records, market research', 'Analyses, risk notes, reports'),
  res: agentNode('res', [17.2, 0, -3.8], 'Research questions', 'Findings, sources, summaries'),
  biz: agentNode('biz', [12.4, 0, 1], 'Business knowledge, market findings', 'Evaluations, plans, monitors'),
  exe: agentNode('exe', [17.2, 0, 1], 'Calendar, inbox digest, findings', 'Briefings, priorities, drafts'),
  dev: agentNode('dev', [12.4, 0, 5.8], 'Specs, documentation', 'Code, tests, builds'),
  kno: agentNode('kno', [17.2, 0, 5.8], 'Documents, decisions', 'Indexes, memories, retrieved context'),
}

export const NODE_IDS = Object.keys(NODES) as NodeId[]

export interface DistrictInfo {
  id: DistrictId
  title: string
  node: NodeId
  /** Whether "activity" can be switched off for this component. */
  canDisable: boolean
  offNote?: string
}

/** Order used by the architecture explorer. */
export const DISTRICTS: DistrictInfo[] = [
  { id: 'command', title: 'Human Command Center', node: 'human', canDisable: false },
  { id: 'hq', title: 'Local AI Headquarters', node: 'orch', canDisable: false },
  {
    id: 'models',
    title: 'Local Models',
    node: 'models',
    canDisable: true,
    offNote: 'Local inference degrades to a slow fallback; more work escalates.',
  },
  {
    id: 'vault',
    title: 'Private Knowledge Vault',
    node: 'vault',
    canDisable: true,
    offNote: 'Agents proceed without private context.',
  },
  { id: 'workforce', title: 'AI Workforce', node: 'biz', canDisable: true },
  {
    id: 'gateway',
    title: 'Privacy Gateway',
    node: 'gateway',
    canDisable: true,
    offNote: 'Fails closed: no cloud transfers.',
  },
  {
    id: 'cloud',
    title: 'Perplexity Cloud',
    node: 'cloud',
    canDisable: true,
    offNote: 'Everything resolves locally.',
  },
  { id: 'output', title: 'Output and Delivery', node: 'output', canDisable: false },
]

/** World-space point where packets enter or leave a node. */
export function anchor(id: NodeId): [number, number, number] {
  const n = NODES[id]
  return [n.pos[0], n.pos[1] + n.top, n.pos[2]]
}

/** Bounding boxes of everything in the world, used to frame the whole-world camera views. */
export const BOUNDS: [[number, number, number], [number, number, number]][] = [
  [[-19.8, -0.9, -7.7], [21.3, 0, 9.7]],
  [[-7.8, -0.9, -16.3], [10.8, 0, 18.3]],
  [[-6.7, 0, -6.5], [6.7, 5, 6.5]],
  [[-18.7, 0, -4.8], [-10.3, 5, 4.8]],
  [[9.4, 0, -6.6], [20.2, 4, 8.6]],
  [[-5.2, 0, 10.8], [9.6, 3.2, 17.2]],
  [[-4.8, 0, -15.2], [4.8, 4, -9.8]],
  [[-6.8, CLOUD_Y - 2.8, -28.5], [6.8, CLOUD_Y + 4, -19.5]],
]

/** Key under which a node pops into the world during the intro. */
export const revealKey = (n: NodeId): string => (isAgent(n) ? n : NODES[n].district)
export const REVEAL_KEYS: string[] = ['command', 'hq', 'models', 'vault', 'workforce', 'gateway', 'cloud', 'output', ...AGENT_ORDER]
