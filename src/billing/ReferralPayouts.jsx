import { useState } from 'react'
import { useDemo } from '../demo/store'
import { CASE_ST, LEAD_ST } from '../demo/people'
import { money } from '../demo/cases'
import { DataTable, Kpis } from '../demo/parts'
import { Field, Modal, Note, Pill, toast } from '../ui'

const REF_ST = { pending: ['Pending', 'amber'], earned: ['Earned · unpaid', 'blue'], paid: ['Paid', 'green'], not_eligible: ['Not eligible', ''] }
const CONFIRMED = ['in_progress', 'esign', 'verified', 'filed', 'closed']

// Referral payouts (demo data): a reward is earned once the referred client's payment is confirmed.
export default function ReferralPayouts({ head, me }) {
  const [leads] = useDemo('leads')
  const [cases] = useDemo('cases')
  const [rule, setRule] = useDemo('refRule')
  const [paid, setPaid] = useDemo('refPaid')
  const [editing, setEditing] = useState(false)
  const canEdit = ['owner', 'billing'].includes(me.role)

  const rows = leads.filter(l => l.referredBy).map(l => {
    const ref = cases.find(k => k.id === l.referredBy)
    const k = cases.find(c => c.leadId === l.id)
    const confirmed = k && CONFIRMED.includes(k.status)
    const state = confirmed ? (paid.includes(l.id) ? 'paid' : 'earned') : ['not_interested', 'dnc', 'wrong'].includes(l.status) ? 'not_eligible' : 'pending'
    return { id: l.id, lead: l, ref, k, state }
  }).filter(r => r.ref)
  const sum = list => list.length * rule.amount
  const of = st => rows.filter(r => r.state === st)
  const byRef = Object.values(rows.reduce((m, r) => { (m[r.ref.id] ||= { id: r.ref.id, ref: r.ref, rows: [] }).rows.push(r); return m }, {}))

  const pay = b => {
    const ids = b.rows.filter(r => r.state === 'earned').map(r => r.id)
    setPaid(list => [...list, ...ids])
    toast('Reward marked paid · client notified')
  }
  const actions = canEdit && <button className="btn" onClick={() => setEditing(true)}>Edit referral rule</button>

  return (
    <>
      {head(actions)}
      <Kpis items={[{ l: 'Reward per referral', v: money(rule.amount), d: rule.trigger }, { l: 'Earned · unpaid', v: money(sum(of('earned'))) },
        { l: 'Pending', v: money(sum(of('pending'))), d: 'referred client hasn’t paid yet' }, { l: 'Paid out', v: money(sum(of('paid'))) }]} />
      <DataTable title="By referrer" rows={byRef} empty="No referrals yet" cols={[
        { h: 'Client', cell: b => <span className="nm">{b.ref.clientName}</span> },
        { h: 'Code', cell: b => <span className="mono">{b.ref.refCode}</span> },
        { h: 'Referred', r: true, cell: b => <span className="num">{b.rows.length}</span> },
        { h: 'Successful', r: true, cell: b => <span className="num">{b.rows.filter(r => ['earned', 'paid'].includes(r.state)).length}</span> },
        { h: 'Pending', r: true, cell: b => <span className="num">{money(sum(b.rows.filter(r => r.state === 'pending')))}</span> },
        { h: 'Earned (unpaid)', r: true, cell: b => <span className="num b">{money(sum(b.rows.filter(r => r.state === 'earned')))}</span> },
        { h: 'Paid', r: true, cell: b => <span className="num">{money(sum(b.rows.filter(r => r.state === 'paid')))}</span> },
        { h: '', cell: b => { const e = b.rows.filter(r => r.state === 'earned'); return e.length ? <button className="btn xs pri" onClick={() => pay(b)}>Mark {money(sum(e))} paid</button> : null } },
      ]} />
      <div style={{ height: 16 }} />
      <DataTable title="All referred leads" rows={rows} empty="No referred leads" cols={[
        { h: 'Referred person', cell: r => <span className="nm">{r.lead.name}</span> },
        { h: 'Referred by', cell: r => r.ref.clientName },
        { h: 'Lead status', cell: r => (r.k ? <Pill tone={CASE_ST[r.k.status][1]}>{CASE_ST[r.k.status][0]}</Pill> : <Pill tone={LEAD_ST[r.lead.status][1]}>{LEAD_ST[r.lead.status][0]}</Pill>) },
        { h: 'Reward', cell: r => <Pill tone={REF_ST[r.state][1]}>{REF_ST[r.state][0]}</Pill> },
      ]} />
      {editing && (
        <Modal title="Referral rule" onClose={() => setEditing(false)} onSubmit={v => {
          if (!(+v.a >= 0) || v.a === '') return 'Enter a reward amount.'
          setRule(r => ({ ...r, amount: +v.a, defaultCommission: +v.c }))
          toast('Referral rule saved')
        }}>
          <div className="kv2">
            <Field label="Reward per successful referral ($)"><input className="inp" type="number" min="0" name="a" defaultValue={rule.amount} /></Field>
            <Field label="Default company commission %"><input className="inp" type="number" min="0" max="100" name="c" defaultValue={rule.defaultCommission} /></Field>
          </div>
          <Note icon="info">A referral counts as successful when the referred client’s payment is confirmed by billing.</Note>
        </Modal>
      )}
    </>
  )
}
