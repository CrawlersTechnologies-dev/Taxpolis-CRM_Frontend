import { useEffect, useState } from 'react'
import { apiDownload, apiGet } from '../api'
import { download, snapHtml } from '../util'
import { DataTable, Kpis } from '../parts'
import { Empty, Icon, Modal, toast } from '../ui'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const money = v => '$' + Number(v).toLocaleString('en-US', { maximumFractionDigits: 0 })
const YEAR = 365 * 86400000
const isDue = v => /^due/.test(v || '')

// Filed archive: every closed file with its full record, downloadable one by one or all at once. Owner only; every export is logged.
export default function FiledArchive({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [year, setYear] = useState('')
  const [firm, setFirm] = useState('')
  const [view, setView] = useState(null)
  useEffect(() => { apiGet('/api/admin/filed-archive').then(setD, setError) }, [])

  if (error) return <>{head()}<Empty title="The archive isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>

  const refundText = v => d.refunds[v] || '—'
  const all = d.rows
  const years = [...new Set(all.map(r => r.year))].sort().reverse()
  const text = q.toLowerCase()
  const rows = all.filter(r => (!year || String(r.year) === year) && (!firm || String(r.firm_id) === firm) && (!text || `${r.file_no} ${r.lead_id} ${r.name}`.toLowerCase().includes(text)))

  // The printable case file reads the same fields as before; the server sends the closing date as text.
  const snap = r => snapHtml({ fileNo: r.file_no, leadId: r.lead_id, name: r.name, email: r.email, phone: r.phone, ssn4: r.ssn4, ret: r.ret, refundSt: r.refund,
    fee: r.fee, closed: new Date(r.closed).getTime(), agent: r.agent, cpa: r.cpa, cpaFirm: r.cpa_firm || '—', filedBy: r.filed_by, docs: r.docs, history: r.history.map(h => ({ ...h, t: new Date(h.t).getTime() })) })
  const open = async r => { try { setView(await apiGet('/api/admin/filed-archive/' + r.id)) } catch (e) { toast(e.message, 'alert') } }
  const fileName = r => `${r.file_no}_${r.name.replace(/\W+/g, '_')}.html`
  const exportAs = type => apiDownload('/api/admin/filed-archive/export?type=' + type, `taxpolis_filed_archive_${new Date().toISOString().slice(0, 10)}.${type}`).catch(e => toast(e.message, 'alert'))
  const downloadOne = async r => { try { const full = await apiGet('/api/admin/filed-archive/' + r.id); download(fileName(full), snap(full), 'text/html') } catch (e) { toast(e.message, 'alert') } }

  return (
    <>
      {head(<>
        <button className="btn" onClick={() => exportAs('xlsx')}><Icon name="down" />Export list (Excel)</button>
        <button className="btn" onClick={() => exportAs('csv')}><Icon name="down" />Export list (CSV)</button>
        <button className="btn pri" onClick={() => exportAs('json')}><Icon name="down" />Download all (JSON)</button>
      </>)}
      <Kpis items={[{ l: 'Archived files', v: all.length }, { l: 'This year', v: all.filter(r => Date.now() - new Date(r.closed) < YEAR).length },
        { l: 'Refunds', v: all.filter(r => r.refund === 'refund').length }, { l: 'Balance due', v: all.filter(r => isDue(r.refund)).length }]} />
      <div className="filt">
        <div className="search-in" style={{ flex: 1, maxWidth: 340 }}><Icon name="search" /><input placeholder="Search file no, lead ID or name" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Tax year" value={year} onChange={e => setYear(e.target.value)}><option value="">All tax years</option>{years.map(y => <option key={y}>{y}</option>)}</select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="CPA firm" value={firm} onChange={e => setFirm(e.target.value)}><option value="">All CPA firms</option>{d.firms.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select>
      </div>
      <DataTable dense rows={rows} empty="No archived files yet" cols={[
        { h: 'File no', cell: r => <><span className="mono b fno" style={{ fontSize: 12.5 }}>{r.file_no}</span><div className="mono muted" style={{ fontSize: 11 }}>{r.lead_id}</div></> },
        { h: 'Client', cell: r => <span className="nm">{r.name}</span> },
        { h: 'Filing', cell: r => <span className="fl-chip">{r.ret}</span> },
        { h: 'CPA firm', cell: r => r.cpa_firm || '—' },
        { h: 'CPA', cell: r => r.cpa || '—' },
        { h: 'Refund status', cell: r => refundText(r.refund) },
        { h: 'Fee', cell: r => (r.fee != null ? <span className="num">{money(r.fee)}</span> : '—') },
        { h: 'Closed', cell: r => fdate(r.closed) },
        { h: '', r: true, cell: r => (
          <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
            <button className="btn xs ghost" aria-label={'View ' + r.file_no} onClick={() => open(r)}><Icon name="eye" /></button>
            <button className="btn xs" title="Download case file" onClick={() => downloadOne(r)}><Icon name="down" />File</button>
          </span>) },
      ]} />
      {view && (
        <Modal title={'Case file ' + view.file_no} wide portal submit="Download" onClose={() => setView(null)} onSubmit={() => download(fileName(view), snap(view), 'text/html')}>
          <iframe title="Case file" sandbox="" style={{ width: '100%', height: 'min(50vh, 560px)', border: '1px solid var(--line)', borderRadius: 10, background: '#fff' }} srcDoc={snap(view)} />
        </Modal>
      )}
    </>
  )
}
