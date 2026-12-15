import { useEffect, useState } from 'react'
import ReferredLead from '../leads/ReferredLead.jsx'
import { apiGet, apiPost } from '../api'
import { DataTable, FilterBar, Kpis } from '../parts'
import { StPill, useCases } from '../cases/parts'
import { Icon, toast } from '../ui'
import { pretty, telHref } from '../phone'
import { EstimateCell, EstimateSendAction, EstimateSentCell, needsSend } from '../cases/Estimate.jsx'
import { money, quoteTotal } from '../caseutil'
import { BankCell, useBankFlags } from './bank.jsx'
import { LogResponse, followText } from './LogResponse.jsx'

// What Billing marks after talking to the client (same list as the backend's BILL_DISPOSITIONS).
const DISP = [['interested', 'Interested'], ['discussed', 'Discussed · thinking'], ['callback', 'Call back'], ['noanswer', 'No answer'], ['willpay', 'Will pay on date'],
  ['linksent', 'Payment link sent'], ['estsent', 'Estimate sent'], ['notint', 'Not interested'], ['wrong', 'Wrong number'], ['dnd', 'DND']]
const WORKING = ['billing', 'invoiced', 'paid'] // the CPA's estimate is with Billing, sent and waiting for payment, or paid
const BEFORE = ['link_shared', 'resubmission', 'submitted', 'returned', 'cpa_review']
const SETS = [['all', 'All', () => true], ['send', 'Estimate to send', k => k.status === 'billing' && (k.est?.versions.length ? needsSend(k) : !k.invoice?.sharedAt)],
  ['wait', 'Waiting for payment', k => k.status === 'invoiced'], ['paid', 'Paid', k => k.status === 'paid'],
  ['nobank', 'No bank details', (k, fl) => !!fl?.bank_missing]]
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const ago = t => { const m = Math.max(0, Math.round((Date.now() - t) / 60000)); return m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago` }
const save = (k, body, ok) => apiPost(`/api/cases/${k.id}/billing-note`, body).then(() => { if (ok) toast(ok, 'check'); return true }, e => { toast(e.message, 'alert'); return false })

// Billing → Leads: clients whose estimate the CPA has prepared. Send it, take payment, note what the client said.
export default function BillingLeads({ head, me, onGo }) {
  const bank = useBankFlags()
  const { mine: K, byStatus } = useCases(me, { status: WORKING.join(','), counts: true }) // only the files with an estimate; the rest is counted by the server
  const [set, setSet] = useState('all')
  const [f, setF] = useState({ q: '', ft: '', d: '' })
  const [adding, setAdding] = useState(null)
  const [text, setText] = useState('')
  const [canRef, setCanRef] = useState(false) // may this person add a friend a client referred
  const [referring, setReferring] = useState(false)
  const [logging, setLogging] = useState(null) // { k, st }: the Log response pop-up
  useEffect(() => { apiGet('/api/leads/meta').then(m => setCanRef(!!m.can?.ref_add), () => {}) }, [])
  const base = K.filter(k => WORKING.includes(k.status))
  const types = [...new Set(base.flatMap(k => k.fileTypes || []))].sort()
  const q = f.q.trim().toLowerCase()
  const rows = base.filter(k => SETS.find(s => s[0] === set)[2](k, bank[k.id]))
    .filter(k => (!q || `${k.clientName} ${k.email} ${k.phone} ${k.fileNo || ''} ${k.leadId} ${k.id}`.toLowerCase().includes(q))
      && (!f.ft || (f.ft === '__none' ? !(k.fileTypes || []).length : (k.fileTypes || []).includes(f.ft)))
      && (!f.d || (f.d === '__none' ? !k.billDisposition : k.billDisposition === f.d)))
    .sort((a, b) => WORKING.indexOf(a.status) - WORKING.indexOf(b.status) || a.statusSince - b.statusSince)
  const moved = Object.entries(byStatus).filter(([st]) => !WORKING.includes(st) && !BEFORE.includes(st)).reduce((a, [, n]) => a + n, 0)
  const addRemark = k => { const t = text.trim(); if (!t) return; save(k, { remark: t }, 'Remark added.').then(ok => { if (ok) { setAdding(null); setText('') } }) }
  // The table as plain text (tab-separated) to paste into a sheet or a message. Only what this person already sees: no fees, no bank details.
  const copyTable = () => {
    const head = ['Client', 'Mobile number', 'File no', 'Sent', 'Disposition', 'Status']
    const line = k => [k.clientName, pretty(k.phone), k.fileNo || '', k.invoice?.sharedAt ? 'Sent ' + fdate(k.invoice.sharedAt) : 'Not sent yet', DISP.find(d => d[0] === k.billDisposition)?.[1] || '', k.status]
    navigator.clipboard?.writeText([head, ...rows.map(line)].map(r => r.join('\t')).join('\n')).then(() => toast(`Copied ${rows.length} row${rows.length === 1 ? '' : 's'}`, 'check'), () => toast('Could not copy', 'alert'))
  }
  const actions = <>
    {canRef && <button className="btn" onClick={() => setReferring(true)}><Icon name="plus" />Add referred lead</button>}
    <button className="btn" onClick={copyTable} disabled={!rows.length}><Icon name="file" />Copy estimate table</button>
  </>
  return (
    <>
      {head(actions)}
      {referring && <ReferredLead onClose={() => setReferring(false)} onAdded={() => setReferring(false)} />}
      <Kpis items={[{ l: 'With estimates', v: base.length }, { l: 'Estimate to send', v: base.filter(SETS[1][2]).length, d: 'new or revised' },
        { l: 'Waiting for payment', v: base.filter(SETS[2][2]).length }, { l: 'Call backs due', v: base.filter(k => k.billDisposition === 'callback').length, d: 'marked call back' }]} />
      <FilterBar q={f.q} onQ={v => setF({ ...f, q: v })} placeholder="Search client, mobile number, file no or lead ID" value={set} onValue={setSet} chips={SETS.map(([k, l, fn]) => [k, l, base.filter(x => fn(x, bank[x.id])).length])}>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="File type" value={f.ft} onChange={e => setF({ ...f, ft: e.target.value })}><option value="">All file types</option>{types.map(t => <option key={t}>{t}</option>)}<option value="__none">File type not set</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Disposition filter" value={f.d} onChange={e => setF({ ...f, d: e.target.value })}><option value="">Disposition: any</option><option value="__none">Not set</option>{DISP.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </FilterBar>
      <DataTable rows={rows} onRow={k => onGo('case/' + k.id)} empty="No clients with an estimate yet. They appear here when the CPA sends one." cols={[
        { h: 'Client', cell: k => <><span className="nm">{k.clientName}</span><div className="muted" style={{ fontSize: 12 }}>{k.leadId}{k.fileTypes?.length ? ' · ' + k.fileTypes.join(', ') : ''}</div></> },
        { h: 'Mobile number', cell: k => (telHref(k.phone) ? <a className="mono nocopy" href={telHref(k.phone)} onClick={e => e.stopPropagation()}>{pretty(k.phone)}</a> : <span className="mono nocopy">{k.phone || '—'}</span>) },
        { h: 'File no', cell: k => (k.fileNo ? <span className="mono b fno" style={{ fontSize: 12.5 }}>{k.fileNo}</span> : <span className="muted">—</span>) },
        { h: 'Estimate · Fee', cell: k => <><EstimateCell k={k} />{!k.feeHidden && k.quote && <div className="muted" style={{ fontSize: 11.5 }}>Fee {money(quoteTotal(k), 1)}</div>}</> },
        { h: 'Sent', cell: k => <EstimateSentCell k={k} /> },
        { h: 'Action', cell: k => <EstimateSendAction k={k} /> },
        { h: 'Bank', cell: k => <BankCell fl={bank[k.id]} /> },
        { h: 'Disposition', cell: k => (
          <div onClick={e => e.stopPropagation()}>
            {/* "Will pay on date" needs the date, so it opens Log response; the others save straight away */}
            <select className="inp" style={{ height: 32, width: 'auto' }} aria-label={'Disposition for ' + k.clientName} value={k.billDisposition || ''}
              onChange={e => (e.target.value === 'willpay' ? setLogging({ k, st: 'willpay' }) : save(k, { disposition: e.target.value }))}><option value="">Select…</option>{DISP.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
            {k.billNextAt && <div className={new Date(k.billNextAt) < new Date() ? 'bad' : 'muted'} style={{ fontSize: 11 }}>Follow up {followText(k.billNextAt)}</div>}
            <div><a className="lnk" style={{ fontSize: 12 }} onClick={() => setLogging({ k, st: k.billDisposition || 'estsent' })}>Log response</a></div>
          </div>) },
        { h: 'Remarks', cell: k => {
          const last = (k.billRemarks || []).slice(-1)[0]
          return (
            <div style={{ whiteSpace: 'normal', minWidth: 190, fontSize: 12.5 }} onClick={e => e.stopPropagation()}>
              {last ? <>{last.text}<div className="muted" style={{ fontSize: 11 }}>{last.by} · {ago(last.at)}</div></> : <span className="muted">—</span>}
              {adding === k.id
                ? <div className="row gap4" style={{ marginTop: 4, flexWrap: 'nowrap' }}>
                    <input className="inp" style={{ height: 30 }} autoFocus maxLength={300} placeholder="Write a remark" aria-label="Remark" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && addRemark(k)} />
                    <button className="btn xs pri" onClick={() => addRemark(k)}>Save</button>
                  </div>
                : <div><a className="lnk" onClick={() => { setAdding(k.id); setText('') }}><Icon name="plus" style={{ width: 11, height: 11 }} /> Remark</a></div>}
            </div>) } },
        { h: 'Status', cell: k => <StPill k={k} /> },
      ]} />
      {logging && <LogResponse k={logging.k} initial={logging.st} onClose={() => setLogging(null)} onSaved={() => setLogging(null)} />}
      <p className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>{moved} file{moved === 1 ? '' : 's'} moved on to filing or closed. See Case tracker and Filed returns.</p>
    </>
  )
}
