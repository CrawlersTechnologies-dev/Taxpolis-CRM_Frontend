import { Field } from '../ui'

// The prototype's leadForm(): the fields for adding or editing a lead.
export function LeadFields({ meta, lead = {}, showAlt = true }) {
  return (
    <>
      <div className="kv2">
        <Field label="Full name *"><input className="inp" name="name" defaultValue={lead.name || ''} placeholder="e.g. Rohan Mehta" /></Field>
        <Field label="Mobile *"><input className="inp" name="phone" defaultValue={lead.phone || ''} placeholder="+1 (214) 555-0142" /></Field>
      </div>
      <div className="kv2">
        <Field label="Email"><input className="inp" name="email" type="email" defaultValue={lead.email || ''} placeholder="name@example.com" /></Field>
        <Field label="Visa / status">
          <select className="inp" name="visa" defaultValue={lead.visa || 'H1B'}>{meta.visas.map(v => <option key={v}>{v}</option>)}</select>
        </Field>
      </div>
      {showAlt && (
        <div className="kv2">
          <Field label="Alternate mobile"><input className="inp" name="alt_phone" inputMode="tel" defaultValue={/[•]|^Hidden$/.test(lead.alt_phone || '') ? '' : lead.alt_phone || ''} placeholder="+91 98450 11223" /></Field>
          <Field label="Alternate email"><input className="inp" name="alt_email" type="email" defaultValue={lead.alt_email || ''} placeholder="name@example.com" /></Field>
        </div>
      )}
      <div className="kv2">
        <Field label="US state">
          <select className="inp" name="state" defaultValue={lead.state || 'Texas'}>{meta.states.map(s => <option key={s}>{s}</option>)}</select>
        </Field>
        {meta.sources.length > 0 && (
          <Field label="Source">
            <select className="inp" name="source" defaultValue={lead.source?.prefix || 'WI'}>
              {meta.sources.map(s => <option key={s.prefix} value={s.prefix}>{s.name}</option>)}
            </select>
          </Field>
        )}
      </div>
      <Field label="Remarks">
        <textarea className="inp" name="notes" defaultValue={lead.notes || ''} placeholder="e.g. NRE accounts, rental in India, side business" />
      </Field>
    </>
  )
}

// The alternate fields, only when the form showed them (a hidden current number is left as it is unless a new one is typed).
export const altPart = (v, lead = {}) => ({
  ...(v.alt_phone !== undefined && (v.alt_phone.trim() || !/[•]|^Hidden$/.test(lead.alt_phone || '')) ? { alt_phone: v.alt_phone.trim() } : {}),
  ...(v.alt_email !== undefined ? { alt_email: v.alt_email.trim() } : {}),
})

// Same checks as the prototype, before anything is sent.
export function checkLead(v) {
  if (!v.name.trim()) return 'Enter the lead’s name.'
  if (v.phone.replace(/\D/g, '').length < 10) return 'Enter a 10-digit mobile number.'
  if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) return 'Enter a valid email address.'
  if (v.alt_phone && v.alt_phone.replace(/\D/g, '').length < 10) return 'Enter an alternate number with at least 10 digits.'
  if (v.alt_email && !/^\S+@\S+\.\S+$/.test(v.alt_email)) return 'Enter a valid alternate email address.'
  return null
}
