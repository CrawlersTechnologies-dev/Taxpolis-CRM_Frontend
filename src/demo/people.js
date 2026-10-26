import { zoneOf } from '../leads/leadUtils'

// Sample agents, leads, calls and cases shared by the demo screens, so the
// Dialer, Analytics and Referrals all tell the same story.

export const DAY = 86400000
export const HOUR = 3600000

export const AGENTS = [
  { id: 'a1', name: 'Anita K.', code: 'ANI10' },
  { id: 'a2', name: 'Rahul M.', code: 'RAH11' },
  { id: 'a3', name: 'Priya S.', code: 'PRI12' },
  { id: 'a4', name: 'Vikram D.', code: 'VIK13' },
]
export const agentName = id => AGENTS.find(a => a.id === id)?.name || '—'

// Which demo agent the signed-in person acts as: their own name if it matches, else the first.
export const myAgentId = me => AGENTS.find(a => a.name.toLowerCase() === (me?.full_name || '').toLowerCase())?.id || AGENTS[0].id

export const LEAD_ST = {
  new: ['New', 'blue'], no_answer: ['No answer', ''], callback: ['Call back', 'amber'], interested: ['Interested', 'green'],
  not_interested: ['Not interested', 'red'], wrong: ['Wrong number', ''], dnc: ['DNC', 'red'], client: ['Client', 'violet'],
}

// Case statuses (the prototype's ST map): label, pill colour, step number, and who the case waits on.
export const ST = {
  link_shared: { label: 'Awaiting documents', tone: 'amber', step: 2, owner: 'agent' },
  submitted: { label: 'In process review', tone: 'violet', step: 3, owner: 'process' },
  returned: { label: 'Returned to agent', tone: 'red', step: 3, owner: 'agent' },
  resubmission: { label: 'Awaiting resubmission', tone: 'amber', step: 2, owner: 'client' },
  cpa_review: { label: 'CPA review & quote', tone: 'blue', step: 4, owner: 'cpa' },
  billing: { label: 'Billing review', tone: 'blue', step: 5, owner: 'billing' },
  invoiced: { label: 'Awaiting payment', tone: 'amber', step: 6, owner: 'client' },
  paid: { label: 'Payment received', tone: 'green', step: 6, owner: 'billing' },
  in_progress: { label: 'Filing in progress', tone: 'blue', step: 7, owner: 'cpa' },
  esign: { label: 'E-signature pending', tone: 'amber', step: 8, owner: 'support' },
  verified: { label: 'Signature verified', tone: 'green', step: 9, owner: 'cpa' },
  filed: { label: 'Filed · Support to inform client', tone: 'green', step: 10, owner: 'support' },
  closed: { label: 'Closed', tone: 'green', step: 11, owner: null },
}
export const CASE_ST = Object.fromEntries(Object.entries(ST).map(([k, v]) => [k, [v.label, v.tone]]))
export const PAID_STATUSES = ['paid', 'in_progress', 'esign', 'verified', 'filed', 'closed']

const NAMES = ['Aarav Mehta', 'Sneha Iyer', 'Karthik Rao', 'Divya Nair', 'Rohit Sharma', 'Ananya Reddy', 'Vivek Gupta', 'Meera Pillai',
  'Siddharth Jain', 'Pooja Desai', 'Arjun Menon', 'Kavya Hegde', 'Nikhil Patel', 'Shruti Kulkarni', 'Manish Verma', 'Lakshmi Narayan',
  'Tarun Shetty', 'Nisha Bhat', 'Harsh Agarwal', 'Rekha Joshi', 'Sameer Khan', 'Deepa Krishnan', 'Varun Malhotra', 'Ishita Banerjee']
const STATES = ['California', 'Texas', 'New Jersey', 'Illinois', 'Washington', 'Massachusetts', 'Georgia', 'Florida', 'Virginia', 'Arizona', 'Michigan', 'North Carolina']
const VISAS = ['H1B', 'F1/OPT', 'Green card', 'L1', 'H4']
const NOTES = ['Wants to file with FBAR for India accounts.', 'Moved states mid-year; two W-2s.', 'Has rental income in India.',
  'Asked for a callback after 6 PM.', 'Referred by a friend. Filing jointly.', 'First year in the US.', '']
// Status by position, so every queue filter has someone in it.
const STATUS_PLAN = ['new', 'new', 'client', 'callback', 'interested', 'no_answer', 'client', 'new', 'callback', 'client', 'no_answer', 'interested',
  'client', 'new', 'not_interested', 'callback', 'client', 'no_answer', 'new', 'dnc', 'interested', 'client', 'new', 'wrong']
const CASE_PLAN = ['paid', 'link_shared', 'in_progress', 'cpa_review', 'esign', 'closed', 'submitted', 'invoiced']

// Small seeded random numbers so the sample data is the same on every reload.
function rng(seed) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeDemoLeads() {
  const rand = rng(7)
  const now = Date.now()
  const leads = NAMES.map((name, i) => {
    const status = STATUS_PLAN[i]
    const owner = AGENTS[i % AGENTS.length].id
    const created = now - Math.floor(rand() * 26 + 1) * DAY - Math.floor(rand() * 12) * HOUR
    const calls = []
    const n = status === 'new' ? 0 : 1 + (i % 3)
    for (let c = 0; c < n; c++) {
      const last = c === n - 1
      const outcome = last ? (status === 'client' ? 'interested' : status) : 'no_answer'
      const t = last && i % 4 === 0 ? now - Math.floor(rand() * 6 + 1) * HOUR : created + Math.floor(rand() * (now - created - HOUR))
      const talked = !['no_answer', 'wrong'].includes(outcome)
      const notes = !talked ? '' : i === 9 ? 'Told the client we guarantee a refund this year.' : i % 6 === 1 ? 'Wants to file with FBAR; asked for the documents list.' : ''
      calls.push({ t, outcome, dur: talked ? Math.round(60 + rand() * 540) : 0, by: owner, notes })
    }
    calls.sort((a, b) => b.t - a.t)
    return {
      id: 'L-' + (1001 + i), name, phone: '408555' + String(100 + i).padStart(4, '0'), state: STATES[i % STATES.length],
      visa: VISAS[i % VISAS.length], status: status === 'client' ? 'interested' : status, owner, created,
      consent: { call: status !== 'dnc', wa: i % 5 !== 0 }, notes: NOTES[i % NOTES.length], calls,
      callbackAt: status === 'callback' ? now + (i % 3 === 0 ? -3 * HOUR : i % 2 ? 30 * 60000 : 5 * HOUR) : null, // a couple are overdue
      caseId: null, referredBy: null,
    }
  })
  // The first eight "interested" leads became cases; a few later leads were referred by those clients.
  const cases = CASE_PLAN.map((status, i) => {
    const lead = leads[[2, 6, 9, 12, 16, 21, 4, 11][i]]
    lead.caseId = 'TX-' + (4101 + i)
    return {
      id: lead.caseId, leadId: lead.id, clientName: lead.name, state: lead.state, agent: lead.owner, status,
      created: Math.min(lead.created + DAY, now - 2 * HOUR), refCode: 'REF' + String(2101 + i), tax_year: 2025,
    }
  })
  ;[[3, 0], [8, 0], [9, 0], [16, 2], [19, 4], [22, 5]].forEach(([li, ci]) => { leads[li].referredBy = cases[ci].id })
  const asks = cases.filter(c => PAID_STATUSES.includes(c.status)).map((c, i) => ({
    id: 'RA-' + (i + 1), caseId: c.id, agent: c.agent, t: now - (2 + i * 3) * DAY, ch: i % 2 ? 'WhatsApp' : 'Email', opens: i % 3,
  }))
  return { leads, cases, asks }
}

export const digits = s => (s || '').replace(/\D/g, '').slice(-10)
export function fmtNum(s) {
  const d = (s || '').replace(/\D/g, '')
  const x = d.length > 10 ? d.slice(-10) : d
  if (x.length < 4) return x
  if (x.length < 7) return `(${x.slice(0, 3)}) ${x.slice(3)}`
  return `+1 (${x.slice(0, 3)}) ${x.slice(3, 6)}-${x.slice(6, 10)}`
}
export function fmtDur(s) {
  s = Math.max(0, Math.round(s))
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
}

// The client's local time; calls are allowed 8 AM to 9 PM there.
export function localInfo(state) {
  const timeZone = zoneOf(state)
  const d = new Date()
  const h = +new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(d)
  const t = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(d)
  const z = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(d).find(p => p.type === 'timeZoneName').value
  return { h, t, z, ok: h >= 8 && h < 21 }
}
