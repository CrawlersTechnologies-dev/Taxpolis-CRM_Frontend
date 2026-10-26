import { DAY, HOUR } from './people'
import { staffName } from './cases'

// HR engine on demo data: employees, attendance, break penalties, payslips, advances,
// letters and appraisals, all derived from the same lists so the HR screens agree.

const MIN = 60000
export const mKey = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') }
export const curM = () => mKey(Date.now())
export const mShift = (m, n) => mKey(new Date(+m.slice(0, 4), +m.slice(5) - 1 + n, 1))
export const payM = () => mShift(curM(), -1)
export const lastMonths = n => Array.from({ length: n }, (_, i) => mShift(curM(), -i))
export const mLbl = (m, long) => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('en-US', { month: long ? 'long' : 'short', year: 'numeric' })
export const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5))
export const inr = n => '₹' + Math.round(n).toLocaleString('en-IN')
export const fD = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
export const joinedBy = (e, m) => e.join <= Date.UTC(+m.slice(0, 4), +m.slice(5) - 1, 28)

export const LT = { offer: 'Offer letter', appointment: 'Appointment letter', warning: 'Warning letter', appraisal: 'Appraisal & increment letter', showcause: 'Show-cause notice', relieving: 'Relieving & experience letter' }
export const LT_TONE = { Draft: '', Sent: 'blue', Viewed: 'amber', Accepted: 'green', Signed: 'green', Acknowledged: 'green', Declined: 'red', Expired: 'red' }
export const needsSign = l => ['offer', 'appointment'].includes(l.type)
export const letterName = (l, emps) => (l.uid ? staffName(l.uid) : l.cand.name)
export const letterDesig = (l, emps) => (l.uid ? emps[l.uid].desig : l.cand.desig)
export const DESIGNATIONS = ['Calling agent', 'Document process executive', 'Billing executive', 'Client support executive', 'Tax preparer (CPA)', 'Compliance officer', 'HR executive']
export const SLIP_ST = { sent: ['Sent', 'green'], gen: ['Generated · not sent', 'amber'], none: ['Not generated', 'red'] }
export const ADV_TONE = { Requested: 'amber', Approved: 'blue', Rejected: 'red', Closed: 'green' }
export const INC_BY = { 5: 15, 4: 10, 3: 7, 2: 3, 1: 0 }

const STAFF_DEF = [
  ['a1', 'Calling agent', 32000, 26, 'Active'], ['a2', 'Calling agent', 30000, 18, 'Active'], ['a3', 'Calling agent', 28000, 12, 'Active'], ['a4', 'Calling agent', 26000, 2, 'Probation'],
  ['p1', 'Document process executive', 34000, 22, 'Active'], ['b1', 'Billing executive', 36000, 15, 'Active'], ['s1', 'Client support executive', 33000, 9, 'Active'],
  ['c1', 'Tax preparer (CPA)', 75000, 30, 'Active'], ['c2', 'Tax preparer (CPA)', 72000, 20, 'Active'], ['k1', 'Compliance officer', 48000, 14, 'Notice period'],
]
export const HR_STAFF = STAFF_DEF.map(d => d[0])
const BANKS = ['HDFC ····4821', 'SBI ····1190', 'ICICI ····7733', 'Axis ····5508', 'Kotak ····2246']

function rng(seed) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function buildEmployees() {
  const now = new Date()
  return Object.fromEntries(STAFF_DEF.map(([id, desig, ctc, monthsAgo, status], i) => [id, {
    empId: 'TP-E' + (101 + i), desig, ctc, status, join: Date.UTC(now.getFullYear(), now.getMonth() - monthsAgo, 3), bank: BANKS[i % BANKS.length],
    pan: 'ABCPK' + (4100 + i * 37) + 'M',
  }]))
}

// One row per person per working day for the last 7 months (clock in, out, break, late).
export function buildAttendance() {
  const rand = rng(11)
  const rows = []
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const start = new Date(today.getFullYear(), today.getMonth() - 6, 1)
  const cm = curM()
  const bumps = { a4: [95, 110, 80, 92], a1: [85, 90, 75], b1: [100, 70, 95] }
  STAFF_DEF.forEach(([u]) => {
    let curCount = 0
    for (let d = new Date(start); d < today; d.setDate(d.getDate() + 1)) {
      if (d.getDay() === 0) continue // Sundays off
      const m = mKey(d)
      const late = rand() < 0.1 ? Math.round(8 + rand() * 30) : 0
      const inT = +d + 9 * HOUR + 30 * MIN + late * MIN + Math.round(rand() * 8) * MIN
      let breakMins = Math.round(52 + rand() * 14)
      if (m === cm && bumps[u] && curCount < bumps[u].length) breakMins = bumps[u][curCount]
      if (m === cm) curCount++
      const worked = Math.round((9 * 60 - breakMins) + (rand() - 0.5) * 30)
      rows.push({ uid: u, in: inT, out: inT + (worked + breakMins) * MIN, breakMins, late, worked })
    }
  })
  return rows
}

export function defaultBreakPolicy() { return { daily: 60, extra: 120, mode: 'lop', block: 30, ovr: {} } }

// Live status for "Present now" (the Live board uses it in the second half).
export function buildLiveAttendance() {
  const now = Date.now()
  const base = new Date(); base.setHours(9, 30, 0, 0)
  const st = { a1: 'online', a2: 'online', a3: 'break', a4: 'late', p1: 'online', b1: 'online', s1: 'absent', c1: 'online', c2: 'leave', k1: 'online' }
  return Object.fromEntries(HR_STAFF.map(u => [u, { status: st[u], clockIn: ['off', 'leave', 'absent'].includes(st[u]) ? null : +base + (st[u] === 'late' ? 40 : 4) * MIN, breakMins: st[u] === 'break' ? 22 : 0, breakStart: st[u] === 'break' ? now - 9 * MIN : null }]))
}

export const buildShifts = () => [
  ['Calling agents', '6:30 PM – 3:30 AM', '8:00 AM – 5:00 PM CT', 'Mon–Fri'], ['Document process', '6:30 PM – 3:30 AM', '8:00 AM – 5:00 PM CT', 'Mon–Fri'],
  ['Billing', '9:30 AM – 6:30 PM', '11:00 PM – 8:00 AM CT', 'Mon–Sat'], ['Support', '6:30 PM – 3:30 AM', '8:00 AM – 5:00 PM CT', 'Mon–Sat'],
  ['CPA', '8:00 PM – 5:00 AM', '9:30 AM – 6:30 PM CT', 'Mon–Fri'], ['HR and admin', '9:30 AM – 6:30 PM', '11:00 PM – 8:00 AM CT', 'Mon–Sat'],
]
export const buildPunches = () => [
  { id: 'P1', uid: 'a1', date: 'Oct 9', req: 'Clock-out 3:30 AM', why: 'Forgot to clock out' },
  { id: 'P2', uid: 's1', date: 'Oct 7', req: 'Clock-in 6:30 PM', why: 'App error' },
]
export const LEAVE_QUOTA = { Casual: 12, Sick: 8, Earned: 15 }
export const leaveUsed = (leaves, u, type) => leaves.filter(l => l.uid === u && l.status === 'approved' && l.type === type).reduce((s, l) => s + l.days, 0)
export const ATT_ST = { online: ['Online', 'green'], break: ['On break', 'amber'], late: ['Late', 'red'], absent: ['Absent', 'red'], leave: ['On leave', 'violet'], off: ['Clocked out', ''] }

export function buildLeaves() {
  const now = Date.now()
  return [
    { id: 'LV-1', uid: 'a2', type: 'Casual', from: now + 3 * DAY, to: now + 4 * DAY, days: 2, reason: 'Family function', status: 'pending', reqAt: now - 20 * HOUR },
    { id: 'LV-2', uid: 'p1', type: 'Sick', from: now - 6 * DAY, to: now - 5 * DAY, days: 2, reason: 'Fever', status: 'approved', reqAt: now - 7 * DAY },
    { id: 'LV-3', uid: 'a3', type: 'Earned', from: now + 12 * DAY, to: now + 16 * DAY, days: 5, reason: 'Trip to hometown', status: 'pending', reqAt: now - 2 * DAY },
  ]
}

export function buildAdvances() {
  const now = Date.now()
  return [
    { id: 'ADV-1', uid: 'a2', amt: 12000, reason: 'Medical expense', reqAt: now - 40 * DAY, decAt: now - 39 * DAY, paidAt: now - 39 * DAY, by: 'h1', status: 'Approved', inst: 3, start: mShift(curM(), -1) },
    { id: 'ADV-2', uid: 'a3', amt: 8000, reason: 'Rent deposit', reqAt: now - 1 * DAY, status: 'Requested', inst: 2, start: mShift(curM(), 1) },
    { id: 'ADV-3', uid: 'a4', amt: 20000, reason: 'Laptop purchase', reqAt: now - 15 * DAY, decAt: now - 14 * DAY, by: 'h1', status: 'Rejected', inst: 4, start: mShift(curM(), 1) },
  ]
}

export function buildLetters(emps) {
  const T = Date.now()
  let n = 1
  const L = o => ({ id: 'HRL-' + String(n++).padStart(3, '0'), by: 'h1', ...o })
  return [
    L({ type: 'offer', cand: { name: 'Rohit Patil', email: 'rohit.patil@outlook.com', desig: 'Document process executive' }, ctc: 31000, joinOn: T + 20 * DAY, created: T - 6 * DAY, sentAt: T - 6 * DAY, status: 'Sent', expires: T + 1 * DAY }),
    L({ type: 'offer', cand: { name: 'Neha Kulkarni', email: 'neha.k@gmail.com', desig: 'Client support executive' }, ctc: 30000, joinOn: T + 5 * DAY, created: T - 12 * DAY, sentAt: T - 12 * DAY, viewedAt: T - 11 * DAY, signedAt: T - 10 * DAY, status: 'Accepted' }),
    L({ type: 'offer', cand: { name: 'Imran Khan', email: 'imran.k@yahoo.com', desig: 'Billing executive' }, ctc: 34000, joinOn: T - 2 * DAY, created: T - 25 * DAY, sentAt: T - 25 * DAY, viewedAt: T - 24 * DAY, status: 'Declined', signedAt: T - 23 * DAY, note: 'Accepted another offer' }),
    L({ type: 'appointment', uid: 'a3', created: T - 74 * DAY, sentAt: T - 74 * DAY, viewedAt: T - 74 * DAY, signedAt: T - 73 * DAY, status: 'Signed' }),
    L({ type: 'warning', uid: 'a4', level: 'First', reason: 'Promised a guaranteed refund to a client on a recorded call, against company policy.', created: T - 8 * DAY, sentAt: T - 8 * DAY, viewedAt: T - 8 * DAY, signedAt: T - 7 * DAY, status: 'Acknowledged' }),
    L({ type: 'warning', uid: 'a3', level: 'First', reason: 'Repeated late clock-in (6 times this month) and assigned leads left untouched for over 24 hours.', created: T - 1 * DAY, sentAt: T - 1 * DAY, status: 'Sent' }),
    L({ type: 'appraisal', uid: 's1', inc: 10, newCtc: Math.round(emps.s1.ctc * 1.1), eff: T - 5 * DAY, created: T - 10 * DAY, sentAt: T - 10 * DAY, viewedAt: T - 9 * DAY, signedAt: T - 9 * DAY, status: 'Acknowledged' }),
  ]
}

export function buildAppraisals() {
  const items = {}
  HR_STAFF.forEach((u, i) => {
    items[u] = { status: u === 's1' ? 'Letter sent' : i % 4 === 0 ? 'Manager review' : i % 4 === 1 ? 'Self review done' : 'Not started', self: i % 4 === 1 || i % 4 === 0 ? 3 + (i % 3) : null, mgr: u === 's1' ? 4 : null, comment: u === 's1' ? 'Consistently quick replies and great CSAT.' : '' }
  })
  return { cycle: 'Annual appraisal 2026', items }
}

/* ---------- calculations (pure) ---------- */
export function brkMonth({ attLog, live, policy, emps }, u, m = curM()) {
  const days = attLog.filter(a => a.uid === u && mKey(a.in) === m).map(a => ({ t: a.in, b: a.breakMins || 0 }))
  if (m === curM()) {
    const a = live[u]
    if (a?.clockIn) {
      let b = a.breakMins || 0
      if (a.status === 'break' && a.breakStart) b += Math.round((Date.now() - a.breakStart) / MIN)
      days.push({ t: a.clockIn, b, live: true })
    }
  }
  const over = days.reduce((s, d) => s + Math.max(0, d.b - policy.daily), 0)
  const allow = policy.ovr[u] != null ? policy.ovr[u] : policy.extra
  const beyond = Math.max(0, over - allow)
  const lop = policy.mode === 'lop' ? Math.ceil(beyond / policy.block) * 0.5 : 0
  const ctc = emps[u].ctc
  const perMin = ctc / (26 * 9 * 60)
  const ded = policy.mode === 'lop' ? ctc / 30 * lop : Math.round(beyond * perMin)
  return { days, used: days.reduce((s, d) => s + d.b, 0), over, allow, left: Math.max(0, allow - over), beyond, lop, ded }
}

export const advDue = (advances, u, m) => advances.filter(a => a.uid === u && a.status === 'Approved').reduce((s, a) => {
  const i = monthsBetween(a.start, m)
  return s + (i >= 0 && i < a.inst ? Math.round(a.amt / a.inst) : 0)
}, 0)

export function advRecovered(slips, a) {
  let s = 0
  Object.entries(slips).forEach(([m, R]) => {
    const r = R[a.uid]
    if (r && r.status !== 'none' && r.adv) { const i = monthsBetween(a.start, m); if (i >= 0 && i < a.inst) s += Math.round(a.amt / a.inst) }
  })
  return Math.min(a.amt, s)
}
export const advState = (slips, a) => (a.status === 'Approved' && advRecovered(slips, a) >= a.amt ? 'Closed' : a.status)

export function slipCalc(ctx, u, m) {
  const e = ctx.emps[u]
  const rec = (ctx.slips[m] || {})[u]
  let lop, brkOver, adv
  if (rec && rec.status !== 'none') { lop = rec.lop; brkOver = rec.brkOver; adv = rec.adv } else { const b = brkMonth(ctx, u, m); lop = b.lop; brkOver = b.beyond; adv = advDue(ctx.advances, u, m) }
  const g = e.ctc, basic = Math.round(g * 0.5), hra = Math.round(g * 0.2), spl = g - basic - hra
  const lopAmt = Math.round(g / 30 * lop)
  const brkAmt = ctx.policy.mode === 'deduct' ? Math.round(brkOver * g / (26 * 9 * 60)) : 0
  const pf = Math.min(1800, Math.round(basic * 0.12)), pt = g > 15000 ? 200 : 0
  return { g, basic, hra, spl, lop, lopAmt, brkOver, brkAmt, pf, pt, adv, net: g - lopAmt - brkAmt - pf - pt - adv, days: 30 - lop, rec }
}
export const slipStatus = (slips, u, m) => (slips[m]?.[u]?.status) || 'none'

// The payslip records for the finished months: everything sent and mostly opened, except last month's last few.
export function buildSlips(emps, attLog, live, policy, advances) {
  const slips = {}
  const ctx = { emps, attLog, live, policy, advances, slips }
  lastMonths(7).slice(1).forEach((m, mi) => {
    slips[m] = {}
    HR_STAFF.forEach((u, i) => {
      if (!joinedBy(emps[u], m)) return
      if (mi === 0 && i >= 5) return // last month: the last few have no payslip yet
      const b = brkMonth(ctx, u, m)
      const sentAt = +new Date(+m.slice(0, 4), +m.slice(5), 4 + (i % 3))
      slips[m][u] = { lop: b.lop + (i % 7 === 3 && mi === 1 ? 1 : 0), brkOver: b.beyond, adv: advDue(advances, u, m), status: 'sent', genAt: sentAt, sentAt, viewedAt: i % 4 === 3 && mi === 0 ? null : sentAt + (1 + (i % 3)) * DAY }
    })
  })
  return slips
}
