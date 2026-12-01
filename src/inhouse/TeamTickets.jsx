import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Kpis } from '../parts'
import { Empty, Panel, Pill, ago } from '../ui'
import { StatusPill, TicketModal } from './InhouseTickets.jsx'

const PR = { Urgent: 'red', High: 'amber' }
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const WEEK = 7 * 86400000

// Billing / Process / CPA → Internal tickets: the requests other teams raised for this team, from a case or a lead.
export default function TeamTickets({ head, me, onGo, screen }) {
  const team = screen.replace('itk_', '')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('open')
  const [open, setOpen] = useState(null)
  const load = useCallback(() => apiGet(`/api/inhouse?view=team&team=${team}&filter=all`).then(setD, setError), [team])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="Internal tickets aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>
  const rows = d.rows
  const isOpen = t => t.status !== 'resolved'
  const F = {
    open: isOpen, mine: t => isOpen(t) && t.mine, unassigned: t => isOpen(t) && !t.owner, late: t => isOpen(t) && t.overdue,
    resolved: t => !isOpen(t), all: () => true,
  }
  const recent = rows.filter(t => !isOpen(t) && t.closed_at && Date.now() - Date.parse(t.closed_at) < WEEK).length
  const n = k => rows.filter(F[k]).length
  const shown = rows.filter(F[filter])
  const CHIPS = [['open', 'Open'], ['mine', 'Assigned to me'], ['unassigned', 'Unassigned'], ['late', 'Overdue'], ['resolved', 'Resolved'], ['all', 'All']]
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Open', v: n('open') }, { l: 'Assigned to me', v: n('mine') }, { l: 'Unassigned', v: n('unassigned') },
        { l: 'Overdue', v: n('late'), d: n('late') ? 'past their due time' : '', t: n('late') ? 'down' : 'n' }, { l: 'Resolved · 7 days', v: recent }]} />
      <div className="filt"><div className="chips">{CHIPS.map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '') + (k === 'late' && n('late') ? ' red' : '')} onClick={() => setFilter(k)}>{l} <span className="count">{n(k)}</span></button>)}</div></div>
      <Panel flush>
        {shown.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>Ticket</th><th>Client</th><th>Raised by</th><th>Assigned to</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>
              {shown.map(t => (
                <tr key={t.id} className={isOpen(t) && t.overdue ? 'lb-me' : ''} style={{ cursor: 'pointer' }} onClick={() => setOpen(t.id)}>
                  <td><span className="mono b" style={{ fontSize: 12.5 }}>{t.id}</span><div style={{ fontSize: 12 }}>{t.category} {PR[t.priority] && <Pill tone={PR[t.priority]}>{t.priority}</Pill>}</div></td>
                  <td><span className="nm">{t.client}</span><div className="mono muted" style={{ fontSize: 11 }}>{t.ref}</div></td>
                  <td>{t.raised_by}<div className="muted" style={{ fontSize: 11.5 }}>{t.raised_role} · {ago(t.created_at)}</div></td>
                  <td>{t.owner ? t.owner.name : <span className="warn b">Unassigned</span>}</td>
                  <td>{!isOpen(t) ? <span className="muted">Done</span> : t.overdue ? <span className="bad b">Overdue</span> : <span className="muted">{fdt(t.due_at)}</span>}</td>
                  <td><StatusPill t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title="Nothing here">Requests other teams raise for {team === 'cpa' ? 'the CPA' : 'the ' + team} team show up here.</Empty>}
      </Panel>
      {open && <TicketModal id={open} onClose={() => setOpen(null)} onChanged={load} onGo={onGo} />}
    </>
  )
}
