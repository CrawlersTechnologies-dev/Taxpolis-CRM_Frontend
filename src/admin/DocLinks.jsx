import { useState } from 'react'
import { useDemo } from '../demo/store'
import { RETURN_TYPES, docsForReturn, linkExpiry, linkState, linkToken, newLinkCase } from '../demo/admin'
import { docLink, staffName } from '../demo/cases'
import { FilterBar, Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import { StPill } from '../cases/parts'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const iso = t => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const FILTERS = [['', 'All'], ['active', 'Active'], ['expired', 'Expired'], ['done', 'Completed'], ['off', 'Turned off'], ['deleted', 'Deleted']]

// Document links (demo data): every secure upload link sent to clients. Create, edit, turn off or delete.
export default function DocLinks({ head, me }) {
  const [cases, setCases] = useDemo('cases')
  const [leads] = useDemo('leads')
  const [fields] = useDemo('docFields')
  const [ls, setLs] = useDemo('linkState')
  const [perms] = useDemo('perms')
  const [, setAudit] = useDemo('audit')
  const [st, setSt] = useState('')
  const [q, setQ] = useState('')
  const [dialog, setDialog] = useState(null)
  const can = a => me.role === 'owner' || !!(perms[me.role] || {})['dl.' + a]
  const setLink = (id, p) => setLs(s => ({ ...s, [id]: { ...(s[id] || {}), ...p } }))
  const audit = (ev, rec) => setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev, rec, res: 'ok', ip: '103.211.18.40' }, ...a])
  const state = k => linkState(k, ls)[0]
  const text = q.toLowerCase()
  const rows = cases.filter(k => (st ? state(k) === st : state(k) !== 'deleted') && (!text || `${k.clientName} ${linkToken(k, ls)} ${k.id}`.toLowerCase().includes(text))).sort((a, b) => b.created - a.created)
  const n = s => cases.filter(k => state(k) === s).length
  const readOnly = !can('edit') && !can('delete')

  return (
    <>
      {head(can('create') && <button className="btn pri" onClick={() => setDialog({ create: true })}><Icon name="plus" />New link</button>)}
      <Kpis items={[{ l: 'Active links', v: n('active'), d: `${cases.filter(k => state(k) === 'active' && !k.linkOpened).length} not opened yet` }, { l: 'Expired', v: n('expired'), d: n('expired') ? 'extend or replace them' : '' },
        { l: 'Completed', v: n('done'), d: 'documents submitted' }, { l: 'Turned off', v: n('off') }]} />
      {readOnly && <div style={{ marginBottom: 14 }}><Note icon="shield"><b>View-only access.</b> Creating, editing and deleting links is limited to roles your Admin allows.</Note></div>}
      <FilterBar q={q} onQ={setQ} placeholder="Search client, case or link code" value={st} onValue={setSt} chips={FILTERS.map(([k, l]) => [k, l, k ? n(k) : null])} />
      <Panel flush>
        {rows.length ? (
          <div className="tw"><table className="t">
            <thead><tr><th>Client</th><th>Link</th><th>Documents</th><th>Status</th><th>Created</th><th>Expires</th><th className="r" /></tr></thead>
            <tbody>
              {rows.map(k => {
                const s = linkState(k, ls), up = k.docs.filter(d => d.status !== 'missing').length
                return (
                  <tr key={k.id}>
                    <td><span className="nm">{k.clientName}</span><div className="muted" style={{ fontSize: 12 }}>{k.id} · {k.ret}</div></td>
                    <td><span className="dl-tok">/d/{linkToken(k, ls)}</span></td>
                    <td><div style={{ minWidth: 110 }}><div style={{ fontSize: 12.5, marginBottom: 4 }}>{up} of {k.docs.length}</div><div className={'bar' + (up === k.docs.length ? ' ok' : '')}><i style={{ width: up / k.docs.length * 100 + '%' }} /></div></div></td>
                    <td><Pill tone={s[2]}>{s[1]}</Pill></td>
                    <td><span style={{ fontSize: 12.5 }}>{staffName(k.agent)}</span><div className="muted" style={{ fontSize: 12 }}>{ago(k.created)}</div></td>
                    <td><span className={s[0] === 'expired' ? 'warn b' : 'muted'} style={{ fontSize: 12.5 }}>{s[0] === 'done' || s[0] === 'deleted' ? '—' : fdate(linkExpiry(k, ls))}</span></td>
                    <td className="r"><span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      <button className="btn xs soft" onClick={() => setDialog({ view: k })}>View</button>
                      {!['deleted', 'done'].includes(s[0]) && <button className="btn xs ghost" onClick={() => navigator.clipboard?.writeText(docLink(k)).then(() => toast('Link copied'))}>Copy</button>}
                      {can('edit') && s[0] !== 'deleted' && <button className="btn xs" onClick={() => setDialog({ edit: k })}>Edit</button>}
                      {can('delete') && s[0] !== 'deleted' && <button className="btn xs ghost" aria-label={'Delete link for ' + k.clientName} onClick={() => setDialog({ del: k })}><Icon name="trash" style={{ width: 13, height: 13 }} /></button>}
                      {can('edit') && s[0] === 'deleted' && <button className="btn xs ghost" onClick={() => { setLink(k.id, { deleted: false, revoked: false, token: 'r' + Date.now().toString(36), exp: Date.now() > linkExpiry(k, ls) ? Date.now() + 14 * 86400000 : ls[k.id]?.exp }); audit('Document link restored', k.clientName); toast('Link restored with a new URL') }}>Restore</button>}
                    </span></td>
                  </tr>
                )
              })}
            </tbody>
          </table></div>
        ) : <Empty title={q || st ? 'No links match' : 'No document links yet'}>Links appear here when an agent or Admin creates one.</Empty>}
      </Panel>
      {dialog?.create && <CreateLink leads={leads.filter(l => !cases.some(k => k.leadId === l.id) && l.status !== 'dnc')} fields={fields} onClose={() => setDialog(null)} onCreate={(lead, ret, days, docs) => {
        const k = newLinkCase(lead, cases, ret, docs)
        setCases(list => [k, ...list]); setLink(k.id, { exp: Date.now() + days * 86400000 }); audit('Document link created', lead.name); toast('Link created')
      }} />}
      {dialog?.view && <ViewLink k={dialog.view} ls={ls} onClose={() => setDialog(null)} />}
      {dialog?.edit && <EditLink k={dialog.edit} ls={ls} onClose={() => setDialog(null)} onSave={(patch, docs, changes) => {
        setLink(dialog.edit.id, patch)
        if (docs) setCases(list => list.map(c => (c.id === dialog.edit.id ? { ...c, docs } : c)))
        audit('Document link edited', `${dialog.edit.clientName} · ${changes.join(' · ')}`); toast('Link updated')
      }} />}
      {dialog?.del && (
        <Modal title={`Delete the link for ${dialog.del.clientName}?`} submit="Delete link" danger onClose={() => setDialog(null)} onSubmit={() => { setLink(dialog.del.id, { deleted: true, revoked: true }); audit('Document link deleted', dialog.del.clientName); toast('Link deleted') }}>
          <div className="fg2">The link stops working immediately. The case and any documents already uploaded are kept.</div>
        </Modal>
      )}
    </>
  )
}

function CreateLink({ leads, fields, onClose, onCreate }) {
  const [leadId, setLeadId] = useState(leads[0]?.id)
  const [ret, setRet] = useState('1040 + State')
  const lib = fields.filter(f => f.kind === 'file' && f.active).map(f => f.name)
  const [picked, setPicked] = useState(() => docsForReturn(fields, '1040 + State'))
  if (!leads.length) return <Modal title="New document link" submit={null} onClose={onClose}><Empty title="Every lead already has a document link" /></Modal>
  const pre = r => setPicked(docsForReturn(fields, r))
  return (
    <Modal title="New document link" submit="Create link" onClose={onClose} onSubmit={v => {
      if (!picked.length) return 'Pick at least one document.'
      onCreate(leads.find(l => l.id === leadId), ret, +v.days, picked)
    }}>
      <Field label="Client / lead *"><select className="inp" value={leadId} onChange={e => setLeadId(e.target.value)}>{leads.map(l => <option key={l.id} value={l.id}>{l.name} · {l.visa} · {staffName(l.owner)}</option>)}</select></Field>
      <div className="kv2">
        <Field label="Return type"><select className="inp" value={ret} onChange={e => { setRet(e.target.value); pre(e.target.value) }}>{RETURN_TYPES.map(r => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Link expires in"><select className="inp" name="days" defaultValue="30">{[7, 14, 30, 60].map(d => <option key={d} value={d}>{d} days</option>)}</select></Field>
      </div>
      <Field label="Documents to request"><div className="kv2" style={{ gap: '6px 12px' }}>
        {lib.map(d => <label className="cb" key={d}><input type="checkbox" className="chk" checked={picked.includes(d)} onChange={e => setPicked(p => (e.target.checked ? [...p, d] : p.filter(x => x !== d)))} /> {d}</label>)}</div></Field>
    </Modal>
  )
}

function ViewLink({ k, ls, onClose }) {
  const s = linkState(k, ls)
  return (
    <Modal title={'Document link · ' + k.clientName} wide submit={null} onClose={onClose}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><Pill tone={s[2]}>{s[1]}</Pill><Pill>{k.ret}</Pill><StPill k={k} /></div>
      <div className="cred">
        <div className="row"><span className="k">Link</span><span className="v">{docLink(k)}</span></div>
        <div className="row"><span className="k">Created</span><span className="v" style={{ fontFamily: 'inherit' }}>{fdt(k.created)} · {staffName(k.agent)}</span></div>
        <div className="row"><span className="k">Expires</span><span className="v" style={{ fontFamily: 'inherit' }}>{fdate(linkExpiry(k, ls))}{s[0] === 'expired' ? ' · expired' : ''}</span></div>
        <div className="row"><span className="k">Opened</span><span className="v" style={{ fontFamily: 'inherit' }}>{typeof k.linkOpened === 'number' ? ago(k.linkOpened) : k.linkOpened ? 'Yes' : 'Not yet'}</span></div>
      </div>
      <div className="tw"><table className="t dense"><thead><tr><th>Document</th><th>Status</th></tr></thead><tbody>
        {k.docs.map(d => <tr key={d.id}><td>{d.name}</td><td>{d.status === 'missing' ? <Pill>Waiting</Pill> : <Pill tone="green">{d.status === 'approved' ? 'Approved' : d.via ? 'Received · ' + d.via : 'Uploaded'}</Pill>}</td></tr>)}</tbody></table></div>
    </Modal>
  )
}

function EditLink({ k, ls, onClose, onSave }) {
  const waiting = ['link_shared', 'resubmission'].includes(k.status)
  const [keep, setKeep] = useState(() => Object.fromEntries(k.docs.filter(d => d.status === 'missing').map(d => [d.id, true])))
  const [add, setAdd] = useState('')
  const [other, setOther] = useState('')
  const [fields] = useDemo('docFields')
  const extra = fields.filter(f => f.kind === 'file' && f.active && !k.docs.some(d => d.name === f.name)).map(f => f.name)
  return (
    <Modal title={'Edit link · ' + k.clientName} onClose={onClose} onSubmit={v => {
      const changes = [], patch = {}
      const active = v.active === true
      if (active === !!ls[k.id]?.revoked) { patch.revoked = !active; changes.push(active ? 'turned on' : 'turned off') }
      const e = new Date(v.exp + 'T23:59:00').getTime()
      if (!e || isNaN(e)) return 'Pick a valid expiry date.'
      if (Math.abs(e - linkExpiry(k, ls)) > 43200000) { patch.exp = e; changes.push('expiry set to ' + fdate(e)) }
      let docs = null
      if (waiting) {
        const removed = k.docs.filter(d => d.status === 'missing' && keep[d.id] === false)
        const name = add === '__other' ? other.trim() : add
        if (removed.length >= k.docs.length && !name) return 'Keep at least one document.'
        docs = k.docs.filter(d => !removed.includes(d))
        if (removed.length) changes.push('removed ' + removed.map(d => d.name).join(', '))
        if (name) {
          if (docs.some(d => d.name.toLowerCase() === name.toLowerCase())) return name + ' is already requested.'
          docs = [...docs, { id: 'd' + Date.now(), name, status: 'missing', file: null, ver: 0, t: null, via: null, remark: '' }]
          changes.push('requested ' + name)
        }
      }
      if (v.rotate === true) { patch.token = 'r' + Date.now().toString(36); changes.push('new URL issued') }
      if (!changes.length) return
      onSave(patch, docs, changes)
    }}>
      <label className="cb" style={{ fontWeight: 600 }}><input type="checkbox" className="chk" name="active" defaultChecked={!ls[k.id]?.revoked} /> Link is active</label>
      <Field label="Expires on"><input className="inp" type="date" name="exp" defaultValue={iso(linkExpiry(k, ls))} min={iso(Date.now())} /></Field>
      {waiting ? <>
        <Field label="Requested documents"><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {k.docs.map(d => d.status === 'missing'
            ? <label className="cb" key={d.id}><input type="checkbox" className="chk" checked={keep[d.id]} onChange={e => setKeep(s => ({ ...s, [d.id]: e.target.checked }))} /> {d.name} <span className="muted">· waiting</span></label>
            : <div className="cb" key={d.id} style={{ opacity: 0.75 }}><Icon name="check" style={{ width: 14, height: 14, color: 'var(--ok)' }} /> {d.name} <span className="muted">· received, can’t remove</span></div>)}</div></Field>
        <Field label="Request another document"><select className="inp" value={add} onChange={e => setAdd(e.target.value)}><option value="">None</option>{extra.map(d => <option key={d}>{d}</option>)}<option value="__other">Other…</option></select>
          {add === '__other' && <input className="inp" placeholder="Document name" style={{ marginTop: 6 }} value={other} onChange={e => setOther(e.target.value)} />}</Field>
      </> : <Note icon="info">The client already submitted these documents, so the request list is locked. The case continues in Cases.</Note>}
      <label className="cb"><input type="checkbox" className="chk" name="rotate" /> Replace the URL · the old link stops working</label>
    </Modal>
  )
}
