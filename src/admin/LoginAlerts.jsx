import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Modal, Note, Panel, Pill, toast } from '../ui'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function Row({ title, hint, children }) {
  return (
    <div className="row sb" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)', gap: 12 }}>
      <div><b style={{ fontSize: 13 }}>{title}</b><div className="muted" style={{ fontSize: 12 }}>{hint}</div></div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>{children}</div>
    </div>
  )
}

function Message({ a, onClose }) {
  return (
    <Modal title="Alert message" submit="Close" onClose={onClose} onSubmit={async () => {}}>
      <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13, background: 'var(--line)', borderRadius: 10, padding: 12 }}>{a.body.replace(/\*/g, '')}</pre>
      <div className="muted" style={{ fontSize: 12 }}>{fdt(a.at)} · to {a.to.join(', ')} · {a.status}</div>
    </Modal>
  )
}

// Admin → Login alerts: what counts as suspicious, who is told, and the log of what was sent.
export default function LoginAlerts({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [msg, setMsg] = useState(null)
  const [add, setAdd] = useState({ name: '', email: '', phone: '' })
  const load = useCallback(() => apiGet('/api/admin/login-alerts').then(setD, setError), [])
  useEffect(() => { load() }, [load])
  if (error) return <>{head()}<Empty title="Login alerts aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const s = d.settings

  const save = async next => {
    try { const r = await apiPut('/api/admin/login-alerts', next); toast('Saved'); setD({ ...d, settings: r.settings }); load(); return true } catch (e) { toast(e.message, 'alert'); return false }
  }
  const change = patch => save({ ...s, ...patch })
  const setRecipient = (id, patch) => change({ recipients: s.recipients.map(r => (r.id === id ? { ...r, ...patch } : r)) })
  const addRecipient = async e => {
    e.preventDefault()
    if (!add.name.trim()) return toast('Add a name.', 'alert')
    if (await change({ recipients: [...s.recipients, { ...add, on: true }] })) setAdd({ name: '', email: '', phone: '' })
  }
  const test = async () => { try { await apiPost('/api/admin/login-alerts/test', {}); toast('Test message sent', 'check'); load() } catch (e) { toast(e.message, 'alert') } }
  const k = d.kpis

  return (
    <>
      {head(<button className="btn" onClick={test}>Send test message</button>)}
      <Note icon="info">Emails are sent now. WhatsApp messages are prepared and saved with each alert, and are sent once a WhatsApp provider is connected. Only the network address is known, not the city.</Note>
      <Kpis items={[{ l: 'Alerts · 24 hours', v: k.day, d: k.day_sus + ' suspicious' }, { l: 'Alerts · 7 days', v: k.week }, { l: 'Recipients', v: k.recipients, d: s.on ? 'alerts on' : 'alerts off' }]} />
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Alerts">
            <Row title="Send login alerts" hint="Turn off to stop every message"><input type="checkbox" aria-label="Send login alerts" checked={s.on} onChange={e => change({ on: e.target.checked })} /></Row>
            <Row title="What to send" hint="Suspicious only keeps the noise low">
              <select className="inp" style={{ height: 34, width: 'auto' }} aria-label="What to send" value={s.mode} onChange={e => change({ mode: e.target.value })}>
                <option value="sus">Suspicious sign-ins only</option><option value="all">Every sign-in</option>
              </select>
            </Row>
            <div className="muted" style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', margin: '14px 0 2px' }}>What counts as suspicious</div>
            {s.rule_list.map(r => (
              <Row key={r.key} title={r.label} hint={r.hint}>
                {r.key === 'fail' && <select className="inp" style={{ height: 30, width: 'auto' }} aria-label="How many failed tries" value={s.fail_n} onChange={e => change({ fail_n: +e.target.value })}>{[2, 3, 5].map(n => <option key={n} value={n}>{n}+ tries</option>)}</select>}
                <input type="checkbox" aria-label={r.label} checked={s.rules[r.key]} onChange={e => change({ rules: { ...s.rules, [r.key]: e.target.checked } })} />
              </Row>
            ))}
          </Panel>
          <Panel title="Who is told">
            {s.recipients.length ? s.recipients.map(r => (
              <Row key={r.id} title={r.name} hint={[r.email, r.phone && 'WhatsApp ' + r.phone].filter(Boolean).join(' · ')}>
                <input type="checkbox" aria-label={'Send to ' + r.name} checked={r.on} onChange={e => setRecipient(r.id, { on: e.target.checked })} />
                <button className="btn xs ghost" aria-label={'Remove ' + r.name} onClick={() => change({ recipients: s.recipients.filter(x => x.id !== r.id) })}>Remove</button>
              </Row>
            )) : <div className="muted" style={{ fontSize: 13, padding: '6px 0' }}>Nobody yet. Add someone below.</div>}
            <form className="filt" style={{ margin: '12px 0 0' }} onSubmit={addRecipient} noValidate>
              <input className="inp" placeholder="Name, e.g. Upaad · Owner" value={add.name} maxLength={60} onChange={e => setAdd({ ...add, name: e.target.value })} style={{ height: 36, flex: 1, minWidth: 150 }} />
              <input className="inp" placeholder="Email" type="email" value={add.email} onChange={e => setAdd({ ...add, email: e.target.value })} style={{ height: 36, width: 200 }} />
              <input className="inp" placeholder="WhatsApp +91 …" inputMode="tel" value={add.phone} onChange={e => setAdd({ ...add, phone: e.target.value })} style={{ height: 36, width: 160 }} />
              <button className="btn pri" type="submit">Add</button>
            </form>
          </Panel>
        </div>
        <Panel flush title="Sent alerts" right={<span className="muted" style={{ fontSize: 12 }}>click a row to read it</span>}>
          {d.log.length ? (
            <div className="tw"><table className="t dense">
              <thead><tr><th>Sent</th><th>Team member</th><th>Alert</th></tr></thead>
              <tbody>{d.log.map(a => (
                <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => setMsg(a)}>
                  <td>{fdt(a.at)}<div className="muted" style={{ fontSize: 11.5 }}>{a.status}</div></td>
                  <td><span className="nm">{a.person}</span></td>
                  <td>{a.kind === 'sus' ? <Pill tone="red">Suspicious</Pill> : a.kind === 'test' ? <Pill tone="gray">Test</Pill> : <Pill tone="green">Sign-in</Pill>}
                    {a.flags.length > 0 && <div className="muted" style={{ fontSize: 11.5, whiteSpace: 'normal' }}>{a.flags.join(', ')}</div>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <Empty title="No alerts yet">They appear here as soon as one is sent.</Empty>}
        </Panel>
      </div>
      {msg && <Message a={msg} onClose={() => setMsg(null)} />}
    </>
  )
}
