import { useState } from 'react'
import { staffName } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { Icon, Pill } from '../ui'
import { fdt, useCompliance } from './shared'

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const mark = t => esc(t).replace(/(guarante\w*|no irs risk|skip report\w*|definitely get)/gi, '<mark style="background:var(--bad-soft);color:var(--bad);border-radius:3px;padding:0 2px">$1</mark>')
const alertOf = m => (/guarante|no irs risk/i.test(m.text) ? <Pill tone="red">Keyword</Pill> : /blocked/i.test(m.text) ? <Pill tone="red">Sensitive data</Pill>
  : /\.pdf|attached/i.test(m.text) ? <Pill tone="amber">Attachment</Pill> : null)

// Message archive (demo data): every message, searchable and read-only.
export default function Archive({ head, me }) {
  const c = useCompliance(me)
  const [q, setQ] = useState('guarantee')
  const all = c.comms.filter(m => m.ch !== 'Call' && !m.internal).map(m => ({
    id: m.key, t: m.t, ch: m.ch, who: m.dir === 'in' ? m.from || 'Client' : m.by ? staffName(m.by) : 'System',
    client: m.dir === 'in' ? m.from || '' : m.to, text: (m.subject ? m.subject + ' — ' : '') + m.body,
  }))
  const text = q.toLowerCase().trim()
  const rows = all.filter(m => !text || `${m.text} ${m.who} ${m.client}`.toLowerCase().includes(text))
  return (
    <>
      {head()}
      <div className="filt">
        <div className="search-in" style={{ maxWidth: 420 }}><Icon name="search" /><input placeholder="Search all messages" aria-label="Search all messages" value={q} onChange={e => setQ(e.target.value)} /></div>
        <span className="muted">{rows.length} of {all.length} messages</span>
      </div>
      <DataTable rows={rows.slice(0, 80)} empty="No messages match" cols={[
        { h: 'Time', cell: m => <span className="muted num">{fdt(m.t)}</span> },
        { h: 'Channel', cell: m => m.ch },
        { h: 'From', cell: m => m.who },
        { h: 'Client', cell: m => m.client },
        { h: 'Message', cell: m => <span className="fg2" style={{ whiteSpace: 'normal' }} dangerouslySetInnerHTML={{ __html: mark(m.text) }} /> },
        { h: 'Alert', cell: alertOf },
      ]} />
    </>
  )
}
