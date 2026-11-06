import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

// Document fields: the documents clients can be asked for, and when each is added to a new link by itself. Owner only.
// (The tax questions clients answer are the questionnaire on the upload page.)
export default function DocFields({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [review, setReview] = useState(null)
  const load = () => apiGet('/api/admin/doc-fields').then(setD, setError)
  useEffect(() => { load(); apiGet('/api/admin/doc-flow').then(r => setReview(r.link_review), () => {}) }, [])
  const setFlow = async on => { try { const r = await apiPut('/api/admin/doc-flow', { link_review: on }); setReview(r.link_review); toast(on ? 'Link documents now wait for the agent' : 'Link documents now go straight to Process', 'lock') } catch (e) { toast(e.message, 'alert') } }

  if (error) return <>{head()}<Empty title="Document fields aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>

  const F = d.fields
  const act = async (fn, msg) => { try { await fn(); toast(msg); load() } catch (e) { toast(e.message, 'alert') } }
  const toggle = x => act(() => apiPut(`/api/admin/doc-fields/${x.id}`, { active: !x.active }), x.name + (x.active ? ' is hidden from new links' : ' is active'))

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />New document</button>)}
      <Kpis items={[{ l: 'Documents', v: F.filter(x => x.active).length, d: 'active' }, { l: 'Added to every link', v: F.filter(x => x.active && x.auto === 'all').length },
        { l: 'Optional', v: F.filter(x => x.active && !x.required).length }, { l: 'Hidden', v: F.filter(x => !x.active).length }]} />
      {review !== null && (
        <Panel title="After the client submits from the link">
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <input type="checkbox" checked={review} onChange={e => setFlow(e.target.checked)} />
            <span><b>Agent reviews first</b><div className="muted" style={{ fontSize: 12.5 }}>On: documents sent from the link wait for the agent (task and notification), who sends the file to Process in one step. Process only sees files moved to it. Off: submissions go straight to Process.</div></span>
          </label>
        </Panel>
      )}
      <div style={{ height: 12 }} />
      <div className="muted" style={{ fontSize: 12.5, margin: '0 0 10px' }}>New documents appear in Generate document link. Existing links and cases keep the documents they were already given.</div>
      <Panel title="Documents to upload" flush right={<span className="muted num">{F.length}</span>}>
        {F.length ? (
          <div className="tw"><table className="t">
            <thead><tr><th>Document</th><th>Files</th><th>Required</th><th>Added automatically</th><th className="r">Used in</th><th>Status</th><th className="r" /></tr></thead>
            <tbody>
              {F.map(x => (
                <tr key={x.id}>
                  <td><span className="nm">{x.name}</span>{x.help && <div className="muted" style={{ fontSize: 12, maxWidth: 320, whiteSpace: 'normal' }}>{x.help}</div>}</td>
                  <td><span className="df-kind"><Icon name="upload" />{x.accept.join(', ')}</span></td>
                  <td><Pill tone={x.required ? 'blue' : ''}>{x.required ? 'Required' : 'Optional'}</Pill></td>
                  <td><span style={{ fontSize: 12.5 }}>{x.auto_text}</span></td>
                  <td className="r"><span className="num">{x.used}</span></td>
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
        ) : <Empty title="No documents yet">Add the documents your clients usually send.</Empty>}
      </Panel>
      <div style={{ height: 16 }} />
      <Note icon="info">The questions clients answer before submitting (personal details, dependents, income and expenses) are the questionnaire on their upload page. They are the same for every client.</Note>
      {dialog?.edit && <FieldEditor x={dialog.edit.id ? dialog.edit : null} d={d} onClose={() => setDialog(null)}
        onSave={async body => { await (dialog.edit.id ? apiPut(`/api/admin/doc-fields/${dialog.edit.id}`, body) : apiPost('/api/admin/doc-fields', body)); toast(dialog.edit.id ? 'Document saved' : 'Document added'); load() }} />}
      {dialog?.del && (
        <Modal title={`Delete “${dialog.del.name}”?`} submit="Delete document" danger onClose={() => setDialog(null)} onSubmit={() => act(() => apiDelete(`/api/admin/doc-fields/${dialog.del.id}`), 'Document deleted')}>
          <div className="fg2">{dialog.del.used ? `It’s on ${dialog.del.used} existing case${dialog.del.used > 1 ? 's' : ''}. Those keep it; it just won’t be offered for new links.` : 'It isn’t on any case yet.'}</div>
        </Modal>
      )}
    </>
  )
}

function FieldEditor({ x, d, onClose, onSave }) {
  const f = x || { name: '', help: '', required: true, auto: 'none', tags: [], accept: d.types, active: true }
  const [auto, setAuto] = useState(f.auto)
  return (
    <Modal title={x ? 'Edit document' : 'New document'} wide submit={x ? 'Save document' : 'Add document'} onClose={onClose} onSubmit={async v => {
      const name = v.name.trim()
      if (name.length < 2) return 'Name the document.'
      const accept = d.types.filter(t => v['acc:' + t])
      if (!accept.length) return 'Allow at least one file type.'
      const tags = d.tags.map(t => t.key).filter(t => v['tag:' + t])
      if (auto === 'tags' && !tags.length) return 'Pick at least one return type.'
      await onSave({ name, help: v.help.trim(), accept, auto, tags, required: v.required === true, active: v.active === true })
    }}>
      <Field label="Document name *"><input className="inp" name="name" defaultValue={f.name} placeholder="e.g. 1095-A health coverage" /></Field>
      <Field label="Help text for the client"><input className="inp" name="help" defaultValue={f.help} maxLength={200} placeholder="Shown under the document. {year} becomes the tax year." /></Field>
      <Field label="Accepted files"><div className="row" style={{ gap: 14 }}>{d.types.map(t => <label className="cb" key={t}><input type="checkbox" className="chk" name={'acc:' + t} defaultChecked={f.accept.includes(t)} /> {t}</label>)}</div></Field>
      <Field label="Add to new document links automatically">
        <select className="inp" value={auto} onChange={e => setAuto(e.target.value)}><option value="none">No · agents pick it when needed</option><option value="all">Yes · every link</option><option value="tags">Only for some return types</option></select>
        {auto === 'tags' && <div className="df-auto" style={{ marginTop: 8 }}>{d.tags.map(t => <label className="cb" key={t.key}><input type="checkbox" className="chk" name={'tag:' + t.key} defaultChecked={f.tags.includes(t.key)} /> {t.label}</label>)}</div>}
      </Field>
      <label className="cb"><input type="checkbox" className="chk" name="required" defaultChecked={f.required} /> Required · the client can’t submit without it</label>
      <label className="cb"><input type="checkbox" className="chk" name="active" defaultChecked={f.active} /> Active · offer it in new document links</label>
      {x?.used > 0 && <Note icon="info">On {x.used} existing case{x.used > 1 ? 's' : ''}. Changes apply to new links; those cases keep what the client was asked.</Note>}
    </Modal>
  )
}
