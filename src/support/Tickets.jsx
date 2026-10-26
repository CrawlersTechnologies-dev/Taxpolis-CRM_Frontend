import { useState } from 'react'
import { useDemo } from '../demo/store'
import { actor, staffName } from '../demo/cases'
import { SLA_HOURS, slaLeft } from '../demo/support'
import { DataTable, FilterBar, Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'

const HR = 3600000
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const PRIORITY_TONE = { Urgent: 'red', High: 'amber', Normal: '' }
const SOURCES = [['all', 'All sources'], ['client', 'Clients'], ['agent', 'Agents'], ['billing', 'Billing'], ['cpa', 'CPA'], ['team', 'Other teams']]
const FILTERS = [['open', 'Open'], ['risk', 'SLA risk'], ['mine', 'Mine'], ['closed', 'Closed']]
const CATEGORIES = ['Refund status', 'IRS notice', 'Document issue', 'Billing', 'Other']

function Sla({ t }) {
  if (t.status !== 'open') return <span className="muted">Closed</span>
  const left = Math.floor(slaLeft(t) / 1000)
  if (left <= 0) return <span className="bad b">Breached</span>
  return <span className={(left < 3600 ? 'bad' : 'ok') + ' b'}>{Math.floor(left / 3600)}:{String(Math.floor(left % 3600 / 60)).padStart(2, '0')} left</span>
}

// Tickets (demo data): every request in one place, with SLA timers.
export default function Tickets({ head, me, onGo }) {
  const [tickets, setTickets] = useDemo('tickets')
  const [cases] = useDemo('cases')
  const [filter, setFilter] = useState('open')
  const [source, setSource] = useState('all')
  const [sort, setSort] = useState('sla')
  const [adding, setAdding] = useState(false)
  const by = actor(me)

  const test = { open: t => t.status === 'open', risk: t => t.status === 'open' && slaLeft(t) < HR, mine: t => t.status === 'open' && t.owner === by, closed: t => t.status === 'closed' }
  const inSource = t => source === 'all' || t.raisedBy.k === source
  const rows = tickets.filter(test[filter]).filter(inSource).sort(sort === 'new' ? (a, b) => b.created - a.created : (a, b) => slaLeft(a) - slaLeft(b))
  const answered = tickets.filter(t => t.firstResp)
  const rated = tickets.filter(t => typeof t.csat === 'number')

  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />New ticket</button>)}
      <Kpis items={[{ l: 'Open', v: tickets.filter(test.open).length, d: `${tickets.filter(t => t.status === 'open' && t.raisedBy.k !== 'client').length} raised by teams` },
        { l: 'SLA at risk', v: tickets.filter(test.risk).length, d: 'under 1 hour' },
        { l: 'First response', v: answered.length ? Math.round(answered.reduce((a, t) => a + (t.firstResp - t.created), 0) / answered.length / 60000) + ' min' : '—', d: 'average' },
        { l: 'CSAT', v: rated.length ? (rated.reduce((a, t) => a + t.csat, 0) / rated.length).toFixed(1) + ' / 5' : '—' }]} />
      <FilterBar value={filter} onValue={setFilter} chips={FILTERS.map(([k, l]) => [k, l, tickets.filter(test[k]).filter(inSource).length])}>
        <select className="inp" style={{ height: 34, width: 'auto' }} aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="sla">Sort: SLA first</option><option value="new">Sort: newest first</option>
        </select>
      </FilterBar>
      <FilterBar value={source} onValue={setSource} chips={SOURCES.map(([k, l]) => [k, l, tickets.filter(test[filter]).filter(t => k === 'all' || t.raisedBy.k === k).length])} />
      <DataTable rows={rows} empty="No tickets here" onRow={t => onGo('ticket/' + t.id)} cols={[
        { h: 'ID', cell: t => <><span className="mono muted">{t.id}</span>{t.status === 'open' && !t.firstResp && Date.now() - t.created < 3 * HR && <> <Pill tone="blue">New</Pill></>}</> },
        { h: 'Subject', cell: t => <span className="nm">{t.subject}</span> },
        { h: 'Client', cell: t => t.client },
        { h: 'Raised by', cell: t => <><span style={{ fontSize: 12.5 }}>{t.raisedBy.l}</span><div className="muted" style={{ fontSize: 11 }}>{ago(t.created)}</div></> },
        { h: 'Category', cell: t => t.category },
        { h: 'Priority', cell: t => <Pill tone={PRIORITY_TONE[t.priority]}>{t.priority}</Pill> },
        { h: 'SLA', cell: t => <Sla t={t} /> },
        { h: 'Owner', cell: t => staffName(t.owner) },
      ]} />
      {adding && <NewTicket cases={cases} by={by} onClose={() => setAdding(false)} onCreate={t => { setTickets(list => [t, ...list]); toast('Ticket ' + t.id + ' created'); onGo('ticket/' + t.id) }} count={tickets.length} />}
    </>
  )
}

function NewTicket({ cases, by, count, onClose, onCreate }) {
  return (
    <Modal title="New ticket" submit="Create ticket" onClose={onClose} onSubmit={v => {
      if (!v.client.trim() || !v.subject.trim()) return 'Enter the client and a subject.'
      const c = cases.find(x => x.clientName === v.client.trim())
      const priority = v.priority || 'Normal'
      onCreate({
        id: 'TK-' + (1001 + count), subject: v.subject.trim(), client: v.client.trim(), clientId: c?.id || null, channel: v.channel, category: 'Other', priority,
        created: Date.now(), firstResp: null, owner: by, status: 'open', csat: null, raisedBy: { k: 'team', l: 'Raised by ' + staffName(by) },
        msgs: [{ from: 'client', text: v.body.trim() || v.subject.trim(), t: Date.now() }],
      })
    }}>
      <Field label="Client"><input className="inp" name="client" list="tcl" placeholder="Client name" /><datalist id="tcl">{cases.map(c => <option key={c.id} value={c.clientName} />)}</datalist></Field>
      <Field label="Subject"><input className="inp" name="subject" placeholder="e.g. Where is my refund?" /></Field>
      <Field label="Message"><textarea className="inp" name="body" placeholder="What the client said" /></Field>
      <div className="kv2">
        <Field label="Channel"><select className="inp" name="channel">{['Email', 'WhatsApp', 'Call', 'Portal'].map(o => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Priority"><select className="inp" name="priority"><option value="">Auto</option>{['Urgent', 'High', 'Normal'].map(o => <option key={o}>{o}</option>)}</select></Field>
      </div>
    </Modal>
  )
}

// One ticket: the conversation, a reply box with canned answers, and its details.
export function TicketPage({ head, me, onGo, id }) {
  const [tickets, setTickets] = useDemo('tickets')
  const [kb] = useDemo('kb')
  const [cases] = useDemo('cases')
  const [reply, setReply] = useState('')
  const t = tickets.find(x => x.id === id)
  const back = <button className="btn ghost" onClick={() => onGo('tickets')}>← Tickets</button>
  if (!t) return <>{head(back, 'Ticket')}<Empty title="Ticket not found" /></>
  const k = t.clientId && cases.find(c => c.id === t.clientId)
  const update = p => setTickets(list => list.map(x => (x.id === t.id ? { ...x, ...p } : x)))
  const repeats = tickets.filter(x => x.client === t.client && Date.now() - x.created < 14 * 86400000).length

  const send = () => {
    if (!reply.trim()) return toast('Write a reply first', 'alert')
    update({ msgs: [...t.msgs, { from: 'agent', by: actor(me), text: reply.trim(), t: Date.now() }], firstResp: t.firstResp || Date.now() })
    setReply(''); toast('Reply sent by ' + t.channel.toLowerCase())
  }
  const convert = team => {
    update({ msgs: [...t.msgs, { from: 'sys', text: `Converted to ${team} action item`, t: Date.now() }] })
    toast('Task sent to ' + team)
  }

  return (
    <>
      {head(back, <>{t.id} · {t.subject}</>)}
      <div className="grid g31">
        <div className="stack">
          <div className="grid g3" style={{ margin: 0 }}>
            {[['Client', k ? <a className="lnk" onClick={() => onGo('case/' + k.id)}>{t.client}</a> : t.client], ['Active return', k ? `${k.ret} · ${k.status.replace('_', ' ')}` : '—'], ['SLA', <Sla t={t} />]].map(([a, b]) => (
              <div className="panel tint" key={a}><div className="panel-b"><div className="muted" style={{ fontSize: 12 }}>{a}</div><div className="b">{b}</div></div></div>
            ))}
          </div>
          <Panel title="Conversation">
            <div className="chat">
              {t.msgs.map((m, i) => (
                <div key={i} className={'bub ' + (m.from === 'agent' ? 'me' : m.from === 'sys' ? 'sys' : 'them')}>
                  <b>{m.from === 'agent' ? staffName(m.by) : m.from === 'sys' ? '' : t.client + ' · ' + t.channel}</b>{m.from !== 'sys' && <br />}{m.text}<small>{fdt(m.t)}</small>
                </div>
              ))}
            </div>
            {t.status === 'open' ? (
              <>
                <Field label="Reply">
                  <div className="row sb" style={{ marginBottom: 6 }}>
                    <span />
                    <select className="inp" style={{ height: 30, width: 'auto' }} aria-label="Canned reply" value="" onChange={e => { const a = kb.find(x => x.t === e.target.value); if (a) setReply(a.body) }}>
                      <option value="">Canned reply</option>{kb.map(a => <option key={a.t}>{a.t}</option>)}
                    </select>
                  </div>
                  <textarea className="inp" placeholder="Write a reply…" value={reply} onChange={e => setReply(e.target.value)} />
                </Field>
                <div className="btns" style={{ marginTop: 12 }}>
                  <button className="btn pri" onClick={send}><Icon name="send" />Send reply</button>
                  <select className="inp" style={{ width: 'auto' }} aria-label="Convert to task" value="" onChange={e => e.target.value && convert(e.target.value)}>
                    <option value="">Convert to task</option><option>CPA</option><option>Process</option><option>Billing</option>
                  </select>
                  <button className="btn" onClick={() => { update({ status: 'closed', csat: t.csat ?? 'sent' }); toast('Ticket closed') }}>Close ticket</button>
                </div>
              </>
            ) : (
              <div className="row sb" style={{ marginTop: 14 }}>
                <Pill tone="green">{t.csat === 'sent' ? 'CSAT survey sent' : typeof t.csat === 'number' ? `CSAT ${t.csat}/5` : 'Closed'}</Pill>
                <button className="btn sm" onClick={() => { update({ status: 'open' }); toast('Ticket reopened') }}>Reopen</button>
              </div>
            )}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Details">
            <div className="kv">
              <Field label="Category"><select className="inp" value={t.category} onChange={e => { update({ category: e.target.value }); toast('Ticket updated') }}>{CATEGORIES.map(o => <option key={o}>{o}</option>)}</select></Field>
              <Field label="Priority"><select className="inp" value={t.priority} onChange={e => { update({ priority: e.target.value }); toast('Ticket updated') }}>{Object.keys(SLA_HOURS).map(o => <option key={o}>{o}</option>)}</select></Field>
              <Field label="Owner"><select className="inp" value={t.owner} onChange={e => { update({ owner: e.target.value }); toast('Ticket updated') }}>
                {[['s1', 'Farah S.'], ['b1', 'Kiran B.'], ['p1', 'Nandini P.'], ['o1', 'Upaad']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <div><div className="k">Opened</div><div className="v">{fdt(t.created)} · {t.channel}</div></div>
              <div><div className="k">Raised by</div><div className="v">{t.raisedBy.l}</div></div>
            </div>
          </Panel>
          {repeats >= 2 && <Panel title="Repeat issue"><Note icon="alert" tone="warn">{repeats} tickets from this client in 14 days. Flagged as churn risk.</Note></Panel>}
        </div>
      </div>
    </>
  )
}
