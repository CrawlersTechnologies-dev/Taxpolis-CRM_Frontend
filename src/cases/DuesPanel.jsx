import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { Field, Modal, Note, Panel, Pill, toast } from '../ui'

const usd = v => '$' + Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const ST = { open: ['Open', 'amber'], helping: ['Support helping', 'blue'], cleared: ['Cleared', 'green'] }

export function RecordDues({ k, d, methods, onClose, onSaved }) {
  const cur = d?.dues
  return (
    <Modal title={'IRS / state dues · ' + k.clientName} submit="Save" onClose={onClose} onSubmit={async v => {
      const fed = +v.fed || 0, state = +v.state || 0
      if (fed + state <= 0) return 'Enter the federal or state amount.'
      const r = await apiPost(`/api/cases/${k.id}/dues`, { fed, state, method: v.method, note: v.note.trim() })
      toast('Dues saved' + (v.method === 'support' ? ' · Support has been told' : ''), 'check')
      onSaved(r, v.method)
    }}>
      <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>The client owes tax after filing. Record the amounts and how they will pay.</div>
      <div className="kv2">
        <Field label="Federal amount ($)"><input className="inp num" type="number" min="0" step="1" name="fed" defaultValue={cur?.fed || ''} /></Field>
        <Field label="State amount ($)"><input className="inp num" type="number" min="0" step="1" name="state" defaultValue={cur?.state || ''} /></Field>
      </div>
      <Field label="How will the client pay?"><select className="inp" name="method" defaultValue={cur?.method || 'support'}>{Object.entries(methods).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
      <Field label="Note for Support"><input className="inp" name="note" defaultValue={cur?.note || ''} placeholder="e.g. Wants to pay after the refund from the other return" /></Field>
    </Modal>
  )
}

function DebitModal({ k, d, onClose, onSaved }) {
  const b = d.debit || {}
  const [same, setSame] = useState(false)
  return (
    <Modal title={'IRS direct debit · ' + k.clientName} wide submit={b.set_at ? 'Save' : 'Save and tell the CPA'} onClose={onClose} onSubmit={async v => {
      const fed = +v.fed || 0, state = +v.state || 0
      if (fed + state <= 0) return 'Enter the federal or state amount.'
      if (!v.authorised) return 'Tick the box once the client has authorised the debit.'
      if (!v.date) return 'Pick the debit date.'
      const body = { fed, state, date: v.date, via: v.via, authorised: true, same }
      if (!same) {
        if (!v.holder.trim() || !v.bank.trim()) return 'Add the account holder and bank name.'
        if (!/^\d{9}$/.test(v.routing.trim()) && !b.last4) return 'Routing number must be 9 digits.'
        Object.assign(body, { holder: v.holder.trim(), bank: v.bank.trim(), routing: v.routing.trim(), type: v.type, account: v.account.trim(), account2: v.account2.trim() })
      }
      const r = await apiPut(`/api/cases/${k.id}/dues/debit`, body)
      toast(b.set_at ? 'Saved' : 'Saved · the CPA has been told', 'lock')
      onSaved(r)
    }}>
      <Note icon="lock">The client has asked the IRS to take what they owe straight from their bank account. Collect the account here; the CPA adds it to the return (electronic funds withdrawal) when filing. Stored encrypted.</Note>
      <div className="kv2">
        <Field label="Federal amount ($)"><input className="inp num" type="number" min="0" step="1" name="fed" defaultValue={b.fed ?? d.dues?.fed ?? ''} /></Field>
        <Field label="State amount ($)"><input className="inp num" type="number" min="0" step="1" name="state" defaultValue={b.state ?? d.dues?.state ?? ''} /></Field>
      </div>
      <label style={{ display: 'block', margin: '4px 0 8px' }}><input type="checkbox" checked={same} onChange={e => setSame(e.target.checked)} /> Same account as the refund (if one is on file)</label>
      {!same && (
        <>
          <div className="kv2">
            <Field label="Account holder *"><input className="inp" name="holder" defaultValue={b.holder || k.clientName} /></Field>
            <Field label="Bank name *"><input className="inp" name="bank" defaultValue={b.bank || ''} placeholder="e.g. Chase" /></Field>
            <Field label="Routing number (9 digits) *"><input className="inp mono" type="password" name="routing" inputMode="numeric" maxLength={9} autoComplete="off" placeholder={b.last4 ? 'On file · re-enter to change' : ''} /></Field>
            <Field label="Account type *"><select className="inp" name="type" defaultValue={b.type || 'Checking'}><option>Checking</option><option>Savings</option></select></Field>
            <Field label="Account number *"><input className="inp mono" type="password" name="account" inputMode="numeric" autoComplete="off" placeholder={b.last4 ? '····' + b.last4 + ' · re-enter to change' : ''} /></Field>
            <Field label="Confirm account number *"><input className="inp mono" type="password" name="account2" inputMode="numeric" autoComplete="off" /></Field>
          </div>
        </>
      )}
      <div className="kv2">
        <Field label="Debit date *"><input className="inp" type="date" name="date" defaultValue={b.date || ''} /></Field>
        <Field label="Client agreed by *"><select className="inp" name="via" defaultValue={b.via || 'Phone call'}>{d.via.map(x => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <label><input type="checkbox" name="authorised" defaultChecked={!!b.set_at} /> The client authorised the IRS to debit this account for the balance due</label>
    </Modal>
  )
}

function Reveal({ k, field, onClose }) {
  const [shown, setShown] = useState(null)
  return (
    <Modal title={'Reveal the ' + field + ' number'} submit="Reveal" onClose={onClose} onSubmit={async v => {
      const r = await apiPost(`/api/cases/${k.id}/dues/debit/reveal`, { field, reason: v.reason })
      setShown(r.value)
      setTimeout(() => { setShown(null); onClose() }, 20000)
      return false
    }}>
      {shown ? <div className="mono b nocopy" style={{ fontSize: 16 }}>{shown} <span className="muted" style={{ fontSize: 11 }}>· hides in 20 s</span></div> : (
        <>
          <Field label="Why do you need to see it? *"><input className="inp" name="reason" autoFocus placeholder="e.g. Entering it on the return" autoComplete="off" /></Field>
          <Note icon="shield">Saved in the audit log with your name. Shown for 20 seconds and never stored in your browser.</Note>
        </>
      )}
    </Modal>
  )
}

// On the case page: the dues Billing recorded, Support's progress, and the IRS direct debit.
export default function DuesPanel({ k, askNow, onAsked, reload }) {
  const [d, setD] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet(`/api/cases/${k.id}/dues`).then(setD, () => setD(null)), [k.id])
  useEffect(() => { load() }, [load, k.status])
  useEffect(() => { if (askNow && d?.can.record && !d.dues) setDialog('record') }, [askNow, d])
  if (!d) return null
  const x = d.dues
  if (!x && !d.can.record) return null
  const fire = async (fn, msg) => { try { const r = await fn(); setD(r); toast(msg); reload?.() } catch (e) { toast(e.message, 'alert') } }
  const status = (action, extra) => apiPost(`/api/cases/${k.id}/dues/status`, { action, ...extra })
  const ask = d.can.record && !x && k.status !== 'closed'
  const db = d.debit

  return (
    <>
      <Panel title="IRS / state dues" right={x ? <Pill tone={ST[x.status][1]}>{ST[x.status][0]}</Pill> : null}>
        {!x ? (
          <>
            <div className="muted" style={{ fontSize: 12.5 }}>Does the client owe the IRS or the state? Record it so Support can help, or set up a direct debit.</div>
            {ask && <button className="btn sm" style={{ marginTop: 8 }} onClick={() => setDialog('record')}>Record dues</button>}
          </>
        ) : (
          <>
            <div className="kv">
              {x.fed > 0 && <div className="row sb"><span className="muted">Federal</span><b className="num bad">{usd(x.fed)}</b></div>}
              {x.state > 0 && <div className="row sb"><span className="muted">State</span><b className="num bad">{usd(x.state)}</b></div>}
              <div className="row sb"><span className="muted">How</span><span style={{ textAlign: 'right', maxWidth: 240 }}>{x.method_label}</span></div>
              {x.note && <div className="row sb"><span className="muted">Note</span><span style={{ textAlign: 'right' }}>{x.note}</span></div>}
              {x.owner && <div className="row sb"><span className="muted">Support</span><span>{x.owner}</span></div>}
              {x.status === 'cleared' && <div className="row sb"><span className="muted">Cleared</span><span style={{ textAlign: 'right' }}>{x.how}{x.cleared_note ? ' · ' + x.cleared_note : ''}</span></div>}
            </div>
            <div className="btns" style={{ marginTop: 10 }}>
              {d.can.record && x.status !== 'cleared' && <button className="btn xs" onClick={() => setDialog('record')}>Edit</button>}
              {d.can.debit && <button className="btn xs" onClick={() => setDialog('debit')}>{db ? 'IRS direct debit' : 'Set up IRS direct debit'}</button>}
              {d.can.support && x.status === 'open' && <button className="btn xs" onClick={() => fire(() => status('help'), 'You’re helping with the dues')}>Start helping</button>}
              {d.can.support && x.status !== 'cleared' && <button className="btn xs pri" onClick={() => setDialog('clear')}>Dues cleared</button>}
              {d.can.support && x.status === 'cleared' && <button className="btn xs ghost" onClick={() => fire(() => status('reopen'), 'Dues reopened')}>Reopen</button>}
            </div>
          </>
        )}
      </Panel>
      {db && (
        <Panel title="IRS direct debit · balance due" right={<Pill tone="blue">Client authorised</Pill>}>
          <div className="kv" style={{ fontSize: 13 }}>
            <div className="row sb"><span className="muted">Amount</span><b>{[db.fed ? 'Federal ' + usd(db.fed) : '', db.state ? 'State ' + usd(db.state) : ''].filter(Boolean).join(' · ')}</b></div>
            <div className="row sb"><span className="muted">Account</span><span>{db.bank} · {db.type} ····{db.last4}{db.same ? ' (refund account)' : ''}</span></div>
            <div className="row sb"><span className="muted">Debit date</span><span>{db.date}</span></div>
            <div className="row sb"><span className="muted">On the return</span>{db.entered ? <Pill tone="green">Added by {db.entered.by}</Pill> : <Pill tone="amber">Not yet</Pill>}</div>
          </div>
          <div className="btns" style={{ marginTop: 10 }}>
            {d.can.added && <button className="btn sm pri" onClick={() => fire(() => apiPost(`/api/cases/${k.id}/dues/debit/added`), 'Marked · Billing told')}>Added to the return</button>}
            {d.can.reveal && <><button className="btn xs soft" onClick={() => setDialog('rev-routing')}>Reveal routing</button><button className="btn xs soft" onClick={() => setDialog('rev-account')}>Reveal account</button></>}
          </div>
        </Panel>
      )}
      {dialog === 'record' && <RecordDues k={k} d={d} methods={d.methods} onClose={() => { setDialog(null); onAsked?.() }} onSaved={(r, method) => { setD(r); setDialog(method === 'debit' ? 'debit' : null); onAsked?.(); reload?.() }} />}
      {dialog === 'debit' && <DebitModal k={k} d={d} onClose={() => setDialog(null)} onSaved={r => { setD(r); setDialog(null); reload?.() }} />}
      {dialog === 'clear' && (
        <Modal title={'Dues cleared · ' + k.clientName} submit="Mark cleared" onClose={() => setDialog(null)} onSubmit={async v => { setD(await status('clear', { how: v.how, note: v.note.trim() })); toast('Dues cleared · Billing told'); reload?.() }}>
          <Field label="How was it paid? *"><select className="inp" name="how">{d.how.map(h => <option key={h}>{h}</option>)}</select></Field>
          <Field label="Confirmation / note"><input className="inp" name="note" placeholder="e.g. Direct Pay confirmation 4F7K-29XQ, paid 2 Nov" /></Field>
        </Modal>
      )}
      {dialog?.startsWith('rev-') && <Reveal k={k} field={dialog.slice(4)} onClose={() => setDialog(null)} />}
    </>
  )
}
