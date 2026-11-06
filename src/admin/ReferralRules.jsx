import { useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Field, Modal, Panel, Pill, toast } from '../ui'

const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })
const fD = t => new Date(t + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

// Referral rules: the client's reward model. The first N paid referrals refund the client's fee (no cash); after that every friend earns cash
// by friend type. The referred friend gets a fixed amount off their first invoice. Everything is tracking: Billing refunds and pays outside the CRM.
export default function ReferralRules({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = () => apiGet('/api/admin/referral-rules').then(setD, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Referral rules aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const { program: p, model: m, grants } = d
  const trig = d.triggers.find(t => t.key === m.trigger)?.label || m.trigger
  const rates = Object.values(m.rates)
  const range = `${money(Math.min(...rates))} to ${money(Math.max(...rates))}`
  const apply = g => apiPost('/api/billing/referral-grants/apply', { referrer: g.referrer_id }).then(() => { toast('Marked refunded · refund the fee to the client'); load() }, e => toast(e.message, 'alert'))

  return (
    <>
      {head()}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Offer shown to clients">
            <div className="offer-hero"><b>{p.headline}</b><span>{p.sub}</span></div>
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">Runs</span><span>{p.starts ? fD(p.starts) : 'Now'} → {p.ends ? fD(p.ends) : 'no end date'} <Pill tone={p.live ? 'green' : 'gray'}>{p.live ? 'Live' : 'Not live'}</Pill></span></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span className="muted">Friend gets</span><span>{p.friend_off ? money(p.friend_off) + ' off their first invoice, automatically' : 'No friend discount'}</span></div>
            <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ hero: true })}>Edit headline, dates &amp; friend discount</button></div>
          </Panel>
          <Panel title="How clients are rewarded">
            <div className="ms-card" style={{ background: '#f6faff' }}>
              <div className="ms-n">1–{m.fee_back_at}</div>
              <div style={{ flex: 1 }}><b>First {m.fee_back_at} paid referrals → the client’s fee is refunded</b>
                <div className="muted" style={{ fontSize: 12 }}>No cash per friend until then. Billing refunds the fee when the {m.fee_back_at}th friend pays.</div></div>
            </div>
            <div className="ms-card">
              <div className="ms-n">{m.fee_back_at + 1}+</div>
              <div style={{ flex: 1 }}><b>After {m.fee_back_at}: cash for every friend ({range})</b>
                {d.types.map(t => <div key={t.key} className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span>{t.label}<div className="muted" style={{ fontSize: 11.5 }}>{t.desc}</div></span><b>{money(m.rates[t.key])}</b></div>)}</div>
            </div>
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">A friend counts when</span><span>{trig}</span></div>
            <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ model: true })}>Change rewards</button></div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>The friend’s type comes from their visa and file type: F-1 / OPT / J-1 = student, business file types = business owner, everyone else = professional.</div>
          </Panel>
        </div>
        <div className="stack">
          {grants.length ? (
            <DataTable dense title="Fee refunds to give" rows={grants.map(g => ({ ...g, id: g.referrer_id }))} cols={[
              { h: 'Client', cell: g => <span className="nm">{g.referrer}</span> },
              { h: 'Reached', cell: g => <>{g.count} paid referrals <span className="muted">· needs {g.n}</span></> },
              { h: 'Status', cell: g => (g.applied ? <Pill tone="green">Refunded</Pill> : <Pill tone="amber">To refund</Pill>) },
              { h: '', r: true, cell: g => (g.applied ? <span className="muted" style={{ fontSize: 12 }}>{g.applied_by}</span> : <button className="btn xs pri" onClick={() => apply(g)}>Mark fee refunded</button>) },
            ]} />
          ) : <Panel title="Fee refunds to give"><Empty title="Nobody has reached it yet">When a client’s {m.fee_back_at}th friend pays, they show here for Billing to refund their fee.</Empty></Panel>}
        </div>
      </div>
      {dialog?.hero && (
        <Modal title="Offer shown to clients" onClose={() => setDialog(null)} onSubmit={async v => {
          if (!v.h.trim()) return 'Add a headline.'
          await apiPut('/api/admin/referral-rules/program', { headline: v.h.trim(), sub: v.s.trim(), starts: v.from, ends: v.to, friend_off: Math.max(0, +v.f || 0) })
          toast('Offer updated')
          load()
        }}>
          <Field label="Headline"><input className="inp" name="h" defaultValue={p.headline} maxLength={120} /></Field>
          <Field label="Line under it"><input className="inp" name="s" defaultValue={p.sub} maxLength={200} /></Field>
          <div className="kv2"><Field label="Start date"><input className="inp" type="date" name="from" defaultValue={p.starts || ''} /></Field><Field label="End date"><input className="inp" type="date" name="to" defaultValue={p.ends || ''} /></Field></div>
          <Field label="Friend’s discount on their first invoice ($)"><input className="inp num" type="number" min="0" name="f" defaultValue={p.friend_off || 0} /></Field>
        </Modal>
      )}
      {dialog?.model && (
        <Modal title="Referral rewards" onClose={() => setDialog(null)} onSubmit={async v => {
          if (!(+v.n >= 1)) return 'Enter how many referrals.'
          const r = Object.fromEntries(d.types.map(t => [t.key, +v['r_' + t.key]]))
          if (Object.values(r).some(x => !(x >= 0))) return 'Enter each reward as a number.'
          await apiPut('/api/admin/referral-rules/model', { fee_back_at: +v.n, rates: r, trigger: v.t })
          toast('Referral rewards saved')
          load()
        }}>
          <Field label="Fee refunded after how many paid referrals"><input className="inp num" type="number" min="1" name="n" defaultValue={m.fee_back_at} /></Field>
          <div className="sub-h">After that, cash per friend</div>
          <div className="kv2">{d.types.map(t => <Field key={t.key} label={t.label + ' ($)'}><input className="inp num" type="number" min="0" name={'r_' + t.key} defaultValue={m.rates[t.key]} /></Field>)}</div>
          <Field label="A friend counts when"><select className="inp" name="t" defaultValue={m.trigger}>{d.triggers.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
          <div className="muted" style={{ fontSize: 12 }}>Changing this affects what counts from now on. Cash rewards already paid keep the amount they were paid at.</div>
        </Modal>
      )}
    </>
  )
}
