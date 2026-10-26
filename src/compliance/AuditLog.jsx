import { useState } from 'react'
import { staffName } from '../demo/cases'
import { DataTable, FilterBar } from '../demo/parts'
import { Icon, Panel, Pill, toast } from '../ui'
import { fdt, useCompliance } from './shared'

const FILTERS = [['all', 'All'], ['ssn', 'Full SSN views'], ['export', 'Exports'], ['login', 'Logins'], ['blocked', 'Blocked'], ['sign', 'Signatures & payments']]
const TEST = {
  all: () => true, ssn: a => /SSN|Original/.test(a.ev), export: a => /export/i.test(a.ev), login: a => /login/i.test(a.ev),
  blocked: a => a.res === 'blocked', sign: a => /sign|Payment/i.test(a.ev),
}
const RES_TONE = { alert: 'red', blocked: 'amber', ok: 'blue' }
const Check = ({ warn, children }) => <div className={'chk-row' + (warn ? ' w' : '')}><Icon name={warn ? 'alert' : 'check'} style={{ width: 14, height: 14 }} />{children}</div>

// Audit log (demo data): who viewed, edited, exported or signed what, and when.
export default function AuditLog({ head, me }) {
  const c = useCompliance(me)
  const [f, setF] = useState('all')
  const dnc = c.leads.filter(l => l.status === 'dnc')

  const exportLog = () => {
    const rows = [['Time', 'User', 'Event', 'Record', 'Result'], ...c.audit.map(a => [new Date(a.t).toISOString(), staffName(a.user), a.ev, a.rec, a.res])]
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url; a.download = 'audit-log-demo.csv'; a.click()
    URL.revokeObjectURL(url)
    c.logAudit('Exported audit log', 'Audit log', 'alert')
    toast('Audit log exported · Owner alerted')
  }

  return (
    <>
      {head(<button className="btn" onClick={exportLog}>Export log</button>)}
      <FilterBar value={f} onValue={setF} chips={FILTERS.map(([k, l]) => [k, l, c.audit.filter(TEST[k]).length])} />
      <div className="grid g31">
        <DataTable rows={c.audit.filter(TEST[f]).slice(0, 100)} empty="Nothing here" cols={[
          { h: 'Time', cell: a => <span className="mono muted" style={{ fontSize: 12 }}>{fdt(a.t)}</span> },
          { h: 'User', cell: a => <span className="nm">{staffName(a.user)}</span> },
          { h: 'Event', cell: a => a.ev },
          { h: 'Record', cell: a => a.rec },
          { h: 'Result', cell: a => <Pill tone={RES_TONE[a.res]}>{a.res}</Pill> },
        ]} />
        <div className="stack">
          <Panel title="DNC and consent">
            <div className="kv">
              <div className="row sb"><span className="fg2">Numbers on suppression list</span><b className="num">{dnc.length}</b></div>
              <div className="row sb"><span className="fg2">Leads without call consent</span><b className="num">{c.leads.filter(l => !l.consent.call).length}</b></div>
              <div className="row sb"><span className="fg2">Calling hours</span><b>Client time zone</b></div>
            </div>
            {dnc.length > 0 && <><div className="hr" />{dnc.map(l => <div className="li" key={l.id} style={{ padding: '6px 0' }}><span className="grow">{l.name}</span><span className="mono muted nocopy" style={{ fontSize: 12 }}>{l.phone}</span></div>)}</>}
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
