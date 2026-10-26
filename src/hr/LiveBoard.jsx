import { useDemo } from '../demo/store'
import { ATT_ST } from '../demo/hr'
import { DataTable, Kpis } from '../demo/parts'
import { Avatar, Pill, toast } from '../ui'
import { useHr } from './shared'

const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const sameDay = t => new Date(t).toDateString() === new Date().toDateString()

// Team live board (demo data): who is online, on break, late, absent or on leave right now.
export default function LiveBoard({ head, me, onGo }) {
  const hr = useHr(me)
  const [leads] = useDemo('leads')
  const [tickets] = useDemo('tickets')
  const ids = Object.keys(hr.live)
  const cnt = s => ids.filter(u => hr.live[u].status === s).length
  const pendingLeave = hr.leaves.filter(l => l.status === 'pending').length
  const activity = u => {
    if (u.startsWith('a')) return leads.flatMap(l => l.calls).filter(c => c.by === u && sameDay(c.t)).length + ' calls today'
    if (u === 's1') return tickets.filter(t => t.owner === u && t.status === 'open').length + ' open tickets'
    return '—'
  }
  const exportMenu = (
    <select className="inp" style={{ width: 'auto' }} aria-label="Payroll export" value="" onChange={e => e.target.value && toast(e.target.value + ' ready', 'file')}>
      <option value="">Payroll export</option><option value="payable_days.xlsx">Payable days (Excel)</option><option value="payable_days.pdf">Payable days (PDF)</option><option value="Overtime report">Overtime report</option>
    </select>
  )
  return (
    <>
      {head(<>{exportMenu}<button className="btn pri" onClick={() => onGo('leave')}>Approvals ({pendingLeave})</button></>)}
      <Kpis items={[{ l: 'Online', v: cnt('online'), d: 'of ' + ids.length }, { l: 'On break', v: cnt('break') }, { l: 'Late', v: cnt('late'), d: 'this shift' }, { l: 'Absent / leave', v: cnt('absent') + cnt('leave') }]} />
      <DataTable rows={ids.map(u => ({ id: u, u, a: hr.live[u] }))} cols={[
        { h: 'Employee', cell: ({ u }) => <span className="row gap4" style={{ flexWrap: 'nowrap' }}><Avatar name={hr.name(u)} small /><span className="nm">{hr.name(u)}</span></span> },
        { h: 'Team', cell: ({ u }) => hr.emps[u].desig },
        { h: 'Status', cell: ({ a }) => <Pill tone={(ATT_ST[a.status] || ATT_ST.off)[1]} dot>{(ATT_ST[a.status] || ATT_ST.off)[0]}</Pill> },
        { h: 'Clock-in', cell: ({ a }) => (a.clockIn ? ftime(a.clockIn) : <span className="muted">—</span>) },
        { h: 'Break', cell: ({ a }) => <span className="num">{a.breakMins || 0}m</span> },
        { h: 'Activity', cell: ({ u }) => <span className="muted">{activity(u)}</span> },
        { h: '', cell: ({ u, a }) => (a.status === 'absent' ? <button className="btn xs soft" onClick={() => toast('Reminder sent to ' + hr.name(u))}>Nudge</button> : null) },
      ]} />
    </>
  )
}
