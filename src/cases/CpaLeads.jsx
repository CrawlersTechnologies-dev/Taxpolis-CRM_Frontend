import { useState } from 'react'
import { docsOk, inStage, isLate, staffName } from '../caseutil'
import { DataTable, FilterBar, Kpis } from '../parts'
import { apiPost } from '../api'
import { Icon, toast } from '../ui'
import { PagerBar, useCases, usePaged } from './parts'
import { nextStep } from './nextstep.js'
import { FileTypeTags } from './FileInfo.jsx'

const SETS = [['est', 'To estimate', k => k.status === 'cpa_review'], ['wait', 'Estimate sent', k => ['billing', 'invoiced', 'paid'].includes(k.status)],
  ['file', 'Filing work', k => k.status === 'in_progress'], ['close', 'Ready to file', k => k.status === 'verified'], ['done', 'Closed', k => k.status === 'closed']]
const noCpa = k => k.status === 'cpa_review' && !k.reviewCpaId // its CPA was removed: any CPA can take it
const take = k => apiPost(`/api/cases/${k.id}/take`).then(() => toast('This file is now yours. Prepare the estimate.', 'check'), e => toast(e.message, 'alert'))
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// CPA → My leads: clients assigned after Process verified their documents; prepare the estimate for each.
export default function CpaLeads({ head, me, onGo }) {
  const { mine: K, byStatus } = useCases(me, { exclude: 'closed', counts: true }) // open files only
  const [set, setSet] = useState('est')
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
  const rows = set === 'done' ? closed.all.filter(match) : K.filter(SETS.find(s => s[0] === set)[2]).filter(match).sort((a, b) => a.statusSince - b.statusSince)
  const local = usePaged(rows, [set, f.q, f.ft, f.by, f.yr, f.rk, f.ex])
  const pg = set === 'done' ? { rows, page: closed.page, pages: closed.pages, size: 50, setPage: setCpage, setSize: () => {}, total: closed.total } : local
  const on = Object.values(f).some(Boolean)
  return (
    <>
      {head()}
      <Kpis items={SETS.slice(0, 4).map(([, l, f]) => ({ l, v: K.filter(f).length }))} />
      <FilterBar value={set} onValue={setSet} chips={SETS.map(([k, l, f]) => [k, l, k === 'done' ? byStatus.closed || 0 : K.filter(f).length])} />
      <div className="filt" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="search-in" style={{ flex: 1, minWidth: 220 }}><Icon name="search" /><input placeholder="Search client, file no, old file no or lead ID" aria-label="Search" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} /></div>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Kind of return" value={f.rk} onChange={e => setF({ ...f, rk: e.target.value })}><option value="">All filings</option><option value="REG">Regular (REG)</option><option value="AMD">Amendment (AMD)</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Extension" value={f.ex} onChange={e => setF({ ...f, ex: e.target.value })}><option value="">Extension: any</option><option value="yes">Extension filed</option><option value="no">No extension</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="File type" value={f.ft} onChange={e => setF({ ...f, ft: e.target.value })}><option value="">All file types</option>{types.map(t => <option key={t}>{t}</option>)}<option value="__none">File type not set</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Filed by" value={f.by} onChange={e => setF({ ...f, by: e.target.value })}><option value="">Filed: any</option><option value="efile">E-filed</option><option value="paper">Paper filed</option><option value="not">Not filed yet</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Tax year" value={f.yr} onChange={e => setF({ ...f, yr: e.target.value })}><option value="">All tax years</option>{years.map(y => <option key={y} value={y}>TY {y}</option>)}</select>
        {on && <button className="btn xs ghost" onClick={() => setF({ q: '', ft: '', by: '', yr: '', rk: '', ex: '' })}>Clear filters</button>}
      </div>
      <DataTable rows={pg.rows} onRow={k => onGo('case/' + k.id)} empty={set === 'est' ? 'No estimates to prepare' : 'Nothing here'} cols={[
        { h: 'Lead ID', cell: k => <span className="mono muted" style={{ fontSize: 12 }}>{k.leadId}</span> },
        { h: 'Case ID', cell: k => <span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo || k.id}</span> },
        { h: 'Client', cell: k => <><span className="nm">{k.clientName}</span><div className="muted" style={{ fontSize: 12 }}>{k.visa} · <FileTypeTags k={k} /></div>{noCpa(k) && <div className="bad" style={{ fontSize: 12 }}>No CPA assigned. Take it to prepare the estimate.</div>}</> },
        { h: 'Return', cell: k => k.ret },
        { h: 'Documents', cell: k => <><span className="num">{docsOk(k)}/{k.docs.length}</span> <span className="muted" style={{ fontSize: 12 }}>approved</span></> },
        { h: 'Verified by Process', cell: k => { const r = k.reviews.filter(x => x.result === 'approved').pop(); return r ? <><span style={{ fontSize: 12.5 }}>{staffName(r.by)}</span><div className="muted" style={{ fontSize: 11.5 }}>{fdate(r.t)}</div></> : <span className="muted">—</span> } },
        { h: 'Next step', cell: k => { const n = nextStep(k, me); return <div style={{ fontSize: 12.5, whiteSpace: 'normal', minWidth: 170, color: n.late ? 'var(--bad)' : undefined }}><span className="muted" style={{ display: 'block', fontSize: 11, ...(n.mine ? { color: 'var(--brand, #068EF1)', fontWeight: 700 } : {}) }}>{n.mine ? 'You' : ''}</span>{n.text}<div className="muted" style={{ fontSize: 11 }}>{inStage(k)} in this stage</div></div> } },
        { h: '', r: true, cell: k => (noCpa(k)
          ? <button className="btn xs pri" onClick={e => { e.stopPropagation(); take(k) }}><Icon name="check" style={{ width: 13, height: 13 }} />Take it</button>
          : k.status === 'cpa_review'
          ? <button className="btn xs pri" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}><Icon name="receipt" style={{ width: 13, height: 13 }} />Prepare estimate</button>
          : <button className="btn xs soft" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}>Open</button>) },
      ]} />
      <PagerBar pg={pg} />
    </>
  )
}
