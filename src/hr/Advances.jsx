import { useState } from 'react'
import { ADV_TONE, curM, inr, mLbl, mShift } from '../demo/hr'
import { staffName } from '../demo/cases'
import { DataTable, Kpis } from '../demo/parts'
import { Icon, Pill, toast } from '../ui'
import { AdvModal, fdate, useHr } from './shared'

// Salary advances (demo data): requests, approvals and monthly recovery from salary.
export default function Advances({ head, me }) {
  const hr = useHr(me)
  const [adding, setAdding] = useState(false)
  const A = hr.advances
  const out = A.filter(a => hr.advSt(a) === 'Approved')
  const decide = (a, ok) => {
    hr.setAdvances(l => l.map(x => (x.id === a.id ? { ...x, status: ok ? 'Approved' : 'Rejected', decAt: Date.now(), by: hr.by, paidAt: ok ? Date.now() : undefined, start: ok ? mShift(curM(), 1) : x.start } : x)))
    hr.audit('Salary advance ' + (ok ? 'approved' : 'rejected'), `${hr.name(a.uid)} · ${inr(a.amt)}`)
    toast(ok ? 'Approved · employee notified' : 'Rejected · employee notified', ok ? 'check' : undefined)
  }
  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Record advance</button>)}
      <Kpis items={[{ l: 'New requests', v: A.filter(a => a.status === 'Requested').length }, { l: 'Outstanding', v: inr(out.reduce((s, a) => s + a.amt - hr.recovered(a), 0)), d: `${out.length} active advances` },
        { l: 'Recovered so far', v: inr(A.reduce((s, a) => s + hr.recovered(a), 0)) }, { l: 'Next month recovery', v: inr(hr.staff.reduce((s, u) => s + hr.due(u, mShift(curM(), 1)), 0)), d: mLbl(mShift(curM(), 1)) }]} />
      <DataTable rows={A} empty="No advances" cols={[
        { h: 'ID', cell: a => <span className="mono muted">{a.id}</span> },
        { h: 'Employee', cell: a => <><span className="nm">{hr.name(a.uid)}</span><div className="muted" style={{ fontSize: 11.5 }}>Requested {fdate(a.reqAt)}</div></> },
        { h: 'Amount', cell: a => <b className="num">{inr(a.amt)}</b> },
        { h: 'Reason', cell: a => <span className="fg2" style={{ whiteSpace: 'normal' }}>{a.reason}</span> },
        { h: 'Recovery', cell: a => <>{a.inst} × {inr(Math.round(a.amt / a.inst))}<div className="muted" style={{ fontSize: 11.5 }}>from {mLbl(a.start)}</div></> },
        { h: 'Recovered', cell: a => (a.status === 'Approved' ? <div style={{ minWidth: 110 }}><div className="num" style={{ fontSize: 12.5, marginBottom: 4 }}>{inr(hr.recovered(a))} of {inr(a.amt)}</div><div className="hr-bar"><i style={{ width: hr.recovered(a) / a.amt * 100 + '%' }} /></div></div> : <span className="muted">—</span>) },
        { h: 'Status', cell: a => <><Pill tone={ADV_TONE[hr.advSt(a)]}>{hr.advSt(a)}</Pill>{a.by && a.decAt && <div className="muted" style={{ fontSize: 11 }}>{staffName(a.by)} · {fdate(a.decAt)}</div>}</> },
        { h: '', r: true, cell: a => (a.status === 'Requested' ? <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs pri" onClick={() => decide(a, true)}>Approve</button><button className="btn xs" onClick={() => decide(a, false)}>Reject</button></span> : null) },
      ]} />
      {adding && <AdvModal hr={hr} onClose={() => setAdding(false)} />}
    </>
  )
}
