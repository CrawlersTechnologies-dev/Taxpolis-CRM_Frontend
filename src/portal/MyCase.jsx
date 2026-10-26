import { useRef, useState } from 'react'
import { flow, invPaid, invTotal, money } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { IRS_STEPS } from '../demo/cases'
import { Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'
import { Banners, Steps, emailsOf, fdate, fdt, usePortal } from './shared'

const CSTEP = { link_shared: 0, resubmission: 0, submitted: 1, returned: 1, cpa_review: 2, billing: 2, invoiced: 3, paid: 4, in_progress: 4, esign: 5, verified: 6, filed: 6, closed: 7 }
const STEPS = ['Upload documents', 'Review', 'Quote', 'Pay', 'Filing', 'Sign', 'Done']
const REFUND_LINE = { refund: 'You are getting a refund.', due_f: 'A federal balance is due.', due_s: 'A state balance is due.', due_b: 'Federal and state balances are due.', nil: 'Nothing to pay and no refund.' }

function Card({ title, sub, cta, ok }) {
  return (
    <section className="panel" style={{ borderColor: ok ? 'transparent' : 'var(--brand-line)', background: `var(--${ok ? 'ok-soft' : 'brand-soft'})`, marginBottom: 16 }}>
      <div className="panel-b row sb"><div><div className="b" style={{ fontSize: 16 }}>{title}</div><div className="fg2" style={{ fontSize: 13 }}>{sub}</div></div>{cta}</div>
    </section>
  )
}

// My case (client portal, demo data): where the return is, what is needed, the invoice and the emails.
export default function MyCase({ head, me, onGo }) {
  const p = usePortal(me)
  const { k } = p
  const [dialog, setDialog] = useState(null)
  const file = useRef(null)
  const [target, setTarget] = useState(null)
  const s = k.status
  const need = k.docs.filter(d => d.status === 'missing').length
  const upl = ['link_shared', 'resubmission'].includes(s)
  const btn = (label, onClick, extra = 'pri') => <button className={'btn ' + extra} onClick={onClick}>{label}</button>
  const submit = () => { if (k.docs.some(d => d.status === 'missing')) return toast('Upload every document first', 'alert'); p.update(flow.clientSubmit); toast('Submitted · our team will review your documents') }
  const due = k.invoice ? invTotal(k) - invPaid(k) : 0
  const top = {
    link_shared: <Card title="Upload your documents" sub={need ? `${need} of ${k.docs.length} still needed. Upload each one below, then submit.` : 'All uploaded. Submit them for review.'} cta={need ? null : btn(<><Icon name="send" />Submit for review</>, submit)} />,
    resubmission: <Card title="Some documents need to be re-uploaded" sub={need ? `Upload the corrected ${need === 1 ? 'document' : need + ' documents'} below, then submit again.` : 'All set. Submit them for review.'} cta={need ? null : btn(<><Icon name="send" />Submit again</>, submit)} />,
    submitted: <Card title="Documents submitted" sub="Our team is reviewing them. We’ll contact you if anything needs fixing." />,
    returned: <Card title="Documents under review" sub="Our team is checking a few details. Your agent will contact you shortly." />,
    cpa_review: <Card title="Your CPA is reviewing your documents" sub="You’ll receive your invoice here once the review is done." />,
    billing: <Card title="Your CPA is reviewing your documents" sub="You’ll receive your invoice here once the review is done." />,
    invoiced: <Card title="Your invoice is ready" sub={`${money(due, 1)} due. Pay securely by card.`} cta={btn('Pay now', () => setDialog('pay'))} />,
    paid: <Card ok title="Payment received" sub="Thank you. Your CPA will start preparing your return." />,
    in_progress: <Card title="Your return is being prepared" sub="Your CPA is working on it. We’ll email you when it’s ready to sign." />,
    esign: k.esign.status === 'signed' ? <Card ok title="Signed · thank you" sub="We’re verifying your signature and finishing the filing." />
      : <Card title="Check your email and sign your return" sub="We emailed you a signing request for Form 8879. You can also sign here." cta={btn('Review & sign', () => setDialog('sign'))} />,
    verified: <Card ok title="Signature verified" sub="Your CPA is completing the final filing steps." />,
    filed: <Card ok title={`Your ${k.tax_year} return is filed`} sub="Our support team will share the filing confirmation and next steps with you shortly." />,
    closed: <Card ok title={`Your ${k.tax_year} return is filed`} sub="A copy of your return is available below. Thank you for choosing Taxpolis." cta={btn('Download copy', () => toast('Your return PDF is ready in the portal (demo)', 'file'), '')} />,
  }[s]

  const pickFile = id => { setTarget(id); file.current.click() }
  const onFile = e => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 10 * 1024 * 1024) return toast('That file is over 10 MB', 'alert')
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) return toast('Use a PDF, JPG or PNG', 'alert')
    p.update(c => flow.clientUpload(c, target, f.name))
    toast('Uploaded · ' + k.docs.find(d => d.id === target).name, 'upload')
  }
  const emails = emailsOf(k).reverse()

  return (
    <>
      {p.bar}
      {head(null, `Hi ${k.clientName.split(' ')[0]}`)}
      <div className="muted" style={{ margin: '-8px 0 14px' }}>Tax Year {k.tax_year} · {k.ret} · Case {k.id} <Pill tone="green" dot>Secure portal</Pill></div>
      <Banners k={k} cfg={p.cfg} ui={p.ui} setUi={p.setUi} />
      <Steps list={STEPS} cur={s === 'closed' ? 7 : CSTEP[s]} />
      {top}
      <input ref={file} type="file" accept=".pdf,.jpg,.jpeg,.png" hidden onChange={onFile} />
      <div className="grid g31">
        <div className="stack">
          {p.sectionOn('docs') && (
            <DataTable title="Your documents" sub={upl ? 'PDF, JPG or PNG up to 10 MB. Never send your SSN by email or chat.' : undefined} rows={k.docs} cols={[
              { h: 'Document', cell: d => <><span className="nm">{d.name}</span>{d.status === 'missing' && d.remark && <div className="bad" style={{ fontSize: 12, whiteSpace: 'normal' }}>{d.remark}</div>}</> },
              { h: 'Status', cell: d => (d.status === 'missing' ? <Pill tone="amber">{d.remark ? 'Re-upload needed' : 'Needed'}</Pill> : d.status === 'rejected' ? <Pill tone="amber">Being checked</Pill> : <Pill tone={d.status === 'approved' ? 'green' : 'blue'}>{d.status === 'approved' ? 'Approved' : 'Uploaded'}</Pill>) },
              { h: '', r: true, cell: d => (upl ? (d.status === 'missing' ? <button className="btn xs pri" onClick={() => pickFile(d.id)}><Icon name="upload" />Upload</button> : <button className="btn xs ghost" onClick={() => pickFile(d.id)}>Replace</button>) : null) },
            ]} />
          )}
          {p.sectionOn('fee') && k.invoice && k.quote && (
            <Panel title={'Invoice ' + k.invoice.id} flush>
              <div className="tw"><table className="t dense"><thead><tr><th>Item</th><th className="r">Amount</th></tr></thead><tbody>
                {k.quote.lines.map(l => <tr key={l.svc}><td>{l.svc}</td><td className="r"><span className="num">{money(l.amt, 1)}</span></td></tr>)}
                {k.invoice.discount > 0 && <tr><td>Discount</td><td className="r"><span className="num">−{money(k.invoice.discount, 1)}</span></td></tr>}
                <tr><td><b>Total</b></td><td className="r"><b className="num">{money(invTotal(k), 1)}</b></td></tr></tbody></table></div>
              <div className="row sb" style={{ padding: '10px 16px 6px' }}>
                {invPaid(k) >= invTotal(k) - 0.01 ? <Pill tone="green">Paid {fdate(k.invoice.payments[k.invoice.payments.length - 1].t)}</Pill> : <Pill tone="amber">Due</Pill>}
                {s === 'invoiced' && <button className="btn pri sm" onClick={() => setDialog('pay')}>Pay now</button>}
              </div>
            </Panel>
          )}
          {p.sectionOn('refunds') && k.irs && (
            <Panel title="Track your refunds">
              <div className="row sb" style={{ fontSize: 13, marginBottom: 8 }}><span>{REFUND_LINE[k.refundSt] || ''}</span><b>Federal</b></div>
              <div className="irs-trk">{IRS_STEPS.map(([st, label], i) => {
                const idx = IRS_STEPS.findIndex(x => x[0] === k.irs.fed.st)
                return <div key={st} className={k.irs.fed.st === 'rejected' && i === 2 ? 'bad' : i < idx || (i === idx && i === 3) ? 'on' : i === idx ? 'cur' : ''}><i />{k.irs.fed.st === 'rejected' && i === 2 ? 'Rejected' : label}</div>
              })}</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>The IRS shows a filed return about 5 days after filing. You can also check on the <a href="https://www.irs.gov/wheres-my-refund" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--brand)' }}>IRS “Where’s My Refund?”</a> page.</div>
            </Panel>
          )}
          {p.sectionOn('bank') && ['invoiced', 'paid', 'in_progress', 'esign', 'verified', 'filed', 'closed'].includes(s) && (
            <Panel title="Refund bank details">
              {k.bank ? <Note icon="check" tone="ok">Your bank account ending ····{k.ssn4} is on file for your refund.</Note>
                : <><div className="fg2" style={{ fontSize: 13, marginBottom: 10 }}>Add the account where you want your refund paid. We store only the last 4 digits here.</div><button className="btn" onClick={() => setDialog('bank')}>Add bank details</button></>}
            </Panel>
          )}
        </div>
        <div className="stack">
          {p.sectionOn('emails') && (
            <Panel title="Emails from Taxpolis">
              {emails.length ? (
                <div className="list">{emails.map((m, i) => (
                  <div className="li" key={i} style={{ alignItems: 'flex-start' }}>
                    <Icon name="mail" style={{ color: 'var(--brand)', marginTop: 2 }} />
                    <div className="grow"><div className="b" style={{ fontSize: 13 }}>{m.subject}</div><div className="s" style={{ whiteSpace: 'normal' }}>{m.body}</div><div className="s">{fdt(m.t)}</div></div>
                    {m.esign && s === 'esign' && k.esign.status !== 'signed' && <button className="btn xs pri" onClick={() => setDialog('sign')}>Sign</button>}
                  </div>
                ))}</div>
              ) : <div className="muted" style={{ fontSize: 13 }}>No emails yet</div>}
            </Panel>
          )}
          {p.sectionOn('help') && <Panel title="Help & requests"><div className="fg2" style={{ fontSize: 13 }}>Problem with documents, payment or your refund? Raise a ticket and our support team will contact you.</div><div style={{ marginTop: 10 }}><button className="btn sm" onClick={() => onGo('phelp')}>Open Help & requests</button></div></Panel>}
        </div>
      </div>
      {dialog === 'pay' && <PayModal k={k} due={due} onClose={() => setDialog(null)} onPaid={() => { p.update(c => flow.pay(c, due, 'Card (Stripe)', 'client')); toast('Payment successful · receipt emailed') }} />}
      {dialog === 'sign' && <SignModal k={k} onClose={() => setDialog(null)} onSigned={() => { p.update(c => flow.clientSigns(c, 'client')); toast('Signed · thank you. We’ll finish filing now.') }} />}
      {dialog === 'bank' && (
        <Modal title="Refund bank details" onClose={() => setDialog(null)} onSubmit={v => {
          if (!/^\d{4,17}$/.test(v.acct.replace(/\s/g, ''))) return 'Enter your account number (digits only).'
          p.update(c => ({ ...c, bank: true })); toast('Saved · only the last 4 digits are kept')
        }}>
          <Field label="Bank name"><input className="inp" name="bank" /></Field>
          <Field label="Account number"><input className="inp mono" name="acct" inputMode="numeric" autoComplete="off" /></Field>
          <Note icon="lock">Demo: nothing you type here is stored. The real portal will encrypt bank details first.</Note>
        </Modal>
      )}
    </>
  )
}

function PayModal({ k, due, onClose, onPaid }) {
  return (
    <Modal title={'Pay ' + money(due, 1)} submit={'Pay ' + money(due, 1)} onClose={onClose} onSubmit={v => {
      const cn = v.cn.replace(/\D/g, '')
      if (!v.nm.trim()) return 'Enter the name on the card.'
      if (cn.length < 15) return 'Enter a valid card number.'
      if (!/^\d\d\/\d\d$/.test(v.ex)) return 'Expiry must look like 08/28.'
      if (v.cvc.length < 3) return 'Enter the 3-digit CVC.'
      if (cn === '4000000000000002') return 'Your card was declined. Try another card or contact your bank.'
      onPaid()
    }}>
      <Field label="Name on card"><input className="inp" name="nm" autoComplete="off" /></Field>
      <Field label="Card number"><input className="inp mono" name="cn" inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" maxLength={19} /></Field>
      <div className="kv2"><Field label="Expiry"><input className="inp" name="ex" placeholder="MM/YY" maxLength={5} autoComplete="off" /></Field><Field label="CVC"><input className="inp" name="cvc" inputMode="numeric" maxLength={4} placeholder="123" autoComplete="off" /></Field></div>
      <Note icon="lock">Test checkout. Use 4242 4242 4242 4242 to succeed, or 4000 0000 0000 0002 to see a declined card. Card details are never stored.</Note>
    </Modal>
  )
}

function SignModal({ k, onClose, onSigned }) {
  return (
    <Modal title="Form 8879 · IRS e-file signature authorization" submit="Sign" onClose={onClose} onSubmit={v => {
      if (v.sig.trim().length < 3) return 'Type your full name.'
      if (v.sig.trim().toLowerCase() !== k.clientName.toLowerCase()) return `Type your name exactly as it appears on your return: ${k.clientName}.`
      if (!v.agree) return 'Tick the box to agree.'
      onSigned()
    }}>
      <div style={{ background: 'var(--surface)', borderRadius: 10, padding: 14, fontSize: 12.5, color: 'var(--fg-2)', maxHeight: 200, overflow: 'auto' }}>
        <b>Tax Year {k.tax_year} · {k.ret}</b><br /><br />I declare that I have examined my {k.tax_year} return and accompanying schedules and, to the best of my knowledge, they are true, correct and complete. I authorise Taxpolis to file it electronically with the IRS.
      </div>
      <Field label="Type your full name to sign"><input className="inp" name="sig" autoComplete="off" /></Field>
      <label className="cb"><input type="checkbox" className="chk" name="agree" /> I agree my typed name is my legal electronic signature.</label>
    </Modal>
  )
}
