import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { DataTable } from '../demo/parts'
import { ST } from '../demo/people'
import { OWNER_LBL, inStage, isLate, isOpen } from '../demo/cases'
import { maskPhone, phoneModeFor } from '../demo/admin2'
import { Pill } from '../ui'

export const StPill = ({ k }) => (
  <Pill tone={ST[k.status]?.tone || 'blue'} dot={k.status !== 'closed'}>
    {ST[k.status]?.label || k.status}
  </Pill>
)

// The shared case list connected to the real backend API (/api/cases).
export function useCases(me) {
  const [all, setAll] = useState([])

  useEffect(() => {
    let alive = true
    const load = () => {
      apiGet('/api/cases').then(res => {
        if (alive) {
          const list = res?.results || (Array.isArray(res) ? res : [])
          setAll(list)
        }
      }, () => {})
    }
    load()
    window.addEventListener('tx:changed', load)
    const t = setInterval(load, 60000)
    return () => {
      alive = false
      clearInterval(t)
      window.removeEventListener('tx:changed', load)
    }
  }, [me])

  const update = (id, fn) => setAll(list => list.map(k => (k.id === id ? fn(k) : k)))
  return { all, mine: all, update, setAll }
}

const caseCell = k => (
  k.fileNo ? (
    <>
      <span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo}</span>
      <div className="mono muted" style={{ fontSize: 11 }}>{k.leadId}</div>
    </>
  ) : (
    <>
      <span className="mono muted">{k.leadId}</span>
      <div className="muted" style={{ fontSize: 11 }}>no case ID yet</div>
    </>
  )
)

// Case, Client, Return, Status, With, In stage (+ extra columns), as in the prototype's caseRow().
export const caseCols = (extra = []) => [
  { h: 'Case', cell: caseCell },
  { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
  { h: 'Return', cell: k => k.ret },
  { h: 'Status', cell: k => <StPill k={k} /> },
  { h: 'With', cell: k => (ST[k.status]?.owner ? OWNER_LBL[ST[k.status].owner] : '—') },
  { h: 'In stage', cell: k => <span className={isLate(k) && isOpen(k) ? 'bad b' : 'muted'}>{inStage(k)}</span> },
  ...extra,
]

export function CaseTable({ rows, onGo, extra, title, sub, empty = 'No cases here', cols }) {
  return (
    <DataTable
      title={title}
      sub={sub}
      rows={rows}
      empty={empty}
      cols={cols || caseCols(extra)}
      onRow={k => onGo('case/' + k.id)}
    />
  )
}

// Shows a phone number the way the Admin allowed for this role (full, last 4 digits, or hidden).
export function usePhone(me) {
  const [cfg] = useState({ mode: 'full' })
  const mode = phoneModeFor(cfg, me.role)
  return phone => maskPhone(phone, mode)
}
