import { useState } from 'react'
import { apiPost } from '../api'
import { Field, Modal, Note, toast } from '../ui'

const CHANNELS = [['email', 'Email'], ['whatsapp', 'WhatsApp'], ['sms', 'SMS']]

// Team leads and the Owner: one message to many clients. Each client is checked on their own (consent, channel, do-not-call);
// the ones who can't get it are listed with the reason.
export default function MessageAll({ ids, onClose }) {
  const [channel, setChannel] = useState('email')
  const [result, setResult] = useState(null)
  if (result) {
    return (
      <Modal title="Message all · done" submit="Close" onClose={onClose} onSubmit={onClose}>
        <Note icon="check" tone="ok"><b>{result.sent} sent</b>{result.skipped.length > 0 && <> · {result.skipped.length} skipped</>}</Note>
        {result.skipped.length > 0 && (
          <div style={{ maxHeight: 220, overflow: 'auto', marginTop: 8, fontSize: 12.5 }}>
            {result.skipped.map(s => <div key={s.lead_id} style={{ padding: '3px 0' }}><span className="mono">{s.lead_id}</span> {s.name} · <span className="muted">{s.reason}</span></div>)}
          </div>
        )}
      </Modal>
    )
  }
  return (
    <Modal title={`Message ${ids.length} client${ids.length === 1 ? '' : 's'}`} submit="Send to all" onClose={onClose} onSubmit={async v => {
      if (!v.body.trim()) return 'Write a message.'
      if (channel === 'email' && !v.subject.trim()) return 'Add a subject.'
      const r = await apiPost('/api/conversations/bulk', { lead_ids: ids, channel, subject: v.subject.trim(), body: v.body.trim() })
      setResult(r)
      toast(`${r.sent} sent` + (r.skipped.length ? ` · ${r.skipped.length} skipped` : ''), r.skipped.length ? 'alert' : 'check')
      return false
    }}>
      <Field label="Channel"><select className="inp" value={channel} onChange={e => setChannel(e.target.value)}>{CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      {channel === 'email' && <Field label="Subject"><input className="inp" name="subject" placeholder="e.g. Your {{first_name}} tax return" /></Field>}
      <Field label="Message"><textarea className="inp" name="body" placeholder="Hi {{first_name}}, …" /></Field>
      <div className="muted" style={{ fontSize: 12 }}>You can use {'{{first_name}}'}, {'{{full_name}}'}, {'{{agent_name}}'}, {'{{sender_name}}'} and {'{{tax_year}}'}. Clients without consent or without that channel are skipped, and never SSNs or account numbers.</div>
    </Modal>
  )
}
