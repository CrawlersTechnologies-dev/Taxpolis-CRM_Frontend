import { isLate } from '../demo/cases'
import { Kpis } from '../demo/parts'
import { Pill } from '../ui'
import { CaseTable, caseCols, useCases } from './parts'

// Document review (Process): submitted cases to check, and cases waiting on corrections.
export default function Review({ head, me, onGo }) {
  const { mine } = useCases(me)
  const Q = mine.filter(k => k.status === 'submitted').sort((a, b) => a.statusSince - b.statusSince)
  const W = mine.filter(k => ['returned', 'resubmission'].includes(k.status))
  const reviews = mine.flatMap(k => k.reviews)
  const rate = reviews.length ? Math.round(reviews.filter(r => r.result === 'returned').length / reviews.length * 100) : 0
  const waitCols = caseCols()
  waitCols[5] = { ...waitCols[5], h: 'Waiting' }
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'To review', v: Q.length, d: `${Q.filter(isLate).length} waiting over a day` }, { l: 'Resubmissions', v: Q.filter(k => k.round > 1).length, d: 'second look' },
        { l: 'Waiting on corrections', v: W.length, d: 'with agent or client' }, { l: 'Return rate', v: rate + '%', d: 'all reviews' }]} />
      <CaseTable title="To review" rows={Q} onGo={onGo} empty="Queue is clear" extra={[
        { h: 'Round', cell: k => <Pill tone={k.round > 1 ? 'violet' : ''}>Round {k.round}</Pill> },
        { h: 'Documents', cell: k => <span className="num">{k.docs.length}</span> }]} />
      <div style={{ height: 16 }} />
      <CaseTable title="Waiting on corrections" rows={W} onGo={onGo} empty="Nothing returned"
        extra={[{ h: 'Remarks', cell: k => <span className="muted" style={{ whiteSpace: 'normal' }}>{k.reviews[k.reviews.length - 1]?.remarks}</span> }]} />
    </>
  )
}
