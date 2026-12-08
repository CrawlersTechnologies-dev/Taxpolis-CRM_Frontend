import { useEffect, useRef, useState } from 'react'
import { apiDelete, apiGet, apiPost } from '../api'
import { Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const UPLOAD_STATUSES = ['link_shared', 'resubmission']
export const RETURNS = ['1040', '1040 + State', '1040 + FBAR', '1040 + State + FBAR', '1040 + FBAR + FATCA', 'Business + 1040']
const NO_TAX = ['Texas', 'Florida', 'Washington', 'Nevada', 'Tennessee', 'Wyoming', 'South Dakota', 'Alaska', 'New Hampshire']
const FALLBACK_LIBRARY = ['W-2', 'Passport / visa (I-797)', '1098 mortgage', '1099-INT / 1099-DIV', 'India bank balances (FBAR)', 'India rental income statement', 'Prior-year return', 'Business P&L', '1099-NEC']

// The documents usually needed for this return and what the agent noted about the client (the prototype's docsFor).
export function docsFor(ret, notes = '', fields = null) {
  // With the saved document fields: the ones added to every link, or to this kind of return.
  const a = fields ? fields.filter(f => f.auto === 'all' || (f.auto === 'tags' && f.tags.some(t => new RegExp(t, 'i').test(ret)))).map(f => f.name) : ['W-2', 'Passport / visa (I-797)', 'Prior-year return']
  const has = n => !fields || fields.some(f => f.name === n)
  // ...plus what the agent noted about this client.
  if (/fbar|nre|nro|india|foreign/i.test(ret + ' ' + notes) && has('India bank balances (FBAR)')) a.push('India bank balances (FBAR)')
  if (/rental/i.test(notes) && has('India rental income statement')) a.push('India rental income statement')
  if (/interest|1099/i.test(notes) && has('1099-INT / 1099-DIV')) a.push('1099-INT / 1099-DIV')
  if (/business/i.test(ret + ' ' + notes) && has('Business P&L')) a.push('Business P&L', '1099-NEC')
  return [...new Set(a)]
}
export const suggestedReturn = lead => (/fbar|nre|nro|india/i.test(lead.notes || '') ? '1040 + FBAR' : NO_TAX.includes(lead.state) ? '1040' : '1040 + State')

// Step 1: pick the return type and the documents the client must upload, then make the case and its secure link.
export function GenerateLinkModal({ lead, onClose, onMade }) {
  const ret0 = suggestedReturn(lead)
  const [library, setLibrary] = useState(FALLBACK_LIBRARY)
  const [rules, setRules] = useState(null)
  const [checked, setChecked] = useState(() => new Set(docsFor(ret0, lead.notes)))
  const [added, setAdded] = useState([])
  const [extra, setExtra] = useState('')
  useEffect(() => {
    apiGet('/api/cases/meta').then(m => {
      if (m.doc_library?.length) setLibrary(m.doc_library)
      if (m.doc_fields?.length) { setRules(m.doc_fields); setChecked(new Set(docsFor(ret0, lead.notes, m.doc_fields))) }
    }, () => {})
  }, [])

  const flip = name => setChecked(s => { const n = new Set(s); n.has(name) ? n.delete(name) : n.add(name); return n })
  const add = () => {
    const names = extra.split(',').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean)
    let n = 0
    names.forEach(nm => {
      if (nm.length > 60) return toast('Keep document names under 60 characters', 'alert')
      const known = [...library, ...added].find(x => x.toLowerCase() === nm.toLowerCase())
      if (known) return setChecked(s => new Set(s).add(known))
      setAdded(a => [...a, nm])
      setChecked(s => new Set(s).add(nm))
      n++
    })
    setExtra('')
    if (n) toast(`${n} document${n > 1 ? 's' : ''} added`, 'plus')
  }

  return (
    <Modal title={'Generate document link · ' + lead.name} submit="Generate link" onClose={onClose} onSubmit={async v => {
      const docs = [...library, ...added].filter(d => checked.has(d))
      if (!docs.length) return 'Pick at least one document.'
      const made = await apiPost(`/api/cases/from-lead/${lead.lead_id}`, { return_type: v.ret, docs })
      const link = await apiPost(`/api/cases/${made.id}/doc-link`, {})
      toast('Document link generated', 'link')
      onMade({ caseId: made.id, link })
    }}>
      <Field label="Return type"><select className="inp" name="ret" defaultValue={ret0} onChange={e => setChecked(new Set(docsFor(e.target.value, lead.notes, rules)))}>{RETURNS.map(r => <option key={r}>{r}</option>)}</select></Field>
      <div className="field"><label>Documents the client must upload</label>
        <div className="kv2" style={{ gap: '6px 12px' }}>
          {[...library, ...added].map(d => (
            <label className="cb" key={d}><input type="checkbox" className="chk" checked={checked.has(d)} onChange={() => flip(d)} /> {d}{added.includes(d) && <> <Pill tone="blue">Added</Pill></>}</label>
          ))}
        </div>
      </div>
      <div className="field"><label htmlFor="slAdd">Additional documents <span className="muted" style={{ fontWeight: 500 }}>(optional)</span></label>
        <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
          <input className="inp" id="slAdd" placeholder="e.g. 1099-B brokerage statement, Child care receipts" value={extra} onChange={e => setExtra(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); add() } }} />
          <button type="button" className="btn" onClick={add}><Icon name="plus" />Add</button>
        </div>
        <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Type a document name and press Add or Enter. Separate several with commas.</div>
      </div>
      <Note icon="link">This creates a unique, secure upload link for {lead.name.split(' ')[0]}. You can share it by WhatsApp, email or SMS on the next screen.</Note>
    </Modal>
  )
}

// Step 2: the link, the message, and the buttons to send it. The link is shown only now: the server keeps just a hash of its secret.
export function ShareLinkModal({ caseId, link, replaced, onClose }) {
  const [shares, setShares] = useState(link.shares || [])
  const first = (link.client_name || '').split(' ')[0]
  const message = `Hi ${first}, this is ${link.agent_name} from Taxpolis. Please upload your tax documents securely here: ${link.url}`
  const digits = (link.client_phone || '').replace(/\D/g, '')
  const wa = `https://wa.me/${digits.length === 10 ? '1' : ''}${digits}?text=${encodeURIComponent(message)}`
  const note = async channel => {
    try { const r = await apiPost(`/api/cases/${caseId}/doc-link/shared`, { channel }); setShares(r.shares) } catch (e) { toast(e.message, 'alert') }
  }
  const copy = async () => {
    try { await navigator.clipboard.writeText(link.url); toast('Link copied', 'link'); note('Copy') } catch { toast('Select the link and copy it', 'alert') }
  }
  const email = async () => {
    try { const r = await apiPost(`/api/cases/${caseId}/doc-link/email`, { url: link.url }); setShares(r.shares); toast('Link sent by Email', 'send') } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <Modal title="Share the document link" submit="Done" onClose={onClose} onSubmit={() => {}}>
      <div className="field"><label>Secure upload link for {link.client_name}</label>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <input className="inp mono" readOnly aria-label="Document link" value={link.url} onFocus={e => e.target.select()} style={{ fontSize: 12.5 }} />
          <button type="button" className="btn" onClick={copy}>Copy</button>
        </div>
      </div>
      <div className="field"><label>Message</label><textarea className="inp" readOnly style={{ minHeight: 70 }} value={message} /></div>
      <div className="sub-h">Send to {first}</div>
      <div className="btns">
        {digits.length >= 10 ? <a className="btn" href={wa} target="_blank" rel="noopener noreferrer" onClick={() => note('WhatsApp')}><Icon name="wa" />WhatsApp</a>
          : <button type="button" className="btn" disabled title="This number is hidden for your team"><Icon name="wa" />WhatsApp</button>}
        <button type="button" className="btn" disabled={!link.client_email} title={link.client_email ? '' : 'No email on file'} onClick={email}><Icon name="mail" />Email</button>
        <button type="button" className="btn" disabled title="SMS sending isn’t connected yet"><Icon name="sms" />SMS</button>
      </div>
      <div className="muted" style={{ fontSize: 12 }}>{shares.length ? shares.join(' · ') : 'Not sent yet.'} WhatsApp opens your WhatsApp with the message ready; press send there. SMS arrives when it is connected.</div>
      <div className="hr" style={{ margin: '4px 0' }} />
      <button type="button" className="btn ghost sm" style={{ alignSelf: 'flex-start' }} onClick={() => window.open(link.url, '_blank', 'noopener')}><Icon name="eye" />Preview what {first} sees</button>
      {replaced && <Note icon="lock">The earlier link no longer works. You will not be able to see this link again after closing this window.</Note>}
      {!replaced && <Note icon="lock">You will not be able to see this link again after closing this window. Making a new one stops this one.</Note>}
    </Modal>
  )
}

// "Share link again". The server keeps only a hash of each link, so the earlier link cannot be shown again: sharing again means making a new
// link, and the earlier one stops working. If a live link exists, say so first and let the person choose. With nothing live there is nothing to replace.
export function ReshareLink({ caseId, onClose }) {
  const [link, setLink] = useState(null)
  const [current, setCurrent] = useState(null) // the live link that a new one would stop
  const [error, setError] = useState('')
  const started = useRef(false)
  const make = () => apiPost(`/api/cases/${caseId}/doc-link`, {}).then(setLink, e => setError(e.message))
  useEffect(() => {
    if (started.current) return
    started.current = true
    apiGet(`/api/cases/${caseId}/doc-link`).then(s => { if (s.exists && s.live) setCurrent(s); else make() }, e => setError(e.message))
  }, [caseId])
  if (link) return <ShareLinkModal caseId={caseId} link={link} replaced={!!current} onClose={onClose} />
  if (current && !error) {
    return (
      <Modal title="Make a new upload link?" submit="Make a new link" danger onClose={onClose} onSubmit={async () => { await make(); return false }}>
        <div className="fg2" style={{ fontSize: 13 }}>
          The client already has a live link, made {fdt(current.created_at)}
          {current.opens > 0 ? ` and opened ${current.opens} time${current.opens === 1 ? '' : 's'} (last ${fdt(current.last_opened_at)})` : ' and not opened yet'}.
          {current.shares?.length > 0 && <> It was sent by {current.shares.join(' · ')}.</>}
        </div>
        <Note icon="alert" tone="warn">A link can only be shown once, when it is made, so it cannot be shown again. A <b>new link stops the old one at once</b>: if the client has already opened the old link or is part-way through uploading, they will need the new one.</Note>
        <div className="muted" style={{ fontSize: 12 }}>Only make a new link if you need to send it again, or the client lost the first one. Otherwise close this and ask them to use the link they have.</div>
      </Modal>
    )
  }
  return (
    <Modal title="Share link again" submit="Close" onClose={onClose} onSubmit={() => {}}>
      {error ? <Note icon="alert" tone="bad">{error}</Note> : <div className="skel" style={{ height: 90 }} />}
    </Modal>
  )
}

// On the case page while documents are being collected: the link's state, and buttons to make a new one or turn it off.
export function DocLinkPanel({ k }) {
  const [s, setS] = useState(null)
  const [modal, setModal] = useState(false)
  const load = () => apiGet(`/api/cases/${k.id}/doc-link`).then(setS, () => setS(null))
  useEffect(() => { load() }, [k.id, k.status])

  if (!UPLOAD_STATUSES.includes(k.status) || !s || !s.can_make) return null
  const state = !s.exists ? <Pill tone="amber">No link yet</Pill> : s.live ? <Pill tone="green" dot>Live</Pill> : <Pill tone="red">{s.revoked ? 'Turned off' : 'Expired'}</Pill>
  const off = async () => { try { setS({ ...s, ...(await apiDelete(`/api/cases/${k.id}/doc-link`)), can_make: true }); toast('Link turned off') } catch (e) { toast(e.message, 'alert') } }

  return (
    <>
      <Panel title="Secure upload link" right={state}>
        {s.exists ? (
          <div className="fg2" style={{ fontSize: 13 }}>
            Made {fdt(s.created_at)} · {s.live ? 'works until ' + fdt(s.expires_at) : 'no longer works'}.
            {s.opens > 0 ? ` Opened ${s.opens} time${s.opens === 1 ? '' : 's'}, last ${fdt(s.last_opened_at)}.` : ' Not opened yet.'}
            {s.shares?.length > 0 && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{s.shares.join(' · ')}</div>}
          </div>
        ) : <div className="fg2" style={{ fontSize: 13 }}>The client has no upload link yet. Make one and send it to them.</div>}
        <div className="btns" style={{ marginTop: 10 }}>
          <button className="btn pri sm" onClick={() => setModal(true)}><Icon name="link" />{s.exists ? 'Share link again' : 'Make link'}</button>
          {s.exists && s.live && <button className="btn sm ghost" onClick={off}>Turn off</button>}
        </div>
      </Panel>
      {modal && <ReshareLink caseId={k.id} onClose={() => { setModal(false); load() }} />}
    </>
  )
}
