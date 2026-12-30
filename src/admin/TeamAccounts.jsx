import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPatch, apiPost, apiPut } from '../api'
import MyEmail from '../MyEmail.jsx'
import { RecoveryCodes, SetupKey } from '../TotpStep.jsx'
import { Avatar, Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'

const STATUS_PILL = { active: ['Active', 'green'], invited: ['Invite sent', 'amber'], deactivated: ['Deactivated', 'red'] }
const SIGN_IN_PILL = { google: ['Google + email code', 'green'] }

// "Where should their work go?" Shown when a person is moved to another team or switched off while they still hold open leads, cases or tasks.
// The server refuses the change until a choice is made, and does the hand-over and the change in one step.
function HandoverPick({ person, why }) {
  const [info, setInfo] = useState(null)
  const [mode, setMode] = useState('')
  useEffect(() => { apiGet(`/api/staff/${person.id}/holding`).then(setInfo, () => setInfo(null)) }, [person.id])
  const h = info?.holding
  if (!h || !(h.leads || h.cases || h.tasks)) return null
  return (
    <div style={{ border: '1px solid var(--line-strong)', borderRadius: 10, padding: 12, margin: '4px 0 12px' }}>
      <div className="b" style={{ fontSize: 13 }}>{person.full_name} still holds {h.leads} open leads, {h.cases} open cases and {h.tasks} tasks.</div>
      <div className="muted" style={{ fontSize: 12.5, margin: '4px 0 8px' }}>{why} Choose where they go. It is done in the same step and written in the audit log.</div>
      <Field label="Hand their work to *">
        <select className="inp" name="ho_mode" value={mode} onChange={e => setMode(e.target.value)}>
          <option value="">Choose…</option>
          {info.targets.length > 0 && <option value="one">One person</option>}
          {info.targets.length > 1 && <option value="split">Split evenly among the {info.targets.length} others on their team</option>}
          <option value="pool">The unassigned pool (the Owner assigns them later)</option>
        </select>
      </Field>
      {mode === 'one' && <Field label="Who takes over *">
        <select className="inp" name="ho_to" defaultValue=""><option value="">Choose…</option>{info.targets.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </Field>}
    </div>
  )
}

// What the form chose, in the shape the server wants (nothing when there was no hand-over to choose).
const handoverOf = v => (v.ho_mode ? { handover: { mode: v.ho_mode, to: v.ho_to ? Number(v.ho_to) : undefined } } : {})

// The prototype's Team accounts screen (Owner only; the server refuses others):
// summary cards, search and status chips, the staff table, and "New account".
export default function TeamAccounts({ head, me }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [adding, setAdding] = useState(false)
  const [policy, setPolicy] = useState(null)
  const [resetting, setResetting] = useState(null)
  const [totpFor, setTotpFor] = useState(null) // whose authenticator the Owner is setting up on their own phone
  const [mailFor, setMailFor] = useState(null) // whose email account the Owner is setting up
  const [lead, setLead] = useState(null) // the person we are making (or un-making) a team lead
  const [editing, setEditing] = useState(null) // the person whose name or role is being changed
  const [roleSel, setRoleSel] = useState('') // the role picked in the Edit window (a hand-over is asked only when the team changes)
  const baseOf = key => data?.roles.find(r => r.key === key)?.base || key
  const [deactivating, setDeactivating] = useState(null) // the person whose access is being switched off

  const load = useCallback(() => {
    apiGet('/api/staff').then(setData, setError)
    apiGet('/api/admin/security').then(setPolicy, () => {})
  }, [])
  useEffect(() => { load() }, [load])
  const flip = async on => {
    try { setPolicy(await apiPut('/api/admin/security', { require_totp: on })); toast(on ? 'Everyone must now use the authenticator app at their next sign-in' : 'The authenticator app is optional again', 'shield') } catch (e) { toast(e.message, 'alert') }
  }

  const actions = <button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />New account</button>
  if (error) return <>{head()}<Empty title="Couldn’t load team accounts">{error.message}</Empty></>
  if (!data) return <>{head(actions)}<div className="skel" style={{ height: 300 }} /></>

  const all = data.staff
  const count = s => all.filter(p => p.status === s).length
  const query = q.trim().toLowerCase()
  const rows = all
    .filter(p => (!status || p.status === status) && (!query || `${p.full_name} ${p.email} ${p.role_label}`.toLowerCase().includes(query)))
    .sort((a, b) => (a.status === 'deactivated') - (b.status === 'deactivated') || a.full_name.localeCompare(b.full_name))

  return (
    <>
      {head(actions)}
      <div className="kpis">
        <div className="kpi"><div className="l">Active accounts</div><div className="v">{count('active')}</div></div>
        <div className="kpi"><div className="l">Invites pending</div><div className="v">{count('invited')}</div>
          {count('invited') > 0 && <div className="d n">until their first Google sign-in</div>}</div>
        <div className="kpi"><div className="l">Deactivated</div><div className="v">{count('deactivated')}</div></div>
        <div className="kpi"><div className="l">Team leads</div><div className="v">{all.filter(p => p.team_lead).length}</div><div className="d n">extra access, set in Roles &amp; permissions</div></div>
      </div>
      <div className="filt">
        <div className="search-in" style={{ maxWidth: 340 }}><Icon name="search" />
          <input placeholder="Search name, email or role" value={q} onChange={e => setQ(e.target.value)} aria-label="Search team accounts" />
        </div>
        <div className="chips">
          {[['', 'All'], ['active', 'Active'], ['invited', 'Invited'], ['deactivated', 'Deactivated']].map(([k, label]) => (
            <button key={k} className={'chip' + (status === k ? ' on' : '')} onClick={() => setStatus(k)}>
              {label} <span className="count">{k ? count(k) : all.length}</span>
            </button>
          ))}
        </div>
      </div>
      {policy && (
        <Panel title="Authenticator app">
          <div className="row sb" style={{ gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div className="b" style={{ fontSize: 14 }}>Require the authenticator app for all staff</div>
              <div className="muted" style={{ fontSize: 12.5 }}>{policy.enrolled} of {policy.staff} active staff have it. You set it up for each team member on your own phone with Set up authenticator, and give them the code when they sign in; they never see an authenticator option. When this is on, a team member you haven’t set it up for can’t sign in.</div>
            </div>
            <label className="sw"><input type="checkbox" aria-label="Require the authenticator app" checked={policy.require_totp} onChange={e => flip(e.target.checked)} /><span /></label>
          </div>
        </Panel>
      )}
      <div style={{ height: 14 }} />
      <Panel flush>
        {rows.length ? (
          <div className="tw"><table className="t">
            <thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Two-factor</th><th>Last sign-in</th><th className="r" /></tr></thead>
            <tbody>
              {rows.map(p => {
                const self = p.id === me.profile_id
                const signIn = SIGN_IN_PILL[p.sign_in]
                return (
                  <tr key={p.id}>
                    <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
                      <Avatar name={p.full_name} small />
                      <span style={{ minWidth: 0 }}>
                        <span className="nm" style={{ display: 'block' }}>{p.full_name}</span>
                        <span className="muted nocopy" style={{ fontSize: 12 }}>{p.email}</span>
                      </span>
                    </span></td>
                    <td>{p.role_label}{p.team_lead && <> <Pill tone="blue">Team lead</Pill></>}</td>
                    <td><Pill tone={STATUS_PILL[p.status][1]}>{STATUS_PILL[p.status][0]}</Pill></td>
                    <td>{signIn ? <Pill tone={signIn[1]}>{signIn[0]}</Pill> : <Pill>Not set up</Pill>}{p.authenticator && <> <Pill tone="blue">+ Authenticator</Pill></>}</td>
                    <td><span className="muted">{p.last_sign_in && p.status === 'active' ? ago(p.last_sign_in) : '—'}</span></td>
                    <td className="r">
                      {self ? <span className="muted" style={{ fontSize: 12 }}>You</span> : (
                        <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                          {p.can_lead && p.status !== 'deactivated' && <button className="btn xs" onClick={() => setLead(p)}>{p.team_lead ? 'Remove team lead' : 'Make team lead'}</button>}
                          {p.status !== 'deactivated' && <button className="btn xs" onClick={() => setMailFor(p)}><Icon name="mail" />Email</button>}
                          {p.authenticator ? <button className="btn xs" onClick={() => setResetting(p)}>Reset authenticator</button>
                            : p.role !== 'owner' && p.status !== 'deactivated' && <button className="btn xs" onClick={() => setTotpFor(p)}><Icon name="shield" />Set up authenticator</button>}
                          {p.role !== 'owner' && <button className="btn xs" onClick={() => { setEditing(p); setRoleSel(p.role) }}>Edit</button>}
                          {p.status !== 'deactivated'
                            ? <button className="btn xs ghost" onClick={() => setDeactivating(p)}>Deactivate</button>
                            : <button className="btn xs" onClick={async () => { try { await apiPost(`/api/staff/${p.id}/reactivate`, {}); toast(p.full_name + ' can sign in again', 'check'); load() } catch (e) { toast(e.message, 'alert') } }}>Reactivate</button>}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        ) : <Empty title={query || status ? 'No accounts match' : 'No team accounts yet'} />}
      </Panel>
      {lead && (
        <Modal title={(lead.team_lead ? 'Remove team lead · ' : 'Make team lead · ') + lead.full_name} submit={lead.team_lead ? 'Remove' : 'Make team lead'} danger={lead.team_lead} onClose={() => setLead(null)} onSubmit={async () => {
          await apiPost(`/api/staff/${lead.id}/team-lead`, { on: !lead.team_lead })
          toast(lead.team_lead ? `${lead.full_name} is no longer a team lead` : `${lead.full_name} is now a team lead`, 'shield')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13 }}>
            {lead.team_lead
              ? 'They go back to the normal access of their team. They are told, and it is recorded in the audit log.'
              : 'A team lead keeps everything their team has and also sees all of the team’s leads and can assign and edit them, message all clients and make group chats. You can change what team leads get in Roles & permissions. They are told, and it is recorded in the audit log.'}
          </div>
        </Modal>
      )}
      {editing && (
        <Modal title={'Edit · ' + editing.full_name} submit="Save" onClose={() => setEditing(null)} onSubmit={async v => {
          const name = v.name.trim()
          if (name.length < 2) return 'Enter the full name.'
          const body = {}
          if (name !== editing.full_name) body.full_name = name
          if (v.role !== editing.role) body.role = v.role
          if (!Object.keys(body).length) return 'Nothing was changed.'
          const res = await apiPatch(`/api/staff/${editing.id}`, { ...body, ...(body.role && baseOf(body.role) !== baseOf(editing.role) ? handoverOf(v) : {}) })
          toast(res.handed_over_to ? `Saved. Their open work went to ${res.handed_over_to}.` : 'Saved', 'check')
          load()
        }}>
          <Field label="Full name *"><input className="inp" name="name" defaultValue={editing.full_name} /></Field>
          <Field label="Email"><input className="inp" value={editing.email} disabled aria-label="Email (cannot be changed)" /></Field>
          <div className="muted" style={{ fontSize: 12, margin: '-6px 0 10px' }}>The email cannot change: their Google sign-in is matched to it. To use another email, add a new account and deactivate this one.</div>
          <Field label="Role *">
            <select className="inp" name="role" defaultValue={editing.role} onChange={e => setRoleSel(e.target.value)}>{data.roles.map(r => <option key={r.key} value={r.key}>{r.label}{r.custom ? ` (custom · ${r.base_label})` : ''}</option>)}</select>
          </Field>
          {baseOf(roleSel) !== baseOf(editing.role) && <HandoverPick person={editing} why="They are moving to another team, so they can no longer work these." />}
          <Note icon="shield">A role change applies at their next request. It is recorded in the audit log and they are told.</Note>
        </Modal>
      )}
      {deactivating && (
        <Modal title={'Deactivate · ' + deactivating.full_name} submit="Deactivate" danger onClose={() => setDeactivating(null)} onSubmit={async v => {
          const res = await apiPost(`/api/staff/${deactivating.id}/deactivate`, { reason: (v.why || '').trim(), ...handoverOf(v) })
          toast(`${deactivating.full_name} is deactivated.` + (res.handed_over_to ? ` Their open work went to ${res.handed_over_to}.` : ''), 'shield')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13, marginBottom: 8 }}>{deactivating.full_name} can no longer sign in, and any session they have open stops working at once. Their history stays. You can reactivate them later. This is recorded in the audit log as an alert.</div>
          <HandoverPick person={deactivating} why="They are being switched off, so nobody would work these." />
          <Field label="Reason (optional)"><input className="inp" name="why" maxLength={200} placeholder="e.g. Left the company" /></Field>
        </Modal>
      )}
      {mailFor && <MyEmail staff={mailFor} onClose={() => setMailFor(null)} />}
      {resetting && (
        <Modal title={'Reset authenticator · ' + resetting.full_name} submit="Reset" danger onClose={() => setResetting(null)} onSubmit={async () => {
          await apiPost(`/api/staff/${resetting.id}/reset-totp`, {})
          toast(resetting.role === 'owner' ? resetting.full_name + ' can set up a new authenticator at their next sign-in' : 'Removed. Set up a new one with Set up authenticator', 'shield')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13 }}>Use this when the phone holding {resetting.full_name}’s authenticator is lost or changed. The authenticator and its recovery codes are removed. {resetting.role === 'owner' ? (policy?.require_totp ? 'They will be asked to set it up again at their next sign-in.' : 'They can set it up again from the Security menu.') : (policy?.require_totp ? 'They can’t sign in until you set up a new one here.' : 'You can set up a new one here.')} This is recorded in the audit log.</div>
        </Modal>
      )}
      {totpFor && <StaffAuthenticator person={totpFor} onClose={() => { setTotpFor(null); load() }} />}
      {adding && <AddStaff roles={data.roles} onClose={() => setAdding(false)} onAdded={p => {
        load()
        if (p.role !== 'owner') { toast(`${p.full_name} added · now set up their authenticator`, 'shield'); setTotpFor(p) } else toast(`${p.full_name} added · they can sign in with Google now`)
      }} />}
    </>
  )
}

// The prototype's "New team account" form, for Google sign-in: no password to share.
function AddStaff({ roles, onClose, onAdded }) {
  return (
    <Modal title="New team account" submit="Add staff" onClose={onClose} onSubmit={async v => {
      if (v.name.trim().length < 2) return 'Enter the full name.'
      if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) return 'Enter a valid work email.'
      onAdded(await apiPost('/api/staff', { full_name: v.name.trim(), email: v.email.trim(), role: v.role }))
    }}>
      <Field label="Full name *"><input className="inp" name="name" placeholder="e.g. Priya Nair" /></Field>
      <Field label="Work email *"><input className="inp" name="email" type="email" placeholder="name@taxpolis.com" /></Field>
      <Field label="Role *">
        <select className="inp" name="role" defaultValue="caller">
          {roles.map(r => <option key={r.key} value={r.key}>{r.label}{r.custom ? ` (custom · ${r.base_label})` : ''}</option>)}
          <option value="owner">Owner (Admin) · full access, a backup admin</option>
        </select>
      </Field>
      <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>Add a second Owner so you never lose access if one email account is lost. An Owner can do everything you can.</div>
      <Note icon="shield">
        They sign in with <b>Google</b> using this email, then enter the 6-digit code we email them.
        There’s no password to share. Their account shows <b>Invite sent</b> until their first sign-in.
      </Note>
    </Modal>
  )
}

// The Owner adds a team member's account to the Owner's own authenticator app (staff have no phones at the office, client 30 Dec 2026).
function StaffAuthenticator({ person, onClose }) {
  const [key, setKey] = useState(null)
  const [codes, setCodes] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { apiPost(`/api/staff/${person.id}/totp/setup`, {}).then(setKey, e => setError(e.message)) }, [person.id])
  if (codes) {
    return (
      <Modal title={'Authenticator is on · ' + person.full_name} submit="I’ve saved them" onClose={onClose} onSubmit={() => { toast(person.full_name + ' now signs in with the code from your app', 'shield') }}>
        <div className="fg2" style={{ fontSize: 13, marginBottom: 6 }}>Keep these with you, not with {person.full_name}. If your phone is lost, each one lets them sign in once.</div>
        <RecoveryCodes codes={codes} />
      </Modal>
    )
  }
  return (
    <Modal title={'Set up authenticator · ' + person.full_name} submit="Turn on" onClose={onClose} onSubmit={async v => {
      const r = await apiPost(`/api/staff/${person.id}/totp/confirm`, { code: (v.code || '').trim() })
      setCodes(r.recovery_codes)
      return false
    }}>
      <div className="fg2" style={{ fontSize: 13 }}>Do this on <b>your</b> phone. {person.full_name} never sees it: each time they sign in on the office computer, you give them the 6-digit code from your app.</div>
      {error ? <Note icon="alert">{error}</Note> : key ? <SetupKey setup={key} label={'Taxpolis · ' + person.full_name} /> : <div className="skel" style={{ height: 120 }} />}
      {!error && <Field label="Then enter the 6-digit code your app shows for them"><input className="inp mono" name="code" inputMode="numeric" maxLength={7} autoComplete="off" placeholder="123456" /></Field>}
    </Modal>
  )
}
