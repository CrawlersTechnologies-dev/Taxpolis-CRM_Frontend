import { useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { FilterBar, Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import { ShareLinkModal } from '../cases/DocLink.jsx'

const TONE = { active: 'blue', expired: 'amber', done: 'green', off: 'red', none: '' }
const FILTERS = [['', 'All'], ['active', 'Active'], ['expired', 'Expired'], ['done', 'Completed'], ['off', 'Turned off'], ['none', 'No link']]
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const iso = t => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10)

// Document links: every secure upload link sent to clients. What each person may do comes from the Roles screen.
// A link's secret is kept only as a hash, so an existing link can't be copied: "new URL" makes a fresh one and shows it once.
export default function DocLinks({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [st, setSt] = useState('')
  const [q, setQ] = useState('')
  const [dialog, setDialog] = useState(null)
  const load = () => apiGet('/api/admin/doc-links').then(setD, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Document links aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 280 }} /></>

  const text = q.toLowerCase()
  const rows = d.links.filter(r => (!st || r.status === st) && (!text || `${r.client} ${r.case_id}`.toLowerCase().includes(text)))
  const readOnly = !d.can.edit && !d.can.delete
  const off = r => apiDelete(`/api/admin/doc-links/${r.case_id}`).then(() => { toast('Link turned off'); load() }, e => toast(e.message, 'alert'))

  return (
    <>
      {head(d.can.create && <button className="btn pri" onClick={() => setDialog({ create: true })}><Icon name="plus" />New link</button>)}
      <Kpis items={[{ l: 'Active links', v: d.counts.active, d: `${d.counts.unopened} not opened yet` }, { l: 'Expired', v: d.counts.expired, d: d.counts.expired ? 'extend or replace them' : '' },
        { l: 'Completed', v: d.counts.done, d: 'documents submitted' }, { l: 'Turned off', v: d.counts.off }]} />
      {readOnly && <div style={{ marginBottom: 14 }}><Note icon="shield"><b>View-only access.</b> Creating, editing and turning off links is limited to roles your Admin allows.</Note></div>}
      <FilterBar q={q} onQ={setQ} placeholder="Search client or case" value={st} onValue={setSt} chips={FILTERS.map(([k, l]) => [k, l, k ? d.counts[k] : null])} />
      <Panel flush>
        {rows.length ? (
          <div className="tw"><table className="t">
            <thead><tr><th>Client</th><th>Documents</th><th>Status</th><th>Created</th><th>Expires</th><th>Opened</th><th className="r" /></tr></thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.case_id}>
                  <td><span className="nm">{r.client}</span><div className="muted" style={{ fontSize: 12 }}>{r.case_id} · {r.return_type}</div></td>
                  <td><div style={{ minWidth: 110 }}><div style={{ fontSize: 12.5, marginBottom: 4 }}>{r.docs_uploaded} of {r.docs_total}</div><div className={'bar' + (r.docs_uploaded === r.docs_total ? ' ok' : '')}><i style={{ width: (r.docs_total ? r.docs_uploaded / r.docs_total * 100 : 0) + '%' }} /></div></div></td>
                  <td><Pill tone={TONE[r.status]}>{d.labels[r.status]}</Pill></td>
                  <td>{r.created_at ? <><span style={{ fontSize: 12.5 }}>{r.created_by || r.agent}</span><div className="muted" style={{ fontSize: 12 }}>{ago(r.created_at)}</div></> : <span className="muted">—</span>}</td>
                  <td><span className={r.status === 'expired' ? 'warn b' : 'muted'} style={{ fontSize: 12.5 }}>{r.expires_at && !['done', 'none'].includes(r.status) ? fdate(r.expires_at) : '—'}</span></td>
                  <td><span style={{ fontSize: 12.5 }}>{r.opens ? `${r.opens}×` : 'Not yet'}</span>{r.last_opened_at && <div className="muted" style={{ fontSize: 12 }}>{ago(r.last_opened_at)}</div>}</td>
                  <td className="r"><span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                    <button className="btn xs soft" onClick={() => setDialog({ view: r })}>View</button>
                    {d.can.edit && r.created_at && <button className="btn xs" onClick={() => setDialog({ edit: r })}>Edit</button>}
                    {d.can.delete && r.status === 'active' && <button className="btn xs ghost" onClick={() => off(r)}>Turn off</button>}
                  </span></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title={q || st ? 'No links match' : 'No document links yet'}>Links appear here when an agent or Admin creates one.</Empty>}
      </Panel>
      {dialog?.create && <CreateLink d={d} onClose={() => setDialog(null)} onMade={r => { setDialog({ share: r }); load() }} />}
      {dialog?.share && <ShareLinkModal caseId={dialog.share.case_id} link={{ url: dialog.share.url, client_name: dialog.share.client, client_email: dialog.share.client_email, client_phone: dialog.share.client_phone, agent_name: dialog.share.agent_name || 'Taxpolis', shares: [] }} replaced={dialog.share.replaced} onClose={() => { setDialog(null); load() }} />}
      {dialog?.view && <ViewLink r={dialog.view} onClose={() => setDialog(null)} />}
      {dialog?.edit && <EditLink r={dialog.edit} library={d.library} onClose={() => setDialog(null)} onSaved={res => {
        if (res.url) setDialog({ share: { case_id: dialog.edit.case_id, url: res.url, client: dialog.edit.client, replaced: true } }); else setDialog(null)
        toast(res.changed.length ? 'Link updated' : 'Nothing to change')
        load()
      }} />}
    </>
  )
}

function CreateLink({ d, onClose, onMade }) {
  const [leadId, setLeadId] = useState(d.leads[0]?.id)
  const [ret, setRet] = useState('1040 + State')
  const [picked, setPicked] = useState(['W-2', 'Passport / visa (I-797)'])
  if (!d.leads.length) return <Modal title="New document link" submit={null} onClose={onClose}><Empty title="Every lead already has a document link" /></Modal>
  return (
    <Modal title="New document link" submit="Create link" onClose={onClose} onSubmit={async v => {
      if (!picked.length) return 'Pick at least one document.'
      const r = await apiPost('/api/admin/doc-links', { lead_id: leadId, return_type: ret, days: +v.days, docs: picked })
      onMade(r)
    }}>
      <Field label="Client / lead *"><select className="inp" value={leadId} onChange={e => setLeadId(e.target.value)}>{d.leads.map(l => <option key={l.id} value={l.id}>{l.name} · {l.visa}{l.agent ? ' · ' + l.agent : ''}</option>)}</select></Field>
      <div className="kv2">
        <Field label="Return type"><select className="inp" value={ret} onChange={e => setRet(e.target.value)}>{d.returns.map(r => <option key={r}>{r}</option>)}</select></Field>
        <Field label="Link expires in"><select className="inp" name="days" defaultValue="14">{d.days.map(n => <option key={n} value={n}>{n} days</option>)}</select></Field>
      </div>
      <Field label="Documents to request"><div className="kv2" style={{ gap: '6px 12px' }}>
        {d.library.map(n => <label className="cb" key={n}><input type="checkbox" className="chk" checked={picked.includes(n)} onChange={e => setPicked(p => (e.target.checked ? [...p, n] : p.filter(x => x !== n)))} /> {n}</label>)}</div></Field>
    </Modal>
  )
}

function ViewLink({ r, onClose }) {
  const [x, setX] = useState(null)
  useEffect(() => { apiGet('/api/admin/doc-links/' + r.case_id).then(setX, () => setX(false)) }, [r.case_id])
  return (
    <Modal title={'Document link · ' + r.client} wide submit={null} onClose={onClose}>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}><Pill tone={TONE[r.status]}>{{ active: 'Active', expired: 'Expired', done: 'Completed', off: 'Turned off', none: 'No link yet' }[r.status]}</Pill><Pill>{r.return_type}</Pill><Pill tone="blue">{r.case_status}</Pill></div>
      <div className="cred">
        <div className="row"><span className="k">Created</span><span className="v" style={{ fontFamily: 'inherit' }}>{r.created_at ? `${fdt(r.created_at)} · ${r.created_by}` : '—'}</span></div>
        <div className="row"><span className="k">Expires</span><span className="v" style={{ fontFamily: 'inherit' }}>{r.expires_at ? fdate(r.expires_at) + (r.status === 'expired' ? ' · expired' : '') : '—'}</span></div>
        <div className="row"><span className="k">Opened</span><span className="v" style={{ fontFamily: 'inherit' }}>{r.opens ? `${r.opens} time${r.opens > 1 ? 's' : ''}, last ${ago(r.last_opened_at)}` : 'Not yet'}</span></div>
      </div>
      {x ? (
        <div className="tw"><table className="t dense"><thead><tr><th>Document</th><th>Status</th></tr></thead><tbody>
          {x.docs.map(doc => <tr key={doc.id}><td>{doc.name}{doc.optional && <span className="muted"> · optional</span>}</td><td>{doc.status === 'missing' ? <Pill>Waiting</Pill> : <Pill tone="green">{doc.status === 'approved' ? 'Approved' : doc.via ? 'Received · ' + doc.via : 'Uploaded'}</Pill>}</td></tr>)}</tbody></table></div>
      ) : x === false ? null : <div className="skel" style={{ height: 80 }} />}
      <div className="muted" style={{ fontSize: 12 }}>For privacy, an existing link can’t be shown again. Use Edit → New URL to make a fresh one.</div>
    </Modal>
  )
}

function EditLink({ r, library, onClose, onSaved }) {
  const waiting = r.status !== 'done'
  const [x, setX] = useState(null)
  const [keep, setKeep] = useState({})
  const [add, setAdd] = useState('')
  const [other, setOther] = useState('')
  useEffect(() => { apiGet('/api/admin/doc-links/' + r.case_id).then(res => { setX(res); setKeep(Object.fromEntries(res.docs.filter(doc => doc.status === 'missing').map(doc => [doc.id, true]))) }) }, [r.case_id])
  if (!x) return <Modal title={'Edit link · ' + r.client} submit={null} onClose={onClose}><div className="skel" style={{ height: 160 }} /></Modal>
  const extra = library.filter(n => !x.docs.some(doc => doc.name === n))
  return (
    <Modal title={'Edit link · ' + r.client} onClose={onClose} onSubmit={async v => {
      const body = {}
      if ((v.active === true) !== (r.status !== 'off')) body.active = v.active === true
      if (v.exp && v.exp !== iso(new Date(r.expires_at).getTime())) body.expires = v.exp
      if (waiting) {
        const remove = x.docs.filter(doc => doc.status === 'missing' && keep[doc.id] === false).map(doc => doc.id)
        const name = add === '__other' ? other.trim() : add
        if (remove.length) body.remove = remove
        if (name) body.add = [name]
      }
      if (v.rotate === true) body.new_url = true
      if (!Object.keys(body).length) return onSaved({ changed: [] })
      onSaved(await apiPut('/api/admin/doc-links/' + r.case_id, body))
    }}>
      <label className="cb" style={{ fontWeight: 600 }}><input type="checkbox" className="chk" name="active" defaultChecked={r.status !== 'off'} /> Link is active</label>
      <Field label="Expires on"><input className="inp" type="date" name="exp" defaultValue={iso(new Date(r.expires_at).getTime())} min={iso(Date.now())} /></Field>
      {waiting ? <>
        <Field label="Requested documents"><div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {x.docs.map(doc => doc.status === 'missing'
            ? <label className="cb" key={doc.id}><input type="checkbox" className="chk" checked={keep[doc.id] !== false} onChange={e => setKeep(s => ({ ...s, [doc.id]: e.target.checked }))} /> {doc.name} <span className="muted">· waiting</span></label>
            : <div className="cb" key={doc.id} style={{ opacity: 0.75 }}><Icon name="check" style={{ width: 14, height: 14, color: 'var(--ok)' }} /> {doc.name} <span className="muted">· received, can’t remove</span></div>)}</div></Field>
        <Field label="Request another document"><select className="inp" value={add} onChange={e => setAdd(e.target.value)}><option value="">None</option>{extra.map(n => <option key={n}>{n}</option>)}<option value="__other">Other…</option></select>
          {add === '__other' && <input className="inp" placeholder="Document name" style={{ marginTop: 6 }} value={other} onChange={e => setOther(e.target.value)} />}</Field>
        <label className="cb"><input type="checkbox" className="chk" name="rotate" /> New URL · the old link stops working, and the new one is shown once</label>
      </> : <Note icon="info">The client already submitted these documents, so the request list is locked. The case continues in Cases.</Note>}
    </Modal>
  )
}
