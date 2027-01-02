import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { invPaid, invTotal, kmoney, money, quoteTotal } from '../caseutil'
import { DataTable, Kpis } from '../parts'
import { CaseTable, StPill, useCases } from '../cases/parts'
import { digits, pretty } from '../phone'
import { EstimateCell, EstimateSendAction, EstimateSentCell, needsSend } from '../cases/Estimate.jsx'
import { BankCell, useBankFlags } from './bank.jsx'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const WORKING = { billing: 0, invoiced: 1, paid: 2 } // Billing's own leads: estimate from the CPA, sent to the client, payment to confirm
const CONFIRMED = ['in_progress', 'esign', 'verified', 'filed', 'closed']

// Invoices and payments: review CPA fees, confirm payments, see what's outstanding.
export default function Billing({ head, me, onGo }) {
  // Only the files Billing works on (estimate, invoice sent, paid), and the 15 newest confirmed invoices. The money cards come from the server.
  const { mine: K } = useCases(me, { status: 'billing,invoiced,paid' })
  const { mine: paidInvoices, total: paidTotal } = useCases(me, { status: CONFIRMED, page: 1, pageSize: 15, sort: 'newest' })
  const [sum, setSum] = useState(null)
  useEffect(() => { const load = () => apiGet('/api/billing/summary').then(setSum, () => {}); load(); window.addEventListener('tx:changed', load); return () => window.removeEventListener('tx:changed', load) }, [])
  const invoiced = K.filter(k => k.status === 'invoiced')
  const by = s => K.filter(k => k.status === s)
  const sec = (title, list, col, empty) => (
    <CaseTable me={me} title={title} sub={`${list.length} case${list.length === 1 ? '' : 's'}`} rows={list} onGo={onGo} empty={empty}
      extra={[{ h: col[0], r: true, cell: col[1] }]} />
  )
  const leads = K.filter(k => k.status in WORKING).sort((a, b) => WORKING[a.status] - WORKING[b.status] || a.statusSince - b.statusSince)
  const bank = useBankFlags()
  return (
    <>
      {head()}
      {/* The revenue cards show only to roles the Owner allows (Admin → Roles & permissions → Billing → See revenue totals). */}
      {sum && !sum.money
        ? <Kpis items={[{ l: 'Payments to confirm', v: sum.to_confirm }]} />
        : <Kpis items={[{ l: 'Collected this month', v: sum ? kmoney(sum.collected_month) : '…' }, { l: 'Outstanding', v: sum ? kmoney(sum.outstanding) : '…', d: sum ? `${sum.outstanding_count} invoices` : '' },
          { l: 'Discounts given', v: sum ? kmoney(sum.discounts) : '…', d: 'all invoices' }, { l: 'Payments to confirm', v: sum ? sum.to_confirm : by('paid').length }]} />}
      <div className="stack">
        <DataTable title="Estimates from CPA" sub={`${leads.length} client${leads.length === 1 ? '' : 's'}${leads.filter(needsSend).length ? ` · ${leads.filter(needsSend).length} new or revised, send it` : ''} · send each estimate to the client, discuss it, then send the payment link`} rows={leads} onRow={k => onGo('case/' + k.id)}
          empty="Estimates from the CPA appear here." cols={[
            { h: 'Case', cell: k => (k.fileNo ? <><span className="mono b fno fl" style={{ fontSize: 12.5 }}>{k.fileNo}</span><div className="lid" style={{ fontSize: 11 }}>{k.leadId}</div></> : <span className="lid">{k.leadId}</span>) },
            { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
            { h: 'Mobile number', cell: k => (digits(k.phone).length >= 10
              ? <a className="mono nocopy" href={'tel:' + (digits(k.phone).length === 10 ? '+1' : '+') + digits(k.phone)} onClick={e => e.stopPropagation()}>{pretty(k.phone)}</a>
              : <span className="mono nocopy">{k.phone || '—'}</span>) },
            { h: 'Estimate', cell: k => <EstimateCell k={k} /> },
            { h: 'Sent to client', cell: k => <EstimateSentCell k={k} /> },
            { h: 'Action', cell: k => <EstimateSendAction k={k} /> },
            { h: 'Fee', cell: k => <span className="num">{k.feeHidden || !k.quote ? '—' : money(quoteTotal(k), 1)}</span> },
            { h: 'Bank details', cell: k => <BankCell fl={bank[k.id]} /> },
            { h: 'Status', cell: k => <StPill k={k} /> },
          ]} />
        {sec('Invoices to review', by('billing'), ['Fee', k => <span className="num">{money(quoteTotal(k), 1)}</span>], 'Files appear here when the CPA sends the estimate.')}
        {sec('Payments to confirm', by('paid'), ['Paid', k => <span className="num ok b">{money(invPaid(k), 1)}</span>], 'Paid invoices appear here for confirmation.')}
        {sec('Awaiting payment', invoiced, ['Due', k => <span className="num b">{money(invTotal(k) - invPaid(k), 1)}</span>], 'Nothing waiting')}
        <DataTable title="Paid invoices" sub={paidTotal > paidInvoices.length ? `The ${paidInvoices.length} newest of ${paidTotal}. Older ones are in the Case tracker.` : undefined} rows={paidInvoices.filter(k => k.invoice)} empty="No paid invoices yet" cols={[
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
