import { useCallback, useEffect, useState } from 'react'
import { apiDownload, apiGet, qs } from '../api'
import { DataTable, FilterBar } from '../demo/parts'
import { Empty, Icon, Panel, Pill, toast } from '../ui'

const FILTERS = [['all', 'All'], ['ssn', 'Full SSN views'], ['export', 'Exports'], ['login', 'Logins'], ['blocked', 'Blocked'], ['sign', 'Signatures & payments']]
const RESULT_TONE = { alert: 'red', blocked: 'amber', ok: 'blue' }
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const Check = ({ warn, children }) => <div className={'chk-row' + (warn ? ' w' : '')}><Icon name={warn ? 'alert' : 'check'} style={{ width: 14, height: 14 }} />{children}</div>

// Audit log: who viewed, edited, exported or signed what, and when. Read from the real, tamper-proof log.
export default function AuditLog({ head }) {
  const [kind, setKind] = useState('all')
  const [q, setQ] = useState('')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  const load = useCallback(() => apiGet('/api/audit' + qs({ kind, q })).then(setData, setError), [kind, q])
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t) }, [load, q])

  const verify = async () => {
    try {
      const r = await apiGet('/api/audit/verify')
      if (r.ok) toast(`Log is intact · ${r.checked} entries checked`, 'shield')
      else toast(`The log does NOT match its fingerprints${r.first_bad_id ? ' at entry ' + r.first_bad_id : ''}. Tell the Owner now.`, 'alert')
    } catch (err) { toast(err.message, 'alert') }
  }
  const exportLog = async (type = 'xlsx') => {
    try {
      await apiDownload('/api/audit/export?type=' + type, 'taxpolis_audit_log.' + type)
      toast('Audit log exported · the Owner is alerted', 'file')
      load()
    } catch (err) { toast(err.message, 'alert') }
  }

  const actions = <>
    <button className="btn" onClick={verify}><Icon name="shield" />Verify log</button>
    <button className="btn" onClick={() => exportLog('xlsx')}>Export log (Excel)</button>
    <button className="btn ghost" onClick={() => exportLog('csv')}>CSV</button>
  </>
  if (error) return <>{head()}<Empty title="Couldn’t load the audit log">{error.message}</Empty></>
  if (!data) return <>{head(actions)}<div className="skel" style={{ height: 300 }} /></>

  return (
    <>
      {head(actions)}
      <FilterBar q={q} onQ={setQ} placeholder="Search user, event or record" value={kind} onValue={setKind}
        chips={FILTERS.map(([k, l]) => [k, l, data.counts[k]])} />
      <div className="grid g31">
        <DataTable rows={data.results} empty="Nothing here" sub={data.counts[kind] > data.results.length ? `Showing the newest ${data.results.length} of ${data.counts[kind]}. Export for the full log.` : undefined} cols={[
          { h: 'Time', cell: a => <span className="mono muted" style={{ fontSize: 12 }}>{fdt(a.at)}</span> },
          { h: 'User', cell: a => <span className="nm">{a.user}</span> },
          { h: 'Event', cell: a => a.event },
          { h: 'Record', cell: a => a.record },
          { h: 'Result', cell: a => <Pill tone={RESULT_TONE[a.result]}>{a.result}</Pill> },
        ]} />
        <div className="stack">
          <Panel title="DNC and consent">
            <div className="kv">
              <div className="row sb"><span className="fg2">Numbers on suppression list</span><b className="num">{data.dnc.total}</b></div>
              <div className="row sb"><span className="fg2">Leads without call consent</span><b className="num">{data.dnc.no_call_consent}</b></div>
              <div className="row sb"><span className="fg2">Calling hours</span><b>Client time zone</b></div>
            </div>
            {data.dnc.numbers.length > 0 && <><div className="hr" />{data.dnc.numbers.map(l => <div className="li" key={l.phone + l.name} style={{ padding: '6px 0' }}><span className="grow">{l.name}</span><span className="mono muted nocopy" style={{ fontSize: 12 }}>{l.phone}</span></div>)}</>}
          </Panel>
          <Panel title="Regulatory checklist">
            <Check>PTIN on file for every preparer</Check>
            <Check>Form 8879 required before filing</Check>
            <Check>WISP documented</Check>
            <Check warn>Recording-consent review per state</Check>
          </Panel>
        </div>
      </div>
    </>
  )
}
