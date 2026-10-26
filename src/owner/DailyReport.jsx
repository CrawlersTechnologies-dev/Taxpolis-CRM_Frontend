import { fdateShort } from './fmt'
import { DataTable } from '../demo/parts'
import { Icon, Panel, toast } from '../ui'
import { useOwner } from './shared'

const sameDay = t => new Date(t).toDateString() === new Date().toDateString()

// Daily report (demo data): the morning summary, built from live numbers.
export default function DailyReport({ head, me, onGo }) {
  const o = useOwner(me)
  const E = o.exceptions
  const newToday = o.leads.filter(l => sameDay(l.created)).length
  const callsToday = o.leads.flatMap(l => l.calls).filter(c => sameDay(c.t)).length
  const n = s => o.cases.filter(k => k.status === s).length
  return (
    <>
      {head(<button className="btn pri" onClick={() => toast('Daily report sent by email and WhatsApp', 'send')}><Icon name="send" />Send now</button>)}
      <div className="grid g12">
        <Panel title="Preview · WhatsApp 7:00 AM">
          <div style={{ background: 'var(--surface)', borderRadius: 12, padding: 12 }}>
            <div className="bub them" style={{ maxWidth: '100%', background: 'var(--bg)', lineHeight: 1.65 }}>
              <b>Taxpolis daily summary · {fdateShort(Date.now())}</b><br />
              {o.kpis.map(k => <span key={k.l}>{k.l}: {k.v}<br /></span>)}
              New leads today: {newToday} · Calls today: {callsToday}<br />
              Process queue: {n('submitted')} · Billing: {n('billing') + n('paid')} · Signatures pending: {n('esign')}<br /><br />
              <b>Exceptions ({E.length})</b><br />
              {E.length ? E.slice(0, 6).map((e, i) => <span key={i}>• {e[1]}<br /></span>) : 'None'}
            </div>
          </div>
        </Panel>
        <DataTable title="Exception alerts" rows={E.map((e, i) => ({ id: i, e }))} empty="No exceptions" cols={[
          { h: 'Alert', cell: ({ e }) => <span className="nm">{e[1]}</span> },
          { h: 'Detail', cell: ({ e }) => <span className="muted">{e[2]}</span> },
          { h: '', cell: ({ e }) => <button className="btn xs soft" onClick={() => onGo(e[3])}>Open</button> },
        ]} />
      </div>
    </>
  )
}
