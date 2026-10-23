import { Field } from '../ui'

// The prototype's leadForm(): the fields for adding or editing a lead.
export function LeadFields({ meta, lead = {} }) {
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
      <div className="kv2">
        <Field label="US state">
          <select className="inp" name="state" defaultValue={lead.state || 'Texas'}>{meta.states.map(s => <option key={s}>{s}</option>)}</select>
        </Field>
        <Field label="Source">
          <select className="inp" name="source" defaultValue={lead.source?.prefix || 'WI'}>
            {meta.sources.map(s => <option key={s.prefix} value={s.prefix}>{s.name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Notes">
        <textarea className="inp" name="notes" defaultValue={lead.notes || ''} placeholder="e.g. NRE accounts, rental in India, side business" />
      </Field>
    </>
  )
}

// Same checks as the prototype, before anything is sent.
export function checkLead(v) {
  if (!v.name.trim()) return 'Enter the lead’s name.'
  if (v.phone.replace(/\D/g, '').length < 10) return 'Enter a 10-digit mobile number.'
  if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) return 'Enter a valid email address.'
  return null
}
