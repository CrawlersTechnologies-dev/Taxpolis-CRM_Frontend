import { useEffect, useState } from 'react'
import { apiGet, apiPut } from '../api'
import { Field, Modal, toast } from '../ui'

// A hidden or cut-short number (for a team that may not see it) can't be edited as text.
const shownNumber = v => (v && !/[•]|^Hidden$/.test(v) ? v : '')

// Alternate mobile and email: another number or address the client gave us. Changing them needs the Roles-screen switch; the server decides.
export function AltContactModal({ lead, onClose, onSaved }) {
  const masked = lead.alt_phone && !shownNumber(lead.alt_phone)
  return (
    <Modal title={'Alternate contact · ' + lead.name} submit="Save" onClose={onClose} onSubmit={async v => {
      const body = {}
      if (!masked || v.p.trim()) body.alt_phone = v.p.trim() // a hidden current number is only replaced if you type a new one
      body.alt_email = v.e.trim()
      if (body.alt_phone && body.alt_phone.replace(/\D/g, '').length < 10) return 'Enter an alternate number with at least 10 digits.'
      if (body.alt_email && !/^\S+@\S+\.\S+$/.test(body.alt_email)) return 'Enter a valid alternate email address.'
      const r = await apiPut(`/api/leads/${lead.lead_id}/alt-contact`, body)
      toast('Alternate contact saved', 'check')
      onSaved(r)
    }}>
      <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>Another number or email the client gave you. Duplicates are checked against every lead.</div>
      <Field label="Alternate mobile"><input className="inp" name="p" inputMode="tel" defaultValue={shownNumber(lead.alt_phone)} placeholder={masked ? 'A number is saved (hidden). Type a new one to replace it.' : '+91 98450 11223'} /></Field>
      <Field label="Alternate email"><input className="inp" name="e" type="email" defaultValue={lead.alt_email || ''} placeholder="name@example.com" /></Field>
      <div className="muted" style={{ fontSize: 12 }}>Leave a box empty to remove it.</div>
    </Modal>
  )
}

// On the case page: the two alternate rows, with Add / Edit when this person may change them (asked of the server).
export function CaseAlt({ k, noLeads }) { // noLeads: this role cannot open leads (a CPA), so there is nothing to ask the server
  const [alt, setAlt] = useState({ alt_phone: k.altPhone || '', alt_email: k.altEmail || '' })
  const [can, setCan] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => { setAlt({ alt_phone: k.altPhone || '', alt_email: k.altEmail || '' }) }, [k.altPhone, k.altEmail])
  useEffect(() => { if (noLeads) { setCan(false); return } apiGet(`/api/leads/${k.leadId}/alt-contact`).then(r => setCan(!!r.can_edit), () => setCan(false)) }, [k.leadId, noLeads])
  const link = can && <> <a className="lnk" style={{ fontSize: 12 }} onClick={() => setOpen(true)}>{alt.alt_phone || alt.alt_email ? 'Edit' : 'Add'}</a></>
  if (!alt.alt_phone && !alt.alt_email && !can) return null
  return (
    <>
      <div className="row sb"><span className="muted">Alt mobile</span><span><span className="mono nocopy" style={{ fontSize: 12 }}>{alt.alt_phone || '—'}</span>{link}</span></div>
      <div className="row sb"><span className="muted">Alt email</span><span className="nocopy" style={{ fontSize: 12 }}>{alt.alt_email || '—'}</span></div>
      {open && <AltContactModal lead={{ lead_id: k.leadId, name: k.clientName, ...alt }} onClose={() => setOpen(false)} onSaved={r => setAlt({ alt_phone: r.alt_phone, alt_email: r.alt_email })} />}
    </>
  )
}
