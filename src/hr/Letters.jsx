import { useState } from 'react'
import { LT, LT_TONE, inr, needsSign } from '../demo/hr'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Icon, Pill } from '../ui'
import { LetterModal, NewLetterModal, fdate, useHr } from './shared'

// Letters (demo data): offer, appointment, warning, appraisal and relieving letters, and who opened or signed them.
export default function Letters({ head, me }) {
  const hr = useHr(me)
  const [f, setF] = useState('all')
  const [dialog, setDialog] = useState(null)
  const L = hr.letters
  const rows = L.filter(l => f === 'all' || l.type === f).sort((a, b) => (b.sentAt || b.created) - (a.sentAt || a.created))
  const pending = L.filter(l => ['Sent', 'Viewed'].includes(l.status))
  const chips = [['all', 'All', L.length], ...Object.entries(LT).map(([k, v]) => [k, v.replace(' letter', '').replace(' & increment', ''), L.filter(x => x.type === k).length])]
  const who = l => (l.uid ? hr.name(l.uid) : l.cand.name)
  const detail = l => (l.type === 'offer' ? `${inr(l.ctc)}/month · joins ${fdate(l.joinOn)}${l.expires && ['Sent', 'Viewed'].includes(l.status) ? ' · expires ' + fdate(l.expires) : ''}`
    : l.type === 'warning' ? `${l.level} · ${l.reason.slice(0, 70)}` : l.type === 'appraisal' ? `+${l.inc}% → ${inr(l.newCtc)}` : '—')
  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ new: { type: f !== 'all' ? f : 'offer' } })}><Icon name="plus" />New letter</button>)}
      <Kpis items={[
        { l: 'Offers out', v: L.filter(l => l.type === 'offer' && ['Sent', 'Viewed'].includes(l.status)).length, d: `${L.filter(l => l.type === 'offer' && l.status === 'Accepted').length} accepted · ${L.filter(l => l.type === 'offer' && l.status === 'Declined').length} declined` },
        { l: 'Waiting for signature', v: pending.filter(needsSign).length }, { l: 'Not acknowledged', v: pending.filter(l => !needsSign(l)).length, d: 'warnings and appraisals' },
        { l: 'Warning letters', v: L.filter(l => l.type === 'warning').length, d: 'this year' }]} />
      <FilterBar value={f} onValue={setF} chips={chips} />
      <DataTable rows={rows} empty="No letters" onRow={l => setDialog({ view: l })} cols={[
        { h: 'Letter', cell: l => <><span className="mono muted" style={{ fontSize: 11.5 }}>{l.id}</span><div className="b" style={{ fontSize: 13 }}>{LT[l.type]}</div></> },
        { h: 'To', cell: l => <><span className="nm">{who(l)}</span><div className="muted" style={{ fontSize: 11.5 }}>{l.cand ? 'Candidate · ' + l.cand.email : hr.emps[l.uid].desig}</div></> },
        { h: 'Details', cell: l => <span className="fg2" style={{ fontSize: 12.5, whiteSpace: 'normal' }}>{detail(l)}</span> },
        { h: 'Sent', cell: l => (l.sentAt ? fdate(l.sentAt) : <span className="muted">Draft</span>) },
        { h: 'Opened', cell: l => (l.viewedAt ? <span className="ok">{fdate(l.viewedAt)}</span> : <span className="muted">Not yet</span>) },
        { h: 'Status', cell: l => <><Pill tone={LT_TONE[l.status]}>{l.status}</Pill>{l.signedAt && l.status !== 'Declined' && <div className="muted" style={{ fontSize: 11 }}>{fdate(l.signedAt)}</div>}</> },
      ]} />
      {dialog?.new && <NewLetterModal hr={hr} init={dialog.new} onClose={() => setDialog(null)} onCreated={l => setDialog({ view: l })} />}
      {dialog?.view && <LetterModal hr={hr} letter={dialog.view} mine={false} onClose={() => setDialog(null)} />}
    </>
  )
}
