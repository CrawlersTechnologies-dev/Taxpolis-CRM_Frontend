import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Pill, toast } from '../ui'

const REF_ST = { pending: ['Pending', 'amber'], earned: ['Earned · unpaid', 'blue'], paid: ['Paid', 'green'], not_eligible: ['Not eligible', ''] }
const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })

// Referral payouts: the first referrals refund the client's fee (no cash); after that each friend earns cash by type. Billing marks cash paid after paying the person.
export default function ReferralPayouts({ head, me, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [agents, setAgents] = useState(null) // referrals counted per agent
  const [dialog, setDialog] = useState(null) // 'add' | 'payall'
  const load = () => apiGet('/api/billing/referrals').then(setD, setError)
  useEffect(() => { load(); apiGet('/api/leads/agent-referrals').then(r => setAgents(r.by_agent), () => setAgents([])) }, [])

  if (error) return <>{head()}<Empty title="Referral payouts aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 240 }} /></>

  const pay = async b => {
    try {
      const r = await apiPost('/api/billing/referrals/pay', { referrer: b.id })
      toast(r.notified ? `${money(r.paid)} marked paid · ${b.name} emailed` : `${money(r.paid)} marked paid · email could not be sent`)
      load()
    } catch (e) { toast(e.message, 'alert') }
  }
  const owing = d.by_referrer.filter(b => b.earned > 0)
  const actions = <>
    <button className="btn" onClick={() => setDialog('add')}><Icon name="plus" />Add referral</button>
    <button className="btn pri" disabled={!owing.length} title={owing.length ? '' : 'Nobody has an unpaid cash reward yet'} onClick={() => setDialog('payall')}>Pay rewards</button>
    {me?.role === 'owner' && <button className="btn" onClick={() => onGo('refrules')}>Referral rules</button>}
  </> // the rules are the Owner's, in Admin

  return (
    <>
      {head(actions)}
      <Kpis items={[{ l: 'Fee refunded after', v: d.rule.fee_back_at + ' friends', d: `then ${money(d.rule.rates.student)} / ${money(d.rule.rates.pro)} / ${money(d.rule.rates.biz)} by friend type` }, { l: 'Earned · unpaid', v: money(d.totals.earned) },
        { l: 'Pending', v: money(d.totals.pending), d: 'referred client hasn’t paid yet' }, { l: 'Paid out', v: money(d.totals.paid) }]} />
      <DataTable title="By referrer" rows={d.by_referrer} empty="No referrals yet. Agents add a referral code on the lead page." cols={[
        { h: 'Client', cell: b => <><span className="nm">{b.name}</span><div style={{ fontSize: 11.5 }}>{b.payout ? <span className="muted">{b.payout}</span> : <span className="bad">No payout method yet</span>}</div></> },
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
          <div style={{ height: 16 }} />
      <DataTable title="Referrals by agent" sub="Every referral link carries the agent who asked, so each signup is credited to that agent." rows={(agents || []).map(a => ({ ...a, id: a.id }))} empty="No referrals credited to an agent yet" cols={[
        { h: 'Agent', cell: a => <span className="nm">{a.name}</span> },
        { h: 'Links sent', r: true, cell: a => <span className="num">{a.asks}</span> },
        { h: 'Friends signed up', r: true, cell: a => <span className="num">{a.friends}</span> },
        { h: 'Became clients', r: true, cell: a => <span className="num">{a.won}</span> },
      ]} />
      {dialog === 'add' && (
        <Modal title="Add a referral" submit="Add referral" onClose={() => setDialog(null)} onSubmit={async v => {
          const lead = v.lead.trim().toUpperCase(), code = v.code.trim()
          if (!lead || !code) return 'Enter the friend’s lead ID and the referring client’s code.'
          await apiPost(`/api/leads/${lead}/referral`, { code })
          toast('Referral recorded', 'check')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13, marginBottom: 8 }}>Connect a friend (a lead already in the CRM) to the client who referred them. The reward is earned once the friend’s payment is confirmed.</div>
          <Field label="Friend’s lead ID *"><input className="inp mono" name="lead" placeholder="e.g. REF-1234" /></Field>
          <Field label="Referring client’s code *"><input className="inp mono" name="code" placeholder="e.g. ROHAN301" /></Field>
        </Modal>
      )}
      {dialog === 'payall' && (
        <Modal title="Pay rewards" submit={`Mark ${money(owing.reduce((a, b) => a + b.earned, 0))} paid`} onClose={() => setDialog(null)} onSubmit={async () => {
          let ok = 0, sum = 0
          for (const b of owing) {
            try { const r = await apiPost('/api/billing/referrals/pay', { referrer: b.id }); ok += 1; sum += r.paid } catch (e) { toast(`${b.name}: ${e.message}`, 'alert') }
          }
          toast(`${ok} of ${owing.length} people marked paid · ${money(sum)}`, 'check')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13, marginBottom: 8 }}>Pay these people first (bank transfer, Zelle or Wise), then mark them paid. Each person gets an email, and it is recorded in the audit log.</div>
          {owing.map(b => (
            <div key={b.id} className="row sb" style={{ padding: '6px 0', fontSize: 13, borderBottom: '1px solid var(--line)' }}>
              <span>{b.name} <span className="mono muted">{b.code}</span>
                <div style={{ fontSize: 12 }}>{b.payout ? <span className="muted">{b.payout}</span> : <span className="bad">No payout method yet · they choose it in the portal</span>}</div></span>
              <b className="num">{money(b.earned)}</b>
            </div>
          ))}
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>For a bank transfer the client gives only the last 4 digits. Confirm the full bank details with them by phone before paying.</div>
        </Modal>
      )}
    </>
  )
}
