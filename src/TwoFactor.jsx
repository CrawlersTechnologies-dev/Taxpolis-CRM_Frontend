import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import AuthLayout from './AuthLayout.jsx'
import OtpInput from './OtpInput.jsx'
import { Icon, toast } from './ui'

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
  const [shake, setShake] = useState(false)
  const started = useRef(false)

  useEffect(() => {
    // React's dev mode runs effects twice; enrolling twice would make two QR codes.
    if (started.current) return
    started.current = true
    prepare().catch(e => {
      console.error('Two-factor setup failed:', e)
      setError('Couldn’t load your two-factor settings. Go back and sign in again.')
    })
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

  async function verify(entered = code) {
    if (busy) return
    if (!/^\d{6}$/.test(entered)) return setError('Enter all 6 digits.')
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: entered })
    setBusy(false)
    if (error) {
      setCode('')
      setShake(false)
      requestAnimationFrame(() => setShake(true))
      setError(error.code === 'mfa_verification_failed' ? 'That code didn’t match. Try again.' : error.message)
      return
    }
    if (mode === 'setup') toast('Two-factor is on', 'shield')
    // The session is now aal2 and App reloads the account.
  }

  const copyKey = () => navigator.clipboard.writeText(secret).then(
    () => toast('Key copied'), () => toast('Select the key and copy it', 'info'))

  const back = <button type="button" className="btn ghost sm" style={{ margin: '-6px 0 14px -10px' }} onClick={onSignOut}>← Back</button>
  const form = (label) => (
    <form className="au-fields" onSubmit={e => { e.preventDefault(); verify() }}>
      <OtpInput value={code} onChange={setCode} onComplete={verify} shake={shake} />
      {error && <span className="err" role="alert">{error}</span>}
      <button className="btn pri au-btn" type="submit" disabled={busy}>{busy ? 'Checking…' : label}</button>
    </form>
  )

  if (mode === 'setup') return (
    <AuthLayout>
      {back}
      <h1>Set up two-factor</h1>
      <p className="lede">Scan this code with Google Authenticator or Authy, then enter the 6-digit code it shows.</p>
      <div className="row" style={{ gap: 16, flexWrap: 'nowrap', marginBottom: 18, alignItems: 'center' }}>
        <img className="qr" src={qr} alt="Setup QR code" />
        <div style={{ minWidth: 0 }}>
          <div className="muted" style={{ fontSize: 12 }}>Can’t scan? Enter this key</div>
          <div className="mono b" style={{ wordBreak: 'break-all', marginTop: 4 }}>{secret.replace(/(.{4})/g, '$1 ').trim()}</div>
          <button type="button" className="btn xs soft" style={{ marginTop: 8 }} onClick={copyKey}>Copy key</button>
        </div>
      </div>
      {form('Turn on two-factor')}
    </AuthLayout>
  )

  return (
    <AuthLayout>
      {back}
      <h1>Two-step verification</h1>
      <p className="lede">Enter the 6-digit code from your authenticator app.</p>
      <div className="dev">
        <Icon name="shield" />
        <span>Signing in as <b>{me.full_name}</b> · {me.role_label}<br />
          <span className="muted">{browserLabel()} · logged</span></span>
      </div>
      {mode === 'verify' ? form('Verify and continue') : (error ? <span className="err" role="alert">{error}</span> : <p className="muted">Preparing…</p>)}
      <p className="muted" style={{ fontSize: 13, marginTop: 18, textAlign: 'center' }}>
        Lost your phone? <a className="au-link" onClick={() => toast('Ask the owner to reset your two-factor.', 'info')}>Get help</a>
      </p>
    </AuthLayout>
  )
}

function browserLabel() {
  const ua = navigator.userAgent
  const browser = /Edg\//.test(ua) ? 'Edge' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Mac OS/.test(ua) ? 'Mac' : 'Linux'
  return `${browser} on ${os}`
}
