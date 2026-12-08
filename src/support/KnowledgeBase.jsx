import { useCallback, useEffect, useRef, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'
import CpaCalls from './CpaCalls.jsx'

const SORTS = [['uses', 'Most used'], ['az', 'A to Z'], ['new', 'Recently updated']]
const LANGS = [['all', 'All'], ['en', 'English'], ['hi', 'हिन्दी']]
const CAT_ICON = { 'Filing & FBAR': 'file', Documents: 'folder', Signing: 'check', Refunds: 'receipt', General: 'info' }

// The search words highlighted, so Support sees why an article matched.
function Hi({ text, q }) {
  const w = q.trim()
  if (!w) return text
  const parts = text.split(new RegExp('(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'))
  return parts.map((p, i) => (i % 2 ? <mark key={i} className="kb-m">{p}</mark> : p))
}

// Knowledge base and booking (Support): ready answers in English and Hindi, CPA call booking across US and India time zones,
// and the tax tools clients also see in their portal. Each copy or WhatsApp use is counted, so the most useful answers rise to the top.
export default function KnowledgeBase({ head, onGo }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [links, setLinks] = useState([])
  const [q, setQ] = useState('')
  const [lang, setLang] = useState('all')
  const [cat, setCat] = useState('')
  const [sort, setSort] = useState('uses')
  const [open, setOpen] = useState(null) // the article shown in full
  const [booking, setBooking] = useState(false)
  const [dialog, setDialog] = useState(null) // { edit: article | {} } | { del: article }
  const search = useRef(null)

  const load = useCallback(() => apiGet('/api/articles').then(setData, setError), [])
  useEffect(() => { load() }, [load])
  useEffect(() => { apiGet('/api/quick-links').then(r => setLinks(r.links), () => {}) }, [])
  // "/" jumps to the search box, as in the prototype
  useEffect(() => {
    const onKey = e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); search.current?.focus() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const bookBtn = <button className={'btn' + (booking ? '' : ' pri')} onClick={() => setBooking(b => !b)}><Icon name="cal" />Book a CPA call</button>
  if (error) return <>{head()}<Empty title="Couldn’t load the Knowledge base">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const mg = data.can_manage
  const all = data.articles
  const text = x => (lang === 'hi' && x.body_hi ? x.body_hi : x.body)
  const inLang = all.filter(x => lang !== 'hi' || x.hindi)
  const cats = data.categories.map(c => [c, inLang.filter(x => x.category === c).length]).filter(([, n]) => n > 0)
  const shown = inLang.filter(x => (!cat || x.category === cat) && (!q.trim() || (x.title + ' ' + x.body + ' ' + (x.body_hi || '')).toLowerCase().includes(q.trim().toLowerCase())))
    .sort((a, b) => (sort === 'az' ? a.title.localeCompare(b.title) : sort === 'new' ? new Date(b.updated_at) - new Date(a.updated_at) : b.uses - a.uses))
  const top = Math.max(0, ...all.map(x => x.uses))

  const counted = id => apiPost(`/api/articles/${id}/use`).then(() => load(), () => {})
  const copyText = (s, done) => (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => { toast(done, 'check'); return true }, () => { toast('Could not copy', 'alert'); return false })
  const copy = x => copyText(text(x), 'Answer copied').then(ok => ok && counted(x.id))
  // Copies the answer and opens the WhatsApp inbox, where Support pastes it into the client's chat.
  const whatsapp = x => copyText(x.title + '\n\n' + text(x), 'Copied for WhatsApp').then(ok => { if (ok) { counted(x.id); onGo?.('inbox') } })

  return (
    <>
      {head(<>{bookBtn}{mg && <button className="btn" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />Add article</button>}</>)}
      <div className="grid g21" style={{ alignItems: 'start' }}>
        <div className="stack" style={{ gap: 0 }}>
          <div className="kb-stats">
            <div className="kb-stat"><div className="l">Articles</div><div className="v">{all.length}</div></div>
            <div className="kb-stat"><div className="l">In Hindi</div><div className="v">{all.filter(x => x.hindi).length}</div></div>
            <div className="kb-stat"><div className="l">Times used</div><div className="v">{all.reduce((s, x) => s + x.uses, 0).toLocaleString()}</div></div>
          </div>
          <div className="kb-top">
            <label className="kb-search"><Icon name="search" />
              <input ref={search} value={q} onChange={e => { setQ(e.target.value); setOpen(null) }} placeholder="Search answers, e.g. refund, FBAR, W-2" aria-label="Search articles" />
              {q ? <button type="button" className="icon-btn" aria-label="Clear search" onClick={() => setQ('')}><Icon name="x" /></button> : <kbd>/</kbd>}
            </label>
            <div className="kb-seg" role="group" aria-label="Language">
              {LANGS.map(([k, l]) => <button key={k} type="button" className={lang === k ? 'on' : ''} onClick={() => setLang(k)}>{l}</button>)}
            </div>
          </div>
          <div className="kb-cats">
            {[['', 'All', inLang.length], ...cats.map(([c, n]) => [c, c, n])].map(([k, l, n]) => (
              <button key={l} type="button" className={'chip' + (cat === k ? ' on' : '')} onClick={() => { setCat(k); setOpen(null) }}>{l} <span className="count">{n}</span></button>
            ))}
          </div>
          <Panel title={`${shown.length} article${shown.length === 1 ? '' : 's'}`} flush right={
            <select className="inp" style={{ height: 30, width: 'auto', fontSize: 12.5, padding: '0 26px 0 10px' }} aria-label="Sort" value={sort} onChange={e => setSort(e.target.value)}>
              {SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>}>
            {shown.length ? (
              <div className="kb-list">
                {shown.map(x => (
                  <div key={x.id} className={'kb-it' + (open === x.id ? ' open' : '')} role="button" tabIndex={0} aria-expanded={open === x.id}
                    onClick={() => setOpen(o => (o === x.id ? null : x.id))} onKeyDown={e => e.key === 'Enter' && e.target === e.currentTarget && setOpen(o => (o === x.id ? null : x.id))}>
                    <div className="kb-ico"><Icon name={CAT_ICON[x.category] || 'info'} /></div>
                    <div className="kb-body">
                      <div className="kb-t"><span><Hi text={x.title} q={q} /></span>{x.uses === top && top > 0 && <span className="kb-hot">Most used</span>}</div>
                      <div className="kb-x"><Hi text={text(x)} q={q} /></div>
                      {lang === 'hi' && !x.body_hi && <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>The Hindi answer has not been written yet. Showing English.</div>}
                      <div className="kb-meta">
                        {x.languages.split(', ').map(l => <Pill key={l} tone={l === 'HI' ? 'violet' : 'blue'}>{l === 'HI' ? 'हिन्दी' : 'English'}</Pill>)}
                        <span className="dot" /><span>{x.category}</span><span className="dot" /><span>Used {x.uses}×</span>
                      </div>
                      <div className="kb-acts" onClick={e => e.stopPropagation()}>
                        <button className="btn xs" onClick={() => copy(x)}><Icon name="file" />Copy answer</button>
                        <button className="btn xs ghost" onClick={() => whatsapp(x)}><Icon name="wa" />Use in WhatsApp</button>
                        {mg && <>
                          <span className="grow" />
                          <button className="btn xs ghost" onClick={() => setDialog({ edit: x })}>Edit</button>
                          <button className="btn xs ghost" aria-label="Delete" onClick={() => setDialog({ del: x })}><Icon name="trash" style={{ width: 13, height: 13 }} /></button>
                        </>}
                      </div>
                    </div>
                    <Icon name="chev" className="i kb-chev" />
                  </div>
                ))}
              </div>
            ) : <Empty title={all.length ? 'No articles match' : 'No articles yet'} action={mg && <button className="btn sm pri" onClick={() => setDialog({ edit: { title: q.trim() } })}><Icon name="plus" />Add article</button>}>
              {q ? 'Try a different word, or add an article for this question.' : ''}
            </Empty>}
          </Panel>
        </div>
        <CpaCalls open={booking} onClose={() => setBooking(false)} onBooked={() => setBooking(false)} />
      </div>
      {links.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <Panel title="Tax tools for clients" sub="Share these with clients. They also see them in the portal under Tax tools.">
            <div className="ql-grid">
              {links.map(l => (
                <a className="ql-it" key={l.id} href={l.url} target="_blank" rel="noopener noreferrer">
                  <span className="ico"><Icon name={l.icon || 'link'} /></span>
                  <span style={{ minWidth: 0 }}><b>{l.label}</b><small>{l.url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</small></span>
                </a>
              ))}
            </div>
          </Panel>
        </div>
      )}
      {dialog?.edit && (
        <Modal title={dialog.edit.id ? 'Edit article' : 'Add article'} submit={dialog.edit.id ? 'Save' : 'Publish article'} onClose={() => setDialog(null)} onSubmit={async v => {
          const body = { title: v.title, body: v.body, body_hi: v.body_hi, category: v.category, hindi: v.hindi }
          if (dialog.edit.id) await apiPut(`/api/articles/${dialog.edit.id}`, body)
          else await apiPost('/api/articles', body)
          await load()
          toast(dialog.edit.id ? 'Article saved' : 'Article published')
        }}>
          <Field label="Question / title *"><input className="inp" name="title" defaultValue={dialog.edit.title || ''} placeholder="e.g. When will I get my state refund?" /></Field>
          <Field label="Category"><select className="inp" name="category" defaultValue={dialog.edit.category || 'General'}>{data.categories.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Answer (English) *"><textarea className="inp" name="body" style={{ minHeight: 110 }} defaultValue={dialog.edit.body || ''} /></Field>
          <Field label="Answer (हिन्दी)"><textarea className="inp" name="body_hi" style={{ minHeight: 90 }} defaultValue={dialog.edit.body_hi || ''} placeholder="Optional. Staff who answer in Hindi see this." /></Field>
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
