import { useCallback, useRef, useState } from 'react'
import { ApiError, apiDelete, apiDownload, apiGet, apiPost, apiPut } from '../api'
import { Modal, Note, toast } from '../ui'
import UploadQuestionnaire from '../UploadQuestionnaire.jsx'

// Quick reasons for skipping the details (the agent can also write their own).
const REASONS = ['Returning client: we have last year’s details', 'Client will send the details by Excel / email', 'Team will fill in the details from earlier records']

// "Take details": the agent fills in the client's tax questionnaire while talking to them. It is the client's own form,
// saved to the same place (encrypted), so what the agent types is what the client would see in their link.
// It is not compulsory: the agent can skip it with a reason (the team fills it in), or upload a filled questionnaire Excel instead.
export default function TakeDetails({ lead, onClose, onChanged }) {
  const id = lead.case.id
  const base = `/api/cases/${id}/questionnaire/fill`
  const call = useCallback((method, _token, _path, _form, body) => (method === 'GET' ? apiGet(base) : apiPut(base, body)), [base])
  const [locked, setLocked] = useState(false)
  const [skipped, setSkipped] = useState(null)
  const [skipping, setSkipping] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState(null)
  const [version, setVersion] = useState(0)
  const file = useRef(null)

  const onData = useCallback(r => { setLocked(r.editable === false); setSkipped(r.skipped || null) }, [])

  const skip = async () => {
    if (!reason.trim()) { toast('Write why the details are not being taken', 'alert'); return }
    setBusy(true)
    try {
      const r = await apiPost(`/api/cases/${id}/questionnaire/skip`, { reason: reason.trim() })
      setSkipped(r.skipped); setSkipping(false); setReason('')
      toast('Details skipped · the case can move on without them', 'check'); onChanged?.()
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  const unskip = async () => {
    setBusy(true)
    try { const r = await apiDelete(`/api/cases/${id}/questionnaire/skip`); setSkipped(r.skipped || null); toast('Skip undone', 'check'); onChanged?.() } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  const upload = async f => {
    if (!f) return
    setBusy(true); setProblems(null)
    const body = new FormData()
    body.append('file', f)
    try {
      await apiPost(`/api/cases/${id}/questionnaire/fill/import`, body)
      toast('Questionnaire Excel uploaded and saved', 'check'); setVersion(v => v + 1); onChanged?.()
    } catch (e) {
      setProblems({ message: e.message, list: e instanceof ApiError ? e.data?.problems || [] : [] })
    } finally { setBusy(false); if (file.current) file.current.value = '' }
  }

  return (
    <Modal title={`Take details · ${lead.name}`} submit={null} wide portal onClose={onClose}>
      {!locked && (
        <div className="btns" style={{ marginBottom: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn" disabled={busy} onClick={() => apiDownload(`${base}/export`, `${id}_tax_notes.xlsx`).catch(e => toast(e.message, 'alert'))}>Download Excel</button>
          <button type="button" className="btn" disabled={busy} onClick={() => file.current.click()}>{busy ? 'Please wait…' : 'Upload questionnaire Excel'}</button>
          <input ref={file} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e => upload(e.target.files[0])} />
          {!skipped && <button type="button" className="btn ghost" disabled={busy} onClick={() => setSkipping(s => !s)}>Skip details</button>}
        </div>
      )}
      {skipped && (
        <Note icon="check">
          <b>Details skipped</b> by {skipped.by}: {skipped.reason}. The case can move on without the questionnaire; the team fills it in.
          {!locked && <> <button type="button" className="btn xs ghost" disabled={busy} onClick={unskip}>Undo skip</button></>}
        </Note>
      )}
      {skipping && !skipped && (
        <div className="field" style={{ marginBottom: 12 }}>
          <label>Why are the details not being taken?</label>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6, marginBottom: 6 }}>
            {REASONS.map(r => <button key={r} type="button" className="btn xs ghost" onClick={() => setReason(r)}>{r}</button>)}
          </div>
          <textarea className="inp" rows={2} maxLength={300} value={reason} placeholder="For example: returning client, we have his details from last year" onChange={e => setReason(e.target.value)} />
          <div className="btns" style={{ marginTop: 6 }}>
            <button type="button" className="btn pri" disabled={busy || !reason.trim()} onClick={skip}>Skip details</button>
            <button type="button" className="btn ghost" onClick={() => { setSkipping(false); setReason('') }}>Cancel</button>
          </div>
        </div>
      )}
      {problems && (
        <Note icon="alert" tone="warn"><b>{problems.message}</b>{problems.list.length > 0 && <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>{problems.list.map((p, i) => <li key={i}>{p}</li>)}</ul>}</Note>
      )}
      <UploadQuestionnaire key={version} call={call} token="agent" searchable locked={locked} lockedLabel="Locked · return filed"
        title="Client details" intro={`You are filling this in for ${lead.name} while you talk. Answers are saved as you go and stored encrypted; SSN and ITIN numbers show masked once saved. Never read a number out on a message or write it in remarks. Not compulsory: you can skip it with a reason, or upload a filled questionnaire Excel.`}
        onData={onData} onComplete={() => onChanged?.()} />
    </Modal>
  )
}
