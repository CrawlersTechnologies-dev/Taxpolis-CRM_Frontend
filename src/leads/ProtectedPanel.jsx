import { useCallback, useEffect, useRef, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'

const SHOW_SECONDS = 20
const VIA = ['Phone call', 'Email', 'WhatsApp', 'Client portal', 'In person']
const STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming']
const LABEL = { ssn: 'SSN / ITIN', bank_routing: 'Bank routing number', bank_account: 'Bank account number', pay_routing: 'Tax payment routing number', pay_account: 'Tax payment account number', family_ssn: 'SSN / ITIN' }
const fdate = d => { const [y, m, day] = String(d).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) }
const today = () => new Date().toISOString().slice(0, 10)
const money = v => v == null || v === '' ? '' : '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2 })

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
        {onFile && info.can_edit && !field.startsWith('family_ssn') && <button className="btn xs ghost" onClick={() => setDialog({ clear: field })}>Remove</button>}
      </span>
    </div>
  )

  return (
    <>
      <Panel title="Protected details" right={<Pill tone="blue" dot><Icon name="lock" style={{ width: 11, height: 11 }} />Encrypted</Pill>}>
        {row('ssn', LABEL.ssn, info.ssn.masked, info.ssn.on_file)}
        {info.cheque?.on && (
          <div className="row sb" style={{ padding: '6px 0' }}>
            <span><span className="muted" style={{ fontSize: 12 }}>Refund</span><br /><b>Paper cheque</b> <span className="muted" style={{ fontSize: 12 }}>· mailed to {info.cheque.city || 'the client’s address'} · asked by {info.cheque.via.toLowerCase()}</span>
              {info.cheque.address && <div className="nocopy" style={{ fontSize: 12.5 }}>{[info.cheque.address.street, info.cheque.address.apt, info.cheque.address.city, [info.cheque.address.state, info.cheque.address.zip].filter(Boolean).join(' ')].filter(Boolean).join(', ')}</div>}
              {info.cheque.note && <div className="muted" style={{ fontSize: 12 }}>{info.cheque.note}</div>}</span>
            {info.cheque.can_set && <span className="btns"><button className="btn xs" onClick={() => setDialog({ cheque: true })}>Edit address</button><button className="btn xs ghost" onClick={() => setDialog({ chequeOff: true })}>Back to direct deposit</button></span>}
          </div>
        )}
        {info.bank.name && <div className="muted" style={{ fontSize: 12, padding: '4px 0' }}>Bank: {info.bank.name}</div>}
        {row('bank_account', LABEL.bank_account, info.bank.masked, info.bank.on_file)}
        {info.bank.routing_on_file && row('bank_routing', LABEL.bank_routing, '•••••••••', true)}
        {info.bank_account_type && <div className="muted" style={{ fontSize: 12, padding: '2px 0' }}>Account type: <b style={{ textTransform: 'capitalize' }}>{info.bank_account_type}</b></div>}
        <div className="hr" style={{ margin: '10px 0' }} />
        <div className="row sb"><b>Tax payment (IRS dues)</b>{info.can_edit && <button className="btn xs" onClick={() => setDialog({ pay: true })}>{info.pay.method ? 'Edit' : 'Add'}</button>}</div>
        {info.pay.method ? <>
          <div style={{ padding: '4px 0', fontSize: 13 }}><b>{info.pay.method_label}</b>{info.pay.amount != null && <> · amount due <b>{money(info.pay.amount)}</b></>}
            {info.pay.method === 'auto_withdrawal' && info.pay.date && <> · debit on <b>{fdate(info.pay.date)}</b></>}</div>
          {info.pay.method === 'auto_withdrawal' && (info.pay.same_account
            ? <div className="muted" style={{ fontSize: 12 }}>Debited from the refund account{info.bank.masked && <> ({info.bank.masked})</>}</div>
            : <>{info.pay.bank_name && <div className="muted" style={{ fontSize: 12 }}>Bank: {info.pay.bank_name}{info.pay.account_type && <> · {info.pay.account_type}</>}</div>}
              {row('pay_account', LABEL.pay_account, info.pay.masked, info.pay.on_file)}
              {info.pay.routing_on_file && row('pay_routing', LABEL.pay_routing, '•••••••••', true)}</>)}
        </> : <div className="muted" style={{ fontSize: 12.5 }}>None added. Add it when the client owes the IRS.</div>}
        <div className="hr" style={{ margin: '10px 0' }} />
        <div className="row sb"><b>Spouse &amp; dependents</b>{info.can_edit && <span className="btns">
          {!info.family.some(m => m.kind === 'spouse') && <button className="btn xs" onClick={() => setDialog({ member: { kind: 'spouse' } })}>Add spouse</button>}
          <button className="btn xs" onClick={() => setDialog({ member: { kind: 'dependent' } })}>Add dependent</button></span>}</div>
        {info.family.length ? info.family.map(m => (
          <div key={m.id} style={{ padding: '4px 0', borderTop: '1px solid var(--line)' }}>
            <div className="row sb"><span><b>{m.name}</b> <span className="muted" style={{ fontSize: 12 }}>· {m.kind === 'spouse' ? 'Spouse' : m.relation || 'Dependent'}{m.dob ? ' · born ' + fdate(m.dob) : m.dob_on_file ? ' · date of birth on file' : ''}</span></span>
              {info.can_edit && <span className="btns"><button className="btn xs ghost" onClick={() => setDialog({ member: m })}>Edit</button><button className="btn xs ghost" onClick={() => setDialog({ dropMember: m })}>Remove</button></span>}</div>
            {row('family_ssn:' + m.id, LABEL.family_ssn, m.ssn.masked, m.ssn.on_file)}
          </div>
        )) : <div className="muted" style={{ fontSize: 12.5 }}>None added.</div>}
        <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
          {info.can_reveal ? 'Every full view is saved in the audit log with your name and reason.' : 'Your role sees only the last 4 digits.'}
          {info.updated_at && <> · Updated {ago(info.updated_at)}</>}
        </div>
        {info.cheque?.can_set && !info.cheque.on && <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ cheque: true })}><Icon name="file" />Client wants a paper cheque</button></div>}
        {info.can_edit && <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ edit: true })}><Icon name="plus" />{info.ssn.on_file || info.bank.on_file ? 'Update details' : 'Add details'}</button></div>}
      </Panel>

      {dialog?.cheque && (
        <Modal title={info.cheque.on ? 'Paper cheque' : 'Client requested a paper cheque'} submit={info.cheque.on ? 'Save address' : 'Mark paper cheque'} onClose={() => setDialog(null)} onSubmit={async v => {
          const address = { street: v.street.trim(), apt: v.apt.trim(), city: v.city.trim(), state: v.state, zip: v.zip.trim() }
          if (!address.street || !address.city || !address.state) return 'Add the street, city and state the cheque is mailed to.'
          if (!/^\d{5}(-\d{4})?$/.test(address.zip)) return 'ZIP must be 5 digits (or ZIP+4).'
          setInfo(await apiPut(`/api/leads/${leadId}/refund-cheque`, { address, via: v.via, note: v.note.trim() }))
          toast(info.cheque.on ? 'Address saved' : 'Marked: refund by paper cheque', 'check')
        }}>
          <Note icon="info">The refund will not go to a bank account. Leave direct deposit blank on the return; the IRS (and state) mail the cheque to the address on the return. Cheques usually take 6–8 weeks, longer than direct deposit.</Note>
          <div className="kv2">
            <Field label="Street address *"><input className="inp" name="street" defaultValue={info.cheque.address?.street || ''} /></Field>
            <Field label="Apt / unit"><input className="inp" name="apt" defaultValue={info.cheque.address?.apt || ''} /></Field>
            <Field label="City *"><input className="inp" name="city" defaultValue={info.cheque.address?.city || ''} /></Field>
            <Field label="State *"><select className="inp" name="state" defaultValue={info.cheque.address?.state || ''}><option value="">Choose</option>{STATES.map(s => <option key={s}>{s}</option>)}</select></Field>
            <Field label="ZIP *"><input className="inp mono" name="zip" inputMode="numeric" maxLength={10} defaultValue={info.cheque.address?.zip || ''} /></Field>
            <Field label="Client asked by"><select className="inp" name="via" defaultValue={info.cheque.via || 'Phone call'}>{VIA.map(s => <option key={s}>{s}</option>)}</select></Field>
          </div>
          <Field label="Note"><input className="inp" name="note" defaultValue={info.cheque.note || ''} placeholder="e.g. Client closed their US bank account" /></Field>
          {info.cheque.bank_kept && !info.cheque.on && <div className="muted" style={{ fontSize: 12 }}>Bank details on file are kept, so you can switch back later.</div>}
        </Modal>
      )}
      {dialog?.chequeOff && (
        <Modal title="Back to direct deposit?" submit="Switch back" onClose={() => setDialog(null)} onSubmit={async () => {
          setInfo(await apiDelete(`/api/leads/${leadId}/refund-cheque`))
          toast('Back to direct deposit' + (info.cheque.bank_kept ? '' : ' · add bank details'), 'lock')
        }}>
          <div className="fg2">The mailing address is deleted. {info.cheque.bank_kept ? 'The bank details already on file are used again.' : 'Bank details will be needed again.'}</div>
        </Modal>
      )}
      {dialog?.reveal && (
        <Modal title={'Reveal ' + LABEL[dialog.reveal.split(':')[0]]} submit="Reveal" onClose={() => setDialog(null)} onSubmit={async v => {
          const [field, member] = dialog.reveal.split(':')
          const r = await apiPost(`/api/leads/${leadId}/protected/reveal`, { field, member: member ? Number(member) : undefined, reason: v.reason })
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
          if ((v.bank_account_type || '') !== (info.bank_account_type || '')) data.bank_account_type = v.bank_account_type || ''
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
          <Field label="Account type"><select className="inp" name="bank_account_type" defaultValue={info.bank_account_type || ''}><option value="">Not set</option><option value="checking">Checking</option><option value="savings">Savings</option></select></Field>
          <Field label="Account number"><input className="inp mono" type="password" name="bank_account" autoComplete="off" inputMode="numeric" placeholder={info.bank.on_file ? info.bank.masked : ''} /></Field>
          <Note icon="lock">Stored encrypted. Only people allowed to see full details can view them, and every view is logged.</Note>
        </Modal>
      )}
      {dialog?.pay && (
        <PayModal info={info} onClose={() => setDialog(null)} onSave={async data => { setInfo(await apiPut(`/api/leads/${leadId}/protected`, data)); hide(); toast('Tax payment saved · stored encrypted', 'lock') }} />
      )}
      {dialog?.member && (
        <Modal title={(dialog.member.id ? 'Edit ' : 'Add ') + (dialog.member.kind === 'spouse' ? 'spouse' : 'dependent')} submit="Save" onClose={() => setDialog(null)} onSubmit={async v => {
          const body = { kind: dialog.member.kind, name: v.name.trim(), relation: (v.relation || '').trim(), dob: v.dob || '' }
          if (v.ssn?.trim()) body.ssn = v.ssn.trim()
          if (dialog.member.id) setInfo(await apiPut(`/api/leads/${leadId}/family/${dialog.member.id}`, body))
          else setInfo(await apiPost(`/api/leads/${leadId}/family`, body))
          hide()
          toast('Saved · stored encrypted', 'lock')
        }}>
          <Field label="Full name *"><input className="inp" name="name" autoFocus autoComplete="off" defaultValue={dialog.member.name || ''} /></Field>
          <div className="kv2">
            {dialog.member.kind === 'dependent' && <Field label="Relation"><input className="inp" name="relation" autoComplete="off" placeholder="Son, daughter, parent…" defaultValue={dialog.member.relation || ''} /></Field>}
            <Field label="Date of birth"><input className="inp" type="date" name="dob" max={today()} defaultValue={dialog.member.dob ? String(dialog.member.dob).slice(0, 10) : ''} /></Field>
          </div>
          <Field label="SSN or ITIN (9 digits)"><input className="inp mono" type="password" name="ssn" autoComplete="off" inputMode="numeric" placeholder={dialog.member.ssn?.on_file ? dialog.member.ssn.masked + ' · leave empty to keep' : '123-45-6789'} /></Field>
          <Note icon="lock">Stored encrypted. Every full view is logged.</Note>
        </Modal>
      )}
      {dialog?.dropMember && (
        <Modal title={'Remove ' + dialog.dropMember.name + '?'} submit="Remove" danger onClose={() => setDialog(null)} onSubmit={async () => {
          setInfo(await apiDelete(`/api/leads/${leadId}/family/${dialog.dropMember.id}`))
          hide()
          toast('Removed')
        }}><div className="fg2">Their details are deleted from the database. The removal is saved in the audit log.</div></Modal>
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

// How the client pays the IRS: Direct Pay (they pay themselves) or Auto withdrawal (we put the debit date on the return), with the amount due.
function PayModal({ info, onClose, onSave }) {
  const [method, setMethod] = useState(info.pay.method)
  const [same, setSame] = useState(info.pay.same_account)
  return (
    <Modal title="Tax payment (IRS dues)" submit="Save" onClose={onClose} onSubmit={async v => {
      if (!method) return onSave({ pay_method: '' })
      const data = { pay_method: method, pay_amount: (v.amount || '').trim() }
      if (method === 'auto_withdrawal') {
        if (!v.date) return 'Choose the debit date.'
        data.pay_date = v.date
        data.pay_same_account = same
        if (!same) {
          data.pay_bank_name = (v.bank || '').trim()
          data.pay_account_type = v.type || ''
          if (v.routing?.trim()) data.pay_routing = v.routing.trim()
          if (v.account?.trim()) data.pay_account = v.account.trim()
        }
      }
      return onSave(data)
    }}>
      <Field label="How will the client pay?"><select className="inp" value={method} onChange={e => setMethod(e.target.value)}>
        <option value="">Nothing to pay</option><option value="direct_pay">IRS Direct Pay (the client pays)</option><option value="auto_withdrawal">Auto withdrawal (debit on a date)</option></select></Field>
      {method && <Field label="Amount due to the IRS ($)"><input className="inp mono" name="amount" inputMode="decimal" autoComplete="off" defaultValue={info.pay.amount ?? ''} placeholder="1250.00" /></Field>}
      {method === 'auto_withdrawal' && <>
        <Field label="Debit date *"><input className="inp" type="date" name="date" min={today()} defaultValue={info.pay.date ? String(info.pay.date).slice(0, 10) : ''} /></Field>
        <label className="row" style={{ gap: 8, margin: '6px 0' }}><input type="checkbox" checked={same} onChange={e => setSame(e.target.checked)} /> Debit the same account as the refund</label>
        {!same && <>
          <div className="kv2">
            <Field label="Bank name"><input className="inp" name="bank" autoComplete="off" defaultValue={info.pay.bank_name} /></Field>
            <Field label="Account type"><select className="inp" name="type" defaultValue={info.pay.account_type || ''}><option value="">Not set</option><option value="checking">Checking</option><option value="savings">Savings</option></select></Field>
            <Field label="Routing number (9 digits)"><input className="inp mono" type="password" name="routing" autoComplete="off" inputMode="numeric" /></Field>
            <Field label="Account number"><input className="inp mono" type="password" name="account" autoComplete="off" inputMode="numeric" placeholder={info.pay.on_file ? info.pay.masked + ' · leave empty to keep' : ''} /></Field>
          </div>
        </>}
      </>}
      <Note icon="lock">Account numbers are stored encrypted. Only people allowed to see full details can view them, and every view is logged.</Note>
    </Modal>
  )
}
