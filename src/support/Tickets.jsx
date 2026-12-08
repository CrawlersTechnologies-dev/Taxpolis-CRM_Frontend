import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPatch, apiPost, qs } from '../api'
import { DataTable, FilterBar, Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import { PagerBar } from '../cases/parts'
import { Resolve } from './TicketLeads.jsx'

const HR = 3600000
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const PRIORITY_TONE = { Urgent: 'red', High: 'amber', Normal: '' }
const SOURCES = [['all', 'All sources'], ['client', 'Clients'], ['agent', 'Agents'], ['billing', 'Billing'], ['cpa', 'CPA'], ['team', 'Other teams']]
const FILTERS = [['open', 'Open'], ['risk', 'SLA risk'], ['mine', 'Mine'], ['closed', 'Closed']]

// Re-draws every 30 seconds so the SLA clocks stay current.
function useTick() {
  const [, set] = useState(0)
  useEffect(() => { const id = setInterval(() => set(n => n + 1), 30000); return () => clearInterval(id) }, [])
}

function Sla({ t }) {
  if (t.status !== 'open') return <span className="muted">Closed</span>
  const left = Math.floor((new Date(t.sla_due) - Date.now()) / 1000)
  if (left <= 0) return <span className="bad b">Breached</span>
  return <span className={(left < 3600 ? 'bad' : 'ok') + ' b'}>{Math.floor(left / 3600)}:{String(Math.floor(left % 3600 / 60)).padStart(2, '0')} left</span>
}

// Tickets: every request in one place, with SLA timers. Support works them; other teams see the ones they raised.
export default function Tickets({ head, onGo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('open')
  const [source, setSource] = useState('all')
  const [sort, setSort] = useState('sla')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(50)
  useTick()
  useEffect(() => { setPage(1) }, [filter, source, sort, q, size])

  // The server sends one page at a time, with the counts for the chips and cards.
  const load = useCallback(() => apiGet('/api/tickets' + qs({ filter, source: source === 'all' ? '' : source, sort, q, page, page_size: size })).then(setData, setError), [filter, source, sort, q, page, size])
  useEffect(() => { const id = setTimeout(load, q ? 250 : 0); return () => clearTimeout(id) }, [load, q])

  if (error) return <>{head()}<Empty title="Couldn’t load tickets">{error.message}</Empty></>
  const actions = data?.can_raise && <button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />New ticket</button>
  if (!data) return <>{head(actions)}<div className="skel" style={{ height: 300 }} /></>
  const k = data.kpis

  return (
    <>
      {head(actions)}
      <Kpis items={[{ l: 'Open', v: k.open, d: `${k.by_teams} raised by teams` },
        { l: 'SLA at risk', v: k.at_risk, d: 'under 1 hour' },
        { l: 'First response', v: k.first_response_minutes != null ? k.first_response_minutes + ' min' : '—', d: 'average' },
        { l: 'CSAT', v: k.csat != null ? k.csat + ' / 5' : '—' }]} />
      <FilterBar q={q} onQ={setQ} placeholder="Search ID, subject or client" value={filter} onValue={setFilter} chips={FILTERS.map(([key, label]) => [key, label, data.counts[key]])}>
        <select className="inp" style={{ height: 34, width: 'auto' }} aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>
          <option value="sla">Sort: SLA first</option><option value="new">Sort: newest first</option>
        </select>
      </FilterBar>
      <FilterBar value={source} onValue={setSource} chips={SOURCES.map(([key, label]) => [key, label, data.source_counts[key]])} />
      <DataTable rows={data.tickets} empty="No tickets here" onRow={t => onGo('ticket/' + t.id)} cols={[
        { h: 'ID', cell: t => <><span className="mono muted">{t.id}</span>{t.is_new && <> <Pill tone="blue">New</Pill></>}</> },
        { h: 'Subject', cell: t => <span className="nm">{t.subject}</span> },
        { h: 'Client', cell: t => t.client },
        { h: 'Raised by', cell: t => <><span style={{ fontSize: 12.5 }}>{t.raised_by}</span><div className="muted" style={{ fontSize: 11 }}>{ago(t.created_at)}</div></> },
        { h: 'Category', cell: t => t.category },
        { h: 'Priority', cell: t => <Pill tone={PRIORITY_TONE[t.priority]}>{t.priority}</Pill> },
        { h: 'SLA', cell: t => <Sla t={t} /> },
        { h: 'Owner', cell: t => t.owner?.name || <span className="muted">Unassigned</span> },
      ]} />
      <PagerBar pg={{ rows: data.tickets, page: data.page, pages: data.pages, size, setPage, setSize, total: data.total }} />
      {adding && <NewTicket onClose={() => setAdding(false)} onCreated={t => { toast('Ticket ' + t.id + ' created'); onGo('ticket/' + t.id) }} />}
    </>
  )
}

function NewTicket({ onClose, onCreated }) {
  const [meta, setMeta] = useState(null)
  const [found, setFound] = useState([])
  useEffect(() => { apiGet('/api/tickets/meta').then(setMeta, () => {}) }, [])
  const search = text => {
    if (text.trim().length < 2) return setFound([])
    apiGet('/api/leads' + qs({ q: text.trim() })).then(r => setFound((r.results || []).slice(0, 8)), () => {})
  }
  return (
    <Modal title="New ticket" submit="Create ticket" onClose={onClose} onSubmit={async v => {
      const lead_id = (v.client || '').trim().split(' ')[0]
      if (!lead_id || !v.subject.trim()) return 'Enter the client and a subject.'
      onCreated(await apiPost('/api/tickets', { lead_id, subject: v.subject, body: v.body, channel: v.channel, priority: v.priority }))
    }}>
      <Field label="Client"><input className="inp" name="client" list="tcl" autoComplete="off" placeholder="Lead ID or name" onChange={e => search(e.target.value)} />
        <datalist id="tcl">{found.map(l => <option key={l.lead_id} value={`${l.lead_id} · ${l.name}`} />)}</datalist></Field>
      <Field label="Subject"><input className="inp" name="subject" placeholder="e.g. Where is my refund?" /></Field>
      <Field label="Message"><textarea className="inp" name="body" placeholder="What the client said" /></Field>
      <div className="kv2">
        <Field label="Channel"><select className="inp" name="channel">{(meta?.channels || ['Email', 'WhatsApp', 'Call', 'Portal']).map(o => <option key={o}>{o}</option>)}</select></Field>
        <Field label="Priority"><select className="inp" name="priority"><option value="">Auto</option>{(meta?.priorities || []).map(o => <option key={o}>{o}</option>)}</select></Field>
      </div>
      <Note icon="shield">Never type an SSN or account number here. The server blocks them.</Note>
    </Modal>
  )
}

// One ticket: the conversation, a reply box with canned answers, and its details.
export function TicketPage({ head, onGo, id }) {
  const [t, setT] = useState(null)
  const [error, setError] = useState(null)
  const [meta, setMeta] = useState(null)
  const [kb, setKb] = useState([]) // canned answers: the Knowledge base articles
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [resolving, setResolving] = useState(false)
  useTick()

  useEffect(() => {
    setT(null); setError(null)
    apiGet('/api/tickets/' + id).then(setT, setError)
    apiGet('/api/tickets/meta').then(setMeta, () => {})
    apiGet('/api/articles').then(r => setKb(r.articles), () => {})
  }, [id])

  const back = <button className="btn ghost" onClick={() => onGo('tickets')}>← Tickets</button>
  if (error) return <>{head(back, 'Ticket')}<Empty title="Ticket not found">{error.message}</Empty></>
  if (!t || !meta) return <>{head(back, 'Ticket')}<div className="skel" style={{ height: 300 }} /></>

  // Run one action; the server answers with the refreshed ticket.
  const run = async (call, done) => {
    setBusy(true)
    try { setT(await call()); if (done) toast(done) } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) }
  }
  const base = '/api/tickets/' + t.id
  const send = () => {
    if (!reply.trim()) return toast('Write a reply first', 'alert')
    run(() => apiPost(base + '/reply', { text: reply }), 'Reply saved on the ticket').then(() => setReply(''))
  }
  const change = body => run(() => apiPatch(base, body), 'Ticket updated')
  const work = t.can_work

  return (
    <>
      {head(back, <>{t.id} · {t.subject}</>)}
      {work && t.status === 'open' && <div style={{ marginBottom: 12 }}><Note icon="check" tone="blue">When you’ve helped the client, <a className="lnk" onClick={() => setResolving(true)}>resolve with a note</a>. The client sees it in their portal.</Note></div>}
      {t.resolution && <div style={{ marginBottom: 12 }}><Note icon="check" tone="ok"><b>Resolved</b> by {t.resolution.by} · {t.resolution.channel} · {t.resolution.note}</Note></div>}
      {resolving && <Resolve t={{ id: t.id, client: t.client, text: (t.messages.find(m => m.kind === 'client') || {}).text }} channels={meta.resolve_channels} onClose={() => setResolving(false)}
        onSaved={() => { setResolving(false); apiGet('/api/tickets/' + id).then(setT) }} />}
      <div className="grid g31">
        <div className="stack">
          <div className="grid g3" style={{ margin: 0 }}>
            {[['Client', <a className="lnk" onClick={() => onGo('lead/' + t.lead_id)}>{t.client}</a>],
              ['Active return', t.case ? `${t.case.return_type} · ${t.case.status.replace('_', ' ')}` : '—'], ['SLA', <Sla t={t} />]].map(([a, b]) => (
              <div className="panel tint" key={a}><div className="panel-b"><div className="muted" style={{ fontSize: 12 }}>{a}</div><div className="b">{b}</div></div></div>
            ))}
          </div>
          <Panel title="Conversation">
            <div className="chat">
              {t.messages.map((m, i) => (
                <div key={i} className={'bub ' + (m.kind === 'agent' ? 'me' : m.kind === 'sys' ? 'sys' : 'them')}>
                  <b>{m.kind === 'agent' ? m.by : m.kind === 'sys' ? '' : t.client + ' · ' + t.channel}</b>{m.kind !== 'sys' && <br />}{m.text}<small>{fdt(m.at)}</small>
                </div>
              ))}
            </div>
            {!work ? <div className="muted" style={{ marginTop: 14, fontSize: 13 }}>Only the Support team can reply to tickets.</div> : t.status === 'open' ? (
              <>
                <Field label="Reply">
                  <div className="row sb" style={{ marginBottom: 6 }}>
                    <span />
                    <select className="inp" style={{ height: 30, width: 'auto' }} aria-label="Canned reply" value="" onChange={e => { const a = kb.find(x => x.title === e.target.value); if (a) setReply(a.body) }}>
                      <option value="">Canned reply</option>{kb.map(a => <option key={a.id}>{a.title}</option>)}
                    </select>
                  </div>
                  <textarea className="inp" placeholder="Write a reply…" value={reply} onChange={e => setReply(e.target.value)} />
                </Field>
                <div className="btns" style={{ marginTop: 12 }}>
                  <button className="btn pri" disabled={busy} onClick={send}><Icon name="send" />Save reply</button>
                  <select className="inp" style={{ width: 'auto' }} aria-label="Convert to task" value="" onChange={e => e.target.value && run(() => apiPost(base + '/convert', { team: e.target.value }), 'Task sent to ' + e.target.value)}>
                    <option value="">Convert to task</option>{meta.teams.map(o => <option key={o}>{o}</option>)}
                  </select>
                  <select className="inp" style={{ width: 'auto' }} aria-label="Send to a team" value="" onChange={e => { const team = e.target.value; if (!team) return; const note = window.prompt('Anything to add for ' + team + '? (optional)', ''); if (note === null) return; run(() => apiPost(base + '/send-to-team', { team, body: note }), 'Sent to ' + team + ' · their answer comes back here') }}>
                    <option value="">Send to a team</option><option value="billing">Billing</option><option value="process">Process</option><option value="cpa">CPA</option><option value="caller">Agent on the file</option>
                  </select>
                  <button className="btn" disabled={busy} onClick={() => run(() => apiPost(base + '/close', {}), 'Ticket closed')}>Close ticket</button>
                </div>
                <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Replies are saved on the ticket. Sending them to the client by email, WhatsApp or SMS comes with Conversations.</div>
              </>
            ) : (
              <div className="row sb" style={{ marginTop: 14 }}>
                <Pill tone="green">{t.csat ? `CSAT ${t.csat}/5` : t.csat_sent ? 'CSAT survey sent' : 'Closed'}</Pill>
                <button className="btn sm" disabled={busy} onClick={() => run(() => apiPost(base + '/reopen', {}), 'Ticket reopened')}>Reopen</button>
              </div>
            )}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="Details">
            <div className="kv">
              <Field label="Category"><select className="inp" disabled={!work || busy} value={t.category} onChange={e => change({ category: e.target.value })}>{meta.categories.map(o => <option key={o}>{o}</option>)}</select></Field>
              <Field label="Priority"><select className="inp" disabled={!work || busy} value={t.priority} onChange={e => change({ priority: e.target.value })}>{meta.priorities.map(o => <option key={o}>{o}</option>)}</select></Field>
              <Field label="Owner"><select className="inp" disabled={!work || busy} value={t.owner?.id || ''} onChange={e => change({ owner_id: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Unassigned</option>{meta.owners.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
              <div><div className="k">Opened</div><div className="v">{fdt(t.created_at)} · {t.channel}</div></div>
              <div><div className="k">Raised by</div><div className="v">{t.raised_by}</div></div>
            </div>
          </Panel>
          {t.repeats >= 2 && <Panel title="Repeat issue"><Note icon="alert" tone="warn">{t.repeats} tickets from this client in 14 days. Flagged as churn risk.</Note></Panel>}
        </div>
      </div>
    </>
  )
}
