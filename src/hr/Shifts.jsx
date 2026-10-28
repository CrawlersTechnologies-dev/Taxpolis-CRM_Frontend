import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Note, Panel, toast } from '../ui'

const fdate = t => new Date(t + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// Shifts and missed punch requests. Lateness is counted from each team's shift start (10 minutes' grace).
export default function Shifts({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [draft, setDraft] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/shifts').then(x => { setD(x); setDraft(x.shifts) }, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load shifts">{error.message}</Empty></>
  if (!d || !draft) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const edit = (i, k, v) => setDraft(rows => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  const save = async () => {
    try { await apiPut('/api/hr/shifts', draft.map(({ team, start, end, days }) => ({ team, start, end, days }))); toast('Shifts saved'); load() } catch (e) { toast(e.message) }
  }
  const decide = async (p, approve) => {
    try { await apiPost(`/api/hr/punch/${p.id}/decide`, { approve }); toast(approve ? 'Punch corrected · attendance updated' : 'Request rejected'); load() } catch (e) { toast(e.message) }
  }

  return (
    <>
      {head()}
      <Panel title="Shift setup" flush>
        <div className="tw"><table className="t">
          <thead><tr><th>Team</th><th>Starts (India)</th><th>Ends (India)</th><th>Days</th><th>US Central time</th></tr></thead>
          <tbody>
            {draft.map((s, i) => (
              <tr key={s.team}>
                <td><span className="nm">{s.team}</span></td>
                <td><input className="inp" type="time" aria-label={s.team + ' start'} value={s.start} onChange={e => edit(i, 'start', e.target.value)} style={{ height: 32, minWidth: 120 }} /></td>
                <td><input className="inp" type="time" aria-label={s.team + ' end'} value={s.end} onChange={e => edit(i, 'end', e.target.value)} style={{ height: 32, minWidth: 120 }} /></td>
                <td><select className="inp" aria-label={s.team + ' days'} value={s.days} onChange={e => edit(i, 'days', e.target.value)} style={{ height: 32 }}>{['Mon-Fri', 'Mon-Sat', 'Mon-Sun'].map(x => <option key={x}>{x}</option>)}</select></td>
                <td className="muted">{d.shifts[i].us}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <div style={{ padding: '12px 16px 4px' }}><button className="btn pri sm" onClick={save}>Save shifts</button></div>
      </Panel>
      <div style={{ height: 16 }} />
      {d.punches.length ? <DataTable title="Missed punch requests" rows={d.punches} cols={[
        { h: 'Employee', cell: p => <span className="nm">{p.name}</span> }, { h: 'Date', cell: p => fdate(p.date) },
        { h: 'Requested', cell: p => `Clock-${p.kind} ${p.time} IST` }, { h: 'Reason', cell: p => <span className="muted">{p.reason}</span> },
        { h: '', cell: p => <span className="btns"><button className="btn xs pri" onClick={() => decide(p, true)}>Approve</button><button className="btn xs" onClick={() => decide(p, false)}>Reject</button></span> }]} />
        : <Panel title="Missed punch requests"><Empty title="No requests" /></Panel>}
      <div style={{ height: 16 }} />
      <Note>Blocking clock-in outside the office network is added when the system goes live, once the office address is known.</Note>
    </>
  )
}
