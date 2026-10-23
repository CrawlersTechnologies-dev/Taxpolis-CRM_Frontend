import { useState } from 'react'
import { setKeepSignedIn, supabase } from './supabase'
import AuthLayout from './AuthLayout.jsx'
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
  const staff = mode === 'staff'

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
          <button type="button" className="btn au-btn" onClick={later('Google Workspace sign-in')}>
            <Icon name="grid" />Continue with Google Workspace
          </button>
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
