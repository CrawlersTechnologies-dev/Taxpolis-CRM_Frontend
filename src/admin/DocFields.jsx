import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

// Document fields: what clients are asked for on the upload link. Documents to upload, and short questions to answer
// (text, number, date or dropdown), each with when it is added to new links. Owner only.
export default function DocFields({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [review, setReview] = useState(null)
  const [filter, setFilter] = useState('') // '' | file | info
  const load = () => apiGet('/api/admin/doc-fields').then(setD, setError)
  useEffect(() => { load(); apiGet('/api/admin/doc-flow').then(r => setReview(r.link_review), () => {}) }, [])
  const setFlow = async on => { try { const r = await apiPut('/api/admin/doc-flow', { link_review: on }); setReview(r.link_review); toast(on ? 'Link documents now wait for the agent' : 'Link documents now go straight to Process', 'lock') } catch (e) { toast(e.message, 'alert') } }

  if (error) return <>{head()}<Empty title="Document fields aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>

  const all = d.fields
  const isFile = x => x.kind === 'file'
  const F = all.filter(x => !filter || (filter === 'file' ? isFile(x) : !isFile(x)))
  const files = F.filter(isFile), questions = F.filter(x => !isFile(x))
  const act = async (fn, msg) => { try { await fn(); toast(msg); load() } catch (e) { toast(e.message, 'alert') } }
  const toggle = x => act(() => apiPut(`/api/admin/doc-fields/${x.id}`, { active: !x.active }), x.name + (x.active ? ' is hidden from new links' : ' is active'))
  const KIND_ICON = { file: 'upload', text: 'file', number: 'chart', date: 'cal', select: 'chev' }
  const table = rows => (
    <div className="tw"><table className="t">
      <thead><tr><th>Field</th><th>Type</th><th>Required</th><th>Added automatically</th><th className="r">Used in</th><th>Status</th><th className="r" /></tr></thead>
      <tbody>
        {rows.map(x => (
          <tr key={x.id}>
            <td><span className="nm">{x.name}</span>{x.help && <div className="muted" style={{ fontSize: 12, maxWidth: 320, whiteSpace: 'normal' }}>{x.help}</div>}</td>
            <td><span className="df-kind"><Icon name={KIND_ICON[x.kind] || 'file'} />{x.kind_label}{isFile(x) ? <span className="muted"> · {x.accept.join(', ')}</span> : x.kind === 'select' ? <span className="muted"> · {x.options.length} options</span> : null}</span></td>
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
  )

  return (
    <>
      {head(<button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />New field</button>)}
      <Kpis items={[{ l: 'Document uploads', v: all.filter(x => isFile(x) && x.active).length, d: 'active' }, { l: 'Client questions', v: all.filter(x => !isFile(x) && x.active).length, d: 'active' },
        { l: 'Added to every link', v: all.filter(x => x.active && x.auto === 'all').length }, { l: 'Hidden', v: all.filter(x => !x.active).length }]} />
      {review !== null && (
        <Panel title="After the client submits from the link">
          <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <input type="checkbox" checked={review} onChange={e => setFlow(e.target.checked)} />
            <span><b>Agent reviews first</b><div className="muted" style={{ fontSize: 12.5 }}>On: documents sent from the link wait for the agent (task and notification), who sends the file to Process in one step. Process only sees files moved to it. Off: submissions go straight to Process.</div></span>
          </label>
        </Panel>
      )}
      <div className="filt" style={{ marginTop: 12 }}>
        <div className="seg">{[['', 'All fields'], ['file', 'Documents'], ['info', 'Questions']].map(([k, l]) => <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>)}</div>
        <span className="muted" style={{ fontSize: 12.5 }}>New fields apply to new document links. Existing links keep what the client was already asked.</span>
      </div>
      {filter !== 'info' && (
        <Panel title="Documents to upload" flush right={<span className="muted num">{files.length}</span>}>
          {files.length ? table(files) : <Empty title="No document fields">Add the documents your clients usually send.</Empty>}
        </Panel>
      )}
      {filter !== 'file' && <>
        <div style={{ height: 16 }} />
        <Panel title="Questions for the client" flush sub="Clients answer these on the upload page before submitting. Staff see the answers on the case, under Client questionnaire." right={<span className="muted num">{questions.length}</span>}>
          {questions.length ? table(questions) : <Empty title="No questions yet">Add a short text, number, date or dropdown question.</Empty>}
        </Panel>
      </>}
      <div style={{ height: 16 }} />
      <Note icon="info">The tax questionnaire (personal details, dependents, income and expenses) is separate: it is the same for every client and is on their upload page too.</Note>
      {dialog?.edit && <FieldEditor x={dialog.edit.id ? dialog.edit : null} d={d} onClose={() => setDialog(null)}
        onSave={async body => { await (dialog.edit.id ? apiPut(`/api/admin/doc-fields/${dialog.edit.id}`, body) : apiPost('/api/admin/doc-fields', body)); toast(dialog.edit.id ? 'Field saved' : 'Field added'); load() }} />}
      {dialog?.del && (
        <Modal title={`Delete “${dialog.del.name}”?`} submit="Delete field" danger onClose={() => setDialog(null)} onSubmit={() => act(() => apiDelete(`/api/admin/doc-fields/${dialog.del.id}`), 'Field deleted')}>
          <div className="fg2">{dialog.del.used ? `It’s on ${dialog.del.used} existing link${dialog.del.used > 1 ? 's' : ''}. Those keep it; it just won’t be offered for new links.` : 'It isn’t used in any link yet.'}</div>
        </Modal>
      )}
    </>
  )
}

function FieldEditor({ x, d, onClose, onSave }) {
  const f = x || { name: '', kind: 'file', options: [], help: '', required: true, auto: 'none', tags: [], accept: d.types, active: true }
  const [auto, setAuto] = useState(f.auto)
  const [kind, setKind] = useState(f.kind)
  const file = kind === 'file'
  const lockKind = x?.used > 0
  return (
    <Modal title={x ? 'Edit field' : 'New field'} wide submit={x ? 'Save field' : 'Add field'} onClose={onClose} onSubmit={async v => {
      const name = v.name.trim()
      if (name.length < 2) return 'Name the field.'
      const accept = d.types.filter(t => v['acc:' + t])
      if (file && !accept.length) return 'Allow at least one file type.'
      const options = (v.options || '').split('\n').map(o => o.trim()).filter(Boolean)
      if (kind === 'select' && options.length < 2) return 'Add at least two dropdown options.'
      if (!file && auto === 'none') return 'Pick when the question is asked.'
      const tags = d.tags.map(t => t.key).filter(t => v['tag:' + t])
      if (auto === 'tags' && !tags.length) return 'Pick at least one return type.'
      await onSave({ name, kind, options, help: v.help.trim(), accept, auto, tags, required: v.required === true, active: v.active === true })
    }}>
      <div className="kv2">
        <Field label="Field name *"><input className="inp" name="name" defaultValue={f.name} maxLength={60} placeholder={file ? 'e.g. 1095-A health coverage' : 'e.g. Months you lived in the US'} /></Field>
        <Field label="Type">
          <select className="inp" value={kind} disabled={lockKind} title={lockKind ? 'Already used in links' : undefined} onChange={e => { setKind(e.target.value); if (e.target.value !== 'file' && auto === 'none') setAuto('all') }}>
            {d.kinds.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Help text for the client"><input className="inp" name="help" defaultValue={f.help} maxLength={200} placeholder="Shown under the field on the upload page. {year} becomes the tax year." /></Field>
      {kind === 'select' && <Field label="Dropdown options *"><textarea className="inp" name="options" style={{ minHeight: 80 }} defaultValue={f.options.join('\n')} placeholder="One option per line" /></Field>}
      {file && <Field label="Accepted files"><div className="row" style={{ gap: 14 }}>{d.types.map(t => <label className="cb" key={t}><input type="checkbox" className="chk" name={'acc:' + t} defaultChecked={f.accept.includes(t)} /> {t}</label>)}</div></Field>}
      <Field label={file ? 'Add to new document links automatically' : 'Ask on new document links'}>
        <select className="inp" value={auto} onChange={e => setAuto(e.target.value)}>
          {file && <option value="none">No · agents pick it when needed</option>}
          <option value="all">{file ? 'Yes · every link' : 'Every link'}</option><option value="tags">Only for some return types</option>
        </select>
        {auto === 'tags' && <div className="df-auto" style={{ marginTop: 8 }}>{d.tags.map(t => <label className="cb" key={t.key}><input type="checkbox" className="chk" name={'tag:' + t.key} defaultChecked={f.tags.includes(t.key)} /> {t.label}</label>)}</div>}
      </Field>
      <label className="cb"><input type="checkbox" className="chk" name="required" defaultChecked={f.required} /> Required · the client can’t submit without it</label>
      <label className="cb"><input type="checkbox" className="chk" name="active" defaultChecked={f.active} /> Active · {file ? 'offer it in new document links' : 'ask it on new document links'}</label>
      {x?.used > 0 && <Note icon="info">Used in {x.used} existing link{x.used > 1 ? 's' : ''}. Changes apply to new links; existing links keep what the client was asked.</Note>}
    </Modal>
  )
}
