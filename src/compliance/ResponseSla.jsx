import { useState } from 'react'
import { STAFF, agoShort } from '../demo/compliance'
import { staffName } from '../demo/cases'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Icon } from '../ui'
import { CH_ICON, WarnModal, useCompliance } from './shared'

const HOUR = 3600000
const FILTERS = [['breach', 'Overdue'], ['risk', 'About to breach'], ['all', 'All waiting']]

// Response SLA (demo data): client messages nobody has answered yet.
export default function ResponseSla({ head, me, onGo }) {
  const c = useCompliance(me)
  const [f, setF] = useState('breach')
  const [dialog, setDialog] = useState(null)
  const test = { breach: x => x.state === 'breach', risk: x => x.state === 'risk', all: () => true }
  const rows = c.sla.filter(test[f]).map(x => ({ ...x, id: x.key }))
  const act = (x, sev) => setDialog({
    uid: x.owner, sev, cat: 'No response to client',
    reason: sev === 'Notice' ? `${x.client} sent a ${x.ch} message ${agoShort(x.t)} ago and has not had a reply. Please respond now.`
      : `${x.client}'s ${x.ch} message went unanswered for ${agoShort(x.t)}, past the ${x.sla >= 4 * HOUR ? '4-hour' : '1-hour'} reply target.`,
  })
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Overdue', v: c.sla.filter(test.breach).length, d: 'past the reply time' }, { l: 'About to breach', v: c.sla.filter(test.risk).length },
        { l: 'Waiting in total', v: c.sla.length }, { l: 'Oldest wait', v: c.sla.length ? agoShort(Math.min(...c.sla.map(x => x.t))) : '—' }]} />
      <FilterBar value={f} onValue={setF} chips={FILTERS.map(([k, l]) => [k, l, c.sla.filter(test[k]).length])} />
      <DataTable rows={rows} empty="No late replies" onRow={x => x.go && onGo(x.go)} cols={[
        { h: 'Client', cell: x => <span className="nm">{x.client}</span> },
        { h: 'Channel', cell: x => <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}><Icon name={CH_ICON[x.ch] || 'mail'} style={{ width: 14, height: 14 }} />{x.ch}</span> },
        { h: 'Last message', cell: x => <span className="fg2" style={{ whiteSpace: 'normal', fontSize: 12.5 }}>{x.text.slice(0, 110)}</span> },
        { h: 'With', cell: x => (x.owner ? <>{staffName(x.owner)}<div className="muted" style={{ fontSize: 11.5 }}>{x.team}</div></> : x.team) },
        { h: 'Waiting', cell: x => <b className={x.state === 'breach' ? 'bad' : x.state === 'risk' ? 'warn' : ''}>{agoShort(x.t)}</b> },
        { h: 'Target', cell: x => <span className="muted">{x.sla >= HOUR * 4 ? '4h' : '1h'}</span> },
        { h: '', r: true, cell: x => (x.owner ? <span className="btns" style={{ justifyContent: 'flex-end' }} onClick={e => e.stopPropagation()}>
          <button className="btn xs" onClick={() => act(x, 'Notice')}>Nudge</button><button className="btn xs dan" onClick={() => act(x, 'Warning')}>Warn</button></span> : null) },
      ]} />
      {dialog && <WarnModal {...dialog} staff={STAFF} onClose={() => setDialog(null)} onIssue={c.issueWarning} />}
    </>
  )
}
