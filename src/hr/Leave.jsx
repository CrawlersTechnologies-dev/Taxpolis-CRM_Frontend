import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable } from '../parts'
import { Empty, Field, Note, Panel, Pill, toast } from '../ui'

const fmt = t => new Date(t + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const range = l => (l.from === l.to ? fmt(l.from) : `${fmt(l.from)} → ${fmt(l.to)}`)
const TONE = { approved: 'green', rejected: 'red', pending: 'amber' }
const plus = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)

// Leave: request leave, see balances, and approve team requests.
export default function Leave({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [f, setF] = useState({ kind: 'Casual', from: plus(7), to: plus(7), half: false, reason: '' })
  const load = useCallback(() => apiGet('/api/hr/leave').then(setD, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load leave">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const peak = d.peak_months.includes(new Date(f.from + 'T00:00:00').getMonth() + 1)
  const submit = async e => {
    e.preventDefault()
    if (f.to < f.from) return toast('End date is before the start date', 'alert')
    try { await apiPost('/api/hr/leave', { kind: f.kind, from_date: f.from, to_date: f.half ? f.from : f.to, half: f.half, reason: f.reason }); toast('Request sent to HR'); load() } catch (err) { toast(err.message, 'alert') }
  }
  const decide = async (l, approve) => {
    try { await apiPost(`/api/hr/leave/${l.id}/decide`, { approve }); toast(approve ? 'Approved · balance updated' : 'Request rejected'); load() } catch (err) { toast(err.message, 'alert') }
  }

  return (
    <>
      {head()}
      {!d.has_record && <Note icon="alert">HR has not set up your employee record yet, so you can’t request leave. Ask HR to add you in HR → Employees.</Note>}
      {d.has_record && (
        <div className="grid g12">
          <Panel title="Request leave">
            <form className="kv" onSubmit={submit}>
              <Field label="Leave type"><select className="inp" value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}>{Object.keys(d.quota).map(t => <option key={t}>{t}</option>)}</select></Field>
              <div className="kv2">
                <Field label="From"><input className="inp" type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to })} /></Field>
                <Field label="To"><input className="inp" type="date" value={f.half ? f.from : f.to} disabled={f.half} onChange={e => setF({ ...f, to: e.target.value })} /></Field>
              </div>
              <label className="cb"><input type="checkbox" className="chk" checked={f.half} onChange={e => setF({ ...f, half: e.target.checked })} /> Half-day</label>
              <Field label="Reason (optional)"><input className="inp" value={f.reason} maxLength={300} onChange={e => setF({ ...f, reason: e.target.value })} /></Field>
              {peak && <Note icon="alert" tone="bad">Peak season (March and April): only one person per team can be off on a day. HR may ask for other dates.</Note>}
              <button className="btn pri" type="submit">Submit request</button>
            </form>
          </Panel>
          <div className="stack">
            <DataTable dense title="My balances" rows={d.balances.map(b => ({ ...b, id: b.kind }))} cols={[
              { h: 'Type', cell: r => r.kind }, { h: 'Quota', r: true, cell: r => <span className="num">{r.quota}</span> },
              { h: 'Used', r: true, cell: r => <span className="num">{r.used}</span> }, { h: 'Left', r: true, cell: r => <span className="num b">{r.left}</span> }]} />
            <DataTable title="My requests" rows={d.mine} empty="No requests yet" cols={[
              { h: 'Type', cell: l => l.kind + (l.half ? ' · half' : '') }, { h: 'Dates', cell: range }, { h: 'Days', cell: l => <span className="num">{l.days}</span> },
              { h: 'Status', cell: l => <Pill tone={TONE[l.status]}>{l.status}</Pill> }]} />
          </div>
        </div>
      )}
      {d.is_manager && (
        <div style={{ marginTop: 16 }}>
          {d.pending.length ? <DataTable title="Pending approvals" rows={d.pending} cols={[
            { h: 'Employee', cell: l => <span className="nm">{l.name}</span> }, { h: 'Type', cell: l => l.kind + (l.half ? ' · half' : '') }, { h: 'Dates', cell: range },
            { h: 'Reason', cell: l => <span className="muted">{l.reason || '—'}</span> },
            { h: 'Team clash', cell: l => (l.blocked ? <Pill tone="red">Peak-season block</Pill> : <Pill tone={l.clash ? 'amber' : 'green'}>{l.clash ? `${l.clash} of ${l.team_size} teammates off` : 'No clash'}</Pill>) },
            { h: '', r: true, cell: l => <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs pri" disabled={l.blocked} onClick={() => decide(l, true)}>Approve</button><button className="btn xs" onClick={() => decide(l, false)}>Reject</button></span> }]} />
            : <Panel title="Pending approvals"><Empty title="Nothing to approve" /></Panel>}
        </div>
      )}
    </>
  )
}
