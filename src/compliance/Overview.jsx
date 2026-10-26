import { useDemo } from '../demo/store'
import { agoShort, teamOf } from '../demo/compliance'
import { staffName } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { Empty, Icon, Panel } from '../ui'
import { CH_ICON, RiskPill, useCompliance } from './shared'

// Compliance overview (demo data): what needs attention across every team, and who is riskiest.
export default function Overview({ head, me, onGo }) {
  const c = useCompliance(me)
  const [, setUi] = useDemo('cmpUi')
  const open = c.comms.filter(x => x.st === 'open')
  const breached = c.sla.filter(x => x.state === 'breach')
  const sus = c.logins.filter(x => x.ok && x.flags.length && !x.rev && x.t > Date.now() - 7 * 86400000)
  const unack = c.warnings.filter(w => !w.ack)

  const items = [
    ...open.slice(0, 5).map(m => ({ icon: CH_ICON[m.ch], t: m.t, h: <><b>{m.hits[0].label}</b> · {m.ch} by {staffName(m.by)} to {m.to}</>, s: m.body, go: 'cmpcomms', sel: m.key })),
    ...breached.slice(0, 4).map(x => ({ icon: 'clock', t: x.t, h: <><b>No reply for {agoShort(x.t)}</b> · {x.client} · {x.ch}</>, s: `With ${staffName(x.owner)} (${x.team})`, go: x.go || 'cmpsla' })),
    ...sus.slice(0, 3).map(x => ({ icon: 'lock', t: x.t, h: <><b>{x.flags[0]}</b> · {staffName(x.uid)}</>, s: `${x.loc} · ${x.device}`, go: 'cmplogins' })),
  ].sort((a, b) => b.t - a.t)

  const card = (l, v, sub, go, bad) => (
    <div className="kpi" style={{ cursor: 'pointer' }} onClick={() => onGo(go)} key={l}>
      <div className="l">{l}</div><div className="v" style={bad && v ? { color: 'var(--bad)' } : undefined}>{v}</div><div className="d n">{sub}</div>
    </div>
  )
  return (
    <>
      {head()}
      <div className="kpis">
        {card('Messages to review', open.length, `${c.comms.filter(x => x.st === 'violation').length} violations so far`, 'cmpcomms', 1)}
        {card('Leads untouched 24h+', c.lw.untouched.length, `${c.lw.cb.length} missed call backs`, 'cmpleads', 1)}
        {card('Replies overdue', breached.length, `${c.sla.filter(x => x.state === 'risk').length} about to breach`, 'cmpsla', 1)}
        {card('Suspicious logins', sus.length, 'last 7 days', 'cmplogins', 1)}
        {card('Warnings not acknowledged', unack.length, `${c.warnings.length} issued in total`, 'cmpwarn')}
      </div>
      <div className="grid g21">
        <div className="stack">
          <Panel title="Needs attention" flush>
            {items.length ? (
              <div className="cm-att">
                {items.map((a, i) => (
                  <div className="li" key={i} style={{ cursor: 'pointer' }} onClick={() => { if (a.sel) setUi(u => ({ ...u, sel: a.sel, st: 'open' })); onGo(a.go) }}>
                    <span className="cm-ch red"><Icon name={a.icon || 'mail'} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13 }}>{a.h}</div>
                      <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.s}</div>
                    </div>
                    <span className="cm-t">{agoShort(a.t)} ago</span>
                  </div>
                ))}
              </div>
            ) : <Empty title="All clear">Nothing needs review right now.</Empty>}
          </Panel>
        </div>
        <div className="stack">
          <DataTable dense title="Team risk board" rows={c.agents.slice(0, 7).map(s => ({ ...s, id: s.u }))} onRow={s => { setUi(u => ({ ...u, unit: s.u })); onGo('cmpact') }} cols={[
            { h: 'Team member', cell: s => <><span className="nm">{staffName(s.u)}</span><div className="muted" style={{ fontSize: 11.5 }}>{teamOf(s.u)}</div></> },
            { h: 'Flags', cell: s => <span className={'num' + (s.open ? ' bad b' : '')}>{s.flags}</span> },
            { h: 'Untouched', cell: s => <span className="num">{s.untouched}</span> },
            { h: 'Risk', r: true, cell: s => <RiskPill n={s.score} /> },
          ]} />
        </div>
      </div>
    </>
  )
}
