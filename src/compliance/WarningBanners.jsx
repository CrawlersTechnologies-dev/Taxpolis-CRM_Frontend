import { useState } from 'react'
import { useDemo } from '../demo/store'
import { actor, staffName } from '../demo/cases'
import { Field, Icon, Modal, toast } from '../ui'
import { fdt } from './shared'

// On My work: warnings and notices addressed to the signed-in team member, with an Acknowledge button.
export default function WarningBanners({ me }) {
  const [warnings, setWarnings] = useDemo('warnings')
  const [, setAudit] = useDemo('audit')
  const [open, setOpen] = useState(null)
  if (['owner', 'compliance', 'client'].includes(me.role)) return null
  const mine = warnings.filter(w => w.uid === actor(me) && !w.ack)
  if (!mine.length) return null
  return (
    <>
      {mine.map(w => (
        <div className="cm-banner" key={w.id}>
          <Icon name="shield" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="b">{w.sev === 'Notice' ? 'Compliance notice' : 'Compliance ' + w.sev.toLowerCase()} · {w.cat}</div>
            <div style={{ fontSize: 13, marginTop: 2 }}>{w.reason}</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>From {staffName(w.by)} · {fdt(w.t)}</div>
          </div>
          <button className="btn sm pri" onClick={() => setOpen(w)}>Acknowledge</button>
        </div>
      ))}
      {open && (
        <Modal title={'Acknowledge ' + (open.sev === 'Notice' ? 'notice' : 'warning')} submit="I acknowledge" onClose={() => setOpen(null)} onSubmit={v => {
          setWarnings(l => l.map(x => (x.id === open.id ? { ...x, ack: Date.now(), reply: v.r.trim() } : x)))
          setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: actor(me), ev: `Compliance ${open.sev.toLowerCase()} acknowledged`, rec: open.id, res: 'ok', ip: '103.211.18.40' }, ...a])
          toast('Acknowledged', 'check')
        }}>
          <div className="fg2" style={{ fontSize: 13, marginBottom: 6 }}>{open.reason}</div>
          <Field label="Your response (optional)"><textarea className="inp" name="r" placeholder="e.g. Understood. I have called the client back." /></Field>
        </Modal>
      )}
    </>
  )
}
