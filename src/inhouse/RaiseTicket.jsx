import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Field, Modal, toast } from '../ui'

// Raise a ticket to another team about a client. `about` is { case_id } or { lead_id } when opened from a case or lead page;
// otherwise the person first picks the client.
export default function RaiseTicket({ about, name, meta, onClose, onRaised }) {
  const [pick, setPick] = useState(about || null)
  const [label, setLabel] = useState(name || '')
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])
  const [team, setTeam] = useState(meta.teams[0]?.key || 'billing')
  useEffect(() => {
    if (pick || q.trim().length < 2) { setFound([]); return }
    const t = setTimeout(async () => {
      const [c, l] = await Promise.all([apiGet('/api/cases?q=' + encodeURIComponent(q.trim())).catch(() => ({ results: [] })), apiGet('/api/leads?q=' + encodeURIComponent(q.trim()) + '&page_size=10').catch(() => ({ results: [] }))])
      const inCases = new Set((c.results || []).map(x => x.leadId))
      setFound([...(c.results || []).slice(0, 8).map(x => ({ key: 'c' + x.id, pick: { case_id: x.id }, text: `${x.clientName} · ${x.fileNo || x.id}` })),
        ...(l.results || []).filter(x => !inCases.has(x.lead_id)).slice(0, 8).map(x => ({ key: 'l' + x.lead_id, pick: { lead_id: x.lead_id }, text: `${x.name} · ${x.lead_id}` }))])
    }, 250)
    return () => clearTimeout(t)
  }, [q, pick])

  return (
    <Modal title="Raise a ticket" submit="Raise ticket" onClose={onClose} onSubmit={async v => {
      if (!pick) return 'Choose the client first.'
      if (v.body.trim().length < 5) return 'Describe the issue so the team can help.'
      const t = await apiPost('/api/inhouse', { ...pick, team, owner: v.owner || null, category: v.cat, priority: v.pr, body: v.body.trim() })
      toast(`Ticket ${t.id} raised · ${t.team_label} notified`, 'bolt')
      onRaised?.(t)
    }}>
      <Field label="Client, file or lead *">
        {pick ? (
          <div className="row sb"><b>{label || (pick.case_id ? 'Case ' + pick.case_id : 'Lead ' + pick.lead_id)}</b>{!about && <a className="lnk" onClick={() => { setPick(null); setQ('') }}>Change</a>}</div>
        ) : (
          <>
            <input className="inp" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Type a name, file number or lead ID" />
            {found.map(f => <div key={f.key} style={{ padding: '6px 2px', cursor: 'pointer' }} onClick={() => { setPick(f.pick); setLabel(f.text) }}>{f.text}</div>)}
          </>
        )}
      </Field>
      <div className="kv2">
        <Field label="Send to *"><select className="inp" value={team} onChange={e => setTeam(e.target.value)}>{meta.teams.map(t => <option key={t.key} value={t.key}>{t.label}{t.key === 'caller' ? ' on this file' : ''}</option>)}</select></Field>
        {team !== 'caller' && <Field label="A person in that team (optional)"><select className="inp" name="owner" defaultValue=""><option value="">Anyone in the team</option>{(meta.people[team] || []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
      </div>
      <div className="kv2">
        <Field label="Category"><select className="inp" name="cat" defaultValue={meta.categories[0]}>{meta.categories.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Priority"><select className="inp" name="pr" defaultValue="Normal">{meta.priorities.map(c => <option key={c}>{c}</option>)}</select></Field>
      </div>
      <Field label="What do you need? *"><textarea className="inp" name="body" placeholder="e.g. Client says they paid by Zelle yesterday but the portal still shows the invoice as unpaid. Can you check?" /></Field>
      <div className="muted" style={{ fontSize: 12 }}>Tickets for Support go in <b>Tickets</b>. Never put an SSN or account number here.</div>
    </Modal>
  )
}
