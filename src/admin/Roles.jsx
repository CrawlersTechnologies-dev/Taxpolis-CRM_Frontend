import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../api'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

const INHOUSE = { mine: 'Raised by or to them', team: 'Also everything sent to their team', all: 'All internal tickets' }

// Roles and permissions (Owner only; the server refuses others). Every switch is saved the moment it
// is flipped and applies on that person's next request. The server is the source of truth: it decides
// who sees which screens, which leads, and full SSN and bank details.
export default function Roles({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [sel, setSel] = useState('caller')
  const [busy, setBusy] = useState(null)
  const [resetting, setResetting] = useState(false)
  const [dialog, setDialog] = useState(null) // new | rename | delete | inhouse
  const [vis, setVis] = useState(null) // in-house ticket visibility

  const load = useCallback(() => apiGet('/api/admin/roles').then(setData, setError), [])
  useEffect(() => { load(); apiGet('/api/admin/visibility').then(v => setVis(v.inhouse), () => {}) }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load roles">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 320 }} /></>

  const roles = data.roles
  const role = roles.find(r => r.key === sel) || roles.find(r => r.key === 'caller') || roles[0]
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
      <Icon name={r.locked ? 'lock' : r.custom ? 'star' : 'user'} style={{ width: 15, height: 15 }} /><span>{r.label}</span><span className="cnt">{r.member_count}</span>
    </button>
  )

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog('new')}><Icon name="plus" />New role</button>)}
      {vis && <><Panel title="In-house ticket visibility">
        <div className="row sb" style={{ gap: 12 }}>
          <div className="muted" style={{ fontSize: 12.5 }}>By default each person sees only tickets they raised and tickets raised to them.{' '}
            {vis.roles.filter(r => vis.settings[r.role] !== 'mine').map(r => `${r.label}: ${vis.settings[r.role] === 'all' ? 'all tickets' : 'team tickets'}`).join(' · ')}</div>
          <button className="btn sm" onClick={() => setDialog('inhouse')}>Change who sees what</button>
        </div>
      </Panel><div style={{ height: 16 }} /></>}
      <div className="rl-grid">
        <section className="panel"><div className="rl-list">
          <div className="rl-h">Admin</div>{roles.filter(r => r.locked).map(item)}
          <div className="rl-h">Built-in roles</div>{roles.filter(r => !r.locked && !r.custom).map(item)}
          <div className="rl-h">Custom roles</div>
          {roles.some(r => r.custom) ? roles.filter(r => r.custom).map(item) : <div className="muted" style={{ fontSize: 12.5, padding: '4px 10px 8px' }}>None yet</div>}
          <button className="btn sm ghost" style={{ margin: '6px 4px 4px', justifyContent: 'flex-start' }} onClick={() => setDialog('new')}><Icon name="plus" />New role</button>
        </div></section>
        <div>
          <section className="panel" style={{ marginBottom: 16 }}><div className="panel-b row sb" style={{ gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}><h3 style={{ margin: 0, fontSize: 18 }}>{role.label}</h3>
                {role.custom && <Pill tone="violet">Custom · based on {role.base_label}</Pill>}
                {role.team_lead_of && <Pill tone="blue">Team lead</Pill>}
                {locked ? <Pill tone="blue">Full access</Pill> : role.custom ? null : role.changed.length ? <Pill tone="amber">{role.changed.length} changed from default</Pill> : <Pill>Built-in</Pill>}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{role.description}{role.description ? ' · ' : ''}{role.member_count} member{role.member_count === 1 ? '' : 's'}{members}</div>
            </div>
            <div className="btns">
              {role.custom && <><button className="btn" onClick={() => setDialog('rename')}>Rename</button><button className="btn ghost" onClick={() => setDialog('delete')}>Delete role</button></>}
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
      {dialog === 'new' && (
        <Modal title="New role" submit="Create role" onClose={() => setDialog(null)} onSubmit={async v => {
          const r = await apiPost('/api/admin/roles', { label: v.label, description: v.description, base: v.base })
          setData(d => ({ ...d, roles: [...d.roles, r] })); setSel(r.key); toast('Role created · set its permissions below')
        }}>
          <Field label="Role name *"><input className="inp" name="label" placeholder="e.g. Senior agent" maxLength={40} /></Field>
          <Field label="Description"><input className="inp" name="description" placeholder="e.g. Agents who can also assign leads" maxLength={200} /></Field>
          <Field label="Start from"><select className="inp" name="base" defaultValue={role.custom ? role.base : role.locked ? 'caller' : (role.team_lead_of || role.key)}>{data.bases.map(b => <option key={b.key} value={b.key}>{b.label}</option>)}</select></Field>
          <Note icon="info">The new role copies the starting role’s permissions as they are now. You can change any of them after creating it. People with it work in that team (its leads, cases and tickets). Give it to someone on Team accounts.</Note>
        </Modal>
      )}
      {dialog === 'rename' && (
        <Modal title="Rename role" onClose={() => setDialog(null)} onSubmit={async v => {
          replace(await apiPatch('/api/admin/roles/' + role.key, { label: v.label, description: v.description })); toast('Role updated')
        }}>
          <Field label="Role name"><input className="inp" name="label" defaultValue={role.label} maxLength={40} /></Field>
          <Field label="Description"><input className="inp" name="description" defaultValue={role.description} maxLength={200} /></Field>
        </Modal>
      )}
      {dialog === 'delete' && (
        <Modal title={`Delete “${role.label}”?`} submit="Delete role" danger onClose={() => setDialog(null)} onSubmit={async v => {
          await apiDelete('/api/admin/roles/' + role.key, { move_to: v.move_to })
          setData(d => ({ ...d, roles: d.roles.filter(r => r.key !== role.key) })); setSel(role.base); toast('Role deleted'); load()
        }}>
          <div className="fg2" style={{ marginBottom: 10 }}>{role.all_members ? `${role.all_members} account${role.all_members > 1 ? 's use' : ' uses'} this role. Choose the role they move to.` : 'No accounts use this role.'}</div>
          {role.all_members > 0 && <Field label="Move members to"><select className="inp" name="move_to" defaultValue={role.base}>
            {data.bases.map(b => <option key={b.key} value={b.key}>{b.label}</option>)}
            {roles.filter(r => r.custom && r.key !== role.key).map(r => <option key={r.key} value={r.key}>{r.label} (custom)</option>)}
          </select></Field>}
        </Modal>
      )}
      {dialog === 'inhouse' && vis && (
        <Modal title="Who sees which in-house tickets" onClose={() => setDialog(null)} onSubmit={async v => {
          const next = Object.fromEntries(vis.roles.map(r => [r.role, v['v_' + r.role] || vis.settings[r.role]]))
          const out = await apiPut('/api/admin/visibility', { inhouse: next })
          setVis(out.inhouse); toast('Ticket visibility saved', 'check')
        }}>
          <div className="fg2" style={{ fontSize: 13, marginBottom: 10 }}>Everyone always sees tickets they raised and tickets raised to them. Choose if a role should see more. Custom roles follow the role they are based on.</div>
          {vis.roles.map(r => (
            <div key={r.role} className="row sb" style={{ gap: 12, padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
              <b style={{ fontSize: 13 }}>{r.label}</b>
              <select className="inp" name={'v_' + r.role} style={{ width: 'auto', maxWidth: 300 }} defaultValue={vis.settings[r.role]}>{vis.modes.map(m => <option key={m} value={m}>{INHOUSE[m]}</option>)}</select>
            </div>
          ))}
        </Modal>
      )}
      {resetting && (
        <Modal title={`Reset ${role.label} to defaults?`} submit="Reset" danger onClose={() => setResetting(false)} onSubmit={async () => {
          replace(await apiPost(`/api/admin/roles/${role.key}/reset`, {}))
          toast('Permissions reset')
        }}>
          <div className="fg2">Every permission for this role goes back to how Taxpolis ships {role.custom ? 'the ' + role.base_label + ' role' : 'it'}. The reset is saved in the audit log.</div>
        </Modal>
      )}
    </>
  )
}
