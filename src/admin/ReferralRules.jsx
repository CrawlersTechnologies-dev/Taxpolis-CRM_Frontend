import { useState } from 'react'
import { useDemo } from '../demo/store'
import { RO_TRIGGERS, RO_TYPES, roLabel } from '../demo/admin2'
import { money } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'

const CONFIRMED = ['in_progress', 'esign', 'verified', 'filed', 'closed']
const fD = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
const dateInput = t => (t ? new Date(t).toISOString().slice(0, 10) : '')

// Referral rules (demo data): the reward per referral and milestone offers such as "Refer 5 friends, file for free".
export default function ReferralRules({ head }) {
  const [cfg, setCfg] = useDemo('refOffers')
  const [rule, setRule] = useDemo('refRule')
  const [leads] = useDemo('leads')
  const [cases] = useDemo('cases')
  const [, setAudit] = useDemo('audit')
  const [dialog, setDialog] = useState(null)
  const audit = (ev, rec) => setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev, rec, res: 'ok', ip: '103.211.18.40' }, ...a])
  const active = (!cfg.from || cfg.from <= Date.now()) && (!cfg.to || cfg.to + 86400000 > Date.now())

  // How many friends each client has referred who became paying clients.
  const done = id => leads.filter(l => l.referredBy === id).filter(l => { const k = cases.find(c => c.leadId === l.id); return k && CONFIRMED.includes(k.status) }).length
  const grants = active ? cases.flatMap(c => cfg.list.filter(o => o.on && done(c.id) >= o.n).map(o => ({ key: c.id + ':' + o.id, c, o, n: o.n }))) : []
  const patch = p => setCfg(c => ({ ...c, ...p }))
  const apply = g => {
    patch({ applied: { ...cfg.applied, [g.key]: { by: 'Upaad', t: Date.now() } } })
    audit('Referral reward applied', `${g.c.clientName} · ${roLabel(g.o)}`)
    toast(g.o.type === 'free' || g.o.type === 'pct' ? 'Applied to the next invoice' : 'Marked paid', 'check')
  }

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ offer: {} })}><Icon name="plus" />Add offer</button>)}
      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Offer shown to clients">
            <div className="offer-hero"><b>{cfg.headline}</b><span>{cfg.sub}</span></div>
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">Runs</span><span>{cfg.from ? fD(cfg.from) : 'Now'} → {cfg.to ? fD(cfg.to) : 'no end date'} <Pill tone={active ? 'green' : 'gray'}>{active ? 'Live' : 'Not live'}</Pill></span></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span className="muted">Friend gets</span><span>{cfg.friendOff ? money(cfg.friendOff) + ' off their first filing' : 'No friend discount'}</span></div>
            <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ hero: true })}>Edit headline &amp; dates</button></div>
          </Panel>
          <Panel title="Reward per referral">
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">Reward</span><b>{money(rule.amount)} per successful referral</b></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span className="muted">Earned when</span><span>{rule.trigger}</span></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 6 }}><span className="muted">Monthly cap per client</span><span>{rule.cap ? money(rule.cap) : 'No cap'}</span></div>
            <div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setDialog({ base: true })}>Edit reward</button></div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Milestone offers">
            {cfg.list.length ? cfg.list.slice().sort((a, b) => a.n - b.n).map(o => {
              const earned = grants.filter(g => g.o.id === o.id).length
              return (
                <div className="ms-card" key={o.id}>
                  <div className="ms-n">{o.n}</div>
                  <div style={{ flex: 1 }}><b>Refer {o.n} friend{o.n > 1 ? 's' : ''} → {roLabel(o)}</b>
                    <div className="muted" style={{ fontSize: 12 }}>Counts friends whose {rule.trigger.toLowerCase()} · {earned} client{earned === 1 ? '' : 's'} earned it</div></div>
                  <Pill tone={o.on ? 'green' : 'gray'}>{o.on ? 'On' : 'Off'}</Pill>
                  <span className="btns">
                    <button className="btn xs" onClick={() => patch({ list: cfg.list.map(x => (x.id === o.id ? { ...x, on: !x.on } : x)) })}>{o.on ? 'Turn off' : 'Turn on'}</button>
                    <button className="btn xs soft" onClick={() => setDialog({ offer: o })}>Edit</button>
                    <button className="btn xs ghost" onClick={() => setDialog({ del: o })}>Delete</button>
                  </span>
                </div>
              )
            }) : <Empty title="No milestone offers">Add one, e.g. Refer 5 friends → free tax filing.</Empty>}
          </Panel>
          {grants.length ? (
            <DataTable dense title="Milestones earned" rows={grants.map(g => ({ ...g, id: g.key }))} cols={[
              { h: 'Client', cell: g => <span className="nm">{g.c.clientName}</span> },
              { h: 'Offer', cell: g => <>{roLabel(g.o)} <span className="muted">· {g.n} referrals</span></> },
              { h: 'Status', cell: g => (cfg.applied[g.key] ? <Pill tone="green">{g.o.type === 'free' || g.o.type === 'pct' ? 'Applied' : 'Paid'}</Pill> : <Pill tone="amber">To apply</Pill>) },
              { h: '', r: true, cell: g => (cfg.applied[g.key] ? <span className="muted" style={{ fontSize: 12 }}>{cfg.applied[g.key].by}</span> : <button className="btn xs pri" onClick={() => apply(g)}>{g.o.type === 'free' || g.o.type === 'pct' ? 'Apply to invoice' : 'Mark paid'}</button>) },
            ]} />
          ) : <Panel title="Milestones earned"><Empty title="No milestones reached yet">When a client reaches an offer, it shows here for Billing to apply.</Empty></Panel>}
        </div>
      </div>
      {dialog?.offer && <OfferForm o={dialog.offer.id ? dialog.offer : null} list={cfg.list} rule={rule} onClose={() => setDialog(null)} onSave={x => {
        patch({ list: x.id ? cfg.list.map(y => (y.id === x.id ? x : y)) : [...cfg.list, { ...x, id: 'RO' + Date.now().toString(36), on: true }] })
        audit(x.id ? 'Referral offer edited' : 'Referral offer added', `Refer ${x.n} → ${roLabel(x)}`); toast(`Offer saved: refer ${x.n} → ${roLabel(x)}`, 'star')
      }} />}
      {dialog?.hero && (
        <Modal title="Offer shown to clients" onClose={() => setDialog(null)} onSubmit={v => {
          if (!v.h.trim()) return 'Add a headline.'
          patch({ headline: v.h.trim(), sub: v.s.trim(), from: v.from ? new Date(v.from + 'T00:00').getTime() : null, to: v.to ? new Date(v.to + 'T00:00').getTime() : null, friendOff: Math.max(0, +v.f || 0) })
          audit('Referral offer headline changed', v.h.trim()); toast('Offer updated')
        }}>
          <Field label="Headline"><input className="inp" name="h" defaultValue={cfg.headline} /></Field>
          <Field label="Line under it"><input className="inp" name="s" defaultValue={cfg.sub} /></Field>
          <div className="kv2"><Field label="Start date"><input className="inp" type="date" name="from" defaultValue={dateInput(cfg.from)} /></Field><Field label="End date"><input className="inp" type="date" name="to" defaultValue={dateInput(cfg.to)} /></Field></div>
          <Field label="Friend’s discount on first filing ($)"><input className="inp num" type="number" min="0" name="f" defaultValue={cfg.friendOff || 0} /></Field>
        </Modal>
      )}
      {dialog?.base && (
        <Modal title="Reward per referral" onClose={() => setDialog(null)} onSubmit={v => {
          const a = +v.a
          if (!(a >= 0) || v.a === '') return 'Enter a reward amount.'
          setRule(r => ({ ...r, amount: a, cap: +v.cap || 0, trigger: RO_TRIGGERS.find(t => t[0] === v.t)[1] }))
          audit('Referral settings changed', money(a)); toast('Referral reward saved')
        }}>
          <div className="kv2"><Field label="Reward per referral ($)"><input className="inp num" type="number" min="0" name="a" defaultValue={rule.amount} /></Field><Field label="Monthly cap per client"><input className="inp num" type="number" min="0" name="cap" defaultValue={rule.cap || 0} /></Field></div>
          <Field label="Reward is earned when"><select className="inp" name="t" defaultValue={RO_TRIGGERS.find(t => t[1] === rule.trigger)?.[0] || 'pay'}>{RO_TRIGGERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        </Modal>
      )}
      {dialog?.del && (
        <Modal title="Delete offer?" submit="Delete" danger onClose={() => setDialog(null)} onSubmit={() => { patch({ list: cfg.list.filter(x => x.id !== dialog.del.id) }); toast('Offer deleted') }}>
          <div className="fg2">“Refer {dialog.del.n} → {roLabel(dialog.del)}” stops for new clients. Rewards already earned stay.</div>
        </Modal>
      )}
    </>
  )
}

function OfferForm({ o, list, rule, onClose, onSave }) {
  const d = o || { n: 5, type: 'free', val: 0, on: true }
  const [type, setType] = useState(d.type)
  return (
    <Modal title={o ? 'Edit offer' : 'New referral offer'} submit={o ? 'Save' : 'Add offer'} onClose={onClose} onSubmit={v => {
      const n = +v.n
      if (!(n >= 1)) return 'Enter how many friends.'
      if (['pct', 'cash'].includes(type) && !(+v.val > 0)) return 'Enter the value.'
      if (type === 'pct' && +v.val > 100) return 'Discount can’t be over 100%.'
      if (list.some(x => x.id !== o?.id && x.n === n && x.on)) return `There is already an offer at ${n} friends.`
      onSave({ ...(o || {}), n, type, val: ['pct', 'cash'].includes(type) ? +v.val : 0, on: d.on })
    }}>
      <div className="kv2">
        <Field label="Friends needed *"><input className="inp num" type="number" min="1" name="n" defaultValue={d.n} /></Field>
        <Field label="Reward"><select className="inp" value={type} onChange={e => setType(e.target.value)}>{RO_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      </div>
      {['pct', 'cash'].includes(type) && <Field label="Value"><input className="inp num" type="number" min="1" name="val" defaultValue={d.val || ''} /></Field>}
      <div className="muted" style={{ fontSize: 12 }}>A friend counts once their {rule.trigger.toLowerCase()}. Billing applies the reward when the client reaches it.</div>
    </Modal>
  )
}
