import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, qs } from '../api'
import { DataTable, FilterBar, Kpis } from '../parts'
import { Empty, Field, Modal, Note, Panel, Pill, toast } from '../ui'

const FILTERS = [['sus', 'Suspicious'], ['fail', 'Failed'], ['rev', 'Reviewed'], ['all', 'All sign-ins']]
const ROLE = { caller: 'Calling agent', process: 'Document process', cpa: 'CPA', billing: 'Billing', support: 'Support', compliance: 'Compliance', hr: 'HR', owner: 'Owner' }
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const ist = t => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(t))

// Sign-in monitor: every staff sign-in and failed attempt, with what looks odd about it.
export default function SignInMonitor({ head }) {
  const [f, setF] = useState('sus')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [esc, setEsc] = useState(null)
  const load = useCallback(() => apiGet('/api/compliance/signins' + qs({ filter: f })).then(setData, setError), [f])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load the sign-in monitor">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const k = data.kpis
  const confirm = async x => {
    try { await apiPost(`/api/compliance/signins/${x.id}/review`, { action: 'ok' }); toast('Marked as reviewed', 'check'); load() } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <>
      {head()}
      <Note>Only the network address is recorded, not a city. A sign-in is flagged for a new device or address, a time outside 7 AM to 10 PM India time, or several failed attempts just before it.</Note>
      {data.alerts && (
        <Panel title="Login alerts" right={<span className="muted" style={{ fontSize: 12 }}>{data.alerts.on ? `Sent to ${data.alerts.to.join(', ') || 'nobody'} · ${data.alerts.mode === 'all' ? 'every sign-in' : 'suspicious only'}` : 'Alerts are off (the Owner can turn them on in Admin → Login alerts)'}</span>}>
          {data.alerts.rows.length ? data.alerts.rows.map(a => (
            <div key={a.id} className="row sb" style={{ padding: '6px 0', fontSize: 13 }}>
              <span><b>{a.person}</b> <span className="muted">· {new Date(a.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                {a.flags.length > 0 && <div className="muted" style={{ fontSize: 12 }}>{a.flags.join(', ')}</div>}</span>
              <Pill tone={a.kind === 'sus' ? 'red' : a.kind === 'test' ? 'gray' : 'green'}>{a.kind === 'sus' ? 'Suspicious' : a.kind === 'test' ? 'Test' : 'Sign-in'}</Pill>
            </div>
          )) : <div className="muted" style={{ fontSize: 13 }}>No alerts sent yet.</div>}
        </Panel>
      )}
      <Kpis items={[{ l: 'Sign-ins (7 days)', v: k.week }, { l: 'Failed attempts', v: k.failed, d: 'last 30 days' }, { l: 'Suspicious · to review', v: k.to_review }, { l: 'Team members', v: k.people }]} />
      <FilterBar value={f} onValue={setF} chips={FILTERS.map(([key, l]) => [key, l, data.counts[key]])} />
      <DataTable rows={data.rows} empty="Nothing here" cols={[
        { h: 'When', cell: x => <>{fdt(x.at)}<div className="muted" style={{ fontSize: 11.5 }}>{ist(x.at)} IST</div></> },
        { h: 'Team member', cell: x => <><span className="nm">{x.person}</span><div className="muted" style={{ fontSize: 11.5 }}>{x.role ? ROLE[x.role] || x.role : 'Not on the team list'}</div></> },
        { h: 'Result', cell: x => <><Pill tone={x.ok ? 'green' : 'red'}>{x.ok ? 'Success' : 'Failed'}</Pill>{!x.ok && <div className="muted" style={{ fontSize: 11.5 }}>{x.what}</div>}</> },
        { h: 'Address', cell: x => <span className="mono muted" style={{ fontSize: 11.5 }}>{x.ip || '—'}</span> },
        { h: 'Device', cell: x => x.device },
        { h: 'Flags', cell: x => (x.flags.length ? x.flags.map(t => <span key={t} className="cm-sev High" style={{ display: 'inline-block', margin: '1px 2px' }}>{t}</span>) : <span className="muted">—</span>) },
        { h: '', r: true, cell: x => (x.review
          ? <span className="muted" style={{ fontSize: 11.5 }}>{x.review.result} · {x.review.by}</span>
          : x.flags.length && x.ok ? <span className="btns" style={{ justifyContent: 'flex-end' }}>
            <button className="btn xs" onClick={() => confirm(x)}>OK</button>
            <button className="btn xs dan" onClick={() => setEsc(x)}>Escalate</button>
          </span> : null) },
      ]} />
      {esc && (
        <Modal title="Escalate sign-in" submit="Escalate" danger onClose={() => setEsc(null)} onSubmit={async v => {
          const r = await apiPost(`/api/compliance/signins/${esc.id}/review`, { action: 'escalate', note: v.n.trim() })
          toast(`Escalated · incident ${r.incident} opened`, 'shield')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13 }}>{esc.person} · {esc.ip} · {esc.device} · {fdt(esc.at)}<br /><span className="bad">{esc.flags.join(', ')}</span></div>
          <Field label="Note"><textarea className="inp" name="n" placeholder="What you found" /></Field>
          <div className="muted" style={{ fontSize: 12 }}>This opens an incident that stays with you in Compliance → Incidents. Ask the Owner to reset or suspend the account in Team accounts if needed.</div>
        </Modal>
      )}
    </>
  )
}
