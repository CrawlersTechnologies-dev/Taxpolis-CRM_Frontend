import { useState } from 'react'
import { IRS_STEPS, rsLabel, staffName } from '../demo/cases'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Pill } from '../ui'
import { useCases } from './parts'

const DAY5 = 5 * 86400000
const irsPill = x => {
  if (!x) return <span className="muted">—</span>
  if (x.st === 'rejected') return <Pill tone="red">Rejected</Pill>
  const i = IRS_STEPS.findIndex(s => s[0] === x.st)
  return <Pill tone={x.st === 'done' || x.st === 'accepted' ? 'green' : 'amber'}>{IRS_STEPS[Math.max(0, i)][1]}</Pill>
}
const FILTERS = [['all', 'All'], ['check', 'IRS check due'], ['notinf', 'Not informed'], ['refund', 'Refund'], ['due', 'Due'], ['rej', 'Rejected']]

// Filed returns (demo data): IRS status, refund status and whether the client was informed.
export default function FiledReturns({ head, me, onGo }) {
  const { mine } = useCases(me)
  const [filter, setFilter] = useState('all')
  const L = mine.filter(k => ['filed', 'closed'].includes(k.status)).sort((a, b) => (b.filing?.t || b.statusSince) - (a.filing?.t || a.statusSince))
  const pending = k => k.irs && ['filed', 'received'].includes(k.irs.fed.st) && Date.now() - (k.filing?.t || k.statusSince) > DAY5
  const test = {
    all: () => true, check: pending, notinf: k => k.irs && !k.irs.informed.length, refund: k => k.refundSt === 'refund',
    due: k => /due/.test(k.refundSt || ''), rej: k => k.irs && (k.irs.fed.st === 'rejected' || k.irs.state?.st === 'rejected'),
  }
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Filed', v: L.length, d: `${L.filter(k => k.filing?.by === 'Paper filing').length} paper` },
        { l: 'IRS check due', v: L.filter(pending).length, d: 'filed 5+ days ago' }, { l: 'Client not informed', v: L.filter(test.notinf).length },
        { l: 'Balance due', v: L.filter(test.due).length, d: 'federal or state' }]} />
      <FilterBar value={filter} onValue={setFilter} chips={FILTERS.map(([k, l]) => [k, l, L.filter(test[k]).length])} />
      <DataTable dense rows={L.filter(test[filter])} empty="Nothing here" onRow={k => onGo('case/' + k.id)} cols={[
        { h: 'File no', cell: k => <><span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo}</span><div className="mono muted" style={{ fontSize: 11 }}>{k.leadId}</div></> },
        { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
        { h: 'Filing', cell: k => <span className="fl-chip">REG-{k.tax_year}</span> },
        { h: 'Staff', cell: k => staffName(k.agent) },
        { h: 'Filed', cell: k => <>{k.filing?.on || '—'}<div className="muted" style={{ fontSize: 11 }}>{k.filing?.by || 'E-file'}</div></> },
        { h: 'Refund status', cell: k => <b>{rsLabel(k.refundSt)}</b> },
        { h: 'Federal', cell: k => irsPill(k.irs?.fed) },
        { h: 'State', cell: k => irsPill(k.irs?.state) },
        { h: 'Informed', cell: k => (k.irs?.informed.length ? <Pill tone="green">{k.irs.informed.length === 1 ? '1st sent' : k.irs.informed.length + ' sent'}</Pill> : <Pill tone="amber">Not yet</Pill>) },
      ]} />
    </>
  )
}
