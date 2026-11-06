import { apiPost } from '../api'
import { IRS_STEPS, rsLabel } from '../demo/cases'
import { Panel, Pill } from '../ui'

const STATUSES = [...IRS_STEPS, ['rejected', 'Rejected']]
const tone = st => (st === 'rejected' ? 'red' : st === 'accepted' || st === 'done' ? 'green' : 'amber')
const when = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// After filing: how and when it was filed, the IRS and state status (the assigned CPA, Support or the Owner can update them), and when the client was told.
export default function IrsPanel({ k, me, run }) {
  const f = k.filing
  const canEdit = ['owner', 'cpa', 'support'].includes(me.role) && k.irsMode === 'edit' // the Owner decides which teams may update (Admin → Who sees what)
  const rows = [['fed', 'Federal', k.irs.fed], ...(k.irs.state ? [['state', 'State', k.irs.state]] : [])]
  const set = (part, status) => run({ api: () => apiPost(`/api/filing/${k.id}/irs`, { part, status }) }, (part === 'fed' ? 'Federal' : 'State') + ' status saved')

  return (
    <Panel title="Filing and IRS status" right={<span className="muted" style={{ fontSize: 12 }}>{f.by} · {f.on}</span>}>
      <div className="kv">
        <div className="row sb"><span className="fg2">Refund status</span><b>{rsLabel(k.refundSt)}</b></div>
        {rows.map(([part, label, x]) => (
          <div className="row sb" key={part} style={{ alignItems: 'center' }}>
            <span className="fg2">{label} <span className="muted" style={{ fontSize: 11.5 }}>· updated {when(x.t)}</span></span>
            {canEdit
              ? <select className="inp" aria-label={label + ' status'} style={{ width: 'auto', height: 32 }} value={x.st} onChange={e => set(part, e.target.value)}>{STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              : <Pill tone={tone(x.st)}>{STATUSES.find(s => s[0] === x.st)?.[1]}</Pill>}
          </div>
        ))}
        <div className="row sb"><span className="fg2">Client informed</span>{k.irs.informed.length ? <Pill tone="green">{when(k.irs.informed[0])}</Pill> : <Pill tone="amber">Not yet</Pill>}</div>
      </div>
      {rows.some(([, , x]) => x.st === 'rejected') && <div className="bad" style={{ fontSize: 12.5, marginTop: 8 }}>Rejected: fix the return and refile before the client is told it is filed.</div>}
    </Panel>
  )
}
