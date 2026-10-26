import { useState } from 'react'
import { teamOf } from '../demo/compliance'
import { staffName } from '../demo/cases'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Field, Modal, Pill, toast } from '../ui'
import { fdt, useCompliance } from './shared'

const FILTERS = [['sus', 'Suspicious'], ['fail', 'Failed'], ['rev', 'Reviewed'], ['all', 'All sign-ins']]
const ist = t => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }).format(new Date(t))

// Sign-in monitor (demo data): every staff sign-in with place and device, and what looks odd.
export default function SignInMonitor({ head, me }) {
  const c = useCompliance(me)
  const [f, setF] = useState('sus')
  const [esc, setEsc] = useState(null)
  const L = c.logins
  const test = { sus: x => x.flags.length && x.ok && !x.rev, fail: x => !x.ok, rev: x => !!x.rev, all: () => true }
  const review = (id, rev) => c.setLogins(list => list.map(x => (x.id === id ? { ...x, rev } : x)))

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Sign-ins (7 days)', v: L.filter(x => x.ok && x.t > Date.now() - 7 * 86400000).length }, { l: 'Failed attempts', v: L.filter(test.fail).length },
        { l: 'Suspicious · to review', v: L.filter(test.sus).length }, { l: 'Team members', v: new Set(L.map(x => x.uid)).size }]} />
      <FilterBar value={f} onValue={setF} chips={FILTERS.map(([k, l]) => [k, l, L.filter(test[k]).length])} />
      <DataTable rows={L.filter(test[f]).slice(0, 100)} empty="Nothing here" cols={[
        { h: 'When', cell: x => <>{fdt(x.t)}<div className="muted" style={{ fontSize: 11.5 }}>{ist(x.t)} IST</div></> },
        { h: 'Team member', cell: x => <><span className="nm">{staffName(x.uid)}</span><div className="muted" style={{ fontSize: 11.5 }}>{teamOf(x.uid)}</div></> },
        { h: 'Result', cell: x => <Pill tone={x.ok ? 'green' : 'red'}>{x.ok ? 'Success' : 'Failed'}</Pill> },
        { h: 'Location · IP', cell: x => <>{x.loc}<div className="mono muted" style={{ fontSize: 11.5 }}>{x.ip}</div></> },
        { h: 'Device', cell: x => x.device },
        { h: 'Flags', cell: x => (x.flags.length ? x.flags.map(t => <span key={t} className="cm-sev High" style={{ display: 'inline-block', margin: '1px 2px' }}>{t}</span>) : <span className="muted">—</span>) },
        { h: '', r: true, cell: x => (x.flags.length && x.ok ? (x.rev
          ? <span className="muted" style={{ fontSize: 11.5 }}>{x.rev.res} · {staffName(x.rev.by)}</span>
          : <span className="btns" style={{ justifyContent: 'flex-end' }}>
            <button className="btn xs" onClick={() => { review(x.id, { res: 'Confirmed with team member', by: c.by, t: Date.now() }); c.logAudit('Suspicious sign-in reviewed', `${staffName(x.uid)} · ${x.loc}`); toast('Marked as reviewed', 'check') }}>OK</button>
            <button className="btn xs dan" onClick={() => setEsc(x)}>Escalate</button>
          </span>) : null) },
      ]} />
      {esc && (
        <Modal title="Escalate sign-in" submit="Escalate" danger onClose={() => setEsc(null)} onSubmit={v => {
          review(esc.id, { res: 'Escalated', by: c.by, t: Date.now() })
          const id = 'INC-' + (31 + c.incidents.length)
          c.setIncidents(l => [{ id, cat: 'Suspicious access · ' + staffName(esc.uid), owner: c.by, opened: Date.now(), status: 'Investigating', notes: v.n.trim() || v.a }, ...l])
          c.logAudit('Suspicious sign-in escalated', `${staffName(esc.uid)} · ${v.a}`, 'alert')
          toast(`Escalated · incident ${id} opened`, 'shield')
        }}>
          <div className="fg2" style={{ fontSize: 13 }}>{staffName(esc.uid)} · {esc.loc} · {esc.device} · {fdt(esc.t)}<br /><span className="bad">{esc.flags.join(', ')}</span></div>
          <Field label="What should happen?"><select className="inp" name="a">{['Ask the Owner to reset the password', 'Ask the Owner to suspend the account', 'Log an incident only'].map(o => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Note"><textarea className="inp" name="n" placeholder="What you found" /></Field>
        </Modal>
      )}
    </>
  )
}
