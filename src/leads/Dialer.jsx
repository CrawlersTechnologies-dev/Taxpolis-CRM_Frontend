import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { localInfo } from '../util'
import { pretty } from '../phone'
import { Kpis } from '../parts'
import { Avatar, Empty, Field, Icon, Note, Panel, Pill, ago, toast } from '../ui'
import Softphone from './Softphone.jsx'

const digitsOf = phone => (phone || '').replace(/\D/g, '')
const canDial = phone => digitsOf(phone).length >= 10 // a hidden number has too few digits
const telHref = phone => 'tel:' + (digitsOf(phone).length === 10 ? '+1' : '+') + digitsOf(phone)
const inputTime = t => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']]
const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], '*': [941, 1209], 0: [941, 1336], '#': [941, 1477] }
let audio = null
// The short two-note sound a phone key makes (quiet; nothing is sent anywhere).
const tone = key => {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)()
    const g = audio.createGain(); g.gain.value = 0.05; g.connect(audio.destination)
    DTMF[key].forEach(f => { const o = audio.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); o.stop(audio.currentTime + 0.12) })
  } catch { /* no sound available */ }
}
const TONE = { new: 'blue', no_answer: 'amber', callback: 'amber', interested: 'green' }

// Dialer: the call queue. Ring from your own phone (tap-to-call), then log what happened in one step.
export default function Dialer({ head, onGo }) {
  const [set, setSet] = useState('all')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [sel, setSel] = useState(null)
  const [wrap, setWrap] = useState(null) // after a call: { lead, seconds, hold, minutes, outcome } (seconds null = a call made from your own phone)
  const [done, setDone] = useState([])
  const [dueOnly, setDueOnly] = useState(false) // call backs only when they are due
  const [manual, setManual] = useState(null) // a number typed in by hand (null = show the lead picked in the queue)
  const [auto, setAuto] = useState(() => localStorage.getItem('tp-dial-auto') === '1') // call the next lead after Save & next lead
  const [softphone, setSoftphone] = useState(false) // the in-browser phone is connected (simulator for now)
  const [phone, setPhone] = useState(null) // the call in progress on the in-browser phone
  const autoT = useRef(null) // the 2-second wait before the next automatic call
  useEffect(() => () => clearTimeout(autoT.current), [])
  useEffect(() => { apiGet('/api/telephony/status').then(s => setSoftphone(!!s.softphone), () => {}) }, [])
  const dial = async (lead, which) => {
    try {
      const c = await apiPost('/api/telephony/calls', { lead_id: lead.lead_id, which })
      setPhone({ ...c, name: lead.name, lead, which })
    } catch (e) { toast(e.message, 'alert') }
  }
  const dialBtn = (lead, which, label, primary, size = '') => (softphone
    ? <button className={'btn' + (primary ? ' pri' : '') + (size ? ' ' + size : '')} disabled={!!phone && phone.id} onClick={() => dial(lead, which)}><Icon name="phone" />{label}</button>
    : <a className={'btn' + (primary ? ' pri' : '') + (size ? ' ' + size : '')} href={telHref(which === 'alt' ? lead.alt_phone : lead.phone)}><Icon name="phone" />{label}</a>)
  const load = useCallback(() => apiGet('/api/leads/dialer?set=' + set).then(setD, setError), [set])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="The dialer isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const Q = d.queue.filter(x => !dueOnly || x.status !== 'callback' || x.due)
  const mins = d.stats.minutes
  const k = Q.find(x => x.lead_id === sel) || Q.find(x => !done.includes(x.lead_id)) || Q[0]
  const li = k && localInfo(k.state)

  // The phone: a typed number (manual) is matched to a lead in the queue; otherwise the lead picked in the queue.
  const manualDigits = digitsOf(manual)
  const typed = manual !== null
  const target = typed ? (manualDigits.length === 10 ? Q.find(x => digitsOf(x.phone) === manualDigits) : null) : k
  const ti = target && localInfo(target.state)
  const press = key => {
    tone(key)
    if (!/\d/.test(key)) return // * and # only matter during a call
    const base = typed ? manualDigits : '' // a key pressed while a lead is shown starts a new number
    if (base.length >= 10) return
    setManual(base + key)
  }
  const back = () => {
    const base = typed ? manualDigits : (k && digitsOf(k.phone).length === 10 ? digitsOf(k.phone) : '')
    setManual(base.slice(0, -1))
  }
  const callNow = () => {
    if (target) {
      if (!canDial(target.phone)) return <button className="callbtn" disabled aria-label="Call" title="This number is hidden for your team"><Icon name="phone" /></button>
      return softphone
        ? <button className="callbtn" aria-label={'Call ' + target.name} disabled={!!phone} onClick={() => dial(target, 'main')}><Icon name="phone" /></button>
        : <a className="callbtn" aria-label={'Call ' + target.name} href={telHref(target.phone)}><Icon name="phone" /></a>
    }
    if (manualDigits.length === 10) return <a className="callbtn" aria-label="Call this number" href={telHref(manualDigits)}><Icon name="phone" /></a>
    return <button className="callbtn" disabled aria-label="Call"><Icon name="phone" /></button>
  }
  const rate = d.stats.calls ? Math.round(d.stats.connected / d.stats.calls * 100) + '% connect rate' : ''
  const busy = phone || wrap
  const pick = id => { if (busy) return toast(phone ? 'Finish the current call first' : 'Save or close the call first', 'alert'); clearTimeout(autoT.current); setSel(id); setManual(null) }
  const logByHand = lead => { clearTimeout(autoT.current); setSel(lead.lead_id); setWrap({ lead, seconds: null, minutes: '', outcome: '' }) }
  // Save the outcome. "Save & next lead" moves to the next lead in the queue and, if Auto-call is ticked, calls it after 2 seconds.
  const saveCall = async (v, next) => {
    const lead = wrap.lead
    await apiPost('/api/leads/dialer', { lead: lead.lead_id, outcome: v.outcome, minutes: v.minutes, notes: v.notes, callback_at: v.outcome === 'callback' ? new Date(v.cb).toISOString() : undefined })
    const label = d.outcomes.find(o => o.key === v.outcome)?.label || 'Saved'
    const after = Q.find(x => x.lead_id !== lead.lead_id && !done.includes(x.lead_id) && canDial(x.phone))
    setDone(x => [...x, lead.lead_id]); setWrap(null); setManual(null); load()
    if (!next) { setSel(null); return toast('Call saved · ' + label, 'check') }
    if (!after) { setSel(null); return toast('Call saved · the queue is finished', 'check') }
    setSel(after.lead_id)
    toast('Call saved · next lead: ' + after.name + (auto ? ' · calling in 2 seconds' : ''), 'phone')
    if (auto) {
      if (softphone) autoT.current = setTimeout(() => dial(after, 'main'), 2000)
      else window.location.href = telHref(after.phone)
    }
  }

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Calls today', v: d.stats.calls }, { l: 'Connected', v: d.stats.connected, d: rate }, { l: 'Talk time', v: mins + ' min' }, { l: 'In queue', v: d.queue_total, d: d.stats.callbacks + ' call backs' }]} />
      <div className="grid g121">
        {/* Left: the call queue */}
        <Panel title="Call queue">
          <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Dial only these leads</div>
          <div className="chips" style={{ marginBottom: 8 }}>
            {[['all', 'All', d.counts.all || 0], ...d.sets.map(s => [s.key, s.label, d.counts[s.key] || 0])].map(([key, label, n]) => (
              <button key={key} className={'chip' + (set === key ? ' on' : '')} onClick={() => { setSet(key); setSel(null) }}>{label} <span className="count">{n}</span></button>
            ))}
          </div>
          <label className="cb" style={{ fontSize: 12.5, marginBottom: 6 }}><input type="checkbox" className="chk" checked={dueOnly} onChange={e => setDueOnly(e.target.checked)} /> Call backs only when due</label>
          <label className="cb" style={{ fontSize: 12.5, marginBottom: 8 }}><input type="checkbox" className="chk" checked={auto} onChange={e => { setAuto(e.target.checked); localStorage.setItem('tp-dial-auto', e.target.checked ? '1' : '0') }} /> Auto-call the next lead after Save &amp; next lead</label>
          <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>{d.queue_total} lead{d.queue_total === 1 ? '' : 's'} in your queue{d.queue_total > d.queue.length ? ` · showing the next ${d.queue.length}` : ''}</div>
          {Q.length ? Q.map(x => {
            const xi = localInfo(x.state)
            return (
              <button key={x.lead_id} className={'q-it' + (k && x.lead_id === k.lead_id ? ' on' : '')} style={done.includes(x.lead_id) ? { opacity: 0.55 } : undefined} onClick={() => pick(x.lead_id)}>
                <Avatar name={x.name} />
                <div className="grow">
                  <div className="b" style={{ fontSize: 13 }}>{x.name} <span className="mono muted" style={{ fontSize: 11, fontWeight: 500 }}>{x.lead_id}</span></div>
                  <div className="muted" style={{ fontSize: 12 }}>{xi.t} {xi.z} · {x.due ? 'call back is due' : x.status_label}</div>
                </div>
                {done.includes(x.lead_id) && <Pill tone="green">Called</Pill>}
              </button>
            )
          }) : <Empty title="Queue is empty">No leads to call in this list.</Empty>}
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Leads who haven’t agreed to calls, or are marked Do not call, are never listed.</div>
        </Panel>

        {/* Middle: the phone, as in the prototype: number, keypad, call button */}
        <Panel title={phone ? 'On call' : wrap ? 'Wrap up' : 'Phone'} right={softphone ? <span className="muted" style={{ fontSize: 12 }}>Calls from the browser</span> : <span className="muted" style={{ fontSize: 12 }}>Rings from your own phone</span>}>
          {phone ? <Softphone call={phone} onClose={() => setPhone(null)} onLog={r => {
            const l = phone.lead
            setPhone(null); setSel(l.lead_id); setWrap({ lead: l, seconds: r.seconds || 0, hold: r.hold_seconds || 0, minutes: r.minutes || 0, outcome: r.status === 'no_answer' ? 'no_answer' : '' })
          }} /> : wrap ? <WrapUp key={wrap.lead.lead_id} w={wrap} outcomes={d.outcomes} onCancel={() => setWrap(null)} onSave={saveCall} /> : <div className="dial">
            <input className="dial-num nocopy" inputMode="tel" aria-label="Phone number" placeholder="Enter a number"
              value={typed ? pretty(manual) : (k ? pretty(k.phone) : '')}
              onChange={e => setManual(digitsOf(e.target.value).slice(0, 10))} />
            <div style={{ minHeight: 20, fontSize: 13, textAlign: 'center' }}>
              {target ? <><b>{target.name}</b> <span className="muted">· {target.state} · {ti.t} {ti.z}</span> {ti.ok ? <Pill tone="green">Good time</Pill> : <Pill tone="amber">Outside hours</Pill>}</>
                : manualDigits.length === 10 ? <span className="muted">Not in your queue · rings from your own phone and is not logged</span>
                  : <span className="muted">Pick a lead from the queue or type a number</span>}
            </div>
            {target?.due && !typed && <Note icon="phone" tone="blue"><b>Call back is due</b> · asked for {new Date(target.callback_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Note>}
            <div className="keypad">
              {KEYS.map(([key, sub]) => <button key={key} type="button" className="key" aria-label={'Key ' + key} onClick={() => press(key)}>{key}<small>{sub}</small></button>)}
            </div>
            <div className="row" style={{ gap: 28, alignItems: 'center' }}>
              <span style={{ width: 38 }} />
              {callNow()}
              <button type="button" className="icon-btn" aria-label="Delete digit" onClick={back}><Icon name="x" /></button>
            </div>
            {target && (
              <div className="btns" style={{ justifyContent: 'center' }}>
                {canDial(target.alt_phone) && dialBtn(target, 'alt', 'Call alternate', false, 'sm')}
                <button className="btn sm" onClick={() => logByHand(target)}>Log a call</button>
                <button className="btn sm ghost" onClick={() => { setDone(x => [...x, target.lead_id]); setManual(null) }}>Skip</button>
              </div>
            )}
          </div>}
        </Panel>

        {/* Right: the lead and recent calls */}
        <div className="stack">
          {k ? (
            <Panel title={<>{k.name} {k.visa && <Pill tone="blue">{k.visa}</Pill>}</>}>
              <div className="kv" style={{ fontSize: 13 }}>
                <div className="row sb"><span className="muted">Lead ID</span><span className="mono" style={{ fontSize: 12.5 }}>{k.lead_id}</span></div>
                <div className="row sb"><span className="muted">Status</span><Pill tone={TONE[k.status]}>{k.status_label}</Pill></div>
                <div className="row sb"><span className="muted">State</span><span>{k.state || '—'}</span></div>
                <div className="row sb"><span className="muted">Local time</span><span>{li.t} {li.z}</span></div>
                <div><div className="muted" style={{ fontSize: 12 }}>Notes</div><div>{k.notes || '—'}</div></div>
              </div>
              {k.last_call && <><div className="hr" /><div className="sub-h">Last call</div><div style={{ fontSize: 12.5 }}>{k.last_call.outcome} · {ago(k.last_call.at)} · {k.last_call.by}{k.last_call.notes ? ' · ' + k.last_call.notes : ''}</div><div className="muted" style={{ fontSize: 12 }}>{k.calls} call{k.calls === 1 ? '' : 's'} so far</div></>}
              <div className="btns" style={{ marginTop: 12 }}><button className="btn xs ghost" onClick={() => onGo('lead/' + k.lead_id)}>Open lead</button></div>
            </Panel>
          ) : <Panel title="Lead"><Empty title="No lead selected">Pick one from the queue.</Empty></Panel>}
          <Panel title="Recent calls">
            {d.recent?.length ? d.recent.map((c, i) => (
              <button key={i} className="q-it" onClick={() => onGo('lead/' + c.lead_id)}>
                <div className="grow"><div className="b" style={{ fontSize: 12.5 }}>{c.name}</div><div className="muted" style={{ fontSize: 12 }}>{c.outcome}{c.minutes ? ' · ' + c.minutes + ' min' : ''} · {ago(c.at)}</div></div>
                <Icon name="phone" style={{ color: 'var(--muted)' }} />
              </button>
            )) : <Empty title="No calls yet">Calls you log show up here.</Empty>}
          </Panel>
        </div>
      </div>

    </>
  )
}

const clock = sec => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`

// Wrap up, in the Phone panel as in the prototype: how the call went (required), when to call back, notes, then Save & next lead or Save.
function WrapUp({ w, outcomes, onCancel, onSave }) {
  const [out, setOut] = useState(w.outcome)
  const [cb, setCb] = useState(inputTime(Date.now() + 86400000))
  const [notes, setNotes] = useState('')
  const [mins, setMins] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const byHand = w.seconds == null
  const save = async next => {
    if (!out) return setErr('Pick how the call went.')
    if (out === 'callback' && !cb) return setErr('Choose when to call back.')
    setErr(''); setSaving(true)
    try { await onSave({ outcome: out, cb, notes: notes.trim(), minutes: byHand ? Math.round(+mins) || 0 : w.minutes }, next) } catch (e) { setErr(e.message); setSaving(false) }
  }
  return (
    <div className="dial" style={{ alignItems: 'stretch' }}>
      <div style={{ textAlign: 'center' }}>
        <div className="b" style={{ fontSize: 17 }}>{w.lead.name}</div>
        <div className="muted">{byHand ? 'Log a call you made from your own phone' : <>Call ended · {clock(w.seconds)}{w.hold > 0 && <> · {clock(w.hold)} on hold</>}</>}</div>
      </div>
      <div>
        <div className="sub-h">How did it go? · required</div>
        <div className="chips">
          {outcomes.map(o => <button key={o.key} type="button" className={'chip' + (out === o.key ? ' on' : '') + (o.key === 'dnc' ? ' red' : '')} aria-pressed={out === o.key} onClick={() => { setOut(o.key); setErr('') }}>{o.key === 'dnc' ? 'DNC' : o.label}</button>)}
        </div>
      </div>
      {out === 'callback' && <Field label="Call back at"><input className="inp" type="datetime-local" value={cb} min={inputTime(Date.now())} onChange={e => setCb(e.target.value)} /></Field>}
      {byHand && <Field label="Minutes on the call (optional)"><input className="inp" type="number" min="0" max="240" step="1" value={mins} onChange={e => setMins(e.target.value)} /></Field>}
      <Field label="Notes"><textarea className="inp" value={notes} maxLength={2000} onChange={e => setNotes(e.target.value)} placeholder="What did they say?" /></Field>
      {out === 'dnc' && <div className="muted" style={{ fontSize: 12 }}>Do not call removes this person from every call list.</div>}
      {err && <div className="bad" role="alert" style={{ fontSize: 13 }}>{err}</div>}
      <div className="btns" style={{ justifyContent: 'center' }}>
        <button className="btn pri" disabled={saving} onClick={() => save(true)}>Save &amp; next lead</button>
        <button className="btn" disabled={saving} onClick={() => save(false)}>Save</button>
        <button className="btn ghost" disabled={saving} onClick={onCancel}>{byHand ? 'Cancel' : 'Don’t log it'}</button>
      </div>
    </div>
  )
}
