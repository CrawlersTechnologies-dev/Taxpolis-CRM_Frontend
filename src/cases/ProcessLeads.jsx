import { useState } from 'react'
import { docsOk } from '../caseutil'
import { DataTable, FilterBar, Kpis } from '../parts'
import { Icon } from '../ui'
import { StPill, useCases } from './parts'
import { FileTypeTags } from './FileInfo.jsx'

const TO_REVIEW = ['submitted']
const RETURNED = ['returned', 'resubmission']
const AFTER = ['cpa_review', 'billing', 'invoiced', 'paid', 'in_progress', 'esign', 'verified', 'filed', 'closed']
const SETS = [['review', 'To review', k => TO_REVIEW.includes(k.status)], ['ret', 'Returned', k => RETURNED.includes(k.status)], ['cpa', 'With CPA and after', k => AFTER.includes(k.status)],
  ['all', 'All moved files', k => [...TO_REVIEW, ...RETURNED, ...AFTER].includes(k.status)]]
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
// When the agent (or the client's own upload) put the file in front of Process: the latest "sent to Process" or "client submitted" entry.
const movedAt = k => (k.history || []).filter(e => e.kind === 'submit' || (e.kind === 'agent' && /Process/.test(e.text || ''))).map(e => e.t).sort((a, b) => b - a)[0]
const via = k => ((k.history || []).filter(e => e.kind === 'submit' || (e.kind === 'agent' && /Process/.test(e.text || ''))).sort((a, b) => b.t - a.t)[0]?.kind === 'submit' ? 'client upload' : 'by agent')

// Process → Leads: files the agents moved to Process. New leads stay with the agents until their documents arrive.
export default function ProcessLeads({ head, me, onGo }) {
  const { mine: K } = useCases(me)
  const [set, setSet] = useState('review')
  const [q, setQ] = useState('')
  const all = K.filter(SETS[3][2])
  const text = q.trim().toLowerCase()
  const rows = all.filter(SETS.find(s => s[0] === set)[2]).filter(k => !text || `${k.clientName} ${k.leadId} ${k.fileNo || ''} ${k.id} ${k.agent || ''}`.toLowerCase().includes(text))
    .sort((a, b) => (movedAt(a) || a.statusSince) - (movedAt(b) || b.statusSince))
  const today = all.filter(k => TO_REVIEW.includes(k.status) && (movedAt(k) || 0) > Date.now() - 864e5).length
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'To review', v: all.filter(SETS[0][2]).length, d: `${today} arrived today` }, { l: 'Back with agent / client', v: all.filter(SETS[1][2]).length },
        { l: 'Moved on to CPA', v: all.filter(SETS[2][2]).length }, { l: 'All moved files', v: all.length }]} />
      <FilterBar q={q} onQ={setQ} placeholder="Search client, lead ID, file no or agent" value={set} onValue={setSet} chips={SETS.map(([k, l, f]) => [k, l, all.filter(f).length])} />
      <DataTable rows={rows} onRow={k => onGo('case/' + k.id)} empty={set === 'review' ? 'Nothing waiting for review' : 'Nothing here'} cols={[
        { h: 'Lead ID', cell: k => <span className="mono muted" style={{ fontSize: 12 }}>{k.leadId}</span> },
        { h: 'Name', cell: k => <><span className="nm">{k.clientName}</span><div className="muted" style={{ fontSize: 12 }}>{k.visa} · {k.state}</div><FileTypeTags k={k} /></> },
        { h: 'File no', cell: k => (k.fileNo ? <span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo}</span> : <span className="muted">—</span>) },
        { h: 'Agent', cell: k => k.agent || <span className="muted">—</span> },
        { h: 'Moved to Process', cell: k => (movedAt(k) ? <>{fdt(movedAt(k))}<div className="muted" style={{ fontSize: 11.5 }}>{via(k)}</div></> : <span className="muted">—</span>) },
        { h: 'Documents', cell: k => <span className="num">{docsOk(k)}/{k.docs.length}</span> },
        { h: 'Status', cell: k => <StPill k={k} /> },
        { h: '', r: true, cell: k => <button className="btn xs soft" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}><Icon name="eye" style={{ width: 13, height: 13 }} />Open</button> },
      ]} />
    </>
  )
}
