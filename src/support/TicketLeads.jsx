import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'

const digits = p => (p || '').replace(/\D/g, '')
const telHref = p => 'tel:' + (digits(p).length === 10 ? '+1' : '+') + digits(p)
const canDial = p => digits(p).length >= 10 // a hidden number has too few digits

export function useQueue() {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const load = useCallback(() => apiGet('/api/tickets/dialer').then(setD, setError), [])
  useEffect(() => { load() }, [load])
  return { d, error, load }
}

// Log the outcome of a call to the client about a ticket. If the issue is sorted, Support resolves it next, with a note the client sees.
export function LogCall({ t, outcomes, onClose, onSaved, onResolve }) {
  return (
    <Modal title={'Log the call · ' + t.client} submit="Save call" onClose={onClose} onSubmit={async v => {
      await apiPost(`/api/tickets/${t.id}/call`, { outcome: v.out, notes: v.notes.trim(), duration: Math.round(+v.mins * 60) || 0 })
      toast('Call saved', 'phone')
      onSaved()
      if (v.res) onResolve(t)
    }}>
      <Field label="How did it go?"><select className="inp" name="out" defaultValue={outcomes[0]}>{outcomes.map(o => <option key={o}>{o}</option>)}</select></Field>
      <Field label="Minutes on the call (optional)"><input className="inp" type="number" min="0" step="1" name="mins" /></Field>
      <Field label="Notes"><textarea className="inp" name="notes" placeholder="What did you tell the client?" /></Field>
      <label><input type="checkbox" name="res" /> The client's issue is sorted: resolve the ticket next</label>
      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Never write an SSN or account number in the notes.</div>
    </Modal>
  )
}

// Resolve a ticket with a note: the client sees the note in their portal, the case history keeps it, and whoever raised it is told.
export function Resolve({ t, channels, onClose, onSaved }) {
  return (
    <Modal title={`Resolve ${t.id} · ${t.client}`} submit="Mark resolved" onClose={onClose} onSubmit={async v => {
      if (v.note.trim().length < 5) return 'Write what you did for the client.'
      await apiPost(`/api/tickets/${t.id}/resolve`, { channel: v.ch, note: v.note.trim() })
      toast(t.id + ' resolved · the client can see it in the portal', 'check')
      onSaved()
    }}>
      {t.text && <div className="muted" style={{ fontSize: 13, marginBottom: 8 }}>{t.text}</div>}
      <Field label="How did you reach the client?"><select className="inp" name="ch" defaultValue={channels[0]}>{channels.map(o => <option key={o}>{o}</option>)}</select></Field>
      <Field label="Resolution (the client sees this) *"><textarea className="inp" name="note" maxLength={500} style={{ minHeight: 80 }} placeholder="e.g. Resent the signing email. You can also sign from the portal under My case." /></Field>
      <div className="muted" style={{ fontSize: 12 }}>Never write an SSN or account number here.</div>
    </Modal>
  )
}

const Local = ({ t }) => <span className="muted" style={{ fontSize: 12 }}>{t.state} · their time {t.local.time} {t.local.zone}{!t.local.ok && <> · <b className="bad">outside calling hours</b></>}</span>

const CallBtn = ({ t, cls = 'btn xs', label = 'Call' }) => canDial(t.phone) && t.consent
  ? <a className={cls} href={telHref(t.phone)} title={'Call ' + t.client}><Icon name="phone" style={{ width: 13, height: 13 }} />{label}</a>
  : <button className={cls} disabled title={t.consent ? 'This number is hidden for your team' : 'Do not call'}><Icon name="phone" style={{ width: 13, height: 13 }} />{label}</button>

const FILTERS = [['open', 'Open', r => r.status === 'open'], ['fresh', 'Not contacted yet', r => r.fresh], ['closed', 'Closed', r => r.status === 'closed'], ['all', 'All tickets', () => true]]

const status = r => r.status === 'closed' ? <Pill tone="green">Resolved</Pill> : r.replied ? <Pill tone="blue">Replied</Pill>
  : r.priority === 'Urgent' ? <Pill tone="red">Urgent</Pill> : <Pill tone="amber">Open</Pill>

// Support's Ticket leads: every client with a ticket (raised by the client, an agent, Billing or a CPA), open ones first.
export function TicketLeads({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [f, setF] = useState('open')
  const [mine, setMine] = useState(false)
  const [logging, setLogging] = useState(null)
  const [resolving, setResolving] = useState(null)
  const load = useCallback(() => apiGet('/api/tickets/leads').then(setD, setError), [])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="Ticket leads aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>
  const all = d.rows.filter(r => !mine || r.owner_id === d.me)
  const rows = all.filter(FILTERS.find(x => x[0] === f)[2])
  const k = d.kpis
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Total tickets', v: k.total, d: 'raised by clients, agents, Billing' }, { l: 'Open', v: k.open, d: k.not_contacted + ' not contacted yet', t: k.not_contacted ? 'down' : 'n' },
        { l: 'Closed', v: k.closed, d: 'resolved' }, { l: 'Clients with dues', v: k.dues, d: 'IRS or state, to help pay', onClick: () => onGo('irsdues'), title: 'Open IRS dues' }]} />
      <div className="filt" style={{ justifyContent: 'space-between' }}>
        <div className="chips">{FILTERS.map(([key, l, test]) => <button key={key} className={'chip' + (f === key ? ' on' : '')} onClick={() => setF(key)}>{l} <span className="count">{all.filter(test).length}</span></button>)}</div>
        <div className="chips">{[[false, 'Everyone'], [true, 'Assigned to me']].map(([v, l]) => <button key={l} className={'chip' + (mine === v ? ' on' : '')} onClick={() => setMine(v)}>{l}</button>)}</div>
      </div>
      <Panel title="Ticket leads · clients and their issues" flush>
        {rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>Client</th><th>Request</th><th>Raised by</th><th>Assigned</th><th>Status</th><th className="r" /></tr></thead>
            <tbody>
              {rows.map(t => (
                <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => onGo('ticket/' + t.id)}>
                  <td><span className="nm">{t.client}</span>
                    <div className="muted" style={{ fontSize: 11.5 }}><span className="mono">{t.lead_id}</span> · <span className="mono nocopy">{t.phone}</span></div>
                    {t.email && <div className="muted nocopy" style={{ fontSize: 11.5 }}>{t.email}</div>}
                    {t.status === 'open' && <Local t={t} />}</td>
                  <td><b style={{ fontSize: 13 }}>{t.category}</b> <span className="mono muted" style={{ fontSize: 11 }}>{t.id}</span>
                    <div className="muted" style={{ fontSize: 12, maxWidth: 300, whiteSpace: 'normal' }}>{t.text.slice(0, 110)}</div>
                    {t.resolution && <div className="tk-res" style={{ maxWidth: 300, whiteSpace: 'normal' }}>{t.resolution.channel} · {t.resolution.note.slice(0, 90)}</div>}
                    {t.status === 'open' && t.called > 0 && <div className="muted" style={{ fontSize: 11 }}>Called {t.called}× · {t.last_call.outcome}</div>}</td>
                  <td>{t.raised_by}<div className="muted" style={{ fontSize: 11.5 }}>{ago(t.created_at)}</div></td>
                  <td>{t.owner || <span className="muted">Unassigned</span>}</td>
                  <td>{status(t)}</td>
                  <td className="r" onClick={e => e.stopPropagation()}>
                    <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      {t.status === 'open' && <><CallBtn t={t} /><button className="btn xs" onClick={() => setLogging(t)}>Log call</button></>}
                      <button className="btn xs soft" onClick={() => onGo('ticket/' + t.id)}>Open</button>
                      {t.status === 'open' && <button className="btn xs pri" onClick={() => setResolving(t)}><Icon name="check" style={{ width: 13, height: 13 }} />Resolve</button>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title="Nothing here">When a client, agent or Billing raises a ticket, the client shows up here.</Empty>}
      </Panel>
      {logging && <LogCall t={logging} outcomes={d.outcomes} onClose={() => setLogging(null)} onSaved={() => { setLogging(null); load() }} onResolve={setResolving} />}
      {resolving && <Resolve t={resolving} channels={d.channels} onClose={() => setResolving(null)} onSaved={() => { setResolving(null); load() }} />}
    </>
  )
}

// Support's Ticket dialer: open tickets one after another, not-contacted and urgent first.
export function TicketDialer({ head, onGo }) {
  const { d, error, load } = useQueue()
  const [sel, setSel] = useState(null)
  const [skipped, setSkipped] = useState([])
  const [logging, setLogging] = useState(null)
  const [resolving, setResolving] = useState(null)
  if (error) return <>{head()}<Empty title="The ticket dialer isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>
  const Q = d.queue
  const t = Q.find(x => x.id === sel) || Q.find(x => !skipped.includes(x.id)) || Q[0]
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Open tickets', v: d.kpis.open }, { l: 'Not contacted', v: d.kpis.not_contacted }, { l: 'Called today', v: d.kpis.called_today }, { l: 'Closed today', v: d.kpis.closed_today }]} />
      {t ? (
        <div className="grid g31" style={{ alignItems: 'start' }}>
          <div className="stack">
            <Panel title={t.client} right={<span className="lid" style={{ fontSize: 12 }}>{t.lead_id}</span>}>
              <div className="row sb" style={{ marginBottom: 12 }}>
                <div><div className="mono nocopy" style={{ fontSize: 15 }}>{t.phone}</div>{t.alt_phone && <div className="mono nocopy muted" style={{ fontSize: 12.5 }}>Alternate {t.alt_phone}</div>}<div><Local t={t} /></div></div>
                {t.priority === 'Urgent' ? <Pill tone="red">Urgent</Pill> : <Pill tone="amber">Open</Pill>}
              </div>
              <Note icon="info"><b>{t.category} · {t.id}</b><br />{t.text}</Note>
              <div className="muted" style={{ fontSize: 12.5, margin: '10px 0' }}>Raised {ago(t.created_at)} · assigned to {t.owner || '—'}{t.called ? ` · called ${t.called}× (last: ${t.last_call.outcome}, ${ago(t.last_call.at)})` : ' · not contacted yet'}</div>
              <div className="btns">
                <CallBtn t={t} cls="btn pri" label="Call now" />
                <button className="btn" onClick={() => setLogging(t)}>Log the call</button>
                <button className="btn" onClick={() => setResolving(t)}><Icon name="check" />Resolve</button>
                <button className="btn soft" onClick={() => onGo('ticket/' + t.id)}>Open ticket</button>
                <button className="btn ghost" onClick={() => { setSkipped(s => [...s, t.id]); setSel(null) }}>Skip →</button>
              </div>
            </Panel>
          </div>
          <div className="stack">
            <Panel title={'Queue · ' + Q.length} flush>
              {Q.map(x => (
                <div key={x.id} className="row sb" style={{ padding: '8px 14px', cursor: 'pointer', fontWeight: x.id === t.id ? 700 : 400, borderBottom: '1px solid var(--line)' }} onClick={() => setSel(x.id)}>
                  <span>{x.client} <span className="mono muted" style={{ fontSize: 11 }}>{x.id}</span><div className="muted" style={{ fontSize: 11.5, fontWeight: 400 }}>{x.category} · {ago(x.created_at)}</div></span>
                  {x.called ? <Pill tone="blue">Called</Pill> : <Pill tone="amber">New</Pill>}
                </div>
              ))}
            </Panel>
          </div>
        </div>
      ) : <Panel><Empty title="No open tickets">Every client ticket is closed. New tickets show up here automatically.</Empty></Panel>}
      {logging && <LogCall t={logging} outcomes={d.outcomes} onClose={() => setLogging(null)} onSaved={() => { setLogging(null); setSkipped(s => [...s, logging.id]); setSel(null); load() }} onResolve={setResolving} />}
      {resolving && <Resolve t={resolving} channels={d.channels} onClose={() => setResolving(null)} onSaved={() => { setResolving(null); setSel(null); load() }} />}
    </>
  )
}
