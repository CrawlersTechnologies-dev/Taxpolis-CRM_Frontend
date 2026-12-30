import { useEffect, useState } from 'react'
import { apiGet, apiPut } from '../api'
import { Empty, Note, Panel, Pill, ago, toast } from '../ui'

const Switch = ({ on, label, onChange, disabled }) => <label className="sw"><input type="checkbox" aria-label={label} checked={on} disabled={disabled} onChange={e => onChange(e.target.checked)} /><span /></label>

// Case rules: how cases move. The Owner decides whether a new client's case has to wait for the completed questionnaire before the staff steps.
export default function CaseRules({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [link, setLink] = useState(null)
  const [newKind, setNewKind] = useState({ code: '', label: '' })
  useEffect(() => { apiGet('/api/admin/case-rules').then(setD, setError) }, [])

  if (error) return <>{head()}<Empty title="Case rules aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 220 }} /></>

  const on = d.questionnaire_required
  const linkValue = link ?? d.pay_link ?? ''
  const saveLink = async () => {
    const value = linkValue.trim()
    if (value && !/^https:\/\/\S+\.\S+/.test(value)) return toast('Paste the full payment link, starting with https://', 'alert')
    setBusy(true)
    try { setD(await apiPut('/api/admin/case-rules', { pay_link: value })); setLink(null); toast(value ? 'Default payment link saved' : 'Default payment link removed') } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  const flip = async (key, value, said) => {
    setBusy(true)
    try { setD(await apiPut('/api/admin/case-rules', { [key]: value })); toast(said) } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  const set = async value => {
    setBusy(true)
    try {
      setD(await apiPut('/api/admin/case-rules', { questionnaire_required: value }))
      toast(value ? 'The questionnaire is required again' : 'The questionnaire is no longer required')
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }

  return (
    <>
      {head()}
      <div style={{ maxWidth: 760 }}>
        <Panel title="Questionnaire" right={<Pill tone={on ? 'amber' : 'green'}>{on ? 'Required' : 'Not required'}</Pill>}>
          <div className="pc-row">
            <div className="t">
              <b>A new client’s case waits for the completed questionnaire</b>
              <span>When this is on, Process, the CPA and Billing can’t move a new client’s case forward until every required question is answered. Returning clients, whose case has old file numbers, never wait.</span>
            </div>
            <Switch on={on} label="Questionnaire required before the staff steps" disabled={busy} onChange={set} />
          </div>
          {!on && <Note icon="alert" tone="amber"><b>Cases move on without the questionnaire.</b> Staff can send a case to Process review and on to the next steps even if the client has not answered the questions. Turn this back on if the questions are needed for the return.</Note>}
          <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
            {d.chosen ? <>Last changed by {d.changed_by || 'the Owner'} {d.changed_at ? ago(new Date(d.changed_at).getTime()) : ''}. Every change is in the audit log.</> : <>Not changed here yet, so the server’s own setting applies ({d.default ? 'required' : 'not required'}). Every change made here is in the audit log.</>}
          </div>
        </Panel>
        <Panel title="Payment link" right={<Pill tone={d.pay_link ? 'green' : 'amber'}>{d.pay_link ? 'Set' : 'Not set'}</Pill>}>
          <div className="pc-row" style={{ alignItems: 'flex-start' }}>
            <div className="t">
              <b>Default link clients pay on</b>
              <span>Sent with every invoice and shown as a Pay button in the client portal, unless Billing pastes a different link for that client. Use your Stripe, PayPal, QuickBooks or bank payment link.</span>
            </div>
          </div>
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <input className="inp" type="url" value={linkValue} onChange={e => setLink(e.target.value)} placeholder="https://…" style={{ flex: 1 }} />
            <button className="btn pri" disabled={busy || linkValue.trim() === (d.pay_link || '')} onClick={saveLink}>Save</button>
          </div>
          <div className="pc-row" style={{ marginTop: 12 }}>
            <div className="t"><b>Lock the payment link</b><span>When on, every invoice uses this link and Billing can’t paste or change a link. Only you can change it.</span></div>
            <Switch on={d.pay_link_locked} label="Lock the payment link" disabled={busy} onChange={v => flip('pay_link_locked', v, v ? 'Payment link locked' : 'Billing can change the payment link again')} />
          </div>
        </Panel>
        <Panel title="Kinds of return" sub="What the CPA and Process can mark a file as (Edit on the file’s Return line)">
          {d.return_kinds.map(k => (
            <div className="pc-row" key={k.code}>
              <div className="t"><b><span className="mono">{k.code}</span> · {k.label}</b>{['REG', 'AMD'].includes(k.code) && <span>Built in</span>}</div>
              {!['REG', 'AMD'].includes(k.code) && <button className="btn xs ghost" disabled={busy} onClick={() => flip('return_kinds', d.return_kinds.filter(x => !['REG', 'AMD'].includes(x.code) && x.code !== k.code), k.code + ' removed')}>Remove</button>}
            </div>
          ))}
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <input className="inp mono" style={{ width: 110 }} maxLength={6} placeholder="Code, e.g. NEC" value={newKind.code} onChange={e => setNewKind({ ...newKind, code: e.target.value.toUpperCase() })} />
            <input className="inp" style={{ flex: 1 }} maxLength={60} placeholder="Name, e.g. 1099-NEC filing" value={newKind.label} onChange={e => setNewKind({ ...newKind, label: e.target.value })} />
            <button className="btn" disabled={busy || !newKind.code.trim() || !newKind.label.trim()} onClick={async () => {
              await flip('return_kinds', [...d.return_kinds.filter(x => !['REG', 'AMD'].includes(x.code)), { code: newKind.code.trim(), label: newKind.label.trim() }], newKind.code + ' added')
              setNewKind({ code: '', label: '' })
            }}>Add</button>
          </div>
        </Panel>
        <Panel title="Billing and fees">
          <div className="pc-row">
            <div className="t"><b>Billing can change the CPA’s fee</b><span>Change fee, and the fee when Billing revises the estimate. It always stays inside the CPA’s fee range. When off, only the CPA or you can change the fee.</span></div>
            <Switch on={d.billing_fee_edit} label="Billing can change the CPA’s fee" disabled={busy} onChange={v => flip('billing_fee_edit', v, v ? 'Billing can change the fee' : 'Billing can no longer change the fee')} />
          </div>
          <div className="pc-row">
            <div className="t"><b>Use the CPA’s minimum fee</b><span>When on, Billing’s discount and fee changes can’t go below the minimum fee the CPA set. When off, the minimum is ignored (the client still pays at least $1).</span></div>
            <Switch on={d.min_fee_on} label="Use the CPA’s minimum fee" disabled={busy} onChange={v => flip('min_fee_on', v, v ? 'The minimum fee applies again' : 'The minimum fee is off')} />
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>A referred friend’s discount is added to the invoice by default; Billing can untick it when the client wants to keep it for later.</div>
        </Panel>
      </div>
    </>
  )
}
