import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Field, Icon, Modal, toast } from '../ui'

const short = u => (u.length > 48 ? u.slice(0, 48) + '…' : u)

// Admin → Quick links: the official tax tools and forms clients see on their Tax tools page. Owner only.
export default function QuickLinks({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(null) // null = closed, {} = new, link = edit
  const load = () => apiGet('/api/quick-links?all=1').then(setD, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Quick links aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 240 }} /></>

  const act = async (fn, msg) => { try { await fn(); toast(msg); load() } catch (e) { toast(e.message, 'alert') } }

  return (
    <>
      {head(<button className="btn pri" onClick={() => setEditing({})}><Icon name="plus" />Add link</button>)}
      <DataTable dense rows={d.links} empty="No links yet" cols={[
        { h: 'Group', cell: q => q.group },
        { h: 'Label', cell: q => <span className="nm">{q.label}</span> },
        { h: 'Link', cell: q => <a href={q.url} target="_blank" rel="noopener noreferrer" className="lnk mono" style={{ fontSize: 11.5 }}>{short(q.url)}</a> },
        { h: 'Show', cell: q => <input type="checkbox" className="chk" checked={q.on} aria-label={'Show ' + q.label} onChange={e => act(() => apiPut(`/api/admin/quick-links/${q.id}`, { on: e.target.checked }), 'Saved')} /> },
        { h: '', r: true, cell: q => (
          <span className="btns" style={{ justifyContent: 'flex-end' }}>
            <button className="btn xs ghost" onClick={() => setEditing(q)}>Edit</button>
            <button className="btn xs ghost" aria-label={'Remove ' + q.label} onClick={() => act(() => apiDelete(`/api/admin/quick-links/${q.id}`), 'Link removed')}><Icon name="x" /></button>
          </span>
        ) },
      ]} />
      {editing && <LinkForm link={editing} groups={[...new Set(d.links.map(q => q.group))]} onClose={() => setEditing(null)} onSaved={load} />}
    </>
  )
}

function LinkForm({ link, groups, onClose, onSaved }) {
  return (
    <Modal title={link.id ? 'Edit link' : 'Add link'} onClose={onClose} onSubmit={async v => {
      if (!v.l.trim()) return 'Add a label.'
      if (!/^https:\/\/[^\s]+\.[^\s]+/.test(v.u.trim())) return 'Enter a full https:// link.'
      const body = { group: v.g.trim() || 'Other', label: v.l.trim(), url: v.u.trim(), icon: link.icon }
      await (link.id ? apiPut(`/api/admin/quick-links/${link.id}`, body) : apiPost('/api/admin/quick-links', body))
      toast('Link saved')
      onSaved()
    }}>
      <Field label="Group"><input className="inp" name="g" list="qlG" defaultValue={link.group || 'Important tax tools'} />
        <datalist id="qlG">{groups.map(g => <option key={g} value={g} />)}</datalist></Field>
      <Field label="Label *"><input className="inp" name="l" defaultValue={link.label || ''} /></Field>
      <Field label="URL *"><input className="inp mono" name="u" defaultValue={link.url || 'https://'} /></Field>
    </Modal>
  )
}
