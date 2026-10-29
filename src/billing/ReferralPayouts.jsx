import { useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { DataTable, Kpis } from '../demo/parts'
import { Empty, Field, Modal, Note, Pill, toast } from '../ui'

const REF_ST = { pending: ['Pending', 'amber'], earned: ['Earned · unpaid', 'blue'], paid: ['Paid', 'green'], not_eligible: ['Not eligible', ''] }
const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })

// Referral payouts: a reward is earned once the referred client's payment is confirmed; Billing marks it paid after paying the person.
export default function ReferralPayouts({ head, me }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const load = () => apiGet('/api/billing/referrals').then(setD, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Referral payouts aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 240 }} /></>

  const pay = async b => {
    try {
      const r = await apiPost('/api/billing/referrals/pay', { referrer: b.id })
      toast(r.notified ? `${money(r.paid)} marked paid · ${b.name} emailed` : `${money(r.paid)} marked paid · email could not be sent`)
      load()
    } catch (e) { toast(e.message, 'alert') }
  }
  const actions = <button className="btn" onClick={() => setEditing(true)}>Edit referral rule</button>

  return (
    <>
      {head(actions)}
      <Kpis items={[{ l: 'Reward per referral', v: money(d.rule.amount), d: 'paid when the referred client’s payment is confirmed' }, { l: 'Earned · unpaid', v: money(d.totals.earned) },
        { l: 'Pending', v: money(d.totals.pending), d: 'referred client hasn’t paid yet' }, { l: 'Paid out', v: money(d.totals.paid) }]} />
      <DataTable title="By referrer" rows={d.by_referrer} empty="No referrals yet. Agents add a referral code on the lead page." cols={[
        { h: 'Client', cell: b => <span className="nm">{b.name}</span> },
        { h: 'Code', cell: b => <span className="mono">{b.code}</span> },
        { h: 'Referred', r: true, cell: b => <span className="num">{b.referred}</span> },
        { h: 'Successful', r: true, cell: b => <span className="num">{b.successful}</span> },
        { h: 'Pending', r: true, cell: b => <span className="num">{money(b.pending)}</span> },
        { h: 'Earned (unpaid)', r: true, cell: b => <span className="num b">{money(b.earned)}</span> },
        { h: 'Paid', r: true, cell: b => <span className="num">{money(b.paid)}</span> },
        { h: '', cell: b => (b.earned > 0 ? <button className="btn xs pri" onClick={() => pay(b)}>Mark {money(b.earned)} paid</button> : null) },
      ]} />
      <div style={{ height: 16 }} />
      <DataTable title="All referred leads" rows={d.rows.map(r => ({ ...r, id: r.lead_id }))} empty="No referred leads" cols={[
        { h: 'Referred person', cell: r => <span className="nm">{r.name}</span> },
        { h: 'Referred by', cell: r => r.referrer },
        { h: 'Lead status', cell: r => <Pill>{r.status_label}</Pill> },
        { h: 'Reward', cell: r => <Pill tone={REF_ST[r.state][1]}>{REF_ST[r.state][0]}</Pill> },
      ]} />
      {editing && (
        <Modal title="Referral rule" onClose={() => setEditing(false)} onSubmit={async v => {
          if (v.a === '' || !(+v.a >= 0)) return 'Enter a reward amount.'
          await apiPut('/api/billing/referrals', { amount: +v.a, commission: +v.c })
          toast('Referral rule saved')
          load()
        }}>
          <div className="kv2">
            <Field label="Reward per successful referral ($)"><input className="inp" type="number" min="0" name="a" defaultValue={d.rule.amount} /></Field>
            <Field label="Default company commission %"><input className="inp" type="number" min="0" max="100" name="c" defaultValue={d.rule.commission} /></Field>
          </div>
          <Note icon="info">A referral counts as successful when the referred client’s payment is confirmed by billing. Rewards already paid keep the amount they were paid at.</Note>
        </Modal>
      )}
    </>
  )
}
