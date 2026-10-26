import { useState } from 'react'
import { staffName } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { Field, Icon, Modal, toast } from '../ui'
import { fdate, useCompliance } from './shared'

const STATUSES = ['Open', 'Investigating', 'Retraining', 'Resolved', 'Closed']
const CATEGORIES = ['Complaint: pricing', 'Complaint: service', 'Suspicious access', 'Data breach (suspected)', 'Corrective action']
const RETENTION = [['Tax returns', '7 years', 'Logged'], ['Consent forms', '7 years', 'Logged'], ['Call recordings', '24 months', 'Logged'], ['Chat archive', '3 years', 'Logged']]

// Incidents (demo data): complaints, suspicious access and corrective actions, with owner and status.
export default function Incidents({ head, me }) {
  const c = useCompliance(me)
  const [adding, setAdding] = useState(false)
  const owners = [['k1', 'Sana R.'], ['o1', 'Upaad']]
  const setStatus = (id, status) => { c.setIncidents(l => l.map(i => (i.id === id ? { ...i, status } : i))); toast('Incident updated') }

  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Log incident</button>)}
      <DataTable rows={c.incidents} empty="No incidents" cols={[
        { h: 'ID', cell: i => <span className="mono muted">{i.id}</span> },
        { h: 'Category', cell: i => <><span className="nm">{i.cat}</span>{i.notes && <div className="muted" style={{ fontSize: 11.5 }}>{i.notes}</div>}</> },
        { h: 'Owner', cell: i => staffName(i.owner) },
        { h: 'Opened', cell: i => fdate(i.opened) },
        { h: 'Status', cell: i => <select className="inp" aria-label="Status" style={{ height: 30, width: 'auto' }} value={i.status} onChange={e => setStatus(i.id, e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select> },
      ]} />
      <div style={{ height: 16 }} />
      <DataTable dense title="Records retention" rows={RETENTION.map(r => ({ id: r[0], r }))} cols={[
        { h: 'Record', cell: x => x.r[0] }, { h: 'Retention', cell: x => <span className="b">{x.r[1]}</span> }, { h: 'Access', cell: x => <span className="muted">{x.r[2]}</span> },
      ]} />
      {adding && (
        <Modal title="Log incident" submit="Log incident" onClose={() => setAdding(false)} onSubmit={v => {
          const id = 'INC-' + (31 + c.incidents.length)
          c.setIncidents(l => [{ id, cat: v.c, owner: v.o, opened: Date.now(), status: 'Open', notes: v.d.trim() }, ...l])
          c.logAudit('Incident logged', `${id} · ${v.c}`, 'alert')
          toast('Incident logged · Owner notified')
        }}>
          <Field label="Category"><select className="inp" name="c">{CATEGORIES.map(o => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Details"><textarea className="inp" name="d" /></Field>
          <Field label="Owner"><select className="inp" name="o" defaultValue="k1">{owners.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        </Modal>
      )}
    </>
  )
}
