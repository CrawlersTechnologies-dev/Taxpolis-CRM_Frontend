import { useCallback, useEffect, useState } from 'react'
import { apiDownload, apiGet, apiPost } from '../api'
import { Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'

const PERIODS = [['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['', 'All time']]
const TONE = { unas: 'red', nocontact: 'amber', contacted: 'blue', case: 'green', lost: '' }
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const Yes = ({ on, title }) => <span className={on ? 'ok' : 'bad'} title={title} style={{ display: 'inline-flex' }}><Icon name={on ? 'check' : 'x'} style={{ width: 14, height: 14 }} /></span>

// Admin → New sign-ups: every client who created their own portal account. Assign them to agents, export to Excel.
export default function NewSignups({ head, onGo }) {
  const [f, setF] = useState({ q: '', period: '30', stage: '', src: '', page: 1 })
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [picked, setPicked] = useState(new Set())
  const [to, setTo] = useState('share')
  const [open, setOpen] = useState(null) // the sign-up shown in the pop-up
  const qs = (o = f) => Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
  const load = useCallback(() => apiGet('/api/admin/signups?' + qs()).then(setD, setError), [f])
  useEffect(() => { const t = setTimeout(load, f.q ? 250 : 0); return () => clearTimeout(t) }, [load])
  if (error) return <>{head()}<Empty title="New sign-ups aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const set = p => { setF(x => ({ ...x, page: 1, ...p })); setPicked(new Set()) }
  const toggle = id => setPicked(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  const can = d.rows.filter(r => r.can_assign)
  const all = can.length > 0 && can.every(r => picked.has(r.lead_id))
  const k = d.kpis
  const assign = async () => {
    if (!picked.size) return toast('Tick at least one sign-up', 'alert')
    try {
      const r = await apiPost('/api/admin/signups/assign', { lead_ids: [...picked], agent: to === 'share' ? 'share' : +to })
      const who = to === 'share' ? 'shared across agents' : 'assigned to ' + (d.agents.find(a => String(a.id) === to)?.name || '')
      toast(`${r.assigned} sign-up${r.assigned === 1 ? '' : 's'} ${who}`, 'user'); setPicked(new Set()); load()
    } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <>
      {head(<button className="btn" onClick={() => apiDownload('/api/admin/signups/export?' + qs({ ...f, page: '' }), 'taxpolis_new_signups.xlsx').then(() => toast('Exported · logged as an alert'), e => toast(e.message, 'alert'))}><Icon name="file" />Export to Excel</button>)}
      {open && <SignupDetail id={open} agents={d.agents} onGo={onGo} onClose={() => setOpen(null)} onSaved={load} />}
      <Kpis items={[
        { l: 'Sign-ups today', v: k.today, d: k.unseen ? `${k.unseen} not opened yet` : '' },
        { l: 'Last 7 days', v: k.week },
        { l: 'Unassigned', v: k.unassigned, d: k.unassigned ? 'need an agent' : 'all assigned', t: k.unassigned ? 'down' : 'n', onClick: () => set({ stage: 'unas', period: '' }), title: 'Show the unassigned sign-ups' },
        { l: 'Not contacted yet', v: k.nocontact, onClick: () => set({ stage: 'nocontact', period: '' }), title: 'Show sign-ups nobody has contacted' },
        { l: 'Documents started', v: k.started, d: k.all ? `${k.started_pct}% of sign-ups` : '' },
        { l: 'Referred', v: k.referred, onClick: () => set({ src: 'ref', period: '' }), title: 'Show referred sign-ups' },
      ]} />
      <div className="filt" style={{ flexWrap: 'wrap', gap: 8 }}>
        <input className="inp" style={{ height: 36, minWidth: 240, flex: 1 }} placeholder="Search name, email, mobile or lead ID" aria-label="Search" value={f.q} onChange={e => set({ q: e.target.value })} />
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Period" value={f.period} onChange={e => set({ period: e.target.value })}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Progress" value={f.stage} onChange={e => set({ stage: e.target.value })}>{d.stages.map(([v, l]) => <option key={v} value={v}>{l}{v ? ` (${d.counts[v] ?? 0})` : ''}</option>)}</select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Source" value={f.src} onChange={e => set({ src: e.target.value })}><option value="">Direct + referred</option><option value="direct">Came directly</option><option value="ref">Referred</option></select>
      </div>
      {k.unassigned > 0 && (
        <div className="filt">
          <span className="muted" style={{ fontSize: 13 }}>{picked.size ? `${picked.size} selected · assign to` : 'Assign selected to'}</span>
          <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Assign to" value={to} onChange={e => setTo(e.target.value)}>
            <option value="share">Share across agents</option>{d.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button className="btn pri" onClick={assign}><Icon name="user" />Assign selected</button>
        </div>
      )}
      <Panel flush>
        {d.rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr>
              <th style={{ width: 30 }}>{can.length > 0 && <input type="checkbox" className="chk" aria-label="Select all unassigned" checked={all} onChange={() => setPicked(all ? new Set() : new Set(can.map(r => r.lead_id)))} />}</th>
              <th>Signed up</th><th>Client</th><th>Contact</th><th>Visa</th><th>Referred by</th><th className="c">Verified</th><th className="c">Consent</th><th>Agent</th><th>Progress</th>
            </tr></thead>
            <tbody>
              {d.rows.map(r => (
                <tr key={r.lead_id} data-go="1" onClick={() => setOpen(r.lead_id)}>
                  <td onClick={e => e.stopPropagation()}>{r.can_assign && <input type="checkbox" className="chk" aria-label={'Select ' + r.name} checked={picked.has(r.lead_id)} onChange={() => toggle(r.lead_id)} />}</td>
                  <td>{!r.seen && <span title="Not opened yet" style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#068EF1', marginRight: 6 }} />}{fdt(r.at)}<div className="muted" style={{ fontSize: 11.5 }}>{ago(r.at)}</div></td>
                  <td><span className="nm">{r.name}</span><div className="mono muted" style={{ fontSize: 11 }}>{r.lead_id}</div></td>
                  <td>{r.email || '—'}<div className="muted mono nocopy" style={{ fontSize: 12 }}>{r.phone}</div></td>
                  <td>{r.visa}<div className="muted" style={{ fontSize: 11.5 }}>{r.state}</div></td>
                  <td>{r.ref_by || <span className="muted">—</span>}</td>
                  <td className="c"><Yes on={r.verified} title="Email verified with a 6-digit code" /></td>
                  <td className="c"><Yes on={r.consent} title={r.consent ? 'Agreed to be contacted' : 'No consent to contact'} /></td>
                  <td>{r.agent || <span className="warn b">Unassigned</span>}</td>
                  <td><Pill tone={TONE[r.stage]}>{r.stage === 'case' ? 'Documents started' : (d.stages.find(s => s[0] === r.stage) || [])[1]}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title="No sign-ups match">Try a longer period or clear the filters.</Empty>}
      </Panel>
      {d.pages > 1 && (
        <div className="row sb" style={{ margin: '10px 0', fontSize: 12.5 }}>
          <span className="muted">{d.total} sign-ups · page {d.page} of {d.pages}</span>
          <span className="row" style={{ gap: 8 }}><button className="btn xs" disabled={d.page <= 1} onClick={() => setF(x => ({ ...x, page: x.page - 1 }))}>Previous</button><button className="btn xs" disabled={d.page >= d.pages} onClick={() => setF(x => ({ ...x, page: x.page + 1 }))}>Next</button></span>
        </div>
      )}
    </>
  )
}

// The pop-up for one sign-up: account, verification and consent, referral, follow-up (change the agent) and recent activity.
function SignupDetail({ id, agents, onGo, onClose, onSaved }) {
  const [s, setS] = useState(null)
  useEffect(() => { apiGet('/api/admin/signups/' + id).then(setS, e => { toast(e.message, 'alert'); onClose() }) }, [id])
  const kv = (a, b) => <div className="row sb" style={{ padding: '4px 0', fontSize: 13, gap: 12 }}><span className="muted">{a}</span><span style={{ textAlign: 'right' }}>{b}</span></div>
  const sec = t => <div className="b" style={{ margin: '14px 0 4px', fontSize: 12, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--muted)' }}>{t}</div>
  const go = path => { onClose(); onGo(path) }
  return (
    <Modal portal title={s ? `${s.name} · signed up ${ago(s.at)}` : 'Sign-up'} submit={s ? 'Save' : null} onClose={onClose} onSubmit={async v => {
      if (!v.owner) return s.agent_id ? 'Pick an agent. Sign-ups stay with an agent once assigned.' : undefined
      if (+v.owner === s.agent_id) return
      await apiPost('/api/admin/signups/assign', { lead_ids: [s.lead_id], agent: +v.owner })
      toast(`${s.name} assigned to ${agents.find(a => a.id === +v.owner)?.name}`, 'user'); onSaved()
    }}>
      {!s ? <div className="skel" style={{ height: 260 }} /> : <>
        {sec('Account')}
        {kv('Lead ID', <span className="mono">{s.lead_id}</span>)}{kv('Full name', s.name)}{kv('Email', s.email || '—')}
        {kv('Mobile (WhatsApp)', <><span className="mono nocopy">{s.phone || '—'}</span> <span className="muted">· {s.country === 'IN' ? 'IN +91' : 'US +1'}</span></>)}
        {kv('Status (visa)', s.visa || '—')}{kv('State', s.state || '—')}{kv('Signed up', fdt(s.at))}
        {!s.new_lead && kv('Matched', <span className="muted">a lead already on file</span>)}
        {sec('Verification & consent')}
        {kv('Email', <><Yes on /> Verified by a 6-digit code</>)}
        {kv('Terms & Privacy', <><Yes on={!!s.terms} /> {s.terms ? 'Accepted (' + s.terms + ')' : 'Accepted'}</>)}
        {kv('Contact consent', <span className="row" style={{ gap: 10 }}>{[['call', 'Call'], ['whatsapp', 'WhatsApp'], ['sms', 'SMS']].map(([c, l]) => <span key={c}><Yes on={s.consent_by[c]} /> {l}</span>)}</span>)}
        {sec('Referral')}
        {kv('Referred by', s.ref_by || <span className="muted">Came directly</span>)}
        {s.ref_entered && kv('Entered at sign-up', <span className="mono">{s.ref_entered}</span>)}
        {sec('Follow-up')}
        <Field label="Agent"><select className="inp" name="owner" defaultValue={s.agent_id || ''}><option value="">Unassigned</option>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        {kv('Progress', <Pill tone={TONE[s.stage]}>{s.stage === 'case' ? 'Documents started' : s.stage === 'unas' ? 'Unassigned' : s.stage === 'nocontact' ? 'Not contacted yet' : s.status}</Pill>)}
        {kv('Calls', s.calls)}{kv('Last activity', ago(s.last_activity))}
        {s.case_id && kv('File', <span className="mono">{s.case_id}</span>)}
        {sec('Recent activity')}
        <div style={{ fontSize: 12.5 }}>{s.activity.length ? s.activity.map((x, i) => <div key={i} className="row sb" style={{ padding: '3px 0' }}><span>{x.text}</span><span className="muted" style={{ whiteSpace: 'nowrap', marginLeft: 10 }}>{ago(x.at)}</span></div>) : <span className="muted">Nothing yet</span>}</div>
        <div className="btns" style={{ marginTop: 14 }}>
          <button type="button" className="btn sm" onClick={() => go('lead/' + s.lead_id)}><Icon name="eye" />Open lead page</button>
          {s.case_id && <button type="button" className="btn sm" onClick={() => go('case/' + s.case_id)}><Icon name="folder" />Open case</button>}
        </div>
      </>}
    </Modal>
  )
}
