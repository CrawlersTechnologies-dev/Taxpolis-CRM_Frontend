import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Kpis } from '../parts'
import { Empty, Panel, Pill, ago } from '../ui'

const DAYS = [[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days'], [90, 'Last 90 days']]

// Owner → Client activity: what clients did, newest first, with a count for each kind of action.
export default function ClientActivity({ head, onGo }) {
  const [f, setF] = useState({ days: 7, event: '', q: '' })
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const load = useCallback(() => apiGet(`/api/owner/client-activity?days=${f.days}&event=${f.event}&q=${encodeURIComponent(f.q)}`).then(setD, setError), [f])
  useEffect(() => { const t = setTimeout(load, f.q ? 250 : 0); return () => clearTimeout(t) }, [load])
  if (error) return <>{head()}<Empty title="Client activity isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const key = ['signup', 'link', 'upload', 'submit', 'sign', 'pay', 'refund']
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Active clients', v: d.clients }, { l: 'Actions', v: d.total }, ...key.slice(0, 6).map(k => ({ l: d.labels[k], v: d.counts[k] }))]} />
      <div className="filt" style={{ flexWrap: 'wrap', gap: 8 }}>
        <input className="inp" style={{ maxWidth: 240 }} placeholder="Search name, lead ID, file no or email" aria-label="Search" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
        {f.q.trim() && <span className="muted" style={{ fontSize: 12 }}>Searching the last 12 months</span>}
        <select className="inp" style={{ width: 'auto' }} aria-label="Period" value={f.days} onChange={e => setF({ ...f, days: +e.target.value })}>{DAYS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="inp" style={{ width: 'auto' }} aria-label="Action" value={f.event} onChange={e => setF({ ...f, event: e.target.value })}><option value="">All actions</option>{Object.entries(d.labels).map(([k, l]) => <option key={k} value={k}>{l} ({d.counts[k]})</option>)}</select>
      </div>
      <Panel flush>
        {d.rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>Client</th><th>Did</th><th>Detail</th><th>Agent</th><th>When</th></tr></thead>
            <tbody>
              {d.rows.map((r, i) => (
                <tr key={i} style={{ cursor: 'pointer' }} onClick={() => onGo(r.case_id ? 'case/' + r.case_id : 'lead/' + r.lead_id)}>
                  <td><span className="nm">{r.name}</span><div className="mono muted" style={{ fontSize: 11 }}>{r.lead_id}</div></td>
                  <td><Pill tone={r.tone}>{r.label}</Pill></td>
                  <td className="muted">{r.detail || '—'}</td>
                  <td>{r.agent || <span className="muted">—</span>}</td>
                  <td className="muted">{ago(r.at)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title="No activity here">Nothing in this period. Clients show up as they sign up, open links, upload, sign and pay.</Empty>}
      </Panel>
    </>
  )
}
