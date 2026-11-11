import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../parts'
import { Empty, Pill, toast } from '../ui'

const REF_ST = { pending: ['Pending', 'amber'], earned: ['Earned · unpaid', 'blue'], paid: ['Paid', 'green'], not_eligible: ['Not eligible', ''] }
const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })

// Referral payouts: the first referrals refund the client's fee (no cash); after that each friend earns cash by type. Billing marks cash paid after paying the person.
export default function ReferralPayouts({ head, me, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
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
  const actions = me?.role === 'owner' ? <button className="btn" onClick={() => onGo('refrules')}>Referral rules</button> : null // the rules are the Owner's, in Admin

  return (
    <>
      {head(actions)}
      <Kpis items={[{ l: 'Fee refunded after', v: d.rule.fee_back_at + ' friends', d: `then ${money(d.rule.rates.student)} / ${money(d.rule.rates.pro)} / ${money(d.rule.rates.biz)} by friend type` }, { l: 'Earned · unpaid', v: money(d.totals.earned) },
        { l: 'Pending', v: money(d.totals.pending), d: 'referred client hasn’t paid yet' }, { l: 'Paid out', v: money(d.totals.paid) }]} />
      <DataTable title="By referrer" rows={d.by_referrer} empty="No referrals yet. Agents add a referral code on the lead page." cols={[
        { h: 'Client', cell: b => <span className="nm">{b.name}</span> },
        { h: 'Code', cell: b => <span className="mono">{b.code}</span> },
        { h: 'Referred', r: true, cell: b => <span className="num">{b.referred}</span> },
        { h: 'Successful', r: true, cell: b => <><span className="num">{b.successful}</span>{b.fee_back && <div className="muted" style={{ fontSize: 11 }}>fee refund reached</div>}</> },
        { h: 'Pending', r: true, cell: b => <span className="num">{money(b.pending)}</span> },
        { h: 'Earned (unpaid)', r: true, cell: b => <span className="num b">{money(b.earned)}</span> },
        { h: 'Paid', r: true, cell: b => <span className="num">{money(b.paid)}</span> },
        { h: '', cell: b => (b.earned > 0 ? <button className="btn xs pri" onClick={() => pay(b)}>Mark {money(b.earned)} paid</button> : null) },
      ]} />
      <div style={{ height: 16 }} />
      <DataTable title="All referred leads" rows={d.rows.map(r => ({ ...r, id: r.lead_id }))} empty="No referred leads" cols={[
        { h: 'Referred person', cell: r => <span className="nm">{r.name}</span> },
        { h: 'Referred by', cell: r => r.referrer },
        { h: 'Friend type', cell: r => r.ftype_label },
        { h: 'Reward', r: true, cell: r => (r.fee_count ? <span className="muted">Fee refund{r.pos ? ` #${r.pos}` : ''}</span> : <span className="num">{money(r.amount)}</span>) },
        { h: 'Lead status', cell: r => <Pill>{r.status_label}</Pill> },
        { h: 'Status', cell: r => <Pill tone={REF_ST[r.state][1]}>{REF_ST[r.state][0]}</Pill> },
      ]} />
    </>
  )
}
