import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../parts'
import { Empty, Pill, toast } from '../ui'
import { inr } from './Advances.jsx'
import { LetterForm } from './Letters.jsx'

// Appraisals: rate each person, decide the increment and send the letter.
export default function Appraisals({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/appraisals').then(setD, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load appraisals">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const c = d.counts
  const rate = async (r, n) => { try { await apiPost(`/api/hr/appraisals/${r.id}/rate`, { rating: n }); load() } catch (e) { toast(e.message, 'alert') } }

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Not started', v: c['Not started'] }, { l: 'Self review done', v: c['Self review done'] }, { l: 'Manager review', v: c['Manager review'] }, { l: 'Letters sent', v: c['Letter sent'], d: 'of ' + d.rows.length }]} />
      <DataTable dense title={d.cycle} sub="Increment guide: 5★ 15% · 4★ 10% · 3★ 7% · 2★ 3% · 1★ 0%" rows={d.rows} empty="No employees yet" cols={[
        { h: 'Employee', cell: r => <><span className="nm">{r.name}</span><div className="muted" style={{ fontSize: 11.5 }}>{r.designation} · {inr(r.gross)}</div></> },
        { h: 'Self', cell: r => (r.self ? <span title={r.self_comment}>{'★'.repeat(r.self)}</span> : <span className="muted">—</span>) },
        { h: 'Manager rating', cell: r => (
          <span className="hr-stars">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={r.manager >= n ? 'on' : ''} aria-label={n + ' stars'} disabled={r.status === 'Letter sent'} onClick={() => rate(r, n)}>★</button>)}</span>) },
        { h: 'Last 14 days', cell: r => <span style={{ fontSize: 12 }}>{r.recent.days} days · {r.recent.late} late{r.recent.warnings > 0 && <> · <span className="bad">{r.recent.warnings} warning{r.recent.warnings > 1 ? 's' : ''}</span></>}</span> },
        { h: 'Suggested increment', cell: r => (r.increment != null ? <><b>{r.increment}%</b> <span className="muted" style={{ fontSize: 11.5 }}>→ {inr(r.new_gross)}</span></> : <span className="muted">Rate first</span>) },
        { h: 'Status', cell: r => <Pill tone={r.status === 'Letter sent' ? 'green' : r.status === 'Not started' ? '' : 'blue'}>{r.status}</Pill> },
        { h: '', r: true, cell: r => (r.status === 'Letter sent' ? null : <button className={'btn xs' + (r.manager ? ' pri' : '')} disabled={!r.manager} onClick={() => setDialog({ kind: 'appraisal', emp_id: r.id, increment: r.increment })}>Send letter</button>) },
      ]} />
      {dialog && <LetterForm meta={{ employees: d.rows.map(r => ({ id: r.id, name: r.name, designation: r.designation })), designations: [] }} init={dialog} onClose={() => setDialog(null)} onDone={() => { setDialog(null); load() }} />}
    </>
  )
}
