import { useEffect, useRef, useState } from 'react'
import { apiBlob, apiGet, apiPost } from '../api'
import { Icon, Panel, Pill, toast } from '../ui'

const KEYS = ['lead', 'old', 'file', 'staff', 'date', 'name', 'phone', 'email', 'filing', 'ftype', 'ref', 'refund', 'efile']

// Import from Google Sheets: paste rows copied from a sheet. Filed files go to the Filed archive; open ones become leads. Owner only.
// Every row is checked first, and checked again on the server when you import.
export default function SheetImport({ head }) {
  const [text, setText] = useState('')
  const [data, setData] = useState(null)
  const [sample, setSample] = useState('')
  const [makeLeads, setMakeLeads] = useState(true)
  const [busy, setBusy] = useState(false)
  const fileInput = useRef(null)
  const sampleExcel = async () => {
    try {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await apiBlob('/api/admin/sheet-import/sample')), download: 'taxpolis_sheet_import_sample.xlsx' })
      a.click(); URL.revokeObjectURL(a.href)
    } catch (e) { toast(e.message, 'alert') }
  }
  const fromExcel = async f => {
    if (!f) return
    setBusy(true)
    const body = new FormData()
    body.append('file', f)
    try {
      const { text: t } = await apiPost('/api/admin/sheet-import/excel', body)
      setText(t); setData(await apiPost('/api/admin/sheet-import/check', { text: t }))
    } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) }
  }
  useEffect(() => { apiGet('/api/admin/sheet-import/check').then(r => setSample(r.sample), () => {}) }, [])

  const check = async () => {
    setBusy(true)
    try { setData(await apiPost('/api/admin/sheet-import/check', { text })) } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) }
  }
  const ready = data ? data.rows.filter(r => !r.issues.length) : []
  const doImport = async () => {
    setBusy(true)
    try {
      const r = await apiPost('/api/admin/sheet-import', { text, make_leads: makeLeads })
      setData(null); setText('')
      toast(`Imported · ${r.archived} files to the archive, ${r.leads} new leads${r.skipped ? `, ${r.skipped} skipped` : ''}`, 'upload')
    } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) }
  }

  return (
    <>
      {head()}
      <div className="grid g21">
        <div className="stack">
          <Panel title="Paste your sheet">
            <textarea className="inp mono" style={{ minHeight: 180, fontSize: 12 }} aria-label="Pasted sheet" value={text} onChange={e => { setText(e.target.value); setData(null) }}
              placeholder={'LEAD ID\tOLD FILE NO\tFILE NO\tSTAFF\tDATE\tNAME\tCONTACT\tMAIL\tREMARKS\tREFERRED BY\tREFUND STATUS\tEFILE STATUS'} />
            <div className="btns" style={{ marginTop: 10 }}>
              <button className="btn pri" disabled={busy || !text.trim()} onClick={check}>Check rows</button>
              <button className="btn" disabled={busy} onClick={() => fileInput.current.click()}><Icon name="upload" />Upload Excel or CSV</button>
              <button className="btn ghost" onClick={sampleExcel}><Icon name="file" />Download sample Excel</button>
              <button className="btn ghost" disabled={!sample} onClick={() => { setText(sample); setData(null) }}>Use sample</button>
              <input ref={fileInput} type="file" accept=".xlsx,.csv" hidden onChange={e => { fromExcel(e.target.files[0]); e.target.value = '' }} />
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>The first row must be the headings (a title row above them is fine). Bringing in existing clients so they get portal logins? Use Admin → Client logins.</div>
          </Panel>
          {data && (
            <Panel title={`${data.rows.length} rows · ${ready.length} ready`}>
              <div className="imp-tb"><table className="t dense">
                <thead><tr>{['Row', 'Lead ID', 'Old file', 'File no', 'Name', 'Staff', 'Filing', 'Refund', 'Becomes', 'Check'].map(h => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {data.rows.map(r => (
                    <tr key={r.row}>
                      <td className="muted">{r.row}</td><td className="mono">{r.lead || '—'}</td><td className="mono">{r.old || '—'}</td><td className="mono">{r.file || '—'}</td><td>{r.name}</td><td>{r.staff}</td>
                      <td><span className={'fl-chip' + (r.kind === 'AMD' ? ' amd' : '')}>{r.kind}-{r.year}</span></td><td>{r.refund || '—'}</td>
                      <td>{r.action === 'archive' ? 'Archived file' : 'New lead'}</td>
                      <td>{r.issues.length ? <span className="bad" style={{ fontSize: 12 }}>{r.issues.join(', ')}</span> : <Pill tone="green">OK</Pill>}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              {data.truncated && <div className="bad" style={{ fontSize: 12.5, marginTop: 8 }}>Only the first 1000 rows are read. Import the rest in a second go.</div>}
              <label className="cb" style={{ marginTop: 12 }}><input type="checkbox" className="chk" checked={makeLeads} onChange={e => setMakeLeads(e.target.checked)} /> Create leads for rows that aren’t filed yet ({data.leads} ready)</label>
              <div className="btns" style={{ marginTop: 10 }}><button className="btn pri" disabled={busy || !ready.length} onClick={doImport}>Import {ready.length} rows</button></div>
              <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Rows with a problem are skipped. Fix them in the sheet and import them again.</div>
            </Panel>
          )}
        </div>
        <div className="stack">
          <Panel title="Columns we recognise">
            <div className="fg2" style={{ fontSize: 12.5, lineHeight: 1.7 }}>Lead ID · Old file no · File no · Staff · Date · Name · Contact · Mail · Remarks / Filing (REG-2025, AMD-2023…) · File type · Referred by · Refund status · E-file status</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Column order doesn’t matter. Brackets like (TP-0751) are removed. Tab-separated (copied from a sheet) or comma-separated both work.</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>A row becomes an archived file when it is e-filed, has a file number, or is for an earlier tax year. Otherwise it becomes a lead, given to the agent named in Staff.</div>
          </Panel>
          {data && (
            <Panel title="Matched columns">
              {KEYS.map(k => <div className="row sb" key={k} style={{ fontSize: 12.5, padding: '3px 0' }}><span className="muted">{k}</span><span>{data.map[k] != null ? data.map[k] : <span className="faint">—</span>}</span></div>)}
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
