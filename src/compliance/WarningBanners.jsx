import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Field, Icon, Modal, toast } from '../ui'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// On the home page: warnings and notices addressed to the signed-in person, with an Acknowledge button.
export default function WarningBanners() {
  const [mine, setMine] = useState([])
  const [open, setOpen] = useState(null)
  const load = useCallback(() => apiGet('/api/compliance/warnings/mine').then(setMine, () => setMine([])), [])
  useEffect(() => { load() }, [load])
  if (!mine.length) return null
  return (
    <>
      {mine.map(w => (
        <div className="cm-banner" key={w.id}>
          <Icon name="shield" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="b">{w.severity === 'Notice' ? 'Compliance notice' : 'Compliance ' + w.severity.toLowerCase()} · {w.category}</div>
            <div style={{ fontSize: 13, marginTop: 2 }}>{w.reason}</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>From {w.by} · {fdt(w.at)}</div>
          </div>
          <button className="btn sm pri" onClick={() => setOpen(w)}>Acknowledge</button>
        </div>
      ))}
      {open && (
        <Modal title={'Acknowledge ' + (open.severity === 'Notice' ? 'notice' : 'warning')} submit="I acknowledge" onClose={() => setOpen(null)} onSubmit={async v => {
          await apiPost(`/api/compliance/warnings/${open.id}/ack`, { reply: v.r.trim() })
          toast('Acknowledged', 'check')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13, marginBottom: 6 }}>{open.reason}</div>
          <Field label="Your response (optional)"><textarea className="inp" name="r" placeholder="e.g. Understood. I have called the client back." /></Field>
        </Modal>
      )}
    </>
  )
}
