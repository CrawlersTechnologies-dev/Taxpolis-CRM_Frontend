import { DAY } from './people'
import { staffName } from './cases'

// Second half of the Admin screens on demo data: Filed archive, Reassign CPA files,
// Client portal settings, Mobile numbers and Referral rules.

/* ---------- Filed archive ---------- */
export function buildPastCases() {
  const now = Date.now()
  const rows = [
    ['TP-0359', 'Nagisetty Hari Kalyan', 'REG-2024', 'REFUND', 'Vivek'], ['TP-0364', 'Mohammed Umar Ansari', 'LLC-2024', 'DUE', 'Nainika'], ['TP-0377', 'Latha Subramanian', 'REG-2024', 'REFUND', 'Ajay'],
    ['WP-0004', 'Gopal Krishnan', 'REG-2024', 'NIL', 'Vivek'], ['TP-0402', 'Preeti Saxena', 'AMD-2023', 'REFUND', 'Nainika'], ['TP-0415', 'Anand Rajagopal', 'REG-2024', 'DUE', 'Ajay'],
  ]
  return rows.map(([fileNo, name, ret, refundSt, agent], i) => ({
    fileNo, year: +ret.slice(-4), name, ret, filed: now - (200 + i * 9) * DAY, refundSt, agent, note: i === 0 ? 'Old file no TP-0459.' : '', lead: '', imported: true,
  }))
}
const REFUND_TEXT = { refund: 'Refund', REFUND: 'Refund', due: 'Due', DUE: 'Due', nil: 'Nil', NIL: 'Nil', due_f: 'Due · Federal', due_s: 'Due · State', due_b: 'Due · Federal + State' }
export const refundText = v => REFUND_TEXT[v] || '—'
export const isDue = v => /due/i.test(v || '')
export const isRefund = v => /^refund$/i.test(v || '')

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
// A printable case file. Every value is escaped, and the page is shown in a sandboxed frame.
export function snapHtml(r) {
  const row = (k, v) => `<tr><td style="width:170px;color:#5a6b80">${esc(k)}</td><td>${esc(v)}</td></tr>`
  const docs = (r.docs || []).map(d => `<tr><td>${esc(d.name)}</td><td>${esc(d.status)}</td></tr>`).join('') || '<tr><td colspan="2">Not stored in this archive</td></tr>'
  const hist = (r.history || []).map(h => `<tr><td style="white-space:nowrap">${esc(new Date(h.t).toISOString().slice(0, 16).replace('T', ' '))}</td><td>${esc(h.text)}</td></tr>`).join('') || '<tr><td colspan="2">—</td></tr>'
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(r.fileNo)}</title><style>body{font-family:Arial,sans-serif;color:#112D4F;max-width:820px;margin:30px auto;padding:0 20px;font-size:13px}h1{font-size:20px;margin:0}h2{font-size:14px;margin:22px 0 6px;color:#068EF1;border-bottom:2px solid #068EF1;padding-bottom:4px}table{border-collapse:collapse;width:100%}.t td,.t th{border:1px solid #d6dee8;padding:5px 8px;text-align:left}.t th{background:#EEF6FE}</style></head><body>
<h1>Taxpolis · Case file ${esc(r.fileNo)}</h1><div style="color:#5a6b80">${esc(r.name)} · ${esc(r.ret)} · closed ${esc(new Date(r.closed).toISOString().slice(0, 10))}</div>
<h2>Client</h2><table>${row('Name', r.name)}${row('Email', r.email)}${row('Phone', r.phone)}${row('SSN', '***-**-' + (r.ssn4 || '0000'))}${row('Lead ID', r.leadId)}${row('Agent', r.agent)}</table>
<h2>Filing</h2><table>${row('Filing', r.ret)}${row('CPA firm / CPA', r.cpaFirm + (r.cpa ? ' · ' + r.cpa : ''))}${row('Filed by', r.filedBy)}${row('Refund status', refundText(r.refundSt))}</table>
${r.fee != null ? `<h2>Invoice</h2><table>${row('Fee', '$' + Number(r.fee).toFixed(2))}</table>` : ''}
<h2>Documents</h2><table class="t"><tr><th>Document</th><th>Status</th></tr>${docs}</table>
<h2>History</h2><table class="t"><tr><th>When</th><th>What</th></tr>${hist}</table>
<p style="color:#5a6b80;font-size:11px;margin-top:24px">Exported from Taxpolis CRM on ${esc(new Date().toISOString().slice(0, 10))}. Print or save as PDF to keep a copy.</p></body></html>`
}
export const csvCell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s }
export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  URL.revokeObjectURL(url)
}

/* ---------- Reassign CPA files ---------- */
export const CPA_STAGES = ['cpa_review', 'billing', 'invoiced', 'paid', 'in_progress', 'esign', 'verified']
export const CPA_WHY = ['On leave', 'Left the firm', 'Workload balance', 'Specialist needed']
export const curCpa = k => (k.status === 'cpa_review' ? k.reviewCpa : k.execCpa || k.reviewCpa)
export function moveCpa(k, to, why, by) {
  const from = curCpa(k)
  const next = { ...k, cpaMoves: [...(k.cpaMoves || []), { from, to, why, t: Date.now() }] }
  if (k.status === 'cpa_review' || !k.execCpa) next.reviewCpa = to
  if (k.execCpa) next.execCpa = to
  next.history = [...k.history, { t: Date.now(), kind: 'work', text: `CPA changed from ${staffName(from)} to ${staffName(to)} · ${why}`, by }]
  return next
}

/* ---------- Client portal settings ---------- */
export const PC_SECTIONS = [
  ['docs', 'Your documents', 'Upload status of this year’s documents'], ['fee', 'Taxpolis fee / invoice', 'Invoice and Pay now button'], ['estimate', 'Your tax estimate', 'Estimate tables from the CPA'],
  ['refunds', 'Track your refunds', 'IRS refund links and refund status'], ['bank', 'Refund bank details', 'Client adds or edits their bank for the refund'],
  ['help', 'Help & requests', 'Raise a ticket and see replies (panel + page)'], ['prev', 'Previous years', 'Past returns and documents (panel + page)'],
  ['filings', 'Filings this season', 'Other filings (amendments) for the same client'], ['emails', 'Emails from Taxpolis', 'Copies of emails sent to the client'],
]
export const PC_PAGES = [
  ['phelp', 'Help & requests page', 'Sidebar page to raise and track tickets', 'help'], ['pprev', 'Previous years page', 'Sidebar page with past years', 'prev'],
  ['ptools', 'Tax tools page', 'IRS tools and forms (links managed in Quick links)', null], ['myrefs', 'Referrals & earnings page', 'Referral link and rewards', null],
]
export const PB_AUD = [['all', 'All clients'], ['returning', 'Returning clients only'], ['new', 'New clients only'], ['unpaid', 'Clients with an unpaid invoice'], ['sign', 'Clients who need to sign'], ['docs', 'Clients still uploading documents']]
export const PB_TONES = [['blue', 'Info (blue)'], ['green', 'Good news (green)'], ['amber', 'Reminder (amber)'], ['red', 'Urgent (red)']]
export const buildPortalCfg = () => ({
  hide: {}, pages: {},
  banners: [{ id: 'B1', title: 'Tax deadline: April 15', text: 'Upload your documents by March 31 so we can file on time.', tone: 'amber', aud: 'docs', on: true, from: null, to: null, link: '', lt: '' }],
})
export const bannerLive = b => b.on && (!b.from || b.from <= Date.now()) && (!b.to || b.to + DAY > Date.now())

/* ---------- Mobile numbers ---------- */
export const PH_ROLES = [['caller', 'Agents'], ['process', 'Process team'], ['cpa', 'CPA team'], ['billing', 'Billing team'], ['support', 'Support team'], ['compliance', 'Compliance'], ['marketing', 'Marketing'], ['hr', 'HR']]
export const PH_MODES = [['full', 'Full number'], ['last4', 'Last 4 digits only'], ['hidden', 'Hidden (can still call from the CRM)']]
export const buildPhVis = () => ({ caller: 'full', process: 'last4', cpa: 'last4', billing: 'full', support: 'full', compliance: 'full', marketing: 'hidden', hr: 'hidden' })
export function maskPhone(phone, mode) {
  const d = String(phone || '').replace(/\D/g, '')
  if (!mode || mode === 'full') return phone
  return mode === 'hidden' ? 'Hidden' : '••• ••• ' + d.slice(-4)
}
// The mode that applies to a signed-in person: the Owner always sees the full number.
export const phoneModeFor = (cfg, role) => (role === 'owner' || role === 'client' ? 'full' : cfg[role] || 'full')

/* ---------- Referral rules and offers ---------- */
export const RO_TYPES = [['free', 'Free tax filing (fee waived)'], ['refund', 'Refund of fee already paid'], ['pct', 'Discount on filing fee (%)'], ['cash', 'Cash bonus ($)']]
export const RO_TRIGGERS = [['pay', 'Referred client’s payment is confirmed'], ['filed', 'Referred client’s return is filed'], ['signup', 'Friend signs up']]
export const buildOffers = () => ({
  headline: 'Refer friends, file for free', sub: 'Every friend who files with Taxpolis gets you closer to a free return.', from: null, to: null, friendOff: 10,
  list: [{ id: 'RO0', n: 1, type: 'cash', val: 25, on: true }, { id: 'RO1', n: 3, type: 'pct', val: 50, on: true }, { id: 'RO2', n: 5, type: 'free', val: 0, on: true }], applied: {},
})
export const roLabel = o => (o.type === 'free' ? 'Free tax filing' : o.type === 'refund' ? 'Your paid fee refunded' : o.type === 'pct' ? o.val + '% off your filing fee' : '$' + o.val + ' cash bonus')
