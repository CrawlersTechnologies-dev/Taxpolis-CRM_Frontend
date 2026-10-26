import { useDemo } from '../demo/store'
import { WARNING_CATEGORIES, agentStats, commsOf, leadWatch, slaItems, teamOf } from '../demo/compliance'
import { actor, staffName } from '../demo/cases'
import { Field, Icon, Modal, toast } from '../ui'

export const CH_ICON = { Email: 'mail', WhatsApp: 'wa', SMS: 'sms', Call: 'phone', Ticket: 'brief', Portal: 'user', 'Team chat': 'grid', 'WhatsApp inbox': 'wa' }
export const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
export const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

export const RiskPill = ({ n }) => <span className={'cm-risk ' + (n >= 50 ? 'hi' : n >= 20 ? 'md' : 'lo')} title="Risk score">{n}</span>

// Everything the Compliance screens compute from the shared lists, plus the actions they take.
export function useCompliance(me) {
  const [leads] = useDemo('leads')
  const [threads] = useDemo('threads')
  const [chats] = useDemo('waChats')
  const [tickets] = useDemo('tickets')
  const [tchat] = useDemo('tchat')
  const [cases] = useDemo('cases')
  const [rules, setRules] = useDemo('cmpRules')
  const [review, setReview] = useDemo('cmpReview')
  const [warnings, setWarnings] = useDemo('warnings')
  const [logins, setLogins] = useDemo('logins')
  const [audit, setAudit] = useDemo('audit')
  const [incidents, setIncidents] = useDemo('incidents')
  const comms = commsOf({ leads, threads, chats, tickets, tchat, cases, rules, review })
  const lw = leadWatch(leads)
  const sla = slaItems({ leads, threads, chats, tickets, cases })
  const agents = agentStats({ comms, lw, sla, warnings, logins })
  const by = actor(me)

  const logAudit = (ev, rec, res = 'ok') => setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: by, ev, rec, res, ip: '103.211.18.40' }, ...a])
  const issueWarning = (uid, o) => {
    const w = { id: 'W-' + (100 + warnings.length + 1), uid, sev: o.sev, cat: o.cat, reason: o.reason, ref: o.ref || null, by, t: Date.now(), ack: null, reply: '' }
    setWarnings(l => [w, ...l])
    if (o.ref?.key && o.sev !== 'Notice') setReview(r => ({ ...r, [o.ref.key]: { st: 'violation', by, t: Date.now(), note: o.reason, warn: w.id } }))
    logAudit(`Compliance ${o.sev.toLowerCase()} issued`, `${staffName(uid)} · ${o.cat}`, 'alert')
    const n90 = warnings.filter(x => x.uid === uid && x.sev !== 'Notice' && x.t > Date.now() - 90 * 86400000).length + (o.sev === 'Notice' ? 0 : 1)
    toast(`${o.sev === 'Notice' ? 'Notice' : o.sev} sent to ${staffName(uid)}${n90 >= 3 ? ' · Owner and HR alerted (3 warnings in 90 days)' : ''}`, 'shield')
  }
  const mark = (key, st, note) => setReview(r => ({ ...r, [key]: { st, by, t: Date.now(), note } }))
  return { leads, cases, comms, lw, sla, agents, rules, setRules, review, warnings, logins, setLogins, audit, setAudit, incidents, setIncidents, by, logAudit, issueWarning, mark }
}

// The "Issue a warning" / "Notify agent" form (shared by several Compliance screens).
export function WarnModal({ uid, sev = 'Warning', cat = 'Risky language', reason = '', refInfo, staff, onClose, onIssue }) {
  const notice = sev === 'Notice'
  return (
    <Modal title={notice ? 'Notify team member' : 'Issue a warning'} submit={notice ? 'Send notice' : 'Issue warning'} danger={!notice} onClose={onClose} onSubmit={v => {
      const r = v.reason.trim()
      if (r.length < 8) return 'Write what happened and what you expect.'
      onIssue(uid || v.uid, { sev: v.sev, cat: v.cat, reason: r, ref: refInfo })
    }}>
      {refInfo && <div className="note" style={{ marginBottom: 4 }}><Icon name="link" /><div><b>About:</b> {refInfo.label}</div></div>}
      <div className="kv2">
        <Field label="Team member"><select className="inp" name="uid" defaultValue={uid} disabled={!!uid}>{staff.map(u => <option key={u} value={u}>{staffName(u)} · {teamOf(u)}</option>)}</select></Field>
        <Field label="Type"><select className="inp" name="sev" defaultValue={sev}><option value="Notice">Notice · inform only</option><option value="Warning">Warning</option><option value="Final warning">Final warning</option></select></Field>
      </div>
      <Field label="Category"><select className="inp" name="cat" defaultValue={cat}>{WARNING_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Message to the team member *"><textarea className="inp" name="reason" style={{ minHeight: 100 }} defaultValue={reason} /></Field>
      <div className="muted" style={{ fontSize: 12 }}>They see this on their home page and must acknowledge it. Three warnings in 90 days alert the Owner and HR.</div>
    </Modal>
  )
}
