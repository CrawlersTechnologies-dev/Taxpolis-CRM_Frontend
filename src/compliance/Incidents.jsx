import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable } from '../parts'
import { Empty, Field, Icon, Modal, toast } from '../ui'

const RETENTION = [['Tax returns', '7 years', 'Logged'], ['Consent forms', '7 years', 'Logged'], ['Call recordings', '24 months', 'Logged'], ['Chat archive', '3 years', 'Logged']]
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// Incidents: complaints, suspicious access and corrective actions, with an owner and a status.
export default function Incidents({ head, me }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [adding, setAdding] = useState(false)
  const load = useCallback(() => apiGet('/api/compliance/incidents').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load incidents">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const setStatus = async (id, status) => {
    try { await apiPost(`/api/compliance/incidents/${id}/status`, { status }); toast('Incident updated'); load() } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Log incident</button>)}
      <DataTable rows={data.incidents} empty="No incidents" cols={[
        { h: 'ID', cell: i => <span className="mono muted">{i.id}</span> },
        { h: 'Category', cell: i => <><span className="nm">{i.category}</span>{i.notes && <div className="muted" style={{ fontSize: 11.5 }}>{i.notes}</div>}</> },
        { h: 'Owner', cell: i => i.owner?.name || '—' },
        { h: 'Opened', cell: i => <>{fdate(i.at)}<div className="muted" style={{ fontSize: 11.5 }}>by {i.opened_by}</div></> },
        { h: 'Status', cell: i => <select className="inp" aria-label="Status" style={{ height: 30, width: 'auto' }} value={i.status} onChange={e => setStatus(i.id, e.target.value)}>{data.statuses.map(s => <option key={s}>{s}</option>)}</select> },
      ]} />
      <div style={{ height: 16 }} />
      <DataTable dense title="Records retention" rows={RETENTION.map(r => ({ id: r[0], r }))} cols={[
        { h: 'Record', cell: x => x.r[0] }, { h: 'Retention', cell: x => <span className="b">{x.r[1]}</span> }, { h: 'Access', cell: x => <span className="muted">{x.r[2]}</span> },
      ]} />
      {adding && (
        <Modal title="Log incident" submit="Log incident" onClose={() => setAdding(false)} onSubmit={async v => {
          await apiPost('/api/compliance/incidents', { category: v.c, notes: v.d.trim(), owner_id: Number(v.o) })
          toast('Incident logged')
          load()
        }}>
          <Field label="Category"><select className="inp" name="c">{data.categories.map(o => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Details"><textarea className="inp" name="d" /></Field>
          <Field label="Owner"><select className="inp" name="o" defaultValue={me?.profile_id}>{data.owners.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        </Modal>
      )}
    </>
  )
}
