import { useCallback, useEffect, useState } from 'react'
import { apiGet, qs } from '../api'
import { DataTable } from '../parts'
import { Empty, Icon, Note, Pill } from '../ui'

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const SCOPES = [['all', 'Everything'], ['client', 'Client messages'], ['chat', 'Private team chats']]

// The text with the risky wording highlighted. The text is escaped first, so nothing a person typed can run as code.
function marked(text, patterns) {
  let out = esc(text)
  patterns.forEach(p => { try { out = out.replace(new RegExp('(' + p + ')', 'gi'), '<mark>$1</mark>') } catch { /* skip a bad pattern */ } })
  return out
}

// Message archive: every client message and team chat, searchable and read-only.
export default function Archive({ head }) {
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [scope, setScope] = useState('client')
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  // Searching runs when the person presses Enter or changes the scope, not on every key, so each look at the team chats is logged once.
  const load = useCallback(() => apiGet('/api/compliance/archive' + qs({ q, scope })).then(setData, setError), [q, scope])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t open the archive">{error.message}</Empty></>
  return (
    <>
      {head()}
      <div className="filt">
        <form className="search-in" style={{ maxWidth: 420 }} onSubmit={e => { e.preventDefault(); setQ(text.trim()) }}>
          <Icon name="search" /><input placeholder="Search all messages, then press Enter" aria-label="Search all messages" value={text} onChange={e => setText(e.target.value)} />
        </form>
        <select className="inp" aria-label="What to search" style={{ height: 34, width: 'auto' }} value={scope} onChange={e => setScope(e.target.value)}>
          {SCOPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {data && <span className="muted">{data.items.length === data.limit ? `Showing the newest ${data.limit}. Search to narrow down.` : `${data.items.length} messages`}</span>}
      </div>
      {scope !== 'client' && <Note icon="shield">Private team chats are included. Each time you open this archive with them, it is written to the audit log.</Note>}
      {!data ? <div className="skel" style={{ height: 300 }} /> : (
        <DataTable rows={data.items.map(m => ({ ...m, id: m.key }))} empty="No messages match" cols={[
          { h: 'Time', cell: m => <span className="muted num">{fdt(m.at)}</span> },
          { h: 'Channel', cell: m => m.channel },
          { h: 'From', cell: m => m.who },
          { h: 'Client / chat', cell: m => m.client },
          { h: 'Message', cell: m => <span className="fg2" style={{ whiteSpace: 'normal', display: 'block', minWidth: 300 }} dangerouslySetInnerHTML={{ __html: marked(m.text, m.patterns) }} /> },
          { h: 'Alert', cell: m => <span style={{ display: 'flex', flexWrap: 'wrap', gap: 4, maxWidth: 200 }}>{m.alerts.map(a => <Pill key={a} tone="red">{a}</Pill>)}</span> },
        ]} />
      )}
    </>
  )
}
