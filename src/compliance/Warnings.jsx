import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Pill, toast } from '../ui'

const SEV_TONE = { Notice: 'blue', Warning: 'amber', 'Final warning': 'red' }
const FILTERS = [['all', 'All'], ['open', 'Waiting for acknowledgment'], ['ack', 'Acknowledged']]
const DAY = 86400000
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const ROLE = { caller: 'Calling agent', process: 'Document process', cpa: 'CPA', billing: 'Billing', support: 'Support', compliance: 'Compliance', hr: 'HR' }

// Warnings and notices: everything sent to the team and whether it was acknowledged.
export default function Warnings({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [f, setF] = useState('all')
  const [adding, setAdding] = useState(false)
  const load = useCallback(() => apiGet('/api/compliance/warnings').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load warnings">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const W = data.warnings
  const test = { all: () => true, open: w => !w.acknowledged_at, ack: w => !!w.acknowledged_at }
  const recent = days => W.filter(w => new Date(w.at) > Date.now() - days * DAY)

  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />New warning</button>)}
      <Kpis items={[{ l: 'Issued (30 days)', v: recent(30).length }, { l: 'Not acknowledged', v: W.filter(test.open).length },
        { l: 'Final warnings', v: W.filter(w => w.severity === 'Final warning').length },
        { l: '3+ in 90 days', v: new Set(W.filter(w => w.in_90_days >= 3).map(w => w.person.id)).size, d: 'team members' }]} />
      <FilterBar value={f} onValue={setF} chips={FILTERS.map(([k, l]) => [k, l, W.filter(test[k]).length])} />
      <DataTable dense rows={W.filter(test[f])} empty="No warnings" cols={[
        { h: 'ID', cell: w => <span className="mono muted">{w.id}</span> },
        { h: 'Team member', cell: w => <><span className="nm">{w.person.name}</span>{w.in_90_days >= 3 && <> <Pill tone="red">{w.in_90_days} in 90d</Pill></>}<div className="muted" style={{ fontSize: 11.5 }}>{ROLE[w.person.role] || w.person.role}</div></> },
        { h: 'Type', cell: w => <Pill tone={SEV_TONE[w.severity]}>{w.severity}</Pill> },
        { h: 'Category', cell: w => w.category },
        { h: 'Message', cell: w => <span className="fg2" style={{ whiteSpace: 'normal', fontSize: 12.5 }}>{w.reason}</span> },
        { h: 'Sent', cell: w => <>{fdate(w.at)}<div className="muted" style={{ fontSize: 11.5 }}>by {w.by}</div></> },
        { h: 'Acknowledged', cell: w => (w.acknowledged_at ? <><span className="ok b" style={{ fontSize: 12.5 }}>{fdate(w.acknowledged_at)}</span>{w.reply && <div className="muted" style={{ fontSize: 11.5, whiteSpace: 'normal' }}>“{w.reply}”</div>}</> : <Pill tone="amber" dot>Waiting</Pill>) },
      ]} />
      {adding && (
        <Modal title="Issue a warning" submit="Issue warning" danger onClose={() => setAdding(false)} onSubmit={async v => {
          if (v.reason.trim().length < 8) return 'Write what happened and what you expect.'
          const r = await apiPost('/api/compliance/warnings', { person_id: Number(v.person_id), severity: v.severity, category: v.category, reason: v.reason.trim() })
          toast(r.alerted ? 'Warning sent · Owner and HR alerted (3 warnings in 90 days)' : 'Sent', 'shield')
          load()
        }}>
          <div className="kv2">
            <Field label="Team member"><select className="inp" name="person_id">{data.staff.map(u => <option key={u.id} value={u.id}>{u.name} · {ROLE[u.role] || u.role}</option>)}</select></Field>
            <Field label="Type"><select className="inp" name="severity" defaultValue="Warning"><option value="Notice">Notice · inform only</option><option>Warning</option><option>Final warning</option></select></Field>
          </div>
          <Field label="Category"><select className="inp" name="category">{data.categories.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Message to the team member *"><textarea className="inp" name="reason" style={{ minHeight: 100 }} /></Field>
          <div className="muted" style={{ fontSize: 12 }}>They see this on their home page and must acknowledge it. Three warnings in 90 days alert the Owner and HR.</div>
        </Modal>
      )}
    </>
  )
}
