import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../api'
import { DataTable, Kpis } from '../demo/parts'
import { Avatar, Empty, Pill } from '../ui'

const ftime = t => (t ? new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '')
const ST = { online: ['Online', 'green'], break: ['On break', 'amber'], late: ['Late', 'red'], absent: ['Absent', 'red'], off: ['Not in', ''] }

// Team live board: who is online, on break, late or absent right now. Refreshes every 30 seconds.
export default function LiveBoard({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/live').then(setD, setError), [])
  useEffect(() => { load(); const id = setInterval(load, 30000); return () => clearInterval(id) }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load the live board">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const c = d.counts
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Online', v: c.online + c.late, d: 'of ' + d.total }, { l: 'On break', v: c.break }, { l: 'Late', v: c.late, d: 'this shift' }, { l: 'Absent', v: c.absent, d: 'shift started, not clocked in' }]} />
      <DataTable rows={d.rows} empty="No employees yet" cols={[
        { h: 'Employee', cell: r => <span className="row gap4" style={{ flexWrap: 'nowrap' }}><Avatar name={r.name} small /><span className="nm">{r.name}</span></span> },
        { h: 'Role', cell: r => r.designation },
        { h: 'Status', cell: r => <Pill tone={ST[r.status][1]} dot>{ST[r.status][0]}</Pill> },
        { h: 'Clock-in', cell: r => (r.clock_in ? ftime(r.clock_in) : <span className="muted">—</span>) },
        { h: 'Break today', cell: r => <span className="num">{r.break_minutes}m</span> },
      ]} />
    </>
  )
}
