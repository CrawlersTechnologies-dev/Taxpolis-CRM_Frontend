import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { Avatar, Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'

const STATUS_PILL = { active: ['Active', 'green'], invited: ['Invite sent', 'amber'], deactivated: ['Deactivated', 'red'] }
const SIGN_IN_PILL = { google: ['Google + email code', 'green'] }

const later = what => () => toast(`${what} is on the “later upgrades” list.`, 'info')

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
  const [lead, setLead] = useState(null) // the person we are making (or un-making) a team lead

  const load = useCallback(() => {
    apiGet('/api/staff').then(setData, setError)
    apiGet('/api/admin/security').then(setPolicy, () => {})
  }, [])
  useEffect(() => { load() }, [load])
  const flip = async on => {
    try { setPolicy(await apiPut('/api/admin/security', { require_totp: on })); toast(on ? 'Everyone must now use the authenticator app at their next sign-in' : 'The authenticator app is optional again', 'shield') } catch (e) { toast(e.message) }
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
              <div className="muted" style={{ fontSize: 12.5 }}>{policy.enrolled} of {policy.staff} active staff have set it up. When this is on, anyone without it sets it up at their next sign-in, after Google and the emailed code.</div>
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
                        <span className="muted" style={{ fontSize: 12 }}>{p.email}</span>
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
                          {p.authenticator && <button className="btn xs" onClick={() => setResetting(p)}>Reset authenticator</button>}
                          <button className="btn xs" onClick={later('Editing staff')}>Edit</button>
                          {p.status !== 'deactivated' && <button className="btn xs ghost" onClick={later('Deactivating staff')}>Deactivate</button>}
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
      {resetting && (
        <Modal title={'Reset authenticator · ' + resetting.full_name} submit="Reset" danger onClose={() => setResetting(null)} onSubmit={async () => {
          await apiPost(`/api/staff/${resetting.id}/reset-totp`, {})
          toast(resetting.full_name + ' can set up a new authenticator at their next sign-in', 'shield')
          load()
        }}>
          <div className="fg2" style={{ fontSize: 13 }}>Use this when {resetting.full_name} has lost their phone. Their authenticator app and recovery codes are removed. {policy?.require_totp ? 'They will be asked to set it up again at their next sign-in.' : 'They can set it up again from the Security menu.'} This is recorded in the audit log.</div>
        </Modal>
      )}
      {adding && <AddStaff roles={data.roles} onClose={() => setAdding(false)} onAdded={p => {
        toast(`${p.full_name} added · they can sign in with Google now`)
        load()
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
          {roles.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
        </select>
      </Field>
      <Note icon="shield">
        They sign in with <b>Google</b> using this email, then enter the 6-digit code we email them.
        There’s no password to share. Their account shows <b>Invite sent</b> until their first sign-in.
      </Note>
    </Modal>
  )
}
