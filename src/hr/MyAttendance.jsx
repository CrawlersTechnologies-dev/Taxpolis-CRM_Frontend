import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../parts'
import { Empty, Field, Modal, Panel, Pill, toast } from '../ui'
import { BreakBar } from './Breaks'
import { ClockOutModal, ftime, hm, hms, useClock, workedSeconds } from './clock.jsx'

const ST = { online: ['Online', 'green'], break: ['On break', 'amber'], late: ['Late', 'red'], absent: ['Absent', 'red'], off: ['Not clocked in', ''] }
const monthLabel = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
const fdate = t => new Date(t.length === 10 ? t + 'T00:00:00' : t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const weekday = t => new Date(t + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' })

// My attendance (every employee): clock in and out, take breaks, see recent days and this month.
export default function MyAttendance({ head, onGo }) {
  const { clock: a, act } = useClock()
  const [, tick] = useState(0)
  const [out, setOut] = useState(false)
  const [fix, setFix] = useState(null)
  const [bal, setBal] = useState([]) // leave balances, for the three cards under the break allowance
  const [mine, setMine] = useState([]) // my correction requests
  const loadMine = () => apiGet('/api/hr/me/punch').then(r => setMine(r.rows), () => {})
  useEffect(() => { apiGet('/api/hr/leave').then(r => setBal(r.balances || []), () => {}); loadMine() }, [])
  useEffect(() => { const f = () => loadMine(); window.addEventListener('tx:attendance', f); return () => window.removeEventListener('tx:attendance', f) }, [])
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t) }, [])

  if (a === false) return <>{head()}<Empty title="Attendance isn’t available for your role">Ask your Owner if you think this is a mistake.</Empty></>
  if (!a) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const onBreak = a.status === 'break'
  const clockedIn = a.clock_in && ['online', 'break', 'late'].includes(a.status)
  const st = a.shift_done && !clockedIn ? ['Shift completed', 'green'] : ST[a.status]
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
  const week = a.recent.filter(r => Date.now() - new Date(r.in).getTime() < 7 * 86400000)

  const missed = new Date().toISOString().slice(0, 10)
  return (
    <>
      {head(<button className="btn" onClick={() => setFix({ date: '', pick: true })}>Request a missed clock-in</button>)}
      {bal.length > 0 && <Kpis items={bal.map(b => ({ l: b.kind + ' leave', v: b.left, d: `of ${b.quota} left` }))} />}
      <div className="panel" style={{ marginBottom: 16 }}><div className="panel-b">
        <div className="row sb" style={{ marginBottom: 8, fontSize: 13 }}><b>Extra break allowance · {monthLabel(a.month)}</b><span className={b.beyond ? 'bad b' : 'muted'}>{b.beyond ? b.beyond + ' min over' : `${b.left} of ${b.allow} min left`}</span></div>
        <BreakBar b={b} />
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Daily break: {a.policy.daily} min. Extra minutes come from this monthly allowance{b.beyond ? `. Crossing it means ${a.policy.mode === 'lop' ? 'loss of pay' : 'a salary deduction'}` : ''}.</div>
      </div></div>
      <div className="grid g12">
        <Panel title={'Today · ' + d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}>
          <div className="row sb"><span className="muted" style={{ fontSize: 12.5 }}>{clockedIn ? 'Clocked in ' + ftime(a.clock_in) : a.shift_done ? 'Clocked out for today' : 'Not clocked in'}</span><Pill tone={st[1]}>{st[0]}</Pill></div>
          <div className="big mono" style={{ fontSize: 38, margin: '8px 0' }}>{hms(workedSeconds(a))}</div>
          <div className="muted" style={{ fontSize: 12, marginBottom: 14 }}>worked today{a.break_minutes ? ` · ${a.break_minutes}m on break` : ''}</div>
          <div className="btns">
            {!clockedIn ? (a.shift_done ? <span className="muted" style={{ fontSize: 13 }}>Today’s shift is complete. See you at your next shift.</span>
              : <button className="btn pri" onClick={() => act('clock-in', null, 'Clocked in')}>Clock in</button>)
              : <>
                <button className="btn pri" onClick={() => setOut(true)}>Clock out</button>
                {onBreak ? <button className="btn soft" onClick={() => act('break/end', null, { text: 'Break ended · welcome back', icon: 'play' })}>End break</button>
                  : <select className="inp" style={{ width: 'auto' }} aria-label="Start break" value="" onChange={e => e.target.value && act('break/start', { kind: e.target.value }, { text: e.target.value + ' break started', icon: 'pause' })}>
                    <option value="">Start break</option><option>Lunch</option><option>Tea</option><option>Other</option></select>}
              </>}
          </div>
          <div className="hr" />
          <div className="kv">
            <div><div className="k">Shift</div><div className="v">{a.shift ? a.shift + ' IST' : 'Not set by HR'}</div></div>
            {a.late_minutes > 0 && <div><div className="k">Today</div><div className="v bad">{a.late_minutes} min late</div></div>}
          </div>
        </Panel>
        <div className="stack">
          <div className="btns"><button className="btn soft" onClick={() => onGo('leave')}>Request leave</button></div>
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
      <div style={{ height: 16 }} />
      <DataTable title="Recent attendance" sub={`This week: ${hm(week.reduce((s, r) => s + r.worked, 0))} · ${week.filter(r => r.late).length} late`} rows={a.recent.map(r => ({ ...r, id: r.date }))}
        empty="No attendance yet. Clock in from the button at the top of the screen." cols={[
          { h: 'Date', cell: r => `${fdate(r.date)} · ${weekday(r.date)}` },
          { h: 'Clock in', cell: r => ftime(r.in) },
          { h: 'Clock out', cell: r => (r.out ? (new Date(r.out).toDateString() === new Date(r.in).toDateString() ? ftime(r.out) : new Date(r.out).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' · ' + ftime(r.out)) : <Pill tone="green" dot>Working</Pill>) },
          { h: 'Breaks', cell: r => <span className="num">{r.break}m</span> },
          { h: 'Worked', cell: r => <span className="num">{hm(r.worked)}</span> },
          { h: 'Status', cell: r => (r.late ? <Pill tone="red">{r.late} min late</Pill> : r.short ? <Pill tone="amber">Short day</Pill> : r.out ? <Pill tone="green">On time</Pill> : '') },
          { h: '', r: true, cell: r => (r.correction_pending ? <span className="muted" style={{ fontSize: 12 }}>Correction requested</span> : <button className="btn xs ghost" onClick={() => setFix(r)}>Request correction</button>) },
        ]} />
      {mine.length > 0 && (
        <>
          <div style={{ height: 16 }} />
          <DataTable dense title="My correction requests" rows={mine} cols={[
            { h: 'Day', cell: r => fdate(r.date) }, { h: 'Fix', cell: r => (r.kind === 'in' ? 'Clock-in ' : 'Clock-out ') + r.time }, { h: 'Reason', cell: r => <span className="muted" style={{ whiteSpace: 'normal' }}>{r.reason}</span> },
            { h: 'Status', cell: r => <Pill tone={r.status === 'approved' ? 'green' : r.status === 'rejected' ? 'red' : 'amber'}>{r.status}</Pill> }]} />
        </>
      )}
      {out && <ClockOutModal clock={a} onClose={() => setOut(false)} onConfirm={async why => {
        const ok = await act('clock-out', { reason: why }, null)
        if (ok) toast('Clocked out', 'clock')
        return ok
      }} />}
      {fix && (
        <Modal title={fix.pick ? 'Request a missed clock-in' : 'Request a correction · ' + fdate(fix.date)} submit="Send to HR" onClose={() => setFix(null)} onSubmit={async v => {
          const day = fix.pick ? v.day : fix.date
          if (!day) return 'Choose the day.'
          if (!v.time) return 'Enter the correct time.'
          if (v.why.trim().length < 5) return 'Add a reason.'
          await apiPost('/api/hr/me/punch', { date: day, kind: v.kind, time: v.time, reason: v.why.trim() })
          toast('Correction sent to HR')
          window.dispatchEvent(new Event('tx:attendance'))
        }}>
          {fix.pick && <><div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>Forgot to clock in (or out)? Tell HR the right times. Once they approve it, your attendance is corrected. Times are India time (IST).</div><Field label="Day"><input className="inp" name="day" type="date" max={missed} /></Field></>}
          <Field label="What should it say?"><select className="inp" name="kind"><option value="in">Clock-in time</option><option value="out">Clock-out time</option></select></Field>
          <Field label="Correct time (India time)"><input className="inp" name="time" type="time" /></Field>
          <Field label="Reason *"><textarea className="inp" name="why" placeholder="e.g. Forgot to clock out after the call ran late" /></Field>
        </Modal>
      )}
    </>
  )
}
