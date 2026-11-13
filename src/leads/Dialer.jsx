import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { localInfo } from '../util'
import { FilterBar, Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import Softphone from './Softphone.jsx'

const digitsOf = phone => (phone || '').replace(/\D/g, '')
const canDial = phone => digitsOf(phone).length >= 10 // a hidden number has too few digits
const telHref = phone => 'tel:' + (digitsOf(phone).length === 10 ? '+1' : '+') + digitsOf(phone)
const inputTime = t => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const TONE = { new: 'blue', no_answer: 'amber', callback: 'amber', interested: 'green' }

// Dialer: the call queue. Ring from your own phone (tap-to-call), then log what happened in one step.
export default function Dialer({ head, onGo }) {
  const [set, setSet] = useState('all')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [sel, setSel] = useState(null)
  const [logging, setLogging] = useState(null)
  const [outcome, setOutcome] = useState('')
  const [done, setDone] = useState([])
  const [dueOnly, setDueOnly] = useState(false) // call backs only when they are due
  const [manual, setManual] = useState('') // a number typed in by hand
  const [auto, setAuto] = useState(false) // open the next lead's call prompt after saving a call
  const [softphone, setSoftphone] = useState(false) // the in-browser phone is connected (simulator for now)
  const [phone, setPhone] = useState(null) // the call in progress on the in-browser phone
  const [callMins, setCallMins] = useState('') // length of the call just made, to prefill the log
  useEffect(() => { apiGet('/api/telephony/status').then(s => setSoftphone(!!s.softphone), () => {}) }, [])
  const dial = async (lead, which) => {
    try {
      const c = await apiPost('/api/telephony/calls', { lead_id: lead.lead_id, which })
      setPhone({ ...c, name: lead.name, lead, which })
    } catch (e) { toast(e.message, 'alert') }
  }
  const dialBtn = (lead, which, label, primary) => (softphone
    ? <button className={'btn' + (primary ? ' pri' : '')} disabled={!!phone && phone.id} onClick={() => dial(lead, which)}><Icon name="phone" />{label}</button>
    : <a className={'btn' + (primary ? ' pri' : '')} href={telHref(which === 'alt' ? lead.alt_phone : lead.phone)}><Icon name="phone" />{label}</a>)
  const load = useCallback(() => apiGet('/api/leads/dialer?set=' + set).then(setD, setError), [set])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="The dialer isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const Q = d.queue.filter(x => !dueOnly || x.status !== 'callback' || x.due)
  const mins = d.stats.minutes
  const k = Q.find(x => x.lead_id === sel) || Q.find(x => !done.includes(x.lead_id)) || Q[0]
  const li = k && localInfo(k.state)

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Calls today', v: d.stats.calls }, { l: 'Connected', v: d.stats.connected }, { l: 'Talk time', v: mins + ' min' }, { l: 'In queue', v: d.queue_total, d: d.stats.callbacks + ' call backs' }]} />
      <FilterBar value={set} onValue={f => { setSet(f); setSel(null) }} chips={[['all', 'All', d.counts.all || 0], ...d.sets.map(s => [s.key, s.label, d.counts[s.key] || 0])]}>
        <label className="row gap4" style={{ fontSize: 12.5 }}><input type="checkbox" checked={dueOnly} onChange={e => setDueOnly(e.target.checked)} /> Call backs only when due</label>
        <label className="row gap4" style={{ fontSize: 12.5 }}><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> After I save a call, open the next call</label>
      </FilterBar>
      <div className="bd-grid">
        <div className="stack">
          <Panel title="Dial a number">
            <div className="row gap4" style={{ flexWrap: 'nowrap' }}>
              <input className="inp mono" inputMode="tel" aria-label="Enter a number" placeholder="Enter a number" value={manual} onChange={e => setManual(e.target.value)} />
              {canDial(manual) ? <a className="btn pri" href={telHref(manual)}><Icon name="phone" />Call</a> : <button className="btn pri" disabled><Icon name="phone" />Call</button>}
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>For a number that is not in your queue. It rings from your own phone and is not logged. Add the person as a lead first if you want it counted.</div>
          </Panel>
          {d.queue_total > d.queue.length && <div className="muted" style={{ fontSize: 12 }}>Showing your next {d.queue.length} calls of {d.queue_total}. Log or skip these to see more.</div>}
          <Panel title={'Queue · ' + d.queue_total} flush right={<span className="muted" style={{ fontSize: 12 }}>{d.today} call{d.today === 1 ? '' : 's'} today</span>}>
            {Q.length ? Q.map((x, i) => (
              <div key={x.lead_id} className={'bd-q' + (k && x.lead_id === k.lead_id ? ' on' : '') + (done.includes(x.lead_id) ? ' done' : '')} onClick={() => setSel(x.lead_id)}>
                <span className="cm-n">{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="b">{x.name}</div>
                  <div className="muted" style={{ fontSize: 11.5 }}>{x.due ? 'Call back is due' : x.status_label} · {x.state} · {localInfo(x.state).t} {localInfo(x.state).z}</div>
                </div>
                {done.includes(x.lead_id) && <Pill tone="green">Called</Pill>}
              </div>
            )) : <Empty title="Empty" />}
          </Panel>
          <Panel title="Recent calls" flush>
            {d.recent?.length ? d.recent.map((c, i) => (
              <div key={i} className="row sb" style={{ padding: '8px 14px', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
                <span><a className="lnk" onClick={() => onGo('lead/' + c.lead_id)}>{c.name}</a><div className="muted" style={{ fontSize: 11.5 }}>{ago(c.at)}</div></span>
                <span className="muted" style={{ fontSize: 12 }}>{c.outcome}{c.minutes ? ' · ' + c.minutes + ' min' : ''}</span>
              </div>
            )) : <Empty title="No calls yet">Calls you log show up here.</Empty>}
          </Panel>
          <div className="muted" style={{ fontSize: 12 }}>Leads who haven’t agreed to calls, or are marked Do not call, are never listed.</div>
        </div>
        <div>
          {k ? (
            <Panel title={k.name} right={<span className="mono muted" style={{ fontSize: 12 }}>{k.lead_id}</span>}>
              <div className="row sb" style={{ marginBottom: 12 }}>
                <div>
                  <div className="mono nocopy" style={{ fontSize: 15 }}>{k.phone}</div>
                  {k.alt_phone && <div className="mono nocopy muted" style={{ fontSize: 12.5 }}>Alternate {k.alt_phone}</div>}
                  <div className="muted" style={{ fontSize: 12 }}>{k.state} · {k.visa} · their time {li.t} {li.z}{!li.ok && <> · <b className="bad">outside calling hours</b></>}</div>
                </div>
                <Pill tone={TONE[k.status]}>{k.status_label}</Pill>
              </div>
              {k.due && <Note icon="phone" tone="blue"><b>Call back is due</b> · asked for {new Date(k.callback_at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</Note>}
              {k.notes && <div style={{ fontSize: 13, margin: '10px 0' }}>{k.notes}</div>}
              {k.last_call && <div className="muted" style={{ fontSize: 12 }}>Last call: {k.last_call.outcome} · {ago(k.last_call.at)} · {k.last_call.by}{k.last_call.notes ? ' · ' + k.last_call.notes : ''} ({k.calls} call{k.calls === 1 ? '' : 's'} so far)</div>}
              <div className="btns" style={{ marginTop: 16 }}>
                {canDial(k.phone) ? dialBtn(k, 'main', canDial(k.alt_phone) ? 'Call main' : 'Call now', true) : <button className="btn pri" disabled title="This number is hidden for your team"><Icon name="phone" />Call now</button>}
                {canDial(k.alt_phone) && dialBtn(k, 'alt', 'Call alternate', false)}
                <button className="btn" onClick={() => { setSel(k.lead_id); setOutcome(''); setLogging(k) }}>Log the call</button>
                <button className="btn ghost" onClick={() => setDone(x => [...x, k.lead_id])}>Skip</button>
                <button className="btn ghost" onClick={() => onGo('lead/' + k.lead_id)}>Open lead</button>
              </div>
            </Panel>
          ) : <Panel><Empty title="Queue is empty">No leads to call in this list.</Empty></Panel>}
        </div>
      </div>
      {phone && <Softphone call={phone} onClose={() => setPhone(null)} onLog={r => {
        const l = phone.lead
        setPhone(null); setSel(l.lead_id); setOutcome(r.status === 'no_answer' ? 'no_answer' : ''); setCallMins(r.minutes ? String(r.minutes) : ''); setLogging(l)
      }} />}
      {logging && (
        <Modal title={'Log the call · ' + logging.name} submit="Save call" onClose={() => setLogging(null)} onSubmit={async v => {
          if (!v.out) return 'Pick the outcome of the call.'
          if (v.out === 'callback' && !v.cb) return 'Choose when to call back.'
          await apiPost('/api/leads/dialer', { lead: logging.lead_id, outcome: v.out, minutes: Math.round(+v.mins) || 0, notes: v.notes.trim(), callback_at: v.out === 'callback' ? new Date(v.cb).toISOString() : undefined })
          toast('Call saved', 'phone')
          const next = Q.find(x => x.lead_id !== logging.lead_id && !done.includes(x.lead_id) && canDial(x.phone))
          setDone(x => [...x, logging.lead_id])
          setCallMins('')
          setSel(null)
          load()
          if (auto && next) { setSel(next.lead_id); window.location.href = telHref(next.phone) }
        }}>
          <Field label="Outcome">
            <select className="inp" name="out" value={outcome} onChange={e => setOutcome(e.target.value)}>
              <option value="">Choose…</option>{d.outcomes.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
            </select>
          </Field>
          {outcome === 'callback' && <Field label="Call back at"><input className="inp" type="datetime-local" name="cb" defaultValue={inputTime(Date.now() + 86400000)} /></Field>}
          <Field label="Minutes on the call (optional)"><input className="inp" type="number" min="0" max="240" step="1" name="mins" defaultValue={callMins} /></Field>
          <Field label="Notes"><textarea className="inp" name="notes" placeholder="What did you discuss?" /></Field>
        </Modal>
      )}
    </>
  )
}
