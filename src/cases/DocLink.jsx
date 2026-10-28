import { useEffect, useRef, useState } from 'react'
import { apiDelete, apiGet, apiPost } from '../api'
import { Icon, Modal, Note, Panel, Pill, toast } from '../ui'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const UPLOAD_STATUSES = ['link_shared', 'resubmission']

// Makes a new link when it opens and shows it once: copy it, or email it to the client. The server keeps only a hash of the secret.
export function DocLinkModal({ caseId, onClose, onMade }) {
  const [made, setMade] = useState(null)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    apiPost(`/api/cases/${caseId}/doc-link`, {}).then(r => { setMade(r); onMade?.(r) }, e => setError(e.message))
  }, [caseId])

  const copy = async () => {
    try { await navigator.clipboard.writeText(made.url); toast('Link copied', 'link') } catch { toast('Select the link and copy it', 'alert') }
  }
  const email = async () => {
    try { const r = await apiPost(`/api/cases/${caseId}/doc-link/email`, { url: made.url }); setSent(true); toast('Link emailed to ' + r.sent_to, 'send') } catch (e) { toast(e.message) }
  }

  return (
    <Modal title="Document link" submit="Done" onClose={onClose} onSubmit={() => {}}>
      {error && <Note icon="alert" tone="bad">{error}</Note>}
      {!made && !error && <div className="skel" style={{ height: 90 }} />}
      {made && (
        <>
          <div className="fg2" style={{ fontSize: 13, marginBottom: 8 }}>Send this secure link to the client. They open it, upload each document, and press Submit. It works until {fdt(made.expires_at)}.</div>
          <input className="inp mono" readOnly aria-label="Document link" value={made.url} onFocus={e => e.target.select()} style={{ fontSize: 12 }} />
          <div className="btns" style={{ marginTop: 10 }}>
            <button type="button" className="btn pri" onClick={copy}><Icon name="link" />Copy link</button>
            {made.client_email ? <button type="button" className="btn" disabled={sent} onClick={email}><Icon name="mail" />{sent ? 'Emailed' : 'Email to ' + made.client_email}</button>
              : <span className="muted" style={{ fontSize: 12.5, alignSelf: 'center' }}>No email on file. Copy the link and send it on WhatsApp.</span>}
          </div>
          <Note icon="lock">You will not be able to see this link again. Making a new one stops this one.</Note>
        </>
      )}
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
  const off = async () => { try { setS({ ...s, ...(await apiDelete(`/api/cases/${k.id}/doc-link`)), can_make: true }); toast('Link turned off') } catch (e) { toast(e.message) } }

  return (
    <>
      <Panel title="Secure upload link" right={state}>
        {s.exists ? (
          <div className="fg2" style={{ fontSize: 13 }}>
            Made {fdt(s.created_at)} · {s.live ? 'works until ' + fdt(s.expires_at) : 'no longer works'}.
            {s.opens > 0 ? ` Opened ${s.opens} time${s.opens === 1 ? '' : 's'}, last ${fdt(s.last_opened_at)}.` : ' Not opened yet.'}
          </div>
        ) : <div className="fg2" style={{ fontSize: 13 }}>The client has no upload link yet. Make one and send it to them.</div>}
        <div className="btns" style={{ marginTop: 10 }}>
          <button className="btn pri sm" onClick={() => setModal(true)}><Icon name="link" />{s.exists ? 'Make a new link' : 'Make link'}</button>
          {s.exists && s.live && <button className="btn sm ghost" onClick={off}>Turn off</button>}
        </div>
      </Panel>
      {modal && <DocLinkModal caseId={k.id} onMade={load} onClose={() => { setModal(false); load() }} />}
    </>
  )
}
