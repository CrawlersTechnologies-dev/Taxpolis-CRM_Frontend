import { useEffect, useState } from 'react'
import { IRS_STEPS, rsLabel, staffName } from '../caseutil'
import { DataTable, FilterBar, Kpis } from '../parts'
import { Pill } from '../ui'
import { PagerBar, useCases } from './parts'

const irsPill = x => {
  if (!x) return <span className="muted">—</span>
  if (x.st === 'rejected') return <Pill tone="red">Rejected</Pill>
  const i = IRS_STEPS.findIndex(s => s[0] === x.st)
  return <Pill tone={x.st === 'done' || x.st === 'accepted' ? 'green' : 'amber'}>{IRS_STEPS[Math.max(0, i)][1]}</Pill>
}
const FILTERS = [['all', 'All', ''], ['check', 'IRS check due', 'irs_check'], ['notinf', 'Not informed', 'not_informed'], ['refund', 'Refund', 'refund'], ['due', 'Due', 'due'], ['rej', 'Rejected', 'rejected']]

// Filed returns: IRS status, refund status and whether the client was informed. The server filters, counts and pages them.
export default function FiledReturns({ head, me, onGo }) {
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [qd, setQd] = useState('')
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(50)
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t) }, [q])
  useEffect(() => { setPage(1) }, [filter, qd, size])
  const { all: L, total, pages, page: shown, byStatus, chips } = useCases(me, {
    status: 'filed,closed', chip: FILTERS.find(f => f[0] === filter)[2], q: qd, sort: 'filed', page, pageSize: size, counts: true, filedCounts: true,
  })
  const filed = (byStatus.filed || 0) + (byStatus.closed || 0)
  const pg = { rows: L, page: shown, pages, size, setPage, setSize, total }
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Filed', v: filed, d: `${chips.paper || 0} paper` },
        { l: 'IRS check due', v: chips.irs_check || 0, d: 'filed 5+ days ago' }, { l: 'Client not informed', v: chips.not_informed || 0 },
        { l: 'Balance due', v: chips.due || 0, d: 'federal or state' }]} />
      <FilterBar q={q} onQ={setQ} placeholder="Search client, file no or lead ID" value={filter} onValue={setFilter} chips={FILTERS.map(([k, l, c]) => [k, l, c ? chips[c] ?? 0 : filed])} />
      <DataTable dense rows={L} empty="Nothing here" onRow={k => onGo('case/' + k.id)} cols={[
        { h: 'File no', cell: k => <><span className="mono b fno" style={{ fontSize: 12.5 }}>{k.fileNo}</span><div className="mono muted" style={{ fontSize: 11 }}>{k.leadId}</div></> },
        { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
        { h: 'Filing', cell: k => <span className="fl-chip">REG-{k.tax_year}</span> },
        { h: 'Staff', cell: k => staffName(k.agent) },
        { h: 'Filed', cell: k => <>{k.filing?.on || '—'}<div className="muted" style={{ fontSize: 11 }}>{k.filing?.by || 'E-file'}</div></> },
        { h: 'Refund status', cell: k => <b>{rsLabel(k.refundSt)}</b> },
        { h: 'Federal', cell: k => irsPill(k.irs?.fed) },
        { h: 'State', cell: k => irsPill(k.irs?.state) },
        { h: 'Informed', cell: k => (k.irs?.informed.length ? <Pill tone="green">{k.irs.informed.length === 1 ? '1st sent' : k.irs.informed.length + ' sent'}</Pill> : <Pill tone="amber">Not yet</Pill>) },
      ]} />
      <PagerBar pg={pg} />
    </>
  )
}
