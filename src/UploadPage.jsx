import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './api'
import AuthLayout from './AuthLayout.jsx'
import { Icon, Pill } from './ui'

const API_URL = import.meta.env.VITE_API_URL
const PARAM = 'upload'

export const uploadToken = () => new URLSearchParams(window.location.search).get(PARAM)

// No sign-in on this page: the secret link is the key, and every call carries it.
async function call(method, token, path, body) {
  let res
  try {
    res = await fetch(`${API_URL}/api/upload/${encodeURIComponent(token)}${path}`, { method, body })
  } catch {
    throw new ApiError(0, 'Can’t reach Taxpolis right now. Check your internet and try again.')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, json.detail || Object.values(json).flat().find(v => typeof v === 'string') || `Something went wrong (${res.status}).`)
  return json
}

const TONE = { missing: 'amber', uploaded: 'blue', approved: 'green', rejected: 'amber' }

// The client's secure upload page: each requested document, a button to send it, and a final Submit.
export default function UploadPage() {
  const token = uploadToken()
  const [d, setD] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState('')
  const [done, setDone] = useState(false)
  const picker = useRef(null)
  const target = useRef(null)

  const load = useCallback(() => call('GET', token, '').then(setD, e => setError(e.message)), [token])
  useEffect(() => { load() }, [load])

  async function onFile(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f || !target.current) return
    setMsg('')
    if (f.size > d.max_mb * 1024 * 1024) return setMsg(`That file is over ${d.max_mb} MB.`)
    if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) return setMsg('Please use a PDF, JPG or PNG file.')
    const form = new FormData()
    form.append('file', f)
    setBusy(target.current)
    try { setD(await call('POST', token, `/docs/${target.current}`, form)) } catch (err) { setMsg(err.message) } finally { setBusy(null) }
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

  const todo = d.docs.filter(x => x.status === 'missing' || x.status === 'rejected').length
  return (
    <AuthLayout>
      <h1>Hi {d.client}, upload your documents</h1>
      <p className="lede">Tax Year {d.tax_year} · {d.return_type}. This page is private to you.</p>
      <div className="dev"><Icon name="shield" /><span>PDF, JPG or PNG, up to {d.max_mb} MB each. <b>Never send your SSN or bank details by email or chat.</b> Your agent will take them on a secure call.</span></div>
      <input ref={picker} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" hidden onChange={onFile} />
      {!d.can_upload && <div className="dev" style={{ marginTop: 12 }}><Icon name="check" /><span><b>{done ? 'Thank you, your documents are submitted.' : 'Your documents are already submitted.'}</b> Our team is reviewing them and your agent will contact you if anything else is needed.</span></div>}
      <ul className="au-fields" style={{ listStyle: 'none', padding: 0, marginTop: 16 }}>
        {d.docs.map(x => (
          <li key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
            <div style={{ minWidth: 0 }}>
              <div className="b" style={{ fontSize: 14 }}>{x.name}</div>
              <div className="muted" style={{ fontSize: 12.5 }}>{x.file ? x.file + ' · ' : ''}<Pill tone={TONE[x.status]}>{x.label}</Pill></div>
              {x.remark && <div className="bad" style={{ fontSize: 12.5 }}>{x.remark}</div>}
            </div>
            {d.can_upload && x.status !== 'approved' && (
              <button className={'btn sm ' + (x.status === 'missing' || x.status === 'rejected' ? 'pri' : '')} disabled={busy !== null}
                onClick={() => { target.current = x.id; picker.current.click() }}>{busy === x.id ? 'Uploading…' : x.file ? 'Replace' : 'Upload'}</button>
            )}
          </li>
        ))}
      </ul>
      {msg && <span className="err" role="alert" style={{ display: 'block', marginTop: 10 }}>{msg}</span>}
      {d.can_upload && (
        <button className="btn pri au-btn" style={{ marginTop: 16 }} disabled={busy !== null || todo > 0} onClick={submit}>
          {busy === 'submit' ? 'Submitting…' : todo > 0 ? `${todo} document${todo === 1 ? '' : 's'} still needed` : 'Submit my documents'}
        </button>
      )}
      <p className="muted" style={{ fontSize: 12.5, marginTop: 14, textAlign: 'center' }}>Link works until {new Date(d.expires_at).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. Questions? Reply to the email your agent sent you.</p>
    </AuthLayout>
  )
}
