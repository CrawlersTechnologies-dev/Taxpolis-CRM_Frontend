import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Empty, Modal, Pill, ago } from '../ui'

const money = n => '$' + Math.round(n).toLocaleString('en-US')
const dur = m => (m == null ? '—' : m < 60 ? Math.max(1, Math.round(m)) + ' min' : m < 2880 ? (m / 60).toFixed(1) + ' h' : (m / 1440).toFixed(1) + ' d')
const show = (v, kind) => (v == null ? '—' : kind === '$' ? money(v) : kind === '%' ? v + '%' : kind === 'dur' ? dur(v) : kind === 'star' ? v.toFixed(1) + ' / 5' : v)
const hm = m => `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`
const time = iso => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })

function Today({ t }) {
  if (t.state === 'working') return <><Pill tone="green">Working</Pill> since {time(t.since)} IST{t.late ? ` · ${t.late} min late` : ''}</>
  if (t.state === 'break') return <><Pill tone="amber">On break</Pill> · clocked in {time(t.since)} IST</>
  if (t.state === 'out') return <><Pill>Clocked out</Pill> at {time(t.since)} IST</>
  return <Pill>Not clocked in</Pill>
}

// Click a person on Team report, Employee health or Scorecards (Owner): their numbers for the last 30 days, attendance and recent work.
export default function PersonPopup({ id, onClose, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/owner/people/' + id).then(setD, setError) }, [id])
  const title = d ? `${d.name} · ${d.role_label}` : 'Person'
  return (
    <Modal title={title} submit={null} wide onClose={onClose}>
      {error ? <Empty title="Couldn’t load this person">{error.message}</Empty> : !d ? <div className="skel" style={{ height: 240 }} /> : (
        <>
          {d.numbers.length > 0 && (
            <div className="kpis" style={{ marginBottom: 12 }}>
              {d.numbers.map(n => <div className="kpi" key={n.key}><div className="l">{n.label}</div><div className="v" style={{ fontSize: 18 }}>{show(n.value, n.kind)}</div></div>)}
            </div>
          )}
          <div className="kv" style={{ fontSize: 13 }}>
            <div className="row sb"><span className="muted">Today</span><span><Today t={d.today} /></span></div>
            <div className="row sb"><span className="muted">Last 30 days</span><span>{d.month.days} days worked · {d.month.late} late{d.month.auto ? ` · ${d.month.auto} auto clock-out` : ''} · {hm(d.month.minutes)}</span></div>
            <div className="row sb"><span className="muted">Open tasks</span><span>{d.open_tasks}{d.overdue > 0 && <> · <span className="bad b">{d.overdue} overdue</span></>}</span></div>
          </div>
          <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--muted)', margin: '14px 0 6px' }}>Recent work</div>
          {d.recent.length ? d.recent.map((w, i) => (
            <div key={i} className="row sb" role="button" tabIndex={0} title={'Open ' + w.case} style={{ fontSize: 12.5, padding: '5px 0', borderBottom: '1px solid var(--line)', cursor: 'pointer', flexWrap: 'nowrap' }}
              onClick={() => { onClose(); onGo?.('case/' + w.case) }} onKeyDown={e => e.key === 'Enter' && (onClose(), onGo?.('case/' + w.case))}>
              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}><b>{w.client}</b> · {w.text}</span>
              <span className="muted" style={{ whiteSpace: 'nowrap', marginLeft: 8 }}>{ago(w.at)}</span>
            </div>
          )) : <div className="muted" style={{ fontSize: 13 }}>No recent work recorded.</div>}
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>Numbers are for the last 30 days.</div>
        </>
      )}
    </Modal>
  )
}
