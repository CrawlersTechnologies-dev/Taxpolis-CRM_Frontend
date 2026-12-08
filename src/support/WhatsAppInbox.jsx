import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGet, apiPost, qs } from '../api'
import { Avatar, Empty, Field, Icon, Modal, Note, Pill, ago, toast } from '../ui'

const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const FILTERS = [['all', 'All'], ['needs_reply', 'Needs reply'], ['unknown', 'Unknown numbers']]

// WhatsApp inbox: every WhatsApp thread on the client timeline, plus messages from numbers that match no lead.
// Receiving is built; sending needs the WhatsApp connection, so replies are switched off until it is set up.
export default function WhatsAppInbox({ head, onGo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(null)
  const [thread, setThread] = useState(null)
  const [articles, setArticles] = useState([])
  const [sim, setSim] = useState(false)
  const [linking, setLinking] = useState(false)
  const box = useRef(null)

  const load = useCallback(() => apiGet('/api/whatsapp/inbox' + qs({ filter: filter === 'all' ? '' : filter, q })).then(setData, setError), [filter, q])
  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t) }, [load, q])
  useEffect(() => { const id = setInterval(() => { if (!document.hidden) load() }, 5000); return () => clearInterval(id) }, [load])
  // Ask Invytra for new messages now and every 20 seconds, then show them. (The server's webhook delivers instantly when it can; this covers the rest.)
  const checkNew = useCallback(() => apiPost('/api/whatsapp/pull', {}).then(r => { if (r.new) load(); return r }, () => null), [load])
  useEffect(() => { checkNew(); const id = setInterval(() => { if (!document.hidden) checkNew() }, 20000); return () => clearInterval(id) }, [checkNew])
  useEffect(() => { apiGet('/api/articles').then(r => setArticles(r.articles), () => {}) }, [])

  const threads = data?.threads || []
  const current = threads.find(t => t.key === sel) || (sel ? null : threads[0]) || null
  const key = current?.key

  // Open a thread: a client's conversation, or an unknown number's messages. Opening marks it read.
  useEffect(() => {
    setThread(null)
    if (!key) return
    let alive = true
    const done = () => load()
    if (key.startsWith('L:')) {
      apiGet('/api/conversations/' + key.slice(2)).then(d => {
        if (!alive) return
        setThread({ kind: 'lead', d })
        if (d.messages.some(m => m.channel === 'whatsapp' && m.direction === 'in' && !m.seen)) apiPost(`/api/conversations/${key.slice(2)}/read`, {}).then(done, () => {})
      }, e => alive && setThread({ error: e.message }))
    } else {
      apiGet('/api/whatsapp/strays/' + key.slice(2)).then(d => {
        if (!alive) return
        setThread({ kind: 'stray', d })
        apiPost('/api/whatsapp/strays/' + key.slice(2), {}).then(done, () => {})
      }, e => alive && setThread({ error: e.message }))
    }
    return () => { alive = false }
  }, [key])
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [thread])

  if (error) return <>{head()}<Empty title="Couldn’t load the WhatsApp inbox">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 500 }} /></>

  const actions = <>
    {data.connected && <button className="btn" onClick={async () => { const r = await checkNew(); toast(r ? (r.new ? `${r.new} new message${r.new === 1 ? '' : 's'} from WhatsApp` : 'No new messages') : 'Couldn’t reach WhatsApp', r ? undefined : 'alert') }}>Check for new messages</button>}
    {data.can_simulate && <button className="btn soft" onClick={() => setSim(true)}>Simulate incoming message</button>}
  </>
  const msgs = !thread || thread.error ? [] : thread.kind === 'lead'
    ? thread.d.messages.filter(m => m.channel === 'whatsapp').map(m => ({ id: m.id, mine: m.direction === 'out', text: m.body, at: m.at, by: m.by }))
    : thread.d.messages.map(m => ({ id: m.id, mine: false, text: m.body, at: m.at }))
  const wa = thread?.kind === 'lead' ? thread.d.channels.whatsapp : null
  const copy = text => { navigator.clipboard?.writeText(text).then(() => toast('Copied · paste it into WhatsApp'), () => toast('Couldn’t copy', 'alert')) }
  let lastDay = ''

  return (
    <>
      {head(actions)}
      {!data.connected && <div style={{ marginBottom: 14 }}><Note icon="info"><b>Receiving is ready, replying is not.</b> {data.webhook_ready ? 'Incoming messages from WhatsApp appear here.' : 'WhatsApp is not connected yet, so no new messages arrive on their own.'} Replies can’t be sent from here until the connection is set up.</Note></div>}
      <div className="wa">
        <div className="wa-list">
          <div style={{ padding: 10, borderBottom: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="search-in"><Icon name="search" /><input placeholder="Search name, ID or number" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
            <div className="seg" style={{ width: '100%' }}>
              {FILTERS.map(([k, label]) => <button key={k} className={filter === k ? 'on' : ''} style={{ flex: 1 }} onClick={() => setFilter(k)}>{label} {k !== 'all' && <span className="count">{data.counts[k]}</span>}</button>)}
            </div>
          </div>
          {data.shown_of > threads.length && <div className="muted" style={{ fontSize: 12, padding: '6px 12px' }}>Showing the newest {threads.length} of {data.shown_of} conversations. Search to find older ones.</div>}
          {threads.length ? threads.map(x => (
            <button key={x.key} className={'wa-it' + (x.key === key ? ' on' : '')} onClick={() => setSel(x.key)}>
              <Avatar name={x.name} small />
              <div className="grow">
                <div className="row sb"><b>{x.name}</b><span className="muted" style={{ fontSize: 11 }}>{ago(x.last.at)}</span></div>
                <div className="s">{x.last.direction === 'out' ? 'You: ' : ''}{x.last.text}</div>
              </div>
              {x.unseen > 0 && <span className="badge-dot" style={{ position: 'static', border: 0 }}>{x.unseen}</span>}
            </button>
          )) : <div className="muted" style={{ padding: 16, fontSize: 12.5 }}>{q || filter !== 'all' ? 'Nothing matches.' : 'No WhatsApp messages yet.'}</div>}
        </div>
        {!current ? <div className="wa-main"><Empty title="No conversation selected">WhatsApp messages from clients appear here.</Empty></div>
          : !thread ? <div className="wa-main"><div className="skel" style={{ height: 400, margin: 16 }} /></div>
            : thread.error ? <div className="wa-main"><Empty title="Not available">{thread.error}</Empty></div> : (
              <>
                <div className="wa-main">
                  <div className="row" style={{ padding: '12px 16px', borderBottom: '1px solid var(--line)', background: 'var(--bg)' }}>
                    <b>{current.name}</b>
                    {current.lead_id ? <Pill tone={current.opted_in ? 'green' : 'red'}>{current.opted_in ? 'Opted in' : 'No opt-in'}</Pill> : <Pill tone="amber">Unknown number</Pill>}
                    {current.case && <span className="muted" style={{ fontSize: 12 }}>Return: {current.case.status.replace(/_/g, ' ')}</span>}
                    <span className="grow" />
                    {current.lead_id ? <button className="btn xs" onClick={() => onGo('conversation/' + current.lead_id)}>Open conversation</button>
                      : <button className="btn xs pri" onClick={() => setLinking(true)}>Link to a lead</button>}
                  </div>
                  <div className="wa-msgs" ref={box}>
                    <div className="chat">
                      {msgs.length ? msgs.map(m => {
                        const day = fdate(m.at), sep = day !== lastDay ? <div className="cm-day">{day === fdate(Date.now()) ? 'Today' : day}</div> : null
                        lastDay = day
                        return <div key={m.id}>{sep}<div className={'bub ' + (m.mine ? 'me' : 'them')}>{m.text}<small>{ftime(m.at)}{m.by ? ' · ' + m.by : ''}</small></div></div>
                      }) : <div className="muted" style={{ textAlign: 'center', fontSize: 12.5, marginTop: 30 }}>No WhatsApp messages in this conversation.</div>}
                    </div>
                  </div>
                  {wa && !wa.reason && thread.d.can_send
                    ? <Reply d={thread.d} onSent={() => { apiGet('/api/conversations/' + thread.d.lead.lead_id).then(d => setThread({ kind: 'lead', d })); load() }} />
                    : <div className="cm-ro"><Icon name="lock" style={{ width: 13, height: 13, verticalAlign: -2 }} /> {thread.kind === 'stray' ? 'Link this number to a lead to keep the conversation on their timeline.' : (wa?.reason || thread.d.read_only_reason || 'Replies are off.') + ' You can still email the client from Conversations.'}</div>}
                </div>
                <div className="wa-side">
                  <div className="sub-h">Client</div>
                  {current.lead_id ? (
                    <div className="kv">
                      <div><div className="k">Phone</div><div className="v mono nocopy">{current.phone}</div></div>
                      <div><div className="k">Return</div><div className="v">{current.case ? current.case.return_type : '—'}</div></div>
                      <div><div className="k">Stage</div><div className="v">{current.case ? current.case.status.replace(/_/g, ' ') : 'Not a client yet'}</div></div>
                      <div><div className="k">Open tickets</div><div className="v">{current.open_tickets}</div></div>
                    </div>
                  ) : <div className="muted" style={{ fontSize: 12.5 }}>No lead has this number: {current.phone}. Link it to a lead to see their details here.</div>}
                  <div className="hr" />
                  <div className="sub-h">Canned replies</div>
                  <div className="list">
                    {articles.length ? articles.map(a => (
                      <button key={a.id} className="li" style={{ width: '100%', textAlign: 'left', fontSize: 12.5 }} title="Copy this answer" onClick={() => copy(a.body)}>
                        <Icon name="copy" style={{ width: 13, height: 13, color: 'var(--muted)' }} /><span className="grow">{a.title}</span>
                      </button>
                    )) : <div className="muted" style={{ fontSize: 12 }}>No Knowledge-base articles.</div>}
                  </div>
                </div>
              </>
            )}
      </div>
      {sim && (
        <Modal title="Simulate an incoming message" submit="Receive message" onClose={() => setSim(false)} onSubmit={async v => {
          const r = await apiPost('/api/whatsapp/simulate', { phone: v.phone, body: v.body, name: v.name })
          await load()
          toast(r.result === 'lead' ? 'Message added to the client’s timeline' : 'Message from an unknown number')
        }}>
          <Note icon="alert">Test tool, development only. It adds a pretend message and is recorded in the audit log.</Note>
          <Field label="From (phone number)"><input className="inp" name="phone" defaultValue="+1 650 555 0123" /></Field>
          <Field label="Profile name (optional)"><input className="inp" name="name" defaultValue="Test Person" /></Field>
          <Field label="Message"><textarea className="inp" name="body" defaultValue="Hi, when will my return be filed?" /></Field>
          <div className="muted" style={{ fontSize: 12 }}>Use a lead’s own number to see it land on their timeline.</div>
        </Modal>
      )}
      {linking && current && <LinkLead stray={thread?.d} onClose={() => setLinking(false)} onLinked={leadId => { setSel('L:' + leadId); load(); toast('Linked · messages moved to the lead’s timeline') }} keyOf={current.key.slice(2)} />}
    </>
  )
}

function Reply({ d, onSent }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async e => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try { await apiPost(`/api/conversations/${d.lead.lead_id}/send`, { channel: 'whatsapp', body: text }); setText(''); onSent() } catch (err) { toast(err.message, 'alert') } finally { setBusy(false) }
  }
  return (
    <form className="wa-comp" onSubmit={send}>
      <input className="inp" placeholder="Type a reply…" style={{ flex: 1, minWidth: 160, height: 34 }} aria-label="Reply" value={text} onChange={e => setText(e.target.value)} />
      <button className="btn pri sm" type="submit" disabled={busy}><Icon name="send" />Send</button>
    </form>
  )
}

function LinkLead({ keyOf, onClose, onLinked }) {
  const [found, setFound] = useState([])
  const search = text => {
    if (text.trim().length < 2) return setFound([])
    apiGet('/api/leads' + qs({ q: text.trim() })).then(r => setFound((r.results || []).slice(0, 8)), () => {})
  }
  return (
    <Modal title="Link this number to a lead" submit="Link" onClose={onClose} onSubmit={async v => {
      const leadId = (v.lead || '').trim().split(' ')[0]
      if (!leadId) return 'Choose a lead.'
      const r = await apiPost(`/api/whatsapp/strays/${keyOf}/link`, { lead_id: leadId })
      onLinked(r.lead_id)
    }}>
      <Field label="Lead"><input className="inp" name="lead" list="lkl" autoComplete="off" placeholder="Lead ID or name" onChange={e => search(e.target.value)} />
        <datalist id="lkl">{found.map(l => <option key={l.lead_id} value={`${l.lead_id} · ${l.name}`} />)}</datalist></Field>
      <Note icon="info">All messages from this number move onto the lead’s timeline. The link is saved in the audit log.</Note>
    </Modal>
  )
}
