import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'
import { ADV_TONE, AdvanceModal, inr } from './Advances.jsx'
import { BreakBar } from './Breaks'
import { LT_TONE, LetterModal } from './Letters.jsx'
import { SlipModal } from './Payroll.jsx'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// My HR (every employee): your letters, payslips, salary advances, break allowance and yearly review.
export default function MyHr({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/me/hr').then(setD, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="No employee record">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const b = d.break
  const ap = d.appraisal

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ adv: true })}><Icon name="plus" />Request advance</button>)}
      {d.todo.map(l => (
        <div className="cm-banner" key={l.id} style={{ borderColor: 'var(--brand)', background: 'var(--brand-soft)' }}>
          <Icon name="file" />
          <div style={{ flex: 1 }}><div className="b">{l.label} waiting for you</div><div style={{ fontSize: 13 }}>Please {l.needs_signature ? 'read and sign' : 'read and acknowledge'} it.</div></div>
          <button className="btn sm pri" onClick={() => setDialog({ letter: l.pk })}>Open</button>
        </div>
      ))}
      <div className="grid g2">
        <div className="stack">
          <Panel title="Extra break this month">
            <div className="row sb" style={{ marginBottom: 8 }}><span className="big" style={{ fontSize: 26 }}>{b.left} min</span><span className="muted" style={{ fontSize: 12.5 }}>left of {b.allow} min</span></div>
            <BreakBar b={b} />
            <div className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Daily break is {d.policy.daily} min. Anything longer comes from this monthly allowance.
              {b.beyond > 0 && <> <b className="bad">You are {b.beyond} min over: {d.policy.mode === 'lop' ? b.lop + ' day loss of pay' : inr(b.penalty) + ' deduction'} this month.</b></>}</div>
          </Panel>
          {d.incentives?.length > 0 && (
            <Panel title="Incentives">
              {d.incentives.map((i, n) => (
                <div key={n} className="row sb" style={{ padding: '6px 0', fontSize: 13 }}>
                  <span>{i.type} · {i.label}<div className="muted" style={{ fontSize: 12 }}>{i.reason}</div></span>
                  <span style={{ textAlign: 'right' }}><b className="num">{inr(i.amount)}</b><div><Pill tone={i.status === 'approved' ? 'green' : 'amber'}>{i.status === 'approved' ? 'In your pay' : 'Waiting for approval'}</Pill></div></span>
                </div>
              ))}
            </Panel>
          )}
          <Panel title="Payslips" flush>
            {d.payslips.length ? <div className="tw"><table className="t hr-mx"><tbody>
              {d.payslips.map(p => (
                <tr key={p.month}><td>{p.label}</td><td><b className="num">{inr(p.net)}</b></td><td><button className="btn xs ghost" onClick={() => setDialog({ slip: p.month })}>View</button></td></tr>
              ))}</tbody></table></div> : <Empty title="No payslips yet">Payslips appear here when HR sends them.</Empty>}
          </Panel>
          <Panel title={ap.cycle}>
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">Status</span><Pill tone={ap.status === 'Letter sent' ? 'green' : ap.status === 'Not started' ? '' : 'blue'}>{ap.status}</Pill></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 8 }}><span className="muted">Your rating</span><span>{ap.self ? '★'.repeat(ap.self) : '—'}</span></div>
            {ap.open && <div style={{ marginTop: 10 }}><button className="btn xs soft" onClick={() => setDialog({ review: true })}>{ap.self ? 'Change my self review' : 'Do my self review'}</button></div>}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="My letters" flush>
            {d.letters.length ? (
              <div className="cm-att">
                {d.letters.map(l => (
                  <div className="li" key={l.id} style={{ cursor: 'pointer' }} onClick={() => setDialog({ letter: l.pk })}>
                    <span className="cm-ch"><Icon name={l.kind === 'warning' ? 'alert' : 'file'} /></span>
                    <div style={{ flex: 1 }}><div className="b" style={{ fontSize: 13 }}>{l.label}</div><div className="muted" style={{ fontSize: 12 }}>{fdate(l.sent_at)}</div></div>
                    <Pill tone={LT_TONE[l.status]}>{l.status}</Pill>
                  </div>
                ))}
              </div>
            ) : <Empty title="No letters" />}
          </Panel>
          {d.advances.length ? <DataTable dense title="Salary advances" rows={d.advances} cols={[
            { h: 'Requested', cell: a => fdate(a.requested_at) }, { h: 'Amount', cell: a => inr(a.amount) },
            { h: 'Status', cell: a => <Pill tone={ADV_TONE[a.status]}>{a.status}</Pill> },
            { h: 'Recovered', cell: a => (['Approved', 'Closed'].includes(a.status) ? `${inr(a.recovered)} of ${inr(a.amount)}` : '—') }]} />
            : <Panel title="Salary advances"><Empty title="No advances">Need money before payday? Request an advance (up to {inr(d.max_advance)}).</Empty></Panel>}
        </div>
      </div>
      {dialog?.adv && <AdvanceModal self onClose={() => setDialog(null)} onDone={load} />}
      {dialog?.letter && <LetterModal pk={dialog.letter} onClose={() => setDialog(null)} onChanged={load} />}
      {dialog?.slip && <SlipModal url={`/api/hr/me/payslip/${dialog.slip}`} onClose={() => { setDialog(null); load() }} />}
      {dialog?.review && (
        <Modal title={'Self review · ' + ap.cycle} submit="Save review" onClose={() => setDialog(null)} onSubmit={async v => {
          if (!v.rating) return 'Choose a rating.'
          await apiPost('/api/hr/me/appraisal', { rating: +v.rating, comment: v.comment.trim() })
          toast('Self review saved', 'check')
          load()
        }}>
          <Field label="How would you rate your year?"><select className="inp" name="rating" defaultValue={ap.self || ''}><option value="">Choose…</option>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)} {n}</option>)}</select></Field>
          <Field label="Comment (optional)"><textarea className="inp" name="comment" defaultValue={ap.comment} /></Field>
        </Modal>
      )}
    </>
  )
}
