import { useState } from 'react'
import { LEAVE_QUOTA, leaveUsed } from '../demo/hr'
import { DataTable } from '../demo/parts'
import { Empty, Field, Note, Panel, Pill, toast } from '../ui'
import { dateInput, useHr } from './shared'

const fmt = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const range = l => (fmt(l.from) === fmt(l.to) ? fmt(l.from) : `${fmt(l.from)} → ${fmt(l.to)}`)
const TONE = { approved: 'green', rejected: 'red', pending: 'amber' }
const isPeak = ts => [2, 3].includes(new Date(ts).getMonth()) // March and April

// Leave (demo data): request leave, see balances, and approve team requests.
export default function Leave({ head, me }) {
  const hr = useHr(me)
  const [f, setF] = useState({ type: 'Casual', from: dateInput(Date.now() + 7 * 86400000), to: dateInput(Date.now() + 7 * 86400000), half: false })
  const mgr = ['hr', 'owner'].includes(me.role)
  const mine = hr.leaves.filter(l => l.uid === hr.by)
  const pending = hr.leaves.filter(l => l.status === 'pending')
  const peak = isPeak(new Date(f.from).getTime())

  const submit = e => {
    e.preventDefault()
    if (f.to < f.from) return toast('End date is before the start date', 'alert')
    const from = new Date(f.from).getTime(), to = new Date(f.to).getTime()
    const days = f.half ? 0.5 : Math.round((to - from) / 86400000) + 1
    hr.setLeaves(l => [{ id: 'LV-' + (l.length + 1), uid: hr.by, type: f.type, from, to, days, half: f.half, reason: '', status: 'pending', reqAt: Date.now(), peak: isPeak(from) }, ...l])
    toast('Request sent to your manager')
  }
  const decide = (l, ok) => {
    hr.setLeaves(list => list.map(x => (x.id === l.id ? { ...x, status: ok ? 'approved' : 'rejected' } : x)))
    hr.audit(`Leave ${ok ? 'approved' : 'rejected'}`, `${hr.name(l.uid)} · ${range(l)}`)
    toast(ok ? 'Approved · balance updated' : 'Request rejected')
  }
  return (
    <>
      {head()}
      <div className="grid g12">
        <Panel title="Request leave">
          <form className="kv" onSubmit={submit}>
            <Field label="Leave type"><select className="inp" value={f.type} onChange={e => setF({ ...f, type: e.target.value })}>{Object.keys(LEAVE_QUOTA).map(t => <option key={t}>{t}</option>)}</select></Field>
            <div className="kv2">
              <Field label="From"><input className="inp" type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value, to: f.to < e.target.value ? e.target.value : f.to })} /></Field>
              <Field label="To"><input className="inp" type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} /></Field>
            </div>
            <label className="cb"><input type="checkbox" className="chk" checked={f.half} onChange={e => setF({ ...f, half: e.target.checked })} /> Half-day</label>
            {peak ? <Note icon="alert" tone="bad">Peak season: leave is limited to one person per team per day. Your manager may suggest other dates.</Note>
              : <Note icon="check" tone="ok">No clash: 2 of 9 teammates off that day.</Note>}
            <button className="btn pri" type="submit">Submit request</button>
          </form>
        </Panel>
        <div className="stack">
          <DataTable dense title="My balances" rows={Object.entries(LEAVE_QUOTA).map(([k, q]) => ({ id: k, k, q, u: leaveUsed(hr.leaves, hr.by, k) }))} cols={[
            { h: 'Type', cell: r => r.k }, { h: 'Quota', r: true, cell: r => <span className="num">{r.q}</span> },
            { h: 'Used', r: true, cell: r => <span className="num">{r.u}</span> }, { h: 'Left', r: true, cell: r => <span className="num b">{r.q - r.u}</span> }]} />
          <DataTable title="My requests" rows={mine} empty="No requests yet" cols={[
            { h: 'Type', cell: l => l.type + (l.half ? ' · half' : '') }, { h: 'Dates', cell: range },
            { h: 'Status', cell: l => <Pill tone={TONE[l.status]}>{l.status}</Pill> }]} />
        </div>
      </div>
      {mgr && (
        <div style={{ marginTop: 16 }}>
          {pending.length ? <DataTable title="Pending approvals" rows={pending} cols={[
            { h: 'Employee', cell: l => <span className="nm">{hr.name(l.uid)}</span> }, { h: 'Type', cell: l => l.type + (l.half ? ' · half' : '') }, { h: 'Dates', cell: range },
            { h: 'Team clash', cell: l => (l.peak || isPeak(l.from) ? <Pill tone="red">Peak-season block</Pill> : <Pill tone="green">No clash</Pill>) },
            { h: '', r: true, cell: l => <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs pri" onClick={() => decide(l, true)}>Approve</button><button className="btn xs" onClick={() => decide(l, false)}>Reject</button></span> }]} />
            : <Panel title="Pending approvals"><Empty title="Nothing to approve" /></Panel>}
        </div>
      )}
    </>
  )
}
