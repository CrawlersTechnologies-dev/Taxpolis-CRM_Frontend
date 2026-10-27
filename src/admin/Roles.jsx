import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { Empty, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

// Roles and permissions (Owner only; the server refuses others). Every switch is saved the moment it
// is flipped and applies on that person's next request. The server is the source of truth: it decides
// who sees which screens, which leads, and full SSN and bank details.
export default function Roles({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [sel, setSel] = useState('caller')
  const [busy, setBusy] = useState(null)
  const [resetting, setResetting] = useState(false)

  const load = useCallback(() => apiGet('/api/admin/roles').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load roles">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 320 }} /></>

  const roles = data.roles
  const role = roles.find(r => r.key === sel) || roles[0]
  const locked = role.locked
  const replace = updated => setData(d => ({ ...d, roles: d.roles.map(r => (r.key === updated.key ? updated : r)) }))

  const setPerm = async (item, value) => {
    setBusy(item.key)
    try {
      replace(await apiPut(`/api/admin/roles/${role.key}`, { changes: { [item.key]: value } }))
      toast(`Saved · ${role.label} updated`, 'check')
    } catch (e) {
      toast(e.message, 'info')
    } finally {
      setBusy(null)
    }
  }
  const members = role.member_count
    ? ': ' + role.members.join(', ') + (role.member_count > role.members.length ? ' +' + (role.member_count - role.members.length) : '')
    : ''
  const item = r => (
    <button key={r.key} className={'rl-it' + (r.key === role.key ? ' on' : '')} onClick={() => setSel(r.key)}>
      <Icon name={r.locked ? 'lock' : 'user'} style={{ width: 15, height: 15 }} /><span>{r.label}</span><span className="cnt">{r.member_count}</span>
    </button>
  )

  return (
    <>
      {head()}
      <div className="rl-grid">
        <section className="panel"><div className="rl-list">
          <div className="rl-h">Admin</div>{roles.filter(r => r.locked).map(item)}
          <div className="rl-h">Built-in roles</div>{roles.filter(r => !r.locked).map(item)}
          <div className="muted" style={{ fontSize: 12, padding: '10px 10px 4px' }}>Custom roles come in a later upgrade.</div>
        </div></section>
        <div>
          <section className="panel" style={{ marginBottom: 16 }}><div className="panel-b row sb" style={{ gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}><h3 style={{ margin: 0, fontSize: 18 }}>{role.label}</h3>
                {locked ? <Pill tone="blue">Full access</Pill> : role.changed.length ? <Pill tone="amber">{role.changed.length} changed from default</Pill> : <Pill>Built-in</Pill>}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{role.description} · {role.member_count} member{role.member_count === 1 ? '' : 's'}{members}</div>
            </div>
            <div className="btns">
              {!locked && <button className="btn ghost" disabled={!role.changed.length} onClick={() => setResetting(true)}>Reset to defaults</button>}
            </div>
          </div></section>
          {locked && <><Note icon="lock">The Owner is the Admin. This role always has every permission, so it can’t be changed or locked out.</Note><div style={{ height: 16 }} /></>}
          <div className="stack">
            {data.catalog.map(g => (
              <Panel key={g.group} title={g.group}>
                {g.help && <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>{g.help}</div>}
                {g.items.map(p => {
                  const v = role.values[p.key]
                  const changed = role.changed.includes(p.key)
                  return (
                    <div key={p.key} className={'pm-row' + (!v || v === 'none' ? ' off' : '')}>
                      <div className="grow">
                        <div className="b" style={{ fontSize: 13.5 }}>{p.label}{changed && <span className="muted" style={{ fontWeight: 400 }}> · changed</span>}</div>
                        {p.help && <small>{p.help}</small>}
                        {!p.enforced && <small style={{ display: 'block' }}>Saved now; applies when this feature is built.</small>}
                      </div>
                      {p.options
                        ? <select className="inp" disabled={locked || busy === p.key} aria-label={p.label} value={v} onChange={e => setPerm(p, e.target.value)}>
                          {locked && <option value="all">All</option>}{p.options.map(([o, l]) => <option key={o} value={o}>{l}</option>)}
                        </select>
                        : <label className="sw" title={p.label}><input type="checkbox" disabled={locked || busy === p.key} aria-label={p.label} checked={!!v} onChange={e => setPerm(p, e.target.checked)} /><span /></label>}
                    </div>
                  )
                })}
              </Panel>
            ))}
          </div>
        </div>
      </div>
      {resetting && (
        <Modal title={`Reset ${role.label} to defaults?`} submit="Reset" danger onClose={() => setResetting(false)} onSubmit={async () => {
          replace(await apiPost(`/api/admin/roles/${role.key}/reset`, {}))
          toast('Permissions reset')
        }}>
          <div className="fg2">Every permission for this role goes back to how Taxpolis ships it. The reset is saved in the audit log.</div>
        </Modal>
      )}
    </>
  )
}
