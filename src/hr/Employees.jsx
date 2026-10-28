import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPatch, apiPost } from '../api'
import { DataTable, Kpis } from '../demo/parts'
import { Avatar, Empty, Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

const STATUS_TONE = { Active: 'green', Probation: 'blue', 'Notice period': 'amber' }
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN')
const fdate = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
const ftime = t => (t ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '—')
const hm = m => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`
const ROLE = { caller: 'Calling agent', process: 'Document process', cpa: 'CPA', billing: 'Billing', support: 'Support', compliance: 'Compliance', hr: 'HR' }

// Add (pick a staff member who has no record yet) or edit an employee.
function EmpModal({ meta, emp, onClose, onSaved }) {
  const editing = !!emp
  return (
    <Modal title={editing ? 'Edit ' + emp.name : 'Set up employee'} submit={editing ? 'Save' : 'Set up employee'} onClose={onClose} onSubmit={async v => {
      if (!(+v.gross > 0)) return 'Enter the monthly gross.'
      if (v.last4 && !/^\d{4}$/.test(v.last4)) return 'Bank last 4 digits must be 4 numbers.'
      const body = { designation: v.designation, status: v.status, join_date: v.join, gross: +v.gross, bank_name: v.bank.trim(), bank_last4: v.last4, shift_start: v.shift || null }
      if (editing) {
        await apiPatch('/api/hr/employees/' + emp.id, body)
        toast('Saved', 'user')
        onSaved(emp.id)
      } else {
        if (!v.person) return 'Choose a team member.'
        const r = await apiPost('/api/hr/employees', { ...body, profile_id: +v.person })
        toast('Employee set up', 'user')
        onSaved(r.id)
      }
    }}>
      {!editing && (
        <Field label="Team member *"><select className="inp" name="person">{meta.not_set_up.map(p => <option key={p.id} value={p.id}>{p.name} · {ROLE[p.role] || p.role}</option>)}</select></Field>
      )}
      <div className="kv2">
        <Field label="Designation"><select className="inp" name="designation" defaultValue={emp?.designation}>{meta.designations.map(d => <option key={d}>{d}</option>)}</select></Field>
        <Field label="Monthly gross (₹) *"><input className="inp num" type="number" name="gross" defaultValue={emp?.gross || ''} /></Field>
      </div>
      <div className="kv2">
        <Field label="Joining date"><input className="inp" type="date" name="join" defaultValue={emp?.join_date || new Date().toISOString().slice(0, 10)} /></Field>
        <Field label="Status"><select className="inp" name="status" defaultValue={emp?.status || 'Probation'}>{meta.statuses.map(s => <option key={s}>{s}</option>)}</select></Field>
      </div>
      <div className="kv2">
        <Field label="Shift start (India time)"><input className="inp" type="time" name="shift" defaultValue={emp?.shift_start || ''} /></Field>
        <Field label="Bank name"><input className="inp" name="bank" defaultValue={emp?.bank_name || ''} /></Field>
      </div>
      <Field label="Bank account, last 4 digits"><input className="inp" name="last4" maxLength={4} defaultValue={emp?.bank_last4 || ''} /></Field>
      <div className="muted" style={{ fontSize: 12 }}>The salary is stored encrypted. The full bank account number is not kept here.</div>
    </Modal>
  )
}

// Employees: everyone on the team with their break use this month.
export default function Employees({ head, onGo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const load = useCallback(() => apiGet('/api/hr/employees').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load employees">{error.message}</Empty></>
  const actions = data && <button className="btn pri" disabled={!data.not_set_up.length} onClick={() => setAdding(true)}><Icon name="plus" />Set up employee</button>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const text = q.toLowerCase()
  const rows = data.employees.filter(e => !text || `${e.name} ${e.designation} ${e.id}`.toLowerCase().includes(text))

  return (
    <>
      {head(actions)}
      {data.not_set_up.length > 0 && <Note>{data.not_set_up.length} team member{data.not_set_up.length === 1 ? ' has' : 's have'} no employee record yet: {data.not_set_up.slice(0, 4).map(p => p.name).join(', ')}{data.not_set_up.length > 4 ? '…' : ''}. Staff are added in Admin → Team accounts first.</Note>}
      <div className="filt"><div className="search-in" style={{ maxWidth: 360 }}><Icon name="search" /><input placeholder="Search name, ID or designation" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div></div>
      <DataTable rows={rows} empty="No employees" onRow={e => onGo('employee/' + e.id)} cols={[
        { h: 'Employee', cell: e => <span className="row gap4" style={{ flexWrap: 'nowrap' }}><Avatar name={e.name} small /><span><span className="nm">{e.name}</span><div className="muted mono" style={{ fontSize: 11 }}>{e.id} · {e.designation}</div></span></span> },
        { h: 'Joined', cell: e => fdate(e.join_date) },
        { h: 'Status', cell: e => <Pill tone={STATUS_TONE[e.status]}>{e.status}</Pill> },
        { h: 'Break (month)', cell: e => <span className={e.break.beyond ? 'bad b' : e.break.over ? 'warn' : 'muted'}>{e.break.over}/{e.break.allow} min</span> },
      ]} />
      {adding && <EmpModal meta={data} onClose={() => setAdding(false)} onSaved={id => { load(); onGo('employee/' + id) }} />}
    </>
  )
}

// One employee: details, this month's attendance and break use. (Payslips, advances and letters arrive in the next HR steps.)
export function EmployeeProfile({ head, onGo, id }) {
  const [e, setE] = useState(null)
  const [error, setError] = useState(null)
  const [meta, setMeta] = useState(null)
  const [editing, setEditing] = useState(false)
  const load = useCallback(() => apiGet('/api/hr/employees/' + id).then(setE, setError), [id])
  useEffect(() => { load() }, [load])
  useEffect(() => { apiGet('/api/hr/employees').then(setMeta, () => {}) }, [])

  const back = <button className="btn ghost" onClick={() => onGo('hremp')}>← Employees</button>
  if (error) return <>{head(back, 'Employee')}<Empty title="Employee not found">{error.message}</Empty></>
  if (!e) return <>{head(back, 'Employee')}<div className="skel" style={{ height: 300 }} /></>
  const b = e.break_full

  return (
    <>
      {head(<>{back}<button className="btn" onClick={() => setEditing(true)}>Edit</button></>, e.name)}
      <div className="panel" style={{ marginBottom: 16 }}><div className="panel-b">
        <div className="hr-card">
          <div className="hr-av">{e.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row" style={{ gap: 8 }}><b style={{ fontSize: 18 }}>{e.name}</b><Pill tone={STATUS_TONE[e.status]}>{e.status}</Pill></div>
            <div className="hr-meta"><span>ID <b className="mono">{e.id}</b></span><span><b>{e.designation}</b></span><span>Joined <b>{fdate(e.join_date)}</b></span><span>Gross <b>{inr(e.gross)}/month</b></span>
              <span>Bank <b>{e.bank_name || '—'}{e.bank_last4 ? ' ····' + e.bank_last4 : ''}</b></span>{e.shift_start && <span>Shift starts <b>{e.shift_start} IST</b></span>}<span>{e.email}</span></div>
          </div>
        </div>
      </div></div>
      <Kpis items={[{ l: 'Present this month', v: e.present_days + ' days', d: `${e.late_days} late` },
        { l: 'Extra break used', v: `${b.over} / ${b.allow} min`, d: b.beyond ? (b.lop ? b.lop + ' day LOP' : inr(b.penalty) + ' deduction') : b.left + ' min left' },
        { l: 'Break penalty', v: e.penalty ? inr(e.penalty) : '—', d: 'applied to the payslip' }]} />
      <Note>Payslips, advances, letters and appraisals for each person are added in the next HR steps.</Note>
      <DataTable dense title="Recent days" rows={e.recent.map(r => ({ ...r, id: r.date }))} empty="No attendance yet" cols={[
        { h: 'Date', cell: r => fdate(r.date) },
        { h: 'In', cell: r => <>{ftime(r.in)}{r.late > 0 && <> <Pill tone="red">{r.late}m late</Pill></>}</> },
        { h: 'Out', cell: r => (r.out ? <>{ftime(r.out)}{r.auto_closed && <> <Pill tone="amber">auto-closed</Pill></>}</> : <Pill tone="green" dot>Working</Pill>) },
        { h: 'Break', cell: r => <span className="num">{r.break} min</span> },
        { h: 'Worked', cell: r => <span className="num">{hm(r.worked)}</span> },
      ]} />
      {editing && meta && <EmpModal meta={meta} emp={e} onClose={() => setEditing(false)} onSaved={() => { load() }} />}
    </>
  )
}
