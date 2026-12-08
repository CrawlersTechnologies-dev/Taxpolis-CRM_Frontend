import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost } from './api'
import { RecoveryCodes, SetupKey } from './TotpStep.jsx'
import { Field, Modal, Note, Pill, toast } from './ui'

const when = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

// "Security" in the account menu: turn the authenticator app on or off, and make new recovery codes.
export default function Security({ onClose }) {
  const [s, setS] = useState(null)
  const [view, setView] = useState('home') // home | setup | codes | off | newcodes
  const [setup, setSetup] = useState(null)
  const [codes, setCodes] = useState(null)
  const load = useCallback(() => apiGet('/api/me/security').then(setS), [])
  useEffect(() => { load() }, [load])

  if (!s) return <Modal title="Security" submit="Close" onClose={onClose} onSubmit={() => {}}><div className="skel" style={{ height: 120 }} /></Modal>

  if (view === 'codes') {
    return (
      <Modal title="Recovery codes" submit="I’ve saved them" onClose={onClose} onSubmit={() => { load() }}>
        <RecoveryCodes codes={codes} />
      </Modal>
    )
  }
  if (view === 'setup') {
    return (
      <Modal title="Set up the authenticator app" submit="Turn on" onClose={onClose} onSubmit={async v => {
        const r = await apiPost('/api/me/security/confirm', { code: v.code.trim() })
        setCodes(r.recovery_codes)
        setView('codes')
        return false
      }}>
        {setup ? <SetupKey setup={setup} /> : <div className="skel" style={{ height: 120 }} />}
        <Field label="Then enter the 6-digit code it shows"><input className="inp mono" name="code" inputMode="numeric" maxLength={7} autoComplete="off" placeholder="123456" /></Field>
      </Modal>
    )
  }
  if (view === 'off' || view === 'newcodes') {
    const off = view === 'off'
    return (
      <Modal title={off ? 'Turn off the authenticator app' : 'New recovery codes'} submit={off ? 'Turn off' : 'Make new codes'} danger={off} onClose={onClose} onSubmit={async v => {
        if (off) {
          await apiDelete('/api/me/security', { code: v.code.trim() })
          toast('Authenticator app turned off')
          await load()
          setView('home')
        } else {
          const r = await apiPost('/api/me/security/recovery-codes', { code: v.code.trim() })
          setCodes(r.recovery_codes)
          setView('codes')
        }
        return false
      }}>
        <div className="fg2" style={{ fontSize: 13, marginBottom: 8 }}>{off ? 'Signing in will only need Google and the emailed code again.' : 'Your old recovery codes will stop working.'} Enter a current code from the app to confirm.</div>
        <Field label="6-digit code"><input className="inp mono" name="code" inputMode="numeric" maxLength={20} autoComplete="off" placeholder="123456 or a recovery code" /></Field>
      </Modal>
    )
  }

  const begin = async () => {
    setView('setup')
    try { setSetup(await apiPost('/api/me/security/setup')) } catch (e) { toast(e.message, 'alert'); setView('home') }
  }
  return (
    <Modal title="Security" submit="Close" onClose={onClose} onSubmit={() => {}}>
      <div className="row sb" style={{ marginBottom: 8 }}><b>Authenticator app</b>{s.enabled ? <Pill tone="green" dot>On since {when(s.since)}</Pill> : <Pill tone="amber">Off</Pill>}</div>
      <div className="fg2" style={{ fontSize: 13 }}>{s.enabled ? `Sign-in asks for a code from your phone after the emailed code. ${s.recovery_left} recovery code${s.recovery_left === 1 ? '' : 's'} left.`
        : 'Add a code from an app on your phone as an extra check when you sign in. Google and the emailed code stay as they are.'}</div>
      <div className="btns" style={{ marginTop: 12 }}>
        {s.enabled ? <>
          <button type="button" className="btn sm" onClick={() => setView('newcodes')}>New recovery codes</button>
          <button type="button" className="btn sm ghost" disabled={s.required} onClick={() => setView('off')}>Turn off</button>
        </> : <button type="button" className="btn pri sm" onClick={begin}>Set up authenticator app</button>}
      </div>
      {s.required && <Note icon="shield">Your Owner requires the authenticator app for everyone, so it can’t be turned off.</Note>}
    </Modal>
  )
}
