import { useEffect, useState } from 'react'
import { apiPost } from './api'
import { setKeepSignedIn, setToken } from './authToken'
import AuthLayout from './AuthLayout.jsx'
import OtpInput from './OtpInput.jsx'
import ClientSignUp from './ClientSignUp.jsx'
import { Icon, toast } from './ui'

const PARAM = 'portal_token'

// Opening the emailed link: the token in the address signs the client in, then is removed from the address bar.
export function useMagicLink() {
  const [state, setState] = useState(() => ({ token: new URLSearchParams(window.location.search).get(PARAM), error: '' }))
  useEffect(() => {
    if (!state.token) return
    const clean = () => window.history.replaceState({}, '', window.location.pathname)
    setKeepSignedIn(false)
    apiPost('/api/portal/auth/verify', { token: state.token }).then(r => { clean(); setToken(r.token) }, err => { clean(); setState({ token: null, error: err.message }) })
  }, [state.token])
  return state
}

// Client portal sign-in: type your email, then enter the 6-digit code we email you (or open the link in that email).
export default function ClientSignIn({ initialError = '', onStaff }) {
  const [email, setEmail] = useState('')
  const [step, setStep] = useState('email') // email | code
  const [code, setCode] = useState('')
  const [keep, setKeep] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const [shake, setShake] = useState(false)
  const [locked, setLocked] = useState(false)
  const [wait, setWait] = useState(0)
  const [signup, setSignup] = useState(() => new URLSearchParams(window.location.search).has('ref') || window.location.pathname === '/signup')

  useEffect(() => {
    if (wait <= 0) return
    const t = setInterval(() => setWait(w => Math.max(0, w - 1)), 1000)
    return () => clearInterval(t)
  }, [wait > 0])

  async function ask(e) {
    e?.preventDefault()
    if (!/\S+@\S+\.\S+/.test(email)) return setError('Enter the email address you gave us.')
    setBusy(true)
    setError('')
    try {
      await apiPost('/api/portal/auth/request', { email: email.trim() })
      setStep('code')
      setCode('')
      setLocked(false)
      setWait(60)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function verify(entered = code) {
    if (busy || locked) return
    if (!/^\d{6}$/.test(entered)) return setError('Enter all 6 digits.')
    setBusy(true)
    setError('')
    setKeepSignedIn(keep)
    try {
      const r = await apiPost('/api/portal/auth/verify', { email: email.trim(), code: entered })
      setToken(r.token)
    } catch (err) {
      setCode('')
      setShake(false)
      requestAnimationFrame(() => setShake(true))
      setError(err.message)
      if (err.status === 429) setLocked(true)
      setBusy(false)
    }
  }

  if (signup) return <ClientSignUp onBack={() => setSignup(false)} />
  if (step === 'code') {
    return (
      <AuthLayout certified>
        <button type="button" className="btn ghost sm" style={{ margin: '-6px 0 14px -10px' }} onClick={() => { setStep('email'); setError('') }}>← Back</button>
        <h1>Check your email</h1>
        <p className="lede">If <b className="fg2">{email.trim()}</b> belongs to a Taxpolis client, we have emailed a 6-digit code and a sign-in link. They work once and expire in 15 minutes.</p>
        <form className="au-fields" onSubmit={e => { e.preventDefault(); verify() }}>
          <OtpInput value={code} onChange={setCode} onComplete={verify} shake={shake} />
          {error && <span className="err" role="alert">{error}</span>}
          <label className="cb"><input type="checkbox" className="chk" checked={keep} onChange={e => setKeep(e.target.checked)} /> Keep me signed in on this device</label>
          <button className="btn pri au-btn" type="submit" disabled={busy || locked}>{busy ? 'Checking…' : 'Sign in'}</button>
        </form>
        <p className="muted" style={{ fontSize: 13, marginTop: 18, textAlign: 'center' }}>
          {wait > 0 ? <>Didn’t get it? Ask again in {wait}s</> : <>Didn’t get it? <a className="au-link" onClick={() => { ask(); toast('If we know that email, a new code is on its way', 'mail') }}>Send a new code</a></>}
        </p>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout certified>
      <h1>Client sign-in</h1>
      <p className="lede">Use the email address you gave Taxpolis. We will email you a code, no password needed.</p>
      <form className="au-fields" style={{ marginTop: 18 }} onSubmit={ask}>
        <input className="inp" type="email" autoComplete="email" autoFocus placeholder="you@example.com" aria-label="Your email" value={email} onChange={e => setEmail(e.target.value)} />
        {error && <span className="err" role="alert">{error}</span>}
        <button className="btn pri au-btn" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button>
      </form>
      <div className="dev" style={{ marginTop: 14 }}><Icon name="shield" /><span>We never ask for a password or your SSN here.</span></div>
      <p className="muted" style={{ fontSize: 13, marginTop: 18, textAlign: 'center' }}>New to Taxpolis? <a className="au-link" onClick={() => setSignup(true)}>Create an account</a></p>
      <p className="muted" style={{ fontSize: 13, marginTop: 6, textAlign: 'center' }}>Taxpolis team member? <a className="au-link" onClick={onStaff}>Staff sign-in</a></p>
    </AuthLayout>
  )
}
