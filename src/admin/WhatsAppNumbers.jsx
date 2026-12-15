import { useEffect, useState } from 'react'
import { apiGet, apiPut } from '../api'
import { Empty, Note, Panel, Pill, toast } from '../ui'

// WhatsApp numbers: which team sends from which business number in Invytra. Replies written to a number are seen by the teams that use it.
// Teams not ticked on any number use the default number. Owner only.
export default function WhatsAppNumbers({ head }) {
  const [d, setD] = useState(null)
  const [rows, setRows] = useState([])
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const load = () => apiGet('/api/admin/whatsapp-numbers').then(r => { setD(r); setRows(r.numbers.map(n => ({ ...n }))) }, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="WhatsApp numbers aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>

  const edit = (phone, patch) => setRows(rs => rs.map(r => (r.phone === phone ? { ...r, ...patch } : r)))
  const tick = (phone, team, on) => setRows(rs => rs.map(r => (r.phone === phone
    ? { ...r, teams: on ? [...r.teams, team] : r.teams.filter(t => t !== team) }
    : on ? { ...r, teams: r.teams.filter(t => t !== team) } : r)))  // a team is on one number only
  const makeDefault = phone => setRows(rs => rs.map(r => ({ ...r, is_default: r.phone === phone })))
  const save = async () => {
    setBusy(true)
    try {
      const used = rows.filter(r => r.is_default || r.teams.length || r.label)
      const r = await apiPut('/api/admin/whatsapp-numbers', { numbers: used })
      setD(r); setRows(r.numbers.map(n => ({ ...n })))
      toast('Saved · WhatsApp numbers', 'check')
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  const none = () => setRows(rs => rs.map(r => ({ ...r, teams: [], is_default: false, label: '' })))

  return (
    <>
      {head(<button className="btn pri" disabled={busy} onClick={save}>Save</button>)}
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          {d.problem && <Note icon="alert">{d.problem}</Note>}
          {rows.map(n => (
            <Panel key={n.phone} title={<>{n.display} {n.is_default && <Pill tone="blue">Default</Pill>}</>} sub={[n.name, n.status && 'Invytra: ' + n.status].filter(Boolean).join(' · ')}>
              <div className="field"><label>Label (for your team)</label>
                <input className="inp" value={n.label} maxLength={60} placeholder="e.g. Billing" onChange={e => edit(n.phone, { label: e.target.value })} /></div>
              <div className="field"><label>Teams that send from this number</label>
                <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
                  {d.teams.map(t => (
                    <label key={t.key} className="row" style={{ gap: 6, fontSize: 13 }}>
                      <input type="checkbox" checked={n.teams.includes(t.key)} onChange={e => tick(n.phone, t.key, e.target.checked)} />{t.label}
                    </label>
                  ))}
                </div>
              </div>
              <label className="row" style={{ gap: 6, fontSize: 13 }}>
                <input type="radio" name="default-number" checked={n.is_default} onChange={() => makeDefault(n.phone)} />
                Default number: every team not ticked on any number uses this one
              </label>
              {!n.in_invytra && <div className="bad" style={{ fontSize: 12, marginTop: 6 }}>Invytra no longer lists this number.</div>}
            </Panel>
          ))}
          {rows.length === 0 && !d.problem && <Empty title="No WhatsApp numbers in Invytra yet">Add a number in Invytra first.</Empty>}
        </div>
        <div className="stack">
          <Panel title="How it works">
            <div className="fg2" style={{ fontSize: 13, lineHeight: 1.55 }}>
              A <b>template</b> goes out from the number of the sender’s team. A <b>free-text reply</b> goes out from the number the client last wrote to.<br /><br />
              <b>Replies</b> written to a number are seen by the teams that use it. The Owner and Compliance see every number.<br /><br />
              A team can be on one number only. Teams you don’t tick anywhere use the <b>default</b> number.<br /><br />
              A WhatsApp template only works from numbers in the same WhatsApp account it was approved in. If a template fails from one number, ask Invytra to approve it on that account too.<br /><br />
              <button className="btn xs ghost" disabled={busy} onClick={none}>Clear all (back to Invytra’s own choice)</button> then Save.
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
