import { useEffect, useRef, useState } from 'react'
import { apiBlob, apiGet, apiPost } from '../api'
import { Field, Icon, Note, Panel, Pill, toast } from '../ui'

const STEPS = ['Upload', 'Check duplicates', 'Assign & import']

function Steps({ current }) {
  return (
    <div className="steps">
      {STEPS.map((s, i) => (
        <div key={s} className={'step' + (i < current ? ' done' : i === current ? ' cur' : '')}><i /><span>{s}</span></div>
      ))}
    </div>
  )
}

// The prototype's Upload leads screen: choose or drop a CSV (or use the
// sample), see what happens to each row, then import the new ones and
// optionally assign them. The server checks every row; nothing is saved
// until "Import".
export default function ImportScreen({ head, onGo }) {
  const [file, setFile] = useState(null) // kept: the import sends the same file again
  const [preview, setPreview] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [over, setOver] = useState(false)
  const [agents, setAgents] = useState([])
  const [assign, setAssign] = useState('')
  const input = useRef(null)

  useEffect(() => { apiGet('/api/leads/meta').then(m => setAgents(m.agents), () => {}) }, [])

  async function check(f) {
    if (!f) return
    if (!/\.(csv|xlsx)$/i.test(f.name) && f.type !== 'text/csv') {
      setError(`“${f.name}” is not an Excel (.xlsx) or CSV file. Save the sheet as Excel or CSV and try again.`)
      return
    }
    setBusy(true)
    setError('')
    const body = new FormData()
    body.append('file', f)
    try {
      setPreview(await apiPost('/api/leads/import/preview', body))
      setFile(f)
    } catch (err) {
      setError(err.message)
      setPreview(null)
    } finally {
      setBusy(false)
    }
  }

  async function useSample() {
    try {
      const blob = await apiBlob('/api/leads/import/sample?type=xlsx')
      check(new File([blob], 'taxpolis_leads_sample.xlsx', { type: blob.type }))
    } catch {
      toast('Couldn’t load the sample file', 'alert')
    }
  }

  async function downloadTemplate() {
    try {
      const blob = await apiBlob('/api/leads/import/sample?type=template')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'taxpolis_leads_template.xlsx'
      a.style.display = 'none'
      document.body.appendChild(a); a.click()
      setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href) }, 60000)
    } catch {
      toast('Couldn’t download the demo Excel', 'alert')
    }
  }

  async function runImport() {
    setBusy(true)
    const body = new FormData()
    body.append('file', file)
    body.append('assign', assign)
    try {
      const r = await apiPost('/api/leads/import', body)
      toast(`${r.imported} lead${r.imported === 1 ? '' : 's'} imported${assign ? ' and assigned' : ''}${r.updated ? ` · ${r.updated} existing client${r.updated === 1 ? '' : 's'} got file numbers or details added` : ''}`)
      onGo('leads')
    } catch (err) {
      toast(err.message, 'alert')
      setBusy(false)
    }
  }

  const reset = () => { setPreview(null); setFile(null); setError(''); setAssign('') }

  if (!preview) {
    return (
      <>
        {head()}
        <Steps current={0} />
        {error && <div style={{ marginBottom: 12 }}><Note tone="bad" icon="alert">{error}</Note></div>}
        <label className={'dz' + (over ? ' over' : '')} style={{ padding: 40 }}
          onDragOver={e => { e.preventDefault(); setOver(true) }} onDragEnter={e => { e.preventDefault(); setOver(true) }}
          onDragLeave={e => { e.preventDefault(); setOver(false) }}
          onDrop={e => { e.preventDefault(); setOver(false); check(e.dataTransfer.files[0]) }}>
          <Icon name="upload" style={{ width: 26, height: 26 }} />
          <div className="b" style={{ marginTop: 8, fontSize: 15 }}>{busy ? 'Checking the file…' : 'Drop an Excel or CSV file here or click to choose'}</div>
          <div style={{ fontSize: '12.5px', marginTop: 4 }}>Columns: name, mobile, email, alternate mobile, alternate email, visa, state, <b>source</b></div>
          <div style={{ fontSize: '12.5px', marginTop: 2 }}>The <b>source</b> (Meta Ads, Referral, Google Ads…) sets each lead’s category and its ID (MT-1000, REF-1000…). No source means CSV import (IMP-…).</div>
          <div style={{ fontSize: '12.5px', marginTop: 2 }}>Optional column <b>Lead ID</b>: your own ID is used as given, and its letters (like WB-2001) pick the source. Leave it empty and the CRM makes one.</div>
          <input ref={input} type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden onChange={e => { check(e.target.files[0]); e.target.value = '' }} />
        </label>
        <div style={{ textAlign: 'center', marginTop: 14 }}>
          <button className="btn pri" disabled={busy} onClick={downloadTemplate}><Icon name="file" />Download demo Excel (fill it and upload)</button>{' '}
          <button className="btn soft" disabled={busy} onClick={useSample}>Try the sample file</button>
        </div>
      </>
    )
  }

  const { counts, rows } = preview
  const tone = { new: 'green', duplicate: 'red', invalid: 'amber' }
  return (
    <>
      {head()}
      <Steps current={1} />
      <div className="kpis">
        <div className="kpi"><div className="l">Rows</div><div className="v">{counts.rows}</div><div className="d n">{preview.file_name}</div></div>
        <div className="kpi"><div className="l">New</div><div className="v">{counts.new}</div></div>
        <div className="kpi"><div className="l">Duplicates</div><div className="v">{counts.duplicate}</div><div className="d n">{preview.adds_to_existing ? `not added again · ${preview.adds_to_existing} get file numbers or details added` : 'will be skipped'}</div></div>
        {counts.invalid > 0 && <div className="kpi"><div className="l">Problems</div><div className="v">{counts.invalid}</div><div className="d n">will be skipped</div></div>}
      </div>
      {preview.columns && <ColumnsNote c={preview.columns} />}
      <div className="grid g21">
        <Panel title="Preview" flush>
          <div className="tw"><table className="t">
            <thead><tr><th>Lead ID</th><th>File no</th><th>Source</th><th>Name</th><th>Phone</th><th>Email</th><th>Visa</th><th>State</th><th>Result</th></tr></thead>
            <tbody>
              {rows.slice(0, 500).map(r => (
                <tr key={r.row}>
                  <td>{r.lead_id ? <span className="mono">{r.lead_id}</span> : <span className="muted">auto · {r.prefix}</span>}</td>
                  <td className="mono">{r.file_nos || <span className="muted">—</span>}</td>
                  <td>{r.source || <span className="muted">—</span>}</td>
                  <td><span className="nm">{r.name || <span className="muted">(no name)</span>}</span></td>
                  <td><span className="mono">{r.phone}</span></td>
                  <td>{r.email || <span className="muted">—</span>}</td>
                  <td>{r.visa || r.visa_raw}</td>
                  <td>{r.state}</td>
                  <td><Pill tone={tone[r.result]}>{r.result === 'new' ? 'New' : r.detail}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table></div>
          {rows.length > 500 && <div className="muted" style={{ fontSize: 12, padding: '8px 16px' }}>Showing the first 500 of {rows.length.toLocaleString()} rows. All of them are checked and imported.</div>}
        </Panel>
        <Panel title="Assign & import">
          <Field label="Assign new leads to">
            <select className="inp" value={assign} onChange={e => setAssign(e.target.value)}>
              <option value="">Leave unassigned</option>
              {agents.length > 1 && <option value="split">Split evenly between agents</option>}
              {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Field>
          <div className="btns" style={{ marginTop: 14 }}>
            <button className="btn pri" disabled={!counts.new || busy} onClick={runImport}>
              {busy ? 'Importing…' : `Import ${counts.new} lead${counts.new === 1 ? '' : 's'}`}
            </button>
            <button className="btn ghost" disabled={busy} onClick={reset}>Start over</button>
          </div>
        </Panel>
      </div>
    </>
  )
}

// Which columns of the sheet go where: file numbers, other details kept on each lead, and private ones left out.
function ColumnsNote({ c }) {
  return (
    <div className="muted" style={{ fontSize: 12.5, margin: '0 0 12px', lineHeight: 1.7 }}>
      <div><b>File numbers from:</b> {c.file_numbers.length ? c.file_numbers.join(', ') : 'no file number column found (name it “File no”)'}</div>
      {c.kept.length > 0 && <div><b>Also kept on each lead:</b> {c.kept.join(', ')}</div>}
      {c.not_imported.length > 0 && <div style={{ color: 'var(--red)' }}><b>Not imported (private, add it in the lead’s protected details):</b> {c.not_imported.join(', ')}</div>}
    </div>
  )
}
