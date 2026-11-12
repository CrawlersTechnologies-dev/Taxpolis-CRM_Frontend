import { invPaid, invTotal, kmoney, money, quoteTotal } from '../caseutil'
import { DataTable, Kpis } from '../parts'
import { CaseTable, StPill, useCases } from '../cases/parts'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const WORKING = { billing: 0, invoiced: 1, paid: 2 } // Billing's own leads: estimate from the CPA, sent to the client, payment to confirm
const digits = v => (v || '').replace(/\D/g, '')
const pretty = v => { const d = digits(v); return d.length === 10 ? `+1 (${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : v }  // a hidden or masked number is shown as it came
const CONFIRMED = ['in_progress', 'esign', 'verified', 'filed', 'closed']

// Invoices and payments: review CPA fees, confirm payments, see what's outstanding.
export default function Billing({ head, me, onGo }) {
  const { mine: K } = useCases(me)
  const now = new Date()
  const collected = K.filter(k => k.invoice).flatMap(k => k.invoice.payments).filter(p => new Date(p.t).getMonth() === now.getMonth()).reduce((a, p) => a + p.amt, 0)
  const invoiced = K.filter(k => k.status === 'invoiced')
  const outstanding = invoiced.reduce((a, k) => a + invTotal(k) - invPaid(k), 0)
  const discounts = K.filter(k => k.invoice).reduce((a, k) => a + (k.invoice.discount || 0), 0)
  const by = s => K.filter(k => k.status === s)
  const paidInvoices = K.filter(k => k.invoice && CONFIRMED.includes(k.status))
  const sec = (title, list, col, empty) => (
    <CaseTable me={me} title={title} sub={`${list.length} case${list.length === 1 ? '' : 's'}`} rows={list} onGo={onGo} empty={empty}
      extra={[{ h: col[0], r: true, cell: col[1] }]} />
  )
  const leads = K.filter(k => k.status in WORKING).sort((a, b) => WORKING[a.status] - WORKING[b.status] || a.statusSince - b.statusSince)
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Collected this month', v: kmoney(collected) }, { l: 'Outstanding', v: kmoney(outstanding), d: `${invoiced.length} invoices` },
        { l: 'Discounts given', v: kmoney(discounts), d: 'all invoices' }, { l: 'Payments to confirm', v: by('paid').length }]} />
      <div className="stack">
        <DataTable title="Estimates from CPA" sub={`${leads.length} client${leads.length === 1 ? '' : 's'} · send each estimate to the client, discuss it, then send the payment link`} rows={leads} onRow={k => onGo('case/' + k.id)}
          empty="Estimates from the CPA appear here." cols={[
            { h: 'Case', cell: k => (k.fileNo ? <><span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo}</span><div className="mono muted" style={{ fontSize: 11 }}>{k.leadId}</div></> : <span className="mono muted">{k.leadId}</span>) },
            { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
            { h: 'Mobile number', cell: k => (digits(k.phone).length >= 10
              ? <a className="mono nocopy" href={'tel:' + (digits(k.phone).length === 10 ? '+1' : '+') + digits(k.phone)} onClick={e => e.stopPropagation()}>{pretty(k.phone)}</a>
              : <span className="mono nocopy">{k.phone || '—'}</span>) },
            { h: 'Sent to client', cell: k => (k.invoice?.sharedAt ? <>Sent {fdate(k.invoice.sharedAt)}{k.invoice.channel && <div className="muted" style={{ fontSize: 11.5 }}>{k.invoice.channel}</div>}</> : <span className="muted">Not sent yet</span>) },
            { h: 'Status', cell: k => <StPill k={k} /> },
          ]} />
        {sec('Invoices to review', by('billing'), ['Fee', k => <span className="num">{money(quoteTotal(k), 1)}</span>], 'Files appear here when the CPA sends the estimate.')}
        {sec('Payments to confirm', by('paid'), ['Paid', k => <span className="num ok b">{money(invPaid(k), 1)}</span>], 'Paid invoices appear here for confirmation.')}
        {sec('Awaiting payment', invoiced, ['Due', k => <span className="num b">{money(invTotal(k) - invPaid(k), 1)}</span>], 'Nothing waiting')}
        <DataTable title="Paid invoices" rows={paidInvoices} empty="No paid invoices yet" cols={[
          { h: 'Invoice', cell: k => <span className="mono">{k.invoice.id}</span> },
          { h: 'Client', cell: k => <a className="lnk" onClick={() => onGo('case/' + k.id)}>{k.clientName}</a> },
          { h: 'Fee', r: true, cell: k => <span className="num">{money(quoteTotal(k), 1)}</span> },
          { h: 'Discount', r: true, cell: k => <span className="num">{k.invoice.discount ? '−' + money(k.invoice.discount, 1) : '—'}</span> },
          { h: 'Total', r: true, cell: k => <span className="num b">{money(invTotal(k), 1)}</span> },
          { h: 'Paid', cell: k => fdate(k.invoice.payments[k.invoice.payments.length - 1].t) },
        ]} />
      </div>
    </>
  )
}
