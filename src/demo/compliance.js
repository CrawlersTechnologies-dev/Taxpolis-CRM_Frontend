import { AGENTS, DAY, HOUR, LEAD_ST } from './people'
import { staffName } from './cases'

// Compliance engine on demo data: scans messages for risky wording, watches leads and
// reply times, scores people, and keeps warnings. Everything is computed from the shared lists.

const MIN = 60000
export const STAFF = [...AGENTS.map(a => a.id), 'p1', 'b1', 's1']
export const teamOf = id => (id.startsWith('a') ? 'Calling agents' : { p1: 'Document process', b1: 'Billing', s1: 'Support' }[id] || 'Owner')
export const emailOf = id => staffName(id).toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, '.') + '@taxpolis.com'

/* ---------- sample data ---------- */
export function defaultRules() {
  return [
    { id: 'r1', label: 'Guaranteed refund promise', p: 'guarantee|100% refund|sure refund|assured refund', sev: 'High', ch: 'all' },
    { id: 'r2', label: 'Asking for SSN over chat', p: 'send (me )?your (ssn|social)|your ssn is|social security number', sev: 'High', ch: 'text' },
    { id: 'r3', label: 'Off-platform payment', p: 'paypal|cash app|venmo|pay me directly|my personal account', sev: 'High', ch: 'all' },
    { id: 'r4', label: 'High-pressure wording', p: 'last chance|act now|limited time|today only', sev: 'Medium', ch: 'all' },
    { id: 'r5', label: 'Rude or abusive language', p: 'stupid|idiot|shut up|useless', sev: 'High', ch: 'text' },
    { id: 'r6', label: 'Fee waiver promise', p: 'free filing|no fee|waive the fee', sev: 'Medium', ch: 'all' },
  ]
}

export function buildLogins() {
  const now = Date.now()
  const loc = ['Hyderabad, Telangana, IN', 'Bengaluru, Karnataka, IN', 'Mumbai, Maharashtra, IN']
  const out = []
  let n = 0
  const add = o => out.push({ id: 'LG' + n++, ok: true, rev: null, ip: '103.211.18.44', loc: loc[0], device: 'Windows · Chrome', flags: [], ...o })
  STAFF.forEach((u, i) => { for (let d = 0; d < 6; d++) add({ t: now - d * DAY - (9 + i % 3) * HOUR - i * 7 * MIN, uid: u, loc: loc[i % 3], ip: `103.211.${18 + i}.${40 + d}` }) })
  for (let i = 0; i < 5; i++) add({ t: now - 2 * DAY - (30 - i) * MIN, uid: 'a4', ok: false, device: 'Windows · Edge', flags: ['Wrong password'] })
  add({ t: now - 2 * DAY - 20 * MIN, uid: 'a4', device: 'Windows · Edge', flags: ['5 failed attempts before', 'Outside shift hours (2:14 AM IST)'] })
  add({ t: now - 26 * HOUR, uid: 'a3', ip: '102.89.34.10', loc: 'Lagos, NG', device: 'Android · Chrome', flags: ['New country', 'New device'] })
  add({ t: now - 6 * HOUR + 8 * MIN, uid: 'a1', ip: '49.36.112.7', loc: 'Pune, Maharashtra, IN', device: 'Android · Chrome', flags: ['Concurrent session', 'New device'] })
  add({ t: now - 3 * DAY - 2 * HOUR, uid: 'b1', flags: ['Outside shift hours (11:40 PM IST)', 'Weekend'] })
  return out.sort((a, b) => b.t - a.t)
}

export function buildWarnings() {
  const now = Date.now()
  return [
    { id: 'W-101', uid: 'a4', sev: 'Warning', cat: 'Risky language', reason: 'Promised a guaranteed refund to a client on a recorded call.', ref: null, by: 'o1', t: now - 9 * DAY, ack: now - 8 * DAY, reply: 'Understood, will not repeat. Did the refresher module.' },
    { id: 'W-102', uid: 'a3', sev: 'Notice', cat: 'Untouched leads', reason: 'Several assigned leads have not been called within 24 hours. Please clear them today.', ref: null, by: 'o1', t: now - 20 * HOUR, ack: null, reply: '' },
  ]
}

/* ---------- scanning ---------- */
const TEXT_CH = ['WhatsApp', 'SMS', 'Team chat']
export function hitsFor(rules, ch, text) {
  return rules.filter(r => {
    if (r.off) return false
    if (r.ch === 'text' && !TEXT_CH.includes(ch)) return false
    try { return new RegExp(r.p, 'i').test(text) } catch { return false }
  })
}

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
// The message text with matched words wrapped in <mark>; the text is escaped first.
export function markText(text, hits) {
  let h = esc(text)
  hits.forEach(r => { try { h = h.replace(new RegExp('(' + r.p + ')', 'ig'), m => '<mark>' + m + '</mark>') } catch { /* skip bad pattern */ } })
  return h
}

// Every message the team sent or received, with its risk flags and review state.
export function commsOf({ leads, threads, chats, tickets, tchat, cases, rules, review }) {
  const out = []
  const add = o => {
    o.hits = o.dir === 'in' ? [] : hitsFor(rules, o.ch, (o.subject || '') + ' ' + o.body)
    if (o.pre?.length && !o.hits.length) o.hits = [{ id: 'call', label: 'Flagged by call scanner', sev: 'High' }]
    const rv = review[o.key]
    o.rv = rv
    o.st = rv ? rv.st : o.hits.length ? 'open' : 'none'
    out.push(o)
  }
  leads.forEach(l => {
    const k = cases.find(c => c.leadId === l.id)
    ;(threads[l.id] || []).forEach(m => add({ key: `m:${l.id}:${m.t}`, t: m.t, ch: m.ch, dir: m.dir, by: m.dir === 'out' ? m.by : null, to: m.dir === 'in' ? 'Taxpolis' : l.name, from: m.dir === 'in' ? l.name : null, subject: m.subject, body: m.body, go: k ? 'case/' + k.id : null }))
    l.calls.forEach(c => { if (c.notes || c.flags?.length) add({ key: `c:${l.id}:${c.t}`, t: c.t, ch: 'Call', dir: 'out', by: c.by, to: l.name, body: c.notes || '', pre: c.flags, go: k ? 'case/' + k.id : null }) })
  })
  chats.forEach(c => c.msgs.forEach(m => add({ key: `w:${c.key}:${m.t}`, t: m.t, ch: 'WhatsApp', dir: m.from === 'client' ? 'in' : 'out', by: m.from === 'agent' ? m.by : null, from: m.from === 'client' ? c.name : null, to: m.from === 'client' ? 'Support inbox' : c.name, body: m.text, go: 'inbox' })))
  tickets.forEach(t => t.msgs.forEach(m => { if (m.from !== 'sys') add({ key: `k:${t.id}:${m.t}`, t: m.t, ch: 'Ticket', dir: m.from === 'client' ? 'in' : 'out', by: m.from === 'agent' ? m.by : null, from: m.from === 'client' ? t.client : null, to: m.from === 'client' ? 'Support' : t.client, subject: t.id + ' · ' + t.subject, body: m.text, go: 'ticket/' + t.id }) }))
  tchat.channels.forEach(c => (tchat.msgs[c.id] || []).forEach(m => { if (m.by) add({ key: `tc:${c.id}:${m.id}`, t: m.t, ch: 'Team chat', dir: 'out', by: m.by, to: c.type === 'dm' ? c.members.filter(x => x !== m.by).map(staffName).join(', ') : '#' + (c.name || 'group'), body: m.text, internal: true }) }))
  return out.sort((a, b) => b.t - a.t)
}

/* ---------- lead watch ---------- */
const lastTouch = l => Math.max(l.created, ...l.calls.map(c => c.t))
export const LW = [
  ['untouched', 'Untouched over 24h', 'Assigned but never called', l => l.owner && l.status === 'new' && !l.calls.length && Date.now() - l.created > 24 * HOUR],
  ['cb', 'Missed call backs', 'Call back time passed over 1h ago', l => l.status === 'callback' && l.callbackAt && l.callbackAt < Date.now() - HOUR],
  ['int', 'Interested · no link', 'Interested for 24h+ but no document link', l => l.status === 'interested' && Date.now() - lastTouch(l) > 24 * HOUR],
  ['cold', 'No answer · 3+ days', 'Not retried for 3 days', l => l.status === 'no_answer' && Date.now() - lastTouch(l) > 3 * DAY],
  ['unas', 'Unassigned over 4h', 'New leads nobody owns', l => !l.owner && l.status === 'new' && Date.now() - l.created > 4 * HOUR],
]
export const leadTouch = lastTouch
export function leadWatch(leads) {
  const R = Object.fromEntries(LW.map(x => [x[0], []]))
  leads.forEach(l => {
    if (l.caseId || ['dnc', 'wrong', 'not_interested'].includes(l.status)) return
    LW.forEach(x => { if (x[3](l)) R[x[0]].push(l) })
  })
  return R
}

/* ---------- response SLA ---------- */
export function slaItems({ leads, threads, chats, tickets, cases }) {
  const it = []
  leads.forEach(l => {
    const M = threads[l.id] || []
    const ins = M.filter(m => m.dir === 'in')
    if (!ins.length) return
    const li = ins.reduce((a, b) => (a.t > b.t ? a : b))
    if (M.some(m => m.dir === 'out' && m.t > li.t) || l.calls.some(c => c.t > li.t)) return
    const k = cases.find(c => c.leadId === l.id)
    it.push({ key: 'sl:' + l.id, ch: li.ch, client: l.name, owner: l.owner, team: 'Calling agents', t: li.t, text: li.body, go: k ? 'case/' + k.id : null, sla: li.ch === 'Email' ? 4 * HOUR : HOUR })
  })
  chats.forEach(c => { const m = c.msgs[c.msgs.length - 1]; if (m && m.from === 'client' && c.optIn) it.push({ key: 'sw:' + c.key, ch: 'WhatsApp inbox', client: c.name, owner: 's1', team: 'Support', t: m.t, text: m.text, go: 'inbox', sla: HOUR }) })
  tickets.filter(t => t.status !== 'closed' && !t.firstResp && t.raisedBy.k === 'client').forEach(t => it.push({ key: 'st:' + t.id, ch: 'Ticket', client: t.client, owner: t.owner, team: teamOf(t.owner), t: t.created, text: t.subject, go: 'ticket/' + t.id, sla: 4 * HOUR }))
  it.forEach(x => { x.wait = Date.now() - x.t; x.state = x.wait > x.sla ? 'breach' : x.wait > x.sla * 0.6 ? 'risk' : 'ok' })
  return it.sort((a, b) => b.wait / b.sla - a.wait / a.sla)
}

/* ---------- risk board ---------- */
export function agentStats({ comms, lw, sla, warnings, logins }) {
  const S = Object.fromEntries(STAFF.map(u => [u, { u, flags: 0, open: 0, untouched: 0, cb: 0, sla: 0, warn: 0, unack: 0, sus: 0, calls: 0, msgs: 0, last: 0 }]))
  comms.forEach(c => {
    const s = S[c.by]
    if (!s) return
    if (c.t > Date.now() - 7 * DAY) { if (c.ch === 'Call') s.calls++; else s.msgs++ }
    if (c.t > s.last) s.last = c.t
    if (c.hits.length && c.st !== 'clean') { s.flags++; if (c.st === 'open') s.open++ }
  })
  lw.untouched.forEach(l => S[l.owner] && S[l.owner].untouched++)
  lw.cb.forEach(l => S[l.owner] && S[l.owner].cb++)
  sla.filter(x => x.state === 'breach').forEach(x => S[x.owner] && S[x.owner].sla++)
  warnings.forEach(w => { const s = S[w.uid]; if (!s) return; if (w.t > Date.now() - 90 * DAY) s.warn++; if (!w.ack) s.unack++ })
  logins.filter(x => x.flags.length && x.t > Date.now() - 7 * DAY && !x.rev).forEach(x => S[x.uid] && S[x.uid].sus++)
  logins.forEach(x => { const s = S[x.uid]; if (s && x.ok && x.t > s.last) s.last = x.t })
  Object.values(S).forEach(s => { s.score = Math.min(100, s.open * 18 + s.flags * 6 + s.untouched * 4 + s.cb * 3 + s.sla * 8 + s.warn * 10 + s.sus * 12) })
  return Object.values(S).sort((a, b) => b.score - a.score)
}

// "3h", "2d", "15m": how long ago, in the short form the compliance screens use.
export function agoShort(t) {
  const d = Date.now() - t
  return d < HOUR ? Math.max(1, Math.floor(d / MIN)) + 'm' : d < DAY ? Math.floor(d / HOUR) + 'h' : Math.floor(d / DAY) + 'd'
}
export const WARNING_CATEGORIES = ['Risky language', 'SSN / data privacy', 'Off-platform payment', 'Untouched leads', 'Missed call backs', 'No response to client', 'Calling a DNC lead', 'Suspicious login', 'Other']

/* ---------- audit and incidents (shared with the second half) ---------- */
export function buildAudit() {
  const now = Date.now()
  const rows = [
    ['a1', 'Viewed lead', 'L-1003 · Divya Nair', 'ok'], ['a2', 'Called lead', 'L-1010 · Pooja Desai', 'ok'], ['p1', 'Viewed SSN', 'TX-4101 · W-2', 'ok'],
    ['a3', 'Exported leads', '24 leads to CSV', 'alert'], ['b1', 'Recorded payment', 'INV-7001 · $310.00', 'ok'], ['s1', 'Verified signature', 'TX-4112', 'ok'],
    ['a4', 'Blocked call to DNC number', 'Harsh Agarwal', 'blocked'], ['o1', 'Edited template', 'First contact', 'ok'], ['a1', 'Changed lead status', 'L-1005 → Interested', 'ok'],
    ['p1', 'Approved documents', 'TX-4104', 'ok'], ['o1', 'Added staff', 'Neha D. · Support', 'ok'], ['a2', 'Call outside calling hours', 'Siddharth Jain', 'alert'],
    ['b1', 'Sent invoice', 'INV-7004', 'ok'], ['a3', 'Viewed lead', 'L-1017 · Tarun Shetty', 'ok'], ['s1', 'Resent signature email', 'TX-4105', 'ok'],
    ['c1', 'Submitted quotation', 'TX-4104 · $460', 'ok'], ['c2', 'Marked filed', 'TX-4113', 'ok'], ['o1', 'Deleted template', 'Old holiday hours', 'alert'],
    ['a1', 'Staff login', 'Pune · Android Chrome', 'alert'], ['p1', 'Staff login', 'Hyderabad · Windows Chrome', 'ok'], ['p1', 'Viewed original document', 'TX-4107 · W-2', 'ok'],
    ['a2', 'Exported report', 'Agent activity · 7 days', 'alert'],
  ]
  return rows.map(([user, ev, rec, res], i) => ({ id: 'AU' + i, t: now - (i * 2.7 + 0.4) * HOUR, user, ev, rec, res, ip: `103.211.18.${40 + i}` }))
}
export function buildIncidents() {
  const now = Date.now()
  return [
    { id: 'INC-31', cat: 'Client complaint · repeated calls', owner: 'o1', opened: now - 6 * DAY, status: 'Investigating', notes: 'Client says they were called 4 times in one day.' },
    { id: 'INC-32', cat: 'Suspicious access · Priya S.', owner: 'o1', opened: now - 26 * HOUR, status: 'Open', notes: 'Sign-in from Lagos on a new device.' },
    { id: 'INC-33', cat: 'Data privacy · SSN over WhatsApp', owner: 'o1', opened: now - 12 * DAY, status: 'Resolved', notes: 'Message deleted, agent warned.' },
  ]
}
export { LEAD_ST }
