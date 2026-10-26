import { useState } from 'react'
import { LT, curM, inr, mLbl, needsSign, payM } from '../demo/hr'
import { Empty, Icon, Panel, ago } from '../ui'
import { EmpModal, NewLetterModal, fdate, useHr } from './shared'

const barTone = b => (b.beyond ? 'b' : b.over / Math.max(1, b.allow) >= 0.75 ? 'w' : '')

// HR overview (demo data): what HR needs to do today, and who is using extra break time.
export default function HrOverview({ head, me, onGo }) {
  const hr = useHr(me)
  const [dialog, setDialog] = useState(null)
  const pm = payM()
  const notSent = hr.staff.filter(u => hr.slipSt(u, pm) !== 'sent')
  const offers = hr.letters.filter(l => l.type === 'offer' && ['Sent', 'Viewed'].includes(l.status))
  const unack = hr.letters.filter(l => l.uid && ['Sent', 'Viewed'].includes(l.status))
  const advReq = hr.advances.filter(a => a.status === 'Requested')
  const advOut = hr.advances.filter(a => hr.advSt(a) === 'Approved').reduce((s, a) => s + a.amt - hr.recovered(a), 0)
  const brk = hr.staff.map(u => ({ u, b: hr.brk(u) })).filter(x => x.b.over > 0).sort((a, b) => b.b.over - a.b.over)
  const present = Object.values(hr.live).filter(a => ['online', 'break', 'late'].includes(a.status)).length
  const lv = hr.leaves.filter(l => l.status === 'pending').length

  const todo = [
    ...(notSent.length ? [[<b key="s">{notSent.length} payslip{notSent.length > 1 ? 's' : ''} for {mLbl(pm)} not sent</b>, notSent.map(hr.name).join(', '), 'hrpay', 'receipt']] : []),
    ...advReq.map(a => [<><b>Advance request · {hr.name(a.uid)}</b> · {inr(a.amt)}</>, a.reason, 'hradv', 'receipt']),
    ...offers.filter(l => l.expires && l.expires - Date.now() < 2 * 86400000).map(l => [<b key={l.id}>Offer expiring · {l.cand.name}</b>, `${l.cand.desig} · ${l.status} · expires ${fdate(l.expires)}`, 'hrletters', 'file']),
    ...brk.filter(x => x.b.beyond).map(x => [<b key={x.u}>Break limit crossed · {hr.name(x.u)}</b>, `${x.b.over} extra min of ${x.b.allow} allowed · ${hr.policy.mode === 'lop' ? x.b.lop + ' day loss of pay' : inr(x.b.ded) + ' deduction'}`, 'hrbreak', 'clock']),
    ...(lv ? [[<b key="lv">{lv} leave request{lv > 1 ? 's' : ''} to approve</b>, '', 'leave', 'cal']] : []),
    ...unack.map(l => [<><b>{LT[l.type]} not {needsSign(l) ? 'signed' : 'acknowledged'}</b> · {hr.name(l.uid)}</>, 'Sent ' + ago(l.sentAt), 'hrletters', 'file']),
  ]
  const card = (l, v, s, go, bad) => (
    <div className="kpi" style={{ cursor: 'pointer' }} onClick={() => onGo(go)} key={l}>
      <div className="l">{l}</div><div className="v" style={bad && v ? { color: 'var(--bad)' } : undefined}>{v}</div><div className="d n">{s}</div>
    </div>
  )
  return (
    <>
      {head(<>
        <button className="btn" onClick={() => setDialog('letter')}><Icon name="file" />New letter</button>
        <button className="btn pri" onClick={() => setDialog('emp')}><Icon name="plus" />Add employee</button>
      </>)}
      <div className="kpis">
        {card('Headcount', hr.staff.length, `${hr.staff.filter(u => hr.emps[u].status === 'Probation').length} on probation`, 'hremp')}
        {card('Present now', present, `${lv} leave requests pending`, 'liveboard')}
        {card('Payslips not sent', notSent.length, mLbl(pm), 'hrpay', 1)}
        {card('Offers awaiting reply', offers.length, `${hr.letters.filter(l => l.type === 'offer' && l.status === 'Accepted').length} accepted`, 'hrletters')}
        {card('Advances outstanding', inr(advOut), `${advReq.length} new request${advReq.length === 1 ? '' : 's'}`, 'hradv')}
      </div>
      <div className="grid g21">
        <div className="stack">
          <Panel title="To do" flush>
            {todo.length ? (
              <div className="cm-att">
                {todo.map((t, i) => (
                  <div className="li" key={i} style={{ cursor: 'pointer' }} onClick={() => onGo(t[2])}>
                    <span className="cm-ch"><Icon name={t[3]} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13 }}>{t[0]}</div>
                      {t[1] && <div className="muted" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t[1]}</div>}
                    </div>
                    <Icon name="chev" style={{ width: 14, height: 14, color: 'var(--faint)' }} />
                  </div>
                ))}
              </div>
            ) : <Empty title="All done">Nothing needs HR right now.</Empty>}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Breaks this month" right={<button className="btn xs ghost" onClick={() => onGo('hrbreak')}>Policy →</button>}>
            <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>Extra break used beyond the {hr.policy.daily}-minute daily break</div>
            {brk.length ? brk.slice(0, 6).map(x => (
              <div key={x.u} style={{ marginBottom: 12 }}>
                <div className="row sb" style={{ fontSize: 13, marginBottom: 5 }}><span className="nm">{hr.name(x.u)}</span><span className={x.b.beyond ? 'bad b' : 'muted'}>{x.b.over} / {x.b.allow} min</span></div>
                <div className="hr-bar"><i className={barTone(x.b)} style={{ width: (x.b.beyond ? 100 : Math.min(100, x.b.over / Math.max(1, x.b.allow) * 100)) + '%' }} /></div>
              </div>
            )) : <div className="muted" style={{ fontSize: 13 }}>No one has used extra break time.</div>}
          </Panel>
        </div>
      </div>
      {dialog === 'letter' && <NewLetterModal hr={hr} onClose={() => setDialog(null)} />}
      {dialog === 'emp' && <EmpModal hr={hr} onClose={() => setDialog(null)} onSaved={id => onGo('employee/' + id)} />}
    </>
  )
}
