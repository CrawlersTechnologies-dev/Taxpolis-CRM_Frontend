import { useRef, useState } from 'react'
import { STEPS, kmoney, money } from '../demo/cases'
import { ST, AGENTS } from '../demo/people'
import { Kpis } from '../demo/parts'
import { Empty, Icon, Panel, Pill } from '../ui'
import { useOwner } from './shared'

const DAY = 86400000
const wkLabel = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

function Bars({ rows, tone }) {
  const max = Math.max(1, ...rows.map(r => r[1]))
  return rows.map(([l, v]) => (
    <div className="hbar" key={l}><span className="fg2">{l}</span><div className={'bar ' + tone}><i style={{ width: Math.round(v / max * 100) + '%' }} /></div><span className="num b" style={{ textAlign: 'right' }}>{v}</span></div>
  ))
}

function WeekChart({ pays }) {
  const [tip, setTip] = useState(null)
  const box = useRef(null)
  const W = 640, H = 200, pl = 38, pb = 26, pt = 14, end = Date.now()
  const wk = []
  for (let i = 11; i >= 0; i--) {
    const to = end - i * 7 * DAY, from = to - 7 * DAY
    wk.push([wkLabel(from + DAY), pays.filter(p => p.t > from && p.t <= to).reduce((a, p) => a + p.amt, 0)])
  }
  const max = Math.ceil(Math.max(...wk.map(w => w[1]), 1000) / 2000) * 2000
  const bw = (W - pl - 8) / 12
  const y = v => pt + (H - pt - pb) * (1 - v / max)
  const ticks = [0, 1, 2, 3, 4].map(i => i * max / 4)
  return (
    <div style={{ position: 'relative' }} ref={box} onMouseLeave={() => setTip(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Weekly revenue, last 12 weeks">
        {ticks.map(t => (
          <g key={t}><line x1={pl} x2={W - 4} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t ? '3 4' : undefined} />
            <text x={pl - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">{t >= 1000 ? '$' + t / 1000 + 'k' : '$' + t}</text></g>
        ))}
        {wk.map(([l, v], i) => {
          const x = pl + i * bw + bw * 0.18, w = bw * 0.64, last = i === 11
          return (
            <g key={i} onMouseMove={e => { const r = box.current.getBoundingClientRect(); setTip({ text: `Week of ${l}: ${money(v)}`, left: Math.min(r.width - 150, e.clientX - r.left + 12), top: e.clientY - r.top - 34 }) }}>
              <rect x={x} y={y(v)} width={w} height={Math.max(0, y(0) - y(v))} rx="4" fill={last ? 'var(--brand)' : 'var(--brand-line)'} />
              {i % 2 === 1 && <text x={x + w / 2} y={H - 8} textAnchor="middle" fontSize="10.5" fill="var(--muted)">{l}</text>}
              {last && <text x={x + w / 2} y={y(v) - 6} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--fg)">{kmoney(v)}</text>}
            </g>
          )
        })}
      </svg>
      {tip && <div style={{ position: 'absolute', pointerEvents: 'none', background: 'var(--fg)', color: 'var(--bg)', fontSize: 12, fontWeight: 600, padding: '5px 9px', borderRadius: 7, whiteSpace: 'nowrap', left: tip.left, top: tip.top }}>{tip.text}</div>}
    </div>
  )
}

// Owner dashboard (demo data): leads, cases, revenue and exceptions across every team.
export default function OwnerDashboard({ head, me, onGo }) {
  const o = useOwner(me)
  const byStep = STEPS.slice(2).map((s, i) => [s, o.open.filter(k => ST[k.status].step === i + 2).length]).filter(x => x[1])
  const byAgent = AGENTS.map(a => [a.name, o.leads.filter(l => l.owner === a.id && l.caseId).length])
  const E = o.exceptions
  const leadRows = [['Unassigned', o.leads.filter(l => !l.owner).length], ['New', o.leads.filter(l => l.status === 'new').length],
    ['Interested · link not sent', o.leads.filter(l => l.status === 'interested' && !l.caseId).length], ['Lost', o.leads.filter(l => ['not_interested', 'dnc', 'wrong'].includes(l.status)).length]]
  return (
    <>
      {head(<>
        <button className="btn" onClick={() => onGo('import')}><Icon name="upload" />Upload leads</button>
        <button className="btn pri" onClick={() => onGo('leads')}><Icon name="plus" />Add lead</button>
      </>)}
      <Kpis items={o.kpis} />
      <div className="grid g31">
        <Panel title="Weekly revenue"><div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>Last 12 weeks · all payments</div><WeekChart pays={o.pays} /></Panel>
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
      <div className="grid g3">
        <Panel title="Open cases by step" right={<button className="btn xs ghost" onClick={() => onGo('cases')}>Tracker</button>}>{byStep.length ? <Bars rows={byStep} tone="warn" /> : <Empty title="No open cases" />}</Panel>
        <Panel title="Cases opened by agent"><Bars rows={byAgent} tone="ok" /></Panel>
        <Panel title="Leads">
          <div className="kv">{leadRows.map(([k, v]) => <div className="row sb" key={k}><span className="fg2">{k}</span><b className="num">{v}</b></div>)}</div>
          <div style={{ marginTop: 12 }}><button className="btn xs soft" onClick={() => onGo('leads')}>Manage leads</button></div>
        </Panel>
      </div>
    </>
  )
}
