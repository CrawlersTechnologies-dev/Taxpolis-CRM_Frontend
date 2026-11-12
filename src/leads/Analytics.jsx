import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Kpis } from '../parts'
import { Empty, Panel, ago } from '../ui'

const RANGES = [['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['all', 'All time']]

function Bars({ rows, value = r => r.n, label = r => r.label }) {
  const max = Math.max(1, ...rows.map(value))
  return rows.map(r => (
    <div key={label(r)} className="row sb" style={{ gap: 10, padding: '4px 0', fontSize: 13 }}>
      <span style={{ width: 120, flex: 'none' }}>{label(r)}</span>
      <span style={{ flex: 1, background: 'var(--line)', borderRadius: 4, height: 10 }}><i style={{ display: 'block', height: 10, borderRadius: 4, background: '#068EF1', width: (value(r) / max * 100) + '%' }} /></span>
      <b className="num" style={{ width: 36, textAlign: 'right' }}>{value(r)}</b>
    </div>
  ))
}

// Analytics: calls, outcomes and the lead funnel, from the calls logged in the Dialer.
export default function Analytics({ head }) {
  const [range, setRange] = useState('7')
  const [agent, setAgent] = useState('')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet(`/api/leads/analytics?range=${range}${agent ? '&agent=' + agent : ''}`).then(setD, setError) }, [range, agent])
  if (error) return <>{head()}<Empty title="Analytics aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const k = d.kpis
  const rate = k.calls ? Math.round(k.connected / k.calls * 100) + '% connected' : ''
  const name = RANGES.find(r => r[0] === range)[1]
  return (
    <>
      {head()}
      <div className="filt">
        <div className="chips">{RANGES.map(([v, l]) => <button key={v} className={'chip' + (range === v ? ' on' : '')} onClick={() => setRange(v)}>{l}</button>)}</div>
        {d.all_scope && <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Agent" value={agent} onChange={e => setAgent(e.target.value)}><option value="">All agents</option>{d.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>}
      </div>
      <Kpis items={[{ l: 'Total calls made', v: k.calls, d: k.calls ? `${k.connected} connected · ${rate}` : '' }, { l: 'Links shared', v: k.links, d: k.leads ? Math.round(k.links / k.leads * 100) + '% of leads' : '' },
        { l: 'Leads handled', v: k.handled, d: k.interested + ' interested' }, { l: 'Talk time', v: k.minutes + ' min', d: k.calls ? 'avg ' + (k.minutes / k.calls).toFixed(1) + ' min per call' : '' },
        { l: 'New leads', v: k.leads, d: k.clients + ' became clients' }]} />
      <div className="grid g21" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Calls per day"><Bars rows={d.per_day} value={r => r.n} label={r => new Date(r.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} /></Panel>
          <Panel flush title="Recent calls">
            {d.recent.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th>When</th><th>Lead</th><th>Outcome</th>{d.all_scope && <th>Agent</th>}<th className="r">Min</th></tr></thead>
                <tbody>{d.recent.map((c, i) => <tr key={i}><td>{ago(c.at)}</td><td><span className="nm">{c.name}</span><div className="muted mono" style={{ fontSize: 11 }}>{c.lead_id}</div></td><td>{c.outcome}</td>{d.all_scope && <td>{c.by}</td>}<td className="r num">{c.minutes || '—'}</td></tr>)}</tbody>
              </table></div>
            ) : <Empty title="No calls in this period">Calls logged in the Dialer show up here.</Empty>}
          </Panel>
        </div>
        <div className="stack">
          <Panel title={'Call outcomes · ' + name}>{k.calls ? <Bars rows={d.outcomes} /> : <Empty title="No calls yet" />}</Panel>
          <Panel title={'Lead funnel · ' + name}>
            <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Leads assigned in this period and how far they got.</div>
            <Bars rows={d.pipeline} />
          </Panel>
          <Panel title={'Lead status · ' + name}><Bars rows={d.funnel} /></Panel>
        </div>
      </div>
      {d.all_scope && !agent && d.agents.length > 0 && (
        <Panel flush title={'By agent · ' + name}>
          <div className="tw"><table className="t dense">
            <thead><tr><th>Agent</th><th className="r">Calls</th><th className="r">Connected</th><th className="r">Interested</th><th className="r">Talk time</th></tr></thead>
            <tbody>{d.agents.map(a => <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => setAgent(String(a.id))}><td><span className="nm">{a.name}</span></td><td className="r num">{a.calls}</td><td className="r num">{a.connected}</td><td className="r num">{a.interested}</td><td className="r num">{a.minutes} min</td></tr>)}</tbody>
          </table></div>
        </Panel>
      )}
    </>
  )
}
