import { useState } from 'react'
import { apiPost } from '../api'
import { Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'

// The responses Billing logs (keys from the backend's BILL_DISPOSITIONS), in the prototype's order.
export const RESPONSES = [['estsent', 'Estimate sent'], ['discussed', 'Discussed · thinking'], ['willpay', 'Will pay on date'], ['callback', 'Call back'],
  ['linksent', 'Payment link sent'], ['notint', 'Not interested'], ['interested', 'Interested'], ['noanswer', 'No answer'], ['wrong', 'Wrong number'], ['dnd', 'DND']]
export const respTone = st => (st === 'notint' || st === 'dnd' || st === 'wrong' ? 'red' : st === 'willpay' || st === 'linksent' ? 'green' : st === 'estsent' ? 'blue' : 'amber')
export const followText = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const localInput = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) // for <input type="datetime-local">

// Log response: what the client said, a note and when to follow up. "Will pay on date" needs the date.
// Saves the disposition, keeps the response on the file, writes the case history and gives you a follow-up task.
export function LogResponse({ k, initial = 'estsent', onClose, onSaved }) {
  const [st, setSt] = useState(initial)
  return (
    <Modal title={'Log billing response · ' + k.clientName} submit="Save" onClose={onClose} onSubmit={async v => {
      if (st === 'willpay' && !v.nx) return 'Pick the date they said they will pay.'
      const r = await apiPost(`/api/cases/${k.id}/billing-note`, { response: true, disposition: st, note: v.note.trim(), next_at: v.nx ? new Date(v.nx).toISOString() : '' })
      toast(v.nx ? 'Response logged · follow-up task added' : 'Response logged', 'check')
      onSaved?.(r)
    }}>
      <Field label="Response"><select className="inp" value={st} onChange={e => setSt(e.target.value)}>{RESPONSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field label="Note"><input className="inp" name="note" maxLength={300} placeholder="e.g. Agreed $650, will pay after the 22nd evening" /></Field>
      <Field label={st === 'willpay' ? 'Date they will pay *' : 'Next follow-up'}><input className="inp" type="datetime-local" name="nx" min={localInput(new Date())} /></Field>
      <div className="muted" style={{ fontSize: 12 }}>A follow-up date adds a task for you at that time. Never write an SSN or account number in the note.</div>
    </Modal>
  )
}

// Case page (Billing and the Owner, while the file is with Billing, invoiced or paid): at the top of the right side, the disposition and
// remarks to save in one go (no trip back to the Leads list), then the last five responses. What is saved here is the same disposition
// the Billing leads list shows, so both stay in step.
export function BillingResponses({ k, me, onSaved }) {
  const [st, setSt] = useState(k.billDisposition || 'estsent')
  const [note, setNote] = useState('')
  const [nx, setNx] = useState('')
  const [busy, setBusy] = useState(false)
  if (!['billing', 'owner'].includes(me.role) || !['billing', 'invoiced', 'paid'].includes(k.status)) return null
  const log = (k.billLog || []).slice(0, 5)
  const save = async () => {
    if (st === 'willpay' && !nx) return toast('Pick the date they said they will pay.', 'alert')
    setBusy(true)
    try {
      const r = await apiPost(`/api/cases/${k.id}/billing-note`, { response: true, disposition: st, note: note.trim(), next_at: nx ? new Date(nx).toISOString() : '' })
      toast(nx ? 'Saved · follow-up task added' : 'Disposition saved', 'check')
      setNote(''); setNx(''); onSaved?.(r)
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  return (
    <Panel title="Disposition & remarks" right={k.billDisposition ? <Pill tone={respTone(k.billDisposition)}>{RESPONSES.find(r => r[0] === k.billDisposition)?.[1] || k.billDisposition}</Pill> : null}>
      <Field label="Response"><select className="inp" value={st} onChange={e => setSt(e.target.value)}>{RESPONSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field label="Remarks"><input className="inp" value={note} maxLength={300} onChange={e => setNote(e.target.value)} placeholder="e.g. Agreed $650, will pay after the 22nd evening" /></Field>
      <Field label={st === 'willpay' ? 'Date they will pay *' : 'Next follow-up (optional)'}><input className="inp" type="datetime-local" value={nx} min={localInput(new Date())} onChange={e => setNx(e.target.value)} /></Field>
      <button className="btn pri sm" disabled={busy} onClick={save}><Icon name="check" />Save response</button>
      <div className="muted" style={{ fontSize: 11.5, marginTop: 6 }}>Shows on the Billing leads list too. Never write an SSN or account number here.</div>
      {log.length > 0 && <div style={{ marginTop: 12 }}><div className="fx-l" style={{ marginBottom: 4 }}>Logged responses</div>{log.map((r, i) => (
        <div key={i} style={{ padding: '7px 0', borderBottom: '1px solid var(--line)', fontSize: 12.5 }}>
          <div className="row sb"><Pill tone={respTone(r.st)}>{r.label}</Pill><span className="muted">{ago(r.at)} · {r.by}</span></div>
          {r.note && <div className="fg2" style={{ marginTop: 3 }}>{r.note}</div>}
          {r.next && <div className="muted" style={{ fontSize: 11.5 }}>Follow up {followText(r.next)}</div>}
        </div>
      ))}</div>}
    </Panel>
  )
}
