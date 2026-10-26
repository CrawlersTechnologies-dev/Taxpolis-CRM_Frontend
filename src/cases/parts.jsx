import { useDemo } from '../demo/store'
import { DataTable } from '../demo/parts'
import { ST } from '../demo/people'
import { OWNER_LBL, inStage, isLate, isOpen, visibleCases } from '../demo/cases'
import { maskPhone, phoneModeFor } from '../demo/admin2'
import { Pill } from '../ui'

export const StPill = ({ k }) => <Pill tone={ST[k.status].tone} dot={k.status !== 'closed'}>{ST[k.status].label}</Pill>

// The shared case list plus a way to change one case. Every case screen uses this,
// so a case moves between screens as people act on it.
export function useCases(me) {
  const [all, setAll] = useDemo('cases')
  const update = (id, fn) => setAll(list => list.map(k => (k.id === id ? fn(k) : k)))
  return { all, mine: visibleCases(all, me), update, setAll }
}

const caseCell = k => (k.fileNo
  ? <><span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo}</span><div className="mono muted" style={{ fontSize: 11 }}>{k.leadId}</div></>
  : <><span className="mono muted">{k.leadId}</span><div className="muted" style={{ fontSize: 11 }}>no case ID yet</div></>)

// Case, Client, Return, Status, With, In stage (+ extra columns), as in the prototype's caseRow().
export const caseCols = (extra = []) => [
  { h: 'Case', cell: caseCell },
  { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
  { h: 'Return', cell: k => k.ret },
  { h: 'Status', cell: k => <StPill k={k} /> },
  { h: 'With', cell: k => (ST[k.status].owner ? OWNER_LBL[ST[k.status].owner] : '—') },
  { h: 'In stage', cell: k => <span className={isLate(k) && isOpen(k) ? 'bad b' : 'muted'}>{inStage(k)}</span> },
  ...extra,
]

export function CaseTable({ rows, onGo, extra, title, sub, empty = 'No cases here', cols }) {
  return <DataTable title={title} sub={sub} rows={rows} empty={empty} cols={cols || caseCols(extra)} onRow={k => onGo('case/' + k.id)} />
}

// Shows a phone number the way the Admin allowed for this role (full, last 4 digits, or hidden).
export function usePhone(me) {
  const [cfg] = useDemo('phVis')
  const mode = phoneModeFor(cfg, me.role)
  return phone => maskPhone(phone, mode)
}
