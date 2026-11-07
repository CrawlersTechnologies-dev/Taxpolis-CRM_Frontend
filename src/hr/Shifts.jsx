import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Note, Panel, toast } from '../ui'

// Idle and automatic clock-in/out rules.
function Rules() {
  const [r, setR] = useState(null)
  useEffect(() => { apiGet('/api/hr/attendance-rules').then(setR, () => {}) }, [])
  if (!r) return null
  const save = async next => {
    try { setR(await apiPut('/api/hr/attendance-rules', next)); toast('Attendance rules saved') } catch (e) { toast(e.message) }
  }
  const num = (k, label) => (
    <div className="row sb" style={{ padding: '6px 0' }}>
      <span>{label}<div className="muted" style={{ fontSize: 12 }}>0 turns it off</div></span>
      <input className="inp num" type="number" min="0" style={{ width: 90, height: 32, textAlign: 'right' }} aria-label={label} defaultValue={r[k]} onBlur={e => { if (+e.target.value !== r[k]) save({ ...r, [k]: +e.target.value }) }} />
    </div>
  )
  const sw = (k, label, hint) => (
    <label className="row sb" style={{ padding: '6px 0', cursor: 'pointer' }}>
      <span>{label}<div className="muted" style={{ fontSize: 12 }}>{hint}</div></span>
      <input type="checkbox" checked={r[k]} onChange={e => save({ ...r, [k]: e.target.checked })} />
    </label>
  )
  return (
    <Panel title="Idle and automatic clock-in rules">
      {num('idle_break', 'Idle minutes before an automatic break')}
      {num('idle_out', 'Idle minutes before an automatic clock-out')}
      {sw('auto_in', 'Clock in automatically at sign-in', 'Off: staff are asked “Clock in now?” instead')}
      {sw('auto_out', 'Clock out automatically at sign-out', 'Off: staff are asked “Clock out first?” instead')}
      <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>An idle break counts as break time. When the clock-out comes, the day ends at the last time the person was active.</div>
    </Panel>
  )
}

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
      <Rules />
      <div style={{ height: 16 }} />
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
