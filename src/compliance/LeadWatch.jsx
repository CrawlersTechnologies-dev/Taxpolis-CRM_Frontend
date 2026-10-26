import { useState } from 'react'
import { LW, agoShort, leadTouch } from '../demo/compliance'
import { LEAD_ST } from '../demo/people'
import { staffName } from '../demo/cases'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Pill } from '../ui'
import { WarnModal, useCompliance } from './shared'
import { STAFF } from '../demo/compliance'

// Lead watch (demo data): leads that were ignored, missed or left without follow-up, by team member.
export default function LeadWatch({ head, me }) {
  const c = useCompliance(me)
  const [f, setF] = useState('untouched')
  const [dialog, setDialog] = useState(null)
  const set = LW.find(x => x[0] === f)
  const rows = c.lw[f].slice().sort((a, b) => leadTouch(a) - leadTouch(b))
  const byOwner = {}
  rows.forEach(l => { (byOwner[l.owner || ''] ||= []).push(l) })
  const summary = Object.entries(byOwner).sort((a, b) => b[1].length - a[1].length).map(([u, L]) => ({ id: u || 'none', u, n: L.length }))
  const activeCount = c.leads.filter(l => !l.caseId && !['dnc', 'wrong', 'not_interested'].includes(l.status)).length
  const open = (uid, sev) => {
    const n = c.lw[f].filter(l => l.owner === uid).length
    setDialog({ uid, sev, cat: f === 'cb' ? 'Missed call backs' : 'Untouched leads',
      reason: sev === 'Notice' ? `You have ${n} lead${n === 1 ? '' : 's'} in “${set[1]}”. Please work them today and update their status.`
        : `${n} of your leads are in “${set[1]}”. Leads must be called within 24 hours of assignment and call backs made on time.` })
  }
  return (
    <>
      {head()}
      <Kpis items={LW.slice(0, 4).map(x => ({ l: x[1], v: c.lw[x[0]].length, d: x[2] }))} />
      <FilterBar value={f} onValue={setF} chips={LW.map(x => [x[0], x[1], c.lw[x[0]].length])} />
      <div className="grid g21">
        <div className="stack">
          <DataTable title={set[1]} rows={rows.slice(0, 60)} empty="No leads in this group" sub={rows.length > 60 ? `Showing 60 of ${rows.length}` : undefined} cols={[
            { h: 'Lead', cell: l => <><span className="mono muted" style={{ fontSize: 12 }}>{l.id}</span> <span className="nm">{l.name}</span><div className="muted" style={{ fontSize: 11.5 }}>{l.visa} · {l.state}</div></> },
            { h: 'Status', cell: l => <Pill tone={LEAD_ST[l.status][1]}>{LEAD_ST[l.status][0]}</Pill> },
            { h: 'Owner', cell: l => (l.owner ? staffName(l.owner) : <span className="bad">Unassigned</span>) },
            { h: 'Last touch', cell: l => <><span className="bad">{agoShort(l.status === 'callback' && l.callbackAt ? l.callbackAt : leadTouch(l))} ago</span>{l.status === 'callback' && <div className="muted" style={{ fontSize: 11 }}>call back was due</div>}</> },
            { h: 'Age', cell: l => <span className="muted">{agoShort(l.created)}</span> },
            { h: '', r: true, cell: l => (l.owner ? <button className="btn xs" onClick={() => open(l.owner, 'Notice')}>Notify</button> : null) },
          ]} />
        </div>
        <div className="stack">
          <DataTable dense title="By team member" sub={`${activeCount.toLocaleString()} active leads checked`} rows={summary} empty="No one" cols={[
            { h: 'Team member', cell: s => (s.u ? <span className="nm">{staffName(s.u)}</span> : <span className="bad b">Unassigned</span>) },
            { h: 'Leads', r: true, cell: s => <b className="num">{s.n}</b> },
            { h: '', r: true, cell: s => (s.u ? <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs" onClick={() => open(s.u, 'Notice')}>Notify</button><button className="btn xs dan" onClick={() => open(s.u, 'Warning')}>Warn</button></span> : null) },
          ]} />
        </div>
      </div>
      {dialog && <WarnModal {...dialog} staff={STAFF} onClose={() => setDialog(null)} onIssue={c.issueWarning} />}
    </>
  )
}
