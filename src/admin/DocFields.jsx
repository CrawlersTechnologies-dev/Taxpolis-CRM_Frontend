import { useState } from 'react'
import { useDemo } from '../demo/store'
import { DF_KINDS, DF_TAGS, dfAutoText, dfKind } from '../demo/admin'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'
import { Kpis } from '../demo/parts'

// Document fields (demo data): what clients are asked for on the upload link.
export default function DocFields({ head }) {
  const [fields, setFields] = useDemo('docFields')
  const [cases] = useDemo('cases')
  const [, setAudit] = useDemo('audit')
  const [filter, setFilter] = useState('')
  const [dialog, setDialog] = useState(null)
  const audit = (ev, rec) => setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev, rec, res: 'ok', ip: '103.211.18.40' }, ...a])
  const uses = x => cases.filter(k => x.kind === 'file' && k.docs.some(d => d.name === x.name)).length
  const shown = fields.filter(x => !filter || (filter === 'file' ? x.kind === 'file' : x.kind !== 'file'))
  const files = shown.filter(x => x.kind === 'file'), info = shown.filter(x => x.kind !== 'file')
  const toggle = x => { setFields(l => l.map(y => (y.id === x.id ? { ...y, active: !y.active } : y))); audit('Document field ' + (x.active ? 'hidden' : 'shown'), x.name); toast(x.name + (x.active ? ' is hidden from new links' : ' is active')) }

  const table = list => (
    <div className="tw"><table className="t">
      <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Added automatically</th><th className="r">Used in</th><th>Status</th><th className="r" /></tr></thead>
      <tbody>
        {list.map(x => (
          <tr key={x.id}>
            <td><span className="nm">{x.name}</span>{x.help && <div className="muted" style={{ fontSize: 12, maxWidth: 320, whiteSpace: 'normal' }}>{x.help}</div>}</td>
            <td><span className="df-kind"><Icon name={dfKind(x.kind)[2]} />{dfKind(x.kind)[1]}{x.kind === 'file' ? <span className="muted"> · {x.accept}</span> : x.kind === 'select' ? <span className="muted"> · {x.options.length} options</span> : null}</span></td>
            <td><Pill tone={x.required ? 'blue' : ''}>{x.required ? 'Required' : 'Optional'}</Pill></td>
            <td><span style={{ fontSize: 12.5 }}>{dfAutoText(x)}</span></td>
            <td className="r"><span className="num">{uses(x)}</span></td>
            <td><Pill tone={x.active ? 'green' : ''}>{x.active ? 'Active' : 'Hidden'}</Pill></td>
            <td className="r"><span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
              <button className="btn xs" onClick={() => setDialog({ edit: x })}>Edit</button>
              <button className="btn xs ghost" onClick={() => toggle(x)}>{x.active ? 'Hide' : 'Show'}</button>
              <button className="btn xs ghost" aria-label={'Delete ' + x.name} onClick={() => setDialog({ del: x })}><Icon name="trash" style={{ width: 13, height: 13 }} /></button>
            </span></td>
          </tr>
        ))}
      </tbody>
    </table></div>
  )
  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />New field</button>)}
      <Kpis items={[{ l: 'Document uploads', v: fields.filter(x => x.kind === 'file' && x.active).length, d: 'active' }, { l: 'Client questions', v: fields.filter(x => x.kind !== 'file' && x.active).length, d: 'active' },
        { l: 'Added to every link', v: fields.filter(x => x.active && x.auto === 'all').length }, { l: 'Hidden', v: fields.filter(x => !x.active).length }]} />
      <div className="filt">
        <div className="seg">{[['', 'All fields'], ['file', 'Documents'], ['info', 'Questions']].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
        <span className="muted" style={{ fontSize: 12.5 }}>New fields appear in Generate document link, Send to Process and Admin → Document links.</span>
      </div>
      {filter !== 'info' && <Panel title="Documents to upload" flush right={<span className="muted num">{files.length}</span>}>{files.length ? table(files) : <Empty title="No document fields" />}</Panel>}
      {filter !== 'file' && <><div style={{ height: 16 }} /><Panel title="Questions for the client" flush right={<span className="muted num">{info.length}</span>}>
        <div className="muted" style={{ fontSize: 12, padding: '0 16px 10px' }}>Clients answer these on the upload page before submitting.</div>{info.length ? table(info) : <Empty title="No questions yet">Add a short text, number, date or dropdown question.</Empty>}</Panel></>}
      {dialog?.edit && <FieldEditor x={dialog.edit.id ? dialog.edit : null} used={dialog.edit.id ? uses(dialog.edit) : 0} fields={fields} onClose={() => setDialog(null)} onSave={rec => {
        setFields(l => (rec.id ? l.map(y => (y.id === rec.id ? { ...y, ...rec } : y)) : [...l, { ...rec, id: 'F-' + (Math.max(0, ...l.map(y => +y.id.slice(2))) + 1), created: Date.now() }]))
        audit(rec.id ? 'Document field edited' : 'Document field added', rec.name); toast(rec.id ? 'Field saved' : 'Field added')
      }} />}
      {dialog?.del && (
        <Modal title={`Delete “${dialog.del.name}”?`} submit="Delete field" danger onClose={() => setDialog(null)} onSubmit={() => { setFields(l => l.filter(y => y.id !== dialog.del.id)); audit('Document field deleted', dialog.del.name); toast('Field deleted') }}>
          <div className="fg2">{uses(dialog.del) ? `It’s used in ${uses(dialog.del)} existing link${uses(dialog.del) > 1 ? 's' : ''}. Those links keep it; it just won’t be offered for new links.` : 'It isn’t used in any link yet.'}</div>
        </Modal>
      )}
    </>
  )
}

function FieldEditor({ x, used, fields, onClose, onSave }) {
  const d = x || { name: '', kind: 'file', help: '', required: true, auto: 'none', tags: [], options: [], accept: 'PDF, JPG, PNG', active: true }
  const [kind, setKind] = useState(d.kind)
  const [auto, setAuto] = useState(d.auto)
  return (
    <Modal title={x ? 'Edit field' : 'New field'} wide submit={x ? 'Save field' : 'Add field'} onClose={onClose} onSubmit={v => {
      const name = v.name.trim()
      if (name.length < 2) return 'Name the field.'
      if (fields.some(y => y.id !== x?.id && y.name.toLowerCase() === name.toLowerCase())) return 'A field with this name already exists.'
      const options = (v.options || '').split('\n').map(s => s.trim()).filter(Boolean)
      if (kind === 'select' && options.length < 2) return 'Add at least two dropdown options.'
      const accept = ['PDF', 'JPG', 'PNG'].filter(t => v['acc:' + t]).join(', ')
      if (kind === 'file' && !accept) return 'Allow at least one file type.'
      const tags = DF_TAGS.map(t => t[0]).filter(t => v['tag:' + t])
      if (auto === 'tags' && !tags.length) return 'Pick at least one return type.'
      onSave({ ...(x ? { id: x.id } : {}), name, kind, help: v.help.trim(), options, accept: accept || d.accept, auto, tags, required: v.required === true, active: v.active === true })
    }}>
      <div className="kv2">
        <Field label="Field name *"><input className="inp" name="name" defaultValue={d.name} placeholder="e.g. 1095-A health coverage" /></Field>
        <Field label="Type"><select className="inp" value={kind} disabled={used > 0} title={used ? 'Already used in links' : undefined} onChange={e => setKind(e.target.value)}>{DF_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
      </div>
      <Field label="Help text for the client"><input className="inp" name="help" defaultValue={d.help} placeholder="Shown under the field on the upload page" /></Field>
      {kind === 'select' && <Field label="Dropdown options *"><textarea className="inp" name="options" style={{ minHeight: 80 }} placeholder="One option per line" defaultValue={d.options.join('\n')} /></Field>}
      {kind === 'file' && <Field label="Accepted files"><div className="row" style={{ gap: 14 }}>{['PDF', 'JPG', 'PNG'].map(t => <label className="cb" key={t}><input type="checkbox" className="chk" name={'acc:' + t} defaultChecked={d.accept.includes(t)} /> {t}</label>)}</div></Field>}
      <Field label="Add to new document links automatically">
        <select className="inp" value={auto} onChange={e => setAuto(e.target.value)}><option value="none">No · agents pick it when needed</option><option value="all">Yes · every link</option><option value="tags">Only for some return types</option></select>
        {auto === 'tags' && <div className="df-auto" style={{ marginTop: 8 }}>{DF_TAGS.map(([t, l]) => <label className="cb" key={t}><input type="checkbox" className="chk" name={'tag:' + t} defaultChecked={d.tags.includes(t)} /> {l}</label>)}</div>}
      </Field>
      <label className="cb"><input type="checkbox" className="chk" name="required" defaultChecked={d.required} /> Required · the client can’t submit without it</label>
      <label className="cb"><input type="checkbox" className="chk" name="active" defaultChecked={d.active} /> Active · show in the document list for new links</label>
      {used > 0 && <Note icon="info">Used in {used} existing link{used > 1 ? 's' : ''}. Changes apply to new links; existing links keep what the client was asked.</Note>}
    </Modal>
  )
}
