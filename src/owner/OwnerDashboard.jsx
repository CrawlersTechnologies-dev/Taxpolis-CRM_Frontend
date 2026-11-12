import { useEffect, useState } from 'react'
import { apiDownload, apiGet } from '../api'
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
      <Kpis items={[{ l: 'Revenue this month', v: usd(d.revenue.month), d: `${usd(d.revenue.week)} this week` },
        { l: 'Outstanding', v: usd(d.revenue.outstanding), d: `${d.revenue.outstanding_count} invoices · ${d.revenue.overdue} overdue` },
        { l: 'Payments to confirm', v: d.revenue.to_confirm, d: 'Billing assigns the CPA' }]} />
      <Kpis items={[{ l: 'Leads → cases', v: `${k.leads} → ${k.cases}`, d: `${k.conversion}% conversion` }, { l: 'Open cases', v: k.open_cases, d: `${k.overdue_cases} overdue` },
        { l: 'Tickets open', v: k.tickets_open }, { l: 'Avg cycle time', v: k.cycle_days != null ? k.cycle_days + ' d' : '—', d: 'link → closed' }]} />
      <div className="grid g21">
        <Panel title="Open cases by step" right={<button className="btn xs ghost" onClick={() => onGo('cases')}>Tracker</button>}>
          {d.by_step.length ? <Bars rows={d.by_step.map(s => [s.label, s.n])} tone="warn" /> : <Empty title="No open cases" />}
        </Panel>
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
      <Panel title="Money received per week" right={<span className="muted" style={{ fontSize: 12 }}>last 8 weeks · {usd(d.revenue.total)} in total</span>}>
        {d.revenue.total > 0 ? <Bars rows={d.revenue.chart.map(w => [w.label, w.amount])} tone="ok" fmt={usd} /> : <Empty title="No payments yet">Payments appear here as Billing records them or clients pay by card.</Empty>}
      </Panel>
      <div style={{ height: 16 }} />
      <div className="grid g2">
        <Panel title="Cases opened by agent">{d.by_agent.length ? <Bars rows={d.by_agent.map(a => [a.name, a.n])} tone="ok" /> : <Empty title="No cases yet" />}</Panel>
        <Panel title="Leads">
          <div className="kv">{Object.entries(d.leads_split).map(([key, v]) => <div className="row sb" key={key}><span className="fg2">{key}</span><b className="num">{v}</b></div>)}</div>
          <div style={{ marginTop: 12 }}><button className="btn xs soft" onClick={() => onGo('leads')}>Manage leads</button></div>
        </Panel>
      </div>
    </>
  )
}
