import { useState } from 'react'
import { useDemo } from '../demo/store'
import { IMP_KEYS, SAMPLE_SHEET, parseSheet } from '../demo/admin'
import { AGENTS, DAY } from '../demo/people'
import { Panel, Pill, toast } from '../ui'

// Import from Google Sheets (demo data): paste rows copied from a sheet; past files go to the archive, open leads are created.
export default function SheetImport({ head }) {
  const [cases] = useDemo('cases')
  const [past, setPast] = useDemo('pastCases')
  const [leads, setLeads] = useDemo('leads')
  const [srcs] = useDemo('srcIds')
  const [, setAudit] = useDemo('audit')
  const [text, setText] = useState('')
  const [data, setData] = useState(null)
  const [makeLeads, setMakeLeads] = useState(true)

  const check = () => {
    const files = [...cases.map(k => k.fileNo).filter(Boolean), ...past.map(p => p.fileNo)]
    const d = parseSheet(text, files)
    if (!d) return toast('Paste the header row and at least one row', 'alert')
    setData(d)
  }
  const ready = data ? data.rows.filter(r => !r.issues.length) : []
  const agentOf = n => AGENTS.find(a => a.name.split(' ')[0].toLowerCase() === String(n).split('/')[0].trim().toLowerCase())?.id || null

  const doImport = () => {
    let archived = 0, created = 0
    const newPast = [], newLeads = []
    ready.forEach(r => {
      const filed = /done|filed/i.test(r.efile) || r.year < 2025
      if (filed || r.file) {
        newPast.push({ fileNo: r.file || r.old, year: r.year, name: r.name, ret: `${r.kind}-${r.year}${r.ftype ? ' · ' + r.ftype : ''}`, filed: filed ? Date.now() - 200 * DAY : null, refundSt: r.refund,
          agent: agentOf(r.staff), note: (r.ref ? `Referred by ${r.ref}. ` : '') + (r.old ? `Old file no ${r.old}.` : ''), lead: r.lead, imported: true })
        archived++
      } else if (makeLeads && !leads.some(x => x.id === r.lead) && !newLeads.some(x => x.id === r.lead)) {
        const px = r.lead.split('-')[0] || 'IMP'
        newLeads.push({ id: r.lead || 'L-' + (leads.length + 2000 + created), name: r.name, phone: r.phone, state: 'Texas', visa: 'H1B', status: 'new', owner: agentOf(r.staff), created: Date.now(), consent: { call: true, wa: true },
          notes: (r.ref ? `Referred by ${r.ref}. ` : '') + `Imported from Google Sheets (${srcs.find(s => s.px === px)?.label || 'CSV import'})`, calls: [], callbackAt: null, caseId: null, referredBy: null })
        created++
      }
    })
    setPast(l => [...newPast, ...l]); setLeads(l => [...newLeads, ...l])
    setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev: 'Imported from Google Sheets', rec: `${archived} archived files · ${created} leads`, res: 'ok', ip: '103.211.18.40' }, ...a])
    setData(null); setText('')
    toast(`Imported · ${archived} files to the archive, ${created} new leads`, 'upload')
  }

  return (
    <>
      {head()}
      <div className="grid g21">
        <div className="stack">
          <Panel title="Paste your sheet">
            <textarea className="inp mono" style={{ minHeight: 180, fontSize: 12 }} aria-label="Pasted sheet" value={text} onChange={e => setText(e.target.value)}
              placeholder={'LEAD ID\tOLD FILE NO\tFILE NO\tSTAFF\tDATE\tNAME\tCONTACT\tMAIL\tREMARKS\tREFERRED BY\tREFUND STATUS\tEFILE STATUS'} />
            <div className="btns" style={{ marginTop: 10 }}>
              <button className="btn pri" onClick={check}>Check rows</button>
              <button className="btn ghost" onClick={() => setText(SAMPLE_SHEET)}>Use sample</button>
            </div>
          </Panel>
          {data && (
            <Panel title={`${data.rows.length} rows · ${ready.length} ready`}>
              <div className="imp-tb"><table className="t dense">
                <thead><tr>{['Row', 'Lead ID', 'Old file', 'File no', 'Name', 'Staff', 'Filing', 'Refund', 'Referred by', 'Check'].map(h => <th key={h}>{h}</th>)}</tr></thead>
                <tbody>
                  {data.rows.map(r => (
                    <tr key={r.row}>
                      <td className="muted">{r.row}</td><td className="mono">{r.lead || '—'}</td><td className="mono">{r.old || '—'}</td><td className="mono">{r.file || '—'}</td><td>{r.name}</td><td>{r.staff}</td>
                      <td><span className={'fl-chip' + (r.kind === 'AMD' ? ' amd' : '')}>{r.kind}-{r.year}</span></td><td>{r.refund || '—'}</td><td>{r.ref || '—'}</td>
                      <td>{r.issues.length ? <span className="bad" style={{ fontSize: 12 }}>{r.issues.join(', ')}</span> : <Pill tone="green">OK</Pill>}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              <label className="cb" style={{ marginTop: 12 }}><input type="checkbox" className="chk" checked={makeLeads} onChange={e => setMakeLeads(e.target.checked)} /> Create leads for rows that aren’t filed yet</label>
              <div className="btns" style={{ marginTop: 10 }}><button className="btn pri" disabled={!ready.length} onClick={doImport}>Import {ready.length} rows</button></div>
            </Panel>
          )}
        </div>
        <div className="stack">
          <Panel title="Columns we recognise">
            <div className="fg2" style={{ fontSize: 12.5, lineHeight: 1.7 }}>Lead ID · Old file no · File no · Staff · Date · Name · Contact · Mail · Remarks / Filing (REG-2025, AMD-2023…) · File type · Referred by · Refund status · E-file status</div>
            <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Column order doesn’t matter. Brackets like (TP-0751) are removed.</div>
          </Panel>
          {data && (
            <Panel title="Matched columns">
              {IMP_KEYS.map(k => <div className="row sb" key={k} style={{ fontSize: 12.5, padding: '3px 0' }}><span className="muted">{k}</span><span>{data.map[k] != null ? data.head[data.map[k]] : <span className="faint">—</span>}</span></div>)}
            </Panel>
          )}
        </div>
      </div>
    </>
  )
}
