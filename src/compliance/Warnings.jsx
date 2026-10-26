import { useState } from 'react'
import { STAFF, teamOf } from '../demo/compliance'
import { staffName } from '../demo/cases'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Icon, Pill } from '../ui'
import { WarnModal, fdate, useCompliance } from './shared'

const SEV_TONE = { Notice: 'blue', Warning: 'amber', 'Final warning': 'red' }
const FILTERS = [['all', 'All'], ['open', 'Waiting for acknowledgment'], ['ack', 'Acknowledged']]
const DAY = 86400000

// Warnings and notices (demo data): everything sent to the team and whether it was acknowledged.
export default function Warnings({ head, me }) {
  const c = useCompliance(me)
  const [f, setF] = useState('all')
  const [adding, setAdding] = useState(false)
  const W = c.warnings
  const test = { all: () => true, open: w => !w.ack, ack: w => !!w.ack }
  const count = {}
  W.forEach(w => { if (w.sev !== 'Notice' && w.t > Date.now() - 90 * DAY) count[w.uid] = (count[w.uid] || 0) + 1 })

  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />New warning</button>)}
      <Kpis items={[{ l: 'Issued (30 days)', v: W.filter(w => w.t > Date.now() - 30 * DAY).length }, { l: 'Not acknowledged', v: W.filter(test.open).length },
        { l: 'Final warnings', v: W.filter(w => w.sev === 'Final warning').length }, { l: '3+ in 90 days', v: Object.values(count).filter(n => n >= 3).length, d: 'team members' }]} />
      <FilterBar value={f} onValue={setF} chips={FILTERS.map(([k, l]) => [k, l, W.filter(test[k]).length])} />
      <DataTable dense rows={W.filter(test[f])} empty="No warnings" cols={[
        { h: 'ID', cell: w => <span className="mono muted">{w.id}</span> },
        { h: 'Team member', cell: w => <><span className="nm">{staffName(w.uid)}</span>{count[w.uid] >= 3 && <> <Pill tone="red">{count[w.uid]} in 90d</Pill></>}<div className="muted" style={{ fontSize: 11.5 }}>{teamOf(w.uid)}</div></> },
        { h: 'Type', cell: w => <Pill tone={SEV_TONE[w.sev]}>{w.sev}</Pill> },
        { h: 'Category', cell: w => w.cat },
        { h: 'Message', cell: w => <><span className="fg2" style={{ whiteSpace: 'normal', fontSize: 12.5 }}>{w.reason}</span>{w.ref && <div className="muted" style={{ fontSize: 11.5 }}>{w.ref.label}</div>}</> },
        { h: 'Sent', cell: w => <>{fdate(w.t)}<div className="muted" style={{ fontSize: 11.5 }}>by {staffName(w.by)}</div></> },
        { h: 'Acknowledged', cell: w => (w.ack ? <><span className="ok b" style={{ fontSize: 12.5 }}>{fdate(w.ack)}</span>{w.reply && <div className="muted" style={{ fontSize: 11.5, whiteSpace: 'normal' }}>“{w.reply}”</div>}</> : <Pill tone="amber" dot>Waiting</Pill>) },
      ]} />
      {adding && <WarnModal staff={STAFF} uid={undefined} onClose={() => setAdding(false)} onIssue={c.issueWarning} />}
    </>
  )
}
