import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { isLate } from '../caseutil'
import { Kpis } from '../parts'
import { Empty, Pill } from '../ui'
import { CaseTable, caseCols, useCases } from './parts'

// Document review (Process): submitted cases to check, and cases waiting on corrections.
export default function Review({ head, me, onGo }) {
  const { mine, error } = useCases(me, { status: 'submitted,returned,resubmission' }) // only the stages this screen shows
  const [rate, setRate] = useState(0) // the return rate over all reviews, worked out on the server
  useEffect(() => { apiGet('/api/cases/review-stats').then(s => setRate(s.return_rate), () => {}) }, [])
  const Q = mine.filter(k => k.status === 'submitted').sort((a, b) => a.statusSince - b.statusSince)
  const W = mine.filter(k => ['returned', 'resubmission'].includes(k.status))
  if (error) return <>{head()}<Empty title="The review queue did not load">{error.message}. Cases may be waiting: reload the page, and tell the server team if this stays.</Empty></>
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
