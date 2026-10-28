import { useCallback, useEffect, useState } from 'react'
import { apiGet, qs } from '../api'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Empty, Pill } from '../ui'
import IssueWarning, { duration } from './IssueWarning.jsx'

const STATUS = { new: ['New', ''], no_answer: ['No answer', 'amber'], callback: ['Call back', 'blue'], interested: ['Interested', 'green'] }
const since = t => duration((Date.now() - new Date(t).getTime()) / 1000)

// Lead watch: leads that were ignored, missed or left without follow-up, by team member.
export default function LeadWatch({ head }) {
  const [group, setGroup] = useState('untouched')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/compliance/lead-watch' + qs({ group })).then(setData, setError), [group])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load Lead watch">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const set = data.groups.find(g => g.key === group)
  const open = (o, severity) => setDialog({
    person: { id: o.id, name: o.name }, severity, category: group === 'cb' ? 'Missed call backs' : 'Untouched leads',
    reason: severity === 'Notice' ? `You have ${o.n} lead${o.n === 1 ? '' : 's'} in “${set.title}”. Please work them today and update their status.`
      : `${o.n} of your leads are in “${set.title}”. Leads must be called within 24 hours of assignment and call backs made on time.`,
  })

  return (
    <>
      {head()}
      <Kpis items={data.groups.slice(0, 4).map(g => ({ l: g.title, v: g.count, d: g.hint }))} />
      <FilterBar value={group} onValue={setGroup} chips={data.groups.map(g => [g.key, g.title, g.count])} />
      <div className="grid g21">
        <div className="stack">
          <DataTable title={set.title} rows={data.rows.map(l => ({ ...l, id: l.lead_id }))} empty="No leads in this group" sub={data.total > data.rows.length ? `Showing ${data.rows.length} of ${data.total}` : undefined} cols={[
            { h: 'Lead', cell: l => <><span className="mono muted" style={{ fontSize: 12 }}>{l.lead_id}</span> <span className="nm">{l.name}</span><div className="muted" style={{ fontSize: 11.5 }}>{l.visa} · {l.state}</div></> },
            { h: 'Status', cell: l => <Pill tone={(STATUS[l.status] || [])[1]}>{(STATUS[l.status] || [l.status])[0]}</Pill> },
            { h: 'Owner', cell: l => (l.owner ? l.owner.name : <span className="bad">Unassigned</span>) },
            { h: 'Last touch', cell: l => <><span className="bad">{since(l.last_touch_at)} ago</span>{l.status === 'callback' && <div className="muted" style={{ fontSize: 11 }}>call back was due</div>}</> },
            { h: 'Age', cell: l => <span className="muted">{since(l.created_at)}</span> },
            { h: '', r: true, cell: l => (l.owner ? <button className="btn xs" onClick={() => open({ id: l.owner.id, name: l.owner.name, n: data.by_owner.find(o => o.id === l.owner.id)?.n || 1 }, 'Notice')}>Notify</button> : null) },
          ]} />
        </div>
        <div className="stack">
          <DataTable dense title="By team member" sub={`${data.active.toLocaleString()} active leads checked`} rows={data.by_owner.map(o => ({ ...o, id: o.id ?? 'none' }))} empty="No one" cols={[
            { h: 'Team member', cell: o => (o.id ? <span className="nm">{o.name}</span> : <span className="bad b">Unassigned</span>) },
            { h: 'Leads', r: true, cell: o => <b className="num">{o.n}</b> },
            { h: '', r: true, cell: o => (o.id ? <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs" onClick={() => open(o, 'Notice')}>Notify</button><button className="btn xs dan" onClick={() => open(o, 'Warning')}>Warn</button></span> : null) },
          ]} />
        </div>
      </div>
      {dialog && <IssueWarning {...dialog} onClose={() => setDialog(null)} />}
    </>
  )
}
