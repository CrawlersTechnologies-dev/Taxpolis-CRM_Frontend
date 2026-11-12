import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Empty, Icon, Panel } from '../ui'

const inr = n => '₹' + Math.round(n).toLocaleString('en-IN')
const barTone = b => (b.beyond ? 'b' : b.over / Math.max(1, b.allow) >= 0.75 ? 'w' : '')

// HR overview: what HR needs to do today, and who is using extra break time.
export default function HrOverview({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/hr/overview').then(setD, setError) }, [])

  const actions = <>
    <button className="btn" onClick={() => onGo('hrletters')}><Icon name="file" />New letter</button>
    <button className="btn pri" onClick={() => onGo('hremp')}><Icon name="plus" />Add employee</button>
  </>
  if (error) return <>{head()}<Empty title="Couldn’t load the HR overview">{error.message}</Empty></>
  if (!d) return <>{head(actions)}<div className="skel" style={{ height: 300 }} /></>
  const k = d.kpis
  const card = (l, v, s, go, bad) => (
    <div className="kpi" style={{ cursor: 'pointer' }} onClick={() => onGo(go)} key={l}>
      <div className="l">{l}</div><div className="v" style={bad && v ? { color: 'var(--bad)' } : undefined}>{v}</div><div className="d n">{s}</div>
    </div>
  )
  return (
    <>
      {head(actions)}
      <div className="kpis">
        {card('Headcount', k.headcount, `${k.probation} on probation`, 'hremp')}
        {card('Present now', k.present, `${k.leave_pending} leave requests pending`, 'liveboard')}
        {card('Payslips not sent', k.unsent_slips, k.slip_month, 'hrpay', 1)}
        {card('Offers awaiting reply', k.offers_out, `${k.offers_accepted} accepted`, 'hrletters')}
        {card('Advances outstanding', inr(k.advances_outstanding), `${k.advance_requests} new request${k.advance_requests === 1 ? '' : 's'}`, 'hradv')}
      </div>
      <div className="grid g21">
        <div className="stack">
          <Panel title="To do" flush>
            {d.todo.length ? (
              <div className="cm-att">
                {d.todo.map((t, i) => (
                  <div className="li" key={i} style={{ cursor: 'pointer' }} onClick={() => onGo(t.go)}>
                    <span className="cm-ch"><Icon name={t.icon} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13 }}><b>{t.title}</b></div>
                      {t.detail && <div className="muted" style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.detail}</div>}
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
            <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>Extra break used beyond the {d.daily_break}-minute daily break</div>
            {d.breaks.length ? d.breaks.map(x => (
              <div key={x.name} style={{ marginBottom: 12 }}>
                <div className="row sb" style={{ fontSize: 13, marginBottom: 5 }}><span className="nm">{x.name}</span><span className={x.beyond ? 'bad b' : 'muted'}>{x.over} / {x.allow} min</span></div>
                <div className="hr-bar"><i className={barTone(x)} style={{ width: (x.beyond ? 100 : Math.min(100, x.over / Math.max(1, x.allow) * 100)) + '%' }} /></div>
              </div>
            )) : <div className="muted" style={{ fontSize: 13 }}>No one has used extra break time.</div>}
          </Panel>
        </div>
      </div>
    </>
  )
}
