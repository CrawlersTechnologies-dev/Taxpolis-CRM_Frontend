import { useDemo } from '../demo/store'
import { DAY, HOUR } from '../demo/people'
import { invPaid, invTotal, isLate, isOpen, kmoney, staffName } from '../demo/cases'
import { slaLeft } from '../demo/support'
import { agoShort } from '../demo/compliance'
import { useCompliance } from '../compliance/shared'

// Sample payments from earlier weeks, so the revenue chart has twelve weeks to draw.
export function buildRevHistory() {
  const now = Date.now()
  const out = []
  for (let w = 3; w < 12; w++) {
    for (let i = 0; i < 3; i++) out.push({ t: now - (w * 7 + 1 + i * 2) * DAY, amt: 180 + ((w * 37 + i * 91) % 260) })
  }
  return out
}

// Numbers for the Owner screens, worked out live from the shared demo lists.
export function useOwner(me) {
  const c = useCompliance(me)
  const [tickets] = useDemo('tickets')
  const [hist] = useDemo('revHistory')
  const [live] = useDemo('hrLive')
  const { leads, cases } = c

  const pays = [...hist, ...cases.filter(k => k.invoice).flatMap(k => k.invoice.payments.map(p => ({ t: p.t, amt: p.amt })))]
  const open = cases.filter(isOpen)
  const month = new Date().getMonth()
  const revenue = pays.filter(p => new Date(p.t).getMonth() === month).reduce((a, p) => a + p.amt, 0)
  const unpaid = cases.filter(k => k.status === 'invoiced')
  const outstanding = unpaid.reduce((a, k) => a + invTotal(k) - invPaid(k), 0)
  const converted = leads.filter(l => l.caseId).length
  const closed = cases.filter(k => k.closedAt)
  const cycle = closed.length ? (closed.reduce((a, k) => a + (k.closedAt - k.created), 0) / closed.length / DAY).toFixed(1) + ' d' : '—'
  const openTickets = tickets.filter(t => t.status === 'open')
  const lateOpen = open.filter(isLate)
  const kpis = [
    { l: 'Revenue this month', v: kmoney(revenue), d: 'month to date' }, { l: 'Outstanding invoices', v: kmoney(outstanding), d: `${unpaid.length} unpaid` },
    { l: 'Leads → cases', v: `${leads.length} → ${converted}`, d: `${Math.round(converted / Math.max(1, leads.length) * 100)}% conversion` },
    { l: 'Open cases', v: open.length, d: `${lateOpen.length} overdue` }, { l: 'Tickets open', v: openTickets.length }, { l: 'Avg cycle time', v: cycle, d: 'link → closed' },
  ]

  // Things the Owner should look at: [colour, title, detail, where to go]
  const exceptions = []
  if (leads.some(l => !l.owner)) exceptions.push(['amber', `${leads.filter(l => !l.owner).length} unassigned leads`, 'Assign them to agents', 'leads'])
  leads.filter(l => l.owner && l.status === 'new' && !l.calls.length && Date.now() - l.created > 24 * HOUR).forEach(l => exceptions.push(['amber', 'Untouched lead: ' + l.name, `${staffName(l.owner)} · ${agoShort(l.created)} ago`, 'leads']))
  lateOpen.forEach(k => exceptions.push([k.status === 'invoiced' || k.status === 'returned' ? 'red' : 'amber', `${k.clientName}: ${k.status.replace('_', ' ')}`, `overdue · in this stage ${agoShort(k.statusSince)}`, 'case/' + k.id]))
  openTickets.filter(t => slaLeft(t) < HOUR).forEach(t => exceptions.push(['red', `SLA ${slaLeft(t) < 0 ? 'breached' : 'risk'}: ${t.id}`, t.subject, 'ticket/' + t.id]))
  c.comms.filter(m => m.st === 'open').forEach(m => exceptions.push(['amber', 'Risky phrase: ' + staffName(m.by), `${m.ch} to ${m.to}`, 'cmpcomms']))
  c.audit.filter(a => a.res === 'alert' && Date.now() - a.t < DAY).forEach(a => exceptions.push(['red', a.ev, `${staffName(a.user)} · ${agoShort(a.t)} ago`, 'audit']))

  return { ...c, tickets, live, pays, kpis, exceptions, open }
}
