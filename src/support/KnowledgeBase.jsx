import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { FilterBar } from '../parts'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'
import CpaCalls from './CpaCalls.jsx'

const SORTS = [['uses', 'Most used'], ['az', 'A to Z'], ['new', 'Recently updated']]

// Knowledge base and booking (Support): searchable answers in English and Hindi, and CPA call booking.
// Copy an answer or open it in WhatsApp; each use is counted so the most useful answers rise to the top.
export default function KnowledgeBase({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [lang, setLang] = useState('en') // en | hi
  const [cat, setCat] = useState('')
  const [sort, setSort] = useState('uses')
  const [dialog, setDialog] = useState(null) // { edit: article | {} } | { del: article }

  const load = useCallback(() => apiGet('/api/articles').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load the Knowledge base">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const mg = data.can_manage
  const text = x => (lang === 'hi' ? x.body_hi : x.body)
  const inLang = data.articles.filter(x => lang === 'en' || x.hindi)
  const cats = data.categories.map(c => [c, inLang.filter(x => x.category === c).length]).filter(([, n]) => n > 0)
  const shown = inLang.filter(x => (!cat || x.category === cat) && (!q || (x.title + ' ' + x.body + ' ' + (x.body_hi || '')).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (sort === 'az' ? a.title.localeCompare(b.title) : sort === 'new' ? new Date(b.updated_at) - new Date(a.updated_at) : b.uses - a.uses))

  const counted = id => apiPost(`/api/articles/${id}/use`).then(() => load(), () => {})
  const copy = x => navigator.clipboard?.writeText(`${x.title}\n${text(x) || x.body}`).then(() => { toast('Answer copied', 'link'); counted(x.id) }, () => toast('Could not copy', 'alert'))
  const whatsapp = x => { window.open('https://wa.me/?text=' + encodeURIComponent(text(x) || x.body), '_blank', 'noopener'); counted(x.id) }

  return (
    <>
      {head(mg && <button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />Add article</button>)}
      <div className="grid g21">
        <div className="stack">
          <FilterBar q={q} onQ={setQ} placeholder="Search answers, e.g. refund, FBAR, W-2" value={cat} onValue={setCat}
            chips={[['', 'All', inLang.length], ...cats.map(([c, n]) => [c, c, n])]}>
            <div className="chips" role="group" aria-label="Language">
              {[['en', 'English'], ['hi', 'हिन्दी']].map(([k, l]) => <button key={k} className={'chip' + (lang === k ? ' on' : '')} onClick={() => setLang(k)}>{l}</button>)}
            </div>
            <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          </FilterBar>
          <div className="muted" style={{ fontSize: 12.5 }}>{shown.length} article{shown.length === 1 ? '' : 's'}</div>
          {shown.length ? shown.map(x => (
            <Panel key={x.id} title={x.title} right={mg && <span className="btns">
              <button className="btn xs" onClick={() => setDialog({ edit: x })}>Edit</button>
              <button className="btn xs ghost" aria-label="Delete" onClick={() => setDialog({ del: x })}><Icon name="trash" style={{ width: 13, height: 13 }} /></button>
            </span>}>
              <div className="fg2" style={{ fontSize: 13 }}>{text(x) || <span className="muted">The Hindi answer has not been written yet. Showing English: {x.body}</span>}</div>
              <div className="row" style={{ marginTop: 10 }}>
                <Pill tone="violet">{x.category}</Pill>
                {x.languages.split(', ').map(l => <Pill key={l} tone={l === 'HI' ? 'violet' : 'blue'}>{l}</Pill>)}
                <span className="muted" style={{ fontSize: 12 }}>used {x.uses}×</span>
                <span className="grow" />
                <button className="btn xs" onClick={() => copy(x)}><Icon name="link" />Copy answer</button>
                <button className="btn xs soft" onClick={() => whatsapp(x)}><Icon name="wa" />Use in WhatsApp</button>
              </div>
            </Panel>
          )) : <Empty title={data.articles.length ? 'No articles match' : 'No articles yet'} />}
        </div>
        <CpaCalls />
      </div>
      {dialog?.edit && (
        <Modal title={dialog.edit.id ? 'Edit article' : 'Add article'} submit={dialog.edit.id ? 'Save' : 'Add article'} onClose={() => setDialog(null)} onSubmit={async v => {
          const body = { title: v.title, body: v.body, body_hi: v.body_hi, category: v.category, hindi: v.hindi }
          if (dialog.edit.id) await apiPut(`/api/articles/${dialog.edit.id}`, body)
          else await apiPost('/api/articles', body)
          await load()
          toast(dialog.edit.id ? 'Article saved' : 'Article added')
        }}>
          <Field label="Title *"><input className="inp" name="title" defaultValue={dialog.edit.title || ''} /></Field>
          <Field label="Category"><select className="inp" name="category" defaultValue={dialog.edit.category || 'General'}>{data.categories.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Answer (English) *"><textarea className="inp" name="body" style={{ minHeight: 110 }} defaultValue={dialog.edit.body || ''} /></Field>
          <Field label="Answer (हिन्दी)"><textarea className="inp" name="body_hi" style={{ minHeight: 90 }} defaultValue={dialog.edit.body_hi || ''} placeholder="Optional. Clients and staff who prefer Hindi see this." /></Field>
          <label className="cb"><input type="checkbox" className="chk" name="hindi" defaultChecked={!!dialog.edit.hindi} /> Mark as available in Hindi</label>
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
