import { docsOk, inStage, staffName } from '../caseutil'
import { DataTable } from '../parts'
import { Panel } from '../ui'
import { StPill, useCases } from '../cases/parts'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// CPA → My work: the clients whose documents Process verified and who still need an estimate.
export function CpaHomePanel({ me, onGo }) {
  const { mine: K, total } = useCases(me, { status: 'cpa_review', page: 1, pageSize: 6 })
  const rows = K
  return (
    <Panel title="Leads to estimate" right={<button className="btn xs ghost" onClick={() => onGo('cpaleads')}>All my leads →</button>}>
      <DataTable rows={rows} onRow={k => onGo('case/' + k.id)} empty="No estimates waiting. New ones appear here when Process forwards a file to you." cols={[
        { h: 'Lead ID', cell: k => <span className="mono muted" style={{ fontSize: 12 }}>{k.leadId}</span> },
        { h: 'Case ID', cell: k => <span className="mono b fno" style={{ fontSize: 12.5 }}>{k.fileNo || k.id}</span> },
        { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
        { h: 'Return', cell: k => k.ret },
        { h: 'Documents', cell: k => <span className="num">{docsOk(k)}/{k.docs.length}</span> },
        { h: 'Verified by Process', cell: k => { const r = (k.reviews || []).filter(x => x.result === 'approved').pop(); return r ? <>{staffName(r.by)}<div className="muted" style={{ fontSize: 11.5 }}>{fdate(r.t)}</div></> : <span className="muted">—</span> } },
        { h: 'Waiting', cell: k => <span className="muted">{inStage(k)}</span> },
        { h: '', r: true, cell: k => <button className="btn xs pri" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}>Prepare estimate</button> },
      ]} />
      {total > rows.length && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{total - rows.length} more in My leads.</div>}
    </Panel>
  )
}

// Process → My work: the files agents moved to Process that still need a decision (to review, or sent back).
export function ProcessHomePanel({ me, onGo }) {
  const { mine: rows, total } = useCases(me, { status: 'submitted,returned,resubmission', page: 1, pageSize: 6 })
  const via = k => ((k.history || []).filter(e => e.kind === 'submit' || (e.kind === 'agent' && /Process/.test(e.text || ''))).sort((a, b) => b.t - a.t)[0]?.kind === 'submit' ? 'Client upload' : 'By agent')
  const remark = k => (k.reviews || []).filter(r => r.remarks).pop()?.remarks
  return (
    <Panel title="Leads" right={<button className="btn xs ghost" onClick={() => onGo('leads')}>All leads →</button>}>
      <DataTable rows={rows} onRow={k => onGo('case/' + k.id)} empty="Nothing waiting. Files agents move to Process appear here." cols={[
        { h: 'Lead', cell: k => <><span className="nm">{k.clientName}</span><div className="mono muted" style={{ fontSize: 11.5 }}>{k.leadId}</div></> },
        { h: 'Agent', cell: k => k.agent || <span className="muted">—</span> },
        { h: 'Status', cell: k => <StPill k={k} /> },
        { h: 'Documents', cell: k => <span className="num">{docsOk(k)}/{k.docs.length}</span> },
        { h: 'Received via', cell: k => via(k) },
        { h: 'Latest remark', cell: k => (remark(k) ? <span style={{ fontSize: 12.5, whiteSpace: 'normal' }}>{remark(k)}</span> : <span className="muted">—</span>) },
      ]} />
      {total > rows.length && <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{total - rows.length} more in Leads.</div>}
    </Panel>
  )
}
