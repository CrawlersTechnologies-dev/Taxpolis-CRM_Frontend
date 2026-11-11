import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'
import CpaCalls from './CpaCalls.jsx'

// Knowledge base and booking (Support): searchable answers in English and Hindi, and CPA call booking.
// The answers and the CPA call booking are real.
export default function KnowledgeBase({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [dialog, setDialog] = useState(null) // { edit: article | {} } | { del: article }

  const load = useCallback(() => apiGet('/api/articles').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load the Knowledge base">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const mg = data.can_manage
  const shown = data.articles.filter(x => !q || (x.title + ' ' + x.body).toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      {head(mg && <button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />Add article</button>)}
      <div className="grid g21">
        <div className="stack">
          <div className="search-in" style={{ maxWidth: 'none', height: 42, flex: 'none', alignSelf: 'stretch' }}><Icon name="search" />
            <input placeholder="Search articles" aria-label="Search articles" value={q} onChange={e => setQ(e.target.value)} /></div>
          {shown.length ? shown.map(x => (
            <Panel key={x.id} title={x.title} right={mg && <span className="btns">
              <button className="btn xs" onClick={() => setDialog({ edit: x })}>Edit</button>
              <button className="btn xs ghost" aria-label="Delete" onClick={() => setDialog({ del: x })}><Icon name="trash" style={{ width: 13, height: 13 }} /></button>
            </span>}>
              <div className="fg2" style={{ fontSize: 13 }}>{x.body}</div>
              <div className="row" style={{ marginTop: 10 }}>
                {x.languages.split(', ').map(l => <Pill key={l} tone={l === 'HI' ? 'violet' : 'blue'}>{l}</Pill>)}
                <span className="muted" style={{ fontSize: 12 }}>used {x.uses}×</span>
              </div>
            </Panel>
          )) : <Empty title={data.articles.length ? 'No articles match' : 'No articles yet'} />}
        </div>
        <CpaCalls />
      </div>
      {dialog?.edit && (
        <Modal title={dialog.edit.id ? 'Edit article' : 'Add article'} submit={dialog.edit.id ? 'Save' : 'Add article'} onClose={() => setDialog(null)} onSubmit={async v => {
          const body = { title: v.title, body: v.body, hindi: v.hindi }
          if (dialog.edit.id) await apiPut(`/api/articles/${dialog.edit.id}`, body)
          else await apiPost('/api/articles', body)
          await load()
          toast(dialog.edit.id ? 'Article saved' : 'Article added')
        }}>
          <Field label="Title *"><input className="inp" name="title" defaultValue={dialog.edit.title || ''} /></Field>
          <Field label="Answer *"><textarea className="inp" name="body" style={{ minHeight: 120 }} defaultValue={dialog.edit.body || ''} /></Field>
          <label className="cb"><input type="checkbox" className="chk" name="hindi" defaultChecked={!!dialog.edit.hindi} /> Also available in Hindi</label>
        </Modal>
      )}
      {dialog?.del && (
        <Modal title={`Delete “${dialog.del.title}”?`} submit="Delete article" danger onClose={() => setDialog(null)} onSubmit={async () => {
          await apiDelete(`/api/articles/${dialog.del.id}`)
          await load()
          toast('Article deleted')
        }}>
          <div className="fg2">The article is removed for the whole team. The deletion is saved in the audit log.</div>
        </Modal>
      )}
    </>
  )
}
