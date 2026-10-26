import { useState } from 'react'
import { ADV_TONE, LT, LT_TONE, inr, joinedBy, lastMonths, mLbl, needsSign } from '../demo/hr'
import { DataTable } from '../demo/parts'
import { Empty, Icon, Panel, Pill } from '../ui'
import { AdvModal, LetterModal, SlipModal, fdate, useHr } from './shared'
import { BreakBar } from './Breaks'

// My HR (every employee, demo data): your letters, payslips, salary advances and break allowance.
export default function MyHr({ head, me }) {
  const hr = useHr(me)
  const [dialog, setDialog] = useState(null)
  const u = hr.by
  const e = hr.emps[u]
  if (!e) return <>{head()}<Empty title="No employee record">This account has no payroll record.</Empty></>

  const b = hr.brk(u)
  const L = hr.letters.filter(l => l.uid === u && l.status !== 'Draft')
  const A = hr.advances.filter(a => a.uid === u)
  const months = lastMonths(7).slice(0, 6).reverse().filter(k => joinedBy(e, k))
  const todo = L.filter(l => ['Sent', 'Viewed'].includes(l.status))
  const open = l => {
    if (!l.viewedAt) hr.setLetters(list => list.map(x => (x.id === l.id ? { ...x, viewedAt: Date.now(), status: x.status === 'Sent' ? 'Viewed' : x.status } : x)))
    setDialog({ letter: l })
  }
  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ adv: true })}><Icon name="plus" />Request advance</button>)}
      {todo.map(l => (
        <div className="cm-banner" key={l.id} style={{ borderColor: 'var(--brand)', background: 'var(--brand-soft)' }}>
          <Icon name="file" />
          <div style={{ flex: 1 }}><div className="b">{LT[l.type]} waiting for you</div><div style={{ fontSize: 13 }}>Please {needsSign(l) ? 'read and sign' : 'read and acknowledge'} it.</div></div>
          <button className="btn sm pri" onClick={() => open(l)}>Open</button>
        </div>
      ))}
      <div className="grid g2">
        <div className="stack">
          <Panel title="Extra break this month">
            <div className="row sb" style={{ marginBottom: 8 }}><span className="big" style={{ fontSize: 26 }}>{b.left} min</span><span className="muted" style={{ fontSize: 12.5 }}>left of {b.allow} min</span></div>
            <BreakBar b={b} />
            <div className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Daily break is {hr.policy.daily} min. Anything longer comes from this monthly allowance.
              {b.beyond > 0 && <> <b className="bad">You are {b.beyond} min over: {hr.policy.mode === 'lop' ? b.lop + ' day loss of pay' : inr(b.ded) + ' deduction'} this month.</b></>}</div>
          </Panel>
          <Panel title="Payslips" flush>
            <div className="tw"><table className="t hr-mx"><tbody>
              {months.map(m => {
                const sent = hr.slipSt(u, m) === 'sent'
                return <tr key={m}><td>{mLbl(m, true)}</td><td>{sent ? <b className="num">{inr(hr.calc(u, m).net)}</b> : <span className="muted">Not released yet</span>}</td><td>{sent && <button className="btn xs ghost" onClick={() => setDialog({ slip: m })}>View</button>}</td></tr>
              })}</tbody></table></div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="My letters" flush>
            {L.length ? (
              <div className="cm-att">
                {L.map(l => (
                  <div className="li" key={l.id} style={{ cursor: 'pointer' }} onClick={() => open(l)}>
                    <span className="cm-ch"><Icon name={l.type === 'warning' ? 'alert' : 'file'} /></span>
                    <div style={{ flex: 1 }}><div className="b" style={{ fontSize: 13 }}>{LT[l.type]}</div><div className="muted" style={{ fontSize: 12 }}>{fdate(l.sentAt)}</div></div>
                    <Pill tone={LT_TONE[l.status]}>{l.status}</Pill>
                  </div>
                ))}
              </div>
            ) : <Empty title="No letters" />}
          </Panel>
          {A.length ? <DataTable dense title="Salary advances" rows={A} cols={[
            { h: 'Requested', cell: a => fdate(a.reqAt) }, { h: 'Amount', cell: a => inr(a.amt) },
            { h: 'Status', cell: a => <Pill tone={ADV_TONE[hr.advSt(a)]}>{hr.advSt(a)}</Pill> },
            { h: 'Recovered', cell: a => (a.status === 'Approved' ? `${inr(hr.recovered(a))} of ${inr(a.amt)}` : '—') }]} />
            : <Panel title="Salary advances"><Empty title="No advances">Need money before payday? Request an advance.</Empty></Panel>}
        </div>
      </div>
      {dialog?.adv && <AdvModal hr={hr} self onClose={() => setDialog(null)} />}
      {dialog?.letter && <LetterModal hr={hr} letter={dialog.letter} mine onClose={() => setDialog(null)} />}
      {dialog?.slip && <SlipModal hr={hr} u={u} m={dialog.slip} onClose={() => setDialog(null)} />}
    </>
  )
}
