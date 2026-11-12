import { useState } from 'react'
import { canAct, docsOk, docsUp, invTotal, isLate, isOpen, money, quoteTotal, STEPS } from '../caseutil'
import { ST } from '../caseutil'
import { FilterBar } from '../parts'
import { Note, Panel } from '../ui'
import { CaseTable, PagerBar, useCases, usePaged } from './parts'

const FILTERS = [['open', 'Open'], ['mine', 'Needs my action'], ['late', 'Overdue'], ['agent', 'With agent'], ['client', 'With client'], ['process', 'Process'],
  ['cpa', 'CPA'], ['billing', 'Billing'], ['support', 'E-signature'], ['closed', 'Closed']]

// Case tracker: every case from document link to closure, with who it's waiting on.
export default function CaseTracker({ head, me, onGo }) {
  const { mine } = useCases(me)
  const [filter, setFilter] = useState('open')
  const [q, setQ] = useState('')
  const [ft, setFt] = useState('') // file type
  const [who, setWho] = useState('') // returning or new client
  const K = mine.filter(k => k.status !== 'link_shared')
  const waiting = mine.length - K.length
  const test = {
    open: isOpen, mine: k => canAct(k, me), late: k => isOpen(k) && isLate(k), agent: k => ST[k.status].owner === 'agent',
    client: k => ST[k.status].owner === 'client', process: k => k.status === 'submitted', cpa: k => ST[k.status].owner === 'cpa',
    billing: k => ST[k.status].owner === 'billing', support: k => ['esign', 'filed'].includes(k.status), closed: k => k.status === 'closed',
  }
  const text = q.trim().toLowerCase()
  const types = [...new Set(K.flatMap(k => k.fileTypes || []))].sort()
  const returning = k => (k.oldFileNos || []).length > 0
  const rows = K.filter(test[filter]).filter(k => (!ft || (ft === '__none' ? !(k.fileTypes || []).length : (k.fileTypes || []).includes(ft))) && (!who || (who === 'ret' ? returning(k) : !returning(k)))).filter(k => !text || `${k.clientName} ${k.email} ${k.phone} ${k.id} ${k.fileNo || ''} ${(k.oldFileNos || []).join(' ')} ${k.leadId}`.toLowerCase().includes(text))
    .sort((a, b) => a.statusSince - b.statusSince)
  const pg = usePaged(rows, [filter, q, ft, who])
  const counts = STEPS.slice(2, 10).map((s, i) => [s, K.filter(k => ST[k.status].step === i + 2).length])

  return (
    <>
      {head()}
      {waiting > 0 && (
        <div style={{ marginBottom: 14 }}>
          <Note icon="info">{waiting} lead{waiting > 1 ? 's are' : ' is'} still waiting for documents. {waiting > 1 ? 'They stay' : 'It stays'} in <a className="au-link" onClick={() => onGo('leads')}>Leads</a> until the documents arrive, then {waiting > 1 ? 'they move' : 'it moves'} here automatically.</Note>
        </div>
      )}
      <div className="flow" style={{ marginBottom: 16 }}>
        {counts.map(([s, n], i) => (
          <div className="f" key={s} style={{ flexBasis: 110 }}><em>{String(i + 3).padStart(2, '0')}</em><b>{s}</b><span className="num" style={{ fontSize: 18, fontWeight: 700, color: 'var(--fg)' }}>{n}</span></div>
        ))}
      </div>
      <FilterBar q={q} onQ={setQ} placeholder="Search name, email, phone, file no, old file no or lead ID" value={filter} onValue={setFilter}
        chips={FILTERS.map(([k, l]) => [k, l, K.filter(test[k]).length])}>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="File type" value={ft} onChange={e => setFt(e.target.value)}><option value="">All file types</option>{types.map(t => <option key={t}>{t}</option>)}<option value="__none">File type not set</option></select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Client" value={who} onChange={e => setWho(e.target.value)}><option value="">All clients</option><option value="ret">↺ Returning ({K.filter(returning).length})</option><option value="new">New clients ({K.filter(k => !returning(k)).length})</option></select>
      </FilterBar>
      <CaseTable me={me} rows={pg.rows} onGo={onGo} empty={filter === 'mine' ? 'Nothing needs your action right now.' : 'No cases here'}
        extra={[
          { h: 'Documents', cell: k => <span className="num">{docsOk(k) || docsUp(k)}/{k.docs.length}</span> },
          ...(rows.some(k => k.prevFee) ? [{ h: 'Previous fee', r: true, cell: k => (k.prevFee ? <><span className="num">{money(k.prevFee.amt)}</span><div className="muted" style={{ fontSize: 11 }}>{k.prevFee.src}</div></> : <span className="muted">—</span>) }] : []),
          { h: 'Amount', r: true, cell: k => <span className="num">{k.invoice ? money(invTotal(k)) : k.quote ? <>{money(quoteTotal(k))} <span className="muted" style={{ fontSize: 11 }}>CPA</span></> : '—'}</span> },
        ]} />
      <PagerBar pg={pg} />
    </>
  )
}
