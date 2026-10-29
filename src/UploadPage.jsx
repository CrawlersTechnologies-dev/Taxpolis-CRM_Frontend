import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './api'
import AuthLayout from './AuthLayout.jsx'
import { Icon, Pill } from './ui'

const API_URL = import.meta.env.VITE_API_URL
const PARAM = 'upload'

export const uploadToken = () => new URLSearchParams(window.location.search).get(PARAM)

// No sign-in on this page: the secret link is the key, and every call carries it.
async function call(method, token, path, body, json) {
  let res
  try {
    res = await fetch(`${API_URL}/api/upload/${encodeURIComponent(token)}${path}`, {
      method, body: json ? JSON.stringify(json) : body, headers: json ? { 'Content-Type': 'application/json' } : undefined,
    })
  } catch {
    throw new ApiError(0, 'Can’t reach Taxpolis right now. Check your internet and try again.')
  }
  const out = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, out.detail || Object.values(out).flat().find(v => typeof v === 'string') || `Something went wrong (${res.status}).`)
  return out
}

const TONE = { missing: 'amber', uploaded: 'blue', approved: 'green', rejected: 'amber' }
const okType = f => /\.(pdf|jpe?g|png)$/i.test(f.name)
const nameFrom = f => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Additional document'

// The client's secure upload page: each requested document, a button to send it, extra documents they add, and a final Submit.
export default function UploadPage() {
  const token = uploadToken()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState(false)
  const [extra, setExtra] = useState('')
  const [over, setOver] = useState(false)
  const picker = useRef(null)
  const multi = useRef(null)
  const target = useRef(null)

  const load = useCallback(() => call('GET', token, '').then(setD, e => setError(e.message)), [token])
  useEffect(() => { load() }, [load])

  const check = f => {
    if (f.size > d.max_mb * 1024 * 1024) return `${f.name} is over ${d.max_mb} MB.`
    if (!okType(f)) return `${f.name}: please use a PDF, JPG or PNG file.`
    return ''
  }
  const send = async (docId, f) => {
    const form = new FormData()
    form.append('file', f)
    return call('POST', token, `/docs/${docId}`, form)
  }

  async function onFile(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f || !target.current) return
    setMsg('')
    const bad = check(f)
    if (bad) return setMsg(bad)
    setBusy(target.current)
    try { setD(await send(target.current, f)) } catch (err) { setMsg(err.message) } finally { setBusy(null) }
  }

  // Several files at once: they fill the documents still needed, in order; any left over become additional documents.
  async function onMany(files) {
    const list = [...files]
    if (!list.length) return
    setMsg('')
    const bad = list.map(check).find(Boolean)
    if (bad) return setMsg(bad)
    setBusy('many')
    try {
      let cur = d
      for (const f of list) {
        const slot = cur.docs.find(x => (x.status === 'missing' || x.status === 'rejected') && !x.optional) || cur.docs.find(x => x.status === 'missing')
        let id = slot?.id
        if (!id) {
          const base = nameFrom(f)
          let name = base
          for (let n = 2; cur.docs.some(x => x.name.toLowerCase() === name.toLowerCase()); n++) name = `${base} (${n})`.slice(0, 60)
          cur = await call('POST', token, '/docs', null, { name })
          id = cur.docs.find(x => x.name === name)?.id
        }
        cur = await send(id, f)
      }
      setD(cur)
    } catch (err) {
      setMsg(err.message)
      load()
    } finally { setBusy(null) }
  }

  async function addExtra() {
    const name = extra.trim()
    if (!name) return
    setMsg('')
    setBusy('add')
    try { setD(await call('POST', token, '/docs', null, { name })); setExtra('') } catch (err) { setMsg(err.message) } finally { setBusy(null) }
  }

  async function submit() {
    setMsg('')
    setBusy('submit')
    try { setD(await call('POST', token, '/submit')); setDone(true) } catch (err) { setMsg(err.message) } finally { setBusy(null) }
  }

  if (error) {
    return <AuthLayout><h1>This link isn’t working</h1><p className="lede">{error}</p></AuthLayout>
  }
  if (!d) return <AuthLayout><h1>Opening your upload page…</h1><p className="lede">One moment.</p></AuthLayout>

  const accept = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'
  const sent = d.docs.filter(x => x.file).length
  return (
    <AuthLayout>
      <h1>Hi {d.client}, upload your documents</h1>
      <p className="lede">Tax Year {d.tax_year} · {d.return_type}. This page is private to you.</p>
      <div className="dev"><Icon name="shield" /><span>PDF, JPG or PNG, up to {d.max_mb} MB each. <b>Never send your SSN or bank details by email or chat.</b> Your agent will take them on a secure call.</span></div>
      <input ref={picker} type="file" accept={accept} hidden onChange={onFile} />
      <input ref={multi} type="file" accept={accept} multiple hidden onChange={e => { const f = e.target.files; onMany(f); e.target.value = '' }} />
      {!d.can_upload && <div className="dev" style={{ marginTop: 12 }}><Icon name="check" /><span><b>{done ? 'Thank you, your documents are submitted.' : 'Your documents are already submitted.'}</b> Our team is reviewing them and your agent will contact you if anything else is needed.</span></div>}
      <div className="muted" style={{ fontSize: 13, marginTop: 14, fontWeight: 600 }}>{sent} of {d.docs.length} uploaded</div>
      <ul className="au-fields" style={{ listStyle: 'none', padding: 0, marginTop: 6 }}>
        {d.docs.map(x => (
          <li key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
            <div style={{ minWidth: 0 }}>
              <div className="b" style={{ fontSize: 14 }}>{x.name}{x.optional && <span className="muted" style={{ fontWeight: 500 }}> (optional)</span>}{x.added && <> <Pill tone="blue">Added by you</Pill></>}</div>
              <div className="muted" style={{ fontSize: 12.5 }}>{x.file ? x.file + ' · ' : x.hint ? x.hint + ' · ' : ''}<Pill tone={TONE[x.status]}>{x.label}</Pill></div>
              {x.remark && <div className="bad" style={{ fontSize: 12.5 }}>{x.remark}</div>}
            </div>
            {d.can_upload && x.status !== 'approved' && (
              <button className={'btn sm ' + ((x.status === 'missing' && !x.optional) || x.status === 'rejected' ? 'pri' : '')} disabled={busy !== null}
                onClick={() => { target.current = x.id; picker.current.click() }}>{busy === x.id ? 'Uploading…' : x.file ? 'Replace' : 'Upload'}</button>
            )}
          </li>
        ))}
      </ul>
      {d.can_upload && (
        <>
          <div className={'drop' + (over ? ' over' : '')} role="button" tabIndex={0} aria-label="Drop several files here or press to choose"
            style={{ marginTop: 16, border: '1.5px dashed var(--line)', borderRadius: 12, padding: '20px 14px', textAlign: 'center', cursor: 'pointer', background: over ? 'var(--brand-soft)' : 'transparent' }}
            onClick={() => multi.current.click()} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); multi.current.click() } }}
            onDragOver={e => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
            onDrop={e => { e.preventDefault(); setOver(false); onMany(e.dataTransfer.files) }}>
            <Icon name="upload" style={{ width: 24, height: 24 }} />
            <div className="b" style={{ marginTop: 6 }}>{busy === 'many' ? 'Uploading…' : 'Or drop several files here'}</div>
            <div className="muted" style={{ fontSize: 12.5 }}>They fill the documents still needed, in order. Any extra files are added as additional documents.</div>
          </div>
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="extraDoc">Have another document to send? <span className="muted" style={{ fontWeight: 500 }}>(optional)</span></label>
            <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
              <input className="inp" id="extraDoc" placeholder="e.g. 1099-B brokerage statement, Child care receipts" value={extra} maxLength={60}
                onChange={e => setExtra(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addExtra() } }} />
              <button type="button" className="btn" disabled={busy !== null || !extra.trim()} onClick={addExtra}><Icon name="plus" />Add</button>
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>Type the document’s name and press Add, then use its Upload button. Extra documents never hold up your submission.</div>
          </div>
        </>
      )}
      {msg && <span className="err" role="alert" style={{ display: 'block', marginTop: 10 }}>{msg}</span>}
      {d.can_upload && (
        <button className="btn pri au-btn" style={{ marginTop: 16 }} disabled={busy !== null || d.needed > 0} onClick={submit}>
          <Icon name="send" />{busy === 'submit' ? 'Submitting…' : d.needed > 0 ? `Upload ${d.needed} more to submit` : 'Submit my documents'}
        </button>
      )}
      <p className="muted" style={{ fontSize: 12.5, marginTop: 14, textAlign: 'center' }}><Icon name="lock" style={{ width: 13, height: 13 }} /> Your files are encrypted. Never send your SSN by email or chat. Link works until {new Date(d.expires_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.</p>
    </AuthLayout>
  )
}
