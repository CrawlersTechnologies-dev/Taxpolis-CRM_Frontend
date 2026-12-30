import { useEffect, useState } from 'react'
import { apiDelete, apiDownload, apiGet, apiPost } from '../api'
import {
  CPAS, DOC_LIBRARY, DOC_ST, OWNER_LBL, REFUND_ST, STEPS, STEP_WHO, canAct, docsOk, docsUp, flow, inStage, invPaid, invTotal, isLate, isOpen, money, quoteTotal, staffName,
} from '../caseutil'
import { ST } from '../caseutil'
import { taxYear } from '../util'
import { DataTable } from '../parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import { StPill, usePhone } from './parts'
import { DocLinkPanel } from './DocLink.jsx'
import QuestionnairePanel from './QuestionnairePanel.jsx'
import { CaseAlt } from '../leads/AltContact.jsx'
import FileInfoPanel from './FileInfo.jsx'
import ProtectedPanel from '../leads/ProtectedPanel.jsx'
import OwnerTools from './OwnerTools.jsx'
import ChangeCpa, { canChangeCpa } from './ChangeCpa.jsx'
import TakeDetails from '../leads/TakeDetails.jsx'
import DuesPanel from './DuesPanel.jsx'
import ActivityPanel from './ActivityPanel.jsx'
import RaiseTicket from '../inhouse/RaiseTicket.jsx'
import { CaseTickets } from '../inhouse/InhouseTickets.jsx'
import IrsPanel from './IrsPanel.jsx'
import EstimatePanel, { EstimateSteps } from './Estimate.jsx'
import { BillingResponses } from '../billing/LogResponse.jsx'
import ReturnCopy from './ReturnCopy.jsx'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const FLAG_REASONS = ['Image is blurry. Upload a clear scan.', 'Page cropped or missing. Upload every page.', `Wrong tax year. We need the ${taxYear()} document.`,
  'ID has expired. Upload a valid one.', 'Document is unsigned.', 'Wrong document.']
export const rangeText = (min, max) => (min != null && max != null ? money(min) + ' – ' + money(max) : min != null ? 'from ' + money(min) : 'up to ' + money(max))

// Case page: the documents, the next step for whoever the case is with, and its history.
export default function CasePage({ head, me, onGo, id }) {
  const [caseItem, setCaseItem] = useState(null)
  // The case page only ever needs this one case (the server checks file numbers and says what the next one is), so it no longer loads every case.
  const update = (cid, fn) => setCaseItem(x => (x && x.id === cid && typeof fn === 'function' ? fn(x) : x))
  const [loading, setLoading] = useState(true)
  const [dialog, setDialog] = useState(null)
  const [raise, setRaise] = useState(null) // the Raise ticket form (needs the team list)
  const [ssnAsk, setSsnAsk] = useState(null) // the Owner is asked for a reason to go ahead without an SSN on file
  const [askDues, setAskDues] = useState(false) // right after Billing records a payment: any dues?
  const phone = usePhone(me)

  useEffect(() => {
    let alive = true
    if (!id) return
    apiGet(`/api/cases/${id}`).then(res => {
      if (alive) {
        setCaseItem(res)
        setLoading(false)
      }
    }, () => {
      if (alive) setLoading(false)
    })
    return () => { alive = false }
  }, [id])

  useEffect(() => {
    const onTx = () => {
      if (id) apiGet(`/api/cases/${id}`).then(setCaseItem, () => {})
    }
    window.addEventListener('tx:changed', onTx)
    return () => window.removeEventListener('tx:changed', onTx)
  }, [id])

  const k = caseItem
  const back = <button className="btn ghost" onClick={() => onGo('cases')}>← Case tracker</button>

  if (loading && !k) {
    return (
      <div className="view" aria-busy="true">
        <div className="skel" style={{ height: 24, width: '40%', marginBottom: 16 }} />
        <div className="skel" style={{ height: 160 }} />
      </div>
    )
  }

  if (!k) return <>{head(back, 'Case')}<Empty title="Case not found">It may have been closed or you don’t have access.</Empty></>

  const by = me.full_name
  const run = async (fnOrAction, msg, icon, extra) => {
    try {
      if (fnOrAction && fnOrAction.api) {
        const res = await fnOrAction.api(extra)
        if (res) setCaseItem(res)
        // Read the case again so every panel (invoice, payment, next step) shows what the server now holds.
        apiGet(`/api/cases/${k.id}`).then(setCaseItem, () => {})
        if (res?.email_sent === false) toast('Saved, but the email to the client could not be sent. Contact them another way.', 'alert')
        else if (msg) toast(msg, icon)
        return
      }
    } catch (err) {
      if (err.data?.ssn_missing === 'yes' && err.data?.can_override === 'yes' && fnOrAction?.api) { setSsnAsk({ action: fnOrAction, msg, icon, text: err.message }); return }
      toast(err.message, 'alert')
      return
    }
    if (typeof fnOrAction === 'function') {
      update(k.id, fnOrAction)
      if (msg) toast(msg, icon)
    }
  }

  const acts = canAct(k, me)
  const extOk = ['link_shared', 'resubmission'].includes(k.status) && (me.role === 'owner' || me.role === 'caller')
  const billingActs = k.status === 'invoiced' && ['billing', 'owner'].includes(me.role)
  const procAct = k.status === 'submitted' && acts
  const title = <>{k.clientName}{k.fileNo ? <span className="fno fno-tag"><small>File no</small>{k.fileNo}</span> : ''}<span className="lead-id">Lead ID {k.leadId}</span>{k.oldFileNos?.length > 0 && <span className="fno fno-tag"><small>Old file no</small>{k.oldFileNos.join(', ')}</span>}</>
  const cur = k.status === 'closed' ? STEPS.length : (ST[k.status]?.step || 2)

  return (
    <>
      {head(back, title)}
      <div className="steps">
        {STEPS.map((s, i) => <div key={s} className={'step ' + (i < cur ? 'done' : i === cur ? 'cur' : '')}><i /><span>{s}<small>{STEP_WHO[i]}</small></span></div>)}
      </div>
      <div className="row" style={{ margin: '-4px 0 16px' }}>
        <StPill k={k} />
        {ST[k.status].owner && <span className="muted">with {OWNER_LBL[ST[k.status].owner]} · {inStage(k)} in this stage</span>}
        {isLate(k) && isOpen(k) && <Pill tone="red">Overdue</Pill>}
      </div>
      <div className="grid g31">
        <div className="stack">
          <DocLinkPanel k={k} />
          <QuestionnairePanel k={k} role={me.role} />
          {k.filing && k.irs && <IrsPanel k={k} me={me} run={run} />}
          <EstimatePanel k={k} run={run} />
          <Panel title="Documents" flush right={<span className="muted num">{docsOk(k)} approved · {docsUp(k)}/{k.docs.length} uploaded</span>}>
            <div className="tw"><table className="t">
              <thead><tr><th>Document</th><th>Status</th><th>File</th><th>Remarks</th><th className="r">{procAct ? 'Review' : ''}</th></tr></thead>
              <tbody>
                {k.docs.map(d => (
                  <tr key={d.id}>
                    <td><span className="nm">{d.name}</span></td>
                    <td>{d.via && d.status === 'uploaded' ? <Pill tone="blue">Received · {d.via}</Pill> : <Pill tone={DOC_ST[d.status][1]}>{DOC_ST[d.status][0]}</Pill>}</td>
                    <td>{d.file ? <><span className="mono muted" style={{ fontSize: 11.5 }}>v{d.ver}{d.via ? ' · ' + d.via : ''} · {d.t ? ago(d.t) : ''}</span>{d.stored && <> <button className="btn xs ghost" title={'Download ' + d.file} onClick={() => apiDownload(`/api/docs/${d.id}/download`, d.file).catch(e => toast(e.message, 'alert'))}><Icon name="down" style={{ width: 13, height: 13 }} />Download</button></>}</> : <span className="muted">—</span>}</td>
                    <td><span className={d.status === 'rejected' ? 'bad' : 'muted'} style={{ whiteSpace: 'normal' }}>{d.remark}</span></td>
                    <td className="r">
                      {procAct ? (
                        <span className="btns" style={{ justifyContent: 'flex-end' }}>
                          {d.status !== 'approved' && <button className="btn xs pri" onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/docs/${d.id}/review`, { ok: true }), fn: x => flow.reviewDoc(x, d.id, true) })}>Approve</button>}
                          {d.status !== 'rejected' && <button className="btn xs" onClick={() => setDialog({ flag: d })}>Flag</button>}
                        </span>
                      ) : extOk && d.status === 'missing' ? <button className="btn xs soft" title="Received on WhatsApp, email or in person" onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/external-docs`), fn: x => flow.externalDocs(x, by) }, 'Moved to Process review')}>Mark received</button>
                        : d.file ? <button className="btn xs ghost" onClick={() => setDialog({ view: d })}>View</button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </Panel>
          {extOk && (
            <Note icon="wa">
              <b>Documents received from external sources?</b>
              <div style={{ fontSize: 12.5 }}>If {k.clientName.split(' ')[0]} sent the documents on WhatsApp, email or in person, confirm them here and move the case to Process review. The client doesn’t need to use the upload link.</div>
              <button className="btn pri sm" style={{ marginTop: 8 }} onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/external-docs`), fn: x => flow.externalDocs(x, by) }, 'Moved to Process review')}><Icon name="check" />Documents received from external sources</button>
            </Note>
          )}
          {k.reviews.length > 0 && (
            <DataTable dense title="Document review history" rows={k.reviews.map((r, i) => ({ ...r, id: i }))} cols={[
              { h: 'Round', cell: r => <span className="num">{r.round}</span> },
              { h: 'Date', cell: r => fdt(r.t) },
              { h: 'Reviewer', cell: r => staffName(r.by) },
              { h: 'Result', cell: r => <Pill tone={r.result === 'approved' ? 'green' : 'red'}>{r.result === 'approved' ? 'Approved' : 'Returned'}</Pill> },
              { h: 'Remarks', cell: r => <span className="fg2" style={{ whiteSpace: 'normal' }}>{r.remarks}{r.rejected.length > 0 && <span className="muted"> ({r.rejected.join(', ')})</span>}</span> },
            ]} />
          )}
          {k.quote && (
            <Panel title="Invoice" flush right={k.invoice ? <span className="mono muted">{k.invoice.id}</span> : <Pill>Not sent yet</Pill>}>
              <div className="tw"><table className="t dense">
                <thead><tr><th>Item</th><th className="r">Amount</th></tr></thead>
                <tbody>
                  {k.quote.lines.map(l => <tr key={l.svc}><td>{l.svc}</td><td className="r"><span className="num">{money(l.amt, 1)}</span></td></tr>)}
                  {k.invoice?.discount > 0 && <tr><td>Discount</td><td className="r"><span className="num ok">−{money(k.invoice.discount, 1)}</span></td></tr>}
                  <tr><td><b>Total</b></td><td className="r"><b className="num">{money(k.invoice ? invTotal(k) : quoteTotal(k), 1)}</b></td></tr>
                </tbody>
              </table></div>
              {k.invoice && <PayLinkRow k={k} canEdit={billingActs && !k.billingRules?.payLinkLocked} run={run} />}
              {k.invoice?.payments.length > 0 && (
                <div style={{ padding: '10px 16px 4px' }}>
                  {k.invoice.payments.map((p, i) => <div className="row sb" key={i} style={{ fontSize: 12.5 }}><span className="ok b">Paid {money(p.amt, 1)}</span><span className="muted">{p.method} · {fdt(p.t)}</span></div>)}
                </div>
              )}
            </Panel>
          )}
        </div>
        <div className="stack">
          <BillingResponses k={k} me={me} onSaved={r => r && update(k.id, () => r)} />{/* Billing: disposition and remarks first, then the estimate and payment link */}
          <FamilyNote k={k} me={me} />
          <ActionPanel k={k} me={me} by={by} acts={acts} extOk={extOk} billingActs={billingActs} run={run} setDialog={setDialog} onGo={onGo} />
          <ReturnCopy k={k} />
          {['paid', 'in_progress', 'esign', 'verified', 'filed', 'closed'].includes(k.status) && <DuesPanel k={k} askNow={askDues} onAsked={() => setAskDues(false)} reload={() => update(k.id, x => ({ ...x }))} />}
          <Panel title="Client">
            <div className="kv">
              <div className="row sb"><span>{k.clientName}</span><Pill tone="blue">{k.visa}</Pill></div>
              <div className="row sb"><span className="muted">Return</span><span>{k.ret}</span></div>
              <div className="row sb"><span className="muted">SSN</span><span className="mono">{k.ssn4 ? '•••-••-' + k.ssn4 : 'Not on file'}</span></div>
              <div className="row sb"><span className="muted">Phone</span><span className="mono nocopy" style={{ fontSize: 12 }}>{phone(k.phone)}</span></div>
              <CaseAlt k={k} noLeads={me.role === 'cpa'} />
              {(k.quote?.feeMin != null || k.quote?.feeMax != null) && <div className="row sb"><span className="muted">Fee range</span><b className="num" title="The CPA’s range for discounts. Never go below the minimum.">{rangeText(k.quote.feeMin, k.quote.feeMax)}</b></div>}
              <FileInfoPanel k={k} onGo={onGo} onChanged={r => update(k.id, x => ({ ...x, fileTypes: r.file_types, oldFileNos: r.old_file_nos, fileNo: r.file_no || x.fileNo }))} />
              <div className="row sb"><span className="muted">Agent</span><span>{staffName(k.agent)}</span></div>
              {k.reviewCpa && <div className="row sb"><span className="muted">Quoting CPA</span><span>{staffName(k.reviewCpa)}{k.status === 'cpa_review' && canChangeCpa(me, k) && <> <a className="lnk" style={{ fontSize: 12, fontFamily: 'inherit', fontWeight: 400 }} onClick={() => setDialog({ cpa: true })}>Change</a></>}</span></div>}
              {k.execCpa && <div className="row sb"><span className="muted">Filing CPA</span><span>{staffName(k.execCpa)}{k.status !== 'cpa_review' && canChangeCpa(me, k) && <> <a className="lnk" style={{ fontSize: 12, fontFamily: 'inherit', fontWeight: 400 }} onClick={() => setDialog({ cpa: true })}>Change</a></>}</span></div>}
            </div>
          </Panel>
          {!['hr', 'client'].includes(me.role) && k.leadId && <ProtectedPanel leadId={k.leadId} />}
          {me.role === 'owner' && <OwnerTools k={k} onChanged={() => window.location.reload()} />}
          {me.role !== 'compliance' && <ActivityPanel path={`/api/cases/${k.id}/activity`} />}
          {!['compliance', 'hr'].includes(me.role) && <CaseTickets kind="case" refId={k.id} onGo={onGo} />}
          {['billing', 'support'].includes(me.role) && k.status !== 'closed' && <button className="btn" onClick={() => setDialog({ details: true })}><Icon name="file" />Take details (family numbers, addresses)</button>}
          {!['compliance', 'hr', 'client'].includes(me.role) && <button className="btn" onClick={() => apiGet('/api/inhouse/meta').then(m => setRaise(m), e => toast(e.message, 'alert'))}>Raise ticket to another team</button>}
          {ssnAsk && (
            <Modal title="No SSN on file" submit="Go ahead anyway" danger onClose={() => setSsnAsk(null)} onSubmit={async v => {
              const why = (v.why || '').trim()
              if (why.length < 5) return 'Write the reason (at least 5 characters).'
              const a = ssnAsk
              setSsnAsk(null)
              await run(a.action, a.msg, a.icon, { ssn_override: why })
            }}>
              <div className="fg2" style={{ fontSize: 13, marginBottom: 8 }}>{ssnAsk.text}</div>
              <Field label="Reason for going ahead without an SSN *"><textarea className="inp" name="why" placeholder="e.g. Client has an ITIN being issued" /></Field>
              <div className="muted" style={{ fontSize: 12 }}>Your reason is saved in the audit log as an alert.</div>
            </Modal>
          )}
          {raise && <RaiseTicket about={{ case_id: k.id }} name={`${k.clientName} · ${k.fileNo || k.id}`} meta={raise} onClose={() => setRaise(null)} onRaised={() => setRaise(null)} />}
          <Panel title="Case history">
            <div className="timeline">
              {k.history.slice().reverse().map((h, i) => <div className="tl" key={i}><b>{h.text}</b><span>{fdt(h.t)} · {h.by === 'client' ? 'Client' : staffName(h.by)}</span></div>)}
            </div>
          </Panel>
        </div>
      </div>
      {dialog?.flag && <FlagDoc doc={dialog.flag} onClose={() => setDialog(null)} onFlag={r => run({ api: () => apiPost(`/api/cases/${k.id}/docs/${dialog.flag.id}/review`, { ok: false, remark: r }), fn: x => flow.reviewDoc(x, dialog.flag.id, false, r) }, dialog.flag.name + ' flagged')} />}
      {dialog?.details && <TakeDetails lead={{ name: k.clientName, case: { id: k.id } }} onClose={() => setDialog(null)} onChanged={() => window.dispatchEvent(new Event('tx:changed'))} />}
      {dialog?.cpa && <ChangeCpa k={k} onClose={() => setDialog(null)} onDone={() => { setDialog(null); window.location.reload() }} />}
      {dialog?.view && <ViewDoc doc={dialog.view} k={k} onClose={() => setDialog(null)} />}
      {dialog?.addDoc && <AddDoc k={k} onClose={() => setDialog(null)} onAdd={n => run({ api: () => apiPost(`/api/cases/${k.id}/docs`, { name: n }), fn: x => flow.addDoc(x, n, by) }, n + ' added · client notified')} />}
      {dialog?.pay && <RecordPayment k={k} onClose={() => setDialog(null)} onPay={(a, m) => run({ api: () => apiPost(`/api/cases/${k.id}/payments`, { amount: a, method: m }), fn: x => flow.pay(x, a, m, by) }, 'Payment recorded').then(() => { if (me.role === 'billing' || me.role === 'owner') setAskDues(true) })} />}
    </>
  )
}

// The client submitted from the link. Nothing goes to Process until the agent checks the documents and sends the file on.
function DocsInReview({ k, run, acts }) {
  const first = k.clientName.split(' ')[0]
  return (
    <Panel title="Documents in · review">
      <Note icon="file" tone="blue"><b>{first} submitted {k.docsIn.n} document{k.docsIn.n === 1 ? '' : 's'} from the link {ago(k.docsIn.t)}.</b> Check them, then send the file to Process. Nothing goes to Process until you do.</Note>
      {acts ? (
        <div className="btns" style={{ marginTop: 12 }}>
          <button className="btn pri" onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/send-to-process`) }, 'Sent to Process')}>Send to Process</button>
          <button className="btn" onClick={() => {
            const note = window.prompt('What should ' + first + ' send again? (optional)')
            if (note !== null) run({ api: () => apiPost(`/api/cases/${k.id}/reopen-upload`, { note }) }, first + ' can send the documents again')
          }}>Ask {first} to send again</button>
        </div>
      ) : <div className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Waiting for the agent to review.</div>}
    </Panel>
  )
}

// The family's SSN / ITIN numbers and addresses: counts only. Billing asks for them after payment; the CPA is warned while filing.
function FamilyNote({ k, me }) {
  const f = k.family
  if (!f || !['paid', 'in_progress', 'esign', 'verified'].includes(k.status) || !['billing', 'cpa', 'owner'].includes(me.role) || f.complete) return null
  return (
    <Note icon="alert" tone="warn">
      <b>SSN / ITIN: {f.have} of {f.need} on file{f.us_address ? '' : ' · US address missing'}.</b>
      {me.role === 'cpa' || me.role === 'owner' ? ' Get the missing numbers before filing.' : ' Call the client to collect the missing numbers. They add them in My details.'}
    </Note>
  )
}

function ActionPanel({ k, me, by, acts, extOk, billingActs, run, setDialog, onGo }) {
  const s = k.status
  const c = k.clientName
  const first = c.split(' ')[0]
  if (s === 'closed') return <Panel title="Case closed"><Note icon="check" tone="ok">Closed {fdt(k.closedAt)}. Confirmation and a copy of the return were sent to {c}.</Note></Panel>

  if (k.docsIn && (s === 'link_shared' || s === 'resubmission')) return <DocsInReview k={k} run={run} acts={me.role === 'owner' || (me.role === 'caller' && k.agentId === me.profile_id)} />

  if (!acts && !extOk && !billingActs) {
    const o = ST[s].owner
    const wait = o === 'client' ? (s === 'invoiced' ? `Waiting for ${c} to pay the invoice.` : `Waiting for ${c}.`)
      : `Waiting on the ${OWNER_LBL[o]} team${s === 'cpa_review' ? ` (${staffName(k.reviewCpa)})` : ['in_progress', 'verified'].includes(s) ? ` (${staffName(k.execCpa)})` : s === 'returned' ? ` (${staffName(k.agent)})` : ''}.`
    return <Panel title="Next step"><Note icon="clock">{wait}</Note></Panel>
  }

  if (s === 'link_shared' || s === 'resubmission') return <TrackSubmission k={k} run={run} by={by} setDialog={setDialog} />
  if (s === 'returned') return <Returned k={k} run={run} by={by} />
  if (s === 'submitted') return <ProcessReview k={k} run={run} by={by} />
  if (s === 'cpa_review') return <PrepareEstimate k={k} run={run} />
  if (s === 'billing') return <Billing k={k} run={run} by={by} onGo={onGo} />
  if (s === 'invoiced') {
    const d = Math.floor((Date.now() - k.invoice.sharedAt) / 86400000)
    return (
      <Panel title="Awaiting payment">
        <div className="row sb"><span className="mono">{k.invoice.id}</span><Pill tone={d >= 7 ? 'red' : 'amber'}>{d >= 7 ? 'Overdue ' + d + 'd' : 'Sent ' + ago(k.invoice.sharedAt)}</Pill></div>
        <div className="big" style={{ margin: '8px 0' }}>{money(invTotal(k) - invPaid(k), 1)}</div>
        <div className="muted" style={{ fontSize: 12, marginBottom: 12 }}>The client pays in the portal. Status updates automatically.{k.invoice.reminders ? ` ${k.invoice.reminders} reminder(s) sent.` : ''}</div>
        <div className="btns">
          <button className="btn sm" onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/invoice/remind`), fn: x => flow.remind(x, by) }, 'Reminder sent')}>Send reminder</button>
          <button className="btn sm soft" onClick={() => setDialog({ pay: true })}>Record payment</button>
        </div>
      </Panel>
    )
  }
  if (s === 'paid') return <ConfirmPayment k={k} run={run} by={by} />
  if (s === 'in_progress') return <Work k={k} run={run} by={by} />
  if (s === 'esign') return <Esign k={k} run={run} by={by} />
  if (s === 'verified') return <FileReturn k={k} run={run} by={by} />
  if (s === 'filed') {
    return (
      <Panel title="Inform the client">
        <Note icon="check" tone="ok">Filed {k.filing?.on} · {k.filing?.by}. Refund status: <b>{k.refundSt ? REFUND_ST.find(r => r[0] === k.refundSt)?.[1] : '—'}</b>.</Note>
        <div className="muted" style={{ fontSize: 12.5, margin: '10px 0' }}>Tell {first} the return is filed and what to expect from the IRS, then close the case.</div>
        <button className="btn pri" onClick={() => run({ api: () => apiPost(`/api/filing/${k.id}/inform`), fn: x => flow.informClient(x, by) }, 'Client informed · case closed')}>Client informed · close case</button>
      </Panel>
    )
  }
  return null
}

function TrackSubmission({ k, run, by, setDialog }) {
  const up = docsUp(k)
  return (
    <Panel title="Track document submission" right={<Pill>{k.status === 'resubmission' ? `Round ${k.round}` : 'Round 1'}</Pill>}>
      <div className="kv">
        <div className="row sb"><span className="fg2">Link opened</span><b>{typeof k.linkOpened === 'number' ? ago(k.linkOpened) : k.linkOpened ? 'Yes' : 'Not yet'}</b></div>
        <div className="row sb"><span className="fg2">Uploaded</span><b className="num">{up} of {k.docs.length}</b></div>
        <div className="bar"><i style={{ width: up / k.docs.length * 100 + '%' }} /></div>
      </div>
      <div className="btns" style={{ marginTop: 12 }}>
        <button className="btn sm ghost" onClick={() => setDialog({ addDoc: true })}><Icon name="plus" />Request another document</button>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>The case moves to Process when the client presses Submit on the upload link above, or when you confirm documents received from external sources.</div>
    </Panel>
  )
}

function Returned({ k, run, by }) {
  const last = k.reviews[k.reviews.length - 1]
  const [ch, setCh] = useState('Phone call')
  const bad = k.docs.filter(d => d.status === 'rejected')
  const [note, setNote] = useState(`Hi ${k.clientName.split(' ')[0]}, please re-upload ${bad.map(d => d.name).join(', ')} using the same secure link. ${bad[0]?.remark || ''}`)
  return (
    <Panel title="Returned by Process · action needed">
      <Note icon="alert" tone="bad"><b>{staffName(last.by)}:</b> {last.remarks}</Note>
      <div className="list" style={{ marginTop: 10 }}>
        {bad.map(d => <div className="li" key={d.id} style={{ alignItems: 'flex-start' }}><span className="pill red">Fix</span><div className="grow"><div className="b">{d.name}</div><div className="s">{d.remark}</div></div></div>)}
      </div>
      <div className="kv" style={{ marginTop: 12 }}>
        <Field label="How did you contact the client?"><select className="inp" value={ch} onChange={e => setCh(e.target.value)}>{['Phone call', 'WhatsApp', 'Email'].map(o => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Message to client (shown in their portal)"><textarea className="inp" value={note} onChange={e => setNote(e.target.value)} /></Field>
        <button className="btn pri" onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/resubmit`, { note, channel: ch }), fn: x => flow.requestResubmission(x, note, ch, by) }, 'Resubmission requested · client notified')}>Client contacted · request resubmission</button>
      </div>
    </Panel>
  )
}

function ProcessReview({ k, run, by }) {
  const pend = k.docs.filter(d => d.status === 'uploaded' || d.status === 'missing').length
  const rej = k.docs.filter(d => d.status === 'rejected').length
  const up = k.docs.filter(d => d.status === 'uploaded').length // uploaded and waiting: these can be approved in one go
  const [pi, setPi] = useState(false)
  const [tally, setTally] = useState(false)
  const [cpaList, setCpaList] = useState(CPAS)
  const [cpa, setCpa] = useState(k.reviewCpa || CPAS[0]?.id || '')
  const [fileNo, setFileNo] = useState(k.fileNo || '')
  const [touched, setTouched] = useState(false) // true once Process types their own file number
  const [oldNos, setOldNos] = useState((k.oldFileNos || []).join(', ')) // optional: the client's file numbers from earlier years
  const [maybe, setMaybe] = useState([]) // earlier files that look like this client
  useEffect(() => { apiGet(`/api/cases/${k.id}/file-info`).then(r => setMaybe(r.possible || []), () => {}) }, [k.id])
  const [remarks, setRemarks] = useState(rej ? 'Please get corrected ' + k.docs.filter(d => d.status === 'rejected').map(d => d.name).join(', ') + ' from the client.' : '')
  const got = k.docs.filter(d => d.file).length
  // Flagging a document fills in the return remarks (until the person types their own).
  const [remarksTyped, setRemarksTyped] = useState(false)
  const flagged = k.docs.filter(d => d.status === 'rejected').map(d => d.name).join(', ')
  useEffect(() => { if (!remarksTyped) setRemarks(flagged ? 'Please get corrected ' + flagged + ' from the client.' : '') }, [flagged])

  useEffect(() => {
    apiGet('/api/cases/meta').then(res => {
      if (res?.cpas?.length) {
        setCpaList(res.cpas)
        if (!k.reviewCpa) setCpa(res.cpas[0].id)
        if (!k.fileNo && res.cpas[0].next_file_no) setFileNo(res.cpas[0].next_file_no) // the chosen CPA's firm numbers the file
      }
    }, () => {})
  }, [])

  const cb = k.cpaBack
  return (
    <Panel title={'Review documents' + (k.round > 1 ? ' · round ' + k.round : '')}>
      {cb && <Note icon="alert" tone="warn"><b>Sent back by {cb.by} (CPA)</b><br />{cb.why}: {cb.remarks}{cb.docs.length > 0 && <><br />Documents: <b>{cb.docs.join(', ')}</b></>}{cb.other && <><br />Also needs: <b>{cb.other}</b></>}<div className="muted" style={{ fontSize: 12, marginTop: 4 }}>{cb.want === 'agent' ? 'The CPA asks you to return it to the agent to collect from the client.' : 'The CPA asks you to check it and send it back.'}</div></Note>}
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 10 }}>Approve or flag each document on the left. {pend ? pend + ' still to check.' : ''}</div>
      <div className="grid g3" style={{ margin: '0 0 12px' }}>
        {[['Approved', docsOk(k), 'ok'], ['Flagged', rej, 'bad'], ['To check', pend, 'muted']].map(([l, v, t]) => (
          <div key={l}><div className={t} style={{ fontSize: 12, fontWeight: 600 }}>{l}</div><div className="b num" style={{ fontSize: 18 }}>{v}</div></div>
        ))}
      </div>
      {up > 0 && <button className="btn pri" style={{ width: '100%', marginBottom: 12 }} onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/docs/approve-all`), fn: x => flow.approveAll(x) }, `${up} document${up === 1 ? '' : 's'} approved`)}><Icon name="check" style={{ width: 14, height: 14 }} />Approve all {up} uploaded document{up === 1 ? '' : 's'}</button>}
      {!rej && <>
        <div className="vchk">
          <div className="t">Verify before moving to CPA</div>
          <label><input type="checkbox" checked={pi} onChange={e => setPi(e.target.checked)} /><span>Personal information verified<small>Name, SSN, date of birth and address on the documents match the client record ({k.clientName}{k.ssn4 ? ' · SSN …' + k.ssn4 : ' · no SSN on file yet'}).</small></span></label>
          <label><input type="checkbox" checked={tally} onChange={e => setTally(e.target.checked)} /><span>Documents count tallied<small>{got} of {k.docs.length} requested documents received.</small></span></label>
        </div>
        <Field label="File number"><input className="inp mono" value={fileNo} onChange={e => { setFileNo(e.target.value); setTouched(true) }} /></Field>
        <Field label="Old file number (optional)">
          <input className="inp mono" value={oldNos} onChange={e => setOldNos(e.target.value)} placeholder="e.g. TP-0379 · separate several with commas" />
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>For clients who filed with us before. Process, the CPA and the client then see last year’s file and who handled it.</div>
          {maybe.filter(m => !oldNos.toUpperCase().split(/[,\s]+/).includes(m.fileNo)).length > 0 && (
            <div className="row gap4" style={{ marginTop: 6, flexWrap: 'wrap' }}><span className="muted" style={{ fontSize: 12 }}>Possible old file:</span>
              {maybe.filter(m => !oldNos.toUpperCase().split(/[,\s]+/).includes(m.fileNo)).slice(0, 3).map(m => (
                <button key={m.fileNo} type="button" className="btn xs soft" title={m.name + ' · ' + m.why} onClick={() => setOldNos(v => (v.trim() ? v.trim().replace(/,$/, '') + ', ' : '') + m.fileNo)}>{m.fileNo} · {m.year} · {m.why}</button>
              ))}
            </div>)}
        </Field>
        <Field label="Forward to CPA">
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
            <select className="inp" style={{ width: '100%' }} value={cpa} onChange={e => { setCpa(e.target.value); if (!k.fileNo && !touched) setFileNo(cpaList.find(c => String(c.id) === e.target.value)?.next_file_no || fileNo) }}>{cpaList.length ? cpaList.map(c => <option key={c.id} value={c.id}>{c.name}</option>) : <option value="">Loading…</option>}</select>
            <button className="btn pri" disabled={pend > 0} onClick={() => {
              if (!pi || !tally) return toast('Tick both checks: personal information verified and documents tallied', 'alert')
              if (!/^[A-Z0-9][A-Z0-9\-/]{2,23}$/i.test(fileNo.trim())) return toast('Enter a valid file number', 'alert')
              run({
                api: () => apiPost(`/api/cases/${k.id}/approve`, { cpa, file_no: fileNo.trim().toUpperCase(), old_files: oldNos.split(/[,\s]+/).filter(Boolean) }),
                fn: x => flow.approveCase(x, cpa, by, fileNo.trim().toUpperCase())
              }, 'Verified and moved to CPA')
            }}>Approve &amp; move to CPA</button>
          </div>
          {pend > 0 && <span className="muted" style={{ fontSize: 12 }}>{up > 0 ? 'Approve the documents first (use Approve all above).' : `${pend} document${pend === 1 ? ' is' : 's are'} still missing from the client.`}</span>}
        </Field>
      </>}
      <Field label="Return to agent with remarks"><textarea className="inp" placeholder="What needs to be corrected?" value={remarks} onChange={e => { setRemarks(e.target.value); setRemarksTyped(true) }} /></Field>
      <button className={'btn' + (rej ? ' dan' : '')} style={{ marginTop: 8 }} onClick={() => {
        if (!remarks.trim()) return toast('Add remarks so the agent knows what to fix', 'alert')
        if (!rej) return toast('Flag at least one document that needs correcting', 'alert')
        run({
          api: () => apiPost(`/api/cases/${k.id}/return`, { remarks: remarks.trim() }),
          fn: x => flow.returnCase(x, remarks.trim(), by)
        }, 'Returned to agent with remarks')
      }}>Return to agent</button>
    </Panel>
  )
}

const BACK_WHY = ['Document missing', 'Document unclear or wrong', 'Document is for the wrong tax year', 'Need more information from the client', 'File type or filing is wrong', 'Other']

// The CPA found something missing or wrong before quoting: the file goes back to Process with remarks.
function SendBack({ k, run, onClose }) {
  return (
    <Modal title={'Send back to Process · ' + k.clientName} submit="Send back to Process" danger onClose={onClose} onSubmit={async v => {
      const remarks = v.rm.trim()
      if (remarks.length < 5) return 'Add remarks so Process knows what to fix.'
      const docs = k.docs.filter(d => v['d_' + d.id] === true).map(d => d.id)
      await run({ api: () => apiPost(`/api/cases/${k.id}/cpa-back`, { why: v.why, remarks, docs, other: v.other.trim(), want: v.want }) }, 'Sent back to Process · they’ve been notified')
    }}>
      <div className="fg2" style={{ fontSize: 13, marginBottom: 8 }}>Process gets the file with your remarks. They fix it or return it to the agent to collect from the client, then it comes back to you.</div>
      <Field label="Reason *"><select className="inp" name="why">{BACK_WHY.map(w => <option key={w}>{w}</option>)}</select></Field>
      <Field label="Which documents? (optional)"><div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>{k.docs.map(d => <label key={d.id} style={{ fontSize: 13 }}><input type="checkbox" name={'d_' + d.id} /> {d.name}</label>)}</div></Field>
      <Field label="Another document needed"><input className="inp" name="other" placeholder="e.g. 1099-B from Robinhood" /></Field>
      <Field label="Remarks for Process *"><textarea className="inp" name="rm" placeholder={`e.g. W-2 uploaded is ${taxYear() - 1}. Need the ${taxYear()} W-2 before I can prepare the estimate.`} /></Field>
      <Field label="What should Process do?"><select className="inp" name="want"><option value="agent">Return it to the agent to get it from the client</option><option value="fix">Check it and send it back to me</option></select></Field>
    </Modal>
  )
}

// The estimate itself is prepared in the panel above Documents; this is the CPA's side panel while it is waiting.
function PrepareEstimate({ k, run }) {
  const [back, setBack] = useState(false)
  return (
    <Panel title="Prepare estimate" right={<button className="btn xs" onClick={() => setBack(true)}>Send back to Process</button>}>
      {back && <SendBack k={k} run={run} onClose={() => setBack(false)} />}
      <div className="muted" style={{ fontSize: 12.5 }}>Review the approved documents, then fill in the <b>Tax planning estimate</b> above the Documents list and send it to Billing. Something missing or wrong? Send it back to Process.</div>
    </Panel>
  )
}

// Billing words the fee lines the client sees. The total can't change; the CPA's own lines are kept.
function ClientCopy({ k, run, onClose }) {
  const cur = k.quote.client
  const [lines, setLines] = useState((cur?.lines || k.quote.lines).map(l => ({ ...l })))
  const total = k.quote.lines.reduce((a, l) => a + l.amt, 0)
  const sum = lines.reduce((a, l) => a + (+l.amt || 0), 0)
  const set = (i, p) => setLines(ls => ls.map((x, n) => (n === i ? { ...x, ...p } : x)))
  return (
    <Modal title={'Edit fee for the client · ' + k.clientName} wide submit="Save client version" onClose={onClose} onSubmit={async v => {
      if (Math.abs(sum - total) > 0.005) return `The lines add up to ${money(sum, 1)} but the CPA’s fee is ${money(total, 1)}.`
      await run({ api: () => apiPost(`/api/cases/${k.id}/client-copy`, { lines: lines.map(l => ({ svc: l.svc, amt: +l.amt })), note: v.note, from_refund: false }) }, 'Client version saved')
    }}>
      <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>This is the version the client sees on their invoice. The CPA’s fee ({money(total, 1)}) stays as it is and is shown on the case beside yours, with what you changed. You can reword and split it; the total must match.</div>
      {lines.map((l, i) => (
        <div className="row" key={i} style={{ flexWrap: 'nowrap', marginBottom: 6 }}>
          <input className="inp" value={l.svc} onChange={e => set(i, { svc: e.target.value })} aria-label="Description" />
          <input className="inp num" type="number" step="0.01" min="0" value={l.amt} onChange={e => set(i, { amt: e.target.value })} style={{ width: 110, textAlign: 'right' }} aria-label="Amount" />
          <button type="button" className="icon-btn" aria-label="Remove line" onClick={() => (lines.length < 2 ? toast('Keep at least one line', 'alert') : setLines(lines.filter((_, n) => n !== i)))}><Icon name="x" /></button>
        </div>
      ))}
      <div className="row sb"><button type="button" className="btn xs ghost" onClick={() => setLines([...lines, { svc: '', amt: '' }])}><Icon name="plus" />Add line</button>
        <b className={'num' + (Math.abs(sum - total) > 0.005 ? ' bad' : '')}>Total {money(sum, 1)} {Math.abs(sum - total) > 0.005 ? `· must be ${money(total, 1)}` : ''}</b></div>
      <Field label="Note for the client (optional)"><textarea className="inp" name="note" defaultValue={cur?.note || ''} placeholder="Anything the client should know about this invoice." /></Field>
    </Modal>
  )
}

function Billing({ k, run, by, onGo }) {
  const [editing, setEditing] = useState(false)
  const [discount, setDiscount] = useState(0)
  const [ch, setCh] = useState('Email + portal')
  const [payLink, setPayLink] = useState('')
  const [useFriend, setUseFriend] = useState(true) // the referral discount can be kept for next year (the client's choice)
  const rules = k.billingRules || {}
  const fee = quoteTotal(k)
  const d = Math.min(fee, Math.max(0, discount))
  const friendAvail = k.friendOff ? Math.max(0, Math.min(k.friendOff, fee - d - 1)) : 0 // a referred friend's automatic discount, on top of Billing's
  const friend = useFriend ? friendAvail : 0
  const min = rules.minFeeOn === false ? null : k.quote.feeMin, max = k.quote.feeMax
  const floorMsg = min != null && fee - d < min - 0.005 ? `Discount too big: the client would pay ${money(fee - d, 1)}, below the minimum fee ${money(min)}. The most you can take off is ${money(Math.max(0, fee - min), 1)}.` : ''
  return (
    <Panel title="Estimate, fee and payment link">
      <EstimateSteps k={k} run={run} onGo={onGo} />
      <div className="tw"><table className="t dense"><thead><tr><th>Fee</th><th className="r">Amount</th></tr></thead>
        <tbody>{k.quote.lines.map(l => <tr key={l.svc}><td>{l.svc}</td><td className="r"><span className="num">{money(l.amt, 1)}</span></td></tr>)}</tbody></table></div>
      <div className="kv" style={{ marginTop: 12 }}>
        <div className="row sb"><span className="fg2">Filing fee (from CPA)</span><b className="num">{money(fee, 1)}</b></div>
        <div className="row sb" style={{ flexWrap: 'nowrap' }}><label className="fg2">Discount ($) <span className="muted" style={{ fontWeight: 400 }}>optional</span></label>
          <input className="inp num" type="number" min="0" step="1" value={discount} onChange={e => setDiscount(+e.target.value || 0)} style={{ width: 100, height: 32, textAlign: 'right' }} /></div>
        {(min != null || max != null) && <div className={'fr-hint ' + (floorMsg ? 'bad' : 'muted')} style={{ fontSize: 12 }}>{floorMsg || `Fee range ${rangeText(min, max)}${min != null ? ' · most you can take off ' + money(Math.max(0, fee - min), 1) : ''}`}</div>}
        <div className="row sb"><span className="fg2">Discount</span><b className="num">{d ? '−' + money(d, 1) : money(0, 1)}</b></div>
        {friendAvail > 0 && <div className="row sb"><label className="fg2 row" style={{ gap: 6 }}><input type="checkbox" checked={useFriend} onChange={e => setUseFriend(e.target.checked)} />Referral discount <span className="muted" style={{ fontWeight: 400 }}>· {useFriend ? 'applied' : 'kept for later'}</span></label><b className={'num' + (useFriend ? ' ok' : ' muted')}>{useFriend ? '−' : ''}{money(friendAvail, 1)}</b></div>}
        <div className="row sb" style={{ borderTop: '1px solid var(--line)', paddingTop: 10 }}><b>Client pays</b><b className="num" style={{ fontSize: 20 }}>{money(fee - d - friend, 1)}</b></div>
      </div>
      {editing && <ClientCopy k={k} run={run} onClose={() => setEditing(false)} />}
      <div className="row sb" style={{ marginTop: 10 }}>
        <span className="muted" style={{ fontSize: 12.5 }}>{k.quote.client?.lines ? 'The client sees your edited version.' : 'The client sees the CPA’s lines.'}</span>
        <span className="btns">
          <button className="btn xs" onClick={() => setEditing(true)}><Icon name="file" />{k.quote.client?.lines ? 'Edit for client' : 'Edit for client'}</button>
          {k.quote.client?.lines && <button className="btn xs ghost" onClick={() => run({ api: () => apiDelete(`/api/cases/${k.id}/client-copy`) }, 'The client sees the CPA version')}>Use CPA version</button>}
        </span>
      </div>
      {k.quote.client?.lines && (
        <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>
          {k.quote.client.stale && <div className="bad">The CPA changed the fee after this was edited. Check the client version before sending.</div>}
          {k.quote.client.lines.map(l => <div key={l.svc}>Client sees: {l.svc} · {money(l.amt, 1)}</div>)}
          {k.quote.client.note && <div>Note: {k.quote.client.note}</div>}
          {k.quote.client.log.slice(0, 3).map((x, i) => <div key={i}>{fdt(Date.parse(x.at))} · {x.by}: {x.changes.join('; ')}</div>)}
        </div>
      )}
      {k.quote.note && <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>CPA note: {k.quote.note}</div>}
      {rules.payLinkLocked
        ? <div className="kv" style={{ marginTop: 10, fontSize: 12.5 }}><div className="row sb"><span className="fg2">Payment link</span><span style={{ overflowWrap: 'anywhere' }}>{rules.defaultPayLink || <span className="muted">none set</span>}</span></div><div className="muted">Set by the Owner (Admin → Case rules).</div></div>
        : <Field label="Payment link (optional)"><input className="inp" type="url" value={payLink} onChange={e => setPayLink(e.target.value)} placeholder={rules.defaultPayLink ? 'Empty = the default link: ' + rules.defaultPayLink : 'https://… your Stripe, PayPal or QuickBooks link'} /></Field>}
      <Field label="Send by"><select className="inp" value={ch} onChange={e => setCh(e.target.value)}>{['Email + portal', 'WhatsApp + portal'].map(o => <option key={o}>{o}</option>)}</select></Field>
      <button className="btn pri" style={{ marginTop: 10 }} onClick={() => {
        if (!(discount >= 0 && discount < fee)) return toast('Discount must be less than the fee', 'alert')
        if (floorMsg) return toast(floorMsg, 'alert')
        if (payLink.trim() && !/^https:\/\/\S+\.\S+/.test(payLink.trim())) return toast('Paste the full payment link, starting with https://', 'alert')
        run({ api: () => apiPost(`/api/cases/${k.id}/invoice`, { discount, channel: ch, pay_link: rules.payLinkLocked ? '' : payLink.trim(), referral_discount: useFriend }), fn: x => flow.shareInvoice(x, discount, ch, by) }, 'Invoice shared with ' + k.clientName)
      }}>Send payment link</button>
    </Panel>
  )
}

// The payment link on a sent invoice: shown to staff, and Billing or the Owner can change it while payment is awaited.
function PayLinkRow({ k, canEdit, run }) {
  const [edit, setEdit] = useState(false)
  const link = k.invoice.payLink || ''
  return (
    <div style={{ padding: '10px 16px 4px', fontSize: 12.5 }}>
      <div className="row sb" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="muted">Payment link</span>
        <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{link ? <a href={link} target="_blank" rel="noopener noreferrer">{link}</a> : <span className="muted">None · Billing shares the ways to pay</span>}</span>
        {canEdit && <button className="btn xs ghost" onClick={() => setEdit(true)}>{link ? 'Change' : 'Add link'}</button>}
      </div>
      {edit && (
        <Modal title="Payment link" submit="Save" onClose={() => setEdit(false)} onSubmit={async v => {
          const value = (v.pay_link || '').trim()
          if (value && !/^https:\/\/\S+\.\S+/.test(value)) return 'Paste the full payment link, starting with https://'
          await run({ api: () => apiPost(`/api/cases/${k.id}/pay-link`, { pay_link: value }) }, value ? 'Payment link saved' : 'Payment link removed')
        }}>
          <Field label="Link the client pays on"><input className="inp" name="pay_link" type="url" defaultValue={link} placeholder="https://…" /></Field>
          <div className="muted" style={{ fontSize: 12 }}>The client sees it in their portal straight away. Leave it empty to remove it.</div>
        </Modal>
      )}
    </div>
  )
}

function ConfirmPayment({ k, run, by }) {
  const [cpaList, setCpaList] = useState(CPAS)
  const [cpa, setCpa] = useState(k.reviewCpa || CPAS[0]?.id || '')
  useEffect(() => {
    apiGet('/api/cases/meta').then(res => {
      if (res?.cpas?.length) {
        setCpaList(res.cpas)
        setCpa(res.cpas.some(c => c.id === k.reviewCpa) ? k.reviewCpa : res.cpas[0].id)
      }
    }, () => {})
  }, [])
  const p = k.invoice.payments[k.invoice.payments.length - 1]
  return (
    <Panel title="Confirm payment and assign CPA">
      <Note icon="check" tone="ok">{money(invPaid(k), 1)} received {ago(p.t)} · {p.method}</Note>
      <Field label="Assign CPA for filing"><select className="inp" value={cpa} onChange={e => setCpa(e.target.value)}>{cpaList.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <button className="btn pri" style={{ marginTop: 10 }} onClick={() => run({ api: () => apiPost(`/api/cases/${k.id}/confirm-payment`, { cpa }), fn: x => flow.confirmPayment(x, cpa, by) }, 'Assigned to ' + (cpaList.find(c => c.id === cpa)?.name || staffName(cpa)) + ' for filing')}>Confirm payment &amp; assign</button>
    </Panel>
  )
}

function Work({ k, run, by }) {
  const [sum, setSum] = useState('Return prepared, reviewed and ready to e-file. Form 8879 generated.')
  const [ins, setIns] = useState(`Ask ${k.clientName.split(' ')[0]} to check email and e-sign Form 8879 today.`)
  return (
    <Panel title="Complete filing work">
      {!k.ssn4 && <Note icon="alert" tone="warn"><b>No SSN on file.</b> “Mark complete” will be blocked until the SSN is added on the lead page (Protected details). Only the Owner can go ahead without it, with a reason.</Note>}
      <div className="kv">
        <Field label="Work summary"><textarea className="inp" value={sum} onChange={e => setSum(e.target.value)} /></Field>
        <Field label="Instructions for support"><textarea className="inp" value={ins} onChange={e => setIns(e.target.value)} /></Field>
        <button className="btn pri" onClick={() => {
          if (!sum.trim() || !ins.trim()) return toast('Add a summary and instructions for support', 'alert')
          run({ api: x => apiPost(`/api/esign/${k.id}/start`, { summary: sum.trim(), instructions: ins.trim(), ...x }), fn: x => flow.completeWork(x, ins.trim(), by) }, 'Support notified · they will get the client’s signature')
        }}>Mark complete &amp; notify support</button>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Support contacts the client for the Form 8879 signature and verifies it before you file.</div>
    </Panel>
  )
}

function Esign({ k, run, by }) {
  const signed = k.esign.status === 'signed'
  const [ch, setCh] = useState('Phone call')
  const [note, setNote] = useState('Asked to check inbox and sign today')
  const [name, setName] = useState(k.clientName)
  const [via, setVia] = useState('Email')
  const post = (step, body) => () => apiPost(`/api/esign/${k.id}/${step}`, body)
  return (
    <Panel title="E-signature">
      <div className="row sb"><span className="fg2">Signature status</span>
        <Pill tone={signed ? 'green' : 'amber'} dot={!signed}>{signed ? 'Signed ' + ago(k.esign.signedAt) : 'Sent ' + ago(k.esign.sentAt) + ' · not signed'}</Pill></div>
      {k.supportNote && <div style={{ marginTop: 10 }}><Note icon="brief" tone="blue"><b>CPA instructions:</b> {k.supportNote}</Note></div>}
      {k.esign.locked && (
        <div style={{ marginTop: 10 }}>
          <Note icon="lock" tone="warn"><b>Signing is locked.</b> The client typed the wrong name {k.esign.wrongNames} times on Form 8879. Confirm who they are (for example on a call to their registered number), then unlock.</Note>
          <button className="btn pri" style={{ marginTop: 8 }} onClick={() => {
            const how = window.prompt('How did you confirm who they are? Type one: Call to registered mobile / Video call / Email from registered address / In person', 'Call to registered mobile')
            if (how) run({ api: post('unlock', { how: how.trim() }) }, 'Signing unlocked · the client can sign again')
          }}>Unlock signing</button>
        </div>
      )}
      {signed ? (
        <div className="kv" style={{ marginTop: 12 }}>
          <div><div className="k">Signed as</div><div className="sig">{k.esign.sig}</div></div>
          <div className="muted" style={{ fontSize: 12 }}>{fdt(k.esign.signedAt)}{k.esign.via ? ' · received by ' + k.esign.via.toLowerCase() : ''} · saved in the audit log</div>
          <button className="btn pri" onClick={() => run({ api: post('verify') }, 'Signature verified · ' + staffName(k.execCpa) + ' notified')}>Verify signature &amp; notify CPA</button>
        </div>
      ) : (
        <div className="kv" style={{ marginTop: 12 }}>
          <Field label="Contact the client"><select className="inp" value={ch} onChange={e => setCh(e.target.value)}>{['Phone call', 'WhatsApp', 'Email'].map(o => <option key={o}>{o}</option>)}</select></Field>
          <Field label="Note"><input className="inp" value={note} onChange={e => setNote(e.target.value)} /></Field>
          <div className="btns">
            <button className="btn pri" onClick={() => run({ api: post('contact', { channel: ch, note: note.trim() }) }, 'Contact logged')}>Log contact</button>
          </div>
          {k.esign.contacts.length > 0 && <><div className="hr" /><div className="sub-h">Contact log</div>
            {k.esign.contacts.map((x, i) => <div className="li" key={i} style={{ padding: '6px 0' }}><span className="grow">{x.channel} · {x.note}{x.by ? ' · ' + x.by : ''}</span><span className="s">{ago(x.t)}</span></div>)}</>}
          <div className="hr" />
          <div className="sub-h">Client returned the signed form?</div>
          <Field label="Name they signed with"><input className="inp" value={name} onChange={e => setName(e.target.value)} /></Field>
          <Field label="Received by"><select className="inp" value={via} onChange={e => setVia(e.target.value)}>{['Email', 'WhatsApp', 'In person', 'Client portal'].map(o => <option key={o}>{o}</option>)}</select></Field>
          <button className="btn soft" onClick={() => run({ api: post('signed', { name: name.trim(), via }) }, k.clientName.split(' ')[0] + '’s signature recorded')}>Record signature</button>
        </div>
      )}
    </Panel>
  )
}

function FileReturn({ k, run, by }) {
  const [rs, setRs] = useState(/State/.test(k.ret) ? 'refund' : 'refund')
  const [paper, setPaper] = useState('0')
  const [c1, setC1] = useState(false)
  const [c2, setC2] = useState(false)
  const [err, setErr] = useState(false)
  return (
    <Panel title="File the return">
      {!k.ssn4 && <Note icon="alert" tone="warn"><b>No SSN on file.</b> “Mark filed” will be blocked until the SSN is added on the lead page (Protected details). Only the Owner can go ahead without it, with a reason.</Note>}
      <div className="gate ok"><Icon name="check" /><span>Payment confirmed</span></div>
      <div className="gate ok"><Icon name="check" /><span>Signature verified by support</span></div>
      <div className="kv2" style={{ marginTop: 8 }}>
        <Field label="Refund status"><select className="inp" value={rs} onChange={e => setRs(e.target.value)}>{REFUND_ST.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        <Field label="Filed by"><select className="inp" value={paper} onChange={e => setPaper(e.target.value)}><option value="0">E-file</option><option value="1">Paper filing</option></select></Field>
      </div>
      <label className="cb" style={{ padding: '7px 0' }}><input type="checkbox" className="chk" checked={c1} onChange={e => setC1(e.target.checked)} /> E-file submitted and accepted</label>
      <label className="cb" style={{ padding: '7px 0' }}><input type="checkbox" className="chk" checked={c2} onChange={e => setC2(e.target.checked)} /> Copy of the return shared in the portal</label>
      {err && <span className="err" role="alert">Confirm both items to mark filed.</span>}
      <button className="btn pri" style={{ marginTop: 10 }} onClick={() => (c1 && c2 ? run({ api: x => apiPost(`/api/filing/${k.id}/file`, { refund_status: rs, paper: paper === '1', e_filed: c1, copy_shared: c2, ...x }), fn: x => flow.markFiled(x, rs, paper === '1', by) }, 'Marked filed · support will inform the client') : setErr(true))}>Mark filed</button>
    </Panel>
  )
}

function FlagDoc({ doc, onClose, onFlag }) {
  return (
    <Modal title={'Flag ' + doc.name} submit="Flag document" danger onClose={onClose} onSubmit={v => onFlag(v.r + (v.x ? ' ' + v.x : ''))}>
      <Field label="What needs correcting?"><select className="inp" name="r">{FLAG_REASONS.map(r => <option key={r}>{r}</option>)}</select></Field>
      <Field label="Extra detail (optional)"><input className="inp" name="x" /></Field>
    </Modal>
  )
}

function ViewDoc({ doc, k, onClose }) {
  return (
    <Modal title={doc.name} submit={null} onClose={onClose}>
      <div className="doc"><div className="paper">
        <div className="row sb"><b>{doc.name}</b><span className="muted">Tax year {k.taxYear || taxYear()}</span></div>
        <div className="hr" />
        <div className="kv2" style={{ fontSize: 12.5 }}>
          <div><span className="muted">Taxpayer</span><div>{k.clientName}</div></div>
          <div><span className="muted">SSN</span><div className="mono">{k.ssn4 ? '███-██-' + k.ssn4 : 'Not on file'}</div></div>
        </div>
      </div></div>
      <div className="muted" style={{ fontSize: 12 }}>{doc.file} · v{doc.ver} · redacted copy</div>
    </Modal>
  )
}

function AddDoc({ k, onClose, onAdd }) {
  const [library, setLibrary] = useState(DOC_LIBRARY)
  useEffect(() => { apiGet('/api/cases/meta').then(m => m.doc_library?.length && setLibrary(m.doc_library), () => {}) }, [])
  return (
    <Modal title="Request another document" submit="Add to checklist" onClose={onClose} onSubmit={v => {
      const n = v.d === 'Other' ? v.o.trim() : v.d
      if (!n) return 'Name the document.'
      onAdd(n)
    }}>
      <Field label="Document"><select className="inp" name="d">{library.filter(d => !k.docs.some(x => x.name === d)).concat(['Other']).map(d => <option key={d}>{d}</option>)}</select></Field>
      <Field label="If other, name it"><input className="inp" name="o" /></Field>
    </Modal>
  )
}

function RecordPayment({ k, onClose, onPay }) {
  const due = invTotal(k) - invPaid(k)
  return (
    <Modal title={'Record payment · ' + k.invoice.id} submit="Record payment" onClose={onClose} onSubmit={v => {
      const a = +v.a
      if (!(a > 0)) return 'Enter an amount.'
      if (a > due + 0.01) return 'That’s more than the balance of ' + money(due, 1) + '.'
      onPay(a, v.m)
    }}>
      <div className="kv2">
        <Field label="Amount ($)"><input className="inp" type="number" step="0.01" name="a" defaultValue={due.toFixed(2)} /></Field>
        <Field label="Method"><select className="inp" name="m">{['Bank transfer', 'Zelle', 'Wise', 'Razorpay', 'Cheque'].map(o => <option key={o}>{o}</option>)}</select></Field>
      </div>
    </Modal>
  )
}
