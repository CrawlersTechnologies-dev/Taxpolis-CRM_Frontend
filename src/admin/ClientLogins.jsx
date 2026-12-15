import { useCallback, useEffect, useRef, useState } from 'react'
import { apiBlob, apiGet, apiPost } from '../api'
import { Empty, Icon, Panel, Pill, ago, toast } from '../ui'

const STATE = { not_invited: ['Not invited', 'amber'], invited: ['Invited', 'blue'], signed_in: ['Signed in', 'green'], no_email: ['No email', 'red'] }
const RESULT = { new: ['New client', 'green'], update: ['Existing · fill blanks', 'blue'], duplicate: ['Repeated in sheet', 'amber'], conflict: ['Held · two people', 'red'], invalid: ['Problem', 'red'] }

// Client logins: bring today's clients in from a sheet (matched by file number, email and mobile), then email them how to sign in to the portal.
export default function ClientLogins({ head }) {
  const [tab, setTab] = useState('logins')
  const [q, setQ] = useState('')
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [picked, setPicked] = useState([])
  const [busy, setBusy] = useState(false)
  const [file, setFile] = useState(null)
  const [prev, setPrev] = useState(null)
  const input = useRef()

  const load = useCallback(() => apiGet('/api/admin/client-logins' + (q ? '?q=' + encodeURIComponent(q) : '')).then(setD, setError), [q])
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [load])

  const invite = async body => {
    setBusy(true)
    try {
      const r = await apiPost('/api/admin/client-logins/invite' + (body.all_not_invited && q ? '?q=' + encodeURIComponent(q) : ''), body)
      toast(`${r.sent} invite${r.sent === 1 ? '' : 's'} sent${r.skipped ? ` · ${r.skipped} skipped (no email or already invited)` : ''}`)
      setPicked([])
      load()
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }

  const choose = async f => {
    if (!f) return
    setBusy(true)
    const body = new FormData()
    body.append('file', f)
    try { setPrev(await apiPost('/api/admin/existing-clients/preview', body)); setFile(f) } catch (e) { toast(e.message, 'alert'); setPrev(null) }
    setBusy(false)
  }
  const run = async () => {
    setBusy(true)
    const body = new FormData()
    body.append('file', file)
    try {
      const r = await apiPost('/api/admin/existing-clients/import', body)
      toast(`${r.new} added · ${r.updated} updated · ${r.skipped} skipped`)
      setPrev(null); setFile(null); setTab('logins'); load()
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  const sample = async () => {
    try {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(await apiBlob('/api/admin/existing-clients/sample')), download: 'taxpolis_existing_clients_sample.xlsx' })
      document.body.appendChild(a); a.click()
      setTimeout(() => { a.remove(); URL.revokeObjectURL(a.href) }, 60000)
    } catch { toast('Couldn’t download the sample sheet', 'alert') }
  }

  if (error) return <>{head()}<Empty title="Client logins aren’t available">{error.message}</Empty></>
  const toggle = id => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])
  const c = d?.counts

  return (
    <>
      {head()}
      <div className="tabs" style={{ marginBottom: 12 }}>
        <button className={'tab' + (tab === 'logins' ? ' on' : '')} onClick={() => setTab('logins')}>Clients &amp; logins</button>
        <button className={'tab' + (tab === 'upload' ? ' on' : '')} onClick={() => setTab('upload')}>Upload existing clients</button>
      </div>

      {tab === 'upload' && (
        <Panel title="Upload existing clients" sub="One row per client. Matched by file number (current or old), then email, then mobile. A match only fills blanks and adds file numbers; nothing is overwritten.">
          <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>
            Use your own sheet as it is: Excel with several tabs (files, billing, filing) or CSV. Columns it understands: Lead ID, Name, Mobile / Contact, Email / Mail, Old file no, File no (or New file no), Filing type (like REG-2025), Staff.
            File numbers in brackets like (TP-0984) are fine. The same client on many rows, or on several tabs, becomes one client: the newest file number is current and the others become old file numbers.
            Mobile and email can stay blank and be filled in later; upload again and the blanks are filled. A new client gets a closed file for that tax year, so the portal and returning-client checks know them.
          </div>
          <button className="btn" onClick={sample}><Icon name="file" />Download sample sheet</button>{' '}
          <button className="btn pri" disabled={busy} onClick={() => input.current.click()}><Icon name="upload" />Choose Excel or CSV</button>
          <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={e => { choose(e.target.files[0]); e.target.value = '' }} />
          {prev && <>
            <div style={{ margin: '14px 0 8px' }}>
              <b>{prev.file_name}</b> · {prev.counts.rows} clients: {prev.counts.new} new, {prev.counts.update} to update, {prev.counts.conflict} held, {prev.counts.duplicate} repeated, {prev.counts.invalid} with problems
            </div>
            <div style={{ maxHeight: 360, overflow: 'auto' }}>
              <table className="tbl"><thead><tr><th>Client</th><th>File no</th><th>Email</th><th>Mobile</th><th>What will happen</th></tr></thead><tbody>
                {prev.rows.map(r => (
                  <tr key={r.row}><td><b>{r.name}</b><div className="muted lid" style={{ fontSize: 12 }}>{r.lead_id}</div><div className="muted" style={{ fontSize: 11 }}>{r.row}</div></td>
                    <td><span className="mono b fno">{r.file_no}</span>{r.old_nos?.length > 0 && <div className="muted" style={{ fontSize: 12 }}>old: {r.old_nos.join(', ')}</div>}<div className="muted" style={{ fontSize: 11 }}>tax year {r.tax_year}</div></td><td>{r.email}</td><td>{r.phone}</td>
                    <td><Pill tone={RESULT[r.result][1]}>{RESULT[r.result][0]}</Pill> <span className="muted" style={{ fontSize: 12 }}>{r.detail}</span>
                      {r.notes?.map((n, i) => <div key={i} className="muted" style={{ fontSize: 12 }}>{n}</div>)}</td></tr>
                ))}
              </tbody></table>
            </div>
            <div style={{ marginTop: 12 }}>
              <button className="btn pri" disabled={busy || !(prev.counts.new + prev.counts.update)} onClick={run}>Import {prev.counts.new + prev.counts.update} client{prev.counts.new + prev.counts.update === 1 ? '' : 's'}</button>{' '}
              <span className="muted" style={{ fontSize: 12 }}>Held, repeated and problem rows are skipped. No login emails are sent by the upload.</span>
            </div>
          </>}
        </Panel>
      )}

      {tab === 'logins' && (!d ? <div className="skel" style={{ height: 240 }} /> : (
        <Panel title="Client portal logins" sub="Clients sign in with their email and a 6-digit code we email them. No passwords."
               right={<div style={{ display: 'flex', gap: 8 }}>
                 <button className="btn" disabled={busy || !picked.length} onClick={() => invite({ lead_ids: picked })}>Send to {picked.length || 'selected'}</button>
                 <button className="btn pri" disabled={busy || !c.not_invited} onClick={() => confirm(`Email a login invite to all ${c.not_invited} clients not yet invited${q ? ' in this search' : ''}?`) && invite({ all_not_invited: true })}>Invite all not yet invited ({c.not_invited})</button>
               </div>}>
          <div style={{ display: 'flex', gap: 10, marginBottom: 10, alignItems: 'center' }}>
            <input className="inp" style={{ maxWidth: 380 }} placeholder="Search name, file no, old file no, email or mobile" aria-label="Search clients" value={q} onChange={e => setQ(e.target.value)} />
            <span className="muted" style={{ fontSize: 12 }}>{c.not_invited} not invited · {c.invited} invited · {c.signed_in} signed in · {c.no_email} no email</span>
          </div>
          {d.clients.length ? (
            <table className="tbl"><thead><tr><th /><th>Client</th><th>File no</th><th>Email</th><th>Mobile</th><th>Login</th><th /></tr></thead><tbody>
              {d.clients.map(r => (
                <tr key={r.lead_id}>
                  <td><input type="checkbox" className="chk" aria-label={'Select ' + r.name} disabled={!r.email} checked={picked.includes(r.lead_id)} onChange={() => toggle(r.lead_id)} /></td>
                  <td><b>{r.name}</b><div className="muted lid" style={{ fontSize: 12 }}>{r.lead_id}</div></td>
                  <td><span className="mono b fno">{r.file_no}</span>{r.old_file_nos.length > 0 && <div className="muted" style={{ fontSize: 12 }}>old: {r.old_file_nos.join(', ')}</div>}</td>
                  <td className="nocopy">{r.email || <span className="muted">none</span>}</td><td className="nocopy">{r.phone}</td>
                  <td><Pill tone={STATE[r.state][1]}>{STATE[r.state][0]}</Pill>
                    <div className="muted" style={{ fontSize: 12 }}>{r.signed_in_at ? 'Last sign-in ' + ago(new Date(r.signed_in_at).getTime()) : r.invited_at ? 'Invited ' + ago(new Date(r.invited_at).getTime()) : ''}</div></td>
                  <td>{r.email && <button className="btn xs soft" disabled={busy} onClick={() => invite({ lead_ids: [r.lead_id] })}>{r.invited_at ? 'Resend' : 'Send login'}</button>}</td>
                </tr>
              ))}
            </tbody></table>
          ) : <Empty title="No clients found">Upload your existing clients first, or change the search.</Empty>}
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Shows up to 200 clients; search to narrow down. The invite email contains no code and no password: it tells the client to enter their email at the portal.</div>
        </Panel>
      ))}
    </>
  )
}
