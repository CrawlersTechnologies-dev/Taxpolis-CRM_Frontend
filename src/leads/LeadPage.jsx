import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPatch, apiPost } from '../api'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import { taxYear } from '../util'
import { AltContactModal } from './AltContact.jsx'
import { LeadFields, altPart, checkLead } from './LeadForm.jsx'
import ReferredBy from '../billing/ReferredBy.jsx'
import { GenerateLinkModal, ReshareLink, ShareLinkModal } from '../cases/DocLink.jsx'
import ProtectedPanel from './ProtectedPanel.jsx'
import ActivityPanel from '../cases/ActivityPanel.jsx'
import RaiseTicket from '../inhouse/RaiseTicket.jsx'
import { CaseTickets } from '../inhouse/InhouseTickets.jsx'
import StatusPicker from './StatusPicker.jsx'
import TakeDetails from './TakeDetails.jsx'
import CallLead from './CallLead.jsx'
import { STATUS_TONE } from './leadUtils'

// "Oct 23, 10:15 AM" (the prototype's fdt()).
const fdt = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// "in 3h" (the prototype's inT()).
function inT(iso) {
  const d = new Date(iso).getTime() - Date.now()
  if (d <= 0) return 'now'
  if (d < 3600e3) return 'in ' + Math.ceil(d / 60e3) + 'm'
  if (d < 86400e3) return 'in ' + Math.round(d / 3600e3) + 'h'
  return 'in ' + Math.round(d / 86400e3) + 'd'
}

const QUICK_REMARKS = ['Client shared documents on WhatsApp', 'Client emailed the documents',
  'Remaining documents coming tomorrow', 'Client prefers WhatsApp']

// One lead (the prototype's "lead" screen): progress steps, next step,
// details with status and agent, remarks, calls & messages, and activity.
export default function LeadPage({ id, head, onGo, onTitle, me }) {
  const [lead, setLead] = useState(null)
  const [meta, setMeta] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null) // 'edit' | 'notify' | 'lead_id' | 'second' | null
  const [raiseMeta, setRaiseMeta] = useState(null)
  const [linkFlow, setLinkFlow] = useState(null) // { generate } | { share: { caseId, link } } | { reshare: caseId }
  const [linkInfo, setLinkInfo] = useState(null) // the live link's state, while documents are being collected

  const load = useCallback(() => apiGet(`/api/leads/${id}`).then(setLead, setError), [id])
  useEffect(() => { load(); apiGet('/api/leads/meta').then(setMeta, () => {}) }, [load])
  useEffect(() => { // any saved change (lead ID, file numbers, a note…) refreshes this page, so it never shows old values
    window.addEventListener('tx:changed', load)
    return () => window.removeEventListener('tx:changed', load)
  }, [load])
  // The breadcrumb shows the lead's name, like the prototype.
  useEffect(() => { if (lead) onTitle?.(lead.name) }, [lead?.name])
  useEffect(() => {
    if (lead?.case?.collecting) apiGet(`/api/cases/${lead.case.id}/doc-link`).then(setLinkInfo, () => setLinkInfo(null))
    else setLinkInfo(null)
  }, [lead?.case?.id, lead?.case?.collecting, linkFlow])

  if (error) {
    return <>{head()}<Empty title={error.status === 404 ? 'Lead not found' : 'Couldn’t open this lead'}
      action={<button className="btn" onClick={() => onGo('leads')}>Back to leads</button>}>
      {error.status === 404 ? 'It may have been removed, or it isn’t assigned to you.' : error.message}</Empty></>
  }
  if (!lead || !meta) return <>{head()}<div className="skel" style={{ height: 320 }} /></>

  const can = lead.can
  const first = lead.name.split(' ')[0]
  const oldNos = lead.case?.old_file_nos?.length ? lead.case.old_file_nos : (lead.old_file_nos || '').split(',').map(x => x.trim()).filter(Boolean) // from the upload, before a case exists
  const title = <>{lead.name} <span className="lead-id">Lead ID {lead.lead_id}</span>{lead.case?.file_no && <span className="fno fno-tag"><small>File no</small>{lead.case.file_no}</span>}{oldNos.length > 0 && <span className="fno fno-tag"><small>Old file no</small>{oldNos.join(', ')}</span>}</>
  const contacted = lead.status !== 'new'
  const step = contacted ? 1 : 0

  // First time: choose the return type and documents, then share the link. Once documents are being collected: share a fresh link again.
  const collecting = !!lead.case?.collecting
  const generateLink = () => setLinkFlow(collecting ? { reshare: lead.case.id } : { generate: true })
  const linkLabel = collecting ? 'Share link again' : 'Generate document link'

  const sendToProcess = async () => {
    try {
      const caseRes = await apiPost(`/api/cases/from-lead/${lead.lead_id}`)
      await apiPost(`/api/cases/${caseRes.id}/external-docs`)
      toast('Sent to Process review', 'check')
      onGo('case/' + caseRes.id)
    } catch (err) {
      toast(err.message, 'alert')
    }
  }

  const callBtn = (label, kind = 'pri') => <CallLead lead={lead} label={label} kind={kind} onLogged={load} />
  const raiseTicket = () => apiGet('/api/inhouse/meta').then(m => setRaiseMeta(m), e => toast(e.message, 'alert'))
  const linkBtn = (kind = '') => <button className={'btn ' + kind} onClick={generateLink}><Icon name="link" />{linkLabel}</button>
  const notifyBtn = (kind = '') => <button className={'btn ' + kind} onClick={() => setDialog('notify')}><Icon name="bolt" />Notify agent</button>

  // Next / previous lead in the list the person came from (the Leads screen saves its order).
  let queue = []
  try { queue = JSON.parse(sessionStorage.getItem('leadQueue') || '[]') } catch { queue = [] }
  const at = queue.indexOf(lead.lead_id)
  const prevId = at > 0 ? queue[at - 1] : null
  const nextId = at >= 0 && at < queue.length - 1 ? queue[at + 1] : null

  const actions = <>
    {can.edit_id && <button className="btn" onClick={() => setDialog('lead_id')}>Edit lead ID</button>}
    {me?.role === 'owner' && !lead.case && <button className="btn ghost" onClick={() => setDialog('delete')}>Delete lead</button>}
    {lead.waiting_approval && ['owner', 'compliance'].includes(me?.role) && <button className="btn pri" onClick={async () => {
      try { await apiPost('/api/referral-leads/approve', { lead_ids: [lead.lead_id] }); toast('Approved · the agent can call ' + lead.name.split(' ')[0] + ' now', 'check'); load() } catch (e) { toast(e.message, 'alert') }
    }}>Approve referred friend</button>}
    {can.assign && <button className="btn" onClick={() => setDialog('second')}>
      {lead.second_agent ? `Second agent: ${lead.second_agent.name}` : 'Add second agent'}</button>}
    {!['compliance', 'hr'].includes(me?.role) && <button className="btn" onClick={raiseTicket}><Icon name="alert" />Raise ticket</button>}
    <button className="btn ghost" onClick={() => onGo('leads')}>← Leads</button>
    {prevId && <button className="btn ghost" title={'Previous lead · ' + prevId} onClick={() => onGo('lead/' + prevId)}>← Previous</button>}
    {nextId && <button className="btn pri" title={'Next lead in your list · ' + nextId} onClick={() => onGo('lead/' + nextId)}>Next lead →</button>}
    {can.call && callBtn('Call', '')}
    {(can.link || (collecting && can.reshare)) && (!lead.case || collecting) && <button className="btn" onClick={generateLink}><Icon name="link" />{linkLabel}</button>}
    {can.link && lead.case && <button className="btn" onClick={() => setDialog('details')}><Icon name="file" />Take details</button>}
    {can.to_process && <button className="btn" onClick={sendToProcess}><Icon name="send" />Send to Process</button>}
    {can.notify && lead.owner && <button className="btn" onClick={() => setDialog('notify')}><Icon name="bolt" />Notify agent</button>}
    {can.message && <button className="btn" onClick={() => onGo('conversation/' + lead.lead_id)}><Icon name="msg" />Message</button>}
    {can.edit && <button className="btn ghost" onClick={() => setDialog('edit')}>Edit</button>}
  </>

  // The prototype's nextStep(): what should happen next, and the buttons for it.
  // Like the prototype, "Send to Process" joins whenever this person may use it.
  const toProcessBtn = <button className="btn" onClick={sendToProcess}><Icon name="send" />Send to Process</button>
  const step0 = (() => {
    if (!lead.owner) return ['Assign this lead', 'Pick an agent in the details panel.', null]
    if (lead.case && !collecting) { // already a case (sent to Process): it is worked from Cases now
      return ['Now a case · with ' + ({ submitted: 'Process', returned: 'the agent', resubmission: 'Process', cpa_review: 'the CPA', in_progress: 'the CPA', verified: 'the CPA', billing: 'Billing', invoiced: 'Billing', paid: 'Billing', esign: 'Support', filed: 'Support', closed: 'Support' }[lead.case.status] || 'the team'), `${first}'s documents are in. This lead is worked from the case.`,
        <><button className="btn pri" onClick={() => onGo('case/' + lead.case.id)}><Icon name="file" />View case</button>{can.notify && lead.owner && notifyBtn('')}</>]
    }
    if (!lead.mine && can.notify) {
      return [`Assigned to ${lead.owner.name}`, `Coordinate here: add a remark, ${can.call ? 'call or ' : ''}email ${first}, or notify the agent.`,
        <>{notifyBtn('pri')}{can.call && callBtn('Call', '')}</>]
    }
    if (!lead.mine) return [`Assigned to ${lead.owner.name}`, 'Only the assigned agent can work this lead.', null]
    if (collecting) {
      const c = lead.case
      const opened = linkInfo?.exists ? (linkInfo.opens > 0 ? 'opened ' + ago(new Date(linkInfo.last_opened_at).getTime()) : 'not opened yet') : 'no live link'
      const all = c.docs_total > 0 && c.docs_uploaded >= c.docs_total
      return [all ? `${first} has uploaded everything` : `Waiting for ${first} to upload documents`,
        all ? `${c.docs_uploaded} of ${c.docs_total} uploaded · send it to Process to start the review` : `${c.docs_uploaded} of ${c.docs_total} uploaded · link ${opened}`,
        <>{can.to_process && toProcessBtn}{(can.reshare || can.link) && <button className="btn pri" onClick={generateLink}><Icon name="link" />Share link again</button>}{can.notify && notifyBtn('')}</>]
    }
    if (lead.status === 'dnc') return ['Do not contact', 'This lead asked not to be contacted. Calls and messages are blocked.', null]
    if (lead.status === 'client') return [`${first} is a client`, 'Their case moves them on from here.', null]
    if (['not_interested', 'wrong'].includes(lead.status)) {
      return [`Lead closed · ${lead.status_label}`, 'You can still call again or share a document link if they change their mind.', <>{can.call && callBtn('Call again', '')}{can.link && linkBtn()}</>]
    }
    if (lead.status === 'interested') {
      return [`${first} is interested`, `Generate the document link, or if ${first} already sent documents on WhatsApp or email, send the case straight to Process.`,
        <>{can.link && linkBtn('pri')}{can.to_process && <button className="btn" onClick={sendToProcess}><Icon name="send" />Send to Process team</button>}</>]
    }
    if (lead.status === 'callback') return [`Call ${first} back ${lead.callback_at ? inT(lead.callback_at) : ''}`, 'They asked for a callback.', <>{can.call && callBtn('Call now')}{can.link && linkBtn()}</>]
    return [`Call ${first}`, contacted ? 'No answer last time. Try again.' : 'Introduce Taxpolis and ask about their ' + taxYear() + ' filing.', <>{can.call && callBtn('Call now')}{can.link && linkBtn()}</>]
  })()
  const sendsAlready = lead.status === 'interested'
  const next = [step0[0], step0[1], <>{step0[2]}{can.to_process && !sendsAlready && lead.status !== 'client' && toProcessBtn}</>]

  const remarks = lead.events.filter(e => e.kind === 'remark' || e.kind === 'notify')

  return (
    <>
      {head(actions, title)}
      <div className="steps">
        {[['Assigned', lead.owner ? lead.owner.name : 'Owner'], ['Contacted', contacted ? lead.status_label : 'Agent calls'],
          ['Document link', 'Agent generates'], ['Documents submitted', 'Client uploads']].map(([l, sm], i) => (
          <div key={l} className={'step' + (i < step ? ' done' : i === step ? ' cur' : '')}><i /><span>{l}<small>{sm}</small></span></div>
        ))}
      </div>
      <section className="panel" style={{ borderColor: 'var(--brand-line)', background: 'var(--brand-soft)', marginBottom: 16 }}>
        <div className="panel-b row sb">
          <div>
            <div className="muted" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase' }}>Next step</div>
            <div className="b" style={{ fontSize: 16 }}>{next[0]}</div>
            <div className="fg2" style={{ fontSize: 13 }}>{next[1]}</div>
          </div>
          <div className="btns">{next[2]}</div>
        </div>
      </section>

      <div className="grid g12">
        <Panel title={<>{lead.name} <Pill tone="blue">{lead.visa}</Pill></>}>
          <div className="kv">
            <div><div className="k">Lead ID</div><div className="v"><span className="lid nolab">{lead.lead_id}</span></div></div>
            {lead.case?.file_no && <div><div className="k">File no</div><div className="v"><span className="mono b fno">{lead.case.file_no}</span></div></div>}
            {oldNos.length > 0 && <div><div className="k">Old file no</div><div className="v"><span className="mono fno">{oldNos.join(', ')}</span></div></div>}
            <div><div className="k">Phone</div><div className="v"><span className="mono nocopy">{lead.phone}</span></div></div>
            <div><div className="k">Email</div><div className="v"><span className="nocopy">{lead.email || '—'}</span></div></div>
            <div><div className="k">Alt mobile</div><div className="v"><span className="mono nocopy">{lead.alt_phone || '—'}</span>{can.alt_edit && <> <a className="lnk" style={{ fontSize: 12 }} onClick={() => setDialog('alt')}>{lead.alt_phone || lead.alt_email ? 'Edit' : 'Add'}</a></>}</div></div>
            <div><div className="k">Alt email</div><div className="v"><span className="nocopy">{lead.alt_email || '—'}</span></div></div>
            <div><div className="k">State</div><div className="v">{lead.state}</div></div>
            {lead.source
              ? <div><div className="k">Source</div><div className="v">{lead.source.name}</div></div>
              : <div><div className="k">Remarks</div><div className="v" style={{ whiteSpace: 'pre-wrap' }}>{lead.notes || '—'}{can.remark && <> <a className="lnk" style={{ fontSize: 12 }} onClick={() => setDialog('notes')}>Edit</a></>}</div></div>}
            {lead.previous_agents?.length > 0 && <div><div className="k">Earlier agents</div><div className="v">{lead.previous_agents.join(', ')}</div></div>}
            {lead.prev_year && <div><div className="k">Last year ({lead.prev_year.year})</div><div className="v">{lead.prev_year.agent || 'Agent not recorded'} <span className="muted mono" style={{ fontSize: 12 }}>{lead.prev_year.fileNo}</span></div></div>}
            <div><div className="k">Agent</div><div className="v">
              {can.assign && meta.agents.length ? <AgentPicker lead={lead} agents={meta.agents} onChanged={load} /> : lead.owner?.name || 'Unassigned'}
            </div></div>
            <div><div className="k">Status</div><div className="v">
              {can.status
                ? <StatusPicker lead={lead} statuses={meta.settable_statuses} onChanged={setLead} />
                : <Pill tone={STATUS_TONE[lead.status]}>{lead.status_label}</Pill>}
              {lead.status === 'callback' && lead.callback_at &&
                <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Call back {fdt(lead.callback_at)}</div>}
            </div></div>
            <div><div className="k">Consent</div><div className="v row gap4">
              <Pill tone={lead.consent_call ? 'green' : 'red'}>Call</Pill>
              <Pill tone={lead.consent_whatsapp ? 'green' : 'red'}>WhatsApp</Pill>
              <Pill tone={lead.consent_sms ? 'green' : 'red'}>SMS</Pill>
            </div></div>
            <ReferredBy lead={lead} />
            <div><div className="k">Notes</div><div className="v" style={{ fontWeight: 500 }}>{lead.notes || '—'}</div></div>
          </div>
          {lead.signup_answers?.length > 0 && <>
            <div className="sec-t" style={{ margin: '16px 0 8px', fontSize: 12.5, fontWeight: 600, color: 'var(--fg2)' }}>What the client told us when signing up</div>
            <div className="kv">
              {lead.signup_answers.map(([k, v]) => <div key={k}><div className="k">{k}</div><div className="v" style={{ whiteSpace: 'pre-wrap' }}>{v}</div></div>)}
            </div>
          </>}
          {lead.import_details?.length > 0 && <>
            <div className="sec-t" style={{ margin: '16px 0 8px', fontSize: 12.5, fontWeight: 600, color: 'var(--fg2)' }}>From the uploaded sheet</div>
            <div className="kv">
              {lead.import_details.map(([k, v]) => <div key={k}><div className="k">{k}</div><div className="v nocopy" style={{ whiteSpace: 'pre-wrap' }}>{v}</div></div>)}
            </div>
          </>}
        </Panel>
        <div className="stack">
          <RemarksPanel lead={lead} remarks={remarks} onSaved={setLead} />
          <ProtectedPanel leadId={lead.lead_id} />
          <ActivityPanel path={`/api/leads/${lead.lead_id}/activity`} />
          <CaseTickets kind="lead" refId={lead.lead_id} onGo={onGo} />
          {!['compliance', 'hr'].includes(me?.role) && <button className="btn" onClick={() => apiGet('/api/inhouse/meta').then(m => setRaiseMeta(m), e => toast(e.message, 'alert'))}>Raise ticket to another team</button>}
          {raiseMeta && <RaiseTicket about={{ lead_id: lead.lead_id }} name={`${lead.name} · ${lead.lead_id}`} meta={raiseMeta} onClose={() => setRaiseMeta(null)} onRaised={() => setRaiseMeta(null)} />}
          <Panel title="Calls & messages" flush>
            <Empty title="No calls yet">Calls are made from the Dialer and logged here automatically.</Empty>
          </Panel>
          <Panel title="Activity">
            <div className="timeline">
              {lead.events.slice(0, 12).map((e, i) => (
                <div key={i} className="tl"><b>{activityText(e)}</b><span>{fdt(e.at)} · {ago(e.at)}</span></div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      {linkFlow?.generate && <GenerateLinkModal lead={lead} onClose={() => setLinkFlow(null)} onMade={made => { setLinkFlow({ share: made }); load() }} />}
      {linkFlow?.share && <ShareLinkModal caseId={linkFlow.share.caseId} link={linkFlow.share.link} onClose={() => { setLinkFlow(null); load() }} />}
      {linkFlow?.reshare && <ReshareLink caseId={linkFlow.reshare} onClose={() => { setLinkFlow(null); load() }} />}
      {dialog === 'notes' && (
        <Modal title="Remarks" submit="Save" onClose={() => setDialog(null)} onSubmit={async v => { setLead(await apiPost(`/api/leads/${lead.lead_id}/notes`, { notes: v.notes })); toast('Remarks saved') }}>
          <Field label="What you know about this client"><textarea className="inp" name="notes" maxLength={2000} defaultValue={lead.notes || ''} placeholder="e.g. NRE accounts, rental in India, prefers evening calls" style={{ minHeight: 120 }} /></Field>
        </Modal>
      )}
      {dialog === 'details' && lead.case && <TakeDetails lead={lead} onClose={() => setDialog(null)} onChanged={load} />}
      {dialog === 'delete' && (
        <Modal title={'Delete ' + lead.name + '?'} submit="Delete for good" danger onClose={() => setDialog(null)} onSubmit={async v => {
          await apiDelete(`/api/leads/${lead.lead_id}`, { confirm: v.confirm })
          toast(lead.name + ' was deleted', 'check'); onGo('leads')
        }}>
          <Note icon="alert" tone="warn">This removes the lead, its call history and remarks from the CRM for good. It can’t be undone. The audit log keeps a line saying you deleted it.</Note>
          <Field label={'Type the name to confirm: ' + lead.name}><input className="inp" name="confirm" autoComplete="off" autoFocus /></Field>
        </Modal>
      )}
      {dialog === 'alt' && <AltContactModal lead={lead} onClose={() => setDialog(null)} onSaved={r => setLead(l => ({ ...l, alt_phone: r.alt_phone, alt_email: r.alt_email }))} />}
      {dialog === 'edit' && (
        <Modal title="Edit lead" onClose={() => setDialog(null)} onSubmit={async v => {
          const problem = checkLead(v)
          if (problem) return problem
          setLead(await apiPatch(`/api/leads/${lead.lead_id}`, {
            name: v.name, phone: v.phone, email: v.email, visa: v.visa, state: v.state, source: v.source, notes: v.notes, ...(can.alt_edit ? altPart(v, lead) : {}),
          }))
          toast('Lead updated')
        }}>
          <LeadFields meta={meta} lead={lead} showAlt={!!can.alt_edit} />
        </Modal>
      )}
      {dialog === 'lead_id' && (
        <Modal title="Edit lead ID" onClose={() => setDialog(null)} onSubmit={async v => {
          const value = v.id.trim().toUpperCase()
          if (!/^[A-Z]{1,6}-\d{1,7}$/.test(value)) return 'Use a prefix and number, e.g. MT-1024.'
          if (value === lead.lead_id) return
          const updated = await apiPost(`/api/leads/${lead.lead_id}/lead-id`, { lead_id: value })
          toast(`Lead ID changed to ${updated.lead_id}`)
          onGo('lead/' + updated.lead_id)
        }}>
          <Field label="Lead ID *"><input className="inp mono" name="id" defaultValue={lead.lead_id} /></Field>
          <div className="muted" style={{ fontSize: 12 }}>Format: source prefix and a number, e.g. MT-1024. Must be unique.</div>
        </Modal>
      )}
      {dialog === 'second' && (
        <Modal title={`Second agent · ${lead.name}`} onClose={() => setDialog(null)} onSubmit={async v => {
          setLead(await apiPost(`/api/leads/${lead.lead_id}/second-agent`, { agent: v.u ? +v.u : null }))
          toast('Saved')
        }}>
          <Field label="Second agent (helps on this lead)">
            <select className="inp" name="u" defaultValue={lead.second_agent ? String(lead.second_agent.id) : ''}>
              <option value="">None</option>
              {meta.agents.filter(a => a.id !== lead.owner?.id).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
        </Modal>
      )}
      {dialog === 'notify' && (
        <Modal title={`Notify ${lead.owner.name}`} submit="Notify agent" onClose={() => setDialog(null)} onSubmit={async v => {
          if (!v.m.trim()) return 'Write a message for the agent.'
          setLead(await apiPost(`/api/leads/${lead.lead_id}/notify`, { text: v.m.trim() }))
          toast(`${lead.owner.name} notified`)
        }}>
          <Field label="Message for the agent">
            <textarea className="inp" name="m" style={{ minHeight: 90 }}
              placeholder="e.g. Client called Support asking about the upload link. Please call back today." />
          </Field>
          <Note>{lead.owner.name} gets a notification and a follow-up task. The message is saved in Remarks.</Note>
        </Modal>
      )}
    </>
  )
}

// Remarks show their text in the Remarks panel, so Activity just says who added one.
function activityText(e) {
  const who = e.by ? `${e.by.name} · ${e.by.role_label}` : 'someone'
  if (e.kind === 'remark') return `Remark added by ${who}`
  if (e.kind === 'notify') return `Agent notified by ${who}`
  return e.text
}

function AgentPicker({ lead, agents, onChanged }) {
  async function change(value) {
    if (!value) return
    try {
      await apiPost('/api/leads/assign', { lead_ids: [lead.lead_id], agent: +value })
      toast(`Assigned to ${agents.find(a => String(a.id) === value).name}`)
      onChanged()
    } catch (err) { toast(err.message, 'alert') }
  }
  return (
    <select className="inp" style={{ height: 32 }} value={lead.owner ? String(lead.owner.id) : ''} onChange={e => change(e.target.value)} aria-label="Agent">
      <option value="">Unassigned</option>
      {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select>
  )
}

function RemarksPanel({ lead, remarks, onSaved }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const canAdd = lead.can.remark

  async function save(e) {
    e.preventDefault()
    if (!text.trim()) return toast('Write a remark first', 'alert')
    setBusy(true)
    try {
      onSaved(await apiPost(`/api/leads/${lead.lead_id}/remarks`, { text: text.trim() }))
      setText('')
      toast('Remark saved')
    } catch (err) { toast(err.message, 'alert') } finally { setBusy(false) }
  }

  return (
    <Panel title="Remarks" right={remarks.length ? <span className="muted num">{remarks.length}</span> : null}>
      {canAdd && (
        <form className="kv" style={{ marginBottom: remarks.length ? 12 : 0 }} onSubmit={save}>
          <textarea className="inp" style={{ minHeight: 64 }} value={text} onChange={e => setText(e.target.value)}
            placeholder="e.g. Client sent W-2 and passport on WhatsApp, rest coming by email tomorrow" />
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="muted" style={{ fontSize: 12 }}>Quick add:</span>
            {QUICK_REMARKS.map(q => (
              <button key={q} type="button" className="chip" style={{ height: 26, fontSize: 12 }}
                onClick={() => setText(t => (t.trim() ? t.trim() + '. ' : '') + q)}>{q}</button>
            ))}
          </div>
          <div className="row sb">
            <span className="muted" style={{ fontSize: 12 }}>Visible to the agent, Support, Process, Billing and the owner</span>
            <button className="btn sm pri" type="submit" disabled={busy}>Add remark</button>
          </div>
        </form>
      )}
      {remarks.length ? (
        <div className="list">
          {remarks.map((r, i) => (
            <div key={i} className="li" style={{ alignItems: 'flex-start' }}>
              <span className="av sm">{(r.by?.name || '?').split(/\s+/).map(x => x[0]).join('').slice(0, 2).toUpperCase()}</span>
              <div className="grow">
                <div style={{ fontSize: 13, whiteSpace: 'normal' }}>{r.text}</div>
                <div className="s">{r.by ? `${r.by.name} · ${r.by.role_label}` : ''} · {fdt(r.at)}
                  {r.kind === 'notify' && <> · <Pill tone="amber">Agent notified</Pill></>}</div>
              </div>
            </div>
          ))}
        </div>
      ) : !canAdd && <div className="muted" style={{ fontSize: '12.5px' }}>No remarks yet.</div>}
    </Panel>
  )
}
