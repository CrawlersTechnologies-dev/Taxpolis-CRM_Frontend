import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Field, Modal, Panel, Pill, ago, toast } from '../ui'
import RaiseTicket from './RaiseTicket.jsx'

const ST = { open: ['Open', 'amber'], working: ['In progress', 'blue'], resolved: ['Resolved', 'green'] }
const PR = { Urgent: 'red', High: 'amber' }
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

export function StatusPill({ t }) {
  return t.status === 'open' && !t.owner ? <Pill tone="amber" dot>Open · waiting for {t.team_label}</Pill> : <Pill tone={ST[t.status][1]} dot={t.status !== 'resolved'}>{ST[t.status][0]}</Pill>
}

// One ticket: the thread, who has it, status, and a reply or note.
export function TicketModal({ id, onClose, onChanged, onGo }) {
  const [t, setT] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { apiGet('/api/inhouse/' + id).then(setT, e => setError(e.message)) }, [id])
  if (error) return <Modal title={id} submit="Close" onClose={onClose} onSubmit={onClose}><div className="bad">{error}</div></Modal>
  if (!t) return null
  const w = t.can.work
  const save = async v => {
    const body = {}
    if (v.note?.trim()) body.note = v.note.trim()
    if (w && v.own !== undefined && String(v.own || '') !== String(t.owner?.id || '')) body.owner = v.own ? +v.own : null
    if (v.st && v.st !== t.status) body.status = v.st
    if (!Object.keys(body).length) return 'Nothing changed. Add a note or change the status.'
    if (body.status === 'resolved' && !body.note) return 'Add a note saying how it was resolved.'
    const r = await apiPost('/api/inhouse/' + id, body)
    toast(body.status === 'resolved' ? `${id} resolved · ${r.raised_by} notified` : 'Saved', 'check')
    onChanged?.()
  }
  return (
    <Modal title={`${t.id} · ${t.category}`} wide submit={t.can.note ? 'Save' : 'Close'} onClose={onClose} onSubmit={t.can.note ? save : onClose}>
      <div className="kv" style={{ fontSize: 13 }}>
        <div className="row sb"><span className="muted">Client</span><span>{t.client} · <span className="mono">{t.ref}</span></span></div>
        <div className="row sb"><span className="muted">Raised by</span><span>{t.raised_by} ({t.raised_role}) · {fdt(t.created_at)}</span></div>
        <div className="row sb"><span className="muted">Sent to</span><span>{t.team_label}{t.from_ticket ? ` · from client ticket ${t.from_ticket}` : ''}</span></div>
        <div className="row sb"><span className="muted">Assigned to</span>
          {w && t.status !== 'resolved' && t.team !== 'caller'
            ? <select className="inp" name="own" style={{ height: 30, width: 'auto' }} defaultValue={t.owner?.id || ''}><option value="">Anyone in the team</option>{t.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            : <span>{t.owner ? t.owner.name : 'Anyone in the team'}</span>}</div>
        <div className="row sb"><span className="muted">Priority</span><span>{t.priority} · due {fdt(t.due_at)} {t.overdue && <Pill tone="red">Overdue</Pill>}</span></div>
        <div className="row sb"><span className="muted">Status</span><StatusPill t={t} /></div>
      </div>
      <div style={{ maxHeight: 260, overflow: 'auto', margin: '12px 0', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {t.messages.map((m, i) => <div key={i} style={{ background: 'var(--surface)', borderRadius: 10, padding: '8px 10px', fontSize: 13 }}><b>{m.by}</b><div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div><small className="muted">{fdt(m.at)}</small></div>)}
      </div>
      {t.can.note && <Field label={w ? 'Reply or note' : 'Add a note for ' + t.team_label}><textarea className="inp" name="note" placeholder={w ? 'e.g. Discount applied, invoice resent to the client' : 'e.g. Client called again, still waiting'} /></Field>}
      {w && <Field label="Status"><select className="inp" name="st" defaultValue={t.status === 'open' && !t.owner ? 'working' : t.status}><option value="open">Open</option><option value="working">In progress</option><option value="resolved">Resolved</option></select></Field>}
      {!w && t.can.reopen && <Field label="Status"><select className="inp" name="st" defaultValue="resolved"><option value="resolved">Keep resolved</option><option value="open">Reopen</option></select></Field>}
      <div className="btns" style={{ marginTop: 6 }}>
        {t.can.remind && <button type="button" className="btn sm" onClick={async () => { try { await apiPost(`/api/inhouse/${id}/remind`); toast('Reminder sent'); onChanged?.() } catch (e) { toast(e.message, 'alert') } }}>Remind the team</button>}
        {t.case_id ? <button type="button" className="btn sm ghost" onClick={() => { onClose(); onGo?.('case/' + t.case_id) }}>Open case</button> : <button type="button" className="btn sm ghost" onClick={() => { onClose(); onGo?.('lead/' + t.lead_id) }}>Open lead</button>}
      </div>
    </Modal>
  )
}

export function TicketRows({ rows, onOpen, showTeam }) {
  return rows.map(t => (
    <div key={t.id} className="tk-row" style={{ cursor: 'pointer', display: 'flex', gap: 10, padding: '9px 14px', borderBottom: '1px solid var(--line)', alignItems: 'flex-start' }} onClick={() => onOpen(t.id)}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div><span className="mono muted" style={{ fontSize: 11.5 }}>{t.id}</span> <b>{t.category}</b> · {t.client}{showTeam && <span className="muted"> · to {t.team_label}</span>} {PR[t.priority] && <Pill tone={PR[t.priority]}>{t.priority}</Pill>}</div>
        <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.status === 'resolved' ? `Resolved by ${t.closed_by}` : t.last}</div>
      </div>
      <StatusPill t={t} />
    </div>
  ))
}

// The panel on a case or lead page: in-house tickets about this client (only the ones this person may see).
export function CaseTickets({ kind, refId, onGo }) {
  const [rows, setRows] = useState(null)
  const [open, setOpen] = useState(null)
  const load = useCallback(() => apiGet(`/api/inhouse/for/${kind}/${refId}`).then(r => setRows(r.rows), () => setRows([])), [kind, refId])
  useEffect(() => { load() }, [load])
  if (!rows || !rows.length) return null
  return (
    <>
      <Panel flush title="Internal tickets" right={<span className="muted num">{rows.filter(t => t.status !== 'resolved').length} open</span>}><TicketRows rows={rows} onOpen={setOpen} showTeam /></Panel>
      {open && <TicketModal id={open} onClose={() => setOpen(null)} onChanged={load} onGo={onGo} />}
    </>
  )
}

const FILTERS = [['open', 'Open'], ['unassigned', 'Unassigned'], ['late', 'Overdue'], ['resolved', 'Resolved'], ['all', 'All']]

// Internal tickets: what you asked other teams for, and what was asked of you and your team.
export default function InhouseTickets({ head, onGo, param }) {
  const [view, setView] = useState('all')
  const [filter, setFilter] = useState('open')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(param || null)
  const [raising, setRaising] = useState(false)
  const load = useCallback(() => apiGet(`/api/inhouse?view=${view}&filter=${filter}`).then(setD, setError), [view, filter])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="Internal tickets aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>
  const VIEWS = [['all', 'Everything I can see'], ['mine', 'Assigned to me'], ['raised', 'Raised by me'], ...(d.my_team ? [['team', 'My team']] : [])]
  const note = d.mode === 'all' ? 'You see every internal ticket.' : d.mode === 'team' ? 'You see tickets you raised, tickets raised to you, and everything sent to your team.' : 'You see tickets you raised and tickets raised to you, including ones sent to your team that nobody has picked up yet.'

  return (
    <>
      {head(d.can_raise && <button className="btn pri" onClick={() => setRaising(true)}>Raise ticket</button>)}
      <div className="muted" style={{ fontSize: 12.5, margin: '-4px 0 12px' }}>{note}</div>
      <Kpis items={[{ l: 'Open', v: d.counts.open }, { l: 'Unassigned', v: d.counts.unassigned }, { l: 'Overdue', v: d.counts.late, d: d.counts.late ? 'past their due time' : '' }, { l: 'Resolved', v: d.counts.resolved }]} />
      <div className="filt"><div className="chips">{VIEWS.map(([k, l]) => <button key={k} className={'chip' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{l} <span className="count">{d.views[k]}</span></button>)}</div></div>
      <div className="filt"><div className="chips">{FILTERS.map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>)}</div></div>
      <Panel flush>
        {d.rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>Ticket</th><th>Client</th><th>Raised by</th><th>To</th><th>Assigned to</th><th>Due</th><th>Status</th></tr></thead>
            <tbody>
              {d.rows.map(t => (
                <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => setOpen(t.id)}>
                  <td><span className="mono b" style={{ fontSize: 12.5 }}>{t.id}</span><div style={{ fontSize: 12 }}>{t.category} {PR[t.priority] && <Pill tone={PR[t.priority]}>{t.priority}</Pill>}</div></td>
                  <td><span className="nm">{t.client}</span><div className="mono muted" style={{ fontSize: 11 }}>{t.ref}</div></td>
                  <td>{t.raised_by}<div className="muted" style={{ fontSize: 11.5 }}>{t.raised_role} · {ago(t.created_at)}</div></td>
                  <td>{t.team_label}</td>
                  <td>{t.owner ? t.owner.name : <span className="warn b">Unassigned</span>}</td>
                  <td>{t.status === 'resolved' ? <span className="muted">Done</span> : t.overdue ? <span className="bad b">Overdue</span> : <span className="muted">{fdt(t.due_at)}</span>}</td>
                  <td><StatusPill t={t} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title="Nothing here">Tickets between teams show up here. Use “Raise ticket” to ask another team for something about a client.</Empty>}
      </Panel>
      {open && <TicketModal id={open} onClose={() => setOpen(null)} onChanged={load} onGo={onGo} />}
      {raising && <RaiseTicket meta={d} onClose={() => setRaising(false)} onRaised={() => { setRaising(false); load() }} />}
    </>
  )
}
