import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Dropdown, Field, Icon, Modal, Note, toast } from '../ui'

const SHORT_MINUTES = 8 * 60
export const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
export const hm = m => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
export const hms = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')

// One shared view of the person's attendance: loaded once, refreshed every 30 seconds and after every action.
// `clock` is null while loading and false if attendance isn't available to this role.
export function useClock() {
  const [clock, setClock] = useState(null)
  const put = s => setClock({ ...s, fetched: Date.now() })
  const load = useCallback(() => apiGet('/api/hr/me/attendance').then(put, () => setClock(false)), [])
  useEffect(() => {
    load()
    const id = setInterval(load, 30000)
    const onHere = () => load()
    window.addEventListener('tx:attendance', onHere)
    return () => { clearInterval(id); window.removeEventListener('tx:attendance', onHere) }
  }, [load])

  const act = async (path, body, message) => {
    try {
      put(await apiPost('/api/hr/me/' + path, body || {}))
      window.dispatchEvent(new Event('tx:attendance')) // the top bar and My attendance stay in step
      if (message) toast(message.text ?? message, message.icon || 'clock')
      return true
    } catch (e) {
      toast(e.message, 'alert')
      return false
    }
  }
  return { clock, act, load }
}

// Seconds worked today, ticking between refreshes (not while on a break).
export function workedSeconds(c, now = Date.now()) {
  if (!c || !c.clock_in || c.status === 'off' || c.status === 'absent') return 0
  return c.worked_minutes * 60 + (c.status === 'break' ? 0 : Math.floor((now - c.fetched) / 1000))
}

// "Clock out?": the day so far, and a reason when it is shorter than the 8-hour shift.
export function ClockOutModal({ clock, onClose, onConfirm, title = 'Clock out?', submit = 'Clock out', extra }) {
  const worked = clock.worked_minutes
  const short = worked < SHORT_MINUTES
  return (
    <Modal title={title} submit={submit} onClose={onClose} onSubmit={async v => {
      if (short && !(v.why || '').trim()) return 'Add a reason for clocking out early.'
      return (await onConfirm((v.why || '').trim())) ? undefined : false
    }}>
      <div className="cred">
        <div className="row"><span className="k">Clocked in</span><span className="v" style={{ fontFamily: 'inherit' }}>{ftime(clock.clock_in)}{clock.late_minutes ? ` · ${clock.late_minutes} min late` : ''}</span></div>
        <div className="row"><span className="k">Worked</span><span className="v" style={{ fontFamily: 'inherit' }}>{hm(worked)}</span></div>
        <div className="row"><span className="k">Breaks</span><span className="v" style={{ fontFamily: 'inherit' }}>{clock.break_minutes} min</span></div>
      </div>
      {short && <>
        <Note icon="alert" tone="warn">That’s shorter than your 8-hour shift. Add a reason so your manager knows.</Note>
        <Field label="Reason"><textarea className="inp" name="why" placeholder="e.g. Doctor’s appointment, approved by your manager" /></Field>
      </>}
      {extra && <div style={{ marginTop: 10 }}>{extra}</div>}
    </Modal>
  )
}

const STARTED = 'tx_att_started'

// Tells the server the person is working (moving the mouse, typing, tapping), at most once a minute, so the idle rules can work.
function useActivity(clock, act) {
  const on = !!clock && !!clock.clock_in && ['online', 'break', 'late'].includes(clock.status)
  const autoBreak = !!clock && clock.auto_break
  const last = useRef(0)
  const wasOn = useRef(false)
  useEffect(() => {
    if (wasOn.current && clock && clock.status === 'off') toast('You were clocked out because you were away for a while.', 'clock')
    wasOn.current = on
  }, [on, clock])
  useEffect(() => {
    if (!on) return
    const ping = () => {
      const now = Date.now()
      if (now - last.current < (autoBreak ? 3000 : 60000)) return
      last.current = now
      act('activity', null, autoBreak ? { text: 'Welcome back · your automatic break ended', icon: 'play' } : null)
    }
    const evs = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll']
    evs.forEach(e => window.addEventListener(e, ping, { passive: true }))
    return () => evs.forEach(e => window.removeEventListener(e, ping))
  }, [on, autoBreak])
}

// After a staff sign-in: clock in automatically when the rule is on, otherwise offer it once.
function useSessionStart(clock, act, setAsk) {
  const done = useRef(false)
  useEffect(() => {
    if (clock === null || clock === false || done.current) return
    done.current = true
    try { if (sessionStorage.getItem(STARTED)) return; sessionStorage.setItem(STARTED, '1') } catch { /* storage blocked */ }
    apiPost('/api/hr/me/session-start', {}).then(s => {
      if (s.auto_in_done) { window.dispatchEvent(new Event('tx:attendance')); toast('Clocked in automatically', 'clock') } else if (s.ask_clock_in) setAsk(true)
    }, () => {})
  }, [clock])
}

// Before signing out while still clocked in: clock out automatically when the rule is on, otherwise ask.
export function useSignOut(onSignOut) {
  const [open, setOpen] = useState(null)
  const finish = () => { try { sessionStorage.removeItem(STARTED) } catch { /* storage blocked */ } onSignOut() }
  const request = async () => {
    try {
      const r = await apiPost('/api/hr/me/sign-out-check', {})
      if (r.open) { setOpen(r.state); return }
    } catch { /* not a staff member, or offline: just sign out */ }
    finish()
  }
  const modal = open && (
    <ClockOutModal clock={open} title="Clock out first?" submit="Clock out and sign out" onClose={() => setOpen(null)} onConfirm={async why => {
      try { await apiPost('/api/hr/me/clock-out', { reason: why }) } catch (e) { toast(e.message, 'alert'); return false }
      finish()
      return true
    }} extra={<button type="button" className="btn ghost" onClick={finish}>Sign out without clocking out</button>} />
  )
  return { request, modal }
}

// The top-bar clock: "Clock in", then a live timer with the break and clock-out menu.
export function ClockMenu({ onGo, canAttendance }) {
  const { clock, act } = useClock()
  const [, tick] = useState(0)
  const [out, setOut] = useState(false)
  const [ask, setAsk] = useState(false)
  useActivity(clock, act)
  useSessionStart(clock, act, setAsk)
  useEffect(() => { const t = setInterval(() => tick(n => n + 1), 1000); return () => clearInterval(t) }, [])

  if (clock === null || clock === false) return null
  const on = clock.clock_in && ['online', 'break', 'late'].includes(clock.status)
  if (!on) {
    return (
      <>
      {ask && <Modal title="Clock in now?" submit="Clock in" onClose={() => setAsk(false)} onSubmit={async () => ((await act('clock-in', null, 'Clocked in')) ? undefined : false)}>
        <Note icon="clock">You have signed in but you are not clocked in yet. Clock in to start your day.</Note>
      </Modal>}
      <div id="ddClock">
        <button className="btn pri clk-btn" title="Clock in" onClick={async () => {
          const ok = await act('clock-in', null)
          if (ok) toast('Clocked in', 'clock')
        }}><Icon name="clock" /><span className="lbl">Clock in</span></button>
      </div>
      </>
    )
  }
  const brk = clock.status === 'break'
  const secs = workedSeconds(clock)
  return (
    <>
      <Dropdown id="ddClock" button={({ toggle }) => (
        <button className={'clk-on' + (brk ? ' brk' : '')} aria-label="Attendance" onClick={toggle}>
          <span className="dot" /><span className="mono">{hms(secs)}</span><span className="lbl muted" style={{ fontWeight: 500 }}>{brk ? 'On break' : 'Clocked in'}</span>
        </button>
      )}>
        <div className="menu right clk-menu">
          <div className="ci"><b>Clocked in at {ftime(clock.clock_in)}{clock.late_minutes ? <> · <span className="bad">{clock.late_minutes} min late</span></> : ''}</b>
            {clock.shift ? `Shift ${clock.shift} IST · ` : ''}{clock.break_minutes ? clock.break_minutes + 'm on break so far' : 'No breaks yet'}
            {clock.auto_break && <div className="muted" style={{ marginTop: 4 }}>Automatic break: you were idle. Move the mouse to end it.</div>}</div>
          {brk ? <button onClick={() => act('break/end', null, { text: 'Break ended · welcome back', icon: 'play' })}><Icon name="play" />End break</button>
            : <>
              <button onClick={() => act('break/start', { kind: 'Lunch' }, { text: 'Lunch break started', icon: 'pause' })}><Icon name="pause" />Start lunch break</button>
              <button onClick={() => act('break/start', { kind: 'Tea' }, { text: 'Short break started', icon: 'pause' })}><Icon name="pause" />Start short break</button>
            </>}
          <button onClick={() => setOut(true)}><Icon name="clock" />Clock out</button>
          {canAttendance && <><div className="sep" /><button onClick={() => onGo('hrme')}><Icon name="cal" />My attendance</button></>}
        </div>
      </Dropdown>
      {out && <ClockOutModal clock={clock} onClose={() => setOut(false)} onConfirm={async why => {
        const ok = await act('clock-out', { reason: why }, null)
        if (ok) toast('Clocked out', 'clock')
        return ok
      }} />}
    </>
  )
}
