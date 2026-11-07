import { useState } from 'react'
import { apiGet, apiPost } from '../api'
import { ST } from '../caseutil'
import { Field, Modal, Note, Panel, toast } from '../ui'

const post = (k, body) => apiPost(`/api/admin/cases/${k.id}/override`, body)

function Reason() {
  return <Field label="Reason (saved with the change) *"><input className="inp" name="reason" maxLength={200} placeholder="e.g. Entered on the wrong file" /></Field>
}

// Owner → corrections on a case: who has it, which stage, the return, the invoice and wrong payments.
// The normal screens follow the workflow; these fix mistakes, and every change is written to the history and audit log.
export default function OwnerTools({ k, onChanged }) {
  const [dlg, setDlg] = useState(null)
  const [agents, setAgents] = useState([])
  const done = msg => { toast(msg, 'check'); onChanged() }
  const open = async name => {
    if (name === 'agent' && !agents.length) {
      try { setAgents((await apiGet('/api/leads/meta')).agents) } catch (e) { return toast(e.message, 'alert') }
    }
    setDlg(name)
  }
  const inv = k.invoice
  const payments = inv?.payments || []
  const run = (body, msg) => async v => {
    if (!(v.reason || '').trim()) return 'Give the reason.'
    await post(k, { ...body(v), reason: v.reason }); done(msg)
  }
  return (
    <Panel title="Owner controls">
      <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>For corrections only. Each change needs a reason and is saved in the file history and the audit log.</div>
      <div className="btns" style={{ flexWrap: 'wrap' }}>
        <button className="btn xs" onClick={() => open('agent')}>Change agent</button>
        <button className="btn xs" onClick={() => open('status')}>Move stage</button>
        <button className="btn xs" onClick={() => open('details')}>Return type &amp; year</button>
        {inv && <button className="btn xs" onClick={() => open('invoice')}>Correct invoice</button>}
        {payments.length > 0 && <button className="btn xs" onClick={() => open('pay')}>Remove a payment</button>}
      </div>

      {dlg === 'agent' && (
        <Modal title="Change agent" submit="Change" onClose={() => setDlg(null)} onSubmit={run(v => ({ action: 'agent', agent: +v.agent }), 'Agent changed')}>
          <Field label="New agent"><select className="inp" name="agent" defaultValue="">{[<option key="" value="">Choose…</option>, ...agents.filter(a => a.id !== k.agentId).map(a => <option key={a.id} value={a.id}>{a.name}</option>)]}</select></Field>
          <Reason /><div className="muted" style={{ fontSize: 12 }}>The lead moves to the new agent too, and both agents are told.</div>
        </Modal>
      )}
      {dlg === 'status' && (
        <Modal title="Move to another stage" submit="Move" onClose={() => setDlg(null)} onSubmit={run(v => ({ action: 'status', status: v.status }), 'Stage changed')}>
          <Note icon="alert" tone="amber">This skips the normal checks. Use it to undo a step taken by mistake.</Note>
          <Field label="Stage"><select className="inp" name="status" defaultValue={k.status}>{Object.entries(ST).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}</select></Field>
          <Reason />
        </Modal>
      )}
      {dlg === 'details' && (
        <Modal title="Return type and tax year" submit="Save" onClose={() => setDlg(null)} onSubmit={run(v => ({ action: 'details', return_type: v.ret, tax_year: v.year }), 'Return details changed')}>
          <Field label="Return type"><input className="inp" name="ret" defaultValue={k.ret} maxLength={100} /></Field>
          <Field label="Tax year"><input className="inp num" name="year" type="number" defaultValue={k.taxYear} /></Field>
          <Reason />
        </Modal>
      )}
      {dlg === 'invoice' && (
        <Modal title={'Correct invoice ' + inv.id} submit="Save" onClose={() => setDlg(null)} onSubmit={run(v => ({ action: 'invoice', fee: v.fee, discount: v.disc || 0 }), 'Invoice corrected')}>
          <div className="kv2">
            <Field label="Fee ($)"><input className="inp num" name="fee" type="number" step="0.01" min="0" defaultValue={inv.fee} /></Field>
            <Field label="Discount ($)"><input className="inp num" name="disc" type="number" step="0.01" min="0" defaultValue={inv.discount || 0} /></Field>
          </div>
          <Reason />
        </Modal>
      )}
      {dlg === 'pay' && (
        <Modal title="Remove a payment" submit="Remove" danger onClose={() => setDlg(null)} onSubmit={run(v => ({ action: 'void_payment', payment: +v.pay }), 'Payment removed')}>
          <Note icon="alert" tone="amber">Only for a payment recorded by mistake. Card payments made through Stripe must be refunded in Stripe instead.</Note>
          <Field label="Payment"><select className="inp" name="pay" defaultValue="">{[<option key="" value="">Choose…</option>, ...payments.filter(p => !p.card).map(p => <option key={p.id} value={p.id}>{'$' + Number(p.amt).toFixed(2)} · {p.method} · {new Date(p.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</option>)]}</select></Field>
          <Reason />
        </Modal>
      )}
    </Panel>
  )
}
