import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

// Staff must pass an authenticator-app code before the CRM opens.
// First time: scan a QR code to set the app up. After that: just the code.
// A correct code upgrades the Supabase session to "aal2", which App notices.
export default function TwoFactor({ me, onSignOut }) {
  const [mode, setMode] = useState('loading') // loading | setup | verify
  const [factorId, setFactorId] = useState(null)
  const [qr, setQr] = useState(null)
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const started = useRef(false)

  useEffect(() => {
    // React's dev mode runs effects twice; enrolling twice would make two QR codes.
    if (started.current) return
    started.current = true
    prepare().catch(e => setError(e.message))
  }, [])

  async function prepare() {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error) throw error
    if (data.totp.length) {
      // Already set up: only the code is needed.
      setFactorId(data.totp[0].id)
      setMode('verify')
      return
    }
    // Remove set-ups that were started but never finished, then start fresh.
    for (const f of data.all.filter(f => f.factor_type === 'totp' && f.status === 'unverified')) {
      await supabase.auth.mfa.unenroll({ factorId: f.id })
    }
    const res = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `Taxpolis ${new Date().toISOString()}`,
    })
    if (res.error) throw res.error
    setFactorId(res.data.id)
    setQr(res.data.totp.qr_code)
    setSecret(res.data.totp.secret)
    setMode('setup')
  }

  async function submit(e) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from your app.')
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    setBusy(false)
    if (error) {
      setCode('')
      setError(error.code === 'mfa_verification_failed' ? 'That code didn’t match. Try again.' : error.message)
    }
    // On success the session becomes aal2 and App reloads the account.
  }

  return (
    <div className="splash">
      <form className="card narrow tf" onSubmit={submit} noValidate>
        <div className="logo-row"><span className="logo">T</span>Taxpolis</div>
        {mode === 'setup' ? (
          <>
            <h1>Set up two-factor</h1>
            <p className="muted">
              Staff accounts need a second step. Scan this code with Google Authenticator
              or Authy, then enter the 6-digit code it shows.
            </p>
            {qr && <img className="qr" src={qr} alt="QR code for your authenticator app" />}
            <div className="small muted">Can’t scan? Enter this key in the app:</div>
            <code className="secret">{secret.replace(/(.{4})/g, '$1 ').trim()}</code>
          </>
        ) : (
          <>
            <h1>Two-step verification</h1>
            <p className="muted">Enter the 6-digit code from your authenticator app.</p>
          </>
        )}
        <p className="small muted">Signing in as <b>{me.full_name}</b> · {me.role_label}</p>
        {mode !== 'loading' && (
          <label className="field">
            <span>6-digit code</span>
            <input className="inp otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
          </label>
        )}
        {error && <p className="err" role="alert">{error}</p>}
        {mode === 'loading' && !error && <p className="muted">Preparing…</p>}
        {mode !== 'loading' && (
          <button className="btn pri big" type="submit" disabled={busy}>
            {busy ? 'Checking…' : mode === 'setup' ? 'Turn on two-factor' : 'Verify and continue'}
          </button>
        )}
        <button type="button" className="btn ghost sm" onClick={onSignOut}>Sign out</button>
      </form>
    </div>
  )
}
