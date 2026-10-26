import { useState } from 'react'
import { useDemo } from '../demo/store'
import { STAFF, agoShort, emailOf, teamOf } from '../demo/compliance'
import { LEAD_ST, fmtDur } from '../demo/people'
import { staffName } from '../demo/cases'
import { Kpis } from '../demo/parts'
import { Avatar, Empty, Icon, Panel } from '../ui'
import { RiskPill, WarnModal, fdate, fdt, ftime, useCompliance } from './shared'

const TYPES = [['all', 'All'], ['login', 'Sign-ins'], ['call', 'Calls'], ['msg', 'Messages'], ['case', 'Cases'], ['audit', 'System'], ['warn', 'Warnings']]
const WEEK = 7 * 86400000

// Agent activity (demo data): what one team member did over the last 7 days.
export default function AgentActivity({ head, me, onGo }) {
  const c = useCompliance(me)
  const [ui, setUi] = useDemo('cmpUi')
  const [type, setType] = useState('all')
  const [dialog, setDialog] = useState(null)
  const u = ui.unit && c.agents.some(a => a.u === ui.unit) ? ui.unit : c.agents[0].u
  const s = c.agents.find(a => a.u === u)
  const T7 = Date.now() - WEEK

  const events = []
  const add = (t, kind, cls, h, sub, go) => events.push({ t, kind, cls, h, sub, go })
  c.logins.filter(x => x.uid === u && x.t > T7).forEach(x => add(x.t, 'login', x.ok ? (x.flags.length ? 'warn' : 'ok') : 'bad', x.ok ? 'Signed in' : 'Failed sign-in', `${x.loc} · ${x.device}${x.flags.length ? ' · ' + x.flags.join(', ') : ''}`))
  c.leads.forEach(l => l.calls.forEach(k => { if (k.by === u && k.t > T7) add(k.t, 'call', c.comms.some(m => m.key === `c:${l.id}:${k.t}` && m.hits.length) ? 'bad' : '', 'Call · ' + l.name, `${LEAD_ST[k.outcome]?.[0] || k.outcome} · ${fmtDur(k.dur)}${k.notes ? ' · ' + k.notes : ''}`) }))
  c.comms.filter(m => m.by === u && m.ch !== 'Call' && m.t > T7).forEach(m => add(m.t, 'msg', m.hits.length ? 'bad' : '', `${m.ch} · ${m.to}`, (m.subject ? m.subject + ' — ' : '') + m.body.slice(0, 90), m.go))
  c.cases.forEach(k => k.history.forEach(h => { if (h.by === u && h.t > T7) add(h.t, 'case', '', `Case ${k.fileNo || k.id} · ${k.clientName}`, h.text, 'case/' + k.id) }))
  c.audit.filter(a => a.user === u && a.t > T7).forEach(a => add(a.t, 'audit', a.res === 'blocked' || a.res === 'alert' ? 'bad' : '', a.ev, a.rec))
  c.warnings.filter(w => w.uid === u).forEach(w => {
    add(w.t, 'warn', 'bad', `${w.sev} issued · ${w.cat}`, w.reason)
    if (w.ack) add(w.ack, 'warn', 'ok', 'Acknowledged ' + w.id, w.reply)
  })
  events.sort((a, b) => b.t - a.t)
  const shown = events.filter(e => type === 'all' || e.kind === type)
  let day = ''

  return (
    <>
      {head()}
      <div className="cm-actg">
        <div className="stack">
          <Panel title="Team" flush>
            {c.agents.map(a => (
              <div key={a.u} className={'cm-ag' + (a.u === u ? ' on' : '')} onClick={() => { setUi(x => ({ ...x, unit: a.u })); setType('all') }}>
                <Avatar name={staffName(a.u)} small />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="b" style={{ fontSize: 13 }}>{staffName(a.u)}</div>
                  <div className="muted" style={{ fontSize: 11.5 }}>{teamOf(a.u)} · {a.last ? 'active ' + agoShort(a.last) + ' ago' : 'no activity'}</div>
                </div>
                <RiskPill n={a.score} />
              </div>
            ))}
          </Panel>
        </div>
        <div className="stack">
          <Panel title={staffName(u)} right={<span className="muted" style={{ fontSize: 12 }}>{teamOf(u)} · {emailOf(u)}</span>}>
            <Kpis items={[{ l: 'Calls (7d)', v: s.calls }, { l: 'Messages (7d)', v: s.msgs }, { l: 'Open flags', v: s.open, d: `${s.flags} in total` },
              { l: 'Untouched leads', v: s.untouched, d: `${s.cb} missed call backs` }, { l: 'Late replies', v: s.sla }, { l: 'Warnings (90d)', v: s.warn, d: s.unack ? `${s.unack} not acknowledged` : '' }]} />
            <div className="btns" style={{ margin: '4px 0 14px' }}>
              <button className="btn sm" onClick={() => setDialog({ sev: 'Notice', cat: 'Other' })}><Icon name="send" />Notify</button>
              <button className="btn sm dan" onClick={() => setDialog({ sev: 'Warning' })}><Icon name="alert" />Issue warning</button>
              <button className="btn sm ghost" onClick={() => { setUi(x => ({ ...x, who: u, st: 'all', sel: null })); onGo('cmpcomms') }}>View messages</button>
            </div>
            <div className="chips" style={{ marginBottom: 14 }}>
              {TYPES.map(([k, l]) => <button key={k} className={'chip' + (type === k ? ' on' : '')} onClick={() => setType(k)}>{l} <span className="count">{k === 'all' ? events.length : events.filter(e => e.kind === k).length}</span></button>)}
            </div>
            {shown.length ? (
              <div className="cm-tl">
                {shown.slice(0, 120).map((e, i) => {
                  const d = new Date(e.t).toDateString()
                  const sep = d !== day ? (day = d, <div className="cm-day">{d === new Date().toDateString() ? 'Today' : fdate(e.t)}</div>) : null
                  return (
                    <div key={i}>{sep}
                      <div className={'cm-ev ' + e.cls} style={e.go ? { cursor: 'pointer' } : undefined} onClick={() => e.go && onGo(e.go)} title={fdt(e.t)}>
                        <div><b>{e.h}</b> <span className="muted" style={{ fontSize: 12 }}>· {ftime(e.t)}</span></div>
                        {e.sub && <div className="s">{e.sub}</div>}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : <Empty title="No activity">Nothing recorded in the last 7 days.</Empty>}
          </Panel>
        </div>
      </div>
      {dialog && <WarnModal uid={u} {...dialog} staff={STAFF} onClose={() => setDialog(null)} onIssue={c.issueWarning} />}
    </>
  )
}
