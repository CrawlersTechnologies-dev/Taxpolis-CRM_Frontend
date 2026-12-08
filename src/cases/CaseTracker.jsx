import { useEffect, useState } from 'react'
import { docsOk, docsUp, invTotal, money, quoteTotal, STEPS } from '../caseutil'
import { ST } from '../caseutil'
import { FilterBar } from '../parts'
import { Icon, Note, Panel, toast } from '../ui'
import { apiGet, qs } from '../api'
import MessageAll from '../leads/MessageAll.jsx'
import { CaseTable, PagerBar, useCases } from './parts'

const FILTERS = [['open', 'Open'], ['mine', 'Needs my action'], ['late', 'Overdue'], ['agent', 'With agent'], ['client', 'With client'], ['process', 'Process'],
  ['cpa', 'CPA'], ['billing', 'Billing'], ['support', 'E-signature'], ['closed', 'Closed'], ['ret', '↺ Returning'], ['newc', 'New clients']]

// The File type filter as in the prototype: the usual types first, Business as one group (any LLC / S-Corp / C-Corp file or Schedule C),
// then each business type on its own, any type the team added and any other type found on a case, and "File type not set" last. Counts come from the server.
const FT_LABEL = { 'Schedule E': 'Schedule E (rental)', 'ITIN (W-7)': 'ITIN' }
const isBiz = t => t.startsWith('Business') || t === 'Schedule C'
function fileTypeOptions(types) {
  const first = ['Standard', 'Itemized'].filter(t => types.includes(t))
  const rest = types.filter(t => !first.includes(t) && !isBiz(t))
  return [['', 'All file types'], ...first.map(t => [t, t]), ['__biz', 'Business (LLC / S-Corp / C-Corp / Sch C)'],
    ...types.filter(isBiz).map(t => [t, '   · ' + t.replace(/^Business · /, '')]), ...rest.map(t => [t, FT_LABEL[t] || t]), ['__none', 'File type not set']]
}

// Case tracker: every case from document link to closure, with who it's waiting on.
// The server filters, counts and pages the cases (one page at a time), so it stays fast with thousands of cases.
export default function CaseTracker({ head, me, onGo }) {
  const [filter, setFilter] = useState('open')
  const [q, setQ] = useState('')
  const [qd, setQd] = useState('') // the search text, after a short pause in typing
  const [ft, setFt] = useState('') // file type
  const [bulk, setBulk] = useState(null) // the lead IDs for Message all
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(50)
  const [types, setTypes] = useState([])
  useEffect(() => { apiGet('/api/cases/meta').then(m => setTypes(m.file_types || []), () => {}) }, [])
  useEffect(() => { const t = setTimeout(() => setQd(q.trim()), 300); return () => clearTimeout(t) }, [q])
  useEffect(() => { setPage(1) }, [filter, qd, ft, size])
  const { all, loading, total, pages, page: shown, byStatus, chips, typeCounts, canMessageAll } = useCases(me, {
    exclude: 'link_shared', chip: filter, q: qd, fileType: ft, page, pageSize: size, counts: true, typeCounts: true,
  })
  // Message all: every client in the list as filtered now (all pages), each checked for consent on its own.
  const messageAll = async () => {
    try {
      const r = await apiGet('/api/cases' + qs({ exclude: 'link_shared', chip: filter, q: qd, file_type: ft, lead_ids: true }))
      if (!r.lead_ids.length) return toast('No clients in this list', 'alert')
      if (r.total > r.max) toast(`Only the first ${r.max} of ${r.total} clients can be messaged at once. Narrow the list to reach the rest.`, 'alert')
      setBulk(r.lead_ids)
    } catch (e) { toast(e.message, 'alert') }
  }
  const waiting = byStatus.link_shared || 0
  const flow = STEPS.slice(2, 10).map((s, i) => [s, Object.entries(byStatus).filter(([st]) => ST[st]?.step === i + 2).reduce((a, [, n]) => a + n, 0)])
  const pg = { rows: all, page: shown, pages, size, setPage, setSize, total }

  return (
    <>
      {head()}
      {waiting > 0 && (
        <div style={{ marginBottom: 14 }}>
          <Note icon="info">{waiting} lead{waiting > 1 ? 's are' : ' is'} still waiting for documents. {waiting > 1 ? 'They stay' : 'It stays'} in <a className="au-link" onClick={() => onGo('leads')}>Leads</a> until the documents arrive, then {waiting > 1 ? 'they move' : 'it moves'} here automatically.</Note>
        </div>
      )}
      <div className="flow" style={{ marginBottom: 16 }}>
        {flow.map(([s, n], i) => (
          <div className="f" key={s} style={{ flexBasis: 110 }}><em>{String(i + 3).padStart(2, '0')}</em><b>{s}</b><span className="num" style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)' }}>{n}</span></div>
        ))}
      </div>
      <FilterBar q={q} onQ={setQ} placeholder="Search name, email, phone, file no, old file no or lead ID" value={filter} onValue={setFilter}
        chips={FILTERS.map(([k, l]) => [k, l, chips[k] ?? 0])}>
        <label className="muted" style={{ fontSize: 13 }} htmlFor="ctFt">File type</label>
        <select id="ctFt" className="inp" style={{ height: 36, width: 'auto' }} value={ft} onChange={e => setFt(e.target.value)}>
          {fileTypeOptions([...types, ...Object.keys(typeCounts).filter(t => !t.startsWith('__') && !types.includes(t))]).map(([v, l]) => <option key={v} value={v}>{l}{v && typeCounts.__none !== undefined ? ` (${typeCounts[v] || 0})` : ''}</option>)}
        </select>
        {canMessageAll && total > 0 && <button className="btn sm" onClick={messageAll}><Icon name="send" />Message all {total}</button>}
      </FilterBar>
      {bulk && <MessageAll ids={bulk} onClose={() => setBulk(null)} />}
      {loading && !all.length ? <div className="skel" style={{ height: 240 }} /> : (
        <CaseTable me={me} rows={all} onGo={onGo} empty={filter === 'mine' ? 'Nothing needs your action right now.' : 'No cases here'}
          extra={[
            { h: 'Documents', cell: k => <span className="num">{docsOk(k) || docsUp(k)}/{k.docs.length}</span> },
            { h: 'Current fee', r: true, cell: k => (k.invoice ? <><span className="num">{money(invTotal(k))}</span><div className="muted" style={{ fontSize: 11 }}>{k.status === 'invoiced' ? 'not paid' : 'paid'}</div></> : k.quote ? <><span className="num">{money(quoteTotal(k))}</span><div className="muted" style={{ fontSize: 11 }}>CPA estimate</div></> : <span className="muted">—</span>) },
            ...(all.some(k => k.prevFee) ? [{ h: 'Previous fee', r: true, cell: k => (k.prevFee ? <><span className="num">{money(k.prevFee.amt)}</span><div className="muted" style={{ fontSize: 11 }}>{k.prevFee.src}</div></> : <span className="muted">—</span>) }] : []),
          ]} />
      )}
      <PagerBar pg={pg} />
    </>
  )
}
