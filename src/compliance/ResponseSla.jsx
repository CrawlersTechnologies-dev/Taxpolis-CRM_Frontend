import { useCallback, useEffect, useState } from 'react'
import { apiGet } from '../api'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Empty, Icon } from '../ui'
import IssueWarning, { duration } from './IssueWarning.jsx'

const FILTERS = [['breach', 'Overdue'], ['risk', 'About to breach'], ['all', 'All waiting']]
const ICON = { Email: 'mail', WhatsApp: 'wa', SMS: 'sms', Ticket: 'brief', 'WhatsApp inbox': 'wa' }

// Response SLA: client messages and tickets nobody has answered yet.
export default function ResponseSla({ head, onGo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [f, setF] = useState('breach')
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/compliance/response-sla').then(setData, setError), [])
  useEffect(() => { load(); const id = setInterval(load, 60000); return () => clearInterval(id) }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load Response SLA">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const test = { breach: x => x.state === 'breach', risk: x => x.state === 'risk', all: () => true }
  const k = data.kpis
  const act = (x, severity) => setDialog({
    person: x.owner, severity, category: 'No response to client',
    reason: severity === 'Notice' ? `${x.client} sent a ${x.channel} message ${duration(x.wait_seconds)} ago and has not had a reply. Please respond now.`
      : `${x.client}'s ${x.channel} message went unanswered for ${duration(x.wait_seconds)}, past the ${duration(x.sla_seconds)} reply target.`,
  })

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Overdue', v: k.breach, d: 'past the reply time' }, { l: 'About to breach', v: k.risk }, { l: 'Waiting in total', v: k.total },
        { l: 'Oldest wait', v: k.oldest_seconds != null ? duration(k.oldest_seconds) : '—' }]} />
      <FilterBar value={f} onValue={setF} chips={FILTERS.map(([key, l]) => [key, l, data.items.filter(test[key]).length])} />
      <DataTable rows={data.items.filter(test[f]).map(x => ({ ...x, id: x.key }))} empty="No late replies" onRow={x => x.go && onGo(x.go)} cols={[
        { h: 'Client', cell: x => <span className="nm">{x.client}</span> },
        { h: 'Channel', cell: x => <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><Icon name={ICON[x.channel] || 'mail'} style={{ width: 14, height: 14 }} />{x.channel}</span> },
        { h: 'Last message', cell: x => <span className="fg2" style={{ whiteSpace: 'normal', fontSize: 12.5 }}>{x.text.slice(0, 110)}</span> },
        { h: 'With', cell: x => (x.owner ? <>{x.owner.name}<div className="muted" style={{ fontSize: 11.5 }}>{x.team}</div></> : x.team) },
        { h: 'Waiting', cell: x => <b className={x.state === 'breach' ? 'bad' : x.state === 'risk' ? 'warn' : ''}>{duration(x.wait_seconds)}</b> },
        { h: 'Target', cell: x => <span className="muted">{duration(x.sla_seconds)}</span> },
        { h: '', r: true, cell: x => (x.owner ? <span className="btns" style={{ justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
          <button className="btn xs" onClick={() => act(x, 'Notice')}>Nudge</button><button className="btn xs dan" onClick={() => act(x, 'Warning')}>Warn</button></span> : null) },
      ]} />
      {dialog && <IssueWarning {...dialog} onClose={() => setDialog(null)} />}
    </>
  )
}
