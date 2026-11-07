const DAY = 86400000
const HOUR = 3600000

// Case helpers: labels, money, and the small functions the case screens use to update a case on screen after the server accepts a step.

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
export const CPAS = [] // the real list comes from the server
export const staffName = id => id || '—'

export const OWNER_LBL = { agent: 'Agent', process: 'Process', cpa: 'CPA', billing: 'Billing', support: 'Support', client: 'Client' }
const ROLE_OF = { agent: 'caller', process: 'process', cpa: 'cpa', billing: 'billing', support: 'support' }
export const STEPS = ['Lead added', 'Agent contact', 'Documents', 'Process review', 'CPA quote', 'Billing invoice', 'Payment', 'CPA filing', 'E-signature', 'Filed', 'Closed']
export const STEP_WHO = ['Owner', 'Agent', 'Client uploads', 'Process team', 'CPA', 'Billing team', 'Client pays', 'CPA', 'Support + client', 'Support', 'Support']
export const DOC_ST = { missing: ['Not uploaded', ''], uploaded: ['Uploaded', 'blue'], approved: ['Approved', 'green'], rejected: ['Needs correction', 'red'] }
export const REFUND_ST = [['refund', 'Refund'], ['due_f', 'Due · Federal'], ['due_s', 'Due · State'], ['due_b', 'Due · Federal + State'], ['nil', 'Nil']]
export const rsLabel = v => (REFUND_ST.find(x => x[0] === v) || [, '—'])[1]
export const IRS_STEPS = [['filed', 'Filed'], ['received', 'Received'], ['accepted', 'Accepted'], ['done', 'Refund issued / paid']]

export const money = (v, dp) => (v == null || Number.isNaN(v)) ? '—' : '$' + (dp ? Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(v).toLocaleString('en-US'))
export const kmoney = v => (v >= 1000 ? '$' + (v / 1000).toFixed(1) + 'k' : '$' + Math.round(v))
// When the Owner hides fees from this person the server sends no amounts (feeHidden), and these give null, which shows as a dash.
export const quoteTotal = k => (k.feeHidden ? null : k.quote ? k.quote.lines.reduce((a, l) => a + l.amt, 0) : 0)
export const invTotal = k => (k.feeHidden ? null : quoteTotal(k) - (k.invoice?.discount || 0))
export const invPaid = k => (k.feeHidden ? null : k.invoice ? k.invoice.payments.reduce((a, p) => a + p.amt, 0) : 0)
export const docsOk = k => k.docs.filter(d => d.status === 'approved').length
export const docsUp = k => k.docs.filter(d => d.file).length
export const isOpen = k => k.status !== 'closed'
export const inStage = k => {
  const d = Date.now() - k.statusSince
  return d < HOUR ? '<1h' : d < DAY ? Math.floor(d / HOUR) + 'h' : Math.floor(d / DAY) + 'd'
}
const LATE_DAYS = { link_shared: 3, resubmission: 2, returned: 1, submitted: 1, cpa_review: 2, billing: 1, invoiced: 7, paid: 1, in_progress: 3, esign: 3, verified: 2, filed: 2 }
export const isLate = k => (LATE_DAYS[k.status] || 99) * DAY < Date.now() - k.statusSince

export function canAct(k, me) {
  const o = ST[k.status].owner
  if (!o || o === 'client') return false
  if (me.role === 'owner') return true
  if (me.role !== ROLE_OF[o]) return false
  if (me.role === 'caller') return k.agentId === me.profile_id
  if (me.role === 'cpa') return (k.status === 'cpa_review' ? k.reviewCpaId : k.execCpaId) === me.profile_id
  return true
}

export const DOC_LIBRARY = ['W-2', 'Passport / visa (I-797)', '1099-INT / 1099-DIV', 'India rental income statement', 'India bank balances (FBAR)', 'Business P&L', '1099-NEC', 'Prior-year return', 'Health insurance form 1095-A']

/* ---------- on-screen updates: each returns the updated case ---------- */
const stamp = (k, status, kind, text, by) => ({
  ...k, status, statusSince: Date.now(), history: [...k.history, { t: Date.now(), kind, text, by }],
})
const log = (k, kind, text, by) => ({ ...k, history: [...k.history, { t: Date.now(), kind, text, by }] })

export const flow = {
  addDoc: (k, name, by) => log({ ...k, docs: [...k.docs, { id: 'd' + Date.now(), name, status: 'missing', file: null, ver: 0, t: null, via: null, remark: '' }] }, 'docs', `Document requested: ${name}`, by),
  reviewDoc: (k, id, ok, remark = '') => ({ ...k, docs: k.docs.map(d => (d.id === id ? { ...d, status: ok ? 'approved' : 'rejected', remark: ok ? '' : remark } : d)) }),
  // The client uploads one document on their own upload page, then presses Submit.
  clientUpload: (k, id, file) => ({ ...k, linkOpened: k.linkOpened || Date.now(), docs: k.docs.map(d => (d.id === id ? { ...d, status: 'uploaded', file, ver: d.ver + 1, t: Date.now(), remark: '' } : d)) }),
  clientSubmit: k => stamp(k, 'submitted', 'submit', 'Client submitted documents', 'client'),
  approveAll: k => ({ ...k, docs: k.docs.map(d => (d.status === 'uploaded' ? { ...d, status: 'approved' } : d)) }),
  externalDocs: (k, by) => stamp({ ...k, round: k.round, docs: k.docs.map(d => (d.file ? d : { ...d, status: 'uploaded', file: d.name.replace(/\W+/g, '_').toLowerCase() + '.pdf', ver: 1, t: Date.now(), via: 'WhatsApp / email' })) },
    'submitted', 'submit', 'Documents received from external sources; sent for review', by),
  approveCase: (k, cpa, by, fileNo) => stamp({ ...k, fileNo: fileNo || k.fileNo, reviewCpa: cpa, reviews: [...k.reviews, { round: k.round, t: Date.now(), by, result: 'approved', remarks: 'Documents verified.', rejected: [] }] },
    'cpa_review', 'review', `Verified by ${staffName(by)} and forwarded to ${staffName(cpa)}`, by),
  returnCase: (k, remarks, by) => stamp({ ...k, reviews: [...k.reviews, { round: k.round, t: Date.now(), by, result: 'returned', remarks, rejected: k.docs.filter(d => d.status === 'rejected').map(d => d.name) }] },
    'returned', 'review', 'Returned to agent: ' + remarks, by),
  requestResubmission: (k, note, channel, by) => stamp({ ...k, round: k.round + 1 }, 'resubmission', 'agent', `Client contacted by ${channel}; resubmission requested`, by),
  submitQuote: (k, lines, note, by) => stamp({ ...k, quote: { lines, note, by } }, 'billing', 'quote', 'CPA quotation submitted: ' + money(lines.reduce((a, l) => a + l.amt, 0)), by),
  shareInvoice: (k, discount, channel, by) => stamp({ ...k, invoice: { id: 'INV-' + (7100 + Math.floor(Math.random() * 800)), sharedAt: Date.now(), discount, reminders: 0, payments: [] } }, 'invoiced', 'invoice', `Invoice sent by ${channel}`, by),
  remind: (k, by) => log({ ...k, invoice: { ...k.invoice, reminders: k.invoice.reminders + 1 } }, 'invoice', 'Payment reminder sent', by),
  pay: (k, amt, method, by) => {
    const next = { ...k, invoice: { ...k.invoice, payments: [...k.invoice.payments, { amt, method, t: Date.now() }] } }
    return invPaid(next) >= invTotal(next) - 0.01 ? stamp(next, 'paid', 'payment', `Paid in full: ${money(amt, 1)} · ${method}`, by) : log(next, 'payment', `Partial payment: ${money(amt, 1)} · ${method}`, by)
  },
  confirmPayment: (k, cpa, by) => stamp({ ...k, execCpa: cpa }, 'in_progress', 'work', `Payment confirmed; assigned to ${staffName(cpa)} for filing`, by),
  completeWork: (k, instructions, by) => stamp({ ...k, supportNote: instructions, esign: { status: 'sent', sentAt: Date.now(), signedAt: null, sig: null, contacts: [] } }, 'esign', 'esign', 'Filing work complete; signature email sent to the client', by),
  contact: (k, channel, note, by) => log({ ...k, esign: { ...k.esign, contacts: [{ channel, note, t: Date.now() }, ...k.esign.contacts] } }, 'support', `Client contacted by ${channel}`, by),
  resendEsign: (k, by) => log({ ...k, esign: { ...k.esign, sentAt: Date.now() } }, 'esign', 'Signature email resent', by),
  clientSigns: (k, by) => log({ ...k, esign: { ...k.esign, status: 'signed', signedAt: Date.now(), sig: k.clientName } }, 'esign', `${k.clientName} signed Form 8879`, by),
  verify: (k, by) => stamp(k, 'verified', 'esign', 'Signature verified by support', by),
  markFiled: (k, refundSt, paper, by) => stamp({ ...k, refundSt, filing: { t: Date.now(), on: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), by: paper ? 'Paper filing' : 'E-file' },
    irs: { fed: { st: 'filed' }, state: /State/.test(k.ret) ? { st: 'filed' } : null, informed: [] } }, 'filed', 'work', paper ? 'Filed on paper' : 'E-filed with the IRS', by),
  informClient: (k, by) => stamp({ ...k, closedAt: Date.now(), irs: { ...k.irs, informed: [Date.now()] } }, 'closed', 'close', 'Client informed; case closed', by),
}
