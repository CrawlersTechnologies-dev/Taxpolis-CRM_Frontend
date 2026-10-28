import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Empty, Field, Modal, Note, Panel, Pill, toast } from '../ui'
import { BreakBar } from './Breaks'

const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const clock = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')
const ST = { online: ['Online', 'green'], break: ['On break', 'amber'], late: ['Late', 'red'], absent: ['Absent', 'red'], off: ['Not clocked in', ''] }
const monthLabel = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

// My attendance (every employee): clock in and out, take breaks, and see this month.
export default function MyAttendance({ head, onGo }) {
  const [a, setA] = useState(null)
  const [error, setError] = useState(null)
  const [, tick] = useState(0)
  const [punch, setPunch] = useState(false)
  const put = s => setA({ ...s, fetched: Date.now() })
  const load = useCallback(() => apiGet('/api/hr/me/attendance').then(s => setA({ ...s, fetched: Date.now() }), setError), [])
  useEffect(() => { load() }, [load])
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t) }, [])

  const act = async (path, body, msg) => {
    try { put(await apiPost('/api/hr/me/' + path, body || {})); if (msg) toast(msg) } catch (e) { toast(e.message) }
  }

  if (error) return <>{head()}<Empty title="Attendance isn’t set up for you yet">{error.message}</Empty></>
  if (!a) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const onBreak = a.status === 'break'
  const clockedIn = a.clock_in && ['online', 'break', 'late'].includes(a.status)
  // The server's minutes are as of the last load; keep the seconds ticking in between.
  const sinceLoad = clockedIn && !onBreak ? Math.floor((Date.now() - a.fetched) / 1000) : 0
  const worked = a.worked_minutes * 60 + sinceLoad
  const b = a.break
  const d = new Date()
  const first = new Date(d.getFullYear(), d.getMonth(), 1)
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const byDay = Object.fromEntries(a.days.map(x => [+x.date.slice(8), x]))
  const kind = n => {
    const dt = new Date(d.getFullYear(), d.getMonth(), n)
    if (byDay[n]) return byDay[n].late ? 'L' : 'P'
    if (dt.getDay() === 0) return 'W'
    return 'F'
  }
  const label = { P: 'Present', W: 'Week-off', L: 'Late', F: '' }

  return (
    <>
      {head()}
      <div className="panel" style={{ marginBottom: 16 }}><div className="panel-b">
        <div className="row sb" style={{ marginBottom: 8, fontSize: 13 }}><b>Extra break allowance · {monthLabel(a.month)}</b><span className={b.beyond ? 'bad b' : 'muted'}>{b.beyond ? b.beyond + ' min over' : `${b.left} of ${b.allow} min left`}</span></div>
        <BreakBar b={b} />
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Daily break: {a.policy.daily} min. Extra minutes come from this monthly allowance{b.beyond ? `. Crossing it means ${a.policy.mode === 'lop' ? 'loss of pay' : 'a salary deduction'}` : ''}.</div>
      </div></div>
      <div className="grid g12">
        <Panel title={'Today · ' + d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}>
          <div className="row sb"><span className="muted" style={{ fontSize: 12.5 }}>{clockedIn ? 'Clocked in ' + ftime(a.clock_in) : a.status === 'off' && a.clock_in ? 'Clocked out' : 'Not clocked in'}</span><Pill tone={ST[a.status][1]}>{ST[a.status][0]}</Pill></div>
          <div className="big mono" style={{ fontSize: 38, margin: '8px 0' }}>{clock(worked)}</div>
          <div className="muted" style={{ fontSize: 12, marginBottom: 14 }}>worked today{a.break_minutes ? ` · ${a.break_minutes}m on break` : ''}</div>
          <div className="btns">
            {!clockedIn ? <button className="btn pri" onClick={() => act('clock-in', null, 'Clocked in')}>Clock in</button>
              : <>
                <button className="btn pri" onClick={() => act('clock-out', null, 'Clocked out')}>Clock out</button>
                {onBreak ? <button className="btn soft" onClick={() => act('break/end', null, 'Break ended')}>End break</button>
                  : <select className="inp" style={{ width: 'auto' }} aria-label="Start break" value="" onChange={e => e.target.value && act('break/start', { kind: e.target.value }, e.target.value + ' break started')}>
                    <option value="">Start break</option><option>Lunch</option><option>Tea</option><option>Other</option></select>}
              </>}
          </div>
          <div className="hr" />
          <div className="kv">
            <div><div className="k">Shift starts</div><div className="v">{a.shift_start ? a.shift_start + ' IST' : 'Not set by HR'}</div></div>
          </div>
        </Panel>
        <div className="stack">
          <div className="btns"><button className="btn soft" onClick={() => onGo('leave')}>Request leave</button><button className="btn soft" onClick={() => setPunch(true)}>Fix a missed clock-in or clock-out</button></div>
          <Panel title={d.toLocaleDateString('en-US', { month: 'long' })}>
            <div className="tw"><div className="cal" style={{ minWidth: 520 }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => <div className="dh" key={x}>{x}</div>)}
              {Array.from({ length: lead }, (_, i) => <div className="day blank" key={'b' + i} />)}
              {Array.from({ length: days }, (_, i) => {
                const k = kind(i + 1)
                return <div key={i} className={'day ' + k + (i + 1 === d.getDate() ? ' today' : '')}><b>{i + 1}</b><i>{label[k]}</i></div>
              })}
            </div></div>
          </Panel>
        </div>
      </div>
      {punch && (
        <Modal title="Fix a missed punch" submit="Send to HR" onClose={() => setPunch(false)} onSubmit={async v => {
          if (!v.date || !v.time) return 'Choose the day and the time.'
          await apiPost('/api/hr/me/punch', { date: v.date, kind: v.kind, time: v.time, reason: v.reason.trim() })
          toast('Request sent to HR')
        }}>
          <div className="kv2">
            <Field label="Day"><input className="inp" type="date" name="date" defaultValue={new Date(Date.now() - 86400000).toISOString().slice(0, 10)} /></Field>
            <Field label="Which punch"><select className="inp" name="kind"><option value="in">Clock-in</option><option value="out">Clock-out</option></select></Field>
          </div>
          <Field label="Time (India time)"><input className="inp" type="time" name="time" /></Field>
          <Field label="Why was it missed? *"><input className="inp" name="reason" placeholder="e.g. Forgot to clock out" /></Field>
        </Modal>
      )}
    </>
  )
}
