import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Field, Modal, Panel, Pill, ago, toast } from '../ui'

const inr = n => '₹' + Math.round(n).toLocaleString('en-IN')
const TONE = { pending: 'amber', approved: 'green', rejected: 'red' }

function IncentiveForm({ d, edit, onClose, onSaved }) {
  const e = edit || {}
  return (
    <Modal title={e.id ? 'Edit incentive' : 'Add incentive'} submit={e.id ? 'Save' : 'Add incentive'} onClose={onClose} onSubmit={async v => {
      if (!(+v.amt > 0)) return 'Enter the amount.'
      if (!v.why.trim()) return 'Add the reason.'
      const body = { employee: v.u, month: v.m, type: v.type, amount: +v.amt, reason: v.why.trim(), auto: !!e.auto || !!e.basis }
      if (e.id) await apiPut('/api/hr/incentives/' + e.id, body)
      else await apiPost('/api/hr/incentives', body)
      toast(d.can_approve && !e.id ? 'Incentive approved · added to ' + d.months.find(m => m.key === v.m)?.label + ' pay' : e.id ? 'Saved' : 'Incentive added · waiting for the Owner’s approval', 'star')
      onSaved()
    }}>
      <div className="kv2">
        <Field label="Employee *"><select className="inp" name="u" defaultValue={e.emp_id || ''}>{d.staff.map(s => <option key={s.emp_id} value={s.emp_id}>{s.name} · {s.role}</option>)}</select></Field>
        <Field label="Month *"><select className="inp" name="m" defaultValue={e.month || d.month}>{d.months.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}</select></Field>
      </div>
      <div className="kv2">
        <Field label="Type *"><select className="inp" name="type" defaultValue={e.type || 'Performance incentive'}>{d.types.map(t => <option key={t}>{t}</option>)}</select></Field>
        <Field label="Amount (₹) *"><input className="inp num" type="number" min="1" step="1" name="amt" defaultValue={e.amount || ''} /></Field>
      </div>
      <Field label="Reason *"><input className="inp" name="why" maxLength={200} defaultValue={e.reason || e.basis || ''} placeholder="e.g. 8 clients converted in October" /></Field>
      <div className="muted" style={{ fontSize: 12 }}>{d.can_approve ? 'As Owner your entries are approved at once.' : 'The Owner approves it before it is added to the pay.'}</div>
    </Modal>
  )
}

// HR → Incentives: rates per team, suggestions from real results, manual incentives, Owner approval, paid with that month's salary.
export default function Incentives({ head }) {
  const [month, setMonth] = useState('')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/incentives' + (month ? '?month=' + month : '')).then(setD, setError), [month])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="Incentives aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const act = async (fn, msg) => { try { await fn(); if (msg) toast(msg, 'check'); load() } catch (e) { toast(e.message, 'alert') } }
  const decide = (r, action) => act(() => apiPost(`/api/hr/incentives/${r.id}/decide`, { action }), action === 'approve' ? 'Approved · added to pay' : 'Rejected')
  const addSuggestion = s => setDialog({ edit: null, pre: { emp_id: s.emp_id, amount: s.amount, basis: s.basis, month: d.month } })
  const rate = (team, key, value) => act(() => apiPut('/api/hr/incentives/rates', { rates: { [team]: { [key]: Math.max(0, +value || 0) } } }), 'Rate saved')
  const label = d.months.find(m => m.key === d.month)?.label

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ edit: null })}>Add incentive</button>)}
      <div className="filt"><div className="chips">{d.months.map(m => <button key={m.key} className={'chip' + (m.key === d.month ? ' on' : '')} onClick={() => setMonth(m.key)}>{m.label}</button>)}</div></div>
      <Kpis items={[{ l: 'Approved', v: inr(d.kpis.approved), d: d.kpis.approved_n + ' incentive' + (d.kpis.approved_n === 1 ? '' : 's') }, { l: 'Waiting for approval', v: d.kpis.pending_n, d: d.kpis.pending_n ? inr(d.kpis.pending) : '' },
        { l: 'People rewarded', v: d.kpis.people, d: 'of ' + d.kpis.staff }, { l: 'Suggested from performance', v: d.kpis.suggested, d: 'last 30 days' }]} />
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel flush title={label + ' · incentives'}>
            {d.rows.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th>Employee</th><th>Type</th><th>Reason</th><th className="r">Amount</th><th>Status</th><th className="r" /></tr></thead>
                <tbody>
                  {d.rows.map(r => (
                    <tr key={r.id}>
                      <td><span className="nm">{r.employee}</span><div className="muted" style={{ fontSize: 11 }}>{r.role}</div></td>
                      <td>{r.type}</td>
                      <td style={{ whiteSpace: 'normal', maxWidth: 240, fontSize: 12.5 }}>{r.reason}<div className="muted" style={{ fontSize: 11 }}>added by {r.by} · {ago(r.at)}</div></td>
                      <td className="r"><b className="num">{inr(r.amount)}</b></td>
                      <td><Pill tone={TONE[r.status]}>{r.status_label}</Pill></td>
                      <td className="r"><span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        {r.status === 'pending' && d.can_approve && <><button className="btn xs pri" onClick={() => decide(r, 'approve')}>Approve</button><button className="btn xs ghost" onClick={() => decide(r, 'reject')}>Reject</button></>}
                        {(r.status !== 'approved' || d.can_approve) && <button className="btn xs ghost" onClick={() => setDialog({ edit: r })}>Edit</button>}
                      </span></td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            ) : <Empty title={'No incentives for ' + label}>Add one, or use the suggestions from performance.</Empty>}
          </Panel>
          <Panel flush title="Suggested from performance · last 30 days" right={<span className="muted" style={{ fontSize: 12 }}>uses the rates on the right</span>}>
            {d.suggestions.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th>Employee</th><th>Based on</th><th className="r">Suggested</th><th className="r" /></tr></thead>
                <tbody>{d.suggestions.map(s => (
                  <tr key={s.emp_id}>
                    <td><span className="nm">{s.employee}</span></td>
                    <td style={{ whiteSpace: 'normal', fontSize: 12.5 }}>{s.basis}</td>
                    <td className="r"><b className="num">{inr(s.amount)}</b></td>
                    <td className="r">{s.added ? <Pill tone="green">Added</Pill> : <button className="btn xs" onClick={() => addSuggestion(s)}>Add</button>}</td>
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <div className="muted" style={{ fontSize: 13, padding: 14 }}>Nothing to suggest yet.</div>}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Rates per team (₹)">
            {Object.entries(d.rate_labels).map(([team, t]) => (
              <div key={team} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                <b style={{ fontSize: 13 }}>{t.label}</b>
                {Object.entries(t.fields).map(([k, text]) => (
                  <div key={k} className="row sb" style={{ marginTop: 6, fontSize: 12.5 }}>
                    <span className="muted">{text}</span>
                    <input className="inp num" type="number" min="0" step="10" style={{ width: 90, height: 30, textAlign: 'right' }} aria-label={t.label + ' ' + text} defaultValue={d.rates[team][k]} onBlur={e => { if (+e.target.value !== d.rates[team][k]) rate(team, k, e.target.value) }} />
                  </div>
                ))}
              </div>
            ))}
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Incentives added by HR need the Owner’s approval. Approved incentives appear on the payslip for that month, and in the person’s My HR.</div>
          </Panel>
        </div>
      </div>
      {dialog && <IncentiveForm d={d} edit={dialog.edit || (dialog.pre ? { ...dialog.pre, type: 'Performance incentive', reason: dialog.pre.basis } : null)} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); load() }} />}
    </>
  )
}
