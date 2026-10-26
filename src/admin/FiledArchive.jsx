import { useState } from 'react'
import { useDemo } from '../demo/store'
import { csvCell, download, isDue, isRefund, refundText, snapHtml } from '../demo/admin2'
import { money, invTotal, staffName } from '../demo/cases'
import { DataTable, Kpis } from '../demo/parts'
import { Icon, Modal } from '../ui'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const YEAR = 365 * 86400000

// Filed archive (demo data): every closed file with its full record, downloadable one by one or all at once.
export default function FiledArchive({ head }) {
  const [cases] = useDemo('cases')
  const [past] = useDemo('pastCases')
  const [data] = useDemo('firms')
  const [q, setQ] = useState('')
  const [year, setYear] = useState('')
  const [firm, setFirm] = useState('')
  const [view, setView] = useState(null)

  const firmOf = fileNo => data.firms.find(f => (fileNo || '').startsWith(f.px + '-'))
  const fromCases = cases.filter(k => k.status === 'closed').map(k => ({
    id: k.id, fileNo: k.fileNo || k.id, leadId: k.leadId, name: k.clientName, email: k.email, phone: k.phone, ssn4: k.ssn4, ret: `REG-${k.tax_year}`, year: k.tax_year, refundSt: k.refundSt,
    fee: k.invoice ? invTotal(k) : null, closed: k.closedAt || k.statusSince, agent: staffName(k.agent), cpa: staffName(k.execCpa || k.reviewCpa), filedBy: k.filing?.by || 'E-file',
    docs: k.docs.map(d => ({ name: d.name, status: d.status })), history: k.history,
  }))
  const fromPast = past.map((p, i) => ({
    id: 'past' + i, fileNo: p.fileNo, leadId: p.lead || '—', name: p.name, email: '', phone: '', ssn4: '0000', ret: p.ret, year: p.year, refundSt: p.refundSt, fee: null,
    closed: p.filed || Date.now(), agent: p.agent || '—', cpa: '', filedBy: 'E-file', docs: [], history: p.note ? [{ t: p.filed || Date.now(), text: p.note }] : [],
  }))
  const all = [...fromCases, ...fromPast].map(r => ({ ...r, cpaFirm: firmOf(r.fileNo)?.name || '—', firmId: firmOf(r.fileNo)?.id || '' }))
  const years = [...new Set(all.map(r => r.year))].sort().reverse()
  const text = q.toLowerCase()
  const rows = all.filter(r => (!year || String(r.year) === year) && (!firm || r.firmId === firm) && (!text || `${r.fileNo} ${r.leadId} ${r.name}`.toLowerCase().includes(text))).sort((a, b) => b.closed - a.closed)
  const fileName = r => `${r.fileNo}_${r.name.replace(/\W+/g, '_')}.html`
  const stamp = new Date().toISOString().slice(0, 10)

  const exportCsv = () => {
    const H = ['File no', 'Lead ID', 'Client', 'Email', 'Phone', 'Filing', 'CPA firm', 'CPA', 'Filed by', 'Refund status', 'Fee', 'Closed']
    const L = all.map(r => [r.fileNo, r.leadId, r.name, r.email, r.phone, r.ret, r.cpaFirm, r.cpa, r.filedBy, refundText(r.refundSt), r.fee ?? '', new Date(r.closed).toISOString().slice(0, 10)])
    download(`taxpolis_filed_archive_${stamp}.csv`, [H, ...L].map(r => r.map(csvCell).join(',')).join('\n'), 'text/csv')
  }
  const exportJson = () => download(`taxpolis_filed_archive_${stamp}.json`, JSON.stringify(all, null, 2), 'application/json')

  return (
    <>
      {head(<>
        <button className="btn" onClick={exportCsv}><Icon name="down" />Export list (CSV)</button>
        <button className="btn pri" onClick={exportJson}><Icon name="down" />Download all (JSON)</button>
      </>)}
      <Kpis items={[{ l: 'Archived files', v: all.length }, { l: 'This year', v: all.filter(r => Date.now() - r.closed < YEAR).length },
        { l: 'Refunds', v: all.filter(r => isRefund(r.refundSt)).length }, { l: 'Balance due', v: all.filter(r => isDue(r.refundSt)).length }]} />
      <div className="filt">
        <div className="search-in" style={{ flex: 1, maxWidth: 340 }}><Icon name="search" /><input placeholder="Search file no, lead ID or name" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Tax year" value={year} onChange={e => setYear(e.target.value)}><option value="">All tax years</option>{years.map(y => <option key={y}>{y}</option>)}</select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="CPA firm" value={firm} onChange={e => setFirm(e.target.value)}><option value="">All CPA firms</option>{data.firms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
      </div>
      <DataTable dense rows={rows} empty="No archived files yet" cols={[
        { h: 'File no', cell: r => <><span className="mono b" style={{ fontSize: 12.5 }}>{r.fileNo}</span><div className="mono muted" style={{ fontSize: 11 }}>{r.leadId}</div></> },
        { h: 'Client', cell: r => <span className="nm">{r.name}</span> },
        { h: 'Filing', cell: r => <span className="fl-chip">{r.ret}</span> },
        { h: 'CPA firm', cell: r => r.cpaFirm },
        { h: 'Refund status', cell: r => refundText(r.refundSt) },
        { h: 'Fee', cell: r => (r.fee != null ? <span className="num">{money(r.fee)}</span> : '—') },
        { h: 'Closed', cell: r => fdate(r.closed) },
        { h: '', r: true, cell: r => (
          <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
            <button className="btn xs ghost" aria-label="View" onClick={() => setView(r)}><Icon name="eye" /></button>
            <button className="btn xs" title="Download case file" onClick={() => download(fileName(r), snapHtml(r), 'text/html')}><Icon name="down" />File</button>
          </span>) },
      ]} />
      {view && (
        <Modal title={'Case file ' + view.fileNo} wide submit="Download" onClose={() => setView(null)} onSubmit={() => download(fileName(view), snapHtml(view), 'text/html')}>
          <iframe title="Case file" sandbox="" style={{ width: '100%', height: '60vh', border: '1px solid var(--line)', borderRadius: 10, background: '#fff' }} srcDoc={snapHtml(view)} />
        </Modal>
      )}
    </>
  )
}
