import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, FilterBar, Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Pill, toast } from '../ui'

export const LT_TONE = { Draft: '', Sent: 'blue', Viewed: 'amber', Accepted: 'green', Signed: 'green', Acknowledged: 'green', Declined: 'red', Expired: 'red' }
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const dateInput = t => new Date(t).toISOString().slice(0, 10)
const DAY = 86400000

// Create a letter. `meta` has the employees and designations; `init` pre-fills (an appraisal from the Appraisals screen, for example).
export function LetterForm({ meta, init = {}, onClose, onDone }) {
  const [kind, setKind] = useState(init.kind || 'warning')
  const emp = kind !== 'offer'
  return (
    <Modal title="New letter" submit="Create letter" onClose={onClose} onSubmit={async v => {
      const body = { kind, send: !!v.send }
      if (kind === 'offer') {
        if (!v.cn.trim() || !/\S+@\S+\.\S+/.test(v.ce)) return 'Add the candidate’s name and a valid email.'
        if (!(+v.ctc > 0)) return 'Enter the monthly gross salary.'
        Object.assign(body, { cand_name: v.cn.trim(), cand_email: v.ce.trim(), cand_designation: v.cd, gross: +v.ctc, join_on: v.jd })
      } else {
        body.emp_id = v.emp
        if (kind === 'warning' || kind === 'showcause') { if (v.rs.trim().length < 10) return 'Describe the reason in a sentence or two.'; body.reason = v.rs.trim(); if (kind === 'warning') body.level = v.lv }
        if (kind === 'appraisal') { if (!(+v.inc >= 0)) return 'Enter the increment %.'; Object.assign(body, { increment: +v.inc, effective: v.eff, note: v.an.trim() }) }
        if (kind === 'relieving') body.last_day = v.ld
      }
      const l = await apiPost('/api/hr/letters', body)
      toast(`${l.label} ${v.send ? 'sent to ' : 'saved for '}${l.to}`, 'file')
      onDone(l)
    }}>
      <div className="kv2">
        <Field label="Letter type"><select className="inp" value={kind} onChange={e => setKind(e.target.value)}>
          {[['offer', 'Offer letter'], ['appointment', 'Appointment letter'], ['warning', 'Warning letter'], ['appraisal', 'Appraisal & increment letter'], ['showcause', 'Show-cause notice'], ['relieving', 'Relieving & experience letter']].map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        {emp && <Field label="Employee"><select className="inp" name="emp" defaultValue={init.emp_id}>{meta.employees.map(e => <option key={e.id} value={e.id}>{e.name} · {e.designation}</option>)}</select></Field>}
      </div>
      {kind === 'offer' && <>
        <div className="kv2"><Field label="Candidate name *"><input className="inp" name="cn" /></Field><Field label="Candidate email *"><input className="inp" name="ce" type="email" /></Field></div>
        <div className="kv2"><Field label="Designation"><select className="inp" name="cd">{meta.designations.map(d => <option key={d}>{d}</option>)}</select></Field><Field label="Monthly gross (₹) *"><input className="inp num" name="ctc" type="number" min="0" placeholder="e.g. 28000" /></Field></div>
        <Field label="Joining date *"><input className="inp" type="date" name="jd" defaultValue={dateInput(Date.now() + 14 * DAY)} /></Field>
      </>}
      {(kind === 'warning' || kind === 'showcause') && <>
        {kind === 'warning' && <Field label="Level"><select className="inp" name="lv" defaultValue="First">{['First', 'Second', 'Final'].map(o => <option key={o}>{o}</option>)}</select></Field>}
        <Field label="Reason *"><textarea className="inp" name="rs" style={{ minHeight: 90 }} placeholder="What happened, when, and which policy it breaks" /></Field>
      </>}
      {kind === 'appraisal' && <>
        <div className="kv2"><Field label="Increment %"><input className="inp num" name="inc" type="number" min="0" max="100" defaultValue={init.increment ?? 8} /></Field><Field label="Effective from"><input className="inp" type="date" name="eff" defaultValue={dateInput(Date.now())} /></Field></div>
        <Field label="Message"><input className="inp" name="an" placeholder="Optional note to the employee" /></Field>
        <div className="muted" style={{ fontSize: 12 }}>Sending this letter changes the employee’s monthly gross.</div>
      </>}
      {kind === 'relieving' && <Field label="Last working day"><input className="inp" type="date" name="ld" defaultValue={dateInput(Date.now())} /></Field>}
      <label className="cb"><input type="checkbox" className="chk" name="send" defaultChecked /> Send now ({kind === 'offer' ? 'email to the candidate' : 'email + the employee’s My HR page'})</label>
    </Modal>
  )
}

// A letter on screen, with the buttons HR or the recipient can use.
export function LetterModal({ pk, onClose, onChanged }) {
  const [l, setL] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/hr/letters/' + pk).then(setL, setError) }, [pk])
  const act = async (path, body, msg) => { try { const r = await apiPost(`/api/hr/letters/${pk}/${path}`, body || {}); setL(r); toast(msg, 'check'); onChanged?.() } catch (e) { toast(e.message, 'alert') } }
  if (error) return <Modal title="Letter" submit="Close" onClose={onClose} onSubmit={() => {}}><Empty title="Couldn’t open the letter">{error.message}</Empty></Modal>
  if (!l) return <Modal title="Letter" submit="Close" onClose={onClose} onSubmit={() => {}}><div className="skel" style={{ height: 200 }} /></Modal>
  const open = ['Sent', 'Viewed'].includes(l.status)
  const sign = l.mine && open
  const submit = sign ? (l.needs_signature ? 'Accept & sign' : 'I acknowledge') : l.is_manager && l.status === 'Draft' ? 'Send letter' : null
  return (
    <Modal title={`${l.label} · ${l.to}`} wide submit={submit} onClose={onClose}
      onSubmit={() => (sign ? act('sign', null, l.needs_signature ? 'Signed' : 'Acknowledged') : act('send', null, 'Letter sent'))}>
      <div className="hr-letter">
        <div className="lh"><div><b>Taxpolis</b></div><small>Taxpolis · Hubballi, Karnataka 580020<br />{l.id}<br />{fdate(l.date)}</small></div>
        <p style={{ fontFamily: 'system-ui,sans-serif', fontWeight: 700, fontSize: 14 }}>{l.label}</p>
        {l.paragraphs.map((p, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{p}</p>)}
        <div className="sig">For Taxpolis<br /><br /><b>{l.by}</b><br />HR Manager</div>
        {l.signed_at && l.status !== 'Declined' && <div className="sig" style={{ marginTop: 18, paddingTop: 12, borderTop: '1px dashed #c9d3df' }}><b>{l.status === 'Acknowledged' ? 'Acknowledged' : 'Accepted and signed'}</b> by {l.to} · {fdt(l.signed_at)}</div>}
      </div>
      <div className="row sb" style={{ marginTop: 10 }}>
        <span className="muted" style={{ fontSize: 12 }}>{[l.sent_at ? 'Sent ' + fdt(l.sent_at) : 'Draft', l.viewed_at ? 'opened ' + fdt(l.viewed_at) : 'not opened yet'].join(' · ')}</span>
        <Pill tone={LT_TONE[l.status]}>{l.status}</Pill>
      </div>
      {l.is_manager && l.candidate && open && (
        <div className="btns" style={{ marginTop: 10 }}>
          <button type="button" className="btn sm" onClick={() => act('offer', { action: 'accepted' }, 'Marked accepted')}>Mark accepted</button>
          <button type="button" className="btn sm ghost" onClick={() => act('offer', { action: 'declined' }, 'Marked declined')}>Mark declined</button>
          <button type="button" className="btn sm ghost" onClick={() => act('offer', { action: 'resend' }, 'Offer sent again · valid 7 more days')}>Resend</button>
        </div>
      )}
    </Modal>
  )
}

// Letters: offer, appointment, warning, appraisal and relieving letters, and who opened or signed them.
export default function Letters({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [f, setF] = useState('all')
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/letters').then(setD, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load letters">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const k = d.kpis
  const rows = d.rows.filter(l => f === 'all' || l.kind === f)
  const chips = [['all', 'All', d.rows.length], ...Object.entries(d.types).map(([key, v]) => [key, v.replace(' letter', '').replace(' & increment', ''), d.rows.filter(x => x.kind === key).length])]

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ new: { kind: f !== 'all' ? f : 'offer' } })}><Icon name="plus" />New letter</button>)}
      <Kpis items={[{ l: 'Offers out', v: k.offers_out, d: `${k.accepted} accepted · ${k.declined} declined` }, { l: 'Waiting for signature', v: k.waiting_signature },
        { l: 'Not acknowledged', v: k.not_acknowledged, d: 'warnings and appraisals' }, { l: 'Warning letters', v: k.warnings }]} />
      <FilterBar value={f} onValue={setF} chips={chips} />
      <DataTable rows={rows.map(l => ({ ...l, rowId: l.pk }))} empty="No letters" onRow={l => setDialog({ view: l.pk })} cols={[
        { h: 'Letter', cell: l => <><span className="mono muted" style={{ fontSize: 11.5 }}>{l.id}</span><div className="b" style={{ fontSize: 13 }}>{l.label}{l.level ? ' · ' + l.level : ''}</div></> },
        { h: 'To', cell: l => <><span className="nm">{l.to}</span><div className="muted" style={{ fontSize: 11.5 }}>{l.to_detail}</div></> },
        { h: 'Sent', cell: l => (l.sent_at ? fdate(l.sent_at) : <span className="muted">Draft</span>) },
        { h: 'Opened', cell: l => (l.viewed_at ? <span className="ok">{fdate(l.viewed_at)}</span> : <span className="muted">{l.candidate ? '—' : 'Not yet'}</span>) },
        { h: 'Status', cell: l => <><Pill tone={LT_TONE[l.status]}>{l.status}</Pill>{l.signed_at && l.status !== 'Declined' && <div className="muted" style={{ fontSize: 11 }}>{fdate(l.signed_at)}</div>}</> },
      ]} />
      {dialog?.new && <LetterForm meta={d} init={dialog.new} onClose={() => setDialog(null)} onDone={l => { load(); setDialog({ view: l.pk }) }} />}
      {dialog?.view && <LetterModal pk={dialog.view} onClose={() => setDialog(null)} onChanged={load} />}
    </>
  )
}
