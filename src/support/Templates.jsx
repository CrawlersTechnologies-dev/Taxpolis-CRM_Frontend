import { useState } from 'react'
import { useDemo } from '../demo/store'
import { TPL_CAT, TPL_CH, TPL_TEAMS } from '../demo/support'
import { DataTable, FilterBar } from '../demo/parts'
import { Field, Icon, Modal, Note, Pill, ago, toast } from '../ui'

const SAMPLE = { first_name: 'Sneha', full_name: 'Sneha Iyer', agent_name: 'Anita K.', sender_name: 'Anita K.', doc_link: 'https://taxpolis.com/upload/…', invoice_amount: '$310.00', tax_year: '2025', company: 'Taxpolis' }
const fill = text => String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => SAMPLE[k] || m)
const ChPill = ({ c }) => <Pill tone={TPL_CH[c][2]}>{TPL_CH[c][0]}</Pill>

// Templates (demo data): reusable email, WhatsApp and SMS messages, and who can use each.
export default function Templates({ head, me }) {
  const [templates, setTemplates] = useDemo('templates')
  const [ints, setInts] = useDemo('integrations')
  const [ch, setCh] = useState('')
  const [team, setTeam] = useState('')
  const [q, setQ] = useState('')
  const [dialog, setDialog] = useState(null) // { edit: tpl | {} } | { view: tpl } | { del: tpl }
  const mg = me.role === 'owner'
  const readOnly = ['compliance', 'hr'].includes(me.role)
  const all = templates.filter(t => mg || readOnly || (t.teams.includes(me.role) && t.status === 'active'))
  const text = q.toLowerCase()
  const rows = all.filter(t => (!ch || t.channel === ch) && (!team || t.teams.includes(team)) && (!text || `${t.name} ${t.body} ${t.cat}`.toLowerCase().includes(text))).sort((a, b) => b.updated - a.updated)
  const patch = (id, p) => setTemplates(list => list.map(t => (t.id === id ? { ...t, ...p, updated: Date.now() } : t)))
  const status = t => t.status === 'draft' ? <Pill>Draft</Pill>
    : t.channel === 'whatsapp' && t.approval !== 'approved' ? <Pill tone="amber">Awaiting WhatsApp approval</Pill>
      : !ints[t.channel].on ? <Pill tone="red">Channel off</Pill> : <Pill tone="green">Active</Pill>

  return (
    <>
      {head(mg && <button className="btn pri" onClick={() => setDialog({ edit: {} })}><Icon name="plus" />New template</button>)}
      {!mg && <div style={{ marginBottom: 14 }}><Note icon="shield">{readOnly ? <><b>Read-only access.</b> You can view every template. Only the Owner (admin) can create, edit or delete them.</>
        : <><b>Team access.</b> You can use these templates when messaging a lead. Only the Owner (admin) can create, edit or delete them.</>}</Note></div>}
      <div className="tp-int">
        {Object.entries(TPL_CH).map(([k, [label, icon]]) => {
          const x = ints[k], n = all.filter(t => t.channel === k).length
          return (
            <div className="tp-card" key={k}>
              <span className={'tp-ic ' + k}><Icon name={icon} /></span>
              <div className="grow">
                <div className="b">{label} <span className="muted" style={{ fontWeight: 500 }}>· {n} template{n === 1 ? '' : 's'}</span></div>
                <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{x.on ? x.name + (x.acct ? ' · ' + x.acct : '') : 'Not connected · templates saved but can’t be sent'}</div>
              </div>
              {mg ? <label className="sw" title={(x.on ? 'Disconnect ' : 'Connect ') + label}><input type="checkbox" checked={x.on} onChange={e => { setInts(i => ({ ...i, [k]: { ...i[k], on: e.target.checked } })); toast(label + (e.target.checked ? ' connected' : ' disconnected')) }} /><span /></label>
                : <Pill tone={x.on ? 'green' : ''}>{x.on ? 'Connected' : 'Off'}</Pill>}
            </div>
          )
        })}
      </div>
      <FilterBar q={q} onQ={setQ} placeholder="Search templates" value={ch} onValue={setCh}
        chips={[['', 'All', all.length], ...Object.entries(TPL_CH).map(([k, v]) => [k, v[0], all.filter(t => t.channel === k).length])]}>
        {(mg || readOnly) && <select className="inp" style={{ height: 34, width: 'auto' }} aria-label="Team" value={team} onChange={e => setTeam(e.target.value)}>
          <option value="">All teams</option>{TPL_TEAMS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>}
      </FilterBar>
      <DataTable rows={rows} empty={all.length ? 'No templates match' : 'No templates yet'} onRow={t => setDialog({ view: t })} cols={[
        { h: 'Template', cell: t => <><div className="nm">{t.name}</div><div className="muted" style={{ fontSize: 12, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.cat} · {t.channel === 'email' ? t.subject : t.body.slice(0, 70)}</div></> },
        { h: 'Channel', cell: t => <ChPill c={t.channel} /> },
        { h: 'Used by', cell: t => <span style={{ fontSize: 12.5 }}>{t.teams.map(k => TPL_TEAMS.find(x => x[0] === k)[1]).join(', ')}</span> },
        { h: 'Status', cell: status },
        { h: 'Used', r: true, cell: t => <span className="num">{t.uses}</span> },
        { h: 'Last edited', cell: t => <span className="muted">{ago(t.updated)}</span> },
        { h: '', r: true, cell: t => (mg ? (
          <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }} onClick={e => e.stopPropagation()}>
            {t.channel === 'whatsapp' && t.approval !== 'approved' && <button className="btn xs soft" title="Simulates Meta approval" onClick={() => { patch(t.id, { approval: 'approved' }); toast('Approved by WhatsApp · teams can now send it') }}>Approve</button>}
            <button className="btn xs" onClick={() => setDialog({ edit: t })}>Edit</button>
            <button className="btn xs ghost" aria-label="Duplicate" title="Duplicate" onClick={() => { setTemplates(l => [{ ...t, id: 'TPL-' + (Math.max(...l.map(x => +x.id.slice(4))) + 1), name: t.name + ' (copy)', status: 'draft', uses: 0, updated: Date.now(), approval: t.channel === 'whatsapp' ? 'pending' : null }, ...l]); toast('Copy saved as draft') }}><Icon name="copy" style={{ width: 13, height: 13 }} /></button>
            <button className="btn xs ghost" aria-label="Delete" title="Delete" onClick={() => setDialog({ del: t })}><Icon name="trash" style={{ width: 13, height: 13 }} /></button>
          </span>
        ) : <button className="btn xs soft" onClick={() => setDialog({ view: t })}>View</button>) },
      ]} />
      {dialog?.view && (
        <Modal title={dialog.view.name} submit={null} onClose={() => setDialog(null)}>
          <div className="row"><ChPill c={dialog.view.channel} /><span className="muted">{dialog.view.cat}</span></div>
          <div className={'tp-prev ' + dialog.view.channel}>{dialog.view.channel === 'email' && dialog.view.subject && <div className="tp-subj"><b>{fill(dialog.view.subject)}</b></div>}{fill(dialog.view.body)}</div>
          {!mg && <Note icon="info">To use this template, open a lead and press <b>Message</b>.</Note>}
        </Modal>
      )}
      {dialog?.edit && <Editor tpl={dialog.edit} onClose={() => setDialog(null)} onSave={t => {
        if (t.id) patch(t.id, t)
        else setTemplates(l => [{ ...t, id: 'TPL-' + (Math.max(0, ...l.map(x => +x.id.slice(4))) + 1), uses: 0, updated: Date.now(), approval: t.channel === 'whatsapp' ? 'pending' : null }, ...l])
        toast('Template saved')
      }} />}
      {dialog?.del && (
        <Modal title={`Delete “${dialog.del.name}”?`} submit="Delete template" danger onClose={() => setDialog(null)} onSubmit={() => { setTemplates(l => l.filter(x => x.id !== dialog.del.id)); toast('Template deleted') }}>
          <div className="fg2">Teams will no longer see this {TPL_CH[dialog.del.channel][0]} template. Messages already sent with it stay in the archive.</div>
        </Modal>
      )}
    </>
  )
}

function Editor({ tpl, onClose, onSave }) {
  const [channel, setChannel] = useState(tpl.channel || 'email')
  return (
    <Modal title={tpl.id ? 'Edit template' : 'New template'} wide onClose={onClose} onSubmit={v => {
      if (v.name.trim().length < 2) return 'Name the template.'
      if (!v.body.trim()) return 'Write the message.'
      if (channel === 'email' && !v.subject.trim()) return 'Add a subject for the email.'
      const teams = TPL_TEAMS.map(t => t[0]).filter(k => v['t_' + k])
      if (!teams.length) return 'Choose at least one team.'
      onSave({ ...tpl, name: v.name.trim(), channel, cat: v.cat, teams, subject: channel === 'email' ? v.subject.trim() : '', body: v.body.trim(), status: v.status })
    }}>
      <div className="kv2">
        <Field label="Name *"><input className="inp" name="name" defaultValue={tpl.name || ''} /></Field>
        <Field label="Channel"><select className="inp" value={channel} onChange={e => setChannel(e.target.value)}>{Object.entries(TPL_CH).map(([k, v]) => <option key={k} value={k}>{v[0]}</option>)}</select></Field>
        <Field label="Category"><select className="inp" name="cat" defaultValue={tpl.cat || 'Follow-up'}>{TPL_CAT.map(c => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Status"><select className="inp" name="status" defaultValue={tpl.status || 'active'}><option value="active">Active</option><option value="draft">Draft</option></select></Field>
      </div>
      <Field label="Teams that can use it"><div className="kv2" style={{ gap: '6px 12px' }}>
        {TPL_TEAMS.map(([k, l]) => <label className="cb" key={k}><input type="checkbox" className="chk" name={'t_' + k} defaultChecked={(tpl.teams || ['caller']).includes(k)} /> {l}</label>)}</div></Field>
      {channel === 'email' && <Field label="Subject *"><input className="inp" name="subject" defaultValue={tpl.subject || ''} /></Field>}
      <Field label="Message *"><textarea className="inp" name="body" style={{ minHeight: 140 }} defaultValue={tpl.body || ''} /></Field>
      <div className="muted" style={{ fontSize: 12 }}>Placeholders: {'{{first_name}} {{sender_name}} {{company}} {{tax_year}} {{doc_link}} {{invoice_amount}} {{agent_name}}'}</div>
    </Modal>
  )
}
