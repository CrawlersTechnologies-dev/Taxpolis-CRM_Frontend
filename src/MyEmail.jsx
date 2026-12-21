import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from './api'
import { Field, Modal, Note, Pill, toast } from './ui'

// "My email" in the account menu: connect your own email account, so the emails you send to clients from the CRM come from your address
// (and the client replies to you). Without it, emails go from the company account. The app password is stored encrypted on the server
// and never shown again.
export default function MyEmail({ onClose }) {
  const [d, setD] = useState(null)
  const [editing, setEditing] = useState(false)
  const [provider, setProvider] = useState('gmail')
  const [busy, setBusy] = useState(false)
  useEffect(() => { apiGet('/api/me/email').then(r => { setD(r); setEditing(!r.mailbox) }, e => toast(e.message, 'alert')) }, [])

  if (!d) return <Modal title="My email" submit={null} onClose={onClose}><div className="skel" style={{ height: 120 }} /></Modal>
  const box = d.mailbox
  const preset = d.providers.find(p => p.key === provider) || d.providers[0]

  if (!editing && box) {
    const test = async () => {
      setBusy(true)
      try { const r = await apiPost('/api/me/email/test', {}); toast(r.detail, 'check') } catch (e) { toast(e.message, 'alert') }
      setBusy(false)
    }
    const disconnect = async () => {
      setBusy(true)
      try { setD(await apiDelete('/api/me/email')); setEditing(true); toast('Email disconnected · emails now go from the company account', 'check') } catch (e) { toast(e.message, 'alert') }
      setBusy(false)
    }
    return (
      <Modal title="My email" submit={null} onClose={onClose}>
        <Note icon="check"><b>{box.email}</b> <Pill tone="green">Connected</Pill><br />
          Emails you send to clients from the CRM go out from this address{box.name ? <> as “{box.name}”</> : null}. Clients’ replies come to this inbox.</Note>
        {box.last_error && <Note icon="alert" tone="warn"><b>Last send failed:</b> {box.last_error} Connect it again with a fresh app password.</Note>}
        <div className="fg2" style={{ fontSize: 12.5, margin: '8px 0 12px' }}>Server {box.host}:{box.port} · {box.security === 'ssl' ? 'SSL' : 'STARTTLS'} · sign-in {box.username}</div>
        <div className="btns">
          <button type="button" className="btn" disabled={busy} onClick={test}>Send me a test email</button>
          <button type="button" className="btn" disabled={busy} onClick={() => setEditing(true)}>Change</button>
          <button type="button" className="btn ghost" disabled={busy} onClick={disconnect}>Disconnect</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={box ? 'Change my email' : 'Connect my email'} submit="Check and connect" onClose={onClose} onSubmit={async v => {
      const r = await apiPut('/api/me/email', { ...v, provider })
      setD(r); setEditing(false); toast('Email connected · your client emails now come from ' + r.mailbox.email, 'check')
      return false
    }}>
      <div className="fg2" style={{ fontSize: 13, marginBottom: 10 }}>
        Connect your own email so the emails you send to clients from the CRM come from your address. We check the sign-in before saving.
        Your app password is stored encrypted and is never shown again.
      </div>
      <Field label="Email provider">
        <select className="inp" value={provider} onChange={e => setProvider(e.target.value)}>
          {d.providers.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      </Field>
      <Note icon="info">{preset.help}</Note>
      <Field label="Your email address"><input className="inp" name="email" type="email" autoComplete="off" defaultValue={box?.email || ''} placeholder="you@company.com" /></Field>
      <Field label="Name clients see (optional)"><input className="inp" name="name" maxLength={120} defaultValue={box?.name || ''} placeholder="e.g. Jay · Taxpolis" /></Field>
      <Field label={box ? 'App password (leave empty to keep the saved one)' : 'App password'}><input className="inp mono" name="password" type="password" autoComplete="new-password" /></Field>
      {provider === 'other' && <>
        <Field label="SMTP server"><input className="inp" name="host" defaultValue={box?.host || ''} placeholder="smtp.yourprovider.com" /></Field>
        <div className="row" style={{ gap: 10 }}>
          <Field label="Port"><input className="inp" name="port" inputMode="numeric" defaultValue={box?.port || 587} /></Field>
          <Field label="Security"><select className="inp" name="security" defaultValue={box?.security || 'tls'}><option value="tls">STARTTLS (587)</option><option value="ssl">SSL (465)</option></select></Field>
        </div>
        <Field label="Sign-in name (if not your email)"><input className="inp" name="username" defaultValue={box?.username || ''} /></Field>
      </>}
      {box && <button type="button" className="btn xs ghost" onClick={() => setEditing(false)}>Back</button>}
    </Modal>
  )
}
