import { useEffect, useState } from 'react'
import { apiPost } from './api'
import { setKeepSignedIn, setToken } from './authToken'
import AuthLayout from './AuthLayout.jsx'
import ClientSignIn, { useMagicLink } from './ClientSignIn.jsx'
import GoogleButton from './GoogleButton.jsx'
import OtpInput from './OtpInput.jsx'
import TotpStep from './TotpStep.jsx'
import { Icon, toast } from './ui'

export default function SignIn() {
  const link = useMagicLink() // an emailed client link in the address bar signs the client in
  const [mode, setMode] = useState(link.token || link.error ? 'client' : 'staff') // staff | client
  const [keep, setKeep] = useState(true)
  const [busy, setBusy] = useState(false)
  const [googleError, setGoogleError] = useState('')
  const [codeSent, setCodeSent] = useState(null) // after Google: where the code went
  const [second, setSecond] = useState(null) // after the emailed code: the authenticator step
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

  if (second) return <TotpStep step={second} onBack={() => { setSecond(null); setCodeSent(null) }} />
  if (codeSent) return <EmailCode sent={codeSent} onBack={() => setCodeSent(null)} onResent={setCodeSent} onSecond={setSecond} />
  if (link.token) return <AuthLayout><h1>Signing you in…</h1><p className="lede">One moment.</p></AuthLayout>
  if (!staff) return <ClientSignIn initialError={link.error} onStaff={() => { setMode('staff'); setGoogleError('') }} />

  return (
    <AuthLayout>
      <h1>Sign in</h1>
      <p className="lede">Welcome back. Use your Taxpolis account.</p>
      <div className="seg" role="tablist">
        <button className={staff ? 'on' : ''} onClick={() => { setMode('staff'); setGoogleError('') }}>Staff</button>
        <button className={staff ? '' : 'on'} onClick={() => setMode('client')}>Client portal</button>
      </div>
      {staff ? (
        <div className="au-fields" style={{ marginTop: 18 }}>
          <GoogleButton onCredential={withGoogle} disabled={busy} />
          {googleError && <span className="err" role="alert">{googleError}</span>}
          <label className="cb">
            <input type="checkbox" className="chk" checked={keep} onChange={e => setKeep(e.target.checked)} />
            Keep me signed in on this device
          </label>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center' }}>
            Sign in with the Google account your Owner added. We then email you a 6-digit code.<br />Staff accounts are created by invite.
          </p>
        </div>
      ) : (
        <div className="au-fields" style={{ marginTop: 18 }}>
          <div className="dev"><Icon name="info" /><span>Client sign-in is coming in a later step. Your agent will send you a secure link to upload your documents.</span></div>
        </div>
      )}
    </AuthLayout>
  )
}

// "Check your email": the 6-digit code Django emailed after Google sign-in.
// A right code gives Django's login token, and App opens the CRM.
function EmailCode({ sent, onBack, onResent, onSecond }) {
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
      if (r.token) setToken(r.token)
      else onSecond(r) // the authenticator app comes next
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
