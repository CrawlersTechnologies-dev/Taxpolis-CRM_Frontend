import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'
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
    <Modal title={`${t.id} · ${t.category}`} wide portal submit={t.can.note ? 'Save' : 'Close'} onClose={onClose} onSubmit={t.can.note ? save : onClose}>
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
      {t.case_details && <Panel title="Case documents and filing" flush>
        <div className="kv" style={{ padding: '8px 14px', fontSize: 12.5 }}>
          <div className="row sb"><span className="muted">Case stage</span><span>{t.case_details.status}</span></div>
          <div className="row sb"><span className="muted">File / tax year</span><span>{t.case_details.file_no} · {t.case_details.tax_year}</span></div>
          <div className="row sb"><span className="muted">Return</span><span>{t.case_details.return_type} · {t.case_details.return_kind}{t.case_details.extension_filed ? ' · extension filed' : ''}</span></div>
          <div className="row sb"><span className="muted">File types</span><span>{t.case_details.file_types.length ? t.case_details.file_types.join(', ') : 'Not set'}</span></div>
          <div className="row sb"><span className="muted">Refund status</span><span>{t.case_details.refund_status || 'Not set'}</span></div>
        </div>
        <div style={{ padding: '4px 14px 12px' }}>
          <b style={{ fontSize: 12 }}>Documents · {t.case_details.documents.length}</b>
          {t.case_details.documents.length ? <div className="tw" style={{ marginTop: 6 }}><table className="t dense">
            <thead><tr><th>Document</th><th>Status</th><th>Received</th><th>Remarks</th></tr></thead>
            <tbody>{t.case_details.documents.map((doc, i) => <tr key={i}>
              <td>{doc.name}{doc.optional && <span className="muted"> · optional</span>}</td>
              <td>{doc.status}</td>
              <td>{doc.uploaded_at ? `${fdt(doc.uploaded_at)}${doc.via ? ` · ${doc.via}` : ''}` : '—'}</td>
              <td style={{ whiteSpace: 'normal' }}>{doc.remark || '—'}</td>
            </tr>)}</tbody>
          </table></div> : <div className="muted" style={{ marginTop: 4 }}>No documents are listed on this case.</div>}
        </div>
        <div style={{ padding: '0 14px 12px' }}>
          <b style={{ fontSize: 12 }}>Filing</b>
          {t.case_details.filing ? <div className="kv" style={{ marginTop: 6, fontSize: 12.5 }}>
            <div className="row sb"><span className="muted">Filed</span><span>{fdt(t.case_details.filing.filed_at)} · {t.case_details.filing.method}{t.case_details.filing.filed_by ? ` by ${t.case_details.filing.filed_by}` : ''}</span></div>
            {t.case_details.filing.irs_visible ? <>
              <div className="row sb"><span className="muted">Federal IRS</span><span>{t.case_details.filing.federal_status} · updated {fdt(t.case_details.filing.federal_updated_at)}</span></div>
              <div className="row sb"><span className="muted">State IRS</span><span>{t.case_details.filing.state_status ? `${t.case_details.filing.state_status} · updated ${fdt(t.case_details.filing.state_updated_at)}` : 'Not applicable'}</span></div>
              <div className="row sb"><span className="muted">Client informed</span><span>{t.case_details.filing.client_informed.length ? t.case_details.filing.client_informed.map(x => `${fdt(x.at)}${x.by ? ` · ${x.by}` : ''}${x.emailed ? ' · emailed' : ''}`).join('; ') : 'Not recorded'}</span></div>
            </> : <div className="muted">IRS tracking details are hidden for your role.</div>}
          </div> : <div className="muted" style={{ marginTop: 4 }}>Return not filed yet.</div>}
        </div>
      </Panel>}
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

const FILTERS = [['open', 'Open'], ['notstarted', 'Not started yet'], ['late', 'Overdue'], ['resolved', 'Closed'], ['all', 'All tickets']]
const HOUR = 3600000, DAY = 86400000
const within = ms => { const a = Math.abs(ms); return a < HOUR ? Math.max(1, Math.round(a / 60000)) + 'm' : a < DAY ? Math.round(a / HOUR) + 'h' : Math.round(a / DAY) + 'd' }
// How urgent a ticket is: overdue, due soon (under 3 hours or Urgent) or on time.
const urgency = t => {
  if (t.status === 'resolved') return { c: 'ok', l: 'Completed' }
  const d = Date.parse(t.due_at) - Date.now()
  if (d < 0) return { c: 'late', l: 'Overdue ' + within(d) }
  return { c: d < 3 * HOUR || t.priority === 'Urgent' ? 'soon' : 'ok', l: 'Due in ' + within(d) }
}
const rowStatus = t => (t.status === 'resolved' ? <Pill tone="green">Closed</Pill> : t.status === 'working' ? <Pill tone="blue">In progress</Pill> : t.owner ? <Pill tone="amber">Open</Pill> : <Pill tone="red">Not picked up</Pill>)

// My in-house tickets: what other teams asked you for, and what you asked other teams. Most urgent first.
export default function InhouseTickets({ head, me, onGo, param }) {
  const [view, setView] = useState('all')
  const [filter, setFilter] = useState('open')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [open, setOpen] = useState(param || null)
  const [raising, setRaising] = useState(false)
  const load = useCallback(() => apiGet(`/api/inhouse?view=${view}&filter=${filter}`).then(setD, setError), [view, filter])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="In-house tickets aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>
  const c = d.counts
  const act = (id, path, body, msg) => e => { e.stopPropagation(); apiPost(path, body).then(() => { toast(msg, 'check'); load() }, err => toast(err.message, 'alert')) }
  const buttons = t => {
    const mine = t.raised_by_me
    const out = [<button key="o" className="btn xs ghost" onClick={e => { e.stopPropagation(); setOpen(t.id) }}>Open</button>]
    if (t.status === 'resolved') { if (mine || t.work) out.push(<button key="r" className="btn xs ghost" onClick={act(t.id, '/api/inhouse/' + t.id, { status: 'open' }, 'Reopened')}>Reopen</button>); return out }
    if (t.work && !t.owner && me?.profile_id) out.push(<button key="t" className="btn xs" onClick={act(t.id, '/api/inhouse/' + t.id, { owner: me.profile_id }, 'It’s yours · ' + t.id)}>Take it</button>)
    else if (t.work && t.status === 'open') out.push(<button key="s" className="btn xs" onClick={act(t.id, '/api/inhouse/' + t.id, { status: 'working' }, 'Started · ' + t.raised_by + ' can see it')}>Start</button>)
    if (!t.work && mine) out.push(<button key="m" className="btn xs" onClick={act(t.id, `/api/inhouse/${t.id}/remind`, {}, 'Reminder sent')}><Icon name="bolt" />Remind</button>)
    if (t.work) out.push(<button key="d" className="btn xs pri" onClick={e => { e.stopPropagation(); setOpen(t.id) }}><Icon name="check" />Resolve</button>)
    return out
  }
  const totalNote = view === 'raised' ? 'raised by you' : view === 'mine' ? 'assigned to you' : d.mode === 'all' ? 'all teams' : 'for you and by you'

  return (
    <>
      {head(d.can_raise && <button className="btn pri" onClick={() => setRaising(true)}><Icon name="plus" />Raise ticket</button>)}
      <div className="muted" style={{ fontSize: 12.5, margin: '-4px 0 12px' }}>{d.mode === 'all' ? 'You see every in-house ticket.' : d.mode === 'team' ? 'You see tickets you raised, tickets raised to you, and everything sent to your team.' : 'You see only tickets you raised and tickets raised to you, including ones sent to your team that nobody has picked up yet.'}{me?.role === 'owner' && <> <a className="lnk" onClick={() => onGo('roles')}>Change who sees what</a></>}</div>
      <Kpis items={[{ l: 'Total tickets', v: c.all, d: totalNote }, { l: 'Open', v: c.open, d: `${c.notstarted} not started yet` },
        { l: 'Overdue', v: c.late, d: 'past the due time', t: c.late ? 'down' : 'n' }, { l: 'Closed', v: c.resolved, d: 'resolved' }]} />
      <div className="filt">
        <div className="chips">{FILTERS.map(([k, l]) => <button key={k} className={'chip' + (filter === k ? ' on' : '') + (k === 'late' && c.late ? ' red' : '')} onClick={() => setFilter(k)}>{l} <span className="count">{c[k]}</span></button>)}</div>
        <div className="chips">{[['all', d.mode === 'all' ? 'Everyone' : d.mode === 'team' ? 'Mine and my team' : 'Raised by me or to me'], ['mine', 'Assigned to me'], ['raised', 'Raised by me']].map(([k, l]) => <button key={k} className={'chip' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{l} <span className="count">{d.views[k]}</span></button>)}</div>
      </div>
      <Panel flush title="In-house tickets · requests between teams" sub="Most urgent first; overdue rows are highlighted. Support tickets you raised are worked by Support in Ticket leads; follow them here.">
        {d.rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>Client</th><th>Request</th><th>Raised by</th><th>Sent to</th><th>Assigned</th><th>Due</th><th>Status</th><th /></tr></thead>
            <tbody>
              {d.rows.map(t => {
                const u = urgency(t)
                return (
                  <tr key={t.id} className={t.status !== 'resolved' && t.overdue ? 'lb-me' : ''} style={{ cursor: 'pointer' }} onClick={() => setOpen(t.id)}>
                    <td><span className="nm">{t.client || '—'}</span><div className="mono muted" style={{ fontSize: 11 }}>{t.ref}</div></td>
                    <td><b>{t.category}</b> <span className="mono muted" style={{ fontSize: 11 }}>{t.id}</span> {PR[t.priority] && <Pill tone={PR[t.priority]}>{t.priority}</Pill>}
                      <div className="muted" style={{ fontSize: 12, maxWidth: 280, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.first}</div>
                      {t.replies > 0 && <div className="muted" style={{ fontSize: 11, maxWidth: 280, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>↳ {t.last_by ? t.last_by + ': ' : ''}{t.last}</div>}</td>
                    <td>{t.raised_by}{t.raised_by_me && <span className="muted"> (you)</span>}<div className="muted" style={{ fontSize: 11.5 }}>{t.raised_role} · {ago(t.created_at)}</div></td>
                    <td>{t.team_label}</td>
                    <td>{t.owner ? <>{t.owner.name}{t.mine && <span className="muted"> (you)</span>}</> : <span className="warn b">Unassigned</span>}</td>
                    <td><span className={'mt-u ' + u.c}>{u.l}</span></td>
                    <td>{rowStatus(t)}</td>
                    <td className="r"><span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>{buttons(t)}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        ) : <Empty title={filter === 'open' ? 'No open in-house tickets' : 'Nothing here'}>{view === 'raised' ? 'Tickets you raise from a case or lead (Raise ticket) show here.' : 'Tickets other teams raise for you show here.'}</Empty>}
      </Panel>
      {open && <TicketModal id={open} onClose={() => setOpen(null)} onChanged={load} onGo={onGo} />}
      {raising && <RaiseTicket meta={d} onClose={() => setRaising(false)} onRaised={() => { setRaising(false); load() }} />}
    </>
  )
}
