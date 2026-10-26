import { staffName } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { Avatar, Pill } from '../ui'
import { useOwner } from './shared'

// Scorecards (demo data): output per person across the workflow, calculated live.
export default function Scorecards({ head, me }) {
  const o = useOwner(me)
  const hist = (u, kind) => o.cases.reduce((a, c) => a + c.history.filter(h => h.by === u && (!kind || h.kind === kind)).length, 0)
  const rows = Object.keys(o.live).filter(u => !['k1', 'h1'].includes(u)).map(u => {
    const emp = u.startsWith('a') ? 'Calling agent' : u.startsWith('p') ? 'Document process' : u.startsWith('c') ? 'CPA' : u.startsWith('b') ? 'Billing' : 'Support'
    const mine = o.comms.filter(m => m.by === u)
    const compliance = Math.max(0, 100 - mine.filter(m => m.st === 'violation').length * 15 - mine.filter(m => m.st === 'open').length * 6)
    const calls = o.leads.flatMap(l => l.calls).filter(c => c.by === u).length
    const output = u.startsWith('a') ? `${calls} calls · ${o.cases.filter(k => k.agent === u).length} links shared`
      : u.startsWith('p') ? `${o.cases.flatMap(k => k.reviews).filter(r => r.by === u).length} reviews`
        : u.startsWith('c') ? `${o.cases.filter(k => k.quote && k.quote.by === u).length} quotes · ${o.cases.filter(k => k.execCpa === u && k.status === 'closed').length} closed`
          : u.startsWith('b') ? `${hist(u, 'invoice')} invoices · ${hist(u, 'payment')} confirmations`
            : `${o.tickets.filter(t => t.owner === u && t.status === 'closed').length} tickets · ${hist(u, 'esign')} signatures`
    const a = o.live[u]
    return { id: u, u, emp, output, compliance, a }
  })
  return (
    <>
      {head()}
      <DataTable rows={rows} cols={[
        { h: 'Person', cell: r => <span className="row gap4" style={{ flexWrap: 'nowrap' }}><Avatar name={staffName(r.u)} small /><span className="nm">{staffName(r.u)}</span></span> },
        { h: 'Team', cell: r => r.emp },
        { h: 'Output', cell: r => r.output },
        { h: 'Today', cell: r => (r.a ? <Pill tone={['absent', 'late'].includes(r.a.status) ? 'red' : 'green'}>{r.a.status === 'absent' ? 'Absent' : r.a.status === 'late' ? 'Late' : 'Present'}</Pill> : '—') },
        { h: 'Compliance', cell: r => <span className={'num b ' + (r.compliance < 80 ? 'bad' : r.compliance < 90 ? 'warn' : 'ok')}>{r.compliance}</span> },
      ]} />
    </>
  )
}
