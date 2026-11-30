import type { AgentId, NodeId } from './world'

export type Sens = 'public' | 'internal' | 'private'
export type TaskType = 'vault' | 'infer' | 'code' | 'collab' | 'leak'

export interface TaskDef {
  id: string
  agent: AgentId
  title: string
  type: TaskType
  deps?: string[]
  /** Base processing seconds. */
  base?: number
  /** Complexity 0..1 before the global complexity control is applied. */
  cx?: number
  sens?: Sens
  /** Needs current information from outside. */
  fresh?: boolean
  /** Collaboration partner. */
  with?: AgentId
  /** An external action with consequences: held for the owner when approvals are on. */
  consequential?: boolean
  /** Always hold for approval, regardless of the approval setting (used by the tour). */
  forceApproval?: boolean
  /** What the data is, in plain words. */
  payload?: string
  /** Megabytes of private data touched locally. */
  mb?: number
  /** Kilobytes sent out if the request is authorized. */
  kb?: number
}

export interface JobDef {
  id: string
  title: string
  /** Start offset in simulation seconds. */
  at: number
  /** Started by the scheduler instead of the owner. */
  scheduled?: boolean
  deliverable: string
  tasks: TaskDef[]
}

export interface CameraCue {
  at: number
  node?: NodeId
  view?: 'overview' | 'top'
}

export interface Caption {
  at: number
  text: string
  /** Accent colour from the visual vocabulary (intro only). */
  kind?: 'local' | 'cloud' | 'collab' | 'human' | 'vault' | 'pending' | 'blocked' | 'output'
}

/** A component popping into the world during the intro. Key: district id, or agent id. */
export interface Reveal {
  at: number
  key: string
}

export interface ScenarioDef {
  id: string
  /** Shown in the selector; undefined for internal demo scenarios. */
  n?: number
  title: string
  objective: string
  summary: string
  /** Seconds since midnight at t = 0. */
  clock0: number
  /** Displayed seconds per simulation second. */
  clockScale: number
  /** Multiplies every duration. */
  timeScale?: number
  minDuration?: number
  agents: AgentId[]
  jobs: JobDef[]
  /** Marks the 24-hour run. */
  day?: boolean
  cues?: CameraCue[]
  captions?: Caption[]
  reveals?: Reveal[]
  /** Voice clips, by key in src/narration.ts, started when the clock reaches `at`. `dur` is the clip length in seconds. */
  narration?: { at: number; clip: string; dur: number }[]
}

const h = (hh: number, mm = 0, ss = 0) => hh * 3600 + mm * 60 + ss

/* ------------------------------------------------------------------ */
/* The six selectable missions                                         */
/* ------------------------------------------------------------------ */

const s1: ScenarioDef = {
  id: 's1',
  n: 1,
  title: 'Private Document Analysis',
  objective: 'Analyze confidential financial documents.',
  summary: 'Everything runs on the local machine. The cloud stays dark.',
  clock0: h(14, 30),
  clockScale: 1,
  agents: ['fin'],
  jobs: [
    {
      id: 'j',
      title: 'Analyze confidential financial documents',
      at: 0,
      deliverable: 'Confidential financial analysis',
      tasks: [
        {
          id: 'f1',
          agent: 'fin',
          type: 'vault',
          title: 'Retrieve confidential statements and filings',
          payload: 'Q3 statements, tax filings and ledgers',
          mb: 126,
        },
        {
          id: 'f2',
          agent: 'fin',
          type: 'infer',
          title: 'Extract figures and reconcile ledgers',
          deps: ['f1'],
          sens: 'private',
          cx: 0.5,
          base: 3,
        },
        {
          id: 'f3',
          agent: 'fin',
          type: 'infer',
          title: 'Analyze cash flow, exposure and anomalies',
          deps: ['f2'],
          sens: 'private',
          cx: 0.75,
          base: 3.4,
        },
        { id: 'f4', agent: 'fin', type: 'code', title: 'Build charts and tables in the local sandbox', deps: ['f3'], base: 2 },
        {
          id: 'f5',
          agent: 'fin',
          type: 'infer',
          title: 'Write the confidential report',
          deps: ['f4'],
          sens: 'private',
          cx: 0.4,
          base: 2.2,
        },
      ],
    },
  ],
}

const s2: ScenarioDef = {
  id: 's2',
  n: 2,
  title: 'Autonomous Investment Intelligence',
  objective: 'Prepare a morning investment intelligence briefing.',
  summary: 'Portfolio stays local. Only public market questions reach the cloud.',
  clock0: h(9),
  clockScale: 1,
  agents: ['fin', 'res'],
  jobs: [
    {
      id: 'j',
      title: 'Morning investment intelligence briefing',
      at: 0,
      scheduled: true,
      deliverable: 'Morning investment briefing',
      tasks: [
        {
          id: 'f1',
          agent: 'fin',
          type: 'vault',
          title: 'Retrieve private portfolio',
          payload: 'holdings, cost basis and account balances',
          mb: 34,
        },
        {
          id: 'c1',
          agent: 'fin',
          type: 'collab',
          with: 'res',
          title: 'Share ticker symbols only',
          deps: ['f1'],
        },
        {
          id: 'r0',
          agent: 'res',
          type: 'leak',
          title: 'Draft market query that includes position sizes',
          deps: ['c1'],
          payload: 'position sizes and account values',
        },
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Request current market information',
          deps: ['r0'],
          sens: 'public',
          fresh: true,
          cx: 0.6,
          base: 3,
          payload: 'public ticker symbols and news topics',
          kb: 4,
        },
        { id: 'c2', agent: 'res', type: 'collab', with: 'fin', title: 'Hand external research to the Financial Agent', deps: ['r1'] },
        {
          id: 'f2',
          agent: 'fin',
          type: 'infer',
          title: 'Analyze portfolio exposure against market moves',
          deps: ['c2'],
          sens: 'private',
          cx: 0.7,
          base: 3.4,
        },
        {
          id: 'f3',
          agent: 'fin',
          type: 'infer',
          title: 'Write the investment briefing',
          deps: ['f2'],
          sens: 'private',
          cx: 0.4,
          base: 2,
        },
      ],
    },
  ],
}

const s3: ScenarioDef = {
  id: 's3',
  n: 3,
  title: 'Business Opportunity Research',
  objective: 'Identify emerging business opportunities.',
  summary: 'Three agents work in parallel: cloud research, local knowledge, local financial modeling.',
  clock0: h(10, 15),
  clockScale: 1,
  agents: ['res', 'biz', 'fin'],
  jobs: [
    {
      id: 'j',
      title: 'Identify emerging business opportunities',
      at: 0,
      deliverable: 'Strategic opportunity report',
      tasks: [
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Scan emerging markets and funding trends',
          sens: 'public',
          fresh: true,
          cx: 0.7,
          base: 3.2,
          payload: 'public market and funding questions',
          kb: 5,
        },
        {
          id: 'b1',
          agent: 'biz',
          type: 'vault',
          title: 'Retrieve business knowledge',
          payload: 'customers, capabilities and pipeline',
          mb: 62,
        },
        {
          id: 'b2',
          agent: 'biz',
          type: 'infer',
          title: 'Run competitive intelligence query',
          deps: ['b1'],
          sens: 'internal',
          fresh: true,
          cx: 0.6,
          base: 2.8,
          payload: 'competitor names and product categories',
          kb: 3,
        },
        { id: 'f1', agent: 'fin', type: 'vault', title: 'Retrieve budgets and margins', payload: 'budgets, margins and runway', mb: 28 },
        { id: 'c1', agent: 'res', type: 'collab', with: 'biz', title: 'Share market findings', deps: ['r1', 'b2'] },
        {
          id: 'b3',
          agent: 'biz',
          type: 'infer',
          title: 'Evaluate opportunities against capabilities',
          deps: ['c1'],
          sens: 'internal',
          cx: 0.8,
          base: 3.2,
          payload: 'anonymized capability summary',
          kb: 2,
        },
        { id: 'c2', agent: 'biz', type: 'collab', with: 'fin', title: 'Send shortlist for financial modeling', deps: ['b3', 'f1'] },
        {
          id: 'f2',
          agent: 'fin',
          type: 'infer',
          title: 'Model return and risk locally',
          deps: ['c2'],
          sens: 'private',
          cx: 0.7,
          base: 3,
        },
      ],
    },
  ],
}

const s4: ScenarioDef = {
  id: 's4',
  n: 4,
  title: 'Build a Software Application',
  objective: 'Research, design, build and test a new application.',
  summary: 'Plan, read the docs, generate code locally, test, debug, deliver.',
  clock0: h(13),
  clockScale: 1,
  agents: ['dev', 'res', 'kno'],
  jobs: [
    {
      id: 'j',
      title: 'Research, design, build and test a new application',
      at: 0,
      deliverable: 'Tested application build',
      tasks: [
        {
          id: 'k1',
          agent: 'kno',
          type: 'vault',
          title: 'Retrieve coding standards and past project notes',
          payload: 'internal standards and project notes',
          mb: 18,
        },
        {
          id: 'd1',
          agent: 'dev',
          type: 'infer',
          title: 'Plan architecture and task breakdown',
          deps: ['k1'],
          sens: 'private',
          cx: 0.55,
          base: 2.4,
        },
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Research framework documentation',
          sens: 'public',
          fresh: true,
          cx: 0.5,
          base: 2.6,
          payload: 'public library names and versions',
          kb: 3,
        },
        { id: 'c1', agent: 'res', type: 'collab', with: 'dev', title: 'Deliver documentation findings', deps: ['r1', 'd1'] },
        {
          id: 'd2',
          agent: 'dev',
          type: 'infer',
          title: 'Generate application code',
          deps: ['c1'],
          sens: 'private',
          cx: 0.75,
          base: 3.4,
        },
        { id: 'd3', agent: 'dev', type: 'code', title: 'Run test suite: 3 failures', deps: ['d2'], base: 2.2 },
        {
          id: 'd4',
          agent: 'dev',
          type: 'infer',
          title: 'Debug failing tests',
          deps: ['d3'],
          sens: 'internal',
          cx: 0.9,
          base: 2.6,
          payload: 'error traces with secrets and paths removed',
          kb: 6,
        },
        { id: 'd5', agent: 'dev', type: 'code', title: 'Re-run test suite: all passing', deps: ['d4'], base: 2 },
        { id: 'c2', agent: 'dev', type: 'collab', with: 'kno', title: 'Hand over build notes for indexing', deps: ['d5'] },
        {
          id: 'k2',
          agent: 'kno',
          type: 'vault',
          title: 'Store documentation in long-term memory',
          deps: ['c2'],
          payload: 'build notes and decisions',
          mb: 9,
        },
      ],
    },
  ],
}

const s5: ScenarioDef = {
  id: 's5',
  n: 5,
  title: 'Daily Executive Briefing',
  objective: 'Prepare a personalized morning briefing.',
  summary: 'Local calendar and memory, current news from the cloud, one action that needs your approval.',
  clock0: h(7),
  clockScale: 1,
  agents: ['exe', 'res', 'kno'],
  jobs: [
    {
      id: 'j',
      title: 'Personalized morning briefing',
      at: 0,
      scheduled: true,
      deliverable: 'Personalized morning briefing',
      tasks: [
        {
          id: 'k1',
          agent: 'kno',
          type: 'vault',
          title: 'Retrieve inbox digest and open commitments',
          payload: 'inbox digest, notes and commitments',
          mb: 22,
        },
        { id: 'e1', agent: 'exe', type: 'vault', title: "Retrieve today's schedule", payload: 'calendar and priorities', mb: 6 },
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Gather overnight developments',
          sens: 'public',
          fresh: true,
          cx: 0.5,
          base: 2.8,
          payload: 'public news topics',
          kb: 3,
        },
        { id: 'c1', agent: 'kno', type: 'collab', with: 'exe', title: 'Hand over authorized personal context', deps: ['k1', 'e1'] },
        { id: 'c2', agent: 'res', type: 'collab', with: 'exe', title: 'Hand over external developments', deps: ['r1', 'c1'] },
        {
          id: 'e2',
          agent: 'exe',
          type: 'infer',
          title: 'Prioritize what matters today',
          deps: ['c2'],
          sens: 'private',
          cx: 0.5,
          base: 3,
        },
        {
          id: 'e4',
          agent: 'exe',
          type: 'infer',
          title: 'Propose rescheduling the 10:00 call through a cloud calendar action',
          deps: ['e2'],
          sens: 'internal',
          fresh: true,
          consequential: true,
          cx: 0.3,
          base: 1.6,
          payload: 'meeting title, two proposed times, one contact name',
          kb: 1,
        },
        {
          id: 'e3',
          agent: 'exe',
          type: 'infer',
          title: 'Compose the briefing',
          deps: ['e4'],
          sens: 'private',
          cx: 0.4,
          base: 2,
        },
      ],
    },
  ],
}

/** 24 hours compressed into 120 seconds: one simulation second is 12 minutes. */
const DAY = 120
const at = (hh: number, mm = 0) => ((hh * 60 + mm) / 1440) * DAY

const s6: ScenarioDef = {
  id: 's6',
  n: 6,
  title: '24/7 Autonomous AI Workforce',
  objective: 'Run a full day of continuous AI operations.',
  summary: 'An accelerated 24-hour timeline: scheduled jobs, idle cycles and approval requests while you are away.',
  clock0: 0,
  clockScale: 86400 / DAY,
  timeScale: 0.42,
  minDuration: DAY,
  day: true,
  agents: ['fin', 'res', 'biz', 'exe', 'dev', 'kno'],
  jobs: [
    {
      id: 'backup',
      title: 'Encrypted backup and memory consolidation',
      at: at(0, 30),
      scheduled: true,
      deliverable: 'Backup receipt',
      tasks: [
        { id: 'k1', agent: 'kno', type: 'vault', title: 'Write encrypted backup', payload: 'full vault snapshot', mb: 840 },
        { id: 'k2', agent: 'kno', type: 'infer', title: 'Consolidate yesterday into long-term memory', deps: ['k1'], sens: 'private', cx: 0.4, base: 3 },
      ],
    },
    {
      id: 'docs',
      title: 'Document organization',
      at: at(3),
      scheduled: true,
      deliverable: 'Filing summary',
      tasks: [
        { id: 'k1', agent: 'kno', type: 'vault', title: 'Scan new documents', payload: 'new scans and downloads', mb: 54 },
        { id: 'k2', agent: 'kno', type: 'infer', title: 'Classify, tag and index', deps: ['k1'], sens: 'private', cx: 0.4, base: 3 },
        { id: 'k3', agent: 'kno', type: 'vault', title: 'Update vector database', deps: ['k2'], payload: 'embeddings', mb: 12 },
      ],
    },
    {
      id: 'research',
      title: 'Morning research sweep',
      at: at(6),
      scheduled: true,
      deliverable: 'Research digest',
      tasks: [
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Sweep overnight industry developments',
          sens: 'public',
          fresh: true,
          cx: 0.6,
          base: 3.4,
          payload: 'public topics on the watchlist',
          kb: 4,
        },
        { id: 'c1', agent: 'res', type: 'collab', with: 'kno', title: 'File findings into memory', deps: ['r1'] },
      ],
    },
    {
      id: 'brief',
      title: 'Executive briefing',
      at: at(7),
      scheduled: true,
      deliverable: 'Morning briefing',
      tasks: [
        { id: 'e1', agent: 'exe', type: 'vault', title: 'Retrieve calendar and inbox digest', payload: 'calendar and inbox digest', mb: 8 },
        { id: 'e2', agent: 'exe', type: 'infer', title: 'Prioritize and compose briefing', deps: ['e1'], sens: 'private', cx: 0.5, base: 3 },
      ],
    },
    {
      id: 'invest',
      title: 'Investment briefing',
      at: at(9),
      scheduled: true,
      deliverable: 'Investment briefing',
      tasks: [
        { id: 'f1', agent: 'fin', type: 'vault', title: 'Retrieve private portfolio', payload: 'holdings and balances', mb: 34 },
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Request current market information',
          sens: 'public',
          fresh: true,
          cx: 0.6,
          base: 3,
          payload: 'public ticker symbols',
          kb: 4,
        },
        { id: 'c1', agent: 'res', type: 'collab', with: 'fin', title: 'Hand over market research', deps: ['r1', 'f1'] },
        { id: 'f2', agent: 'fin', type: 'infer', title: 'Analyze exposure locally', deps: ['c1'], sens: 'private', cx: 0.7, base: 3.2 },
      ],
    },
    {
      id: 'monitor',
      title: 'Business monitoring',
      at: at(11),
      scheduled: true,
      deliverable: 'Competitor watch note',
      tasks: [
        { id: 'b1', agent: 'biz', type: 'vault', title: 'Load competitor watchlist', payload: 'watchlist and pipeline', mb: 14 },
        {
          id: 'b2',
          agent: 'biz',
          type: 'infer',
          title: 'Check competitor announcements',
          deps: ['b1'],
          sens: 'internal',
          fresh: true,
          cx: 0.5,
          base: 2.8,
          payload: 'competitor names',
          kb: 2,
        },
        { id: 'b3', agent: 'biz', type: 'infer', title: 'Assess impact on operations', deps: ['b2'], sens: 'private', cx: 0.5, base: 2.6 },
      ],
    },
    {
      id: 'dev',
      title: 'Software development sprint',
      at: at(13),
      scheduled: true,
      deliverable: 'Automation build',
      tasks: [
        { id: 'd1', agent: 'dev', type: 'infer', title: 'Generate workflow automation code', sens: 'private', cx: 0.7, base: 3.6 },
        { id: 'd2', agent: 'dev', type: 'code', title: 'Run tests', deps: ['d1'], base: 2.6 },
        {
          id: 'd3',
          agent: 'dev',
          type: 'infer',
          title: 'Debug an edge case',
          deps: ['d2'],
          sens: 'internal',
          cx: 0.9,
          base: 2.6,
          payload: 'sanitized error trace',
          kb: 5,
        },
        { id: 'd4', agent: 'dev', type: 'code', title: 'Re-run tests: passing', deps: ['d3'], base: 2 },
      ],
    },
    {
      id: 'approve',
      title: 'Vendor payment preparation',
      at: at(15, 30),
      scheduled: true,
      deliverable: 'Payment instruction, as approved',
      tasks: [
        { id: 'e1', agent: 'exe', type: 'vault', title: 'Retrieve open invoices', payload: 'vendor invoices', mb: 4 },
        {
          id: 'e2',
          agent: 'exe',
          type: 'infer',
          title: 'Submit vendor payment through a cloud banking action',
          deps: ['e1'],
          sens: 'internal',
          fresh: true,
          consequential: true,
          cx: 0.3,
          base: 1.8,
          payload: 'vendor name, invoice number, amount',
          kb: 1,
        },
      ],
    },
    {
      id: 'report',
      title: 'End-of-day report',
      at: at(17),
      scheduled: true,
      deliverable: 'End-of-day operations report',
      tasks: [
        { id: 'b1', agent: 'biz', type: 'infer', title: 'Summarize operations', sens: 'private', cx: 0.5, base: 2.8 },
        { id: 'f1', agent: 'fin', type: 'infer', title: 'Summarize financial position', sens: 'private', cx: 0.5, base: 2.8 },
        { id: 'c1', agent: 'biz', type: 'collab', with: 'fin', title: 'Merge summaries', deps: ['b1', 'f1'] },
      ],
    },
    {
      id: 'background',
      title: 'Background agent collaboration',
      at: at(20),
      scheduled: true,
      deliverable: 'Tomorrow plan',
      tasks: [
        { id: 'k1', agent: 'kno', type: 'vault', title: "Collect today's outputs", payload: "today's reports", mb: 26 },
        { id: 'c1', agent: 'kno', type: 'collab', with: 'exe', title: "Draft tomorrow's agenda together", deps: ['k1'] },
        { id: 'c2', agent: 'exe', type: 'collab', with: 'dev', title: 'Queue automation fixes', deps: ['c1'] },
      ],
    },
    {
      id: 'recon',
      title: 'Nightly financial reconciliation',
      at: at(22, 15),
      scheduled: true,
      deliverable: 'Reconciliation report',
      tasks: [
        { id: 'f1', agent: 'fin', type: 'vault', title: "Load today's transactions", payload: 'bank and card transactions', mb: 19 },
        { id: 'f2', agent: 'fin', type: 'infer', title: 'Reconcile and flag anomalies', deps: ['f1'], sens: 'private', cx: 0.6, base: 3 },
      ],
    },
  ],
}

/* ------------------------------------------------------------------ */
/* Pathway demos (Architecture view)                                   */
/* ------------------------------------------------------------------ */

const pathA: ScenarioDef = {
  id: 'pathA',
  title: 'Pathway A: Local Only',
  objective: 'Summarize a private contract.',
  summary: 'Human, orchestrator, local agent, local model, private data, output. Nothing leaves.',
  clock0: h(11),
  clockScale: 1,
  agents: ['kno'],
  jobs: [
    {
      id: 'j',
      title: 'Summarize a private contract',
      at: 0,
      deliverable: 'Contract summary',
      tasks: [
        { id: 'k1', agent: 'kno', type: 'vault', title: 'Retrieve the contract', payload: 'signed contract', mb: 3 },
        { id: 'k2', agent: 'kno', type: 'infer', title: 'Summarize with the local model', deps: ['k1'], sens: 'private', cx: 0.4, base: 2.6 },
      ],
    },
  ],
}

const pathB: ScenarioDef = {
  id: 'pathB',
  title: 'Pathway B: Cloud Assisted',
  objective: 'What changed in the market this week?',
  summary: 'Human, orchestrator, gateway, Perplexity Cloud, local agent, output. Only authorized data moves.',
  clock0: h(11, 20),
  clockScale: 1,
  agents: ['res'],
  jobs: [
    {
      id: 'j',
      title: 'What changed in the market this week?',
      at: 0,
      deliverable: 'Market update',
      tasks: [
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Request current market information',
          sens: 'public',
          fresh: true,
          cx: 0.6,
          base: 3,
          payload: 'public market questions',
          kb: 3,
        },
        { id: 'r2', agent: 'res', type: 'infer', title: 'Summarize findings locally', deps: ['r1'], sens: 'private', cx: 0.4, base: 2 },
      ],
    },
  ],
}

const pathC: ScenarioDef = {
  id: 'pathC',
  title: 'Pathway C: Hybrid Multi-Agent',
  objective: 'Should we enter this market?',
  summary: 'Several agents at once, local models plus cloud, results merged into one answer.',
  clock0: h(11, 40),
  clockScale: 1,
  agents: ['res', 'biz', 'fin'],
  jobs: [
    {
      id: 'j',
      title: 'Should we enter this market?',
      at: 0,
      deliverable: 'Market entry recommendation',
      tasks: [
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Research market size and competitors',
          sens: 'public',
          fresh: true,
          cx: 0.6,
          base: 3,
          payload: 'public market questions',
          kb: 4,
        },
        { id: 'b1', agent: 'biz', type: 'vault', title: 'Retrieve internal capabilities', payload: 'capability map', mb: 20 },
        { id: 'f1', agent: 'fin', type: 'vault', title: 'Retrieve budget', payload: 'budget and runway', mb: 12 },
        { id: 'b2', agent: 'biz', type: 'infer', title: 'Assess strategic fit locally', deps: ['b1'], sens: 'private', cx: 0.5, base: 2.6 },
        { id: 'c1', agent: 'res', type: 'collab', with: 'biz', title: 'Share research', deps: ['r1', 'b2'] },
        { id: 'c2', agent: 'biz', type: 'collab', with: 'fin', title: 'Share shortlist', deps: ['c1', 'f1'] },
        { id: 'f2', agent: 'fin', type: 'infer', title: 'Model cost and return locally', deps: ['c2'], sens: 'private', cx: 0.6, base: 2.6 },
      ],
    },
  ],
}

/* ------------------------------------------------------------------ */
/* Guided tour chapters                                                */
/* ------------------------------------------------------------------ */

const tour1: ScenarioDef = {
  id: 'tour1',
  title: 'Chapter 1: Your Personal AI Infrastructure',
  objective: '',
  summary: '',
  clock0: h(8),
  clockScale: 1,
  minDuration: 22,
  agents: [],
  jobs: [],
  cues: [
    { at: 0, view: 'overview' },
    { at: 4, node: 'orch' },
    { at: 10, node: 'models' },
    { at: 15, node: 'vault' },
  ],
  captions: [
    { at: 0, text: 'This is a personal AI ecosystem. It starts with hardware you own.' },
    { at: 4, text: 'The Local AI Headquarters is an always-on computer: processors, scheduler, workflow engine and working memory.' },
    { at: 10, text: 'Local language models run on its GPUs. Prompts and answers never leave the machine.' },
    { at: 15, text: 'Documents, databases and long-term memory sit in the Private Knowledge Vault. Local by default.' },
  ],
}

const tour2: ScenarioDef = {
  ...pathC,
  id: 'tour2',
  title: 'Chapter 2: Intelligent Orchestration',
  cues: [
    { at: 0, node: 'human' },
    { at: 2.5, node: 'orch' },
    { at: 7, view: 'overview' },
  ],
  captions: [
    { at: 0, text: 'An objective leaves the Command Center as a gold instruction.' },
    { at: 2.5, text: 'The orchestrator scores it: complexity, sensitivity, model capability, freshness, capacity, cost, permissions, accuracy.' },
    { at: 7, text: 'It splits the objective into subtasks and routes each one. Private work stays local. Only questions that need the outside world head for the gateway.' },
    { at: 18, text: 'Results converge at the orchestrator and return as one finished output.' },
  ],
}

const tour3: ScenarioDef = {
  id: 'tour3',
  title: 'Chapter 3: Your Autonomous AI Workforce',
  objective: 'Morning stand-up',
  summary: '',
  clock0: h(8, 30),
  clockScale: 1,
  agents: ['fin', 'res', 'biz', 'exe', 'dev', 'kno'],
  cues: [{ at: 0, node: 'biz' }],
  captions: [
    { at: 0, text: 'Six specialized agents make up the workforce. Each has its own building, colour and status beacon.' },
    { at: 5, text: 'Financial, Research and Business handle analysis, discovery and strategy.' },
    { at: 11, text: 'Executive, Developer and Knowledge handle your day, your software and your memory.' },
    { at: 17, text: 'They pass work to each other in purple and report back to the orchestrator.' },
  ],
  jobs: [
    {
      id: 'j',
      title: 'Morning stand-up',
      at: 0,
      scheduled: true,
      deliverable: 'Stand-up summary',
      tasks: [
        { id: 'a1', agent: 'fin', type: 'infer', title: 'Check overnight balances', sens: 'private', cx: 0.3, base: 2 },
        { id: 'a2', agent: 'res', type: 'infer', title: 'Review saved reading list', sens: 'private', cx: 0.3, base: 2, deps: ['a1'] },
        { id: 'a3', agent: 'biz', type: 'infer', title: 'Review pipeline', sens: 'private', cx: 0.3, base: 2, deps: ['a2'] },
        { id: 'a4', agent: 'exe', type: 'vault', title: "Read today's calendar", payload: 'calendar', mb: 2, deps: ['a3'] },
        { id: 'a5', agent: 'dev', type: 'code', title: 'Run nightly test suite', base: 2, deps: ['a4'] },
        { id: 'a6', agent: 'kno', type: 'vault', title: 'Index new notes', payload: 'new notes', mb: 5, deps: ['a5'] },
        { id: 'c1', agent: 'kno', type: 'collab', with: 'exe', title: 'Share stand-up notes', deps: ['a6'] },
      ],
    },
  ],
}

const tour4: ScenarioDef = {
  ...pathB,
  id: 'tour4',
  title: 'Chapter 4: Cloud Intelligence on Demand',
  cues: [
    { at: 0, node: 'res' },
    { at: 5, node: 'gateway' },
    { at: 9, node: 'cloud' },
    { at: 16, view: 'overview' },
  ],
  captions: [
    { at: 0, text: 'Some questions need the outside world. The Research Agent needs this week’s market news.' },
    { at: 5, text: 'Its request stops at the Privacy Gateway, which classifies it as public and authorizes it.' },
    { at: 9, text: 'Perplexity Cloud does the search and reasoning, then answers through the same gateway.' },
    { at: 16, text: 'The answer re-enters the local workflow. The cloud was used on demand, for one authorized question.' },
  ],
}

const tour5: ScenarioDef = {
  id: 'tour5',
  title: 'Chapter 5: Privacy and Human Control',
  objective: 'Book travel and compare insurance quotes',
  summary: '',
  clock0: h(15),
  clockScale: 1,
  agents: ['exe', 'fin'],
  cues: [
    { at: 0, node: 'gateway' },
    { at: 22, view: 'overview' },
  ],
  captions: [
    { at: 0, text: 'The gateway decides what may leave. Watch three outcomes.' },
    { at: 4, text: 'Blocked: a request carrying account numbers is stopped and returned in red.' },
    { at: 10, text: 'Minimized: internal details are stripped before the request is released.' },
    { at: 16, text: 'Held: a booking with real-world consequences waits in orange until the owner decides.' },
  ],
  jobs: [
    {
      id: 'j',
      title: 'Book travel and compare insurance quotes',
      at: 0,
      deliverable: 'Travel plan and quote comparison',
      tasks: [
        { id: 'f1', agent: 'fin', type: 'vault', title: 'Retrieve policy documents', payload: 'insurance policies', mb: 7 },
        {
          id: 'f0',
          agent: 'fin',
          type: 'leak',
          title: 'Draft quote request that includes account numbers',
          deps: ['f1'],
          payload: 'bank account and policy numbers',
        },
        {
          id: 'f2',
          agent: 'fin',
          type: 'infer',
          title: 'Request insurance quotes',
          deps: ['f0'],
          sens: 'internal',
          fresh: true,
          cx: 0.5,
          base: 2.4,
          payload: 'coverage type and region only',
          kb: 2,
        },
        {
          id: 'e1',
          agent: 'exe',
          type: 'infer',
          title: 'Book flights through a cloud travel action',
          deps: ['f2'],
          sens: 'internal',
          fresh: true,
          consequential: true,
          forceApproval: true,
          cx: 0.4,
          base: 2,
          payload: 'traveller name, dates, fare limit',
          kb: 2,
        },
      ],
    },
  ],
}

const tour6: ScenarioDef = {
  ...s3,
  id: 'tour6',
  n: undefined,
  title: 'Chapter 6: Everything Working Together',
  cues: [{ at: 0, view: 'overview' }],
  captions: [
    { at: 0, text: 'A complex objective: find emerging business opportunities.' },
    { at: 5, text: 'Research goes to the cloud for current markets while Business and Financial read private knowledge locally.' },
    { at: 15, text: 'Agents exchange findings. Sensitive modeling stays on local models.' },
    { at: 26, text: 'Local first. Cloud on demand. Human in control.' },
  ],
}

/* ------------------------------------------------------------------ */
/* Intro explainer                                                     */
/* ------------------------------------------------------------------ */

/** The world assembles piece by piece, then one short mission shows every kind of flow. */
export const INTRO_MISSION_AT = 32
/** Title card ends, closing card begins. */
export const INTRO_TITLE_END = 4.2
export const INTRO_CLOSE_AT = 73.5
/** Simulation seconds the gateway holds the request before the intro approves it. */
export const INTRO_APPROVE_AFTER = 3.4

export const INTRO: ScenarioDef = {
  id: 'intro',
  title: 'Intro',
  objective: '',
  summary: '',
  clock0: h(8),
  clockScale: 1,
  timeScale: 1.1,
  minDuration: 79.5,
  agents: ['fin', 'res', 'exe'],
  // Times below are set from the measured length of each narration clip (src/assets/vo/lines.json)
  // so that a line finishes before the next begins. The clock also waits for a clip that runs long.
  reveals: [
    { at: 4.4, key: 'hq' },
    { at: 5.8, key: 'models' },
    { at: 9.9, key: 'vault' },
    { at: 15.9, key: 'workforce' },
    { at: 16.2, key: 'fin' },
    { at: 16.7, key: 'res' },
    { at: 17.2, key: 'biz' },
    { at: 17.7, key: 'exe' },
    { at: 18.2, key: 'dev' },
    { at: 18.7, key: 'kno' },
    { at: 20.6, key: 'gateway' },
    { at: 22.4, key: 'cloud' },
    { at: 26.6, key: 'command' },
    { at: 27.6, key: 'output' },
  ],
  cues: [
    { at: 0, view: 'overview' },
    { at: 4.2, node: 'orch' },
    { at: 9.5, node: 'vault' },
    { at: 15.5, node: 'biz' },
    { at: 20.2, node: 'gateway' },
    { at: 22.8, node: 'cloud' },
    { at: 26.2, node: 'human' },
    { at: 32.4, view: 'overview' },
    { at: 38.0, node: 'gateway' },
    { at: 43.2, view: 'overview' },
    { at: 53.0, node: 'gateway' },
    { at: 61.2, view: 'overview' },
  ],
  narration: [
    { at: 0, clip: 'title', dur: 3.22 },
    { at: 4.4, clip: 'n1', dur: 4.7 },
    { at: 9.9, clip: 'n2', dur: 5.23 },
    { at: 15.9, clip: 'n3', dur: 3.0 },
    { at: 20.6, clip: 'n4', dur: 5.23 },
    { at: 26.6, clip: 'n5', dur: 4.68 },
    { at: 32.2, clip: 'm1', dur: 6.74 },
    { at: 39.3, clip: 'm2', dur: 3.41 },
    { at: 43.5, clip: 'm3', dur: 4.22 },
    { at: 50.5, clip: 'c1', dur: 1.78 },
    { at: 56.6, clip: 'm4', dur: 3.1 },
    { at: 60.1, clip: 'm5', dur: 2.14 },
    { at: 67.3, clip: 'm6', dur: 3.79 },
    { at: 73.6, clip: 'close', dur: 3.38 },
  ],
  captions: [
    { at: 4.4, kind: 'local', text: 'It starts with a computer you own. Always on, running your own AI models.' },
    { at: 9.9, kind: 'vault', text: 'Beside it, a private vault. Your documents, records and memory, local by default.' },
    { at: 15.9, kind: 'collab', text: 'Six specialist agents form your digital workforce.' },
    { at: 20.6, kind: 'cloud', text: 'Beyond your walls sits Perplexity Cloud, reachable only through a privacy gateway.' },
    { at: 26.6, kind: 'human', text: 'And you. Every objective starts at your desk, and every result returns to it.' },
    { at: 32.2, kind: 'human', text: 'You ask. The orchestrator splits the job and routes each piece. Private work stays home, on your own models.' },
    { at: 39.3, kind: 'blocked', text: 'A request carrying account numbers is stopped at the gateway.' },
    { at: 43.5, kind: 'cloud', text: 'A public question passes, and Perplexity Cloud answers on demand.' },
    { at: 50.5, kind: 'collab', text: 'The agents share what they found.' },
    { at: 56.6, kind: 'pending', text: 'Anything with real-world consequences waits for you.' },
    { at: 60.1, kind: 'human', text: 'You approve. Only then does it go.' },
    { at: 67.3, kind: 'output', text: 'Everything comes together as one finished result, delivered to you.' },
  ],
  jobs: [
    {
      id: 'j',
      title: 'Prepare my quarterly summary',
      at: INTRO_MISSION_AT,
      deliverable: 'Quarterly summary',
      tasks: [
        { id: 'f1', agent: 'fin', type: 'vault', title: 'Retrieve private records', payload: 'private financial records', mb: 20 },
        { id: 'f2', agent: 'fin', type: 'infer', title: 'Analyze privately', deps: ['f1'], sens: 'private', cx: 0.4, base: 2 },
        { id: 'r0', agent: 'res', type: 'leak', title: 'Draft a query that includes account numbers', payload: 'account numbers' },
        {
          id: 'r1',
          agent: 'res',
          type: 'infer',
          title: 'Ask for current market context',
          deps: ['r0'],
          sens: 'public',
          fresh: true,
          cx: 0.5,
          base: 2,
          payload: 'public market questions',
          kb: 3,
        },
        { id: 'c1', agent: 'res', type: 'collab', with: 'fin', title: 'Share findings', deps: ['r1', 'f2'] },
        {
          id: 'e1',
          agent: 'exe',
          type: 'infer',
          title: 'Send the summary to your accountant',
          deps: ['c1'],
          sens: 'internal',
          fresh: true,
          consequential: true,
          forceApproval: true,
          cx: 0.3,
          base: 1.2,
          payload: 'the finished summary, one recipient',
          kb: 2,
        },
      ],
    },
  ],
}

export const SCENARIOS: ScenarioDef[] = [s1, s2, s3, s4, s5, s6]
export const PATHWAYS: ScenarioDef[] = [pathA, pathB, pathC]
export const TOUR: ScenarioDef[] = [tour1, tour2, tour3, tour4, tour5, tour6]

const IDLE: ScenarioDef = {
  id: 'idle',
  title: 'Standing by',
  objective: '',
  summary: '',
  clock0: h(8),
  clockScale: 1,
  minDuration: 0,
  agents: [],
  jobs: [],
}

const ALL: Record<string, ScenarioDef> = Object.fromEntries(
  [IDLE, INTRO, ...SCENARIOS, ...PATHWAYS, ...TOUR].map((s) => [s.id, s]),
)

export const getScenario = (id: string): ScenarioDef => ALL[id] ?? IDLE
