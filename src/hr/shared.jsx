import { useState } from 'react'
import { useDemo } from '../demo/store'
import { DAY } from '../demo/people'
import { actor, staffName } from '../demo/cases'
import {
  DESIGNATIONS, LT, advDue, advRecovered, advState, brkMonth, curM, fD, inr, letterDesig, mLbl, mShift, needsSign, slipCalc, slipStatus,
} from '../demo/hr'
import { Field, Icon, Modal, Pill, ago, toast } from '../ui'

export const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
export const dateInput = t => new Date(t).toISOString().slice(0, 10)

// Everything the HR screens read from the shared lists, plus the actions they take.
export function useHr(me) {
  const [emps, setEmps] = useDemo('hrEmps')
  const [attLog] = useDemo('hrAtt')
  const [live, setLive] = useDemo('hrLive')
  const [policy, setPolicy] = useDemo('hrPolicy')
  const [advances, setAdvances] = useDemo('hrAdv')
  const [slips, setSlips] = useDemo('hrSlips')
  const [letters, setLetters] = useDemo('hrLetters')
  const [appr, setAppr] = useDemo('hrAppr')
  const [leaves, setLeaves] = useDemo('hrLeaves')
  const [, setAudit] = useDemo('audit')
  const by = actor(me)
  const ctx = { emps, attLog, live, policy, advances, slips }
  const staff = Object.keys(emps)
  const name = u => emps[u]?.name || staffName(u)
  const audit = (ev, rec) => setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: by, ev, rec, res: 'ok', ip: '103.211.18.40' }, ...a])

  const sendSlip = (u, m) => {
    const c = slipCalc(ctx, u, m)
    setSlips(s => ({ ...s, [m]: { ...(s[m] || {}), [u]: { ...(s[m]?.[u] || {}), lop: c.lop, brkOver: c.brkOver, adv: c.adv, status: 'sent', genAt: s[m]?.[u]?.genAt || Date.now(), sentAt: Date.now(), viewedAt: null } } }))
    audit('Payslip sent', `${name(u)} · ${mLbl(m)}`)
  }
  const sendLetter = l => {
    setLetters(list => list.map(x => (x.id === l.id ? { ...x, status: 'Sent', sentAt: Date.now(), expires: x.type === 'offer' && !x.expires ? Date.now() + 7 * DAY : x.expires } : x)))
    if (l.type === 'appraisal' && l.uid) {
      setEmps(e => ({ ...e, [l.uid]: { ...e[l.uid], ctc: l.newCtc } }))
      setAppr(a => ({ ...a, items: { ...a.items, [l.uid]: { ...a.items[l.uid], status: 'Letter sent' } } }))
    }
    audit(`${LT[l.type]} sent`, `${l.uid ? name(l.uid) : l.cand.name} · ${l.id}`)
  }
  return {
    role: me.role, ctx, emps, setEmps, live, setLive, policy, setPolicy, advances, setAdvances, slips, letters, setLetters, appr, setAppr, leaves, setLeaves, staff, name, by, audit, sendSlip, sendLetter,
    brk: u => brkMonth(ctx, u), calc: (u, m) => slipCalc(ctx, u, m), slipSt: (u, m) => slipStatus(slips, u, m), recovered: a => advRecovered(slips, a), advSt: a => advState(slips, a),
    due: (u, m) => advDue(advances, u, m),
  }
}

/* ---------- employee form ---------- */
export function EmpModal({ hr, uid, onClose, onSaved }) {
  const e = uid ? hr.emps[uid] : {}
  return (
    <Modal title={uid ? 'Edit ' + hr.name(uid) : 'Add employee'} submit={uid ? 'Save' : 'Add employee'} onClose={onClose} onSubmit={v => {
      if (!v.n.trim() || !/\S+@\S+/.test(v.em)) return 'Add the name and work email.'
      if (!(+v.ctc > 0)) return 'Enter the monthly gross.'
      const id = uid || 'e' + Date.now().toString(36)
      hr.setEmps(all => ({
        ...all, [id]: {
          ...(all[id] || { empId: 'TP-E' + (101 + Object.keys(all).length), pan: 'PENDING', bank: '—' }), name: v.n.trim(), email: v.em.trim(),
          desig: v.d || 'Executive', ctc: +v.ctc, join: new Date(v.j).getTime(), status: v.st, bank: v.bk.trim() || all[id]?.bank || '—',
        },
      }))
      hr.audit(uid ? 'Employee updated' : 'Employee added', v.n.trim())
      toast(uid ? 'Saved' : 'Employee added · send the appointment letter next', 'user')
      onSaved?.(id)
    }}>
      <div className="kv2">
        <Field label="Full name *"><input className="inp" name="n" defaultValue={e.name || (uid ? hr.name(uid) : '')} /></Field>
        <Field label="Work email *"><input className="inp" name="em" type="email" defaultValue={e.email || ''} placeholder="name@taxpolis.com" /></Field>
      </div>
      <div className="kv2">
        <Field label="Designation"><select className="inp" name="d" defaultValue={e.desig || DESIGNATIONS[0]}>{DESIGNATIONS.map(d => <option key={d}>{d}</option>)}</select></Field>
        <Field label="Monthly gross (₹) *"><input className="inp num" type="number" name="ctc" defaultValue={e.ctc || ''} /></Field>
      </div>
      <div className="kv2">
        <Field label="Joining date"><input className="inp" type="date" name="j" defaultValue={dateInput(e.join || Date.now())} /></Field>
        <Field label="Status"><select className="inp" name="st" defaultValue={e.status || 'Probation'}>{['Active', 'Probation', 'Notice period'].map(s => <option key={s}>{s}</option>)}</select></Field>
      </div>
      <Field label="Bank"><input className="inp" name="bk" defaultValue={e.bank || ''} placeholder="e.g. HDFC ····1234" /></Field>
    </Modal>
  )
}

/* ---------- letters ---------- */
function letterBody(l, hr) {
  const n = l.uid ? hr.name(l.uid) : l.cand.name, f = n.split(' ')[0]
  const e = l.uid ? hr.emps[l.uid] : null
  if (l.type === 'offer') return `Dear ${n},\n\nWe are pleased to offer you the position of ${letterDesig(l, hr.emps)} at Taxpolis. Your monthly gross salary will be ${inr(l.ctc)} (annual CTC ${inr(l.ctc * 12)}), with a probation period of 3 months.\n\nYour date of joining will be ${fD(l.joinOn)}. Please report to our Hubballi office at your shift start time with your original ID proofs and education certificates.\n\nPlease accept this offer by signing it before ${fD(l.expires || Date.now() + 7 * DAY)}, after which it expires.\n\nWe look forward to welcoming you to the team.`
  if (l.type === 'appointment') return `Dear ${n},\n\nFurther to your acceptance of our offer, we are pleased to confirm your appointment as ${e.desig} with effect from ${fD(e.join)}, employee ID ${e.empId}.\n\nYour monthly gross salary is ${inr(e.ctc)}. You will follow the shift timings, attendance, break and conduct policies of the company, including the client communication and data privacy policy.\n\nPlease sign this letter to confirm your acceptance of these terms.`
  if (l.type === 'warning') return `Dear ${f},\n\nSubject: ${l.level} warning\n\nThis letter is a formal ${l.level.toLowerCase()} warning regarding the following:\n\n${l.reason}\n\nThis conduct is against company policy. You are expected to correct it immediately. ${l.level === 'Final' ? 'Any further violation will lead to termination of your employment without further notice.' : 'Further violations may lead to stricter disciplinary action, including a final warning or termination.'}\n\nPlease acknowledge that you have received and understood this letter.`
  if (l.type === 'appraisal') return `Dear ${f},\n\nWe are happy to share the outcome of the ${hr.appr.cycle}. In recognition of your performance, your monthly gross salary is revised by ${l.inc}% from ${inr(Math.round(l.newCtc / (1 + l.inc / 100)))} to ${inr(l.newCtc)}, effective ${fD(l.eff)}.\n\n${l.note || 'Thank you for your contribution. We look forward to another great year together.'}\n\nPlease acknowledge this letter.`
  if (l.type === 'showcause') return `Dear ${f},\n\nIt has been observed that: ${l.reason}\n\nYou are required to explain in writing within 48 hours why disciplinary action should not be taken against you. If no reply is received, the company will proceed based on the facts available.`
  return `To whom it may concern,\n\nThis is to certify that ${n} worked with Taxpolis as ${e.desig} from ${fD(e.join)} to ${fD(l.lastDay || Date.now())}.\n\nDuring this period we found ${f} sincere and hardworking. ${f} has been relieved of all duties and we wish them the best in their future endeavours.`
}

// A letter on screen, with the buttons the HR manager (or the recipient) can use.
export function LetterModal({ hr, letter, mine, onClose }) {
  const l = hr.letters.find(x => x.id === letter.id) || letter
  const canManage = ['hr', 'owner'].includes(hr.role)
  const update = p => hr.setLetters(list => list.map(x => (x.id === l.id ? { ...x, ...p } : x)))
  const sign = mine && !l.signedAt
  const act = () => {
    if (mine) { update({ signedAt: Date.now(), status: needsSign(l) ? 'Signed' : 'Acknowledged' }); toast(needsSign(l) ? 'Signed' : 'Acknowledged', 'check') }
    else { hr.sendLetter(l); toast(`${LT[l.type]} sent to ${l.uid ? hr.name(l.uid) : l.cand.name}`, 'send') }
  }
  const submit = sign ? (needsSign(l) ? 'Accept & sign' : 'I acknowledge') : canManage && l.status === 'Draft' ? 'Send letter' : null
  return (
    <Modal title={`${LT[l.type]} · ${l.uid ? hr.name(l.uid) : l.cand.name}`} wide submit={submit} onClose={onClose} onSubmit={act}>
      <div className="hr-letter">
        <div className="lh"><div><b>Taxpolis</b></div><small>Taxpolis · Hubballi, Karnataka 580020<br />hr@taxpolis.com · {l.id}<br />{fD(l.sentAt || l.created)}</small></div>
        <p style={{ fontFamily: 'system-ui,sans-serif', fontWeight: 700, fontSize: 14 }}>{LT[l.type]}</p>
        {(l.body || letterBody(l, hr)).split(/\n\n+/).map((p, i) => <p key={i}>{p}</p>)}
        <div className="sig">For Taxpolis<br /><br /><b>{staffName(l.by)}</b><br />HR Manager</div>
        {l.signedAt && l.status !== 'Declined' && <div className="sig" style={{ marginTop: 18, paddingTop: 12, borderTop: '1px dashed #c9d3df' }}><b>{l.status === 'Acknowledged' ? 'Acknowledged' : 'Accepted and signed'}</b> by {l.uid ? hr.name(l.uid) : l.cand.name} · {fdt(l.signedAt)}</div>}
      </div>
      <div className="row sb" style={{ marginTop: 10 }}>
        <span className="muted" style={{ fontSize: 12 }}>{[l.sentAt ? 'Sent ' + fdt(l.sentAt) : 'Draft', l.viewedAt ? 'opened ' + ago(l.viewedAt) : 'not opened yet'].join(' · ')}</span>
        <Pill tone={{ Draft: '', Sent: 'blue', Viewed: 'amber', Accepted: 'green', Signed: 'green', Acknowledged: 'green', Declined: 'red', Expired: 'red' }[l.status]}>{l.status}</Pill>
      </div>
      {canManage && l.cand && ['Sent', 'Viewed'].includes(l.status) && (
        <div className="btns" style={{ marginTop: 10 }}>
          <button type="button" className="btn sm" onClick={() => { update({ status: 'Accepted', signedAt: Date.now() }); toast('Marked accepted'); onClose() }}>Mark accepted</button>
          <button type="button" className="btn sm ghost" onClick={() => { update({ status: 'Declined', signedAt: Date.now() }); toast('Marked declined'); onClose() }}>Mark declined</button>
          <button type="button" className="btn sm ghost" onClick={() => { update({ status: 'Sent', sentAt: Date.now(), expires: Date.now() + 7 * DAY }); toast('Offer resent · valid 7 more days'); onClose() }}>Resend</button>
        </div>
      )}
    </Modal>
  )
}

export function NewLetterModal({ hr, init = {}, onClose, onCreated }) {
  const [type, setType] = useState(init.type || 'warning')
  const emp = type !== 'offer'
  return (
    <Modal title="New letter" submit="Create letter" onClose={onClose} onSubmit={v => {
      const l = { id: 'HRL-' + String(hr.letters.length + 1).padStart(3, '0'), type, by: hr.by, created: Date.now(), status: 'Draft' }
      if (type === 'offer') {
        if (!v.cn.trim() || !/\S+@\S+\.\S+/.test(v.ce)) return 'Add the candidate’s name and a valid email.'
        if (!(+v.ctc > 0)) return 'Enter the monthly gross salary.'
        Object.assign(l, { cand: { name: v.cn.trim(), email: v.ce.trim(), desig: v.cd }, ctc: +v.ctc, joinOn: new Date(v.jd).getTime() })
      } else {
        l.uid = v.uid
        if (type === 'warning' || type === 'showcause') {
          if (v.rs.trim().length < 10) return 'Describe the reason in a sentence or two.'
          Object.assign(l, { reason: v.rs.trim(), level: v.lv })
        }
        if (type === 'appraisal') {
          const inc = +v.inc
          if (!(inc >= 0)) return 'Enter the increment %.'
          Object.assign(l, { inc, newCtc: Math.round(hr.emps[v.uid].ctc * (1 + inc / 100) / 100) * 100, eff: new Date(v.eff).getTime(), note: v.an.trim() })
        }
        if (type === 'relieving') l.lastDay = new Date(v.ld).getTime()
      }
      if (v.send) { l.status = 'Sent'; l.sentAt = Date.now(); if (type === 'offer') l.expires = Date.now() + 7 * DAY }
      hr.setLetters(list => [l, ...list])
      if (v.send && l.type === 'appraisal') hr.sendLetter(l)
      toast(`${LT[type]} ${v.send ? 'sent to ' : 'saved for '}${l.uid ? hr.name(l.uid) : l.cand.name}`, 'file')
      onCreated?.(l)
    }}>
      <div className="kv2">
        <Field label="Letter type"><select className="inp" value={type} onChange={e => setType(e.target.value)}>{Object.entries(LT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {emp && <Field label="Employee"><select className="inp" name="uid" defaultValue={init.uid}>{hr.staff.map(u => <option key={u} value={u}>{hr.name(u)} · {hr.emps[u].desig}</option>)}</select></Field>}
      </div>
      {type === 'offer' && <>
        <div className="kv2"><Field label="Candidate name *"><input className="inp" name="cn" /></Field><Field label="Candidate email *"><input className="inp" name="ce" type="email" /></Field></div>
        <div className="kv2"><Field label="Designation"><select className="inp" name="cd">{DESIGNATIONS.map(d => <option key={d}>{d}</option>)}</select></Field><Field label="Monthly gross (₹) *"><input className="inp num" name="ctc" type="number" min="0" placeholder="e.g. 28000" /></Field></div>
        <Field label="Joining date *"><input className="inp" type="date" name="jd" defaultValue={dateInput(Date.now() + 14 * DAY)} /></Field>
      </>}
      {(type === 'warning' || type === 'showcause') && <>
        {type === 'warning' && <Field label="Level"><select className="inp" name="lv" defaultValue={init.level || 'First'}>{['First', 'Second', 'Final'].map(o => <option key={o}>{o}</option>)}</select></Field>}
        <Field label="Reason *"><textarea className="inp" name="rs" style={{ minHeight: 90 }} placeholder="What happened, when, and which policy it breaks" /></Field>
      </>}
      {type === 'appraisal' && <>
        <div className="kv2"><Field label="Increment %"><input className="inp num" name="inc" type="number" min="0" max="100" defaultValue={init.inc ?? 8} /></Field><Field label="Effective from"><input className="inp" type="date" name="eff" defaultValue={dateInput(Date.now())} /></Field></div>
        <Field label="Message"><input className="inp" name="an" placeholder="Optional note to the employee" /></Field>
      </>}
      {type === 'relieving' && <Field label="Last working day"><input className="inp" type="date" name="ld" defaultValue={dateInput(Date.now())} /></Field>}
      <label className="cb"><input type="checkbox" className="chk" name="send" defaultChecked /> Send now (email + the employee’s My HR page)</label>
    </Modal>
  )
}

/* ---------- payslip ---------- */
export function SlipView({ hr, u, m }) {
  const c = hr.calc(u, m), e = hr.emps[u]
  return (
    <div className="hr-slip">
      <div className="lh"><div><b>Taxpolis</b><div style={{ fontSize: 11, color: '#5a6b80' }}>Hubballi, Karnataka · payroll@taxpolis.com</div></div>
        <div style={{ textAlign: 'right', fontSize: 12 }}><b style={{ fontSize: 14, color: '#1b2a3d' }}>Payslip</b><br />{mLbl(m, true)}</div></div>
      <div className="g"><div><span>Employee</span> {hr.name(u)}</div><div><span>Employee ID</span> {e.empId}</div><div><span>Designation</span> {e.desig}</div><div><span>PAN</span> {e.pan}</div><div><span>Paid days</span> {c.days} of 30</div><div><span>Bank</span> {e.bank}</div></div>
      <div className="grid g2" style={{ gap: 14 }}>
        <table><thead><tr><th>Earnings</th><th>Amount</th></tr></thead><tbody>
          <tr><td>Basic</td><td>{inr(c.basic)}</td></tr><tr><td>HRA</td><td>{inr(c.hra)}</td></tr><tr><td>Special allowance</td><td>{inr(c.spl)}</td></tr><tr><td><b>Gross</b></td><td><b>{inr(c.g)}</b></td></tr></tbody></table>
        <table><thead><tr><th>Deductions</th><th>Amount</th></tr></thead><tbody>
          <tr><td>Provident fund</td><td>{inr(c.pf)}</td></tr><tr><td>Professional tax</td><td>{inr(c.pt)}</td></tr>
          <tr><td>Loss of pay ({c.lop} day{c.lop === 1 ? '' : 's'})</td><td>{inr(c.lopAmt)}</td></tr>
          {c.brkAmt > 0 && <tr><td>Extra break ({c.brkOver} min)</td><td>{inr(c.brkAmt)}</td></tr>}
          {c.adv > 0 && <tr><td>Salary advance recovery</td><td>{inr(c.adv)}</td></tr>}</tbody></table>
      </div>
      <div className="net"><span>Net pay</span><span>{inr(c.net)}</span></div>
      <div style={{ fontSize: 11, color: '#5a6b80', marginTop: 8 }}>Computer-generated payslip. No signature required.</div>
    </div>
  )
}
export function SlipModal({ hr, u, m, onClose }) {
  const st = hr.slipSt(u, m)
  const canSend = ['hr', 'owner'].includes(hr.role) && st !== 'sent'
  return (
    <Modal title={`Payslip · ${hr.name(u)} · ${mLbl(m)}`} wide submit={canSend ? (st === 'none' ? 'Generate & send' : 'Send payslip') : null} onClose={onClose} onSubmit={() => { hr.sendSlip(u, m); toast('Payslip sent to ' + hr.name(u), 'send') }}>
      <SlipView hr={hr} u={u} m={m} />
    </Modal>
  )
}

/* ---------- advances ---------- */
export function AdvModal({ hr, self, onClose }) {
  return (
    <Modal title={self ? 'Request salary advance' : 'Record salary advance'} submit={self ? 'Send request' : 'Approve & record'} onClose={onClose} onSubmit={v => {
      const amt = +v.amt, u = self ? hr.by : v.uid
      if (!(amt >= 500)) return 'Enter an amount of at least ₹500.'
      if (amt > hr.emps[u].ctc * 2) return 'An advance can be at most 2 months’ salary (' + inr(hr.emps[u].ctc * 2) + ').'
      if (!v.rs.trim()) return 'Add a reason.'
      const a = { id: 'ADV-' + (hr.advances.length + 1), uid: u, amt, reason: v.rs.trim(), reqAt: Date.now(), status: self ? 'Requested' : 'Approved', inst: +v.inst, start: mShift(curM(), 1) }
      if (!self) Object.assign(a, { decAt: Date.now(), paidAt: Date.now(), by: hr.by })
      hr.setAdvances(l => [a, ...l])
      hr.audit('Salary advance ' + (self ? 'requested' : 'approved'), `${hr.name(u)} · ${inr(amt)}`)
      toast(self ? 'Request sent to HR' : 'Advance recorded', 'check')
    }}>
      {!self && <Field label="Employee"><select className="inp" name="uid">{hr.staff.map(u => <option key={u} value={u}>{hr.name(u)}</option>)}</select></Field>}
      <div className="kv2">
        <Field label="Amount (₹) *"><input className="inp num" type="number" name="amt" min="500" step="500" placeholder="e.g. 10000" /></Field>
        <Field label="Recover over"><select className="inp" name="inst" defaultValue="2">{[1, 2, 3, 4, 6].map(n => <option key={n} value={n}>{n} month{n > 1 ? 's' : ''}</option>)}</select></Field>
      </div>
      <Field label="Reason *"><input className="inp" name="rs" placeholder="e.g. Medical expense" /></Field>
      <div className="muted" style={{ fontSize: 12 }}>{self ? 'HR reviews your request. Approved advances are deducted from your salary in equal parts, starting next month.' : 'Deducted from salary in equal parts, starting next month.'}</div>
    </Modal>
  )
}

export const StarsRow = ({ n }) => (n ? '★'.repeat(n) : <span className="muted">—</span>)
export const Ico = Icon
