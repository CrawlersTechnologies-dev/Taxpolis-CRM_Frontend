import { useState } from 'react'
import { useDemo } from '../demo/store'
import { INC_BY, inr } from '../demo/hr'
import { DataTable, Kpis } from '../demo/parts'
import { Pill } from '../ui'
import { NewLetterModal, useHr } from './shared'

// Appraisals (demo data): rate each person, decide the increment and send the letter.
export default function Appraisals({ head, me }) {
  const hr = useHr(me)
  const [attLog] = useDemo('hrAtt')
  const [warnings] = useDemo('warnings')
  const [dialog, setDialog] = useState(null)
  const I = hr.appr.items
  const S = hr.staff
  const count = s => S.filter(u => (I[u] || {}).status === s).length
  const rate = (u, n) => hr.setAppr(a => ({ ...a, items: { ...a.items, [u]: { ...a.items[u], mgr: n, status: 'Manager review' } } }))
  const recent = u => {
    const since = Date.now() - 14 * 86400000
    const att = attLog.filter(a => a.uid === u && a.in > since)
    const W = warnings.filter(w => w.uid === u && w.sev !== 'Notice').length + hr.letters.filter(l => l.uid === u && l.type === 'warning').length
    return { att: att.length, late: att.filter(a => a.late).length, W }
  }
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Not started', v: count('Not started') }, { l: 'Self review done', v: count('Self review done') }, { l: 'Manager review', v: count('Manager review') }, { l: 'Letters sent', v: count('Letter sent'), d: 'of ' + S.length }]} />
      <DataTable dense sub="Increment guide: 5★ 15% · 4★ 10% · 3★ 7% · 2★ 3% · 1★ 0%" rows={S.map(u => ({ id: u, u, it: I[u] || { status: 'Not started' } }))} cols={[
        { h: 'Employee', cell: ({ u }) => <><span className="nm">{hr.name(u)}</span><div className="muted" style={{ fontSize: 11.5 }}>{hr.emps[u].desig} · {inr(hr.emps[u].ctc)}</div></> },
        { h: 'Self', cell: ({ it }) => (it.self ? '★'.repeat(it.self) : <span className="muted">—</span>) },
        { h: 'Manager rating', cell: ({ u, it }) => (
          <span className="hr-stars">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={it.mgr >= n ? 'on' : ''} aria-label={n + ' stars'} disabled={it.status === 'Letter sent'} onClick={() => rate(u, n)}>★</button>)}</span>) },
        { h: 'Last 14 days', cell: ({ u }) => { const k = recent(u); return <span style={{ fontSize: 12 }}>{k.att} days · {k.late} late{k.W > 0 && <> · <span className="bad">{k.W} warning{k.W > 1 ? 's' : ''}</span></>}</span> } },
        { h: 'Suggested increment', cell: ({ u, it }) => (it.mgr ? <><b>{INC_BY[it.mgr]}%</b> <span className="muted" style={{ fontSize: 11.5 }}>→ {inr(Math.round(hr.emps[u].ctc * (1 + INC_BY[it.mgr] / 100) / 100) * 100)}</span></> : <span className="muted">Rate first</span>) },
        { h: 'Status', cell: ({ it }) => <Pill tone={it.status === 'Letter sent' ? 'green' : it.status === 'Not started' ? '' : 'blue'}>{it.status}</Pill> },
        { h: '', r: true, cell: ({ u, it }) => (it.status === 'Letter sent' ? null : <button className={'btn xs' + (it.mgr ? ' pri' : '')} disabled={!it.mgr} onClick={() => setDialog({ type: 'appraisal', uid: u, inc: INC_BY[it.mgr] })}>Send letter</button>) },
      ]} />
      {dialog && <NewLetterModal hr={hr} init={dialog} onClose={() => setDialog(null)} />}
    </>
  )
}
