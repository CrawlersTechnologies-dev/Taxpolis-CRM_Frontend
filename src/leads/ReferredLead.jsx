import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Field, Modal, toast } from '../ui'

const VIA = ['Phone call', 'WhatsApp', 'Email', 'In person']
const VISAS = ['H1B', 'Green card', 'OPT / F-1', 'H4 EAD', 'H4 / L2', 'NRI', 'US citizen']

// A client gave a friend's details by phone, WhatsApp or email. The friend is added as a lead and credited to that client.
export default function ReferredLead({ onClose, onAdded }) {
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])
  const [who, setWho] = useState(null)
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return }
    const t = setTimeout(() => apiGet('/api/leads/referrers?q=' + encodeURIComponent(q.trim())).then(r => setFound(r.results), () => setFound([])), 250)
    return () => clearTimeout(t)
  }, [q])

  return (
    <Modal title="Add a referred lead" submit="Add friend" onClose={onClose} onSubmit={async v => {
      if (!who) return 'Choose the client who referred them.'
      if (v.name.trim().length < 2) return 'Enter the friend’s name.'
      if (v.phone.replace(/\D/g, '').length < 10) return 'Enter a mobile number with at least 10 digits.'
      if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) return 'Check the email.'
      const r = await apiPost('/api/leads/referred', { referrer: who.case_id, name: v.name.trim(), phone: v.phone.trim(), email: v.email.trim(), alt_phone: v.alt.trim(), visa: v.visa, via: v.via, notes: v.notes.trim() })
      toast(`${r.name} added${r.owner ? ' · with ' + r.owner : ' · the Owner will assign an agent'}`, 'user')
      onAdded(r)
    }}>
      <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>A client gave you a friend’s details? Add them here. The friend is credited to the client for referral rewards.</div>
      <Field label="Referred by (client) *">
        {who ? (
          <div className="row sb"><span><b>{who.name}</b> <span className="mono muted" style={{ fontSize: 12 }}>{who.code || who.case_id}</span></span><a className="lnk" onClick={() => { setWho(null); setQ('') }}>Change</a></div>
        ) : (
          <>
            <input className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder="Search a client by name, case ID or referral code" />
            {found.map(c => <div key={c.case_id} className="row sb" style={{ padding: '6px 2px', cursor: 'pointer' }} onClick={() => setWho(c)}><span>{c.name} <span className="mono muted" style={{ fontSize: 12 }}>{c.code || c.case_id}</span></span><span className="mono muted nocopy" style={{ fontSize: 12 }}>{c.phone}</span></div>)}
          </>
        )}
      </Field>
      <div className="kv2">
        <Field label="Friend’s name *"><input className="inp" name="name" placeholder="Full name" /></Field>
        <Field label="Mobile *"><input className="inp" name="phone" inputMode="tel" placeholder="+1 (214) 555-0142" /></Field>
      </div>
      <div className="kv2">
        <Field label="Email"><input className="inp" name="email" type="email" placeholder="Optional" /></Field>
        <Field label="Alternate mobile"><input className="inp" name="alt" inputMode="tel" placeholder="Optional" /></Field>
      </div>
      <div className="kv2">
        <Field label="How did you get it? *"><select className="inp" name="via" defaultValue="Phone call">{VIA.map(x => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Visa / status"><select className="inp" name="visa" defaultValue="H1B">{VISAS.map(x => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <Field label="Notes"><input className="inp" name="notes" placeholder="e.g. Friend from work, wants 1040 + FBAR, call after 6 PM" /></Field>
    </Modal>
  )
}
