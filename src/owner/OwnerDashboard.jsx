import { useEffect, useState } from 'react'
import { apiDownload, apiGet } from '../api'
import { kmoney } from '../caseutil'
import { Kpis } from '../parts'
import { Empty, Icon, Note, Panel, Pill, toast } from '../ui'

function Bars({ rows, tone, fmt }) {
  const max = Math.max(1, ...rows.map(r => r[1]))
  return rows.map(([l, v]) => (
    <div className="hbar" key={l}><span className="fg2">{l}</span><div className={'bar ' + tone}><i style={{ width: Math.round(v / max * 100) + '%' }} /></div><span className="num b" style={{ textAlign: 'right' }}>{fmt ? fmt(v) : v}</span></div>
  ))
}

const usd = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 })

// Owner dashboard: revenue, leads, cases and exceptions across every team.
export default function OwnerDashboard({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/owner/dashboard').then(setD, setError) }, [])

  const actions = <>
    <button className="btn" onClick={() => apiDownload('/api/admin/filed-archive/export?type=xlsx', `taxpolis_filed_closed_leads_${new Date().toISOString().slice(0, 10)}.xlsx`).catch(e => toast(e.message, 'alert'))}><Icon name="down" />Filed &amp; closed leads (Excel)</button>
    <button className="btn" onClick={() => onGo('import')}><Icon name="upload" />Upload leads</button>
    <button className="btn pri" onClick={() => onGo('leads')}><Icon name="plus" />Add lead</button>
  </>
  if (error) return <>{head()}<Empty title="Couldn’t load the dashboard">{error.message}</Empty></>
  if (!d) return <>{head(actions)}<div className="skel" style={{ height: 300 }} /></>
  const k = d.kpis
  const E = d.exceptions

  return (
    <>
      {head(actions)}
      <div className="btns" style={{ marginBottom: 14 }}>
        <button className="btn" onClick={() => onGo('teamrep')}><Icon name="chart" />Team report</button>
        <button className="btn" onClick={() => onGo('health')}><Icon name="user" />Employee health</button>
        <button className="btn" onClick={() => onGo('allboard')}><Icon name="star" />Leaderboards</button>
        <button className="btn" onClick={() => onGo('cact')}><Icon name="eye" />Client activity</button>
      </div>
      <Kpis items={[{ l: 'Revenue this month', v: kmoney(d.revenue.month), d: 'month to date' },
        { l: 'Outstanding invoices', v: kmoney(d.revenue.outstanding), d: `${d.revenue.outstanding_count} unpaid` },
        // Cases where the money came in but nobody has confirmed it and assigned the CPA yet.
        { l: 'Payments to confirm', v: d.revenue.to_confirm, d: 'Billing assigns the CPA',
          onClick: () => onGo('billing'), title: 'Open Invoices & payments' },
        { l: 'Leads → cases', v: `${k.leads} → ${k.cases}`, d: `${k.conversion}% conversion` },
        { l: 'Open cases', v: k.open_cases, d: `${k.overdue_cases ? '▼ ' : ''}${k.overdue_cases} overdue`, t: k.overdue_cases ? 'down' : 'n' },
        { l: 'Tickets open', v: k.tickets_open }, { l: 'Avg cycle time', v: k.cycle_days != null ? k.cycle_days + ' d' : '—', d: 'link → closed' }]} />
      <div className="grid g31">
        <Panel title="Weekly revenue" right={<span className="muted" style={{ fontSize: 12 }}>Last 12 weeks · all payments</span>}><WeekChart weeks={d.revenue.chart} /></Panel>
        <Panel title="Exceptions needing you" right={<Pill tone={E.length ? 'red' : 'green'}>{E.length}</Pill>}>
          {E.length ? (
            <div className="list">
              {E.slice(0, 8).map((r, i) => (
                <button key={i} className="li" style={{ width: '100%', textAlign: 'left' }} onClick={() => onGo(r[3])}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', flex: 'none', background: r[0] === 'red' ? 'var(--bad)' : 'var(--warn)' }} />
                  <div className="grow"><div className="b">{r[1]}</div><div className="s">{r[2]}</div></div>
                  <Icon name="chev" style={{ color: 'var(--faint)' }} />
                </button>
              ))}
            </div>
          ) : <Empty title="No exceptions">Everything is on track.</Empty>}
        </Panel>
      </div>
      <div className="grid g3" style={{ marginTop: 16 }}>
        <Panel title="Open cases by step" right={<button className="btn xs ghost" onClick={() => onGo('cases')}>Tracker</button>}>
          {d.by_step.length ? <Bars rows={d.by_step.map(s => [s.label, s.n])} tone="warn" /> : <Empty title="No open cases" />}
        </Panel>
        <Panel title="Cases opened by agent">{d.by_agent.length ? <Bars rows={d.by_agent.map(a => [a.name, a.n])} tone="ok" /> : <Empty title="No cases yet" />}</Panel>
        <Panel title="Leads">
          <div className="kv">{Object.entries(d.leads_split).map(([key, v]) => <div className="row sb" key={key}><span className="fg2">{key}</span><b className="num">{v}</b></div>)}</div>
          <div style={{ marginTop: 12 }}><button className="btn xs soft" onClick={() => onGo('leads')}>Manage leads</button></div>
        </Panel>
      </div>
    </>
  )
}

// Twelve bars, one per week, the latest in the brand colour. Hover a bar for the exact amount.
function WeekChart({ weeks }) {
  const W = 640, H = 200, pl = 38, pb = 26, pt = 14
  const max = Math.ceil(Math.max(...weeks.map(w => w.amount), 1000) / 2000) * 2000
  const bw = (W - pl - 8) / weeks.length
  const y = v => pt + (H - pt - pb) * (1 - v / max)
  const tick = t => (t >= 1000 ? '$' + t / 1000 + 'k' : '$' + t)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Weekly revenue, last 12 weeks">
      {[0, 1, 2, 3, 4].map(i => { const t = max / 4 * i; return <g key={i}><line x1={pl} x2={W - 4} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t ? '3 4' : undefined} />
        <text x={pl - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{tick(t)}</text></g> })}
      {weeks.map((w, i) => {
        const x = pl + i * bw + bw * 0.18, bar = bw * 0.64, last = i === weeks.length - 1
        return (
          <g key={i}><title>{`Week of ${w.label}: ${usd(w.amount)}`}</title>
            <rect x={x} y={y(w.amount)} width={bar} height={Math.max(0, y(0) - y(w.amount))} rx="4" fill={last ? 'var(--brand)' : 'var(--brand-line)'} />
            {i % 2 === 1 && <text x={x + bar / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fill="var(--muted)">{w.label}</text>}
            {last && <text x={x + bar / 2} y={y(w.amount) - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--fg)">{kmoney(w.amount)}</text>}
          </g>
        )
      })}
    </svg>
  )
}
