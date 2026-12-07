import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Pill, toast } from '../ui'

export const inr = n => '₹' + Math.round(n).toLocaleString('en-IN')
export const ADV_TONE = { Requested: 'amber', Approved: 'blue', Rejected: 'red', Closed: 'green' }
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const monthLabel = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

// The form used by HR (record an agreed advance) and by an employee (request one).
export function AdvanceModal({ self, employees, onClose, onDone }) {
  return (
    <Modal title={self ? 'Request salary advance' : 'Record salary advance'} submit={self ? 'Send request' : 'Approve & record'} onClose={onClose} onSubmit={async v => {
      if (!(+v.amt >= 500)) return 'Enter an amount of at least ₹500.'
      if (!v.rs.trim()) return 'Add a reason.'
      await apiPost(self ? '/api/hr/me/advance' : '/api/hr/advances', { amount: +v.amt, reason: v.rs.trim(), installments: +v.inst, ...(self ? {} : { emp_id: v.emp }) })
      toast(self ? 'Request sent to HR' : 'Advance recorded', 'check')
      onDone()
    }}>
      {!self && <Field label="Employee"><select className="inp" name="emp">{employees.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></Field>}
      <div className="kv2">
        <Field label="Amount (₹) *"><input className="inp num" type="number" name="amt" min="500" step="500" placeholder="e.g. 10000" /></Field>
        <Field label="Recover over"><select className="inp" name="inst" defaultValue="2">{[1, 2, 3, 4, 6].map(n => <option key={n} value={n}>{n} month{n > 1 ? 's' : ''}</option>)}</select></Field>
      </div>
      <Field label="Reason *"><input className="inp" name="rs" placeholder="e.g. Medical expense" /></Field>
      <div className="muted" style={{ fontSize: 12 }}>{self ? 'HR reviews your request. Approved advances are deducted from your salary in equal parts, starting next month.' : 'Deducted from salary in equal parts, starting next month.'}</div>
    </Modal>
  )
}

// Salary advances: requests, approvals and monthly recovery from salary.
export default function Advances({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [adding, setAdding] = useState(false)
  const load = useCallback(() => apiGet('/api/hr/advances').then(setD, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load advances">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const k = d.kpis
  const decide = async (a, approve) => {
    try { await apiPost(`/api/hr/advances/${a.id}/decide`, { approve }); toast(approve ? 'Approved · employee notified' : 'Rejected · employee notified'); load() } catch (e) { toast(e.message, 'alert') }
  }
  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Record advance</button>)}
      <Kpis items={[{ l: 'New requests', v: k.requests }, { l: 'Outstanding', v: inr(k.outstanding), d: `${k.active} active advances` },
        { l: 'Recovered so far', v: inr(k.recovered) }, { l: 'Next month recovery', v: inr(k.next_recovery), d: monthLabel(d.next_month) }]} />
      <DataTable rows={d.rows} empty="No advances" cols={[
        { h: 'ID', cell: a => <span className="mono muted">{a.ref}</span> },
        { h: 'Employee', cell: a => <><span className="nm">{a.employee}</span><div className="muted" style={{ fontSize: 11.5 }}>Requested {fdate(a.requested_at)}</div></> },
        { h: 'Amount', cell: a => <b className="num">{inr(a.amount)}</b> },
        { h: 'Reason', cell: a => <span className="fg2" style={{ whiteSpace: 'normal' }}>{a.reason}</span> },
        { h: 'Recovery', cell: a => <>{a.installments} × {inr(a.part)}<div className="muted" style={{ fontSize: 11.5 }}>from {monthLabel(a.start_month)}</div></> },
        { h: 'Recovered', cell: a => (a.status === 'Approved' || a.status === 'Closed' ? <div style={{ minWidth: 110 }}><div className="num" style={{ fontSize: 12.5, marginBottom: 4 }}>{inr(a.recovered)} of {inr(a.amount)}</div><div className="hr-bar"><i style={{ width: a.recovered / a.amount * 100 + '%' }} /></div></div> : <span className="muted">—</span>) },
        { h: 'Status', cell: a => <><Pill tone={ADV_TONE[a.status]}>{a.status}</Pill>{a.decided_by && <div className="muted" style={{ fontSize: 11 }}>{a.decided_by} · {fdate(a.decided_at)}</div>}</> },
        { h: '', r: true, cell: a => (a.status === 'Requested' ? <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs pri" onClick={() => decide(a, true)}>Approve</button><button className="btn xs" onClick={() => decide(a, false)}>Reject</button></span> : null) },
      ]} />
      {adding && <AdvanceModal employees={d.employees} onClose={() => setAdding(false)} onDone={load} />}
    </>
  )
}
