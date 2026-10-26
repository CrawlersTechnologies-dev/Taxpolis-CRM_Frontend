import { useState } from 'react'
import { useDemo } from '../demo/store'
import { BUILTIN_EDITABLE, PERM_CAT, ROLE_DESC, ROLE_LABEL, ROLE_MEMBERS, permDefaults, permName } from '../demo/admin'
import { staffName } from '../demo/cases'
import { Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

// Roles and permissions (demo data): switch features on or off for each role.
export default function Roles({ head }) {
  const [perms, setPerms] = useDemo('perms')
  const [custom, setCustom] = useDemo('customRoles')
  const [, setAudit] = useDemo('audit')
  const [sel, setSel] = useState('caller')
  const [dialog, setDialog] = useState(null)

  const label = k => (custom[k] ? custom[k].label : ROLE_LABEL[k])
  const members = k => (custom[k] ? [] : ROLE_MEMBERS[k] || [])
  const key = custom[sel] || ROLE_LABEL[sel] ? sel : 'caller'
  const c = custom[key]
  const locked = key === 'owner'
  const mem = members(key)
  const audit = (ev, rec) => setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev, rec, res: 'ok', ip: '103.211.18.40' }, ...a])
  const value = (p, opts) => (locked ? (opts ? 'all' : true) : (perms[key] || {})[p])
  const setPerm = (p, v) => {
    setPerms(all => ({ ...all, [key]: { ...all[key], [p]: v } }))
    audit('Permission changed', `${label(key)} · ${permName(p)}: ${v === true ? 'on' : v === false ? 'off' : v}`)
    toast(`Saved · ${label(key)} updated`, 'check')
  }
  const item = k => (
    <button key={k} className={'rl-it' + (k === key ? ' on' : '')} onClick={() => setSel(k)}>
      <Icon name={k === 'owner' ? 'lock' : custom[k] ? 'star' : 'user'} style={{ width: 15, height: 15 }} /><span>{label(k)}</span><span className="cnt">{members(k).length}</span>
    </button>
  )
  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ create: true })}><Icon name="plus" />New role</button>)}
      <div className="rl-grid">
        <section className="panel"><div className="rl-list">
          <div className="rl-h">Admin</div>{item('owner')}
          <div className="rl-h">Built-in roles</div>{BUILTIN_EDITABLE.map(item)}
          <div className="rl-h">Custom roles</div>
          {Object.keys(custom).length ? Object.keys(custom).map(item) : <div className="muted" style={{ fontSize: 12.5, padding: '4px 10px 8px' }}>None yet</div>}
          <button className="btn sm ghost" style={{ margin: '6px 4px 4px', justifyContent: 'flex-start' }} onClick={() => setDialog({ create: true })}><Icon name="plus" />New role</button>
        </div></section>
        <div>
          <section className="panel" style={{ marginBottom: 16 }}><div className="panel-b row sb" style={{ gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 8 }}><h3 style={{ margin: 0, fontSize: 18 }}>{label(key)}</h3>
                {c ? <Pill tone="violet">Custom · based on {ROLE_LABEL[c.base]}</Pill> : locked ? <Pill tone="blue">Full access</Pill> : <Pill>Built-in</Pill>}</div>
              <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{c ? c.desc : ROLE_DESC[key]}{(c ? c.desc : ROLE_DESC[key]) && ' · '}{mem.length} member{mem.length === 1 ? '' : 's'}{mem.length > 0 && ': ' + mem.slice(0, 4).map(staffName).join(', ') + (mem.length > 4 ? ' +' + (mem.length - 4) : '')}</div>
            </div>
            <div className="btns">
              {c ? <><button className="btn" onClick={() => setDialog({ rename: true })}>Rename</button><button className="btn ghost" onClick={() => setDialog({ del: true })}>Delete role</button></>
                : !locked && <button className="btn ghost" onClick={() => setDialog({ reset: true })}>Reset to defaults</button>}
            </div>
          </div></section>
          {locked && <><Note icon="lock">The Owner is the Admin. This role always has every permission, so it can’t be changed or locked out.</Note><div style={{ height: 16 }} /></>}
          <div className="stack">
            {PERM_CAT.map(g => (
              <Panel key={g.g} title={g.g}>
                {g.d && <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>{g.d}</div>}
                {g.items.map(([p, name, desc, opts]) => {
                  const v = value(p, opts)
                  return (
                    <div key={p} className={'pm-row' + (!v || v === 'none' ? ' off' : '')}>
                      <div className="grow"><div className="b" style={{ fontSize: 13.5 }}>{name}</div>{desc && <small>{desc}</small>}</div>
                      {opts
                        ? <select className="inp" disabled={locked} aria-label={name} value={v} onChange={e => setPerm(p, e.target.value)}>{locked && <option value="all">All</option>}{opts.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</select>
                        : <label className="sw" title={name}><input type="checkbox" disabled={locked} aria-label={name} checked={!!v} onChange={e => setPerm(p, e.target.checked)} /><span /></label>}
                    </div>
                  )
                })}
              </Panel>
            ))}
          </div>
        </div>
      </div>
      {dialog?.create && (
        <Modal title="New role" submit="Create role" onClose={() => setDialog(null)} onSubmit={v => {
          const lb = v.label.trim()
          if (lb.length < 2) return 'Name the role.'
          if ([...Object.values(ROLE_LABEL), ...Object.values(custom).map(r => r.label)].some(x => x.toLowerCase() === lb.toLowerCase())) return 'A role with this name already exists.'
          const k = 'r_' + lb.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20) + '_' + Date.now().toString(36).slice(-3)
          setCustom(r => ({ ...r, [k]: { label: lb, desc: v.desc.trim(), base: v.base } }))
          setPerms(p => ({ ...p, [k]: { ...p[v.base] } }))
          setSel(k); audit('Role created', `${lb} (from ${ROLE_LABEL[v.base]})`); toast('Role created · set its permissions below')
        }}>
          <Field label="Role name *"><input className="inp" name="label" placeholder="e.g. Senior agent" /></Field>
          <Field label="Description"><input className="inp" name="desc" placeholder="e.g. Agents who can also assign leads" /></Field>
          <Field label="Start from"><select className="inp" name="base">{BUILTIN_EDITABLE.map(b => <option key={b} value={b}>{ROLE_LABEL[b]}</option>)}</select></Field>
          <Note icon="info">The new role copies the starting role’s permissions. You can change any of them after creating it.</Note>
        </Modal>
      )}
      {dialog?.rename && (
        <Modal title="Rename role" onClose={() => setDialog(null)} onSubmit={v => {
          if (v.label.trim().length < 2) return 'Name the role.'
          setCustom(r => ({ ...r, [key]: { ...r[key], label: v.label.trim(), desc: v.desc.trim() } })); audit('Role renamed', `${c.label} → ${v.label.trim()}`); toast('Role updated')
        }}>
          <Field label="Role name"><input className="inp" name="label" defaultValue={c.label} /></Field>
          <Field label="Description"><input className="inp" name="desc" defaultValue={c.desc || ''} /></Field>
        </Modal>
      )}
      {dialog?.reset && (
        <Modal title={`Reset ${label(key)} to defaults?`} submit="Reset" danger onClose={() => setDialog(null)} onSubmit={() => { setPerms(p => ({ ...p, [key]: permDefaults(key) })); audit('Role reset to defaults', label(key)); toast('Permissions reset') }}>
          <div className="fg2">Every permission for this role goes back to how Taxpolis ships it.</div>
        </Modal>
      )}
      {dialog?.del && (
        <Modal title={`Delete “${c.label}”?`} submit="Delete role" danger onClose={() => setDialog(null)} onSubmit={() => {
          setCustom(r => { const n = { ...r }; delete n[key]; return n }); setPerms(p => { const n = { ...p }; delete n[key]; return n })
          setSel(c.base); audit('Role deleted', c.label); toast('Role deleted')
        }}>
          <div className="fg2">No accounts use this role.</div>
        </Modal>
      )}
    </>
  )
}
