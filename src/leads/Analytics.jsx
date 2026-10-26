import { useRef, useState } from 'react'
import { useDemo } from '../demo/store'
import { AGENTS, DAY, LEAD_ST, agentName, fmtDur, myAgentId } from '../demo/people'
import { DataTable, Kpis } from '../demo/parts'
import { Avatar, Empty, Panel, Pill, ago } from '../ui'

const RANGES = [['1', 'Today'], ['7', '7 days'], ['30', '30 days'], ['all', 'All time']]
const fmtTalk = s => (s >= 3600 ? Math.floor(s / 3600) + 'h ' + Math.round(s % 3600 / 60) + 'm' : Math.round(s / 60) + 'm')
const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '—')
const connected = c => c.dur > 0 && !['no_answer', 'wrong'].includes(c.outcome)
const rangeFrom = r => {
  if (r === 'all') return 0
  if (r === '1') { const d = new Date(); d.setHours(0, 0, 0, 0); return +d }
  return Date.now() - +r * DAY
}

function stats(leads, cases, agents, from) {
  const calls = leads.flatMap(l => l.calls.filter(c => agents.includes(c.by) && c.t >= from).map(c => ({ ...c, lead: l })))
  const conn = calls.filter(connected)
  const links = cases.filter(k => agents.includes(k.agent) && k.created >= from)
  const sent = links.filter(k => k.status !== 'link_shared')
  const handled = new Set(calls.map(c => c.lead.id))
  links.forEach(k => handled.add(k.leadId))
  return {
    calls, conn, links, sent, handled: handled.size,
    interested: new Set(calls.filter(c => c.outcome === 'interested').map(c => c.lead.id)).size,
    talk: conn.reduce((a, c) => a + c.dur, 0),
  }
}

// Analytics (demo data): calls, links shared and leads handled, per agent.
export default function Analytics({ head, me }) {
  const [leads] = useDemo('leads')
  const [cases] = useDemo('cases')
  const [range, setRange] = useState('7')
  const [agent, setAgent] = useState('')
  const caller = me.role === 'caller'
  const agents = caller ? [myAgentId(me)] : agent ? [agent] : AGENTS.map(a => a.id)
  const from = rangeFrom(range)
  const s = stats(leads, cases, agents, from)
  const rangeName = RANGES.find(r => r[0] === range)[1]

  const outcomes = {}
  s.calls.forEach(c => { outcomes[c.outcome] = (outcomes[c.outcome] || 0) + 1 })
  const ocRows = Object.keys(LEAD_ST).filter(x => outcomes[x]).map(x => [LEAD_ST[x][0], outcomes[x], x === 'interested' ? 'ok' : x === 'callback' ? 'warn' : ['not_interested', 'dnc'].includes(x) ? 'bad' : '']).sort((a, b) => b[1] - a[1])
  const ocMax = Math.max(1, ...ocRows.map(r => r[1]))

  const pool = leads.filter(l => agents.includes(l.owner) && l.created >= from)
  const caseOf = l => cases.find(k => k.leadId === l.id)
  const funnel = [['Leads assigned', pool.length], ['Contacted', pool.filter(l => l.calls.length).length],
    ['Interested', pool.filter(l => l.status === 'interested' || caseOf(l)).length], ['Link shared', pool.filter(caseOf).length],
    ['Sent to Process', pool.filter(l => caseOf(l) && caseOf(l).status !== 'link_shared').length]]
  const recent = s.calls.slice().sort((a, b) => b.t - a.t).slice(0, 8)
  const showAgent = !caller && !agent

  const recentCols = [
    { h: 'Lead', cell: c => <span className="nm">{c.lead.name}</span> },
    { h: 'Outcome', cell: c => <Pill tone={LEAD_ST[c.outcome][1]}>{LEAD_ST[c.outcome][0]}</Pill> },
    { h: 'Duration', cell: c => (c.dur ? fmtDur(c.dur) : <span className="muted">—</span>) },
    ...(showAgent ? [{ h: 'Agent', cell: c => agentName(c.by) }] : []),
    { h: 'When', r: true, cell: c => <span className="muted">{ago(c.t)}</span> },
  ]
  const perAgent = AGENTS.map(a => [a, stats(leads, cases, [a.id], from)])

  return (
    <>
      {head()}
      <div className="an-top">
        <div className="seg">{RANGES.map(([k, l]) => <button key={k} className={range === k ? 'on' : ''} onClick={() => setRange(k)}>{l}</button>)}</div>
        <span className="grow" />
        {!caller && (
          <select className="inp" style={{ height: 34, width: 'auto' }} aria-label="Agent" value={agent} onChange={e => setAgent(e.target.value)}>
            <option value="">All agents</option>
            {AGENTS.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        )}
      </div>
      <Kpis items={[
        { l: 'Total calls made', v: s.calls.length, d: `${s.conn.length} connected · ${pct(s.conn.length, s.calls.length)}` },
        { l: 'Links shared', v: s.links.length, d: `${pct(s.links.length, s.handled)} of leads handled` },
        { l: 'Leads handled', v: s.handled, d: `${s.interested} interested` },
        { l: 'Talk time', v: fmtTalk(s.talk), d: s.conn.length ? `avg ${fmtDur(s.talk / s.conn.length)} per call` : 'no connected calls' },
      ]} />
      <div className="grid g21" style={{ marginBottom: 16 }}>
        <Panel title="Calls per day" right={<span className="muted" style={{ fontSize: 12 }}>{range === '30' || range === 'all' ? 'last 30 days' : 'last 7 days'}</span>}>
          <Chart leads={leads} cases={cases} agents={agents} range={range} />
        </Panel>
        <Panel title={'Call outcomes · ' + rangeName}>
          {ocRows.length ? ocRows.map(([l, v, t]) => (
            <div className="hbar" key={l}><span className="fg2">{l}</span><div className={'bar ' + t}><i style={{ width: Math.round(v / ocMax * 100) + '%' }} /></div><span className="num b" style={{ textAlign: 'right' }}>{v}</span></div>
          )) : <Empty title="No calls yet" />}
        </Panel>
      </div>
      <div className="grid g2" style={{ marginBottom: 16 }}>
        <Panel title={'Lead funnel · ' + rangeName}>
          <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>Leads assigned in this period and how far they got.</div>
          <div className="funnel">
            {funnel.map(([l, v], i) => (
              <div className="fr" key={l}>
                <span className="fg2">{l}</span>
                <div><div className="fb" style={{ width: Math.max(1, v / Math.max(1, funnel[0][1]) * 100) + '%' }} /></div>
                <span className="num b" style={{ textAlign: 'right' }}>{v}{i > 0 && funnel[0][1] > 0 && <> <small className="muted">{pct(v, funnel[0][1])}</small></>}</span>
              </div>
            ))}
          </div>
        </Panel>
        {recent.length
          ? <DataTable title="Recent calls" cols={recentCols} rows={recent} />
          : <Panel title="Recent calls"><Empty title="No calls in this period">Calls you make from the Dialer show up here.</Empty></Panel>}
      </div>
      {!caller && (
        <DataTable title={'By agent · ' + rangeName} sub="Click an agent to see only their numbers." rows={perAgent.map(([a, x]) => ({ id: a.id, a, x }))}
          onRow={r => { setAgent(agent === r.a.id ? '' : r.a.id); window.scrollTo?.({ top: 0 }) }}
          cols={[
            { h: 'Agent', cell: r => <span className="row" style={{ gap: 8 }}><Avatar name={r.a.name} small /><span className="nm">{r.a.name}</span></span> },
            { h: 'Calls', r: true, cell: r => <span className="num">{r.x.calls.length}</span> },
            { h: 'Connected', r: true, cell: r => <span className="num">{pct(r.x.conn.length, r.x.calls.length)}</span> },
            { h: 'Talk time', r: true, cell: r => <span className="num">{fmtTalk(r.x.talk)}</span> },
            { h: 'Links shared', r: true, cell: r => <span className="num">{r.x.links.length}</span> },
            { h: 'Leads handled', r: true, cell: r => <span className="num">{r.x.handled}</span> },
            { h: 'Sent to Process', r: true, cell: r => <span className="num">{r.x.sent.length}</span> },
          ]} />
      )}
    </>
  )
}

function Chart({ leads, cases, agents, range }) {
  const [tip, setTip] = useState(null)
  const box = useRef(null)
  const days = range === '30' || range === 'all' ? 30 : 7
  const d0 = new Date(); d0.setHours(0, 0, 0, 0)
  const start = +d0 - (days - 1) * DAY
  const b = [...Array(days)].map((_, i) => ({ t: start + i * DAY, calls: 0, conn: 0, links: 0 }))
  leads.forEach(l => l.calls.forEach(c => {
    if (!agents.includes(c.by) || c.t < start) return
    const x = b[Math.floor((c.t - start) / DAY)]
    if (x) { x.calls++; if (connected(c)) x.conn++ }
  }))
  cases.forEach(k => { if (agents.includes(k.agent) && k.created >= start) { const x = b[Math.floor((k.created - start) / DAY)]; if (x) x.links++ } })

  const W = 720, H = 220, P = { l: 30, r: 8, t: 12, b: 26 }
  const step = Math.ceil(Math.max(4, ...b.map(x => x.calls)) / 4), top = step * 4
  const cw = (W - P.l - P.r) / days, bw = Math.max(4, Math.min(26, cw * 0.56))
  const y = v => H - P.b - (v / top) * (H - P.t - P.b)
  const fmtD = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const move = (e, text) => {
    const r = box.current.getBoundingClientRect()
    setTip({ text, left: Math.min(r.width - 80, Math.max(80, e.clientX - r.left)), top: e.clientY - r.top })
  }
  return (
    <>
      <div className="an-chart" ref={box} onMouseLeave={() => setTip(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Calls per day">
          {[0, 1, 2, 3, 4].map(i => (
            <g key={i}><line x1={P.l} x2={W - P.r} y1={y(i * step)} y2={y(i * step)} stroke="var(--line)" strokeWidth="1" />
              <text x={P.l - 6} y={y(i * step) + 4} textAnchor="end" fontSize="10" fill="var(--faint)">{i * step}</text></g>
          ))}
          {b.map((x, i) => {
            const cx = P.l + cw * i + cw / 2
            const label = days <= 7 ? new Date(x.t).toLocaleDateString('en-US', { weekday: 'short' }) : (i % 5 === 0 || i === days - 1 ? fmtD(x.t) : '')
            return (
              <g key={i} onMouseMove={e => move(e, `${fmtD(x.t)} · ${x.calls} calls · ${x.conn} connected · ${x.links} links`)}>
                <rect x={cx - cw / 2} y={P.t} width={cw} height={H - P.t - P.b} fill="transparent" />
                <rect x={cx - bw / 2} y={y(x.calls)} width={bw} height={Math.max(0, H - P.b - y(x.calls))} rx="4" fill="var(--brand-soft)" stroke="var(--brand-line)" />
                <rect x={cx - bw / 2} y={y(x.conn)} width={bw} height={Math.max(0, H - P.b - y(x.conn))} rx="4" fill="var(--brand)" />
                {x.links > 0 && <circle cx={cx} cy={y(x.calls) - 8} r="4" fill="var(--ok)" />}
                {label && <text x={cx} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--faint)">{label}</text>}
              </g>
            )
          })}
        </svg>
        {tip && <div className="an-tip" style={{ left: tip.left, top: tip.top }}>{tip.text}</div>}
      </div>
      <div className="an-leg">
        <span><i style={{ background: 'var(--brand-soft)', border: '1px solid var(--brand-line)' }} />Calls made</span>
        <span><i style={{ background: 'var(--brand)' }} />Connected</span>
        <span><i style={{ background: 'var(--ok)', borderRadius: '50%' }} />Link shared that day</span>
      </div>
    </>
  )
}
