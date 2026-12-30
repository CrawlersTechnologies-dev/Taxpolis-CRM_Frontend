import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from './api'
import { Field, Modal, Note, Pill, toast } from './ui'

// A staff member's email account, so the emails they send to clients from the CRM come from their address (and the client replies to
// them). Without it, emails go from the company account. Only the Owner connects or changes it: from Team accounts for anyone
// (staff = that person), or "My email" in the menu for their own. The app password is stored encrypted and never shown again.
export default function MyEmail({ onClose, staff = null }) {
  const url = staff ? `/api/admin/staff/${staff.id}/email` : '/api/me/email'
  const whose = staff ? staff.full_name.split(' ')[0] + '’s' : 'my'
  const [d, setD] = useState(null)
  const [editing, setEditing] = useState(false)
  const [provider, setProvider] = useState('gmail')
  const [busy, setBusy] = useState(false)
  useEffect(() => { apiGet(url).then(r => { setD(r); setEditing(!r.mailbox) }, e => toast(e.message, 'alert')) }, [])

  const title = staff ? `Email for ${staff.full_name}` : 'My email'
  if (!d) return <Modal title={title} submit={null} onClose={onClose}><div className="skel" style={{ height: 120 }} /></Modal>
  const box = d.mailbox
  const preset = d.providers.find(p => p.key === provider) || d.providers[0]

  if (!d.can_change) {  // staff: the Owner fixed the address; they add only their own app password
    const help = (d.providers.find(p => p.host === box?.host) || d.providers.find(p => p.key === 'other'))?.help
    const test = async () => {
      setBusy(true)
      try { const r = await apiPost(url + '/test', {}); toast(r.detail, 'check') } catch (e) { toast(e.message, 'alert') }
      setBusy(false)
    }
    if (!box) return (
      <Modal title="My email" submit={null} onClose={onClose}>
        <Note icon="info">Your emails to clients go from the company account for now.</Note>
        <div className="fg2" style={{ fontSize: 13 }}>The Owner (Admin) sets up your email address. Once they have, come back here to add your app password.</div>
      </Modal>
    )
    return (
      <Modal title="My email" submit="Check and save" onClose={onClose} onSubmit={async v => {
        const r = await apiPut(url, { password: v.password })
        setD(r); toast('Saved · your client emails now come from ' + r.mailbox.email, 'check')
        return false
      }}>
        <Field label="Your email address (set by Admin)"><input className="inp" value={box.email} readOnly disabled style={{ background: "var(--line)", cursor: "not-allowed" }} title="Only the Owner (Admin) can change this" /></Field>
        {box.connected ? <Note icon="check"><Pill tone="green">Connected</Pill> Emails you send to clients go out from this address and their replies come to this inbox.</Note>
          : <Note icon="alert" tone="warn">Add your app password to start sending from this address.</Note>}
        {box.last_error && <Note icon="alert" tone="warn"><b>Last send failed:</b> {box.last_error} Enter a fresh app password.</Note>}
        {help && <Note icon="info">{help}</Note>}
        <Field label={box.connected ? 'New app password (only to renew it)' : 'App password'}><input className="inp mono" name="password" type="password" autoComplete="new-password" /></Field>
        {box.connected && <button type="button" className="btn sm" disabled={busy} onClick={test}>Send me a test email</button>}
      </Modal>
    )
  }

  if (!editing && box) {
    const test = async () => {
      setBusy(true)
      try { const r = await apiPost(url + '/test', {}); toast(r.detail, 'check') } catch (e) { toast(e.message, 'alert') }
      setBusy(false)
    }
    const disconnect = async () => {
      setBusy(true)
      try { setD(await apiDelete(url)); setEditing(true); toast('Email disconnected · emails now go from the company account', 'check') } catch (e) { toast(e.message, 'alert') }
      setBusy(false)
    }
    return (
      <Modal title={title} submit={null} onClose={onClose}>
        {box.connected
          ? <Note icon="check"><b>{box.email}</b> <Pill tone="green">Connected</Pill><br />
            Emails sent to clients from the CRM go out from this address{box.name ? <> as “{box.name}”</> : null}. Clients’ replies come to this inbox.</Note>
          : <Note icon="clock"><b>{box.email}</b> <Pill tone="amber">Waiting for the app password</Pill><br />
            {staff ? staff.full_name.split(' ')[0] + ' adds it from My email' : 'Add it with Change'}. Until then, emails go from the company account.</Note>}
        {box.last_error && <Note icon="alert" tone="warn"><b>Last send failed:</b> {box.last_error} Connect it again with a fresh app password.</Note>}
        <div className="fg2" style={{ fontSize: 12.5, margin: '8px 0 12px' }}>Server {box.host}:{box.port} · {box.security === 'ssl' ? 'SSL' : 'STARTTLS'} · sign-in {box.username}</div>
        <div className="btns">
          {box.connected && <button type="button" className="btn" disabled={busy} onClick={test}>Send a test email</button>}
          <button type="button" className="btn" disabled={busy} onClick={() => setEditing(true)}>Change</button>
          <button type="button" className="btn ghost" disabled={busy} onClick={disconnect}>Disconnect</button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={box ? `Change ${whose} email` : `Connect ${whose} email`} submit="Check and connect" onClose={onClose} onSubmit={async v => {
      const r = await apiPut(url, { ...v, provider })
      setD(r); setEditing(false); toast(r.mailbox.connected ? 'Email connected · client emails now come from ' + r.mailbox.email : 'Address saved · ' + (staff ? staff.full_name.split(' ')[0] : 'they') + ' adds the app password from My email', 'check')
      return false
    }}>
      <div className="fg2" style={{ fontSize: 13, marginBottom: 10 }}>
        {staff ? `Set ${whose} email address. They can’t change it; they only add their own app password from My email (or you can enter it here).` : 'Connect your own email so the emails you send to clients from the CRM come from your address.'} We check the sign-in before saving.
        The app password is stored encrypted and is never shown again.
      </div>
      <Field label="Email provider">
        <select className="inp" value={provider} onChange={e => setProvider(e.target.value)}>
          {d.providers.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      </Field>
      <Note icon="info">{preset.help}</Note>
      <Field label="Your email address"><input className="inp" name="email" type="email" autoComplete="off" defaultValue={box?.email || ''} placeholder="you@company.com" /></Field>
      <Field label="Name clients see (optional)"><input className="inp" name="name" maxLength={120} defaultValue={box?.name || ''} placeholder="e.g. Jay · Taxpolis" /></Field>
      <Field label={staff ? 'App password (optional: leave empty and they add their own from My email)' : box ? 'App password (leave empty to keep the saved one)' : 'App password'}><input className="inp mono" name="password" type="password" autoComplete="new-password" /></Field>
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
