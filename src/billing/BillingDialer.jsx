import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { localInfo } from '../util'
import { useOutsideHours } from '../leads/OutsideHours.jsx'
import { FilterBar } from '../parts'
import { EstTable } from '../cases/Estimate.jsx'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'

const SETS = [['all', 'All'], ['est', 'Discuss estimate'], ['pay', 'Payment pending'], ['bank', 'Bank details']]
const usd = v => '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const digitsOf = phone => (phone || '').replace(/\D/g, '')
const canDial = phone => digitsOf(phone).length >= 10 // a masked number has too few digits
const telHref = phone => 'tel:' + (digitsOf(phone).length === 10 ? '+1' : '+') + digitsOf(phone)

// Billing → Call list: clients to ring about an estimate, an unpaid invoice or missing bank details.
// Calls are made from Billing's own phone (tap-to-call); the outcome is logged here. Real dialing arrives with a phone system.
export default function BillingDialer({ head, onGo }) {
  const [filter, setFilter] = useState('all')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const hours = useOutsideHours()
  const [sel, setSel] = useState(null)
  const [logging, setLogging] = useState(null)
  const [done, setDone] = useState([])
  const [auto, setAuto] = useState(false) // after saving a call, open the next client's call prompt
  const load = useCallback(() => apiGet('/api/billing/dialer?set=' + filter).then(setD, setError), [filter])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="The call list isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const Q = d.queue
  const k = Q.find(x => x.case_id === sel) || Q.find(x => !done.includes(x.case_id)) || Q[0]
  const li = k && localInfo(k.state)

  return (
    <>
      {head()}
      {hours.modal}
      <FilterBar value={filter} onValue={f => { setFilter(f); setSel(null) }} chips={SETS.map(([f, l]) => [f, l, d.counts[f]])}>
        <label className="row gap4" style={{ fontSize: 12.5 }}><input type="checkbox" checked={auto} onChange={e => setAuto(e.target.checked)} /> Auto-call next: after I save a call, open the next call</label>
      </FilterBar>
      <div className="bd-grid">
        <div className="stack">
          <Panel title={'Queue · ' + Q.length} flush>
            {Q.length ? Q.map((x, i) => (
              <div key={x.case_id} className={'bd-q' + (k && x.case_id === k.case_id ? ' on' : '') + (done.includes(x.case_id) ? ' done' : '')} onClick={() => setSel(x.case_id)}>
                <span className="cm-n">{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="b">{x.name}</div>
                  <div className="muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.why}</div>
                </div>
                {done.includes(x.case_id) && <Pill tone="green">Called</Pill>}
              </div>
            )) : <Empty title="Empty" />}
          </Panel>
          <div className="muted" style={{ fontSize: 12 }}>Clients who haven’t agreed to calls, or are marked Do not call, are never listed.</div>
        </div>
        <div>
          {k ? (
            <Panel title={k.name} right={<span className="mono fno" style={{ fontSize: 12 }}>{k.file_no || k.case_id}</span>}>
              <div className="row sb" style={{ marginBottom: 12 }}>
                <div>
                  <div className="mono nocopy" style={{ fontSize: 15 }}>{k.phone}</div>
                  {k.alt_phone && <div className="mono nocopy muted" style={{ fontSize: 12.5 }}>Alternate {k.alt_phone}</div>}
                  <div style={{ fontSize: 12.5, margin: '2px 0' }}>{k.bank ? <>Bank on file: {k.bank.name || 'account'} <span className="mono">{k.bank.masked}</span></> : <span className="bad">No bank details on file</span>}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{k.state} · their time {li.t} {li.z}{!li.ok && <> · <b className="bad">outside calling hours</b></>}</div>
                </div>
                <Pill tone="blue">{k.status_label}</Pill>
              </div>
              <Note icon="phone" tone="blue"><b>Why call:</b> {k.why}</Note>
              {k.tables?.length > 0 && <div className="est-grid" style={{ marginTop: 12 }}>{k.tables.map((t, i) => <EstTable key={i} t={t} />)}</div>}
              {k.lines.length > 0 && (
                <div style={{ marginTop: 12 }}>
                  <div className="tw"><table className="t dense">
                    <thead><tr><th>{k.tables?.length ? 'Fee' : 'Estimate'}</th><th className="r">Amount</th></tr></thead>
                    <tbody>{k.lines.map(l => <tr key={l.svc}><td>{l.svc}</td><td className="r"><span className="num">{usd(l.amt)}</span></td></tr>)}</tbody>
                  </table></div>
                  <div className="row sb" style={{ marginTop: 10, fontSize: 13 }}><span className="muted">Filing fee</span><b>{usd(k.fee)}</b></div>
                </div>
              )}
              {k.last_call && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>Last call: {k.last_call.outcome} · {ago(k.last_call.at)} · {k.last_call.by}{k.last_call.notes ? ' · ' + k.last_call.notes : ''}</div>}
              <div className="btns" style={{ marginTop: 16 }}>
                {canDial(k.phone) ? <a className="btn pri" {...hours.linkProps(k, telHref(k.phone))}><Icon name="phone" />{canDial(k.alt_phone) ? 'Call main' : 'Call now'}</a> : <button className="btn pri" disabled title="This number is hidden for your team"><Icon name="phone" />Call now</button>}
                {canDial(k.alt_phone) && <a className="btn" {...hours.linkProps(k, telHref(k.alt_phone))}><Icon name="phone" />Call alternate</a>}
                <button className="btn" onClick={() => { setSel(k.case_id); setLogging(k) }}>Log the call</button>
                <button className="btn ghost" onClick={() => setDone(x => [...x, k.case_id])}>Skip</button>
                <button className="btn ghost" onClick={() => onGo('case/' + k.case_id)}>Open case</button>
                {k.lines.length > 0 && <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(k.lines.map(l => `${l.svc}: ${usd(l.amt)}`).join('\n')).then(() => toast('Estimate copied'))}><Icon name="file" />Copy estimate</button>}
              </div>
            </Panel>
          ) : <Panel><Empty title="Queue is empty">No clients to call in this list.</Empty></Panel>}
        </div>
      </div>
      {logging && (
        <Modal title={'Log the call · ' + logging.name} submit="Save call" onClose={() => setLogging(null)} onSubmit={async v => {
          await apiPost('/api/billing/dialer', { case: logging.case_id, outcome: v.out, notes: v.notes.trim(), duration: Math.round(+v.mins * 60) || 0 })
          toast('Call saved', 'phone')
          const next = Q.find(x => x.case_id !== logging.case_id && !done.includes(x.case_id) && canDial(x.phone))
          setDone(x => [...x, logging.case_id])
          setSel(null)
          load()
          if (auto && next) { setSel(next.case_id); window.location.href = telHref(next.phone) }
        }}>
          <Field label="Outcome"><select className="inp" name="out" defaultValue={d.outcomes[0]}>{d.outcomes.map(o => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Minutes on the call (optional)"><input className="inp" type="number" min="0" step="1" name="mins" /></Field>
          <Field label="Notes"><textarea className="inp" name="notes" placeholder="What did you discuss?" /></Field>
          <div className="muted" style={{ fontSize: 12 }}>Bank details themselves go on the client’s lead page (Protected details), never in notes.</div>
        </Modal>
      )}
    </>
  )
}
