import { useEffect, useState } from 'react'
import { useDemo } from '../demo/store'
import { ATT_ST, LEAVE_QUOTA, curM, leaveUsed, mKey, mLbl } from '../demo/hr'
import { Kpis } from '../demo/parts'
import { Panel, Pill, toast } from '../ui'
import { BreakBar } from './Breaks'
import { useHr } from './shared'

const MIN = 60000
const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const clock = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')
const OFF = { status: 'off', clockIn: null, breakMins: 0, breakStart: null }
const SHIFT_OF = { caller: 'Calling agents', process: 'Document process', billing: 'Billing', support: 'Support', cpa: 'CPA' }

// My attendance (every employee, demo data): clock in and out, breaks, and this month's calendar.
export default function MyAttendance({ head, me, onGo }) {
  const hr = useHr(me)
  const [attLog, setAttLog] = useDemo('hrAtt')
  const [shifts] = useDemo('hrShifts')
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t) }, [])

  const u = hr.by
  const a = hr.live[u] || OFF
  const setA = p => hr.setLive(l => ({ ...l, [u]: { ...(l[u] || OFF), ...p } }))
  const now = Date.now()
  const onBreak = a.status === 'break'
  const worked = a.clockIn ? Math.max(0, Math.floor((now - a.clockIn) / 1000) - a.breakMins * 60 - (onBreak ? Math.floor((now - a.breakStart) / 1000) : 0)) : 0

  const endBreak = () => {
    const mins = Math.max(1, Math.round((Date.now() - a.breakStart) / MIN))
    setA({ status: 'online', breakMins: a.breakMins + mins, breakStart: null })
    toast('Break ended')
    return a.breakMins + mins
  }
  const clockOut = () => {
    const breakMins = onBreak ? endBreak() : a.breakMins
    const out = Date.now()
    setAttLog(l => [...l, { uid: u, in: a.clockIn, out, breakMins, late: 0, worked: Math.round((out - a.clockIn) / MIN - breakMins) }])
    setA(OFF)
    toast('Clocked out')
  }
  const b = hr.emps[u] ? hr.brk(u) : null
  const shiftRow = shifts.find(s => s[0] === SHIFT_OF[me.role]) || shifts[0]

  // This month's calendar: from the attendance log, approved leave and week-offs.
  const d = new Date()
  const first = new Date(d.getFullYear(), d.getMonth(), 1)
  const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const myLeave = hr.leaves.filter(l => l.uid === u && l.status === 'approved')
  const rows = attLog.filter(r => r.uid === u && mKey(r.in) === curM())
  const dayKind = n => {
    const dt = new Date(d.getFullYear(), d.getMonth(), n)
    if (myLeave.some(l => dt >= new Date(new Date(l.from).toDateString()) && dt <= new Date(new Date(l.to).toDateString()))) return 'V'
    if (dt.getDay() === 0) return 'W'
    if (n > d.getDate()) return 'F'
    if (n === d.getDate()) return a.clockIn ? 'P' : 'F'
    const r = rows.find(x => new Date(x.in).getDate() === n)
    return r ? (r.late ? 'L' : 'P') : 'F'
  }
  const label = { P: 'Present', W: 'Week-off', L: 'Late', V: 'Leave', F: '' }

  return (
    <>
      {head()}
      {b && (
        <div className="panel" style={{ marginBottom: 16 }}><div className="panel-b">
          <div className="row sb" style={{ marginBottom: 8, fontSize: 13 }}><b>Extra break allowance · {mLbl(curM(), true)}</b><span className={b.beyond ? 'bad b' : 'muted'}>{b.beyond ? b.beyond + ' min over' : `${b.left} of ${b.allow} min left`}</span></div>
          <BreakBar b={b} />
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Daily break: {hr.policy.daily} min. Extra minutes come from this monthly allowance{b.beyond ? `. Crossing it means ${hr.policy.mode === 'lop' ? 'loss of pay' : 'a salary deduction'}` : ''}.</div>
        </div></div>
      )}
      <div className="grid g12">
        <Panel title={'Today · ' + d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' })}>
          <div className="row sb"><span className="muted" style={{ fontSize: 12.5 }}>{a.clockIn ? 'Clocked in ' + ftime(a.clockIn) : 'Not clocked in'}</span><Pill tone={(ATT_ST[a.status] || ATT_ST.off)[1]}>{(ATT_ST[a.status] || ATT_ST.off)[0]}</Pill></div>
          <div className="big mono" style={{ fontSize: 38, margin: '8px 0' }}>{clock(worked)}</div>
          <div className="muted" style={{ fontSize: 12, marginBottom: 14 }}>worked today{a.breakMins ? ` · ${a.breakMins}m on break` : ''}</div>
          <div className="btns">
            {!a.clockIn ? <button className="btn pri" onClick={() => { setA({ status: 'online', clockIn: Date.now(), breakMins: 0, breakStart: null }); toast('Clocked in · office network verified') }}>Clock in</button>
              : <>
                <button className="btn pri" onClick={clockOut}>Clock out</button>
                {onBreak ? <button className="btn soft" onClick={endBreak}>End break</button>
                  : <select className="inp" style={{ width: 'auto' }} aria-label="Start break" value="" onChange={e => { if (e.target.value) { setA({ status: 'break', breakStart: Date.now() }); toast(e.target.value + ' break started') } }}>
                    <option value="">Start break</option><option>Lunch</option><option>Tea</option><option>Other</option></select>}
              </>}
          </div>
          <div className="hr" />
          <div className="kv">
            <div><div className="k">Shift</div><div className="v">{shiftRow[1]} IST</div></div>
            <div><div className="k">Location check</div><div className="v"><Pill tone="green" dot>Office network</Pill></div></div>
          </div>
        </Panel>
        <div className="stack">
          <Kpis items={Object.entries(LEAVE_QUOTA).map(([k, q]) => ({ l: k + ' leave', v: (q - leaveUsed(hr.leaves, u, k)) + ' days', d: 'of ' + q }))} />
          <Panel title={d.toLocaleDateString('en-US', { month: 'long' })} right={<button className="btn xs soft" onClick={() => onGo('leave')}>Request leave</button>}>
            <div className="tw"><div className="cal" style={{ minWidth: 520 }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => <div className="dh" key={x}>{x}</div>)}
              {Array.from({ length: lead }, (_, i) => <div className="day blank" key={'b' + i} />)}
              {Array.from({ length: days }, (_, i) => {
                const k = dayKind(i + 1)
                return <div key={i} className={'day ' + k + (i + 1 === d.getDate() ? ' today' : '')}><b>{i + 1}</b><i>{label[k]}</i></div>
              })}
            </div></div>
          </Panel>
        </div>
      </div>
    </>
  )
}
