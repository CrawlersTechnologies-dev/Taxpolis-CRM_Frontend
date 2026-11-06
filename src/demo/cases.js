import { AGENTS, DAY, HOUR, ST, agentName, myAgentId } from './people'

// The demo case workflow: sample cases plus every step a case can take, as small
// pure functions. Screens call them through the shared 'cases' list.

export const CPAS = [{ id: 'c1', name: 'Meera Rao' }, { id: 'c2', name: 'Suresh Iyer' }]
const OTHERS = { p1: 'Nandini P.', b1: 'Kiran B.', s1: 'Farah S.', o1: 'Upaad', k1: 'Sana R.', h1: 'Asha T.' }
// A sample-data id (like c1 or p2) becomes a name; a real person's name from the server is shown as it is.
const isSampleId = id => /^[a-z]{1,2}\d*$/.test(id)
export const staffName = id => (!id ? '—' : !isSampleId(id) ? id : agentName(id) !== '—' ? agentName(id) : CPAS.find(c => c.id === id)?.name || OTHERS[id] || 'System')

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
export const docLink = k => `https://taxpolis.com/upload/${k.id.toLowerCase()}-${k.refCode.toLowerCase()}`

// Who the signed-in person acts as in the demo.
export function actor(me) {
  if (me.role === 'caller') return myAgentId(me)
  if (me.role === 'cpa') return CPAS.find(c => c.name.toLowerCase() === (me.full_name || '').toLowerCase())?.id || 'c1'
  return { process: 'p1', billing: 'b1', support: 's1', compliance: 'k1', hr: 'h1' }[me.role] || 'o1'
}
export function visibleCases(cases, me) {
  if (me.role === 'caller') return cases.filter(k => k.agent === actor(me))
  if (me.role === 'cpa') return cases.filter(k => k.reviewCpa === actor(me) || k.execCpa === actor(me))
  return cases
}
export function canAct(k, me) {
  const o = ST[k.status].owner
  if (!o || o === 'client') return false
  if (me.role === 'owner') return true
  if (me.role !== ROLE_OF[o]) return false
  // Real cases say who the agent and CPAs are by id; the sample cases still use their old ids.
  if (me.role === 'caller') return k.agentId != null ? k.agentId === me.profile_id : k.agent === actor(me)
  if (me.role === 'cpa') {
    const id = k.status === 'cpa_review' ? k.reviewCpaId : k.execCpaId
    return id != null ? id === me.profile_id : (k.status === 'cpa_review' ? k.reviewCpa : k.execCpa) === actor(me)
  }
  return true
}

/* ---------- sample cases ---------- */
export const quoteLines = (ret, state) => {
  const l = [['Federal 1040', 220]]
  if (/State/.test(ret)) l.push([state + ' state return', 90])
  if (/FBAR/.test(ret)) l.push(['FBAR (FinCEN 114)', 120])
  if (/FATCA/.test(ret)) l.push(['FATCA 8938', 150])
  if (/Business/.test(ret)) l.push(['Schedule C business', 190])
  return l.map(([svc, amt]) => ({ svc, amt }))
}
export const docsFor = ret => {
  const a = ['W-2', 'Passport / visa (I-797)']
  if (/FBAR/.test(ret)) a.push('India bank balances (FBAR)')
  if (/Business/.test(ret)) a.push('Business P&L', '1099-NEC')
  a.push('Prior-year return')
  return a
}
export const DOC_LIBRARY = ['W-2', 'Passport / visa (I-797)', '1099-INT / 1099-DIV', 'India rental income statement', 'India bank balances (FBAR)', 'Business P&L', '1099-NEC', 'Prior-year return', 'Health insurance form 1095-A']

const RETURNS = ['Federal + State', 'Federal + FBAR', 'Federal', 'Federal + State', 'Federal + State + FATCA', 'Federal + State', 'Federal + Business', 'Federal']
const ORDER = Object.keys(ST)
const EXTRA = [['returned', 0], ['resubmission', 1], ['billing', 5], ['verified', 7], ['filed', 10]] // status, lead index

export function buildCases(base, leads) {
  const now = Date.now()
  const all = base.map(k => ({ ...k }))
  EXTRA.forEach(([status, li], j) => {
    const lead = leads[li]
    lead.caseId = 'TX-' + (4109 + j)
    if (lead.status === 'new') lead.status = 'interested'
    all.push({ id: lead.caseId, leadId: lead.id, clientName: lead.name, state: lead.state, agent: lead.owner, status, created: Math.min(lead.created + DAY, now - 2 * HOUR), refCode: 'REF' + (2109 + j), tax_year: 2025 })
  })
  let fileNo = 0
  return all.map((k, i) => {
    const lead = leads.find(l => l.id === k.leadId)
    const rank = ORDER.indexOf(k.status)
    const ret = RETURNS[i % RETURNS.length]
    const rd = s => rank >= ORDER.indexOf(s)
    const stageDays = { link_shared: 4, submitted: 2, returned: 1, resubmission: 3, cpa_review: 3, billing: 0.5, invoiced: 8, paid: 0.3, in_progress: 2, esign: 4, verified: 1, filed: 1, closed: 12 }[k.status]
    const statusSince = now - stageDays * DAY - (i % 4) * HOUR
    const t0 = now - 20 * DAY + i * HOUR
    const docs = docsFor(ret).map((name, d) => {
      let status = 'approved'
      if (k.status === 'link_shared') status = d === 0 ? 'uploaded' : 'missing'
      else if (k.status === 'submitted') status = 'uploaded'
      else if (k.status === 'returned' || k.status === 'resubmission') status = d === 1 ? 'rejected' : 'uploaded'
      const has = status !== 'missing'
      return { id: 'd' + d, name, status, file: has ? name.replace(/\W+/g, '_').toLowerCase() + '.pdf' : null, ver: has ? 1 : 0, t: has ? t0 + DAY : null, via: null,
        remark: status === 'rejected' ? 'Image is blurry. Upload a clear scan.' : '' }
    })
    const reviews = []
    if (rd('cpa_review') && rank >= 4) reviews.push({ round: 1, t: t0 + 3 * DAY, by: 'p1', result: 'approved', remarks: 'Documents verified.', rejected: [] })
    if (k.status === 'returned' || k.status === 'resubmission') reviews.push({ round: 1, t: statusSince, by: 'p1', result: 'returned', remarks: `Please get a clearer ${docs[1].name} from the client.`, rejected: [docs[1].name] })
    const lines = quoteLines(ret, k.state)
    const quote = rd('billing') && rank >= 5 ? { lines, note: 'Based on the approved documents. No amendments needed.', by: CPAS[i % 2].id } : null
    const total = lines.reduce((a, l) => a + l.amt, 0)
    const discount = i % 3 === 0 ? 20 : 0
    const invoice = rd('invoiced') && quote ? {
      id: 'INV-' + (7001 + i), sharedAt: statusSince - (k.status === 'invoiced' ? 0 : 2 * DAY), discount, reminders: k.status === 'invoiced' && stageDays > 7 ? 1 : 0,
      payments: rd('paid') ? [{ amt: total - discount, method: ['Bank transfer', 'Zelle', 'Wise', 'Razorpay'][i % 4], t: statusSince - (k.status === 'paid' ? 0 : 3 * DAY) }] : [],
    } : null
    const signed = rd('verified')
    const filed = rd('filed')
    const history = [
      { t: k.created, kind: 'link', text: 'Document link shared with ' + k.clientName, by: k.agent },
      ...(rank >= 1 && k.status !== 'resubmission' ? [{ t: t0 + DAY, kind: 'submit', text: 'Client submitted documents', by: 'client' }] : []),
      ...(reviews.map(r => ({ t: r.t, kind: 'review', text: r.result === 'approved' ? 'Documents approved and forwarded to the CPA' : 'Returned to agent: ' + r.remarks, by: r.by }))),
      ...(quote ? [{ t: t0 + 5 * DAY, kind: 'quote', text: 'CPA quotation submitted: ' + money(total), by: quote.by }] : []),
      ...(invoice ? [{ t: invoice.sharedAt, kind: 'invoice', text: 'Invoice ' + invoice.id + ' sent to the client', by: 'b1' }] : []),
      ...(invoice?.payments.map(p => ({ t: p.t, kind: 'payment', text: 'Payment received: ' + money(p.amt, 1) + ' · ' + p.method, by: 'b1' })) || []),
    ].sort((a, b) => a.t - b.t)
    if (k.status !== 'link_shared') fileNo += 1
    return {
      ...k, fileNo: k.status !== 'link_shared' ? 'TP-' + String(fileNo).padStart(4, '0') : null,
      email: k.clientName.toLowerCase().replace(/\s+/g, '.') + '@gmail.com', phone: lead?.phone || '', visa: lead?.visa || 'H1B', ssn4: String(2100 + i * 37).slice(-4),
      ret, docs, reviews, quote, invoice, history, round: reviews.length ? reviews.length : 1, statusSince, linkOpened: k.status === 'link_shared' && i % 2 ? false : t0,
      reviewCpa: rd('cpa_review') && rank >= 4 ? CPAS[i % 2].id : null, execCpa: rd('in_progress') ? CPAS[i % 2].id : null,
      esign: rd('esign') ? { status: signed ? 'signed' : 'sent', sentAt: statusSince - (signed ? 2 * DAY : 0), signedAt: signed ? statusSince - DAY : null, sig: k.clientName, contacts: [] } : { status: 'not_sent', contacts: [] },
      supportNote: rd('esign') ? `Ask ${k.clientName.split(' ')[0]} to check email and e-sign Form 8879 today.` : '',
      filing: filed ? { t: statusSince - DAY, on: new Date(statusSince - DAY).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), by: i % 5 === 0 ? 'Paper filing' : 'E-file' } : null,
      irs: filed ? { fed: { st: ['accepted', 'done', 'received', 'rejected'][i % 4] }, state: /State/.test(ret) ? { st: ['accepted', 'received'][i % 2] } : null, informed: k.status === 'closed' ? [statusSince] : [] } : null,
      refundSt: filed ? ['refund', 'due_f', 'refund', 'nil', 'due_b'][i % 5] : null,
      closedAt: k.status === 'closed' ? statusSince : null,
      // Refund bank details on file (Billing collects them) and the calls Billing has made about this case.
      bank: rd('paid') ? true : i % 3 === 1, calls: [],
    }
  })
}

/* ---------- workflow steps: each returns the updated case ---------- */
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
