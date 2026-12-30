import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { DataTable, FilterBar } from '../parts'
import { Empty, Field, Icon, Modal, Note, Pill, ago, toast } from '../ui'

const SAMPLE = { first_name: 'Sneha', full_name: 'Sneha Iyer', agent_name: 'Anita K.', sender_name: 'Anita K.', doc_link: 'https://taxpolis.com/upload/…', invoice_amount: '$310.00', tax_year: '2025', company: 'Taxpolis', estimate: 'TAX PLANNING ESTIMATION\nFederal: $7,604\nState (VA): $3,667\nTotal Refund: $11,271' }
const fill = text => String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => SAMPLE[k] || m)
const CH = { email: ['Email', 'mail', 'blue'], whatsapp: ['WhatsApp', 'wa', 'green'], sms: ['SMS', 'sms', 'amber'] }
const ChPill = ({ c }) => <Pill tone={CH[c][2]}>{CH[c][0]}</Pill>
const STATE = {
  draft: <Pill>Draft</Pill>, awaiting_approval: <Pill tone="amber">Awaiting WhatsApp approval</Pill>,
  channel_off: <Pill tone="red">Channel off</Pill>, active: <Pill tone="green">Active</Pill>,
  rejected: <Pill tone="red">Rejected by WhatsApp</Pill>,
}

// Templates: reusable email, WhatsApp and SMS messages, and who can use each. Managers change them;
// teams use the active ones made for them; Compliance reads them all.
export default function Templates({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [ch, setCh] = useState('')
  const [team, setTeam] = useState('')
  const [q, setQ] = useState('')
  const [dialog, setDialog] = useState(null) // { edit: tpl | {} } | { view: tpl } | { del: tpl }

  const load = useCallback(() => apiGet('/api/templates').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load templates">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const mg = data.can_manage
  const all = data.templates
  const teamName = k => (data.teams.find(x => x[0] === k) || [k, k])[1]
  const text = q.toLowerCase()
  const rows = all.filter(t => (!ch || t.channel === ch) && (!team || t.teams.includes(team)) && (!text || `${t.name} ${t.body} ${t.category}`.toLowerCase().includes(text)))
  const act = async (call, done) => { try { await call(); await load(); if (done) toast(done) } catch (e) { toast(e.message, 'alert') } }
  const fetchFromInvytra = async () => {
    try {
      const r = await apiPost('/api/templates/sync', {})
      await load()
      toast(`From Invytra: ${r.created} new, ${r.updated} updated, ${r.unchanged} unchanged` + (r.skipped.length ? `, ${r.skipped.length} skipped (${r.skipped.join(', ')})` : ''))
    } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <>
      {head(mg && <>
        {data.channels.whatsapp.connected && <button className="btn" onClick={fetchFromInvytra}>Fetch from Invytra</button>}
        <button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />New template</button>
      </>)}
      {!mg && <div style={{ marginBottom: 14 }}><Note icon="shield">{data.read_only ? <><b>Read-only access.</b> You can view every template. Only people allowed to manage templates can create, edit or delete them.</>
        : <><b>Team access.</b> You can use these templates when messaging a lead. Only people allowed to manage templates can create, edit or delete them.</>}</Note></div>}
      <div className="tp-int">
        {Object.entries(CH).map(([k, [label, icon]]) => {
          const x = data.channels[k], n = all.filter(t => t.channel === k).length
          return (
            <div className="tp-card" key={k}>
              <span className={'tp-ic ' + k}><Icon name={icon} /></span>
              <div className="grow">
                <div className="b">{label} <span className="muted" style={{ fontWeight: 500 }}>· {n} template{n === 1 ? '' : 's'}</span></div>
                <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.connected ? x.name + (x.account ? ' · ' + x.account : '') : 'Not connected · templates saved but can’t be sent yet'}</div>
              </div>
              <Pill tone={x.connected ? 'green' : ''}>{x.connected ? 'Connected' : 'Off'}</Pill>
            </div>
          )
        })}
      </div>
      <FilterBar q={q} onQ={setQ} placeholder="Search templates" value={ch} onValue={setCh}
        chips={[['', 'All', all.length], ...Object.entries(CH).map(([k, v]) => [k, v[0], all.filter(t => t.channel === k).length])]}>
        {(mg || data.read_only) && <select className="inp" style={{ height: 34, width: 'auto' }} aria-label="Team" value={team} onChange={e => setTeam(e.target.value)}>
          <option value="">All teams</option>{data.teams.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
      </FilterBar>
      <DataTable rows={rows} empty={all.length ? 'No templates match' : 'No templates yet'} onRow={t => setDialog({ view: t })} cols={[
        { h: 'Template', cell: t => <><div className="nm">{t.name}</div><div className="muted" style={{ fontSize: 12, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.category} · {t.channel === 'email' ? t.subject : t.body.slice(0, 70)}</div></> },
        { h: 'Channel', cell: t => <ChPill c={t.channel} /> },
        { h: 'Used by', cell: t => <span style={{ fontSize: 12.5 }}>{t.teams.map(teamName).join(', ')}</span> },
        { h: 'Status', cell: t => STATE[t.state] },
        { h: 'Used', r: true, cell: t => <span className="num">{t.uses}</span> },
        { h: 'Last edited', cell: t => <span className="muted">{ago(t.updated_at)}</span> },
        { h: '', r: true, cell: t => (mg ? (
          <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }} onClick={e => e.stopPropagation()}>
            {t.channel === 'whatsapp' && t.approval !== 'approved' && !t.from_invytra && <button className="btn xs soft" title="Mark as approved once Meta has approved the exact words" onClick={() => act(() => apiPost(`/api/templates/${t.id}/approve`, {}), 'Marked approved by WhatsApp · teams can now use it')}>Approve</button>}
            <button className="btn xs" onClick={() => setDialog({ edit: t })}>Edit</button>
            <button className="btn xs ghost" aria-label="Duplicate" title="Duplicate" onClick={() => act(() => apiPost(`/api/templates/${t.id}/duplicate`, {}), 'Copy saved as draft')}><Icon name="copy" style={{ width: 13, height: 13 }} /></button>
            <button className="btn xs ghost" aria-label="Delete" title="Delete" onClick={() => setDialog({ del: t })}><Icon name="trash" style={{ width: 13, height: 13 }} /></button>
          </span>
        ) : <button className="btn xs soft" onClick={() => setDialog({ view: t })}>View</button>) },
      ]} />
      {dialog?.view && (
        <Modal title={dialog.view.name} submit={null} onClose={() => setDialog(null)}>
          <div className="row"><ChPill c={dialog.view.channel} /><span className="muted">{dialog.view.category}</span></div>
          <div className={'tp-prev ' + dialog.view.channel}>{dialog.view.channel === 'email' && dialog.view.subject && <div className="tp-subj"><b>{fill(dialog.view.subject)}</b></div>}{fill(dialog.view.body)}</div>
          {!mg && <Note icon="info">To use this template, open a lead and press <b>Message</b>.</Note>}
        </Modal>
      )}
      {dialog?.edit && <Editor tpl={dialog.edit} data={data} onClose={() => setDialog(null)} onSave={async body => {
        if (dialog.edit.id) await apiPut(`/api/templates/${dialog.edit.id}`, body)
        else await apiPost('/api/templates', body)
        await load()
        toast('Template saved')
      }} />}
      {dialog?.del && (
        <Modal title={`Delete “${dialog.del.name}”?`} submit="Delete template" danger onClose={() => setDialog(null)} onSubmit={async () => {
          await apiDelete(`/api/templates/${dialog.del.id}`)
          await load()
          toast('Template deleted')
        }}>
          <div className="fg2">Teams will no longer see this {CH[dialog.del.channel][0]} template. Messages already sent with it stay in the archive.</div>
        </Modal>
      )}
    </>
  )
}

function Editor({ tpl, data, onClose, onSave }) {
  const [channel, setChannel] = useState(tpl.channel || 'email')
  return (
    <Modal title={tpl.id ? 'Edit template' : 'New template'} wide onClose={onClose} onSubmit={v => onSave({
      name: v.name, channel, category: v.category, status: v.status, subject: channel === 'email' ? v.subject : '', body: v.body,
      teams: data.teams.map(t => t[0]).filter(k => v['t_' + k]),
    })}>
      <div className="kv2">
        <Field label="Name *"><input className="inp" name="name" defaultValue={tpl.name || ''} /></Field>
        <Field label="Channel"><select className="inp" value={channel} onChange={e => setChannel(e.target.value)}>{Object.entries(CH).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Field>
        <Field label="Category"><select className="inp" name="category" defaultValue={tpl.category || 'Follow-up'}>{data.categories.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Status"><select className="inp" name="status" defaultValue={tpl.status || 'active'}><option value="active">Active</option><option value="draft">Draft</option></select></Field>
      </div>
      <Field label="Teams that can use it"><div className="kv2" style={{ gap: '6px 12px' }}>
        {data.teams.map(([k, l]) => <label className="cb" key={k}><input type="checkbox" className="chk" name={'t_' + k} defaultChecked={(tpl.teams || ['caller']).includes(k)} /> {l}</label>)}</div></Field>
      {channel === 'email' && <Field label="Subject *"><input className="inp" name="subject" defaultValue={tpl.subject || ''} /></Field>}
      <Field label="Message *"><textarea className="inp" name="body" style={{ minHeight: 140 }} defaultValue={tpl.body || ''} /></Field>
      <div className="muted" style={{ fontSize: 12 }}>Placeholders: {data.placeholders.map(p => `{{${p}}}`).join(' ')}</div>
      {channel === 'whatsapp' && <Note icon="info">WhatsApp must approve the exact words. Changing the message sends it for approval again.</Note>}
    </Modal>
  )
}
