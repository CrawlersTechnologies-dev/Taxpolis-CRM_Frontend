import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'

const SHOW_SECONDS = 20
const LABEL = { ssn: 'SSN / ITIN', bank_routing: 'Bank routing number', bank_account: 'Bank account number' }

// SSN and bank details, stored encrypted. Everyone who can see the lead sees only the last 4 digits.
// Roles allowed to see more can reveal one value at a time; each reveal needs a reason and is logged.
export default function ProtectedPanel({ leadId }) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null) // { reveal: field } | { edit: true } | { clear: field }
  const [shown, setShown] = useState(null) // { field, value, left }
  const timer = useRef(null)

  const load = useCallback(() => apiGet(`/api/leads/${leadId}/protected`).then(setInfo, setError), [leadId])
  useEffect(() => { load() }, [load])
  // A revealed value disappears on its own, and when the page is left.
  const hide = useCallback(() => { clearInterval(timer.current); setShown(null) }, [])
  useEffect(() => hide, [hide, leadId])

  const show = (field, value) => {
    clearInterval(timer.current)
    setShown({ field, value, left: SHOW_SECONDS })
    timer.current = setInterval(() => setShown(s => (s && s.left > 1 ? { ...s, left: s.left - 1 } : (clearInterval(timer.current), null))), 1000)
  }

  if (error) return null // no access to this lead's details
  if (!info) return <Panel title="Protected details"><div className="skel" style={{ height: 70 }} /></Panel>

  const row = (field, label, masked, onFile) => (
    <div className="row sb" key={field} style={{ padding: '6px 0' }}>
      <span><span className="muted" style={{ fontSize: 12 }}>{label}</span><br />
        {shown?.field === field
          ? <span className="mono b nocopy" style={{ fontSize: 14 }}>{shown.value} <span className="muted" style={{ fontSize: 11 }}>· hides in {shown.left}s</span></span>
          : <span className="mono" style={{ fontSize: 13 }}>{onFile ? masked : <span className="muted">Not on file</span>}</span>}</span>
      <span className="btns">
        {onFile && info.can_reveal && (shown?.field === field
          ? <button className="btn xs" onClick={hide}>Hide</button>
          : <button className="btn xs soft" onClick={() => setDialog({ reveal: field })}><Icon name="eye" />Reveal</button>)}
        {onFile && info.can_edit && <button className="btn xs ghost" onClick={() => setDialog({ clear: field })}>Remove</button>}
      </span>
    </div>
  )

  return (
    <>
      <Panel title="Protected details" right={<Pill tone="blue" dot><Icon name="lock" style={{ width: 11, height: 11 }} />Encrypted</Pill>}>
        {row('ssn', LABEL.ssn, info.ssn.masked, info.ssn.on_file)}
        {info.bank.name && <div className="muted" style={{ fontSize: 12, padding: '4px 0' }}>Bank: {info.bank.name}</div>}
        {row('bank_account', LABEL.bank_account, info.bank.masked, info.bank.on_file)}
        {info.bank.routing_on_file && row('bank_routing', LABEL.bank_routing, '•••••••••', true)}
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
          {info.can_reveal ? 'Every full view is saved in the audit log with your name and reason.' : 'Your role sees only the last 4 digits.'}
          {info.updated_at && <> · Updated {ago(info.updated_at)}</>}
        </div>
        {info.can_edit && <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ edit: true })}><Icon name="plus" />{info.ssn.on_file || info.bank.on_file ? 'Update details' : 'Add details'}</button></div>}
      </Panel>

      {dialog?.reveal && (
        <Modal title={'Reveal ' + LABEL[dialog.reveal]} submit="Reveal" onClose={() => setDialog(null)} onSubmit={async v => {
          const r = await apiPost(`/api/leads/${leadId}/protected/reveal`, { field: dialog.reveal, reason: v.reason })
          show(dialog.reveal, r.value)
        }}>
          <Field label="Why do you need to see it? *"><input className="inp" name="reason" autoFocus placeholder="e.g. Checking the W-2 against the return" autoComplete="off" /></Field>
          <Note icon="shield">This is saved in the audit log with your name. The value shows for {SHOW_SECONDS} seconds and is never stored in your browser.</Note>
        </Modal>
      )}
      {dialog?.edit && (
        <Modal title="Protected details" submit="Save" onClose={() => setDialog(null)} onSubmit={async v => {
          const data = {}
          ;['ssn', 'bank_name', 'bank_routing', 'bank_account'].forEach(k => { if (v[k]?.trim()) data[k] = v[k].trim() })
          if (!Object.keys(data).length) return 'Fill in at least one field.'
          setInfo(await apiPut(`/api/leads/${leadId}/protected`, data))
          hide()
          toast('Saved · stored encrypted', 'lock')
        }}>
          <div className="muted" style={{ fontSize: 12.5 }}>Leave a field empty to keep what is already saved.</div>
          <Field label="SSN or ITIN (9 digits)"><input className="inp mono" type="password" name="ssn" autoComplete="off" inputMode="numeric" placeholder={info.ssn.on_file ? info.ssn.masked : '123-45-6789'} /></Field>
          <div className="kv2">
            <Field label="Bank name"><input className="inp" name="bank_name" autoComplete="off" defaultValue={info.bank.name} /></Field>
            <Field label="Routing number (9 digits)"><input className="inp mono" type="password" name="bank_routing" autoComplete="off" inputMode="numeric" /></Field>
          </div>
          <Field label="Account number"><input className="inp mono" type="password" name="bank_account" autoComplete="off" inputMode="numeric" placeholder={info.bank.on_file ? info.bank.masked : ''} /></Field>
          <Note icon="lock">Stored encrypted. Only people allowed to see full details can view them, and every view is logged.</Note>
        </Modal>
      )}
      {dialog?.clear && (
        <Modal title={'Remove ' + LABEL[dialog.clear] + '?'} submit="Remove" danger onClose={() => setDialog(null)} onSubmit={async () => {
          setInfo(await apiPut(`/api/leads/${leadId}/protected`, { [dialog.clear]: '' }))
          hide()
          toast('Removed')
        }}>
          <div className="fg2">It is deleted from the database. The removal is saved in the audit log.</div>
        </Modal>
      )}
    </>
  )
}
