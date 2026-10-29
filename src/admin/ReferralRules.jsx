import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'

const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 2 })
const fD = t => new Date(t + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
const freeLike = type => type === 'free' || type === 'pct' || type === 'refund'

// Referral rules: the reward per referral, the offer clients see, and milestone offers such as "Refer 5 friends, file for free".
// Everything here is tracking: Billing applies a milestone by hand and marks it applied.
export default function ReferralRules({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = () => apiGet('/api/admin/referral-rules').then(setD, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Referral rules aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const { program: p, rule, offers, grants } = d
  const trig = d.triggers.find(t => t.key === rule.trigger)?.label || rule.trigger
  const done = async (fn, msg) => { try { await fn(); if (msg) toast(msg); load() } catch (e) { toast(e.message, 'alert') } }
  const apply = g => done(() => apiPost('/api/billing/referral-grants/apply', { referrer: g.referrer_id, offer: g.offer_id }), freeLike(offers.find(o => o.id === g.offer_id)?.type) ? 'Marked applied · add the discount in the invoice' : 'Marked paid')

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ offer: {} })}><Icon name="plus" />Add offer</button>)}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Offer shown to clients">
            <div className="offer-hero"><b>{p.headline}</b><span>{p.sub}</span></div>
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">Runs</span><span>{p.starts ? fD(p.starts) : 'Now'} → {p.ends ? fD(p.ends) : 'no end date'} <Pill tone={p.live ? 'green' : 'gray'}>{p.live ? 'Live' : 'Not live'}</Pill></span></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span className="muted">Friend gets</span><span>{p.friend_off ? money(p.friend_off) + ' off their first filing' : 'No friend discount'}</span></div>
            <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ hero: true })}>Edit headline &amp; dates</button></div>
          </Panel>
          <Panel title="Reward per referral">
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">Reward</span><b>{money(rule.amount)} per successful referral</b></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span className="muted">Earned when</span><span>{trig}</span></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span className="muted">Monthly cap per client</span><span>{rule.cap ? money(rule.cap) : 'No cap'}</span></div>
            <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ base: true })}>Edit reward</button></div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Milestone offers">
            {offers.length ? offers.map(o => (
              <div className="ms-card" key={o.id}>
                <div className="ms-n">{o.n}</div>
                <div style={{ flex: 1 }}><b>Refer {o.n} friend{o.n > 1 ? 's' : ''} → {o.label}</b>
                  <div className="muted" style={{ fontSize: 12 }}>Counts friends whose {trig.toLowerCase()} · {o.earned} client{o.earned === 1 ? '' : 's'} earned it</div></div>
                <Pill tone={o.on ? 'green' : 'gray'}>{o.on ? 'On' : 'Off'}</Pill>
                <span className="btns">
                  <button className="btn xs" onClick={() => done(() => apiPut(`/api/admin/referral-rules/offers/${o.id}`, { on: !o.on }))}>{o.on ? 'Turn off' : 'Turn on'}</button>
                  <button className="btn xs soft" onClick={() => setDialog({ offer: o })}>Edit</button>
                  <button className="btn xs ghost" onClick={() => setDialog({ del: o })}>Delete</button>
                </span>
              </div>
            )) : <Empty title="No milestone offers">Add one, e.g. Refer 5 friends → free tax filing.</Empty>}
          </Panel>
          {grants.length ? (
            <DataTable dense title="Milestones earned" rows={grants.map(g => ({ ...g, id: g.referrer_id + ':' + g.offer_id }))} cols={[
              { h: 'Client', cell: g => <span className="nm">{g.referrer}</span> },
              { h: 'Offer', cell: g => <>{g.label} <span className="muted">· {g.n} referrals</span></> },
              { h: 'Status', cell: g => (g.applied ? <Pill tone="green">Applied</Pill> : <Pill tone="amber">To apply</Pill>) },
              { h: '', r: true, cell: g => (g.applied ? <span className="muted" style={{ fontSize: 12 }}>{g.applied_by}</span> : <button className="btn xs pri" onClick={() => apply(g)}>Mark applied</button>) },
            ]} />
          ) : <Panel title="Milestones earned"><Empty title="No milestones reached yet">When a client reaches an offer, it shows here for Billing to apply.</Empty></Panel>}
        </div>
      </div>
      {dialog?.offer && <OfferForm o={dialog.offer.id ? dialog.offer : null} types={d.types} trig={trig} onClose={() => setDialog(null)}
        onSave={async body => { await (dialog.offer.id ? apiPut(`/api/admin/referral-rules/offers/${dialog.offer.id}`, body) : apiPost('/api/admin/referral-rules/offers', body)); toast('Offer saved'); load() }} />}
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
          <Field label="Friend’s discount on first filing ($)"><input className="inp num" type="number" min="0" name="f" defaultValue={p.friend_off || 0} /></Field>
        </Modal>
      )}
      {dialog?.base && (
        <Modal title="Reward per referral" onClose={() => setDialog(null)} onSubmit={async v => {
          if (v.a === '' || !(+v.a >= 0)) return 'Enter a reward amount.'
          await apiPut('/api/billing/referrals', { amount: +v.a, cap: +v.cap || 0, trigger: v.t })
          toast('Referral reward saved')
          load()
        }}>
          <div className="kv2"><Field label="Reward per referral ($)"><input className="inp num" type="number" min="0" name="a" defaultValue={rule.amount} /></Field><Field label="Monthly cap per client ($, 0 = none)"><input className="inp num" type="number" min="0" name="cap" defaultValue={rule.cap || 0} /></Field></div>
          <Field label="Reward is earned when"><select className="inp" name="t" defaultValue={rule.trigger}>{d.triggers.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
          <div className="muted" style={{ fontSize: 12 }}>Changing this affects what counts from now on. Rewards already paid keep the amount they were paid at. When a client is over the monthly cap, the rest waits and can be paid next month.</div>
        </Modal>
      )}
      {dialog?.del && (
        <Modal title="Delete offer?" submit="Delete" danger onClose={() => setDialog(null)} onSubmit={() => done(() => apiDelete(`/api/admin/referral-rules/offers/${dialog.del.id}`), 'Offer deleted')}>
          <div className="fg2">“Refer {dialog.del.n} → {dialog.del.label}” stops for everyone, and rewards already marked applied for it are removed from this list. The audit log keeps the record.</div>
        </Modal>
      )}
    </>
  )
}

function OfferForm({ o, types, trig, onClose, onSave }) {
  const d = o || { n: 5, type: 'free', value: 0 }
  const [type, setType] = useState(d.type)
  return (
    <Modal title={o ? 'Edit offer' : 'New referral offer'} submit={o ? 'Save' : 'Add offer'} onClose={onClose} onSubmit={async v => {
      const n = +v.n
      if (!(n >= 1)) return 'Enter how many friends.'
      if (['pct', 'cash'].includes(type) && !(+v.val > 0)) return 'Enter the value.'
      if (type === 'pct' && +v.val > 100) return 'Discount can’t be over 100%.'
      await onSave({ n, type, value: ['pct', 'cash'].includes(type) ? +v.val : 0 })
    }}>
      <div className="kv2">
        <Field label="Friends needed *"><input className="inp num" type="number" min="1" name="n" defaultValue={d.n} /></Field>
        <Field label="Reward"><select className="inp" value={type} onChange={e => setType(e.target.value)}>{types.map(t => <option key={t.key} value={t.key}>{t.label}</option>)}</select></Field>
      </div>
      {['pct', 'cash'].includes(type) && <Field label="Value"><input className="inp num" type="number" min="1" name="val" defaultValue={d.value || ''} /></Field>}
      <div className="muted" style={{ fontSize: 12 }}>A friend counts once their {trig.toLowerCase()}. Billing applies the reward when the client reaches it.</div>
    </Modal>
  )
}
