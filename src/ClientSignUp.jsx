import { useEffect, useState } from 'react'
import { apiPost } from './api'
import { setKeepSignedIn, setToken } from './authToken'
import AuthLayout from './AuthLayout.jsx'
import OtpInput from './OtpInput.jsx'
import { Icon } from './ui'

const VISAS = ['H1B', 'Green card', 'OPT / F-1', 'H4 EAD', 'H4 / L2', 'NRI', 'US citizen']
const STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming', 'Other']

// Client self sign-up: fill in your details, then confirm your email with a 6-digit code. No password.
export default function ClientSignUp({ onBack }) {
  const [step, setStep] = useState('form') // form | code
  const [f, setF] = useState({ name: '', email: '', country: 'US', phone: '', visa: 'H1B', state: 'Texas', consent: true, terms: false, ref: new URLSearchParams(window.location.search).get('ref') || '' })
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const [locked, setLocked] = useState(false)
  const [wait, setWait] = useState(0)
  const set = (k, v) => setF(x => ({ ...x, [k]: v }))
  // A referral link was opened: tell the agent's Referrals page (once per browser visit).
  useEffect(() => {
    const code = f.ref.trim()
    if (!code || sessionStorage.getItem('tx_ref_open') === code) return
    sessionStorage.setItem('tx_ref_open', code)
    apiPost('/api/portal/ref-open', { code }).catch(() => {})
  }, [])
  useEffect(() => {
    if (wait <= 0) return
    const t = setInterval(() => setWait(w => Math.max(0, w - 1)), 1000)
    return () => clearInterval(t)
  }, [wait > 0])

  async function ask(e) {
    e?.preventDefault()
    setError('')
    if (f.name.trim().length < 2) return setError('Enter your full name.')
    if (!/\S+@\S+\.\S+/.test(f.email)) return setError('Enter a valid email address.')
    if (f.phone.replace(/\D/g, '').replace(/^(1|91)(?=\d{10}$)/, '').length !== 10) return setError('Enter your 10-digit mobile number without the country code.')
    if (!f.terms) return setError('Please accept the terms and privacy policy to continue.')
    setBusy(true)
    try {
      await apiPost('/api/portal/signup/request', { ...f, email: f.email.trim(), name: f.name.trim() })
      setStep('code'); setCode(''); setLocked(false); setWait(60)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  async function verify(entered = code) {
    if (busy || locked) return
    if (!/^\d{6}$/.test(entered)) return setError('Enter all 6 digits.')
    setBusy(true); setError('')
    setKeepSignedIn(false)
    try {
      const r = await apiPost('/api/portal/signup/verify', { email: f.email.trim(), code: entered })
      setToken(r.token)
    } catch (err) {
      setCode(''); setShake(false); requestAnimationFrame(() => setShake(true))
      setError(err.message)
      if (err.status === 429) setLocked(true)
      setBusy(false)
    }
  }

  if (step === 'code') {
    return (
      <AuthLayout>
        <button type="button" className="btn ghost sm" style={{ margin: '-6px 0 14px -10px' }} onClick={() => { setStep('form'); setError('') }}>← Back</button>
        <h1>Confirm your email</h1>
        <p className="lede">We emailed a 6-digit code to <b className="fg2">{f.email.trim()}</b>. It works once and expires in 15 minutes.</p>
        <form className="au-fields" onSubmit={e => { e.preventDefault(); verify() }}>
          <OtpInput value={code} onChange={setCode} onComplete={verify} shake={shake} />
          {error && <span className="err" role="alert">{error}</span>}
          <button className="btn pri au-btn" type="submit" disabled={busy || locked}>{busy ? 'Checking…' : 'Create my account'}</button>
        </form>
        <p className="muted" style={{ fontSize: 13, marginTop: 18, textAlign: 'center' }}>
          {wait > 0 ? <>Didn’t get it? Ask again in {wait}s</> : <>Didn’t get it? <a className="au-link" onClick={ask}>Send a new code</a></>}
        </p>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout>
      <h1>Create your account</h1>
      <p className="lede">Tell us a little about you. We confirm your email with a code, so no password is needed.</p>
      <form className="au-fields" style={{ marginTop: 18 }} onSubmit={ask}>
        <input className="inp" autoComplete="name" autoFocus placeholder="Full name" aria-label="Full name" value={f.name} onChange={e => set('name', e.target.value)} />
        <input className="inp" type="email" autoComplete="email" placeholder="you@example.com" aria-label="Email" value={f.email} onChange={e => set('email', e.target.value)} />
        <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
          <select className="inp" style={{ width: 110 }} aria-label="Country code" value={f.country} onChange={e => set('country', e.target.value)}><option value="US">US +1</option><option value="IN">IN +91</option></select>
          <input className="inp" inputMode="tel" autoComplete="tel-national" placeholder="Mobile number" aria-label="Mobile number" value={f.phone} onChange={e => set('phone', e.target.value)} />
        </div>
        <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
          <select className="inp" aria-label="Visa or status" value={f.visa} onChange={e => set('visa', e.target.value)}>{VISAS.map(v => <option key={v}>{v}</option>)}</select>
          <select className="inp" aria-label="US state" value={f.state} onChange={e => set('state', e.target.value)}>{STATES.map(v => <option key={v}>{v}</option>)}</select>
        </div>
        {f.ref && <div className="muted" style={{ fontSize: 12.5 }}>Referral code <b className="mono">{f.ref}</b> will be credited to your friend.</div>}
        <label className="cb"><input type="checkbox" className="chk" checked={f.consent} onChange={e => set('consent', e.target.checked)} /> Taxpolis may contact me by phone call, WhatsApp and SMS about my taxes</label>
        <label className="cb"><input type="checkbox" className="chk" checked={f.terms} onChange={e => set('terms', e.target.checked)} /> I agree to the terms and privacy policy</label>
        {error && <span className="err" role="alert">{error}</span>}
        <button className="btn pri au-btn" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Email me a code'}</button>
      </form>
      <div className="dev" style={{ marginTop: 14 }}><Icon name="shield" /><span>We never ask for a password or your SSN here.</span></div>
      <p className="muted" style={{ fontSize: 13, marginTop: 18, textAlign: 'center' }}>Already a client? <a className="au-link" onClick={onBack}>Sign in</a></p>
    </AuthLayout>
  )
}
