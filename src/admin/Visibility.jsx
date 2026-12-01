import { useEffect, useState } from 'react'
import { apiGet, apiPut } from '../api'
import { Empty, Note, Panel, Pill, toast } from '../ui'

const CLOSED = { all: 'All closed cases', own: 'Only cases they worked on', none: 'Hidden' }
const GRACE = { 0: 'Hide as soon as the case closes', 3: 'Keep visible for 3 days', 7: 'Keep visible for 7 days', 30: 'Keep visible for 30 days' }
const INHOUSE = { mine: 'Raised by or to them', team: 'Also everything sent to their team', all: 'All internal tickets' }
const IRS = { edit: 'Can update', view: 'View only', none: 'Hidden' }

// Admin → Fee visibility, Closed cases and IRS status access. Owner only; the server removes hidden items before sending.
export default function Visibility({ head, screen }) {
  const part = screen === 'ccvis' ? 'closed' : screen === 'irsacc' ? 'irs' : 'fee'
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/admin/visibility').then(setD, setError) }, [])
  if (error) return <>{head()}<Empty title="This screen isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const save = async (part, value, msg) => {
    try { setD(await apiPut('/api/admin/visibility', { [part]: value })); toast(msg, 'lock') } catch (e) { toast(e.message, 'alert') }
  }
  const fee = d.fee.settings
  const setAllFees = on => save('fee', Object.fromEntries(d.teams.map(t => [t.role, { cur: d.fee.locks[t.role]?.cur ? true : on, prev: on }])), on ? 'Every team sees fees' : 'Fees are hidden from the teams')
  const setFee = (role, kind, on) => save('fee', { ...fee, [role]: { ...fee[role], [kind]: on } }, (on ? 'Shown: ' : 'Hidden: ') + (kind === 'cur' ? 'current fee' : 'previous fee') + ' · ' + role)
  const C = d.closed
  const putClosed = (patch, msg) => save('closed', { teams: C.teams, users: C.users, grace: C.grace, ...patch }, msg)
  const irs = d.irs.settings
  const exceptions = Object.keys(C.users).map(id => d.closed.staff.find(s => String(s.id) === id)).filter(Boolean)
  const free = C.staff.filter(s => !C.users[String(s.id)])

  return (
    <>
      {head()}
      <Note icon="lock">Hidden items are removed on the server, so they never reach the person’s browser. The Owner always sees everything. Every change is written to the audit log.</Note>
      <div className="grid g31" style={{ alignItems: 'start', marginTop: 14 }}>
        <div className="stack">
          {part === 'fee' && <Panel title="Clients’ fees" right={<span className="btns"><button className="btn sm" onClick={() => setAllFees(false)}>Hide all fees from teams</button><button className="btn sm ghost" onClick={() => setAllFees(true)}>Show all fees to teams</button></span>} right={<span className="muted" style={{ fontSize: 12 }}>current = this year · previous = last year, from the linked old file</span>}>
            <table className="t dense">
              <thead><tr><th>Team</th><th>Current fee</th><th>Previous fee</th></tr></thead>
              <tbody>
                {d.teams.map(t => (
                  <tr key={t.role}>
                    <td><span className="nm">{t.label}</span>{d.fee.locks[t.role] && <div className="muted" style={{ fontSize: 11.5 }}>{d.fee.locks[t.role].cur}</div>}</td>
                    <td>{d.fee.locks[t.role]?.cur ? <Pill tone="green">Always</Pill> : <input type="checkbox" aria-label={t.label + ' current fee'} checked={fee[t.role].cur} onChange={e => setFee(t.role, 'cur', e.target.checked)} />}</td>
                    <td><input type="checkbox" aria-label={t.label + ' previous fee'} checked={fee[t.role].prev} onChange={e => setFee(t.role, 'prev', e.target.checked)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>}
          {part === 'closed' && <>
          <Panel title="Closed cases · by team">
            {d.teams.map(t => (
              <div className="row sb" key={t.role} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                <span><b>{t.label}</b><div className="muted" style={{ fontSize: 12 }}>{t.people} {t.people === 1 ? 'person' : 'people'}</div></span>
                <select className="inp" style={{ width: 240 }} aria-label={t.label + ' closed cases'} value={C.teams[t.role]} onChange={e => putClosed({ teams: { ...C.teams, [t.role]: e.target.value } }, t.label + ': ' + CLOSED[e.target.value])}>
                  {C.modes.map(m => <option key={m} value={m}>{CLOSED[m]}</option>)}
                </select>
              </div>
            ))}
          </Panel>
          <Panel title="Closed cases · exceptions for single people">
            <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>An exception overrides the person’s team setting.</div>
            {exceptions.map(s => (
              <div className="row sb" key={s.id} style={{ padding: '6px 0' }}>
                <span><b>{s.name}</b> <span className="muted" style={{ fontSize: 12 }}>{s.role}</span></span>
                <span className="row" style={{ gap: 6 }}>
                  <select className="inp" style={{ width: 220 }} aria-label={s.name + ' closed cases'} value={C.users[String(s.id)]} onChange={e => putClosed({ users: { ...C.users, [s.id]: e.target.value } }, s.name + ': ' + CLOSED[e.target.value])}>
                    {C.modes.map(m => <option key={m} value={m}>{CLOSED[m]}</option>)}
                  </select>
                  <button className="btn xs ghost" onClick={() => { const u = { ...C.users }; delete u[String(s.id)]; putClosed({ users: u }, s.name + ' follows the team setting again') }}>Remove</button>
                </span>
              </div>
            ))}
            <div className="row" style={{ gap: 8, marginTop: 10 }}>
              <select className="inp" id="vxP" style={{ width: 'auto', minWidth: 200 }} defaultValue=""><option value="">Choose a person</option>{free.map(s => <option key={s.id} value={s.id}>{s.name} · {s.role}</option>)}</select>
              <select className="inp" id="vxM" style={{ width: 'auto' }} defaultValue="all">{C.modes.map(m => <option key={m} value={m}>{CLOSED[m]}</option>)}</select>
              <button className="btn" onClick={() => {
                const id = document.getElementById('vxP').value
                if (!id) return toast('Choose a person', 'alert')
                putClosed({ users: { ...C.users, [id]: document.getElementById('vxM').value } }, 'Exception added')
              }}>Add exception</button>
            </div>
          </Panel>
          </>}
        </div>
        <div className="stack">
          {part === 'closed' && <Panel title="Grace period">
            <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Recently closed cases can stay visible for a few days so teams can finish follow-ups.</div>
            <select className="inp" aria-label="Grace period" value={C.grace} onChange={e => putClosed({ grace: +e.target.value }, GRACE[e.target.value])}>
              {C.graces.map(g => <option key={g} value={g}>{GRACE[g]}</option>)}
            </select>
          </Panel>}
          {part === 'fee' && <Panel title="Internal tickets">
            <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Everyone always sees tickets they raised and tickets raised to them. Choose if a team should see more.</div>
            {d.inhouse.roles.map(r => (
              <div className="row sb" key={r.role} style={{ padding: '6px 0' }}>
                <b style={{ fontSize: 13 }}>{r.label}</b>
                <select className="inp" style={{ width: 200 }} aria-label={r.label + ' internal tickets'} value={d.inhouse.settings[r.role]} onChange={e => save('inhouse', { ...d.inhouse.settings, [r.role]: e.target.value }, r.label + ': ' + INHOUSE[e.target.value])}>
                  {d.inhouse.modes.map(m => <option key={m} value={m}>{INHOUSE[m]}</option>)}
                </select>
              </div>
            ))}
          </Panel>}
          {part === 'irs' && <Panel title="IRS status access">
            <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Who can change a filed return’s IRS and refund status and inform the client. Compliance is read-only.</div>
            {d.teams.map(t => (
              <div className="row sb" key={t.role} style={{ padding: '6px 0' }}>
                <b style={{ fontSize: 13 }}>{t.label}</b>
                <select className="inp" style={{ width: 150 }} aria-label={t.label + ' IRS status'} value={irs[t.role]} onChange={e => save('irs', { ...irs, [t.role]: e.target.value }, t.label + ': ' + IRS[e.target.value])}>
                  {d.irs.modes.filter(m => !(t.role === 'compliance' && m === 'edit')).map(m => <option key={m} value={m}>{IRS[m]}</option>)}
                </select>
              </div>
            ))}
          </Panel>}
        </div>
      </div>
    </>
  )
}
