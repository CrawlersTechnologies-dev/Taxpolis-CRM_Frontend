import { useDemo } from '../demo/store'
import { roLabel } from '../demo/admin2'
import { money } from '../demo/cases'
import { DataTable, Kpis } from '../demo/parts'
import { Field, Icon, Panel, Pill, toast } from '../ui'
import { usePortal } from './shared'

const CONFIRMED = ['in_progress', 'esign', 'verified', 'filed', 'closed']
const CLIENT_ST = { pending: 'In progress', earned: 'Successful', paid: 'Successful', not_eligible: 'Not proceeding' }
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// Referrals & earnings (client portal, demo data): the client's link, offers, and people referred.
export default function MyReferrals({ head, me }) {
  const p = usePortal(me)
  const [leads, setLeads] = useDemo('leads')
  const [cases] = useDemo('cases')
  const [rule] = useDemo('refRule')
  const [paid] = useDemo('refPaid')
  const [offers] = useDemo('refOffers')
  const { k } = p
  const link = `https://taxpolis.com/r/${k.refCode}`
  const rows = leads.filter(l => l.referredBy === k.id).map(l => {
    const c = cases.find(x => x.leadId === l.id)
    const confirmed = c && CONFIRMED.includes(c.status)
    const state = confirmed ? (paid.includes(l.id) ? 'paid' : 'earned') : ['not_interested', 'dnc', 'wrong'].includes(l.status) ? 'not_eligible' : 'pending'
    return { id: l.id, l, state }
  })
  const sum = st => rows.filter(r => r.state === st).length * rule.amount
  const done = rows.filter(r => ['earned', 'paid'].includes(r.state)).length
  const next = offers.list.filter(o => o.on && o.n > done).sort((a, b) => a.n - b.n)[0]
  const wa = 'https://wa.me/?text=' + encodeURIComponent('I file my US taxes with Taxpolis. Use my link: ' + link)

  return (
    <>
      {p.bar}
      {head(null, `Refer friends, earn ${money(rule.amount)}`)}
      <div className="muted" style={{ margin: '-8px 0 14px' }}>You earn {money(rule.amount)} for every person you refer once their payment is confirmed. Rewards are paid to you by bank transfer.</div>
      <div className="offer-hero"><b>{offers.headline}</b><span>{offers.sub}</span></div>
      {next && (
        <div className="ms-card">
          <div className="ms-n">{next.n}</div>
          <div style={{ flex: 1 }}><b>{next.n - done} more friend{next.n - done > 1 ? 's' : ''} to {roLabel(next)}</b>
            <div className="ms-bar"><i style={{ width: Math.min(100, done / next.n * 100) + '%' }} /></div></div>
        </div>
      )}
      <Kpis items={[{ l: 'Earned', v: money(sum('earned') + sum('paid')), d: `${done} successful` }, { l: 'Pending', v: money(sum('pending')), d: 'waiting for their payment' }, { l: 'Paid to you', v: money(sum('paid')) }, { l: 'Awaiting payout', v: money(sum('earned')) }]} />
      <div className="grid g12">
        <div className="stack">
          <Panel title="Your referral link">
            <div className="row" style={{ flexWrap: 'nowrap' }}><input className="inp mono" readOnly value={link} style={{ fontSize: 12.5 }} /><button className="btn" onClick={() => navigator.clipboard?.writeText(link).then(() => toast('Referral link copied'))}>Copy</button></div>
            <div className="btns" style={{ marginTop: 10 }}><a className="btn sm" href={wa} target="_blank" rel="noopener noreferrer"><Icon name="wa" />Share on WhatsApp</a></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Code <b className="mono">{k.refCode}</b></div>
          </Panel>
          <Panel title="Invite someone directly">
            <form className="kv" onSubmit={e => {
              e.preventDefault()
              const f = e.target
              const name = f.elements.name.value.trim(), phone = f.elements.phone.value.trim()
              if (name.length < 2 || phone.replace(/\D/g, '').length < 10) return toast('Enter their name and a 10-digit mobile number', 'alert')
              setLeads(l => [{ id: 'L-' + (3000 + l.length), name, phone: phone.replace(/\D/g, '').slice(-10), state: k.state, visa: 'H1B', status: 'new', owner: k.agent, created: Date.now(), consent: { call: true, wa: true },
                notes: `Invited by ${k.clientName} through the portal.`, calls: [], callbackAt: null, caseId: null, referredBy: k.id, refAgent: k.agent }, ...l])
              f.reset(); toast('Invite sent to ' + name)
            }}>
              <Field label="Their name"><input className="inp" name="name" /></Field>
              <Field label="Their mobile"><input className="inp" name="phone" placeholder="+1 (555) 555-0100" /></Field>
              <button className="btn pri" type="submit">Send invite</button>
            </form>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>We’ll call them and credit you automatically.</div>
          </Panel>
        </div>
        <DataTable title="People you referred" rows={rows} empty="No referrals yet" cols={[
          { h: 'Name', cell: r => <><span className="nm">{r.l.name}</span><div className="muted" style={{ fontSize: 12 }}>Referred {fdate(r.l.created)}</div></> },
          { h: 'Status', cell: r => <Pill tone={r.state === 'not_eligible' ? '' : r.state === 'pending' ? 'amber' : 'green'}>{CLIENT_ST[r.state]}</Pill> },
          { h: 'Reward', cell: r => (r.state === 'not_eligible' ? <span className="muted">—</span> : <span className="num b">{money(rule.amount)}</span>) },
          { h: 'Payment', cell: r => (r.state === 'paid' ? <Pill tone="green">Paid</Pill> : r.state === 'earned' ? <Pill tone="blue">Processing</Pill> : r.state === 'pending' ? <Pill tone="amber">Pending</Pill> : <span className="muted">—</span>) },
        ]} />
      </div>
    </>
  )
}
