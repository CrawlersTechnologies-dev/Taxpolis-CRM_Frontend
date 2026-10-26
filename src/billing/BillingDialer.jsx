import { useEffect, useRef, useState } from 'react'
import { useDemo } from '../demo/store'
import { localInfo } from '../demo/people'
import { invPaid, invTotal, money, quoteTotal, staffName, actor } from '../demo/cases'
import { FilterBar } from '../demo/parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import { StPill, useCases, usePhone } from '../cases/parts'

const SETS = [['all', 'All'], ['est', 'Discuss estimate', k => k.status === 'billing'], ['pay', 'Payment pending', k => k.status === 'invoiced'],
  ['bank', 'Bank details', k => !k.bank && ['paid', 'billing', 'invoiced'].includes(k.status)]]
const OUTCOMES = ['Connected · discussed estimate', 'Promised to pay', 'Bank details collected', 'Call back later', 'No answer', 'Wrong number', 'Ticket needed']
const initials = n => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const why = k => (k.status === 'billing' ? 'Discuss the estimate and send the payment link'
  : k.status === 'invoiced' ? `Payment pending ${money(invTotal(k) - invPaid(k))} · link sent ${ago(k.invoice.sharedAt)}` : 'Collect refund bank details')

// Billing → Auto dialer (demo data): call clients one after another about estimates, payments and bank details.
export default function BillingDialer({ head, me, onGo }) {
  const { mine, update } = useCases(me)
  const phone = usePhone(me)
  const [leads] = useDemo('leads')
  const [filter, setFilter] = useState('all')
  const [sel, setSel] = useState(null)
  const [auto, setAuto] = useState(true)
  const [done, setDone] = useState([])
  const [calling, setCalling] = useState(null)
  const by = actor(me)

  const queueFor = f => {
    const base = mine.filter(k => ['billing', 'invoiced', 'paid'].includes(k.status))
    const set = SETS.find(s => s[0] === f)
    const list = set[2] ? base.filter(set[2]) : base.filter(k => k.status !== 'paid' || !k.bank)
    return list.filter(k => { const l = leads.find(x => x.id === k.leadId); return !l || (l.consent.call && l.status !== 'dnc') })
      .sort((a, b) => (a.calls[0]?.t || 0) - (b.calls[0]?.t || 0) || a.statusSince - b.statusSince)
  }
  const Q = queueFor(filter)
  const k = Q.find(x => x.id === sel) || Q.find(x => !done.includes(x.id)) || Q[0]
  const li = k && localInfo(k.state)

  function afterCall(c) {
    const finished = [...done, c.id]
    setDone(finished)
    const n = queueFor(filter).find(x => !finished.includes(x.id))
    setSel(n ? n.id : null)
    if (n && auto) setTimeout(() => { toast(`Calling ${n.clientName}…`, 'phone'); setCalling(n.id) }, 900)
  }

  return (
    <>
      {head()}
      <FilterBar value={filter} onValue={f => { setFilter(f); setSel(null) }} chips={SETS.map(([f, l]) => [f, l, queueFor(f).length])} />
      <div className="bd-grid">
        <div className="stack">
          <label className="bd-auto"><input type="checkbox" className="chk" checked={auto} onChange={e => setAuto(e.target.checked)} />
            <span><b>Auto-call next</b><div className="muted" style={{ fontSize: 12 }}>After you save a call, the next client is dialled automatically.</div></span></label>
          <Panel title={'Queue · ' + Q.length} flush>
            {Q.length ? Q.map((x, i) => (
              <div key={x.id} className={'bd-q' + (k && x.id === k.id ? ' on' : '') + (done.includes(x.id) ? ' done' : '')} onClick={() => setSel(x.id)}>
                <span className="cm-n">{i + 1}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="b">{x.clientName}</div>
                  <div className="muted" style={{ fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{why(x)}</div>
                </div>
                {done.includes(x.id) && <Pill tone="green">Called</Pill>}
              </div>
            )) : <Empty title="Empty" />}
          </Panel>
        </div>
        <div>
          {k ? (
            <Panel title={k.clientName} right={<span className="mono muted" style={{ fontSize: 12 }}>{k.fileNo || k.id}</span>}>
              <div className="row sb" style={{ marginBottom: 12 }}>
                <div>
                  <div className="mono nocopy" style={{ fontSize: 15 }}>{phone(k.phone)}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{k.state} · their time {li.t} {li.z}{!li.ok && <> · <b className="bad">outside calling hours</b></>}</div>
                </div>
                <StPill k={k} />
              </div>
              <Note icon="phone" tone="blue"><b>Why call:</b> {why(k)}</Note>
              {k.quote && (
                <div style={{ marginTop: 12 }}>
                  <div className="tw"><table className="t dense">
                    <thead><tr><th>Estimate</th><th className="r">Amount</th></tr></thead>
                    <tbody>{k.quote.lines.map(l => <tr key={l.svc}><td>{l.svc}</td><td className="r"><span className="num">{money(l.amt, 1)}</span></td></tr>)}</tbody>
                  </table></div>
                  <div className="row sb" style={{ marginTop: 10, fontSize: 13 }}><span className="muted">Filing fee</span><b>{money(k.invoice ? invTotal(k) : quoteTotal(k), 1)}</b></div>
                </div>
              )}
              {k.calls.length > 0 && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>Last call: {k.calls[0].out} · {ago(k.calls[0].t)} · {staffName(k.calls[0].by)}{k.calls[0].notes ? ' · ' + k.calls[0].notes : ''}</div>}
              <div className="btns" style={{ marginTop: 16 }}>
                <button className="btn pri" onClick={() => { setSel(k.id); setCalling(k.id) }}><Icon name="phone" />Call now</button>
                <button className="btn" onClick={() => afterCall(k)}>Skip</button>
                <button className="btn ghost" onClick={() => onGo('case/' + k.id)}>Open case</button>
                <button className="btn ghost" onClick={() => navigator.clipboard?.writeText(k.quote ? k.quote.lines.map(l => `${l.svc}: ${money(l.amt)}`).join('\n') : '').then(() => toast('Estimate copied'))}><Icon name="file" />Copy estimate</button>
              </div>
            </Panel>
          ) : <Panel><Empty title="Queue is empty">No clients to call in this list.</Empty></Panel>}
        </div>
      </div>
      {calling && (() => {
        const c = mine.find(x => x.id === calling)
        return c && <CallModal c={c} onClose={() => setCalling(null)} onSave={(out, notes, dur) => {
          update(c.id, x => ({
            ...x, bank: out === 'Bank details collected' ? true : x.bank, calls: [{ t: Date.now(), by, dur, out, notes }, ...x.calls],
            history: [...x.history, { t: Date.now(), kind: 'call', text: `Call by ${staffName(by)} · ${out}${notes ? ' · ' + notes : ''}`, by }],
          }))
          toast('Call saved', 'phone')
          afterCall(c)
        }} />
      })()}
    </>
  )
}

// A simulated call: ringing, then connected with a timer, then the outcome form.
function CallModal({ c, onClose, onSave }) {
  const li = localInfo(c.state)
  const [phase, setPhase] = useState('ring')
  const [secs, setSecs] = useState(0)
  const t0 = useRef(Date.now())
  const timer = useRef(null)
  const ring = useRef(null)

  useEffect(() => {
    ring.current = setTimeout(() => {
      setPhase('live'); t0.current = Date.now()
      timer.current = setInterval(() => setSecs(Math.round((Date.now() - t0.current) / 1000)), 500)
    }, 2200)
    return () => { clearTimeout(ring.current); clearInterval(timer.current) }
  }, [])
  const end = () => { clearTimeout(ring.current); clearInterval(timer.current); setPhase(p => (p === 'live' ? 'done' : 'noanswer')) }
  const ended = phase === 'done' || phase === 'noanswer'
  const clock = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`

  return (
    <Modal title={'Call ' + c.clientName} submit="Save call" onClose={onClose} onSubmit={v => {
      if (!ended) return 'End the call first.'
      onSave(v.out, v.notes.trim(), phase === 'done' && secs > 3 ? secs : 0)
    }}>
      {!ended ? (
        <div className={'call-ui' + (phase === 'ring' ? ' ring' : '')}>
          <div className="av">{initials(c.clientName)}</div>
          <div className="b">{c.clientName}</div>
          <div className="mono nocopy muted" style={{ fontSize: 12.5 }}>{c.phone}</div>
          <div className="tm">{phase === 'ring' ? 'Calling…' : clock}</div>
          <div className="st">{phase === 'ring' ? `Local time ${li.t} ${li.z} · recorded for quality` : 'Connected · recording'}</div>
          <div className="btns" style={{ justifyContent: 'center', marginTop: 10 }}><button type="button" className="btn dan" onClick={end}><Icon name="phone" />End call</button></div>
        </div>
      ) : (
        <>
          <div className="muted" style={{ fontSize: 12.5 }}>{phase === 'noanswer' ? 'No answer' : `Call ended · ${clock}`}</div>
          <Field label="Outcome"><select className="inp" name="out" defaultValue={phase === 'noanswer' ? 'No answer' : OUTCOMES[0]}>{OUTCOMES.map(o => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Notes"><textarea className="inp" name="notes" placeholder="What did you discuss?" /></Field>
        </>
      )}
    </Modal>
  )
}
