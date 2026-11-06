import { useCallback, useEffect, useState } from 'react'
import { apiDownload, apiGet, apiPost } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Panel, Pill, ago, toast } from '../ui'

const PERIODS = [['1', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['', 'All time']]
const TONE = { unas: 'red', nocontact: 'amber', contacted: 'blue', case: 'green', lost: '' }

// Admin → New sign-ups: every client who created their own portal account. Assign them to agents, export to Excel.
export default function NewSignups({ head, onGo }) {
  const [f, setF] = useState({ q: '', period: '30', stage: '', src: '', page: 1 })
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [picked, setPicked] = useState(new Set())
  const [agent, setAgent] = useState('')
  const qs = (o = f) => Object.entries(o).filter(([, v]) => v !== '' && v != null).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')
  const load = useCallback(() => apiGet('/api/admin/signups?' + qs()).then(setD, setError), [f])
  useEffect(() => { const t = setTimeout(load, f.q ? 250 : 0); return () => clearTimeout(t) }, [load])
  if (error) return <>{head()}<Empty title="New sign-ups aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const set = p => { setF(x => ({ ...x, page: 1, ...p })); setPicked(new Set()) }
  const toggle = id => setPicked(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  const all = d.rows.length > 0 && d.rows.every(r => picked.has(r.lead_id))
  const assign = async () => {
    if (!agent) return toast('Choose an agent', 'alert')
    try { const r = await apiPost('/api/admin/signups/assign', { lead_ids: [...picked], agent: +agent }); toast(`${r.assigned} assigned`); setPicked(new Set()); load() } catch (e) { toast(e.message, 'alert') }
  }
  const open = r => { apiPost(`/api/admin/signups/${r.lead_id}/seen`).catch(() => {}); onGo('lead/' + r.lead_id) }

  return (
    <>
      {head(<button className="btn" onClick={() => apiDownload('/api/admin/signups/export?' + qs({ ...f, page: '' }), 'taxpolis_new_signups.xlsx').then(() => toast('Exported · logged as an alert'), e => toast(e.message, 'alert'))}>Export (Excel)</button>)}
      <Kpis items={[{ l: 'Sign-ups', v: d.kpis.all, d: 'in this period' }, { l: 'Not looked at', v: d.kpis.unseen }, { l: 'Unassigned', v: d.kpis.unassigned }, { l: 'Referred by a client', v: d.kpis.referred }, { l: 'Didn’t agree to be contacted', v: d.kpis.no_consent }]} />
      <div className="filt" style={{ flexWrap: 'wrap', gap: 8 }}>
        <input className="inp" style={{ maxWidth: 260 }} placeholder="Search name, email, phone or lead ID" aria-label="Search" value={f.q} onChange={e => set({ q: e.target.value })} />
        <select className="inp" style={{ width: 'auto' }} aria-label="Period" value={f.period} onChange={e => set({ period: e.target.value })}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select className="inp" style={{ width: 'auto' }} aria-label="Progress" value={f.stage} onChange={e => set({ stage: e.target.value })}>{d.stages.map(([v, l]) => <option key={v} value={v}>{l}{v ? ` (${d.counts[v] ?? 0})` : ''}</option>)}</select>
        <select className="inp" style={{ width: 'auto' }} aria-label="Source" value={f.src} onChange={e => set({ src: e.target.value })}><option value="">Any source</option><option value="ref">Referred</option><option value="direct">Direct</option></select>
      </div>
      {picked.size > 0 && (
        <div className="filt"><span className="b">{picked.size} selected</span>
          <select className="inp" style={{ height: 32, width: 'auto' }} aria-label="Agent" value={agent} onChange={e => setAgent(e.target.value)}><option value="">Choose an agent</option>{d.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <button className="btn sm pri" onClick={assign}>Assign</button>
        </div>
      )}
      <Panel flush>
        {d.rows.length ? (
          <div className="tw"><table className="t dense">
            <thead><tr><th style={{ width: 30 }}><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setPicked(all ? new Set() : new Set(d.rows.map(r => r.lead_id)))} /></th><th>Client</th><th>Contact</th><th>Visa</th><th>Signed up</th><th>Contact OK</th><th>Referred by</th><th>Agent</th><th>Progress</th></tr></thead>
            <tbody>
              {d.rows.map(r => (
                <tr key={r.lead_id} style={{ cursor: 'pointer' }} onClick={() => open(r)}>
                  <td onClick={e => e.stopPropagation()}><input type="checkbox" aria-label={'Select ' + r.name} checked={picked.has(r.lead_id)} onChange={() => toggle(r.lead_id)} /></td>
                  <td>{!r.seen && <span title="Not looked at yet" style={{ display: 'inline-block', width: 7, height: 7, borderRadius: '50%', background: '#068EF1', marginRight: 6 }} />}<span className="nm">{r.name}</span><div className="mono muted" style={{ fontSize: 11 }}>{r.lead_id}</div></td>
                  <td><span className="mono nocopy" style={{ fontSize: 12 }}>{r.phone}</span><div className="muted" style={{ fontSize: 11.5 }}>{r.email}</div></td>
                  <td>{r.visa}<div className="muted" style={{ fontSize: 11.5 }}>{r.state}</div></td>
                  <td>{ago(r.at)}<div className="muted" style={{ fontSize: 11.5 }}>{r.country === 'IN' ? 'India +91' : 'US +1'}</div></td>
                  <td>{r.consent ? <span className="ok">Yes</span> : <span className="bad">No</span>}</td>
                  <td>{r.ref_by || <span className="muted">—</span>}</td>
                  <td>{r.agent || <span className="muted">—</span>}</td>
                  <td><Pill tone={TONE[r.stage]}>{r.stage === 'case' ? 'Documents started' : (d.stages.find(s => s[0] === r.stage) || [])[1]}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : <Empty title="No sign-ups here">Clients who create their own portal account appear here.</Empty>}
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
