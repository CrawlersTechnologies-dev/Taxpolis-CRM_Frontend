import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { DataTable, Kpis } from '../demo/parts'
import { Empty, Icon, Panel, Pill, ago, toast } from '../ui'

const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })
const TYPE = { student: 'Student', pro: 'Professional', biz: 'Business' }

// Referrals & earnings (client portal): your link, how close you are to your fee back, and what each friend earns you.
export default function ClientReferrals({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/portal/referrals').then(setD, setError) }, [])
  if (error) return <>{head()}<Empty title="Couldn’t load your referrals">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>
  if (!d.code) return <>{head()}<Empty title="Referrals open with your case">Once your agent opens your case you get a personal link to share with friends.</Empty></>

  const left = Math.max(0, d.fee_back_at - d.successful)
  const pct = Math.min(100, Math.round((d.successful / d.fee_back_at) * 100))
  const copy = () => navigator.clipboard?.writeText(d.link).then(() => toast('Link copied'), () => toast('Copy the link by hand', 'alert'))
  const lo = Math.min(...d.rates.map(r => r.amount)), hi = Math.max(...d.rates.map(r => r.amount))

  return (
    <>
      {head()}
      <div className="offer-hero" style={{ marginBottom: 14 }}>
        <b>Refer {d.fee_back_at} friends, get your fee back</b>
        <span>After {d.fee_back_at}, earn {money(lo)} to {money(hi)} for every friend who files with us. Your friends get {money(d.friend_off)} off their first filing.</span>
      </div>
      <Kpis items={[{ l: 'Friends who filed', v: d.successful, d: left ? `${left} more for your fee back` : 'fee refund reached' }, { l: 'Friends referred', v: d.friends.length },
        { l: 'Cash earned · to be paid', v: money(d.cash_earned) }, { l: 'Cash paid to you', v: money(d.cash_paid) }]} />
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Your progress">
            <div className="row sb" style={{ fontSize: 13 }}><span>{d.successful} of {d.fee_back_at} friends</span>
              {d.fee_refund === 'refunded' ? <Pill tone="green">Fee refunded</Pill> : d.fee_refund === 'reached' ? <Pill tone="blue">Fee refund on its way</Pill> : <Pill tone="amber">{left} to go</Pill>}</div>
            <div style={{ height: 8, background: 'var(--line)', borderRadius: 99, margin: '8px 0' }}><div style={{ width: pct + '%', height: '100%', background: 'var(--brand, #068EF1)', borderRadius: 99 }} /></div>
            <div className="muted" style={{ fontSize: 12.5 }}>{left ? `When ${d.fee_back_at} friends have filed and paid, we refund your Taxpolis fee.` : 'You reached it. Every friend after this earns you cash.'}</div>
          </Panel>
          <DataTable title="Friends you referred" rows={d.friends.map((f, i) => ({ ...f, id: i }))} empty="Nobody yet. Share your link below." cols={[
            { h: 'Friend', cell: f => <span className="nm">{f.name}</span> },
            { h: 'Where they are', cell: f => <Pill tone={f.state === 'paid' || f.state === 'earned' ? 'green' : f.state === 'not_eligible' ? '' : 'blue'}>{f.state === 'not_eligible' ? 'Not proceeding' : f.state === 'pending' ? f.status : 'Filed with us'}</Pill> },
            { h: 'You earn', r: true, cell: f => (f.state === 'not_eligible' ? <span className="muted">—</span> : f.fee_count ? <span className="muted">Counts toward your fee refund</span> : <span className="num b">{money(f.amount)}{f.state === 'paid' ? ' · paid' : ''}</span>) },
            { h: 'Added', r: true, cell: f => <span className="muted">{ago(f.since)}</span> },
          ]} />
        </div>
        <div className="stack">
          <Panel title="Share your link">
            <div className="mono" style={{ fontSize: 12.5, wordBreak: 'break-all', padding: '8px 10px', background: 'var(--surface)', borderRadius: 8 }}>{d.link}</div>
            <div className="btns" style={{ marginTop: 10 }}><button className="btn pri" onClick={copy}><Icon name="file" />Copy link</button></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Your code is <b className="mono">{d.code}</b>. Friends who sign up with your link are credited to you.</div>
          </Panel>
          <Panel title={'What you earn after ' + d.fee_back_at + ' friends'}>
            {d.rates.map(r => (
              <div key={r.key} className="row sb" style={{ padding: '7px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
                <span><b>{TYPE[r.key]}</b><div className="muted" style={{ fontSize: 12 }}>{r.desc}</div></span><b style={{ fontSize: 16, color: 'var(--brand, #068EF1)' }}>{money(r.amount)}</b>
              </div>
            ))}
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>The reward depends on who you refer. It is added once their payment clears.</div>
          </Panel>
        </div>
      </div>
    </>
  )
}
