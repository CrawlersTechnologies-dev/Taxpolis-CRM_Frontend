import { useState } from 'react'
import { supabase } from './supabase'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Enter a valid email address.')
    if (!password) return setError('Enter your password.')
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    // Supabase gives one code for "no account" and "wrong password" on purpose.
    if (error) setError(error.code === 'invalid_credentials' ? 'Email or password is incorrect.' : error.message)
    // On success, App sees the new session and loads the CRM.
  }

  return (
    <div className="auth">
      <aside className="auth-brand">
        <div className="logo-row"><span className="logo">T</span>Taxpolis</div>
        <div className="auth-pitch">
          <h2>US tax filing, run from one place.</h2>
          <p>Leads, documents, CPA review, billing and support for NRI, H1B and green card clients.</p>
        </div>
        <ul className="auth-trust">
          <li>Two-factor sign-in for every staff account</li>
          <li>Staff accounts are created by the owner, not by sign-up</li>
          <li>Your role decides what you can open, checked by the server</li>
        </ul>
      </aside>
      <main className="auth-main">
        <form className="auth-form" onSubmit={submit} noValidate>
          <div className="logo-row mobile-only"><span className="logo">T</span>Taxpolis</div>
          <h1>Sign in</h1>
          <p className="muted">Welcome back. Use your Taxpolis staff account.</p>
          <label className="field">
            <span>Work email</span>
            <input className="inp" type="email" autoComplete="username" value={email}
              onChange={e => setEmail(e.target.value)} autoFocus />
          </label>
          <label className="field">
            <span>Password</span>
            <div className="pw">
              <input className="inp" type={showPw ? 'text' : 'password'} autoComplete="current-password"
                value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" className="btn ghost sm" onClick={() => setShowPw(v => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? 'Hide' : 'Show'}</button>
            </div>
          </label>
          {error && <p className="err" role="alert">{error}</p>}
          <button className="btn pri big" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="muted small center">No account? Ask the owner to add you.</p>
        </form>
      </main>
    </div>
  )
}
