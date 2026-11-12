import { useEffect, useState } from 'react'
import { docsOk } from '../caseutil'
import { DataTable, FilterBar, Kpis } from '../parts'
import { Icon } from '../ui'
import { PagerBar, StPill, useCases } from './parts'
import { FileTypeTags } from './FileInfo.jsx'

const TO_REVIEW = ['submitted']
const RETURNED = ['returned', 'resubmission']
const AFTER = ['cpa_review', 'billing', 'invoiced', 'paid', 'in_progress', 'esign', 'verified', 'filed', 'closed']
const SETS = [['review', 'To review', TO_REVIEW], ['ret', 'Returned', RETURNED], ['cpa', 'With CPA and after', AFTER], ['all', 'All moved files', [...TO_REVIEW, ...RETURNED, ...AFTER]]]
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
// When the agent (or the client's own upload) put the file in front of Process: the latest "sent to Process" or "client submitted" entry.
const movedAt = k => (k.history || []).filter(e => e.kind === 'submit' || (e.kind === 'agent' && /Process/.test(e.text || ''))).map(e => e.t).sort((a, b) => b - a)[0]
const via = k => ((k.history || []).filter(e => e.kind === 'submit' || (e.kind === 'agent' && /Process/.test(e.text || ''))).sort((a, b) => b.t - a.t)[0]?.kind === 'submit' ? 'client upload' : 'by agent')

// Process → Leads: files the agents moved to Process. New leads stay with the agents until their documents arrive.
export default function ProcessLeads({ head, me, onGo }) {
  const [set, setSet] = useState('review')
  const [q, setQ] = useState('')
  const [qd, setQd] = useState('')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(50)
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t) }, [q])
  useEffect(() => { setPage(1) }, [set, qd, size])
  // The server returns one page of the chosen list, and the counts for the cards and chips.
  const { all: rows, total, pages, page: shown, byStatus } = useCases(me, { status: SETS.find(s => s[0] === set)[2], q: qd, sort: set === 'review' ? 'oldest' : 'newest', page, pageSize: size, counts: true })
  const { total: today } = useCases(me, { status: 'submitted', sinceDays: 1, page: 1, pageSize: 1 }) // arrived in the last day
  const n = list => list.reduce((a, st) => a + (byStatus[st] || 0), 0)
  const pg = { rows, page: shown, pages, size, setPage, setSize, total }
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'To review', v: n(TO_REVIEW), d: `${today} arrived today` }, { l: 'Back with agent / client', v: n(RETURNED) },
        { l: 'Moved on to CPA', v: n(AFTER) }, { l: 'All moved files', v: n(SETS[3][2]) }]} />
      <FilterBar q={q} onQ={setQ} placeholder="Search client, lead ID, file no or agent" value={set} onValue={setSet} chips={SETS.map(([k, l, list]) => [k, l, n(list)])} />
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
      <PagerBar pg={pg} />
    </>
  )
}
