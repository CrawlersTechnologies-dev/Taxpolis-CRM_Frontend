import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, apiDownload, apiGet, apiPost, apiPut } from '../api'
import { Note, Panel, toast } from '../ui'
import UploadQuestionnaire from '../UploadQuestionnaire.jsx'

// The questionnaire component talks to the upload link; here it talks to the signed-in client's own sheet.
const portalCall = async (method, _token, _path, _body, json) => (method === 'GET' ? apiGet('/api/portal/sheet') : apiPut('/api/portal/sheet', json))

function FamilyProgress({ f }) {
  const tick = (ok, yes, no) => <span className={ok ? 'ok' : 'muted'}>{ok ? '✓ ' + yes : no}</span>
  return (
    <Note icon="lock" tone={f.complete ? 'ok' : 'blue'}>
      <b>Family SSN / ITIN: {f.have} of {f.need} on file</b>
      {f.missing > 0 && <> · we still need {f.missing === 1 ? 'one number' : f.missing + ' numbers'}{f.spouse ? ' (you, your spouse' + (f.dependants ? ' and dependants' : '') + ')' : f.dependants ? ' (you and your dependants)' : ''}</>}
      <div style={{ fontSize: 12.5, marginTop: 3 }}>{tick(f.us_address, 'US address', 'US address needed')} · {tick(f.india_address, 'India address', 'India address (if you have one)')}</div>
      <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>Numbers are stored encrypted and only the last 4 digits are shown after saving. Add them in the sections below.</div>
    </Note>
  )
}

// My details → tax notes sheet: the client fills it in the portal (saved as they go), or downloads the Excel sheet, fills it and uploads it again.
export default function TaxNotes() {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const [version, setVersion] = useState(0)
  const [problems, setProblems] = useState(null)
  const [busy, setBusy] = useState(false)
  const [family, setFamily] = useState(null)
  const file = useRef(null)
  useEffect(() => { apiGet('/api/portal/sheet').then(setInfo, setError) }, [])
  const noop = useCallback(() => {}, [])

  if (error) return <Panel title="Tax notes sheet"><div className="muted" style={{ fontSize: 13 }}>{error.message}</div></Panel>
  if (!info) return <div className="skel" style={{ height: 120 }} />

  const upload = async f => {
    if (!f) return
    setBusy(true); setProblems(null)
    const body = new FormData()
    body.append('file', f)
    try {
      await apiPost('/api/portal/sheet/import', body)
      toast('Your sheet was uploaded and saved', 'check')
      setVersion(v => v + 1)
    } catch (e) {
      setProblems({ message: e.message, list: e instanceof ApiError ? e.data?.problems || [] : [] })
    } finally { setBusy(false); file.current.value = '' }
  }

  return (
    <Panel title={`Your tax notes sheet · ${info.tax_year}`}>
      <div className="fg2" style={{ fontSize: 13, marginBottom: 10 }}>
        {info.editable ? 'Fill it in here, or download the Excel sheet, fill it in and upload it back. You can change it any time before your return is filed, and your team is told.' : 'Your return is filed, so the sheet is locked. Tell our support team if something changed.'}
      </div>
      <div className="btns" style={{ marginBottom: 12 }}>
        <button className="btn" onClick={() => apiDownload('/api/portal/sheet/export', `taxpolis_tax_notes_${info.tax_year}.xlsx`).catch(e => toast(e.message, 'alert'))}>Download Excel sheet</button>
        {info.editable && <>
          <button className="btn" disabled={busy} onClick={() => file.current.click()}>{busy ? 'Checking…' : 'Upload filled sheet'}</button>
          <input ref={file} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e => upload(e.target.files[0])} />
        </>}
      </div>
      {problems && (
        <Note icon="alert" tone="warn"><b>{problems.message}</b>{problems.list.length > 0 && <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>{problems.list.map((p, i) => <li key={i}>{p}</li>)}</ul>}</Note>
      )}
      {(family || info.family) && <FamilyProgress f={family || info.family} />}
      <UploadQuestionnaire key={version} call={portalCall} token="me" locked={!info.editable} onComplete={noop} onData={r => setFamily(r.family)} />
    </Panel>
  )
}
