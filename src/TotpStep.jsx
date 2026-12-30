import { useEffect, useState } from 'react'
import { apiPost } from './api'
import { setToken } from './authToken'
import AuthLayout from './AuthLayout.jsx'
import OtpInput from './OtpInput.jsx'
import { Icon, toast } from './ui'

// The ten backup codes, shown once. Used at first-time setup and when new ones are made.
export function RecoveryCodes({ codes }) {
  const text = codes.join('\n')
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast('Recovery codes copied', 'check') } catch { toast('Select the codes and copy them', 'alert') } }
  const save = () => {
    const url = URL.createObjectURL(new Blob(['Taxpolis recovery codes\nEach one works once.\n\n' + text + '\n'], { type: 'text/plain' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'taxpolis-recovery-codes.txt' })
    a.click()
    URL.revokeObjectURL(url)
  }
  return (
    <>
      <div className="dev"><Icon name="alert" /><span><b>Save these now.</b> If you lose your phone, each code signs you in once. They won’t be shown again.</span></div>
      <div className="mono" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 18px', margin: '14px 0', fontSize: 15, letterSpacing: 1 }}>
        {codes.map(c => <span key={c}>{c}</span>)}
      </div>
      <div className="btns"><button type="button" className="btn sm" onClick={copy}>Copy</button><button type="button" className="btn sm" onClick={save}>Download .txt</button></div>
    </>
  )
}

// The secret to type into an authenticator app, with the one-tap link for a phone.
export function SetupKey({ setup, label = 'Taxpolis' }) {
  return (
    <>
      <ol style={{ paddingLeft: 18, fontSize: 13.5, lineHeight: 1.7, margin: '10px 0' }}>
        <li>Open your authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password…).</li>
        <li>Choose <b>Add account</b> then <b>Enter a setup key</b>.</li>
        <li>Type this key, with the account name <b>{label}</b>:</li>
      </ol>
      <div className="mono" style={{ fontSize: 17, letterSpacing: 2, padding: '10px 12px', background: 'var(--surface)', borderRadius: 10, textAlign: 'center', userSelect: 'all' }}>{setup.secret}</div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>On the phone with the app? <a className="au-link" href={setup.uri}>Open it directly</a>. Keep the key private: anyone who has it can make your codes.</p>
    </>
  )
}

// After Google and the emailed code: the 6-digit code from the authenticator app (or a recovery code), or first-time setup when the Owner requires it.
export default function TotpStep({ step, onBack }) {
  const setup = step.status === 'totp_setup_required'
  const [key, setKey] = useState(null)
  const [code, setCode] = useState('')
  const [recovery, setRecovery] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const [done, setDone] = useState(null) // after setup: { token, codes }

  useEffect(() => {
    if (setup) apiPost('/api/auth/totp/setup', { challenge: step.challenge }).then(setKey, e => setError(e.message))
  }, [setup, step.challenge])

  async function submit(entered) {
    const value = recovery ? text.trim() : entered
    if (busy) return
    if (!recovery && !/^\d{6}$/.test(value)) return setError('Enter all 6 digits.')
    if (recovery && value.length < 8) return setError('Enter the recovery code, like ABCD-EFGH.')
    setBusy(true)
    setError('')
    try {
      if (setup) {
        const r = await apiPost('/api/auth/totp/confirm', { challenge: step.challenge, code: value })
        setDone({ token: r.token, codes: r.recovery_codes })
      } else {
        setToken((await apiPost('/api/auth/totp/verify', { challenge: step.challenge, code: value })).token)
      }
    } catch (err) {
      setCode('')
      setShake(false)
      requestAnimationFrame(() => setShake(true))
      setError(err.message)
      setBusy(false)
    }
  }

  if (done) {
    return (
      <AuthLayout>
        <h1>Authenticator app is on</h1>
        <p className="lede">From now on, signing in also asks for a code from the app.</p>
        <RecoveryCodes codes={done.codes} />
        <button className="btn pri au-btn" style={{ marginTop: 16 }} onClick={() => setToken(done.token)}>I’ve saved them, continue</button>
      </AuthLayout>
    )
  }
  return (
    <AuthLayout>
      <button type="button" className="btn ghost sm" style={{ margin: '-6px 0 14px -10px' }} onClick={onBack}>← Back</button>
      <h1>{setup ? 'Set up your authenticator app' : 'Enter your authenticator code'}</h1>
      <p className="lede">{setup ? 'Your Owner requires a second check with an app on your phone. It takes a minute.' : step.managed ? 'Ask the Admin for the 6-digit code for your account, from their authenticator app.' : 'Open your authenticator app and enter the 6-digit code for Taxpolis.'}</p>
      {setup && (key ? <SetupKey setup={key} /> : !error && <div className="skel" style={{ height: 120 }} />)}
      <form className="au-fields" onSubmit={e => { e.preventDefault(); submit(code) }}>
        {recovery
          ? <input className="inp mono" autoFocus placeholder="ABCD-EFGH" aria-label="Recovery code" value={text} onChange={e => setText(e.target.value)} autoComplete="off" />
          : <OtpInput value={code} onChange={setCode} onComplete={submit} shake={shake} />}
        {error && <span className="err" role="alert">{error}</span>}
        <button className="btn pri au-btn" type="submit" disabled={busy || (setup && !key)}>{busy ? 'Checking…' : setup ? 'Turn on and continue' : 'Verify and continue'}</button>
      </form>
      {!setup && (
        <p className="muted" style={{ fontSize: 13, marginTop: 18, textAlign: 'center' }}>
          {recovery ? <>Have the app? <a className="au-link" onClick={() => { setRecovery(false); setError('') }}>Use the 6-digit code</a></>
            : step.managed ? <>Admin not here? Ask them for a <a className="au-link" onClick={() => { setRecovery(true); setError('') }}>recovery code</a>.</>
            : <>Lost your phone? <a className="au-link" onClick={() => { setRecovery(true); setError('') }}>Use a recovery code</a>. Or ask your Owner to reset it.</>}
        </p>
      )}
    </AuthLayout>
  )
}
