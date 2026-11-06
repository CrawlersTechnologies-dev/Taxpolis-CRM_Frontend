import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Field, Modal, Note, Panel, Pill, ago, toast } from '../ui'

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

// Log the outcome of a call to the client about a ticket; if the issue is sorted, close the ticket in the same step.
export function LogCall({ t, outcomes, onClose, onSaved }) {
  return (
    <Modal title={'Log the call · ' + t.client} submit="Save call" onClose={onClose} onSubmit={async v => {
      await apiPost(`/api/tickets/${t.id}/call`, { outcome: v.out, notes: v.notes.trim(), duration: Math.round(+v.mins * 60) || 0, resolve: !!v.res })
      toast(v.res ? 'Call saved · ticket closed' : 'Call saved', 'phone')
      onSaved()
    }}>
      <Field label="How did it go?"><select className="inp" name="out" defaultValue={outcomes[0]}>{outcomes.map(o => <option key={o}>{o}</option>)}</select></Field>
      <Field label="Minutes on the call (optional)"><input className="inp" type="number" min="0" step="1" name="mins" /></Field>
      <Field label="Notes"><textarea className="inp" name="notes" placeholder="What did you tell the client?" /></Field>
      <label><input type="checkbox" name="res" /> The issue is sorted: close the ticket now</label>
      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Never write an SSN or account number in the notes.</div>
    </Modal>
  )
}

const Local = ({ t }) => <span className="muted" style={{ fontSize: 12 }}>{t.state} · their time {t.local.time} {t.local.zone}{!t.local.ok && <> · <b className="bad">outside calling hours</b></>}</span>

// Support's Ticket leads: the clients with open tickets, new and urgent first.
export function TicketLeads({ head, onGo }) {
  const { d, error, load } = useQueue()
  const [logging, setLogging] = useState(null)
  if (error) return <>{head()}<Empty title="Ticket leads aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Open tickets', v: d.kpis.open }, { l: 'Not contacted', v: d.kpis.not_contacted }, { l: 'Called today', v: d.kpis.called_today }, { l: 'Closed today', v: d.kpis.closed_today }]} />
      <Panel flush>
        {d.queue.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th>Client</th><th>Ticket</th><th>What they asked</th><th>Phone</th><th>Contact</th><th className="r" /></tr></thead>
            <tbody>
              {d.queue.map(t => (
                <tr key={t.id} style={{ cursor: 'pointer' }} onClick={() => onGo('ticket/' + t.id)}>
                  <td><span className="nm">{t.client}</span><div className="mono muted" style={{ fontSize: 11 }}>{t.lead_id}</div></td>
                  <td><span className="mono b" style={{ fontSize: 12.5 }}>{t.id}</span><div style={{ fontSize: 12 }}>{t.category} {t.priority === 'Urgent' && <Pill tone="red">Urgent</Pill>}</div></td>
                  <td style={{ maxWidth: 280, whiteSpace: 'normal', fontSize: 12.5 }}>{t.text}<div className="muted" style={{ fontSize: 11 }}>{ago(t.created_at)}</div></td>
                  <td><span className="mono nocopy" style={{ fontSize: 12.5 }}>{t.phone}</span><div><Local t={t} /></div></td>
                  <td>{t.called ? <Pill tone="blue">Called {t.called}×</Pill> : <Pill tone="amber">New</Pill>}{t.last_call && <div className="muted" style={{ fontSize: 11 }}>{t.last_call.outcome}</div>}</td>
                  <td className="r" onClick={e => e.stopPropagation()}>
                    <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      {canDial(t.phone) && t.consent ? <a className="btn xs pri" href={telHref(t.phone)}>Call</a> : <button className="btn xs" disabled title={t.consent ? 'This number is hidden for your team' : 'Do not call'}>Call</button>}
                      <button className="btn xs" onClick={() => setLogging(t)}>Log call</button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title="No open tickets">Every client ticket is closed. New tickets show up here automatically.</Empty>}
      </Panel>
      {logging && <LogCall t={logging} outcomes={d.outcomes} onClose={() => setLogging(null)} onSaved={() => { setLogging(null); load() }} />}
    </>
  )
}

// Support's Ticket dialer: open tickets one after another, not-contacted and urgent first.
export function TicketDialer({ head, onGo }) {
  const { d, error, load } = useQueue()
  const [sel, setSel] = useState(null)
  const [skipped, setSkipped] = useState([])
  const [logging, setLogging] = useState(null)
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
            <Panel title={t.client} right={<span className="mono muted" style={{ fontSize: 12 }}>{t.lead_id}</span>}>
              <div className="row sb" style={{ marginBottom: 12 }}>
                <div><div className="mono nocopy" style={{ fontSize: 15 }}>{t.phone}</div>{t.alt_phone && <div className="mono nocopy muted" style={{ fontSize: 12.5 }}>Alternate {t.alt_phone}</div>}<div><Local t={t} /></div></div>
                {t.priority === 'Urgent' ? <Pill tone="red">Urgent</Pill> : <Pill tone="amber">Open</Pill>}
              </div>
              <Note icon="info"><b>{t.category} · {t.id}</b><br />{t.text}</Note>
              <div className="muted" style={{ fontSize: 12.5, margin: '10px 0' }}>Raised {ago(t.created_at)} · assigned to {t.owner || '—'}{t.called ? ` · called ${t.called}× (last: ${t.last_call.outcome}, ${ago(t.last_call.at)})` : ' · not contacted yet'}</div>
              <div className="btns">
                {canDial(t.phone) && t.consent ? <a className="btn pri" href={telHref(t.phone)}>Call now</a> : <button className="btn pri" disabled title={t.consent ? 'This number is hidden for your team' : 'Do not call'}>Call now</button>}
                <button className="btn" onClick={() => setLogging(t)}>Log the call</button>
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
      {logging && <LogCall t={logging} outcomes={d.outcomes} onClose={() => setLogging(null)} onSaved={() => { setLogging(null); setSkipped(s => [...s, logging.id]); setSel(null); load() }} />}
    </>
  )
}
