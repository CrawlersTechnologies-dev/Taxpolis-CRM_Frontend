import { useEffect, useState } from 'react'
import { apiGet, qs } from '../api'
import { DataTable } from '../parts'
import { ST } from '../caseutil'
import { OWNER_LBL, inStage, isLate, isOpen } from '../caseutil'
import { Pill, toast } from '../ui'
import { FileTypeTags } from './FileInfo.jsx'
import { nextStep } from './nextstep.js'

export const StPill = ({ k }) => (
  k.docsIn && ['link_shared', 'resubmission'].includes(k.status)
    ? <Pill tone="violet" dot>Documents in · review</Pill>
    : <Pill tone={ST[k.status]?.tone || 'blue'} dot={k.status !== 'closed'}>{ST[k.status]?.label || k.status}</Pill>
)

// The case list from the real backend API. `opts` narrows it on the server (status, exclude, chip, q, fileType, returning, returnKind, extension, year, sort)
// and can ask for one page (page, pageSize) and the counts behind the chips (counts: true), so a screen never downloads cases it will not show.
// With no opts it loads every case (only the few small lists should do that).
const PARAM = { status: 'status', exclude: 'exclude', chip: 'chip', q: 'q', page: 'page', pageSize: 'page_size', fileType: 'file_type', returning: 'returning', returnKind: 'return_kind', extension: 'extension', year: 'year', sinceDays: 'since_days', filedCounts: 'filed_counts', sort: 'sort', counts: 'counts', typeCounts: 'type_counts' }
export function useCases(me, opts = {}) {
  const [data, setData] = useState({ results: [], total: 0, page: 1, pages: 1, by_status: {}, chips: {} })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const key = JSON.stringify(opts)

  useEffect(() => {
    let alive = true
    const query = qs(Object.fromEntries(Object.entries(opts).map(([k, v]) => [PARAM[k] || k, Array.isArray(v) ? v.join(',') : v])))
    const load = () => {
      apiGet('/api/cases' + query).then(res => {
        if (alive) {
          setData(prev => ({ ...prev, ...(Array.isArray(res) ? { results: res, total: res.length } : res) }))
          setError(null)
          setLoading(false)
        }
      }, e => {
        if (!alive) return
        setLoading(false)
        setError(prev => { if (!prev) toast('The case list did not load: ' + e.message, 'alert'); return e }) // say so, instead of showing an empty list
      })
    }
    setLoading(true)
    load()
    const onTx = () => load()
    window.addEventListener('tx:changed', onTx)
    const t = setInterval(() => { if (!document.hidden) load() }, 60000)
    return () => {
      alive = false
      clearInterval(t)
      window.removeEventListener('tx:changed', onTx)
    }
  }, [me, key]) // eslint-disable-line react-hooks/exhaustive-deps

  const all = data.results
  const setAll = fn => setData(d => ({ ...d, results: typeof fn === 'function' ? fn(d.results) : fn }))
  const update = (id, fn) => setAll(list => list.map(k => (k.id === id ? fn(k) : k)))
  return { all, mine: all, update, setAll, loading, error, total: data.total, page: data.page, pages: data.pages, byStatus: data.by_status || {}, chips: data.chips || {}, typeCounts: data.file_type_counts || {}, canMessageAll: !!data.can_message_all }
}

const caseCell = k => (
  k.fileNo ? (
    <>
      <span className="mono b fno" style={{ fontSize: 12.5 }}>{k.fileNo}</span>
      <div className="mono muted" style={{ fontSize: 11 }}>{k.leadId}</div>
    </>
  ) : (
    <>
      <span className="mono muted">{k.leadId}</span>
      <div className="muted" style={{ fontSize: 11 }}>no file number yet</div>
    </>
  )
)

// Case, Client, Return, Status, With, In stage (+ extra columns), as in the prototype's caseRow().
export const caseCols = (extra = [], me = null) => [
  { h: 'Case', cell: caseCell },
  { h: 'Client', cell: k => <><span className="nm">{k.clientName}</span>{k.oldFileNos?.length > 0 && <> <span className="pv-yr" title={'Returning client · old file ' + k.oldFileNos.join(', ')}>↺ returning</span></>}</> },
  { h: 'Return', cell: k => <>{k.ret}<div><FileTypeTags k={k} /></div></> },
  { h: 'Status', cell: k => <StPill k={k} /> },
  me
    ? {
      h: 'Next step',
      cell: k => {
        const n = nextStep(k, me)
        return (
          <div style={{ fontSize: 12.5, lineHeight: 1.35, whiteSpace: 'normal', minWidth: 190, maxWidth: 300, color: n.late ? 'var(--bad)' : undefined }}>
            <span className="muted" style={{ display: 'block', fontSize: 11, ...(n.mine ? { color: 'var(--brand, #068EF1)', fontWeight: 700 } : {}) }}>{n.mine ? 'You' : n.who ? OWNER_LBL[n.who] : ''}</span>
            {n.text}
          </div>
        )
      },
    }
    : { h: 'With', cell: k => (ST[k.status]?.owner ? OWNER_LBL[ST[k.status].owner] : '—') },
  { h: 'In stage', cell: k => <span className={isLate(k) && isOpen(k) ? 'bad b' : 'muted'}>{inStage(k)}</span> },
  ...extra,
]

export function CaseTable({ rows, onGo, extra, title, sub, empty = 'No cases here', cols, me }) {
  return (
    <DataTable
      title={title}
      sub={sub}
      rows={rows}
      empty={empty}
      cols={cols || caseCols(extra, me)}
      onRow={k => onGo('case/' + k.id)}
    />
  )
}

// Shows a phone number the way the Admin allowed for this role (full, last 4 digits, or hidden).
export function usePhone() {
  return phone => phone // the server hides the number before it is sent
}

// 50 / 100 per page for long lists.
export function usePaged(rows, deps = []) {
  const [size, setSize] = useState(50)
  const [page, setPage] = useState(1)
  useEffect(() => { setPage(1) }, [size, ...deps]) // eslint-disable-line react-hooks/exhaustive-deps
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const p = Math.min(page, pages)
  return { rows: rows.slice((p - 1) * size, p * size), page: p, pages, size, setPage, setSize, total: rows.length }
}

export function PagerBar({ pg }) {
  if (pg.total <= 50) return null
  const from = (pg.page - 1) * pg.size + 1
  return (
    <div className="row sb" style={{ margin: '10px 0', fontSize: 12.5 }}>
      <span className="muted">Showing {from}–{Math.min(pg.total, pg.page * pg.size)} of {pg.total}</span>
      <span className="row" style={{ gap: 8 }}>
        <select className="inp" style={{ height: 30, width: 'auto' }} aria-label="Per page" value={pg.size} onChange={e => pg.setSize(+e.target.value)}><option value={50}>50 per page</option><option value={100}>100 per page</option></select>
        <button className="btn xs" disabled={pg.page <= 1} onClick={() => pg.setPage(pg.page - 1)}>Previous</button>
        <span>Page {pg.page} of {pg.pages}</span>
        <button className="btn xs" disabled={pg.page >= pg.pages} onClick={() => pg.setPage(pg.page + 1)}>Next</button>
      </span>
    </div>
  )
}
