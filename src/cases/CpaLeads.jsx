import { useEffect, useState } from 'react'
import { inStage, invPaid, invTotal, isLate, money } from '../caseutil'
import { DataTable, FilterBar, Kpis } from '../parts'
import { apiGet, apiPost } from '../api'
import { Field, Icon, Modal, Pill, toast } from '../ui'
import { PagerBar, StPill, useCases, usePaged } from './parts'
import { FileTypeTags } from './FileInfo.jsx'
import { EstimateCell } from './Estimate.jsx'

// The prototype's CPA dashboard: where each client is, from estimate to filing. `fl` is what the server adds (bank missing, paper cheque, Support ticket).
const hasEst = k => !!k.est?.versions.length
const SETS = [
  ['all', 'All', k => k.status !== 'closed'], // every open file; the other chips narrow it down
  ['est', 'Estimates pending', k => k.status === 'cpa_review'],
  ['bill', 'With Billing', k => k.status === 'billing'],
  ['dues', 'Pending dues', k => k.status === 'invoiced'],
  ['paid', 'Paid', k => ['paid', 'in_progress', 'esign', 'verified', 'filed'].includes(k.status)],
  ['bank', 'No bank details', (k, fl) => (hasEst(k) || !!k.quote) && !!fl?.bank_missing],
  ['sign', 'Waiting for signature', k => k.status === 'esign' && k.esign?.status !== 'signed'],
  ['file', 'Filing work', k => ['in_progress', 'verified'].includes(k.status)],
  ['filed', 'Filed', k => k.status === 'filed'],
  ['cheque', 'Paper cheque', (k, fl) => !!fl?.cheque],
  ['done', 'Closed', k => k.status === 'closed']]
const noCpa = k => k.status === 'cpa_review' && !k.reviewCpaId // its CPA was removed: any CPA can take it
const take = k => apiPost(`/api/cases/${k.id}/take`).then(() => toast('This file is now yours. Prepare the estimate.', 'check'), e => toast(e.message, 'alert'))

// CPA → My leads: clients assigned after Process verified their documents; prepare the estimate for each.
export default function CpaLeads({ head, me, onGo }) {
  const { mine: K, byStatus } = useCases(me, { exclude: 'closed', counts: true }) // open files only
  const [set, setSet] = useState('all')
  const [flags, setFlags] = useState({})
  const [assigning, setAssigning] = useState(null) // the files being handed to Support
  const loadFlags = () => apiGet('/api/cases/cpa-flags').then(setFlags, () => {})
  useEffect(() => { loadFlags() }, [])
  const test = (key, k) => SETS.find(x => x[0] === key)[2](k, flags[k.id])
  const [cpage, setCpage] = useState(1)
  // Closed files can be many, so they are fetched one page at a time, and only when that list is opened.
  const closed = useCases(me, { status: 'closed', page: set === 'done' ? cpage : 1, pageSize: set === 'done' ? 50 : 1, sort: 'newest' })
  const [f, setF] = useState({ q: '', ft: '', by: '', yr: '', rk: '', ex: '' }) // search, file type, how it was filed, tax year
  const types = [...new Set(K.flatMap(k => k.fileTypes || []))].sort()
  const years = [...new Set(K.map(k => k.taxYear).filter(Boolean))].sort().reverse()
  const text = f.q.trim().toLowerCase()
  const match = k => (!text || `${k.clientName} ${k.email} ${k.fileNo || ''} ${(k.oldFileNos || []).join(' ')} ${k.leadId} ${k.id}`.toLowerCase().includes(text))
    && (!f.ft || (f.ft === '__none' ? !(k.fileTypes || []).length : (k.fileTypes || []).includes(f.ft)))
    && (!f.by || (f.by === 'not' ? !k.filing : f.by === 'paper' ? k.filing?.by === 'Paper filing' : !!k.filing && k.filing.by !== 'Paper filing'))
    && (!f.yr || String(k.taxYear) === f.yr)
    && (!f.rk || (k.returnKind || 'REG') === f.rk)
    && (!f.ex || (f.ex === 'yes' ? k.extensionFiled : !k.extensionFiled))
  const rows = set === 'done' ? closed.all.filter(match) : K.filter(k => test(set, k)).filter(match).sort((a, b) => a.statusSince - b.statusSince)
  const local = usePaged(rows, [set, f.q, f.ft, f.by, f.yr, f.rk, f.ex])
  const pg = set === 'done' ? { rows, page: closed.page, pages: closed.pages, size: 50, setPage: setCpage, setSize: () => {}, total: closed.total } : local
  const on = Object.values(f).some(Boolean)
  const n = key => K.filter(k => test(key, k)).length
  const dues = K.filter(k => test('dues', k)).reduce((a, k) => a + (invTotal(k) || 0) - (invPaid(k) || 0), 0)
  const toSupport = set === 'dues' || set === 'bank' // these lists can be handed to Support
  const unassigned = rows.filter(k => !flags[k.id]?.support_ticket)
  return (
    <>
      {head()}
      <Kpis items={[
        { l: 'Estimates pending', v: n('est'), d: n('bill') + ' with Billing' },
        { l: 'Pending dues', v: n('dues'), d: money(dues, 1) + ' outstanding' },
        { l: 'Waiting for signature', v: n('sign') }, { l: 'No bank details', v: n('bank') },
        { l: 'Filed', v: n('filed'), d: n('paid') + ' paid in total' }]} />
      <FilterBar value={set} onValue={setSet} chips={SETS.map(([k, l]) => [k, l, k === 'done' ? byStatus.closed || 0 : n(k)])} />
      <div className="filt" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="search-in" style={{ flex: 1, minWidth: 220 }}><Icon name="search" /><input placeholder="Search client, file no, old file no or lead ID" aria-label="Search" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} /></div>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Kind of return" value={f.rk} onChange={e => setF({ ...f, rk: e.target.value })}><option value="">All filings</option><option value="REG">Regular (REG)</option><option value="AMD">Amendment (AMD)</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Extension" value={f.ex} onChange={e => setF({ ...f, ex: e.target.value })}><option value="">Extension: any</option><option value="yes">Extension filed</option><option value="no">No extension</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="File type" value={f.ft} onChange={e => setF({ ...f, ft: e.target.value })}><option value="">All file types</option>{types.map(t => <option key={t}>{t}</option>)}<option value="__none">File type not set</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Filed by" value={f.by} onChange={e => setF({ ...f, by: e.target.value })}><option value="">Filed: any</option><option value="efile">E-filed</option><option value="paper">Paper filed</option><option value="not">Not filed yet</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Tax year" value={f.yr} onChange={e => setF({ ...f, yr: e.target.value })}><option value="">All tax years</option>{years.map(y => <option key={y} value={y}>TY {y}</option>)}</select>
        {on && <button className="btn xs ghost" onClick={() => setF({ q: '', ft: '', by: '', yr: '', rk: '', ex: '' })}>Clear filters</button>}
      </div>
      {toSupport && unassigned.length > 1 && <div className="row" style={{ justifyContent: 'flex-end', margin: '0 0 8px' }}><button className="btn xs pri" onClick={() => setAssigning(unassigned)}>Assign all {unassigned.length} to Support</button></div>}
      <DataTable rows={pg.rows} onRow={k => onGo('case/' + k.id)} empty={set === 'est' ? 'No estimates to prepare' : 'Nothing here'} cols={[
        { h: 'Lead ID', cell: k => <span className="lid nolab" style={{ fontSize: 12 }}>{k.leadId}</span> },
        { h: 'Case ID', cell: k => <span className="mono b fno" style={{ fontSize: 12.5 }}>{k.fileNo || k.id}</span> },
        { h: 'Client', cell: k => <><span className="nm">{k.clientName}</span><div className="muted" style={{ fontSize: 12 }}>{k.visa} · <FileTypeTags k={k} /></div>{noCpa(k) && <div className="bad" style={{ fontSize: 12 }}>No CPA assigned. Take it to prepare the estimate.</div>}</> },
        { h: 'Estimate', cell: k => (hasEst(k) ? <><EstimateCell k={k} />{!k.feeHidden && k.est.versions.at(-1).fee != null && <div className="muted" style={{ fontSize: 11.5 }}>Fee {money(k.est.versions.at(-1).fee)}</div>}</> : k.quote ? <><span className="muted">Quote only</span>{!k.feeHidden && <div className="muted" style={{ fontSize: 11.5 }}>Fee {money(k.quote.lines.reduce((a, l) => a + l.amt, 0))}</div>}</> : <span className="muted">Not prepared</span>) },
        { h: 'Status', cell: k => <><StPill k={k} />{set === 'dues' && k.invoice && <div className="muted" style={{ fontSize: 11.5 }}>{money(invTotal(k) - invPaid(k), 1)} due</div>}{set === 'bank' && <div className="muted" style={{ fontSize: 11.5 }}>Refund bank not shared</div>}</> },
        { h: 'Waiting', cell: k => <span className={isLate(k) ? 'bad b' : 'muted'}>{inStage(k)}</span> },
        { h: '', r: true, cell: k => (noCpa(k)
          ? <button className="btn xs pri" onClick={e => { e.stopPropagation(); take(k) }}><Icon name="check" style={{ width: 13, height: 13 }} />Take it</button>
          : toSupport ? (flags[k.id]?.support_ticket ? <Pill tone="blue">Support · {flags[k.id].support_ticket}</Pill> : <button className="btn xs pri" onClick={e => { e.stopPropagation(); setAssigning([k]) }}>Assign to Support</button>)
          : k.status === 'cpa_review'
          ? <button className="btn xs pri" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}><Icon name="receipt" style={{ width: 13, height: 13 }} />Prepare estimate</button>
          : <button className="btn xs soft" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}>Open</button>) },
      ]} />
      <PagerBar pg={pg} />
      {assigning && <AssignSupport files={assigning} kind={set === 'bank' ? 'bank' : 'dues'} onClose={() => setAssigning(null)} onDone={() => { setAssigning(null); loadFlags() }} />}
    </>
  )
}

// Hand clients who haven't paid, or haven't given refund bank details, to Support: one ticket per client.
function AssignSupport({ files, kind, onClose, onDone }) {
  const one = files.length === 1
  const bank = kind === 'bank'
  return (
    <Modal title={one ? 'Assign ' + files[0].clientName + ' to Support' : `Assign ${files.length} clients to Support`} submit="Assign to Support" onClose={onClose} onSubmit={async v => {
      let made = 0
      for (const k of files) {
        await apiPost(`/api/cases/${k.id}/assign-support`, { kind, note: v.n.trim() })
        made++
      }
      toast(`${made} ticket${made > 1 ? 's' : ''} created for Support`, 'bolt')
      onDone()
    }}>
      <div className="fg2" style={{ fontSize: 13 }}>{one ? (bank ? 'Support will contact the client to collect refund bank details.' : `Support will help the client clear ${money(invTotal(files[0]) - invPaid(files[0]), 1)} in pending dues.`) : 'Support gets one ticket per client.'}</div>
      <Field label="Note for Support"><textarea className="inp" name="n" defaultValue={bank ? 'Please collect the refund bank details so we can file.' : 'Client has not paid yet. Please call, resolve any questions and resend the payment link.'} /></Field>
    </Modal>
  )
}
