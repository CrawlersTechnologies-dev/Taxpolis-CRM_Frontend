import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { apiPost } from '../api'
import { Icon, toast } from '../ui'

const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']]
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// The in-browser phone. Opens when a call starts, shows ringing, then the running time, and hangs up.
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
    try { setResult(await apiPost(`/api/telephony/calls/${call.id}/end`, {})); setState('ended') } catch (e) { toast(e.message, 'alert') }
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
  // Drawn on the page itself (not inside the screen), so it stays in the corner while the screen scrolls.
  return createPortal(
    <div role="dialog" aria-label="Phone" className="softphone" style={{ position: 'fixed', right: 20, bottom: 20, width: 300, zIndex: 90, background: 'var(--bg)', border: '1px solid var(--line)', borderRadius: 14, boxShadow: 'var(--shadow)', padding: 16 }}>
      <div className="row sb" style={{ marginBottom: 8 }}>
        <b><Icon name="phone" style={{ width: 15, height: 15, verticalAlign: -2 }} /> {call.name}</b>
        {call.simulated && <span className="pill amber" style={{ fontSize: 11 }}>Test call</span>}
      </div>
      <div className="muted mono" style={{ fontSize: 12.5 }}>{call.which === 'alt' ? 'Alternate' : 'Main'} number · ends {call.last4}</div>
      <div style={{ fontSize: 26, fontWeight: 700, margin: '10px 0', fontVariantNumeric: 'tabular-nums' }}>
        {state === 'ringing' && <span className="muted">Ringing…</span>}
        {state === 'connected' && <>{clock(secs)}{held ? <span className="pill amber" style={{ fontSize: 11, marginLeft: 8, verticalAlign: 4 }}>On hold</span> : <span className="ok" style={{ fontSize: 13, marginLeft: 8 }}>Connected</span>}</>}
        {state === 'ended' && <>{noAnswer ? <span className="muted">No answer</span> : <>{clock(result.seconds)}<span className="muted" style={{ fontSize: 13, marginLeft: 8 }}>Call ended</span>{result.hold_seconds > 0 && <div className="muted" style={{ fontSize: 12, fontWeight: 400 }}>{clock(result.hold_seconds)} on hold</div>}</>}</>}
      </div>
      {state === 'ringing' && call.simulated && (
        <div className="row" style={{ gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
          <button className="btn xs soft" disabled={busy} onClick={answered}>Client answers</button>
          <button className="btn xs soft" disabled={busy} onClick={hangUp}>No answer</button>
          <span className="muted" style={{ fontSize: 11.5, width: '100%' }}>Test buttons: they pretend what the client does.</span>
        </div>
      )}
      {state === 'connected' && (pad ? (
        <div style={{ marginBottom: 10 }}>
          <div className="mono" aria-live="polite" style={{ textAlign: 'center', fontSize: 18, minHeight: 26, letterSpacing: '.08em' }}>{typed || <span className="muted" style={{ fontSize: 12, letterSpacing: 0 }}>Press keys for a phone menu</span>}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, margin: '6px 0' }}>
            {KEYS.map(([k, sub]) => (
              <button key={k} type="button" className="btn" style={{ height: 44, flexDirection: 'column', gap: 0, justifyContent: 'center' }} onClick={() => press(k)} aria-label={'Key ' + k}>
                <b style={{ fontSize: 17, lineHeight: 1 }}>{k}</b>{sub && <small className="muted" style={{ fontSize: 9, letterSpacing: '.1em' }}>{sub}</small>}
              </button>
            ))}
          </div>
          <button className="btn xs ghost" style={{ width: '100%' }} onClick={() => { setPad(false); setTyped('') }}>Hide keypad</button>
        </div>
      ) : (
        <div className="row" style={{ gap: 6, marginBottom: 10 }}>
          <button className={'btn sm' + (muted ? ' pri' : '')} style={{ flex: 1 }} onClick={() => setMuted(m => !m)} aria-pressed={muted}><Icon name={muted ? 'lock' : 'phone'} style={{ width: 13, height: 13 }} />{muted ? 'Unmute' : 'Mute'}</button>
          <button className="btn sm" style={{ flex: 1 }} disabled={held} onClick={() => setPad(true)}><Icon name="grid" style={{ width: 13, height: 13 }} />Keypad</button>
          <button className={'btn sm' + (held ? ' pri' : '')} style={{ flex: 1 }} disabled={busy} onClick={hold} aria-pressed={held}><Icon name={held ? 'play' : 'pause'} style={{ width: 13, height: 13 }} />{held ? 'Resume' : 'Hold'}</button>
        </div>
      ))}
      <div className="row" style={{ gap: 8 }}>
        {state !== 'ended' && <button className="btn sm dan" disabled={busy} onClick={hangUp}>{state === 'ringing' ? 'Cancel' : 'Hang up'}</button>}
        {state === 'ended' && <>
          <button className="btn sm pri" onClick={() => onLog(result)}>Log the call</button>
          <button className="btn sm ghost" onClick={onClose}>Close</button>
        </>}
      </div>
    </div>,
    document.body
  )
}
