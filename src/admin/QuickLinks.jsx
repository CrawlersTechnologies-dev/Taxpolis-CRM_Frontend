import { useState } from 'react'
import { demoId, useDemo } from '../demo/store'
import { DataTable } from '../demo/parts'
import { Field, Icon, Modal, toast } from '../ui'

const short = u => (u.length > 48 ? u.slice(0, 48) + '…' : u)

// Admin → Quick links (demo data): the tax tools and forms clients see in the portal.
export default function QuickLinks({ head }) {
  const [links, setLinks] = useDemo('qlinks')
  const [editing, setEditing] = useState(null) // null = closed, {} = new, link = edit

  const save = link => setLinks(list => (link.id ? list.map(q => (q.id === link.id ? link : q)) : [...list, { ...link, id: demoId('q'), i: 'link', on: true }]))
  const toggle = (id, on) => { setLinks(list => list.map(q => (q.id === id ? { ...q, on } : q))); toast('Saved') }

  return (
    <>
      {head(<button className="btn pri" onClick={() => setEditing({})}><Icon name="plus" />Add link</button>)}
      <DataTable dense rows={links} cols={[
        { h: 'Group', cell: q => q.g },
        { h: 'Label', cell: q => <span className="nm">{q.l}</span> },
        { h: 'Link', cell: q => <a href={q.u} target="_blank" rel="noopener noreferrer" className="lnk mono" style={{ fontSize: 11.5 }}>{short(q.u)}</a> },
        { h: 'Show', cell: q => <input type="checkbox" className="chk" checked={q.on} aria-label="Show" onChange={e => toggle(q.id, e.target.checked)} /> },
        { h: '', r: true, cell: q => (
          <span className="btns" style={{ justifyContent: 'flex-end' }}>
            <button className="btn xs ghost" onClick={() => setEditing(q)}>Edit</button>
            <button className="btn xs ghost" aria-label="Delete" onClick={() => { setLinks(list => list.filter(x => x.id !== q.id)); toast('Link removed') }}><Icon name="x" /></button>
          </span>
        ) },
      ]} />
      {editing && <LinkForm link={editing} groups={[...new Set(links.map(q => q.g))]} onClose={() => setEditing(null)} onSave={save} />}
    </>
  )
}

function LinkForm({ link, groups, onClose, onSave }) {
  return (
    <Modal title={link.id ? 'Edit link' : 'Add link'} onClose={onClose} onSubmit={v => {
      if (!v.l.trim()) return 'Add a label.'
      if (!/^https:\/\/[^\s]+\.[^\s]+/.test(v.u.trim())) return 'Enter a full https:// link.'
      onSave({ ...link, g: v.g.trim() || 'Other', l: v.l.trim(), u: v.u.trim() })
      toast('Link saved')
    }}>
      <Field label="Group"><input className="inp" name="g" list="qlG" defaultValue={link.g || 'Important tax tools'} />
        <datalist id="qlG">{groups.map(g => <option key={g} value={g} />)}</datalist></Field>
      <Field label="Label *"><input className="inp" name="l" defaultValue={link.l || ''} /></Field>
      <Field label="URL *"><input className="inp mono" name="u" defaultValue={link.u || 'https://'} /></Field>
    </Modal>
  )
}
