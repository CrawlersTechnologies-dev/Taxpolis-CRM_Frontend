import { useCallback, useEffect, useState } from 'react'
import { apiDownload, apiGet, apiPost } from '../api'
import { Kpis } from '../parts'
import ReferredLead from '../leads/ReferredLead.jsx'
import { Empty, Panel, Pill, ago, toast } from '../ui'

// Admin → Referral leads: friends that clients referred by phone, WhatsApp or email, added by Agents, Billing and Support.
export default function ReferralLeads({ head, onGo }) {
  const [f, setF] = useState({ q: '', agent: '', status: '', page: 1 })
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [picked, setPicked] = useState(new Set())
  const [to, setTo] = useState('rr')
  const [adding, setAdding] = useState(false)
  const qs = (o = f) => Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
  const load = useCallback(() => apiGet('/api/admin/referral-leads?' + qs()).then(setD, setError), [f])
  useEffect(() => { const t = setTimeout(load, f.q ? 250 : 0); return () => clearTimeout(t) }, [load])
  if (error) return <>{head()}<Empty title="Referral leads aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const set = p => { setF(x => ({ ...x, page: 1, ...p })); setPicked(new Set()) }
  const free = d.rows.filter(r => r.stage !== 'case')
  const all = free.length > 0 && free.every(r => picked.has(r.lead_id))
  const toggle = id => setPicked(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  const assign = async () => {
    if (!picked.size) return toast('Tick at least one friend', 'alert')
    try { const r = await apiPost('/api/admin/referral-leads/assign', { lead_ids: [...picked], agent: to }); toast(`${r.assigned} assigned`); setPicked(new Set()); load() } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <>
      {head(<>
        <button className="btn" onClick={() => apiDownload('/api/admin/referral-leads/export?' + qs({ ...f, page: '' }), 'taxpolis_referral_leads.xlsx').then(() => toast('Exported · logged as an alert'), e => toast(e.message, 'alert'))}>Download Excel</button>
        <button className="btn pri" onClick={() => setAdding(true)}>Add referred friend</button>
      </>)}
      <Kpis items={[{ l: 'Referred friends', v: d.kpis.all, d: 'added by staff' }, { l: 'Unassigned', v: d.kpis.unassigned, d: 'need an agent' }, { l: 'Became cases', v: d.kpis.cases }, { l: 'Added this week', v: d.kpis.week }]} />
      <div className="filt" style={{ flexWrap: 'wrap', gap: 8 }}>
        <input className="inp" style={{ flex: 1, minWidth: 220 }} placeholder="Search friend, mobile, email or client" aria-label="Search" value={f.q} onChange={e => set({ q: e.target.value })} />
        <select className="inp" style={{ width: 'auto' }} aria-label="Agent" value={f.agent} onChange={e => set({ agent: e.target.value })}><option value="">All agents</option><option value="__none">Unassigned</option>{d.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <select className="inp" style={{ width: 'auto' }} aria-label="Status" value={f.status} onChange={e => set({ status: e.target.value })}><option value="">Any status</option>{d.statuses.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}</select>
      </div>
      <div className="filt"><span className="muted" style={{ fontSize: 13 }}>Assign selected to</span>
        <select className="inp" style={{ width: 'auto' }} aria-label="Assign to" value={to} onChange={e => setTo(e.target.value)}><option value="rr">Share across agents</option>{d.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <button className="btn sm pri" onClick={assign}>Assign selected{picked.size ? ` (${picked.size})` : ''}</button>
        <button className="btn sm" onClick={async () => {
          if (!picked.size) return toast('Tick at least one friend', 'alert')
          try { const r = await apiPost('/api/referral-leads/approve', { lead_ids: [...picked] }); toast(`${r.approved} approved · their agents can call them now`, 'check'); setPicked(new Set()); load() } catch (e) { toast(e.message, 'alert') }
        }}>Approve selected</button>
      </div>
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel flush>
            {d.rows.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th style={{ width: 30 }}><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setPicked(all ? new Set() : new Set(free.map(r => r.lead_id)))} /></th><th>Friend</th><th>Contact</th><th>Referred by</th><th>Added by</th><th>Received</th><th>Agent</th><th>Status</th></tr></thead>
                <tbody>
                  {d.rows.map(r => (
                    <tr key={r.lead_id} style={{ cursor: 'pointer' }} onClick={() => onGo('lead/' + r.lead_id)}>
                      <td onClick={e => e.stopPropagation()}>{r.stage !== 'case' && <input type="checkbox" aria-label={'Select ' + r.name} checked={picked.has(r.lead_id)} onChange={() => toggle(r.lead_id)} />}</td>
                      <td><span className="nm">{r.name}</span><div className="lid" style={{ fontSize: 11 }}>{r.lead_id} · {r.visa}</div></td>
                      <td><span className="mono nocopy" style={{ fontSize: 12 }}>{r.phone}</span>{r.alt_phone && <div className="mono muted nocopy" style={{ fontSize: 11 }}>alt {r.alt_phone}</div>}{r.email && <div className="muted" style={{ fontSize: 11.5 }}>{r.email}</div>}</td>
                      <td>{r.referred_by}</td>
                      <td>{r.added_by}<div className="muted" style={{ fontSize: 11.5 }}>{r.added_role}</div></td>
                      <td>{r.via}<div className="muted" style={{ fontSize: 11.5 }}>{ago(r.at)}</div></td>
                      <td>{r.agent || <span className="warn b">Unassigned</span>}</td>
                      <td><Pill tone={r.stage === 'case' ? 'green' : ''}>{r.status}</Pill>{!r.approved && <div><Pill tone="amber">Waiting for approval</Pill></div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            ) : <Empty title="No referred friends here">Friends added with “Add referred friend” show here.</Empty>}
          </Panel>
          {d.pages > 1 && (
            <div className="row sb" style={{ margin: '10px 0', fontSize: 12.5 }}>
              <span className="muted">{d.total} friends · page {d.page} of {d.pages}</span>
              <span className="row" style={{ gap: 8 }}><button className="btn xs" disabled={d.page <= 1} onClick={() => setF(x => ({ ...x, page: x.page - 1 }))}>Previous</button><button className="btn xs" disabled={d.page >= d.pages} onClick={() => setF(x => ({ ...x, page: x.page + 1 }))}>Next</button></span>
            </div>
          )}
        </div>
        <div className="stack">
          <Panel title="Added by">
            {d.added_by.length ? d.added_by.map(b => <div key={b.name} className="row sb" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}><span>{b.name} <span className="muted" style={{ fontSize: 11.5 }}>{b.role}</span></span><b className="num">{b.n}</b></div>) : <div className="muted" style={{ fontSize: 13 }}>Nobody yet.</div>}
          </Panel>
        </div>
      </div>
      {adding && <ReferredLead onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} />}
    </>
  )
}
