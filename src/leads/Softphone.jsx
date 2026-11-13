import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { apiPost } from '../api'
import { Icon, toast } from '../ui'

const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

// The in-browser phone. Opens when a call starts, shows ringing, then the running time, and hangs up.
// In the simulator (testing) it shows two test buttons so you can try "client answers" and "no answer"; nothing real is dialled.
// The length of the call is measured by the server, never typed here.
export default function Softphone({ call, onLog, onClose }) {
  const [state, setState] = useState('ringing') // ringing | connected | ended
  const [secs, setSecs] = useState(0)
  const [muted, setMuted] = useState(false)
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
        {state === 'connected' && <>{clock(secs)}<span className="ok" style={{ fontSize: 13, marginLeft: 8 }}>Connected</span></>}
        {state === 'ended' && <>{noAnswer ? <span className="muted">No answer</span> : <>{clock(result.seconds)}<span className="muted" style={{ fontSize: 13, marginLeft: 8 }}>Call ended</span></>}</>}
      </div>
      {state === 'ringing' && call.simulated && (
        <div className="row" style={{ gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
          <button className="btn xs soft" disabled={busy} onClick={answered}>Client answers</button>
          <button className="btn xs soft" disabled={busy} onClick={hangUp}>No answer</button>
          <span className="muted" style={{ fontSize: 11.5, width: '100%' }}>Test buttons: they pretend what the client does.</span>
        </div>
      )}
      <div className="row" style={{ gap: 8 }}>
        {state === 'connected' && <button className={'btn sm' + (muted ? ' pri' : '')} onClick={() => setMuted(m => !m)} aria-pressed={muted}><Icon name={muted ? 'lock' : 'phone'} style={{ width: 13, height: 13 }} />{muted ? 'Unmute' : 'Mute'}</button>}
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
