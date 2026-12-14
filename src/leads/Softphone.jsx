import { useEffect, useState } from 'react'
import { apiPost } from '../api'
import { Icon, toast } from '../ui'

const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']]
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// The in-browser phone, shown in the Dialer's Phone panel during a call: ringing, then the running time, and hangs up.
// In the simulator (testing) it shows two test buttons so you can try "client answers" and "no answer"; nothing real is dialled.
// The length of the call is measured by the server, never typed here.
export default function Softphone({ call, onLog, onClose }) {
  const [state, setState] = useState('ringing') // ringing | connected | ended
  const [secs, setSecs] = useState(0)
  const [muted, setMuted] = useState(false)
  const [held, setHeld] = useState(false)
  const [pad, setPad] = useState(false) // keypad open
  const [typed, setTyped] = useState('') // shown on the pad only, never saved
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (state !== 'connected') return undefined
    const t = setInterval(() => setSecs(s => s + 1), 1000)
    return () => clearInterval(t)
  }, [state])

  const answered = async () => {
    setBusy(true)
    try { await apiPost(`/api/telephony/calls/${call.id}/answered`, {}); setState('connected') } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  const hangUp = async () => {
    setBusy(true)
    try { const r = await apiPost(`/api/telephony/calls/${call.id}/end`, {}); setResult(r); setState('ended'); onLog(r) } catch (e) { toast(e.message, 'alert') } // straight to Wrap up
    setBusy(false)
  }

  const hold = async () => {
    setBusy(true)
    try { const r = await apiPost(`/api/telephony/calls/${call.id}/hold`, { on: !held }); setHeld(r.on_hold); if (r.on_hold) setPad(false) } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  // Each key is sent as it is pressed, like a real phone. The digits are not kept anywhere (they can be an account number).
  const press = k => {
    setTyped(t => (t + k).slice(-20))
    apiPost(`/api/telephony/calls/${call.id}/digits`, { digits: k }).catch(e => toast(e.message, 'alert'))
  }
  useEffect(() => {
    if (!pad) return undefined
    const onKey = e => { if (KEYS.some(([k]) => k === e.key) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) press(e.key) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [pad])

  const noAnswer = result?.status === 'no_answer'
  const initials = (call.name || '?').split(/\s+/).map(x => x[0]).join('').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()
  // Drawn inside the Dialer's Phone panel, as in the prototype: the client's initials (ringing), the timer, Mute · Keypad · Hold and the red end button.
  return (
    <div className="dial" role="group" aria-label="Phone call">
      <div className={'live-ring' + (state === 'ringing' ? ' ringing' : '')}>{initials || <Icon name="phone" />}</div>
      <div style={{ textAlign: 'center' }}>
        <div className="b" style={{ fontSize: 18 }}>{call.name}</div>
        <div className="muted mono nocopy" style={{ fontSize: 13 }}>{call.which === 'alt' ? 'Alternate' : 'Main'} number · ends {call.last4}</div>
        <div style={{ marginTop: 6, fontSize: 14 }}>
          {state === 'ringing' && <span className="muted">Ringing…</span>}
          {state === 'connected' && <><span className="mono b" style={{ fontVariantNumeric: 'tabular-nums' }}>{clock(secs)}</span> {held ? <span className="pill amber" style={{ fontSize: 11 }}>On hold</span> : <span className="ok" style={{ fontSize: 12.5 }}>Connected</span>}</>}
          {state === 'ended' && (noAnswer ? <span className="muted">No answer</span> : <><span className="muted">Call ended · </span><span className="mono b">{clock(result.seconds)}</span>{result.hold_seconds > 0 && <div className="muted" style={{ fontSize: 12 }}>{clock(result.hold_seconds)} on hold</div>}</>)}
        </div>
        {call.simulated && <span className="pill amber" style={{ fontSize: 11, marginTop: 6 }}>Test call</span>}
      </div>
      {state === 'ringing' && call.simulated && (
        <div style={{ textAlign: 'center' }}>
          <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
            <button className="btn xs soft" disabled={busy} onClick={answered}>Client answers</button>
            <button className="btn xs soft" disabled={busy} onClick={hangUp}>No answer</button>
          </div>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>Test buttons: they pretend what the client does.</div>
        </div>
      )}
      {state === 'connected' && (pad ? (
        <>
          <div className="mono" aria-live="polite" style={{ textAlign: 'center', fontSize: 18, minHeight: 26, letterSpacing: '.08em' }}>{typed || <span className="muted" style={{ fontSize: 12, letterSpacing: 0 }}>Press keys for a phone menu</span>}</div>
          <div className="keypad">
            {KEYS.map(([k, sub]) => <button key={k} type="button" className="key" onClick={() => press(k)} aria-label={'Key ' + k}>{k}<small>{sub}</small></button>)}
          </div>
          <button className="btn sm ghost" onClick={() => { setPad(false); setTyped('') }}>Hide keypad</button>
        </>
      ) : (
        <div className="ctrls">
          <button className={'ctrl' + (muted ? ' on' : '')} onClick={() => setMuted(m => !m)} aria-pressed={muted}><span><Icon name="x" /></span>{muted ? 'Unmute' : 'Mute'}</button>
          <button className="ctrl" disabled={held} onClick={() => setPad(true)}><span><Icon name="grid" /></span>Keypad</button>
          <button className={'ctrl' + (held ? ' on' : '')} disabled={busy} onClick={hold} aria-pressed={held}><span><Icon name={held ? 'play' : 'pause'} /></span>{held ? 'Resume' : 'Hold'}</button>
        </div>
      ))}
      {state !== 'ended' && <button className="callbtn end" disabled={busy} onClick={hangUp} aria-label={state === 'ringing' ? 'Cancel the call' : 'End call'}><Icon name="phone" style={{ transform: 'rotate(135deg)' }} /></button>}
      {state === 'ended' && (
        <div className="btns" style={{ justifyContent: 'center' }}>
          <button className="btn pri" onClick={() => onLog(result)}>Log the call</button>
          <button className="btn ghost" onClick={onClose}>Close</button>
        </div>
      )}
    </div>
  )
}
