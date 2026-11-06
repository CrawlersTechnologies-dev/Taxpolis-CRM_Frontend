import { useState } from 'react'
import { docsOk, inStage, isLate, staffName } from '../demo/cases'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Icon } from '../ui'
import { useCases } from './parts'
import { FileTypeTags } from './FileInfo.jsx'

const SETS = [['est', 'To estimate', k => k.status === 'cpa_review'], ['wait', 'Estimate sent', k => ['billing', 'invoiced', 'paid'].includes(k.status)],
  ['file', 'Filing work', k => k.status === 'in_progress'], ['close', 'Ready to file', k => k.status === 'verified'], ['done', 'Closed', k => k.status === 'closed']]
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// CPA → My leads: clients assigned after Process verified their documents; prepare the estimate for each.
export default function CpaLeads({ head, me, onGo }) {
  const { mine: K } = useCases(me)
  const [set, setSet] = useState('est')
  const rows = K.filter(SETS.find(s => s[0] === set)[2]).sort((a, b) => a.statusSince - b.statusSince)
  return (
    <>
      {head()}
      <Kpis items={SETS.slice(0, 4).map(([, l, f]) => ({ l, v: K.filter(f).length }))} />
      <FilterBar value={set} onValue={setSet} chips={SETS.map(([k, l, f]) => [k, l, K.filter(f).length])} />
      <DataTable rows={rows} onRow={k => onGo('case/' + k.id)} empty={set === 'est' ? 'No estimates to prepare' : 'Nothing here'} cols={[
        { h: 'Lead ID', cell: k => <span className="mono muted" style={{ fontSize: 12 }}>{k.leadId}</span> },
        { h: 'Case ID', cell: k => <span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo || k.id}</span> },
        { h: 'Client', cell: k => <><span className="nm">{k.clientName}</span><div className="muted" style={{ fontSize: 12 }}>{k.visa} · <FileTypeTags k={k} /></div></> },
        { h: 'Return', cell: k => k.ret },
        { h: 'Documents', cell: k => <><span className="num">{docsOk(k)}/{k.docs.length}</span> <span className="muted" style={{ fontSize: 12 }}>approved</span></> },
        { h: 'Verified by Process', cell: k => { const r = k.reviews.filter(x => x.result === 'approved').pop(); return r ? <><span style={{ fontSize: 12.5 }}>{staffName(r.by)}</span><div className="muted" style={{ fontSize: 11.5 }}>{fdate(r.t)}</div></> : <span className="muted">—</span> } },
        { h: 'Waiting', cell: k => <span className={isLate(k) ? 'bad b' : 'muted'}>{inStage(k)}</span> },
        { h: '', r: true, cell: k => (k.status === 'cpa_review'
          ? <button className="btn xs pri" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}><Icon name="receipt" style={{ width: 13, height: 13 }} />Prepare estimate</button>
          : <button className="btn xs soft" onClick={e => { e.stopPropagation(); onGo('case/' + k.id) }}>Open</button>) },
      ]} />
    </>
  )
}
