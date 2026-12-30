import { useEffect, useRef, useState } from 'react'
import { apiDelete, apiDownload, apiGet, apiPost } from '../api'
import { money } from '../caseutil'
import { Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'

// The CPA's tax planning estimate (prototype: CPA TAX PLANNING ESTIMATES + 104_feerange).
// Up to six tables (for example TP and SP) of expected refund (positive) or amount due (negative), the fee Taxpolis charges, and versions.
const MAX = 6
const HEADS = ['Tax planning estimation', 'Tax estimate', 'Amended return estimate', 'Prior year estimate', 'Business return estimate', 'State return estimate']
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
export const fa = v => { v = +v || 0; const a = Math.abs(v); const s = Number.isInteger(a) ? money(a) : money(a, 1); return v < 0 ? '(' + s + ')' : s }
export const total = t => t.rows.reduce((a, r) => a + (+r.a || 0), 0)
export const totLbl = v => (v < 0 ? 'Total Due' : 'Total Refund')
const headOf = t => t.head || HEADS[0]
export const fullHead = t => headOf(t) + (t.title ? ' – ' + t.title : '')

export function EstTable({ t }) {
  const T = total(t)
  return (
    <div className="est-t"><div className="h">{fullHead(t)}</div>
      <table><thead><tr><th>Particulars</th><th>Amount</th></tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i}><td>{r.p}</td><td className={r.a < 0 ? 'amt-neg' : ''}>{fa(r.a)}</td></tr>)}
          <tr className="tot"><td>{totLbl(T)}</td><td className={T < 0 ? 'amt-neg' : 'amt-pos'}>{fa(T)}</td></tr></tbody></table>
    </div>
  )
}


// What the client is sent: the tables only (never the fee), in plain words.
const firstName = k => (k.clientName || '').split(' ')[0]
const tablesText = v => v.tables.map(t => { const T = total(t); return fullHead(t).toUpperCase() + '\n' + t.rows.map(r => r.p + ': ' + fa(r.a)).join('\n') + '\n' + totLbl(T) + ': ' + fa(T) }).join('\n\n')
const plain = (k, v) => `Hi ${firstName(k)},\n\nHere is your tax planning estimate for tax year ${k.taxYear}:\n\n`
  + tablesText(v)
  + '\n\nAmounts in brackets are payable; the rest is your expected refund. These are estimates based on the documents you shared.\n\nReply here or call us with any questions.\nTaxpolis Billing'
const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const htmlTables = v => v.tables.map(t => { // the same bordered table the client gets by email (backend cases/estimate_email.py)
  const T = total(t), edge = 'border:1px solid #98a2b3;', cell = edge + 'padding:7px 12px;'
  return `<table style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px;margin:0 0 14px;min-width:300px"><tr><td colspan="2" style="${edge}background:#068EF1;color:#fff;font-weight:700;padding:8px 12px;text-align:center;text-transform:uppercase">${esc(fullHead(t))}</td></tr>`
    + `<tr><td style="${cell}font-weight:700;background:#f2f4f7">Particulars</td><td style="${cell}font-weight:700;background:#f2f4f7;text-align:right">Amount</td></tr>`
    + t.rows.map(r => `<tr><td style="${cell}">${esc(r.p)}</td><td style="${cell}text-align:right;${r.a < 0 ? 'color:#d92d20' : ''}">${esc(fa(r.a))}</td></tr>`).join('')
    + `<tr><td style="${cell}font-weight:700">${totLbl(T)}</td><td style="${cell}text-align:right;font-weight:700;color:${T < 0 ? '#d92d20' : '#067647'}">${esc(fa(T))}</td></tr></table>`
}).join('')
async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg, 'check') } catch { toast('Select the text and copy it', 'alert') }
}
async function copyTable(v) {
  try {
    const text = v.tables.map(t => fullHead(t) + '\n' + t.rows.map(r => r.p + '\t' + fa(r.a)).join('\n')).join('\n\n')
    await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([htmlTables(v)], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })])
    toast('Table copied · paste it into your email', 'check')
  } catch { toast('Could not copy the table. Use Copy for client instead.', 'alert') }
}
const CH = [['whatsapp', 'WhatsApp'], ['email', 'Email'], ['sms', 'Text (SMS)']]
const latest = est => est.versions[est.versions.length - 1]
const sentV = est => (est.sent.length ? est.sent[est.sent.length - 1].v : 0)

// For lists (Billing): what the estimate comes to, whether the client has the latest version, and whether it still needs sending.
export const needsSend = k => !!k.est?.versions.length && sentV(k.est) < latest(k.est).v
export function EstimateCell({ k }) {
  if (!k.est?.versions.length) return <span className="muted">—</span>
  const v = latest(k.est), sum = v.tables.reduce((a, t) => a + total(t), 0)
  return <><span className="num">{v.tables.length} est. · <b className={sum < 0 ? 'amt-neg' : ''}>{fa(sum)}</b></span>{k.est.versions.length > 1 && <div><Pill tone="amber">Revised v{v.v}</Pill></div>}</>
}
export function EstimateSentCell({ k }) {
  // No estimate (older cases): show when the invoice went out instead, as before.
  if (!k.est?.versions.length) return k.invoice?.sharedAt ? <>Sent {fdt(k.invoice.sharedAt)}{k.invoice.channel && <div className="muted" style={{ fontSize: 11.5 }}>{k.invoice.channel}</div>}</> : <span className="muted">No estimate</span>
  const v = latest(k.est), sv = sentV(k.est)
  if (!sv) return <span className="muted">Not sent yet</span>
  return sv >= v.v ? <>v{sv} sent<div className="muted" style={{ fontSize: 11.5 }}>{ago(k.est.sent[k.est.sent.length - 1].t)}</div></> : <span className="bad">v{sv} · resend v{v.v}</span>
}

// Billing sends the latest estimate: pick how, edit the message, send. The usual messaging rules apply (consent, no SSNs).
function SendModal({ k, run, onClose }) {
  const v = latest(k.est)
  const [chans, setChans] = useState(null)
  const [ch, setCh] = useState('')
  const [subject, setSubject] = useState(`Your ${k.taxYear} tax planning estimate`)
  const [body, setBody] = useState(plain(k, v))
  const [templates, setTemplates] = useState([])
  const files = k.est?.files?.files || []
  const [attach, setAttach] = useState(files.length > 0)
  useEffect(() => { apiGet('/api/templates').then(d => setTemplates((d.templates || []).filter(t => t.status === 'active')), () => {}) }, [])
  // A template's words with the client's details filled in; {{estimate}} becomes the estimate tables (added at the end if the template has none).
  const applyTemplate = code => {
    const t = templates.find(x => x.id === code)
    if (!t) return
    const fill = text => String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, key) => ({ first_name: firstName(k), full_name: k.clientName, tax_year: String(k.taxYear), company: 'Taxpolis', estimate: tablesText(v) })[key] ?? m)
    const filled = fill(t.body)
    setBody(/\{\{\s*estimate\s*\}\}/.test(t.body) ? filled : filled + '\n\n' + tablesText(v))
    if (t.subject) setSubject(fill(t.subject))
    if (['email', 'whatsapp', 'sms'].includes(t.channel) && chans && !chans[t.channel]?.reason) setCh(t.channel)
  }
  useEffect(() => {
    apiGet(`/api/conversations/${k.leadId}`).then(d => {
      setChans(d.channels)
      setCh(CH.map(c => c[0]).find(c => !d.channels[c]?.reason) || '')
    }, () => setChans({}))
  }, [k.leadId])
  return (
    <Modal title={'Send estimate message to ' + k.clientName} wide submit="Send estimate" onClose={onClose} onSubmit={async () => {
      if (!ch) return 'Choose how to send it.'
      if (!body.trim()) return 'The message is empty.'
      const res = await apiPost(`/api/cases/${k.id}/estimate/send`, { channel: ch, subject, body, attach_files: ch === 'email' && attach && files.length > 0 })
      await run({ api: () => Promise.resolve(res) }, `Estimate v${v.v} sent to ${firstName(k)} · ${CH.find(c => c[0] === ch)[1]}`)
    }}>
      <div className="field"><label>Send by</label>
        <div className="ch-pick">{CH.map(([c, label]) => {
          const why = chans ? (chans[c]?.reason || '') : 'checking…'
          return <label key={c} className={why ? 'off' : ''} title={why}><input type="radio" name="ch" value={c} checked={ch === c} disabled={!!why} onChange={() => setCh(c)} />{label}{why && <small className="muted"> · {why.toLowerCase()}</small>}</label>
        })}</div></div>
      {templates.length > 0 && <div className="field"><label>Start from a template (optional)</label>
        <select className="inp" defaultValue="" onChange={e => applyTemplate(e.target.value)}><option value="">The standard estimate message</option>
          {templates.map(t => <option key={t.id} value={t.id}>{t.name} · {t.channel}</option>)}</select>
        <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>Put {'{{estimate}}'} in a template where the tables should go. Lines starting with • become bullet points in the email.</div></div>}
      {ch === 'email' && <div className="field"><label>Subject</label><input className="inp" value={subject} onChange={e => setSubject(e.target.value)} /></div>}
      <div className="field"><label>Message</label><textarea className="inp mono" style={{ minHeight: 240, fontSize: 12.5 }} value={body} onChange={e => setBody(e.target.value)} /></div>
      {files.length > 0 && <label className="row" style={{ gap: 6, fontSize: 13, margin: '0 0 8px', opacity: ch === 'email' ? 1 : 0.5 }}><input type="checkbox" checked={attach} disabled={ch !== 'email'} onChange={e => setAttach(e.target.checked)} />Attach the CPA’s {files.length} file{files.length === 1 ? '' : 's'} ({files.map(f => f.name).join(', ')}){ch !== 'email' ? ' · email only' : ''}</label>}
      <p className="muted" style={{ fontSize: 12, margin: '0 0 10px' }}>This sends the estimate as a client message. It does not create or send an invoice.</p>
      <div className="row sb"><span className="muted" style={{ fontSize: 12 }}>Sending estimate v{v.v}. The fee is not in this message.</span>
        <button type="button" className="btn xs ghost" onClick={() => copyText(body, 'Estimate copied')}><Icon name="file" />Copy text</button></div>
    </Modal>
  )
}

// How the estimate looks in an email, so Billing can check it before sending.
function PreviewModal({ k, onClose }) {
  const v = latest(k.est)
  return (
    <Modal title={'Estimate email · ' + k.clientName} wide submit="Close" onClose={onClose} onSubmit={async () => {}}>
      <div style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 12, padding: 18, color: '#101828' }}>
        <div style={{ fontWeight: 700, marginBottom: 10 }}>Your {k.taxYear} tax planning estimate</div>
        <p style={{ margin: '0 0 12px' }}>Hi {firstName(k)}, here is your estimate:</p>
        <div dangerouslySetInnerHTML={{ __html: htmlTables(v) }} />
        <p style={{ fontSize: 12.5, color: '#475467' }}>Amounts in brackets are payable; the rest is your expected refund. These are estimates based on the documents you shared.</p>
      </div>
    </Modal>
  )
}

function useEstimateActions(k, run) {
  const [dlg, setDlg] = useState(null)
  const modals = <>{dlg === 'send' && <SendModal k={k} run={run} onClose={() => setDlg(null)} />}{dlg === 'preview' && <PreviewModal k={k} onClose={() => setDlg(null)} />}</>
  return [setDlg, modals]
}

// Billing can send the latest estimate directly from its client lists.
export function EstimateSendAction({ k }) {
  const run = async (action, message) => {
    await action.api()
    toast(message, 'check')
    window.dispatchEvent(new Event('tx:changed')) // the list reloads, so the row shows it was sent
  }
  const [setDlg, modals] = useEstimateActions(k, run)
  if (!k.est?.can.send) return null
  const pending = needsSend(k)
  return <>
    {modals}
    <button type="button" className={'btn xs ' + (pending ? 'pri' : '')} style={{ marginTop: 5 }}
      onClick={e => { e.stopPropagation(); setDlg('send') }}>
      <Icon name="send" />{pending ? 'Send estimate' : 'Send again'}
    </button>
  </>
}

// Billing, step 1 to 3: send the estimate, talk to the client, then send the payment link (the invoice panel below).
export function EstimateSteps({ k, run, onGo }) {
  const [setDlg, modals] = useEstimateActions(k, run)
  if (!k.est?.versions.length || !k.est.can.send) return null
  const v = latest(k.est), sv = sentV(k.est), ok = sv >= v.v
  const last = k.est.sent[k.est.sent.length - 1]
  return (
    <div className="est-steps" style={{ marginBottom: 14 }}>
      {modals}
      <div className={'est-step ' + (ok ? 'ok' : 'now')}><span className="n">{ok ? '✓' : 1}</span><div><b>Send the estimate to the client</b>
        <div className="s">{ok ? `v${sv} sent ${ago(last.t)}` : v.v > 1 && sv ? `Revised v${v.v} not sent yet` : 'Copy it or send by WhatsApp, email or text'}</div>
        <div className="btns" style={{ marginTop: 6 }}><button className={'btn xs' + (ok ? '' : ' pri')} onClick={() => setDlg('send')}><Icon name="send" />{ok ? 'Send again' : 'Send estimate'}</button>
          <button className="btn xs ghost" onClick={() => copyText(plain(k, v), 'Estimate copied · paste it in WhatsApp or email')}><Icon name="file" />Copy</button></div></div></div>
      <div className={'est-step ' + (ok ? 'now' : '')}><span className="n">2</span><div><b>Discuss with the client</b>
        <div className="btns" style={{ marginTop: 6 }}><button className="btn xs" onClick={() => onGo('conversation/' + k.leadId)}><Icon name="mail" />Message</button></div></div></div>
      <div className="est-step"><span className="n">3</span><div><b>Send the payment link</b><div className="s">Check the fee, add a discount if agreed, and send.</div></div></div>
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

function View({ k, est, run, onRevise }) {
  const [setDlg, modals] = useEstimateActions(k, run)
  const V = est.versions, v = V[V.length - 1], prev = V.length > 1 ? V[V.length - 2] : null
  const sv = sentV(est)
  const [fee, setFee] = useState(false)
  // Billing (and the Owner) change the fee after talking to the client, while the case is with Billing or waiting for payment.
  const canFee = est.can.send && ['billing', 'invoiced'].includes(k.status) && v.fee != null && k.billingRules?.feeEdit !== false // the Owner can turn this off
  return (
    <Panel title="Tax planning estimate" right={V.length > 1 ? <Pill tone="amber">Revised · v{v.v}</Pill> : <Pill tone="blue">v1</Pill>}
      sub={'Prepared by ' + v.by + ' (CPA) · ' + fdt(v.t)}>
      {modals}
      {fee && <Modal title={'Change the fee · ' + k.clientName} submit="Save fee" onClose={() => setFee(false)} onSubmit={async f => {
        let res
        try { res = await apiPost(`/api/cases/${k.id}/fee`, { fee: +f.fee, reason: (f.reason || '').trim() }) } catch (err) { return err.message }
        setFee(false)
        await run({ api: () => Promise.resolve(res) }, 'Fee changed to ' + money(+f.fee))
      }}>
        <div className="fg2" style={{ fontSize: 13 }}>Current fee {money(v.fee)}.{k.quote?.feeMin != null || k.quote?.feeMax != null ? ` The CPA’s range is ${k.quote.feeMin != null ? money(k.quote.feeMin) : 'any'} to ${k.quote.feeMax != null ? money(k.quote.feeMax) : 'any'}.` : ''}{k.status === 'invoiced' ? ' The invoice is updated too (until a payment is recorded).' : ''}</div>
        <Field label="New fee ($) *"><input className="inp num" type="number" min="1" step="1" name="fee" autoFocus defaultValue={v.fee} /></Field>
        <Field label="Why is it changing? *"><input className="inp" name="reason" autoComplete="off" placeholder="e.g. Client agreed to $650 after the call" /></Field>
        <div className="muted" style={{ fontSize: 12 }}>This is saved on the file with your name, and the CPA is told. The tax tables stay as the CPA prepared them.</div>
      </Modal>}
      {est.can.send && V.length > 1 && sv < v.v && <div className="note warn" style={{ marginBottom: 12 }}><Icon name="alert" /><div><b>Revised estimate v{v.v}.</b> {sv ? `The client has v${sv}.` : 'The client has not had any version yet.'} Send the updated figures and explain the change: {v.chg}</div></div>}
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
      <div className="btns" style={{ marginTop: 14 }}>
        {est.can.send && <button className="btn sm pri" onClick={() => setDlg('send')}><Icon name="send" />Send to client</button>}
        <button className="btn sm" onClick={() => copyText(plain(k, v), 'Estimate copied · paste it in WhatsApp or email')}><Icon name="file" />Copy for client</button>
        {est.can.send && <button className="btn sm" onClick={() => copyTable(v)}><Icon name="file" />Copy table for email</button>}
        {est.can.send && <button className="btn sm ghost" onClick={() => setDlg('preview')}><Icon name="eye" />Preview email</button>}
        {est.can.revise && <button className="btn sm soft" onClick={onRevise}><Icon name="gear" />Revise estimate</button>}
        {canFee && <button className="btn sm soft" onClick={() => setFee(true)}><Icon name="gear" />Change fee</button>}
      </div>
      {est.sent.length > 0
        ? <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>{est.sent.slice().reverse().slice(0, 3).map((x, i) => <div key={i}>v{x.v} sent to client by {x.by} · {x.ch} · {ago(x.t)}</div>)}</div>
        : est.can.send && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>Not sent to the client yet.</div>}
      {V.length > 1 && (
        <details className="est-hist" open={false}>
          <summary>Estimate history <span className="muted" style={{ fontWeight: 500 }}>· {V.length} versions · what changed</span></summary>
          <div className="in">
            <div className="sub-h" style={{ margin: '4px 0 8px' }}>v{prev.v} → v{v.v} comparison</div>
            <Compare a={prev} b={v} />
            {V.slice().reverse().map(x => (
              <details className="est-ver" key={x.v}>
                <summary><Pill tone={x === v ? 'blue' : ''}>v{x.v}</Pill><b>{x === v ? 'Current' : 'Previous'}</b><span className="muted">{x.by} · {fdt(x.t)}{x.fee != null ? ' · fee ' + money(x.fee) : ''}</span>{est.sent.some(z => z.v === x.v) && <Pill tone="green">Sent to client</Pill>}</summary>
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
  const billingRevise = revising && est.can.billing_revise // Billing's revision: the range and CPA notes stay
  const feeLocked = revising && est.can.revise_fee === false // Billing changes the amounts; the Owner decides if Billing may change the fee
  const locked = key => key !== 'note' && (feeLocked || (billingRevise && key !== 'fee')) // range and CPA notes stay as the CPA set them
  const g = key => ({ value: f[key], onChange: e => setF({ ...f, [key]: e.target.value }), ...(locked(key) ? { readOnly: true, title: 'Set by the CPA.' } : {}) })
  const [custom, setCustom] = useState({}) // which tables are typing their own heading

  async function send() {
    if (!(+f.fee > 0)) return toast('Enter the estimation fee', 'alert')
    if (revising && !f.note.trim()) return toast(feeLocked ? 'Say what changed so the CPA knows' : 'Say what changed so Billing can explain it to the client', 'alert')
    const n = v => (v === '' || v == null ? null : +v)
    setBusy(true)
    try {
      await onDone({ tables, fee: +f.fee, fee_min: n(f.feeMin), fee_max: n(f.feeMax), last_fee: n(f.lastFee), last_remarks: f.lastRemarks, details: f.details, note: revising ? '' : f.note, change: revising ? f.note : '' })
    } finally { setBusy(false) }
  }

  return (
    <Panel title={revising ? 'Revise estimate' : 'Tax planning estimate'} right={<Pill tone="blue">{revising ? 'Draft v' + (prev.v + 1) : 'Draft'}</Pill>}
      sub={feeLocked ? 'Change the refund or amount due figures. The CPA is told, and every version is kept. To change the fee, use Change fee.' : revising ? 'Billing sees the previous and the new figures side by side.' : `Add up to ${MAX} estimates for this client. Pick a heading for each and name it, e.g. TP or SP. Totals are calculated automatically.`}>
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
        <div className="field full"><label>{feeLocked ? 'What changed (shown to the CPA) *' : revising ? 'What changed (shown to Billing) *' : 'Note for billing'}</label>
          <textarea className="inp" style={{ minHeight: 60 }} placeholder={revising ? 'e.g. Client sent a corrected W-2' : 'Anything Billing should know when discussing with the client'} {...g('note')} /></div>
      </div>
      <div className="btns" style={{ marginTop: 14 }}>
        <button type="button" className="btn pri" disabled={busy} onClick={send}><Icon name="send" />{revising ? `Save revision v${prev.v + 1} & notify ${feeLocked ? 'the CPA' : 'Billing'}` : 'Send estimate to Billing'}</button>
        {revising && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </Panel>
  )
}

// Above the Documents panel: the CPA prepares the estimate here, and everyone who may see it reads it here.
// Files the CPA attaches to the estimate (PDF, JPG or PNG) for Billing to send with it. The CPA on the file or the Owner adds and removes them.
function EstimateFiles({ k, est, run }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const f = est.files
  if (!f || (!f.files.length && !f.can_add)) return null
  const add = async file => {
    if (!file) return
    setBusy(true)
    const body = new FormData()
    body.append('file', file)
    try { await apiPost(`/api/cases/${k.id}/estimate/files`, body); await run({ api: () => apiGet(`/api/cases/${k.id}`) }, 'File added to the estimate') } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  return (
    <Panel title="Files with the estimate" sub={f.can_add ? 'Add a PDF, JPG or PNG (up to 5, 10 MB each). Billing can send them to the client with the estimate email.' : 'From the CPA. Tick “Attach” when sending the estimate by email.'}>
      {f.files.map(x => (
        <div key={x.id} className="row sb" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}><Icon name="file" /> {x.name} <span className="muted" style={{ fontSize: 11.5 }}>· {Math.max(1, Math.round(x.size / 1024))} KB · {x.by}</span></span>
          <span className="btns">
            <button className="btn xs ghost" onClick={() => apiDownload(`/api/cases/${k.id}/estimate/files/${x.id}`, x.name).catch(e => toast(e.message, 'alert'))}>Open</button>
            {f.can_add && <button className="btn xs ghost" disabled={busy} onClick={async () => { try { await apiDelete(`/api/cases/${k.id}/estimate/files/${x.id}`); await run({ api: () => apiGet(`/api/cases/${k.id}`) }, 'File removed') } catch (e) { toast(e.message, 'alert') } }}>Remove</button>}
          </span>
        </div>
      ))}
      {!f.files.length && <div className="muted" style={{ fontSize: 13 }}>No files yet.</div>}
      {f.can_add && f.files.length < 5 && <>
        <button className="btn sm" style={{ marginTop: 10 }} disabled={busy} onClick={() => input.current.click()}><Icon name="upload" />Add file</button>
        <input ref={input} type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onChange={e => { add(e.target.files[0]); e.target.value = '' }} />
      </>}
    </Panel>
  )
}

export default function EstimatePanel({ k, run }) {
  const est = k.est
  const [revising, setRevising] = useState(false)
  if (!est) return null
  return <><EstimateMain k={k} run={run} revising={revising} setRevising={setRevising} /><EstimateFiles k={k} est={est} run={run} /></>
}

function EstimateMain({ k, run, revising, setRevising }) {
  const est = k.est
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
  return <View k={k} est={est} run={run} onRevise={() => setRevising(true)} />
}
