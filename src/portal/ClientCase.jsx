import { useEffect, useState } from 'react'
import { apiDownload, apiGet, apiPost } from '../api'
import { DataTable } from '../parts'
import { Empty, Icon, Modal, Note, Panel, Pill, toast } from '../ui'
import { Banner } from '../admin/PortalControl.jsx'
import SignForm from './SignForm.jsx'
import { EstTable } from '../cases/Estimate.jsx'
import AddDocument from './AddDocument.jsx'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const usd = v => '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const REFUND_LINE = { refund: 'You are getting a refund.', due_f: 'A federal balance is due.', due_s: 'A state balance is due.', due_b: 'Federal and state balances are due.', nil: 'Nothing to pay and no refund.' }
const DONE_STATUSES = ['paid', 'verified', 'filed', 'closed']

function Steps({ list, cur }) {
  return (
    <div className="steps">
      {list.map((s, i) => <div key={s} className={'step ' + (i < cur ? 'done' : i === cur ? 'cur' : '')}><i /><span>{s}</span></div>)}
    </div>
  )
}

const pay = id => apiPost('/api/portal/invoice/pay', { case: id }).then(r => { window.location.href = r.url }, e => toast(e.message, 'alert'))

// My case (client portal): where the return is, what is needed, and the emails Taxpolis sent. Shows only this client's own case.
const day = iso => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—')

// A filed (or closed) return: a short summary and the copy of the return to download. The download is logged.
function FiledReturn({ f, id }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const get = () => {
    setBusy(true)
    apiDownload(`/api/portal/cases/${id}/return-copy`, `Taxpolis_return_${f.tax_year}_${f.file_no}.pdf`).then(() => toast('Your return is downloading', 'check'), e => toast(e.message, 'alert')).finally(() => setBusy(false))
  }
  const rows = [['Taxpayer', f.taxpayer], ['SSN', f.ssn_last4 ? '•••-••-' + f.ssn_last4 : '—'], ['Tax year · form', `${f.tax_year} · ${f.return_type}`], ['File number', f.file_no],
    ['Filed on', day(f.filed_at) + (f.method ? ' · ' + f.method : '')], ['IRS status', f.fed_status || '—'], ...(f.state_status ? [['State status', f.state_status]] : []), ['Prepared by', f.prepared_by ? f.prepared_by + ', CPA' : 'Taxpolis']]
  return (
    <Panel title="Your filed return" right={f.accepted ? <Pill tone="green" dot>Accepted by the IRS</Pill> : <Pill tone="blue">Filed</Pill>}>
      <div className="fg2" style={{ fontSize: 13 }}>{f.copy.available ? 'A copy of your return is available below.' : 'Your copy will be added soon. We will let you know when it is here.'}</div>
      <button className="btn pri sm" style={{ marginTop: 10 }} onClick={() => setOpen(true)}><Icon name="file" />{f.copy.available ? 'Download copy' : 'View summary'}</button>
      {open && (
        <Modal title={`Your ${f.tax_year} return`} submit={null} onClose={() => setOpen(false)}>
          <div className="kv" style={{ fontSize: 13 }}>{rows.map(([l, v]) => <div key={l} className="row sb"><span className="muted">{l}</span><b>{v}</b></div>)}</div>
          {f.accepted && <Note icon="check" tone="ok">Accepted by the IRS</Note>}
          {f.copy.available
            ? <button className="btn pri" style={{ marginTop: 12 }} disabled={busy} onClick={get}><Icon name="down" />{busy ? 'Preparing…' : 'Download PDF'}</button>
            : <div className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>Your copy will be added soon.</div>}
          <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>The PDF has your full SSN and bank details. Keep it somewhere safe and don’t forward it by email.</div>
        </Modal>
      )}
    </Panel>
  )
}

export default function ClientCase({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [pick, setPick] = useState(0)
  const [gone, setGone] = useState(() => { try { return JSON.parse(localStorage.getItem('tx-banners-dismissed') || '[]') } catch { return [] } })
  const dismiss = id => setGone(g => { const n = [...g, id]; try { localStorage.setItem('tx-banners-dismissed', JSON.stringify(n)) } catch { /* storage blocked */ } return n })
  const back = new URLSearchParams(window.location.search).get('paid')
  useEffect(() => {
    apiGet('/api/portal/case').then(setD, setError)
    if (back !== null) window.history.replaceState({}, '', window.location.pathname)
    if (back === '1') { const t = setTimeout(() => apiGet('/api/portal/case').then(setD, () => {}), 6000); return () => clearTimeout(t) }
  }, [])

  if (error) return <>{head()}<Empty title="Couldn’t load your case">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  if (!d.cases.length) return <>{head(null, 'Hi ' + d.name.split(' ')[0])}<Empty title="No case yet">Your agent will open your case and send you a secure link. If something looks wrong, open Help & requests.</Empty></>
  const k = d.cases[Math.min(pick, d.cases.length - 1)]
  const ok = DONE_STATUSES.includes(k.status)

  return (
    <>
      {head(null, `Hi ${k.client_name.split(' ')[0]}`)}
      <div className="muted" style={{ margin: '0 0 14px' }}>Tax Year {k.tax_year} · {k.return_type} · Case {k.id} <Pill tone="green" dot>Secure portal</Pill></div>
      {d.cases.length > 1 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '-4px 0 14px' }} role="tablist" aria-label="Your filings">
          {d.cases.map((c, i) => (
            <button key={c.id} type="button" role="tab" aria-selected={i === pick} className={'chip' + (i === pick ? ' on' : '')} onClick={() => setPick(i)}>
              {c.needs_action && i !== pick && <span title="Needs your action" style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--bad, #d92d20)', display: 'inline-block', marginRight: 6 }} />}
              Tax Year {c.tax_year} · <span className="mono fno">{c.file_no || c.id}</span>
            </button>
          ))}
        </div>
      )}
      {back === '1' && <Note icon="check" tone="ok">Thank you. Your payment is being confirmed; this page updates in a moment.</Note>}
      {back === '0' && <Note icon="alert">The payment was not completed. You can try again below.</Note>}
      {d.banners.filter(b => !gone.includes(b.id)).map(b => (
        <div key={b.id} style={{ position: 'relative' }}>
          <Banner b={b} />
          <button type="button" aria-label="Dismiss" style={{ position: 'absolute', right: 12, top: 8, background: 'none', border: 0, fontSize: 16, cursor: 'pointer', opacity: 0.6 }} onClick={() => dismiss(b.id)}>×</button>
        </div>
      ))}
      <Steps list={k.steps} cur={k.step} />
      <section className="panel" style={{ borderColor: ok ? 'transparent' : 'var(--brand-line)', background: `var(--${ok ? 'ok-soft' : 'brand-soft'})`, marginBottom: 16 }}>
        <div className="panel-b"><div className="b" style={{ fontSize: 16 }}>{k.headline}</div><div className="fg2" style={{ fontSize: 13 }}>{k.sub}</div></div>
      </section>
      <div className="grid g31">
        <div className="stack">
          {k.filed && <FiledReturn f={k.filed} id={k.id} />}
          {k.sign?.waiting && <SignForm k={k} onSigned={() => apiGet('/api/portal/case').then(setD, () => {})} />}
          {d.sections.docs && !['filed', 'closed'].includes(k.status) && <AddDocument k={k} onAdded={() => apiGet('/api/portal/case').then(setD, () => {})} />}
          {d.sections.docs && <DataTable title="Your documents" sub="Never send your SSN by email, chat or in a ticket. Your agent takes it on a secure call." rows={k.docs} empty="Your document list will appear here." cols={[
            { h: 'Document', cell: x => <><span className="nm">{x.name}</span>{x.remark && <div className="bad" style={{ fontSize: 12, whiteSpace: 'normal' }}>{x.remark}</div>}</> },
            { h: 'Status', cell: x => <Pill tone={x.status === 'missing' ? 'amber' : x.status === 'approved' ? 'green' : x.status === 'rejected' ? 'amber' : 'blue'}>{x.label}</Pill> },
          ]} />}
          {k.invoice && (
            <Panel title="Your invoice" right={k.invoice.settled ? <Pill tone="green" dot>Paid</Pill> : <Pill tone="amber">Payment due</Pill>}>
              <div className="row sb" style={{ fontSize: 12.5 }}><span className="mono">{k.invoice.number}</span><span className="muted">Sent {fdt(k.invoice.sent_at)}</span></div>
              <div className="tw"><table className="t dense"><tbody>
                {k.invoice.lines.map(l => <tr key={l.svc}><td>{l.svc}</td><td className="r"><span className="num">{usd(l.amt)}</span></td></tr>)}
                {k.invoice.discount > 0 && <tr><td>Discount</td><td className="r"><span className="num ok">−{usd(k.invoice.discount)}</span></td></tr>}
                <tr><td><b>Total</b></td><td className="r"><b className="num">{usd(k.invoice.total)}</b></td></tr>
                {k.invoice.payments.map((p, i) => <tr key={i}><td className="ok">Paid · {p.method} · {fdt(p.at)}</td><td className="r"><span className="num ok">{usd(p.amount)}</span></td></tr>)}
                {!k.invoice.settled && <tr><td><b>Balance due</b></td><td className="r"><b className="num">{usd(k.invoice.balance)}</b></td></tr>}
              </tbody></table></div>
              {k.invoice.note && <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>{k.invoice.note}</div>}
              {k.invoice.pay_link && <a className="btn pri" style={{ marginTop: 10 }} href={k.invoice.pay_link} target="_blank" rel="noopener noreferrer"><Icon name="receipt" />Pay {usd(k.invoice.balance)}</a>}
              {!k.invoice.pay_link && k.invoice.can_pay && <button className="btn pri" style={{ marginTop: 10 }} onClick={() => pay(k.id)}><Icon name="receipt" />Pay {usd(k.invoice.balance)} by card</button>}
              {!k.invoice.settled && <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>{k.invoice.pay_link ? 'The payment page opens in a new tab. ' : k.invoice.can_pay ? 'You pay on a secure Stripe page. ' : 'Our billing team will share the ways to pay. '}Your CPA starts your return once the payment is confirmed.</div>}
            </Panel>
          )}
          {k.estimate && (
            <Panel title="Your tax estimate" right={k.estimate.updated ? <Pill tone="amber">Updated</Pill> : null}>
              <div className="est-grid">{k.estimate.tables.map((t, i) => <EstTable key={i} t={t} />)}</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>Amounts in brackets are payable. Estimates are based on the documents you shared.</div>
            </Panel>
          )}
          {k.refund && (
            <Panel title="Your refund">
              <div style={{ fontSize: 13 }}>{REFUND_LINE[k.refund]}</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>You can also check on the <a href="https://www.irs.gov/wheres-my-refund" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand)' }} onClick={() => apiPost('/api/portal/activity', { event: 'refund', detail: 'IRS' }).catch(() => {})}>IRS “Where’s My Refund?”</a> page.</div>
            </Panel>
          )}
          {!k.invoice?.can_pay && !k.invoice?.pay_link && k.invoice && !k.invoice.settled && <Note>Paying by card online is not switched on yet. Our billing team will contact you with the ways to pay.</Note>}
        </div>
        <div className="stack">
          {d.sections.emails && <Panel title="Emails from Taxpolis">
            {d.emails.length ? (
              <div className="list">{d.emails.map((m, i) => (
                <div className="li" key={i} style={{ alignItems: 'flex-start' }}>
                  <Icon name="mail" style={{ color: 'var(--brand)', marginTop: 2 }} />
                  <div className="grow"><div className="b" style={{ fontSize: 13 }}>{m.subject}</div><div className="s" style={{ whiteSpace: 'normal' }}>{m.body}</div><div className="s">{fdt(m.at)}</div></div>
                </div>
              ))}</div>
            ) : <div className="muted" style={{ fontSize: 13 }}>No emails yet</div>}
          </Panel>}
          {d.pages.phelp && <Panel title="Help & requests"><div className="fg2" style={{ fontSize: 13 }}>Problem with documents, payment or your refund? Raise a request and our support team will contact you.</div><div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => onGo('phelp')}>Open Help & requests</button></div></Panel>}
        </div>
      </div>
    </>
  )
}
