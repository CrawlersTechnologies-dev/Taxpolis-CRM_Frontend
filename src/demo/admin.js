import { DAY } from './people'
import { staffName } from './cases'

// Admin screens on demo data: roles and permissions, document fields and links, lead ID sources,
// CPA firms and the Google Sheets import. All of it lives in the browser until the backend exists.

export const ROLE_LABEL = {
  owner: 'Owner (Admin)', caller: 'Calling agent', support: 'Support team', process: 'Document process', billing: 'Billing', cpa: 'CPA', compliance: 'Compliance', hr: 'HR',
}
export const ROLE_DESC = {
  owner: 'Runs the business. Always has every permission.', caller: 'Calls leads and shares document links.', support: 'Tickets, e-signatures and client questions.',
  process: 'Checks documents before the CPA starts.', billing: 'Invoices, payments and referral payouts.', cpa: 'Quotes and files returns.',
  compliance: 'Watches calls, messages and sign-ins.', hr: 'People, payroll, letters and attendance.',
}
export const BUILTIN_EDITABLE = ['caller', 'support', 'process', 'billing', 'cpa', 'compliance', 'hr']
export const ROLE_MEMBERS = { owner: ['o1'], caller: ['a1', 'a2', 'a3', 'a4'], support: ['s1'], process: ['p1'], billing: ['b1'], cpa: ['c1', 'c2'], compliance: ['k1'], hr: ['h1'] }

export const PERM_CAT = [
  { g: 'Modules', d: 'Which sections appear in the sidebar', items: [
    ['mod.leads', 'Lead management', 'Leads list and lead pages'], ['mod.dialer', 'Dialer', 'Browser calling'], ['mod.analytics', 'Analytics', 'Calls, links and leads handled'],
    ['mod.import', 'Upload leads', 'CSV import'], ['mod.cases', 'Cases', 'Case tracker and case pages'], ['mod.process', 'Document review', 'Process queue'], ['mod.cpa', 'CPA desk', 'Quotes and returns'],
    ['mod.billing', 'Billing', 'Invoices, payments and referral payouts'], ['mod.support', 'Support', 'E-signatures, tickets, WhatsApp inbox, knowledge base'],
    ['mod.comms', 'Communication', 'Client conversations and templates'], ['mod.chat', 'Team chat', 'Internal chat'], ['mod.compliance', 'Compliance', 'Call review, archive, audit log'],
    ['mod.hr', 'My attendance & leave', 'Own attendance and leave requests'], ['mod.hrmgr', 'HR manager views', 'Live board and shifts'], ['mod.owner', 'Owner dashboard', 'Revenue, daily report, scorecards'],
  ] },
  { g: 'Leads', d: 'What this role can do with leads', items: [
    ['lead.scope', 'Which leads', '', [['none', 'None'], ['own', 'Assigned to them'], ['all', 'All leads']]], ['lead.call', 'Call leads'], ['lead.link', 'Generate document links'],
    ['lead.reshare', 'Re-send existing document links'], ['lead.toProcess', 'Send leads to Process'], ['lead.remark', 'Add remarks'], ['lead.notify', 'Notify the assigned agent'],
    ['lead.assign', 'Add, upload and assign leads'], ['lead.edit', 'Edit lead details'],
  ] },
  { g: 'Client communication', d: 'Messaging clients from the CRM', items: [
    ['comm.scope', 'Which clients', '', [['none', 'None'], ['own', 'Their own leads'], ['billing', 'Clients at invoice stage'], ['all', 'All clients']]],
    ['comm.email', 'Email'], ['comm.whatsapp', 'WhatsApp'], ['comm.sms', 'SMS'],
  ] },
  { g: 'Templates', items: [['tpl.use', 'Use templates'], ['tpl.manage', 'Create, edit and delete templates']] },
  { g: 'Document links', items: [['dl.view', 'View all document links'], ['dl.create', 'Create links'], ['dl.edit', 'Edit links'], ['dl.delete', 'Delete links']] },
  { g: 'Team chat', items: [['chat.groups', 'Create group chats']] },
  { g: 'Sensitive data', items: [['data.ssn', 'See full SSN and bank details']] },
]
export const permName = p => PERM_CAT.flatMap(g => g.items).find(i => i[0] === p)?.[1] || p

const MODS = {
  caller: ['leads', 'dialer', 'analytics', 'import', 'cases', 'comms', 'chat', 'hr'], support: ['cases', 'support', 'comms', 'chat', 'hr'], process: ['cases', 'process', 'comms', 'chat', 'hr'],
  billing: ['cases', 'billing', 'comms', 'chat', 'hr'], cpa: ['cases', 'cpa', 'hr'], compliance: ['leads', 'cases', 'compliance', 'comms', 'hr'], hr: ['hr', 'hrmgr'],
}
export function permDefaults(k) {
  const p = {}
  PERM_CAT[0].items.forEach(([key]) => { p[key] = (MODS[k] || []).includes(key.slice(4)) })
  const L = { caller: ['own', 1, 1, 1, 1, 1, 0, 0, 0], support: ['all', 1, 0, 1, 0, 1, 1, 0, 0], process: ['all', 0, 0, 0, 0, 1, 1, 0, 0], billing: ['all', 0, 0, 0, 0, 1, 1, 0, 0], compliance: ['all', 0, 0, 0, 0, 0, 0, 0, 0] }[k] || ['none', 0, 0, 0, 0, 0, 0, 0, 0]
  ;['lead.scope', 'lead.call', 'lead.link', 'lead.reshare', 'lead.toProcess', 'lead.remark', 'lead.notify', 'lead.assign', 'lead.edit'].forEach((x, i) => { p[x] = i ? !!L[i] : L[0] })
  const C = { caller: ['own', 1, 1, 1], support: ['all', 1, 1, 1], billing: ['billing', 1, 1, 1], process: ['all', 1, 0, 0] }[k] || ['none', 0, 0, 0]
  ;['comm.scope', 'comm.email', 'comm.whatsapp', 'comm.sms'].forEach((x, i) => { p[x] = i ? !!C[i] : C[0] })
  p['tpl.use'] = ['caller', 'support', 'process', 'billing'].includes(k); p['tpl.manage'] = false
  p['dl.view'] = k === 'compliance'; p['dl.create'] = p['dl.edit'] = p['dl.delete'] = false
  p['chat.groups'] = ['support', 'process', 'billing'].includes(k); p['data.ssn'] = ['process', 'cpa'].includes(k)
  return p
}
export const buildPerms = () => Object.fromEntries(BUILTIN_EDITABLE.map(k => [k, permDefaults(k)]))

/* ---------- document fields ---------- */
export const DF_KINDS = [['file', 'File upload', 'upload'], ['text', 'Short text', 'text'], ['number', 'Number', 'text'], ['date', 'Date', 'cal'], ['select', 'Dropdown', 'down']]
export const DF_TAGS = [['State', 'State return'], ['FBAR', 'FBAR'], ['FATCA', 'FATCA'], ['Business', 'Business']]
export const dfKind = k => DF_KINDS.find(x => x[0] === k) || DF_KINDS[0]
export const dfAutoText = x => (x.auto === 'all' ? 'Every link' : x.auto === 'tags' ? x.tags.map(t => (DF_TAGS.find(y => y[0] === t) || [t, t])[1]).join(', ') + ' returns' : 'Only when picked')
export function buildDocFields() {
  let n = 1
  const f = (name, kind, help, o = {}) => ({ id: 'F-' + n++, name, kind, help, required: o.required !== false, auto: o.auto || 'none', tags: o.tags || [], options: o.options || [], accept: 'PDF, JPG, PNG', active: true, created: Date.now() - 20 * DAY })
  return [
    f('W-2', 'file', 'From each employer for 2025. A clear photo or PDF.', { auto: 'all' }), f('Passport / visa (I-797)', 'file', 'Photo page and the current visa or I-797 approval notice.', { auto: 'all' }),
    f('India bank balances (FBAR)', 'file', 'Highest balance in 2025 for every NRE, NRO and savings account.', { auto: 'tags', tags: ['FBAR', 'FATCA'] }),
    f('India rental income statement', 'file', 'Rent received and property tax paid in 2025.'), f('1098 mortgage', 'file', 'Mortgage interest statement from your lender.', { required: false }),
    f('1099-INT / 1099-DIV', 'file', 'Interest and dividend statements from US banks and brokers.', { required: false }), f('Prior-year return', 'file', 'Your 2024 return, so the CPA can carry over numbers.', { auto: 'all', required: false }),
    f('Business P&L', 'file', 'Income and expenses for your side business.', { auto: 'tags', tags: ['Business'] }), f('1099-NEC', 'file', 'Contractor income forms you received.', { auto: 'tags', tags: ['Business'] }),
    f('Filing status', 'select', 'How you plan to file for 2025.', { auto: 'all', options: ['Single', 'Married filing jointly', 'Married filing separately', 'Head of household'] }),
    f('Number of dependents', 'number', 'Children or relatives you support who live with you.', { auto: 'all', required: false }),
    f('Days spent in the US in 2025', 'number', 'Used to check residency for tax purposes.', { auto: 'tags', tags: ['FBAR'], required: false }),
  ]
}

/* ---------- document links ---------- */
export const RETURN_TYPES = ['1040', '1040 + State', '1040 + FBAR', '1040 + State + FBAR', '1040 + FBAR + FATCA', 'Business + 1040']
export const linkExpiry = (k, ls) => ls[k.id]?.exp || k.created + 30 * DAY
export const linkWaiting = k => ['link_shared', 'resubmission'].includes(k.status)
export function linkState(k, ls) {
  const s = ls[k.id] || {}
  if (s.deleted) return ['deleted', 'Deleted', '']
  if (s.revoked) return ['off', 'Turned off', 'red']
  if (!linkWaiting(k)) return ['done', 'Completed', 'green']
  if (Date.now() > linkExpiry(k, ls)) return ['expired', 'Expired', 'amber']
  return ['active', 'Active', 'blue']
}
export const linkToken = (k, ls) => ls[k.id]?.token || k.refCode.toLowerCase() + k.id.slice(-4).toLowerCase()

// A new case waiting for documents, created when Admin makes a document link for a lead.
export function newLinkCase(lead, cases, ret, docs) {
  const n = Math.max(4100, ...cases.map(k => +k.id.slice(3) || 0)) + 1
  const id = 'TX-' + n
  return {
    id, leadId: lead.id, clientName: lead.name, state: lead.state, agent: lead.owner, status: 'link_shared', created: Date.now(), refCode: 'REF' + (2100 + n - 4100), tax_year: 2025,
    email: lead.name.toLowerCase().replace(/\s+/g, '.') + '@gmail.com', phone: lead.phone, visa: lead.visa, ssn4: '0000', ret, round: 1, statusSince: Date.now(), linkOpened: false,
    docs: docs.map((name, i) => ({ id: 'd' + i, name, status: 'missing', file: null, ver: 0, t: null, via: null, remark: '' })), reviews: [], quote: null, invoice: null,
    history: [{ t: Date.now(), kind: 'link', text: 'Document link created in Admin', by: 'o1' }], reviewCpa: null, execCpa: null, fileNo: null,
    esign: { status: 'not_sent', contacts: [] }, supportNote: '', filing: null, irs: null, refundSt: null, closedAt: null, bank: false, calls: [],
  }
}
export const docsForReturn = (fields, ret) => fields.filter(x => x.kind === 'file' && x.active && (x.auto === 'all' || (x.auto === 'tags' && x.tags.some(t => new RegExp(t, 'i').test(ret))))).map(x => x.name)

/* ---------- lead ID sources and CPA firms ---------- */
export const buildSources = () => [
  ['Meta Ads (Facebook / Instagram)', 'MT', 1450, 1000, 'Facebook Ads'], ['Referral', 'REF', 291, 260, 'Referral'], ['Existing client', 'EX', 531, 500, 'Existing client'], ['HubSpot', 'HUB', 18042, 17950, 'HubSpot'],
  ['Google Ads', 'GA', 138, 100, 'Google Ads'], ['Website form', 'WEB', 164, 100, 'Website form'], ['LinkedIn', 'LI', 112, 100, 'LinkedIn'], ['Webinar', 'WB', 107, 100, 'Webinar'],
  ['CSV import', 'IMP', 380, 100, 'CSV import'], ['Walk-in / call', 'WI', 121, 100, 'Walk-in / call'], ['Portal sign-up', 'PS', 105, 100, 'Portal sign-up'],
].map(([label, px, next, start, src]) => ({ label, px, next, src, leads: next - start }))
export const buildFirms = () => ({ firms: [{ id: 'TP', name: 'TP Tax Associates', px: 'TP', next: 751 }, { id: 'WP', name: 'WP CPA Group', px: 'WP', next: 21 }], def: 'TP', cpaFirm: { c1: 'TP', c2: 'WP' } })

/* ---------- Google Sheets paste ---------- */
const IMP_COLS = {
  lead: /lead/i, old: /old/i, file: /^(new )?file ?no|^file$/i, staff: /staff/i, date: /date/i, name: /name/i, phone: /conta|phone|mobile/i, email: /mail/i,
  filing: /filing type|remarks|^file$|filing/i, ftype: /file type/i, ref: /refer/i, refund: /refund/i, efile: /efile|e-file/i,
}
export const IMP_KEYS = Object.keys(IMP_COLS)
export function parseSheet(txt, existingFiles) {
  const lines = txt.replace(/\r/g, '').split('\n').filter(x => x.trim())
  if (lines.length < 2) return null
  const sep = lines[0].includes('\t') ? '\t' : ','
  const rows = lines.map(l => l.split(sep).map(x => x.trim().replace(/^"|"$/g, '')))
  const head = rows[0], map = {}
  head.forEach((h, i) => {
    for (const k in IMP_COLS) {
      if (map[k] == null && IMP_COLS[k].test(h) && !(k === 'file' && /old/i.test(h)) && !(k === 'filing' && /file ?no/i.test(h))) { map[k] = i; break }
    }
  })
  const out = rows.slice(1).map((r, i) => {
    const g = k => (map[k] != null ? (r[map[k]] || '').replace(/[()]/g, '').trim() : '')
    const fm = g('filing').match(/(REG|AMD|NEC|LLC|K1)[ -]?(\d{4})/i) || []
    const o = { row: i + 2, lead: g('lead').toUpperCase(), old: g('old').toUpperCase(), file: g('file').toUpperCase(), staff: g('staff'), date: g('date'), name: g('name'), phone: g('phone'), email: g('email'),
      kind: (fm[1] || 'REG').toUpperCase(), year: +(fm[2] || 2025), ftype: g('ftype'), ref: g('ref'), refund: g('refund'), efile: g('efile'), issues: [] }
    if (!o.name) o.issues.push('No name')
    if (!o.file && !o.lead) o.issues.push('No file no or lead ID')
    if (o.file && existingFiles.includes(o.file)) o.issues.push('File no already in CRM')
    return o
  })
  return { head, map, rows: out }
}
export const SAMPLE_SHEET = 'LEAD ID\tOLD FILE NO\tFILE NO\tSTAFF\tDATE\tNAME\tCONTACT\tMAIL\tREMARKS\tREFERRED BY\tREFUND STATUS\tEFILE STATUS\n'
  + 'REF-090\t(TP-0459)\t(TP-0359)\tVIVEK\t09-03-2025\tNagisetty hari kalyan\t4787100000\thari.k@gmail.com\tREG-2024\tARJUN PARDASANI\tREFUND\tE FILING DONE\n'
  + 'EX-2123\t(TP-0296)\t(TP-0364)\tNAINIKA\t09-03-2025\tMOHAMMED UMAR ANSARI\t6081000000\tumar@gmail.com\tLLC-2024\t\tDUE\tE FILING DONE\n'
  + 'MT-1450\t\t\tAJAY\t11-03-2026\tPAVAN AKSHAY ABHANGE\t5519000000\tpavan@gmail.com\tREG-2025\t\t\t\n'
  + 'HUB-33941\t\t\tAJAY\t10-03-2026\tPENCHULA PAVAN KUMAR\t4209000000\tppavan@gmail.com\tREG-2025\t\t\t'
export { staffName }
