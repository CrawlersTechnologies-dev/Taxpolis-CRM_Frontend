import { useCallback, useEffect, useState } from 'react'
import { apiDownload, apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../parts'
import { Avatar, Dropdown, Empty, Icon, Pill, toast } from '../ui'

const ftime = t => (t ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '')
const dur = m => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`)
const ago = (t, now) => {
  const m = Math.max(0, Math.round((new Date(now) - new Date(t)) / 60000))
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)}h ${m % 60}m ago`
}
// state: what the person is doing right now. working = online or late.
const ST = { online: ['Working', 'green'], late: ['Working · late', 'red'], break: ['On break', 'amber'], idle: ['Away (idle)', 'amber'], out: ['Clocked out', 'blue'], absent: ['Absent', 'red'], leave: ['On leave', 'blue'], notin: ['Not in yet', ''] }
const TABS = [['all', 'Everyone'], ['working', 'Working'], ['break', 'On break'], ['idle', 'Away (idle)'], ['out', 'Clocked out'], ['notin', 'Not in'], ['absent', 'Absent'], ['leave', 'On leave']]
const inTab = (r, tab) => tab === 'all' || (tab === 'working' ? ['online', 'late'].includes(r.state) : r.state === tab)

// Team live board for the Owner and HR: who is working, on a break, away, clocked out or not in. Refreshes every 30 seconds.
export default function LiveBoard({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [tab, setTab] = useState('all')
  const [months, setMonths] = useState([]) // the months the reports can cover
  const [month, setMonth] = useState('')
  const [todo, setTodo] = useState([]) // what needs approving
  const load = useCallback(() => apiGet('/api/hr/live').then(setD, setError), [])
  useEffect(() => {
    apiGet('/api/hr/payroll').then(p => { setMonths(p.months); setMonth(p.months[1]?.key || p.months[0]?.key || '') }, () => {})
    apiGet('/api/hr/overview').then(o => setTodo((o.todo || []).filter(t => ['leave', 'shifts', 'hradv'].includes(t.go))), () => {})
  }, [])
  useEffect(() => { load(); const id = setInterval(load, 30000); return () => clearInterval(id) }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load the live board">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const c = d.counts
  const report = (name, pdf) => apiDownload(`/api/hr/reports/${name}?month=${month}${pdf ? '&as=pdf' : ''}`, `taxpolis_${name}_${month}.${pdf ? 'pdf' : 'xlsx'}`)
    .then(() => toast(`taxpolis_${name}_${month}.${pdf ? 'pdf' : 'xlsx'} ready`, 'down'), e => toast(e.message, 'alert'))
  const actions = <>
    <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Report month" value={month} onChange={e => setMonth(e.target.value)}>{months.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}</select>
    <Dropdown id="ddPayExport" button={({ toggle }) => <button className="btn" disabled={!month} onClick={toggle}><Icon name="down" />Payroll export</button>}>
      <div className="menu right">
        <button onClick={() => report('payable-days')}><Icon name="file" />Payable days (Excel)</button>
        <button onClick={() => report('payable-days', true)}><Icon name="file" />Payable days (PDF)</button>
        <button onClick={() => report('overtime')}><Icon name="clock" />Overtime report</button>
        <div className="sep" />
        <button onClick={() => report('payroll')}><Icon name="file" />Payroll sheet (Excel)</button>
      </div>
    </Dropdown>
    <button className="btn pri" onClick={() => onGo(todo[0]?.go || 'leave')}>Approvals ({todo.length})</button>
  </>
  const count = k => (k === 'all' ? d.total : k === 'working' ? c.working : k === 'break' ? c.on_break : c[k])
  const rows = d.rows.filter(r => inTab(r, tab))
  return (
    <>
      {head(actions)}
      <Kpis items={[{ l: 'Online', v: c.working, d: 'of ' + d.total }, { l: 'On break', v: c.on_break, d: c.idle ? c.idle + ' away (idle)' : '' }, { l: 'Late', v: c.late, d: 'this shift', t: c.late ? 'down' : 'n' },
        { l: 'Absent / leave', v: (c.absent || 0) + (c.leave || 0), d: `${c.absent || 0} absent · ${c.leave || 0} on leave` }]} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '4px 0 12px' }} role="tablist" aria-label="Filter by status">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{label} <span className="muted">{count(k)}</span></button>
        ))}
      </div>
      <DataTable rows={rows} empty={tab === 'all' ? 'No employees yet' : 'Nobody in this group right now'} cols={[
        { h: 'Employee', cell: r => <span className="row gap4" style={{ flexWrap: 'nowrap' }}><Avatar name={r.name} small /><span className="nm">{r.name}</span></span> },
        { h: 'Team', cell: r => <>{r.team}{r.designation && <div className="muted" style={{ fontSize: 11.5 }}>{r.designation}</div>}</> },
        { h: 'Status', cell: r => (
          <>
            <Pill tone={ST[r.state][1]} dot>{ST[r.state][0]}</Pill>
            {r.state === 'break' && <div className="muted" style={{ fontSize: 12 }}>{r.break_kind || 'Break'} since {ftime(r.break_since)}</div>}
            {r.state === 'idle' && <div className="muted" style={{ fontSize: 12 }}>No activity since {ftime(r.last_seen)} ({ago(r.last_seen, d.at)})</div>}
            {r.state === 'out' && <div className="muted" style={{ fontSize: 12 }}>Clocked out at {ftime(r.clock_out)}</div>}
          </>
        ) },
        { h: 'Clock-in', cell: r => (r.clock_in ? ftime(r.clock_in) : <span className="muted">—</span>) },
        { h: 'Last active', cell: r => (r.last_seen && ['online', 'late', 'break', 'idle'].includes(r.state) ? ago(r.last_seen, d.at) : <span className="muted">—</span>) },
        { h: 'Worked today', cell: r => (r.clock_in ? <span className="num">{dur(r.worked_minutes)}</span> : <span className="muted">—</span>) },
        { h: 'Break today', cell: r => <span className="num">{dur(r.break_minutes)}</span> },
        { h: 'Activity', cell: r => (r.activity ? r.activity : <span className="muted">—</span>) },
        { h: '', r: true, cell: r => (['absent', 'notin'].includes(r.state)
          ? <button className="btn xs soft" onClick={() => apiPost('/api/hr/live/nudge', { profile: r.profile_id }).then(() => toast('Reminder sent to ' + r.name, 'check'), e => toast(e.message, 'alert'))}>Nudge</button> : null) },
      ]} />
    </>
  )
}
