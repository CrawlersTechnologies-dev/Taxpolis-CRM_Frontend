import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Dropdown, Icon, ago } from '../ui'

const TABS = [['all', 'All'], ['mail', 'Emails'], ['tk', 'Tickets']]

// The client's top-right inbox: emails Taxpolis sent and replies to help requests. Opening it marks everything read.
export default function ClientInbox({ onGo }) {
  const [d, setD] = useState({ items: [], unread: 0 })
  const [tab, setTab] = useState('all')
  const [open, setOpen] = useState(null)
  const load = () => apiGet('/api/portal/inbox').then(setD, () => {})
  useEffect(() => {
    load()
    const t = setInterval(load, 60000)
    window.addEventListener('tx:changed', load)
    return () => { clearInterval(t); window.removeEventListener('tx:changed', load) }
  }, [])
  const items = d.items.filter(i => tab === 'all' || (tab === 'mail' ? i.kind === 'mail' : i.kind !== 'mail'))
  const seen = () => { if (d.unread) { apiPost('/api/portal/inbox').then(() => {}, () => {}); setD(x => ({ ...x, unread: 0 })) } }

  return (
    <Dropdown id="ddBell" button={({ toggle }) => (
      <button className="icon-btn" aria-label={`Inbox${d.unread ? `, ${d.unread} new` : ''}`} onClick={() => { toggle(); seen() }}>
        <Icon name="mail" />
        {d.unread > 0 && <span className="badge-dot">{d.unread}</span>}
      </button>
    )}>
      <div className="menu right" style={{ width: 360 }}>
        <div className="mh" style={{ display: 'flex', justifyContent: 'space-between' }}>From Taxpolis <span className="muted" style={{ fontWeight: 400, fontSize: 11.5 }}>{d.items.length ? 'Latest first' : ''}</span></div>
        <div style={{ display: 'flex', gap: 6, padding: '4px 12px 8px' }}>
          {TABS.map(([k, l]) => <button key={k} type="button" className={'chip' + (tab === k ? ' on' : '')} onClick={e => { e.stopPropagation(); setTab(k) }}>{l}</button>)}
        </div>
        <div style={{ maxHeight: 380, overflow: 'auto' }}>
          {items.length ? items.slice(0, 20).map(i => (
            <button key={i.id} style={{ alignItems: 'flex-start', whiteSpace: 'normal', textAlign: 'left' }} onClick={e => { e.stopPropagation(); setOpen(open === i.id ? null : i.id) }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 600 }}>{i.title}</span>
                <small className="muted">{ago(i.at)}</small>
                {open === i.id && <span style={{ display: 'block', fontSize: 12.5, marginTop: 4, whiteSpace: 'pre-wrap' }}>{i.body}</span>}
              </span>
            </button>
          )) : <div className="mi muted">Nothing yet</div>}
        </div>
        <div className="sep" />
        <button onClick={() => onGo('phelp')}><Icon name="plus" />Raise a ticket / view all tickets</button>
      </div>
    </Dropdown>
  )
}
