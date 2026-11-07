import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Empty, Modal, ago, toast } from '../ui'

// Every update the person has had: newest first, 25 at a time, with a "missed" (unread) filter and a search.
export default function AllUpdates({ onClose, onGo }) {
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [term, setTerm] = useState('')
  const [page, setPage] = useState(1)
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => { const t = setTimeout(() => { setTerm(q.trim()); setPage(1) }, 300); return () => clearTimeout(t) }, [q])
  useEffect(() => {
    setD(null)
    apiGet(`/api/work/notifications/all?filter=${filter}&page=${page}&q=${encodeURIComponent(term)}`).then(setD, setError)
  }, [filter, page, term])

  const markRead = async () => {
    try { await apiPost('/api/work/notifications'); toast('All marked as read', 'check'); setD(x => x && { ...x, unread: 0, items: x.items.map(i => ({ ...i, read: true })) }) } catch (e) { toast(e.message, 'alert') }
  }
  const open = n => {
    if (!n.read) apiPost('/api/work/notifications', { id: n.id }).then(() => {}, () => {})
    if (n.link) { onClose(); onGo(n.link) }
  }

  return (
    <Modal title="All updates" wide submit={null} onClose={onClose}>
      <div className="filt" style={{ marginBottom: 8 }}>
        <div className="chips">
          <button type="button" className={'chip' + (filter === 'all' ? ' on' : '')} onClick={() => { setFilter('all'); setPage(1) }}>All</button>
          <button type="button" className={'chip' + (filter === 'unread' ? ' on' : '')} onClick={() => { setFilter('unread'); setPage(1) }}>Missed{d && d.unread ? ` · ${d.unread}` : ''}</button>
        </div>
        <input className="inp" type="search" placeholder="Search updates" value={q} onChange={e => setQ(e.target.value)} style={{ height: 34, maxWidth: 220 }} aria-label="Search updates" />
        {d && d.unread > 0 && <button type="button" className="btn xs ghost" onClick={markRead}>Mark all read</button>}
      </div>
      {error ? <Empty title="Couldn’t load updates">{error.message}</Empty> : !d ? <div className="skel" style={{ height: 200 }} /> : d.items.length ? (
        <div style={{ maxHeight: '55vh', overflow: 'auto' }}>
          {d.items.map(n => (
            <button key={n.id} type="button" onClick={() => open(n)}
              style={{ display: 'flex', gap: 10, width: '100%', textAlign: 'left', padding: '9px 4px', border: 0, borderBottom: '1px solid var(--line)', background: 'none', color: 'inherit', cursor: n.link ? 'pointer' : 'default' }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', flex: 'none', marginTop: 6, background: n.read ? 'transparent' : 'var(--brand)' }} />
              <span style={{ flex: 1 }}><span style={{ display: 'block', fontSize: 13 }}>{n.text}</span><small className="muted">{ago(n.at)}</small></span>
            </button>
          ))}
        </div>
      ) : <Empty title={filter === 'unread' ? 'Nothing missed' : 'No updates'}>{term ? 'Nothing matches that search.' : ''}</Empty>}
      {d && d.pages > 1 && (
        <div className="row sb" style={{ marginTop: 10 }}>
          <button type="button" className="btn xs" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Newer</button>
          <span className="muted" style={{ fontSize: 12 }}>Page {d.page} of {d.pages} · {d.total} updates</span>
          <button type="button" className="btn xs" disabled={page >= d.pages} onClick={() => setPage(p => p + 1)}>Older</button>
        </div>
      )}
    </Modal>
  )
}
