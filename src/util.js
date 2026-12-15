import { zoneOf } from './leads/leadUtils'

// The return being filed now covers last year (2026 -> 2025), and rolls over on 1 January by itself.
export const taxYear = () => new Date().getFullYear() - 1

// The client's local time; calls are allowed 8 AM to 9 PM there.
export function localInfo(state) {
  const timeZone = zoneOf(state)
  const d = new Date()
  const h = +new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', hourCycle: 'h23' }).format(d)
  const t = new Intl.DateTimeFormat('en-US', { timeZone, hour: 'numeric', minute: '2-digit' }).format(d)
  const z = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' }).formatToParts(d).find(p => p.type === 'timeZoneName').value
  return { h, t, z, ok: h >= 8 && h < 21 }
}

const REFUND_TEXT = { refund: 'Refund', REFUND: 'Refund', due: 'Due', DUE: 'Due', nil: 'Nil', NIL: 'Nil', due_f: 'Due · Federal', due_s: 'Due · State', due_b: 'Due · Federal + State' }
export const refundText = v => REFUND_TEXT[v] || '—'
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
  a.href = url; a.download = name; a.style.display = 'none'
  document.body.appendChild(a); a.click()
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url) }, 60000)  // not at once: some browsers cancel the download
}

