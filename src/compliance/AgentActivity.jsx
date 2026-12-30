import { useCallback, useEffect, useState } from 'react'
import { apiDownload, apiGet, qs } from '../api'
import { Kpis } from '../parts'
import { Avatar, Empty, Icon, Panel, toast } from '../ui'
import IssueWarning, { duration } from './IssueWarning.jsx'

const TYPES = [['all', 'All'], ['login', 'Sign-ins'], ['call', 'Call notes'], ['msg', 'Messages'], ['case', 'Cases'], ['audit', 'System'], ['warn', 'Warnings']]
const ROLE = { caller: 'Calling agent', process: 'Document process', cpa: 'CPA', billing: 'Billing', support: 'Support' }
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const ago = t => duration((Date.now() - new Date(t).getTime()) / 1000)
export const RiskPill = ({ n }) => <span className={'cm-risk ' + (n >= 50 ? 'hi' : n >= 20 ? 'md' : 'lo')} title="Risk score">{n}</span>

// Agent activity: what one team member did over the last 7 days.
export default function AgentActivity({ head, onGo }) {
  const [unit, setUnit] = useState(null)
  const [type, setType] = useState('all')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/compliance/agents' + qs({ unit })).then(setData, setError), [unit])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load Agent activity">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  if (!data.selected) return <>{head()}<Empty title="No team members yet">Add staff in Admin → Team accounts.</Empty></>
  const s = data.selected
  const events = data.events
  const shown = events.filter(e => type === 'all' || e.kind === type)
  let day = ''

  const download = async (user, label) => {
    try { await apiDownload('/api/audit/export' + qs({ type: 'xlsx', user }), `taxpolis_activity_${label}.xlsx`) } catch (e) { toast(e.message, 'alert') }
  }
  const actions = <>
    <button className="btn" onClick={() => download(s.id, s.name.replace(/\s+/g, '_').toLowerCase())}><Icon name="down" />Download {s.name.split(' ')[0]}’s activity</button>
    <button className="btn" onClick={() => download(undefined, 'everyone')}><Icon name="down" />Download all activity</button>
  </>

  return (
    <>
      {head(actions)}
      <div className="cm-actg">
        <div className="stack">
          <Panel title="Team" flush>
            {data.agents.map(a => (
              <div key={a.id} className={'cm-ag' + (a.id === s.id ? ' on' : '')} onClick={() => { setUnit(a.id); setType('all') }}>
                <Avatar name={a.name} small />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="b" style={{ fontSize: 13 }}>{a.name}</div>
                  <div className="muted" style={{ fontSize: 11.5 }}>{ROLE[a.role] || a.role} · {a.last ? 'active ' + ago(a.last) + ' ago' : 'no activity'}</div>
                </div>
                <RiskPill n={a.score} />
              </div>
            ))}
          </Panel>
        </div>
        <div className="stack">
          <Panel title={s.name} right={<span className="muted" style={{ fontSize: 12 }}>{ROLE[s.role] || s.role} · {s.email}</span>}>
            <Kpis items={[{ l: 'Call notes (7d)', v: s.notes }, { l: 'Emails (7d)', v: s.msgs }, { l: 'Open flags', v: s.open, d: `${s.flags} in total` },
              { l: 'Untouched leads', v: s.untouched, d: `${s.cb} missed call backs` }, { l: 'Late replies', v: s.sla }, { l: 'Warnings (90d)', v: s.warn, d: s.unack ? `${s.unack} not acknowledged` : '' }]} />
            <div className="btns" style={{ margin: '4px 0 14px' }}>
              <button className="btn sm" onClick={() => setDialog({ severity: 'Notice', category: 'Other' })}><Icon name="send" />Notify</button>
              <button className="btn sm dan" onClick={() => setDialog({ severity: 'Warning', category: 'Other' })}><Icon name="alert" />Issue warning</button>
              <button className="btn sm ghost" onClick={() => onGo('callreview')}>View call &amp; email review</button>
            </div>
            <div className="chips" style={{ marginBottom: 14 }}>
              {TYPES.map(([k, l]) => <button key={k} className={'chip' + (type === k ? ' on' : '')} onClick={() => setType(k)}>{l} <span className="count">{k === 'all' ? events.length : events.filter(e => e.kind === k).length}</span></button>)}
            </div>
            {shown.length ? (
              <div className="cm-tl">
                {shown.slice(0, 120).map((e, i) => {
                  const d = new Date(e.at).toDateString()
                  const sep = d !== day ? (day = d, <div className="cm-day">{d === new Date().toDateString() ? 'Today' : fdate(e.at)}</div>) : null
                  return (
                    <div key={i}>{sep}
                      <div className={'cm-ev ' + e.cls} style={e.go ? { cursor: 'pointer' } : undefined} onClick={() => e.go && onGo(e.go)} title={fdt(e.at)}>
                        <div><b>{e.h}</b> <span className="muted" style={{ fontSize: 12 }}>· {ftime(e.at)}</span></div>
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
      {dialog && <IssueWarning person={{ id: s.id, name: s.name }} {...dialog} onClose={() => { setDialog(null); load() }} />}
    </>
  )
}
