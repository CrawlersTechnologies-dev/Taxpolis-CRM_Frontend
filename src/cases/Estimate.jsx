import { useState } from 'react'
import { apiPost } from '../api'
import { money } from '../caseutil'
import { Icon, Panel, Pill, toast } from '../ui'

// The CPA's tax planning estimate (prototype: CPA TAX PLANNING ESTIMATES + 104_feerange).
// Up to six tables (for example TP and SP) of expected refund (positive) or amount due (negative), the fee Taxpolis charges, and versions.
const MAX = 6
const HEADS = ['Tax planning estimation', 'Tax estimate', 'Amended return estimate', 'Prior year estimate', 'Business return estimate', 'State return estimate']
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const fa = v => { v = +v || 0; const a = Math.abs(v); const s = Number.isInteger(a) ? money(a) : money(a, 1); return v < 0 ? '(' + s + ')' : s }
const total = t => t.rows.reduce((a, r) => a + (+r.a || 0), 0)
const totLbl = v => (v < 0 ? 'Total Due' : 'Total Refund')
const headOf = t => t.head || HEADS[0]
const fullHead = t => headOf(t) + (t.title ? ' – ' + t.title : '')

function EstTable({ t }) {
  const T = total(t)
  return (
    <div className="est-t"><div className="h">{fullHead(t)}</div>
      <table><thead><tr><th>Particulars</th><th>Amount</th></tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i}><td>{r.p}</td><td className={r.a < 0 ? 'amt-neg' : ''}>{fa(r.a)}</td></tr>)}
          <tr className="tot"><td>{totLbl(T)}</td><td className={T < 0 ? 'amt-neg' : 'amt-pos'}>{fa(T)}</td></tr></tbody></table>
    </div>
  )
}

// Old and new figures side by side: what changed between two versions.
function Compare({ a, b }) {
  const keys = []
  const val = (v, title, p) => { const T = v.tables.find(x => x.title === title); if (!T) return null; if (p === '__tot') return total(T); const r = T.rows.find(x => x.p === p); return r ? +r.a : null }
  ;[...a.tables, ...b.tables].forEach(t => [...t.rows.map(r => r.p), '__tot'].forEach(p => { if (!keys.some(x => x[0] === t.title && x[1] === p)) keys.push([t.title, p]) }))
  const rows = keys.map(([title, p]) => {
    const x = val(a, title, p), y = val(b, title, p), df = (y || 0) - (x || 0)
    const ch = x === null ? 'Added' : y === null ? 'Removed' : df ? (df > 0 ? '+' : '−') + fa(Math.abs(df)) : '—'
    return <tr key={title + '|' + p} className={ch !== '—' ? 'diff' : ''}><td>{title}</td><td>{p === '__tot' ? <b>Total</b> : p}</td>
      <td className={x < 0 ? 'amt-neg' : ''} style={{ textAlign: 'right' }}>{x === null ? '—' : fa(x)}</td><td className={y < 0 ? 'amt-neg' : ''} style={{ textAlign: 'right' }}>{y === null ? '—' : fa(y)}</td>
      <td className="chg" style={{ textAlign: 'right' }}>{ch}</td></tr>
  })
  const feeRow = a.fee != null && b.fee != null && a.fee !== b.fee
  return (
    <div className="tbl-wrap" style={{ overflow: 'auto' }}><table className="tbl dense est-cmp">
      <thead><tr><th>Estimate</th><th>Particulars</th><th style={{ textAlign: 'right' }}>v{a.v} (previous)</th><th style={{ textAlign: 'right' }}>v{b.v} (now)</th><th style={{ textAlign: 'right' }}>Change</th></tr></thead>
      <tbody>{rows}{feeRow && <tr className="diff"><td colSpan={2}><b>Estimation fee</b></td><td style={{ textAlign: 'right' }}>{money(a.fee)}</td><td style={{ textAlign: 'right' }}>{money(b.fee)}</td>
        <td className="chg" style={{ textAlign: 'right' }}>{b.fee > a.fee ? '+' : '−'}{money(Math.abs(b.fee - a.fee))}</td></tr>}</tbody></table></div>
  )
}

function View({ k, est, onRevise }) {
  const V = est.versions, v = V[V.length - 1], prev = V.length > 1 ? V[V.length - 2] : null
  return (
    <Panel title="Tax planning estimate" right={V.length > 1 ? <Pill tone="amber">Revised · v{v.v}</Pill> : <Pill tone="blue">v1</Pill>}
      sub={'Prepared by ' + v.by + ' (CPA) · ' + fdt(v.t)}>
      <div className="est-grid">{v.tables.map((t, i) => <EstTable key={i} t={t} />)}</div>
      <div className="est-kv">
        <div><div className="k">Estimation fee</div><div className="v b num">{v.fee == null ? <span className="muted">Hidden for your team</span> : money(v.fee)}
          {prev && prev.fee != null && prev.fee !== v.fee && <> <span className="muted" style={{ fontWeight: 500, textDecoration: 'line-through' }}>{money(prev.fee)}</span></>}</div></div>
        <div><div className="k">Last year fee</div><div className="v num">{v.lastFee != null ? money(v.lastFee) : <span className="muted">Not known</span>}</div></div>
        {v.lastRemarks && <div className="full"><div className="k">Last year fee remarks</div><div className="v">{v.lastRemarks}</div></div>}
        {v.details && <div className="full"><div className="k">Details needed from the client</div><div className="v">{v.details}</div></div>}
        {v.note && <div className="full"><div className="k">Note for billing</div><div className="v">{v.note}</div></div>}
        {v.chg && <div className="full"><div className="k">What changed in v{v.v}</div><div className="v">{v.chg}</div></div>}
      </div>
      {est.can.revise && <div className="btns" style={{ marginTop: 14 }}><button className="btn sm soft" onClick={onRevise}><Icon name="gear" />Revise estimate</button></div>}
      {V.length > 1 && (
        <details className="est-hist" open={false}>
          <summary>Estimate history <span className="muted" style={{ fontWeight: 500 }}>· {V.length} versions · what changed</span></summary>
          <div className="in">
            <div className="sub-h" style={{ margin: '4px 0 8px' }}>v{prev.v} → v{v.v} comparison</div>
            <Compare a={prev} b={v} />
            {V.slice().reverse().map(x => (
              <details className="est-ver" key={x.v}>
                <summary><Pill tone={x === v ? 'blue' : ''}>v{x.v}</Pill><b>{x === v ? 'Current' : 'Previous'}</b><span className="muted">{x.by} · {fdt(x.t)}{x.fee != null ? ' · fee ' + money(x.fee) : ''}</span></summary>
                <div style={{ marginTop: 10 }}>{x.chg && <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>{x.chg}</div>}
                  <div className="est-grid">{x.tables.map((t, i) => <EstTable key={i} t={t} />)}</div></div>
              </details>
            ))}
          </div>
        </details>
      )}
    </Panel>
  )
}

const blankTable = k => ({ head: HEADS[0], title: '', rows: [{ p: 'Federal', a: '' }, { p: 'State' + (k.state ? ' (' + k.state + ')' : ''), a: '' }] })

function Editor({ k, est, revising, onDone, onCancel }) {
  const prev = revising ? est.versions[est.versions.length - 1] : null
  const [tables, setTables] = useState(() => (prev ? prev.tables.map(t => ({ ...t, rows: t.rows.map(r => ({ ...r })) })) : [{ ...blankTable(k), title: 'TP' }]))
  const [f, setF] = useState(() => ({ fee: prev?.fee ?? '', feeMin: prev?.feeMin ?? '', feeMax: prev?.feeMax ?? '', lastFee: prev?.lastFee ?? '', lastRemarks: prev?.lastRemarks ?? '',
    details: prev?.details ?? '', note: prev ? '' : 'Based on the approved documents. No amendments needed.' }))
  const [busy, setBusy] = useState(false)
  const setT = (i, p) => setTables(ts => ts.map((t, n) => (n === i ? { ...t, ...p } : t)))
  const setR = (i, j, p) => setTables(ts => ts.map((t, n) => (n === i ? { ...t, rows: t.rows.map((r, m) => (m === j ? { ...r, ...p } : r)) } : t)))
  const g = key => ({ value: f[key], onChange: e => setF({ ...f, [key]: e.target.value }) })
  const [custom, setCustom] = useState({}) // which tables are typing their own heading

  async function send() {
    if (!(+f.fee > 0)) return toast('Enter the estimation fee', 'alert')
    if (revising && !f.note.trim()) return toast('Say what changed so Billing can explain it to the client', 'alert')
    const n = v => (v === '' || v == null ? null : +v)
    setBusy(true)
    try {
      await onDone({ tables, fee: +f.fee, fee_min: n(f.feeMin), fee_max: n(f.feeMax), last_fee: n(f.lastFee), last_remarks: f.lastRemarks, details: f.details, note: revising ? '' : f.note, change: revising ? f.note : '' })
    } finally { setBusy(false) }
  }

  return (
    <Panel title={revising ? 'Revise estimate' : 'Tax planning estimate'} right={<Pill tone="blue">{revising ? 'Draft v' + (prev.v + 1) : 'Draft'}</Pill>}
      sub={revising ? 'Billing sees the previous and the new figures side by side.' : `Add up to ${MAX} estimates for this client. Pick a heading for each and name it, e.g. TP or SP. Totals are calculated automatically.`}>
      {tables.map((t, i) => {
        const T = total(t)
        const known = HEADS.includes(headOf(t)) && !custom[i]
        return (
          <div className="est-ed" key={i}>
            <div className="hd">
              {known
                ? <select className="inp" style={{ width: 'auto', maxWidth: '52%', height: 34, fontWeight: 700, color: '#068EF1' }} aria-label="Estimate heading" value={headOf(t)}
                  onChange={e => (e.target.value === '__custom' ? (setCustom({ ...custom, [i]: true }), setT(i, { head: '' })) : setT(i, { head: e.target.value }))}>
                  {HEADS.map(h => <option key={h}>{h}</option>)}<option value="__custom">+ Custom heading…</option></select>
                : <input className="inp" style={{ maxWidth: '52%', fontWeight: 700 }} aria-label="Custom heading" maxLength={60} autoFocus placeholder="Heading" value={t.head} onChange={e => setT(i, { head: e.target.value })} />}
              <span className="pre">–</span>
              <input className="inp" maxLength={60} placeholder="Name (optional), e.g. TP or SP (Shweta)" aria-label={`Estimate ${i + 1} name`} value={t.title} onChange={e => setT(i, { title: e.target.value })} />
              {tables.length > 1 && <button type="button" className="icon-btn" aria-label={`Remove estimate ${i + 1}`} onClick={() => setTables(tables.filter((_, n) => n !== i))}><Icon name="x" /></button>}
            </div>
            <div className="rw"><span className="lbl">Particulars</span><span className="lbl" style={{ textAlign: 'right' }}>Amount ($)</span><span /></div>
            {t.rows.map((r, j) => (
              <div className="rw" key={j}>
                <input className="inp" maxLength={60} placeholder="e.g. Federal" aria-label="Particular" value={r.p} onChange={e => setR(i, j, { p: e.target.value })} />
                <input className={'inp num ' + (+r.a < 0 ? 'amt-neg' : '')} type="number" step="0.01" placeholder="0" style={{ textAlign: 'right' }} aria-label="Amount" value={r.a} onChange={e => setR(i, j, { a: e.target.value })} />
                <button type="button" className="icon-btn" aria-label="Remove row" onClick={() => (t.rows.length < 2 ? toast('Keep at least one row', 'alert') : setT(i, { rows: t.rows.filter((_, m) => m !== j) }))}><Icon name="x" /></button>
              </div>
            ))}
            <div className="ft"><button type="button" className="btn xs ghost" onClick={() => setT(i, { rows: [...t.rows, { p: '', a: '' }] })}><Icon name="plus" />Add row</button>
              <b className={T < 0 ? 'amt-neg' : 'amt-pos'}>{totLbl(T)} {fa(T)}</b></div>
          </div>
        )
      })}
      <div className="row sb" style={{ marginBottom: 14 }}>
        {tables.length < MAX
          ? <button type="button" className="btn sm" onClick={() => setTables([...tables, blankTable(k)])}><Icon name="plus" />Add another estimate <span className="muted" style={{ fontWeight: 500 }}>· {tables.length} of {MAX}</span></button>
          : <span className="muted" style={{ fontSize: 12.5 }}>Maximum of {MAX} estimates per client.</span>}
        <span className="muted" style={{ fontSize: 12 }}>Refunds as positive numbers, amounts due as negative (e.g. -11012).</span>
      </div>
      <div className="est-fees">
        <div className="field"><label>Estimation fee ($) *</label><input className="inp num" type="number" min="0" step="1" placeholder="e.g. 350" {...g('fee')} /></div>
        <div className="field"><label>Last year fee ($)</label><input className="inp num" type="number" min="0" step="1" placeholder="If known" {...g('lastFee')} /></div>
        <div className="field"><label>Minimum fee ($)</label><input className="inp num" type="number" min="0" step="1" placeholder="Lowest we accept" {...g('feeMin')} /></div>
        <div className="field"><label>Maximum fee ($)</label><input className="inp num" type="number" min="0" step="1" placeholder="Start the pitch here" {...g('feeMax')} /></div>
        <div className="field full"><label>Last year fee remarks</label><input className="inp" maxLength={300} placeholder="e.g. Filed with another preparer, paid $300" {...g('lastRemarks')} /></div>
        <div className="field full"><label>Details needed from the client</label><textarea className="inp" style={{ minHeight: 60 }} placeholder="Anything missing before filing, e.g. 1099-INT from Chase" {...g('details')} /></div>
        <div className="field full"><label>{revising ? 'What changed (shown to Billing) *' : 'Note for billing'}</label>
          <textarea className="inp" style={{ minHeight: 60 }} placeholder={revising ? 'e.g. Client sent a corrected W-2' : 'Anything Billing should know when discussing with the client'} {...g('note')} /></div>
      </div>
      <div className="btns" style={{ marginTop: 14 }}>
        <button type="button" className="btn pri" disabled={busy} onClick={send}><Icon name="send" />{revising ? `Save revision v${prev.v + 1} & notify Billing` : 'Send estimate to Billing'}</button>
        {revising && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </Panel>
  )
}

// Above the Documents panel: the CPA prepares the estimate here, and everyone who may see it reads it here.
export default function EstimatePanel({ k, run }) {
  const est = k.est
  const [revising, setRevising] = useState(false)
  if (!est) return null
  // True when saved. A refusal (for example "above the maximum fee") is shown and the form stays as typed.
  const save = async (body, msg) => {
    let res
    try { res = await apiPost(`/api/cases/${k.id}/estimate`, body) } catch (err) { toast(err.message, 'alert'); return false }
    await run({ api: () => Promise.resolve(res) }, msg)
    return true
  }
  if (est.can.prepare) return <Editor k={k} est={est} onDone={body => save(body, 'Estimate sent to Billing')} />
  if (!est.versions.length) return null
  if (revising && est.can.revise) return <Editor k={k} est={est} revising onCancel={() => setRevising(false)} onDone={async body => { if (await save(body, 'Revision saved · Billing notified')) setRevising(false) }} />
  return <View k={k} est={est} onRevise={() => setRevising(true)} />
}
