import { useState } from 'react'
import { apiPost } from '../api'
import { Field, Icon, Modal, toast } from '../ui'
import { telHref } from '../phone'
import { useOutsideHours } from './OutsideHours.jsx'

// The same outcomes the Dialer uses (the server checks them).
const OUTCOMES = [['interested', 'Interested'], ['callback', 'Call back'], ['no_answer', 'No answer'], ['not_interested', 'Not interested'], ['wrong', 'Wrong number'], ['dnc', 'Do not call']]
const inputTime = t => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)

// Log a call that was just made (or tried): what happened, how long, and a note. The lead's status follows the outcome.
export function LogCallModal({ lead, onClose, onLogged }) {
  const [outcome, setOutcome] = useState('')
  return (
    <Modal title={'Log the call · ' + lead.name} submit="Save call" onClose={onClose} onSubmit={async v => {
      if (!v.out) return 'Pick the outcome of the call.'
      if (v.out === 'callback' && !v.cb) return 'Choose when to call back.'
      await apiPost('/api/leads/dialer', { lead: lead.lead_id, outcome: v.out, minutes: Math.round(+v.mins) || 0, notes: (v.notes || '').trim(), callback_at: v.out === 'callback' ? new Date(v.cb).toISOString() : undefined })
      toast('Call saved', 'phone')
      onLogged && onLogged()
    }}>
      <Field label="Outcome">
        <select className="inp" name="out" value={outcome} onChange={e => setOutcome(e.target.value)}>
          <option value="">Choose…</option>{OUTCOMES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </Field>
      {outcome === 'callback' && <Field label="Call back at"><input className="inp" type="datetime-local" name="cb" defaultValue={inputTime(Date.now() + 86400000)} /></Field>}
      <Field label="Minutes on the call (optional)"><input className="inp" type="number" min="0" max="240" step="1" name="mins" /></Field>
      <Field label="Notes"><textarea className="inp" name="notes" placeholder="What did you discuss?" /></Field>
    </Modal>
  )
}

// The Call button: rings the lead from this person's own phone (tap-to-call), then asks them to log what happened.
// A number hidden from this team cannot be dialled, so the button is off.
export default function CallLead({ lead, label = 'Call', kind = '', small = false, onLogged }) {
  const [logging, setLogging] = useState(false)
  const href = telHref(lead.phone)
  const hours = useOutsideHours()
  const call = () => {
    if (!href) return
    hours.guard(lead, () => {
      const a = document.createElement('a') // a link click, like tapping a phone number
      a.href = href
      document.body.appendChild(a)
      a.click()
      a.remove()
      setLogging(true)
    })
  }
  return (
    <>
      <button className={'btn ' + (small ? 'xs soft ' : '') + kind} disabled={!href} title={href ? 'Rings from your own phone, then you log the call' : 'This number is hidden for your team'} onClick={call}>
        <Icon name="phone" style={small ? { width: 13, height: 13 } : undefined} />{label}
      </button>
      {hours.modal}
      {logging && <LogCallModal lead={lead} onClose={() => setLogging(false)} onLogged={() => { setLogging(false); onLogged && onLogged() }} />}
    </>
  )
}
