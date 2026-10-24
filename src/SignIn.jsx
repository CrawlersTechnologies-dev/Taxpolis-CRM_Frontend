import { useEffect, useState } from 'react'
import { apiPost } from './api'
import { setToken } from './authToken'
import { setKeepSignedIn, supabase } from './supabase'
import AuthLayout from './AuthLayout.jsx'
import GoogleButton from './GoogleButton.jsx'
import OtpInput from './OtpInput.jsx'
import { Icon, toast } from './ui'

const eyeIcon = <svg className="i" viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>

// Not built yet (on the "later" list): say so instead of pretending.
const later = what => () => toast(`${what} is coming in a later step.`, 'info')

export default function SignIn() {
  const [mode, setMode] = useState('staff') // staff | client
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [keep, setKeep] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [googleError, setGoogleError] = useState('')
  const [codeSent, setCodeSent] = useState(null) // after Google: where the code went
  const staff = mode === 'staff'

  // Google said who this is; Django checks it and emails a code (no login yet).
  async function withGoogle(credential) {
    setBusy(true)
    setGoogleError('')
    setKeepSignedIn(keep)
    try {
      setCodeSent(await apiPost('/api/auth/google', { credential }))
    } catch (err) {
      setGoogleError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (codeSent) return <EmailCode sent={codeSent} onBack={() => setCodeSent(null)} onResent={setCodeSent} />

  async function submit(e) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.')
    if (!password) return setError('Enter your password.')
    setBusy(true)
    setError('')
    setKeepSignedIn(keep)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    // Supabase gives one code for "no account" and "wrong password" on purpose.
    if (error) setError(error.code === 'invalid_credentials' ? 'Email or password is incorrect.' : error.message)
    // On success, App sees the new session and goes on to two-factor or the CRM.
  }

  const topLink = staff ? null
    : <>New client? <a className="au-link" onClick={later('Client sign-up')}>Sign up</a></>

  return (
    <AuthLayout topLink={topLink}>
      <h1>Sign in</h1>
      <p className="lede">Welcome back. Use your Taxpolis account.</p>
      <div className="seg" role="tablist">
        <button className={staff ? 'on' : ''} onClick={() => { setMode('staff'); setError('') }}>Staff</button>
        <button className={staff ? '' : 'on'} onClick={() => { setMode('client'); setError('') }}>Client portal</button>
      </div>
      <form className="au-fields" onSubmit={submit} noValidate style={{ marginTop: 18 }}>
        <div className="field">
          <label htmlFor="siEmail">{staff ? 'Work email' : 'Email'}</label>
          <input className={'inp' + (error.includes('email') ? ' bad' : '')} id="siEmail" type="email"
            autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} autoFocus />
        </div>
        <div className="field">
          <div className="au-row">
            <label htmlFor="siPw">Password</label>
            <a className="au-link" style={{ fontSize: '12.5px' }} onClick={later('Password reset')}>Forgot password?</a>
          </div>
          <div className="pw">
            <input className="inp" type={showPw ? 'text' : 'password'} id="siPw" autoComplete="current-password"
              value={password} onChange={e => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShowPw(v => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>{eyeIcon}</button>
          </div>
        </div>
        {error && <span className="err" role="alert">{error}</span>}
        <label className="cb">
          <input type="checkbox" className="chk" checked={keep} onChange={e => setKeep(e.target.checked)} />
          Keep me signed in on this device
        </label>
        <button className="btn pri au-btn" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        {staff && <>
          <div className="au-or">or</div>
          <GoogleButton onCredential={withGoogle} disabled={busy} />
          {googleError && <span className="err" role="alert">{googleError}</span>}
        </>}
      </form>
      <p className="muted" style={{ fontSize: 13, marginTop: 20, textAlign: 'center' }}>
        {staff
          ? <>Staff accounts are created by invite. <a className="au-link" onClick={later('Invite links')}>Accept an invite</a></>
          : <>New client? <a className="au-link" onClick={later('Client sign-up')}>Create your portal account</a></>}
      </p>
    </AuthLayout>
  )
}

// "Check your email": the 6-digit code Django emailed after Google sign-in.
// A right code gives Django's login token, and App opens the CRM.
function EmailCode({ sent, onBack, onResent }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const [wait, setWait] = useState(sent.resend_in)
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    setWait(sent.resend_in)
    const t = setInterval(() => setWait(w => Math.max(0, w - 1)), 1000)
    return () => clearInterval(t)
  }, [sent.challenge_id])

  async function verify(entered = code) {
    if (busy || locked) return
    if (!/^\d{6}$/.test(entered)) return setError('Enter all 6 digits.')
    setBusy(true)
    setError('')
    try {
      const r = await apiPost('/api/auth/verify-otp/', { challenge_id: sent.challenge_id, code: entered })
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

  async function resend() {
    setError('')
    try {
      onResent(await apiPost('/api/auth/resend-otp/', { challenge_id: sent.challenge_id }))
      setCode('')
      toast('New code sent', 'mail')
    } catch (err) {
      setError(err.message)
      if (err.data?.retry_after) setWait(err.data.retry_after)
    }
  }

  return (
    <AuthLayout>
      <button type="button" className="btn ghost sm" style={{ margin: '-6px 0 14px -10px' }} onClick={onBack}>← Back</button>
      <h1>Check your email</h1>
      <p className="lede">We sent a 6-digit code to <b className="fg2">{sent.email}</b>. It expires in {Math.round(sent.expires_in / 60)} minutes.</p>
      <div className="dev">
        <Icon name="shield" />
        <span>Signed in with Google. Enter the code to finish signing in.<br />
          <span className="muted">Only the newest code works.</span></span>
      </div>
      <form className="au-fields" onSubmit={e => { e.preventDefault(); verify() }}>
        <OtpInput value={code} onChange={setCode} onComplete={verify} shake={shake} />
        {error && <span className="err" role="alert">{error}</span>}
        <button className="btn pri au-btn" type="submit" disabled={busy || locked}>{busy ? 'Checking…' : 'Verify and continue'}</button>
      </form>
      <p className="muted" style={{ fontSize: 13, marginTop: 18, textAlign: 'center' }}>
        {locked
          ? <a className="au-link" onClick={onBack}>Start again with Google</a>
          : wait > 0
            ? <>Didn’t get it? Resend in {wait}s</>
            : <>Didn’t get it? <a className="au-link" onClick={resend}>Resend code</a></>}
      </p>
    </AuthLayout>
  )
}
