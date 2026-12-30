import { useEffect, useState } from 'react'
import { apiGet, qs } from '../api'
import { Icon } from '../ui'
import { FILTER_STATUSES, emptyFilters, filterCount, filterParams } from './leadUtils'

// The prototype's filter drawer (openLeadFilters): status list with counts,
// agent, source, visa, state, date added and "untouched 24 hours".
// Changes are a draft until "Show N leads".
export default function LeadFilters({ initial, q, meta, onApply, onClose }) {
  const [draft, setDraft] = useState(() => structuredClone(initial))
  const [counts, setCounts] = useState(null)
  const [out, setOut] = useState(false)
  const [ready, setReady] = useState(false) // like the prototype: slide in once, then stop animating
  useEffect(() => { const t = setTimeout(() => setReady(true), 320); return () => clearTimeout(t) }, [])
  const set = (k, v) => setDraft(d => ({ ...d, [k]: v }))
  const close = () => { setOut(true); setTimeout(onClose, 180) }

  // Live "Show N leads" and status counts for the draft.
  useEffect(() => {
    const t = setTimeout(() => {
      apiGet('/api/leads' + qs({ ...filterParams(draft, q), count_only: 1 })).then(setCounts, () => {})
    }, 150)
    return () => clearTimeout(t)
  }, [draft, q])

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const toggleStatus = k => set('st', draft.st.includes(k) ? draft.st.filter(x => x !== k) : [...draft.st, k])
  const n = filterCount(draft)
  const total = counts?.total
  const select = (k, label, options) => (
    <div className="fx-sec"><div className="fx-l">{label}</div>
      <select className="inp" value={draft[k]} onChange={e => set(k, e.target.value)}>
        <option value="">Any {label.toLowerCase()}</option>
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  )

  return (
    <div className={'fx-wrap' + (ready ? ' ready' : '') + (out ? ' out' : '')} role="dialog" aria-modal="true" aria-label="Lead filters">
      <div className="fx-scrim" onClick={close} />
      <aside className="fx-panel">
        <div className="fx-h">
          <div><h3>Filters</h3><div className="muted" style={{ fontSize: '12.5px' }}>{n ? `${n} active` : 'No filters applied'}</div></div>
          <button className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" /></button>
        </div>
        <div className="fx-b">
          <div className="fx-sec"><div className="fx-l">Status <span className="muted">· pick one or more</span></div>
            <div className="fx-st">
              <button className={'fx-opt' + (draft.st.length ? '' : ' on')} onClick={() => set('st', [])} autoFocus>
                <span>All active</span><span className="count">{counts?.by_status.active ?? '…'}</span>
              </button>
              {FILTER_STATUSES.map(([k, label, tone]) => (
                <button key={k} className={'fx-opt' + (draft.st.includes(k) ? ' on' : '')} aria-pressed={draft.st.includes(k)}
                  onClick={() => toggleStatus(k)}>
                  <span className={'fx-dot ' + tone} /><span>{label}</span><span className="count">{counts?.by_status[k] ?? '…'}</span>
                </button>
              ))}
            </div>
          </div>
          {meta.scope === 'all' && select('agent', 'Agent', [['none', 'Unassigned'], ...meta.agents.map(a => [String(a.id), a.name])])}
          <div className="fx-2">
            {meta.sources.length > 0 && select('source', 'Source (lead ID prefix)', meta.sources.map(s => [s.prefix, s.prefix + ' · ' + s.name]))}
            {select('fileno', 'File number', [['with', 'Has a file number'], ['without', 'No file number']])}
          </div>
          <div className="muted" style={{ fontSize: 12, margin: '-2px 0 10px' }}>To find one client, type their lead ID or file number (MT-1024, TP-0359) in the search box. Several can be pasted at once.</div>
          <div className="fx-sec"><div className="fx-l">Date added</div>
            <div className="seg fx-seg">
              {[['', 'Any time'], ['today', '24 hours'], ['7', '7 days'], ['30', '30 days']].map(([v, l]) => (
                <button key={v} className={draft.added === v ? 'on' : ''} onClick={() => set('added', v)}>{l}</button>
              ))}
            </div>
          </div>
          <label className="fx-sw">
            <span><b>Untouched for 24 hours</b><small className="muted">New leads nobody has called yet</small></span>
            <input type="checkbox" checked={draft.stale} onChange={e => set('stale', e.target.checked)} />
          </label>
        </div>
        <div className="fx-f">
          <button className="btn ghost" disabled={!n} onClick={() => setDraft(emptyFilters())}>Reset all</button>
          <button className="btn pri" onClick={() => { onApply(draft); close() }}>
            Show {total ?? '…'} lead{total === 1 ? '' : 's'}
          </button>
        </div>
      </aside>
    </div>
  )
}
