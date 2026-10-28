import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Icon, Panel } from '../ui'
import { RiskPill } from './AgentActivity.jsx'
import { duration } from './IssueWarning.jsx'

const ROLE = { caller: 'Calling agent', process: 'Document process', cpa: 'CPA', billing: 'Billing', support: 'Support' }
const ago = t => duration((Date.now() - new Date(t).getTime()) / 1000)

// Compliance overview: what needs attention across every team, and who is riskiest.
export default function Overview({ head, onGo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/compliance/overview').then(setData, setError) }, [])

  if (error) return <>{head()}<Empty title="Couldn’t load the overview">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const k = data.kpis
  const card = (l, v, sub, go, bad) => (
    <div className="kpi" style={{ cursor: 'pointer' }} onClick={() => onGo(go)} key={l}>
      <div className="l">{l}</div><div className="v" style={bad && v ? { color: 'var(--bad)' } : undefined}>{v}</div><div className="d n">{sub}</div>
    </div>
  )
  return (
    <>
      {head()}
      <div className="kpis">
        {card('Messages to review', k.to_review, `${k.violations} violations so far`, 'callreview', 1)}
        {card('Leads untouched 24h+', k.untouched, `${k.callbacks} missed call backs`, 'cmpleads', 1)}
        {card('Replies overdue', k.overdue, `${k.risk} about to breach`, 'cmpsla', 1)}
        {card('Suspicious sign-ins', k.suspicious, 'last 7 days', 'cmplogins', 1)}
        {card('Warnings not acknowledged', k.unacknowledged, `${k.warnings} issued in total`, 'cmpwarn')}
      </div>
      <div className="grid g21">
        <div className="stack">
          <Panel title="Needs attention" flush>
            {data.attention.length ? (
              <div className="cm-att">
                {data.attention.map((a, i) => (
                  <div className="li" key={i} style={{ cursor: 'pointer' }} onClick={() => onGo(a.go)}>
                    <span className="cm-ch red"><Icon name={a.icon || 'mail'} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13 }}>{a.head}</div>
                      <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.sub}</div>
                    </div>
                    <span className="cm-t">{ago(a.at)} ago</span>
                  </div>
                ))}
              </div>
            ) : <Empty title="All clear">Nothing needs review right now.</Empty>}
          </Panel>
        </div>
        <div className="stack">
          <DataTable dense title="Team risk board" rows={data.board} onRow={() => onGo('cmpact')} empty="No team members yet" cols={[
            { h: 'Team member', cell: s => <><span className="nm">{s.name}</span><div className="muted" style={{ fontSize: 11.5 }}>{ROLE[s.role] || s.role}</div></> },
            { h: 'Flags', cell: s => <span className={'num' + (s.open ? ' bad b' : '')}>{s.flags}</span> },
            { h: 'Untouched', cell: s => <span className="num">{s.untouched}</span> },
            { h: 'Risk', r: true, cell: s => <RiskPill n={s.score} /> },
          ]} />
        </div>
      </div>
    </>
  )
}
