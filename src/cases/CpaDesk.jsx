import { useState } from 'react'
import { Kpis } from '../parts'
import { Icon } from '../ui'
import { CaseTable, useCases } from './parts'

const EMPTY = { q: '', ft: '', by: '', yr: '', rk: '', ex: '' }

// CPA desk: quote approved cases, file paid cases, close cases once the signature is verified.
export default function CpaDesk({ head, me, onGo }) {
  const { mine: All, byStatus } = useCases(me, { exclude: 'closed', counts: true }) // open files only; closed ones are counted by the server
  const [f, setF] = useState(EMPTY) // search, file type, how it was filed, tax year
  const types = [...new Set(All.flatMap(k => k.fileTypes || []))].sort()
  const years = [...new Set(All.map(k => k.taxYear).filter(Boolean))].sort().reverse()
  const text = f.q.trim().toLowerCase()
  const K = All.filter(k => (!text || `${k.clientName} ${k.email} ${k.fileNo || ''} ${(k.oldFileNos || []).join(' ')} ${k.leadId} ${k.id}`.toLowerCase().includes(text))
    && (!f.ft || (f.ft === '__none' ? !(k.fileTypes || []).length : (k.fileTypes || []).includes(f.ft)))
    && (!f.by || (f.by === 'not' ? !k.filing : f.by === 'paper' ? k.filing?.by === 'Paper filing' : !!k.filing && k.filing.by !== 'Paper filing'))
    && (!f.yr || String(k.taxYear) === f.yr)
    && (!f.rk || (k.returnKind || 'REG') === f.rk)
    && (!f.ex || (f.ex === 'yes' ? k.extensionFiled : !k.extensionFiled)))
  const on = Object.values(f).some(Boolean)
  const sec = (title, list, empty) => <CaseTable key={title} title={title} rows={list} onGo={onGo} empty={on ? 'No files match the filters' : empty || 'Nothing here'} sub={`${list.length} case${list.length === 1 ? '' : 's'}`} />
  const by = s => K.filter(k => k.status === s)
  const sel = (label, key, children) => <select className="inp" style={{ height: 36, width: 'auto' }} aria-label={label} value={f[key]} onChange={e => setF({ ...f, [key]: e.target.value })}>{children}</select>
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'To quote', v: by('cpa_review').length }, { l: 'Filing work', v: by('in_progress').length },
        { l: 'Ready to close', v: by('verified').length }, { l: 'Closed', v: byStatus.closed || 0 }]} />
      <div className="filt" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="search-in" style={{ flex: 1, minWidth: 220 }}><Icon name="search" /><input placeholder="Search client, file no, old file no or lead ID" aria-label="Search" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} /></div>
        {sel('Kind of return', 'rk', <><option value="">All filings ({All.length})</option><option value="REG">Regular (REG) ({All.filter(k => !k.returnKind || k.returnKind === 'REG').length})</option><option value="AMD">Amendment (AMD) ({All.filter(k => k.returnKind === 'AMD').length})</option></>)}
        {sel('Extension', 'ex', <><option value="">Extension: any</option><option value="yes">Extension filed ({All.filter(k => k.extensionFiled).length})</option><option value="no">No extension ({All.filter(k => !k.extensionFiled).length})</option></>)}
        {sel('File type', 'ft', <><option value="">All file types</option>{types.map(t => <option key={t}>{t}</option>)}<option value="__none">File type not set</option></>)}
        {sel('Filed by', 'by', <><option value="">Filed: any</option><option value="efile">E-filed</option><option value="paper">Paper filed</option><option value="not">Not filed yet</option></>)}
        {sel('Tax year', 'yr', <><option value="">All tax years</option>{years.map(y => <option key={y} value={y}>TY {y}</option>)}</>)}
        {on && <button className="btn xs ghost" onClick={() => setF(EMPTY)}>Clear filters</button>}
      </div>
      <div className="stack">
        {sec('1 · Review documents and quote', by('cpa_review'), 'Approved cases from Process appear here.')}
        {sec('2 · Filing work (payment confirmed)', by('in_progress'), 'Cases appear here after billing confirms payment.')}
        {sec('3 · Ready to close (signature verified)', by('verified'), 'Support verifies signatures before cases land here.')}
        {sec('Waiting on billing, client or support', K.filter(k => ['billing', 'invoiced', 'paid', 'esign', 'filed'].includes(k.status)))}
      </div>
    </>
  )
}
