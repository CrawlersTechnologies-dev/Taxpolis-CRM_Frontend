import { useCallback, useEffect, useRef, useState } from 'react'
import { apiDownload, apiGet, apiPost, qs } from '../api'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, ago, toast } from '../ui'
import LeadFilters from './LeadFilters.jsx'
import { LeadFields, altPart, checkLead } from './LeadForm.jsx'
import ReferredLead from './ReferredLead.jsx'
import MessageAll from './MessageAll.jsx'
import StatusPicker from './StatusPicker.jsx'
import RemarkCell from './RemarkCell.jsx'
import { STATUS_TONE, emptyFilters, filterCount, filterParams, filterTags } from './leadUtils'
import { pretty } from '../phone'
import CallLead from './CallLead.jsx'
import { GenerateLinkModal, ReshareLink, ShareLinkModal } from '../cases/DocLink.jsx'


function readSize() {
  try { return [50, 100].includes(+localStorage.getItem('tp-lead-size')) ? +localStorage.getItem('tp-lead-size') : 50 } catch { return 50 }
}

// The prototype's Leads screen: summary cards, search, filters, select-and-assign,
// the table with status pickers, and pages. Everything comes from /api/leads,
// which only returns what this person may see.
export default function LeadsScreen({ head, me, onGo }) {
  const [meta, setMeta] = useState(null)
  const [data, setData] = useState(null)
  const [linkFlow, setLinkFlow] = useState(null) // { generate: lead } | { share: { caseId, link } } | { reshare: caseId }
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('') // q after a short pause in typing
  const [fx, setFx] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(readSize)
  const [picked, setPicked] = useState(() => new Set())
  const [allIds, setAllIds] = useState(null) // "Select all N matching leads"
  const [showFx, setShowFx] = useState(false)
  const [adding, setAdding] = useState(false)
  const [referring, setReferring] = useState(false)
  const [messaging, setMessaging] = useState(false)
  const [bulk, setBulk] = useState(false) // Bulk assign: a number of matching leads to one agent
  const topRef = useRef(null)

  useEffect(() => { apiGet('/api/leads/meta').then(setMeta, setError) }, [])
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 250); return () => clearTimeout(t) }, [q])
  // A new search or filter starts again at page 1 with nothing selected.
  useEffect(() => { setPage(1); setPicked(new Set()); setAllIds(null) }, [query, fx, size])

  const load = useCallback(() => {
    apiGet('/api/leads' + qs({ ...filterParams(fx, query), page, page_size: size })).then(d => { setData(d); setError(null) }, setError)
  }, [fx, query, page, size])
  useEffect(load, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load leads">{error.message}</Empty></>
  if (!meta || !data) return <>{head()}<div className="kpis">{[0, 1, 2, 3].map(i => <div key={i} className="skel" style={{ height: 96 }} />)}</div></>

  const can = data.can
  const nFx = filterCount(fx)
  const one = fx.st.length === 1 ? fx.st[0] : fx.st.length ? '' : 'all'
  const tags = filterTags(fx, meta)
  const rows = data.results
  // The lead page's Next lead button follows this list, in this order.
  try { sessionStorage.setItem('leadQueue', JSON.stringify(rows.map(r => r.lead_id))) } catch { /* private mode: no Next button */ }
  const statuses = meta.settable_statuses

  const card = (k, label, n, sub, icon, tone) => (
    <button className={'kpi kpi-btn' + (one === k ? ' on' : '')} aria-pressed={one === k}
      onClick={() => setFx(f => ({ ...f, st: k === 'all' || (f.st.length === 1 && f.st[0] === k) ? [] : [k] }))}>
      <div className="row sb"><div className="l">{label}</div><span className={'kpi-ic ' + tone}><Icon name={icon} /></span></div>
      <div className="v">{n.toLocaleString()}</div><div className="d n">{sub}</div>
    </button>
  )

  const togglePick = id => setPicked(p => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n })
  const pageIds = rows.map(r => r.lead_id)
  const allOnPage = pageIds.length > 0 && pageIds.every(id => picked.has(id))
  // The chain icon: open the lead's own link flow here (choose documents and share, or share a fresh link if documents are already being collected).
  const startLink = async l => {
    try {
      const full = await apiGet(`/api/leads/${l.lead_id}`)
      setLinkFlow(full.case?.collecting ? { reshare: full.case.id } : { generate: full })
    } catch (e) { toast(e.message, 'alert') }
  }
  // The send icon: the client already sent documents by WhatsApp or email, so the file goes straight to Process review.
  const sendToProcess = async l => {
    if (!window.confirm(`Send ${l.name} to the Process team for document review?`)) return
    try {
      const made = await apiPost(`/api/cases/from-lead/${l.lead_id}`)
      await apiPost(`/api/cases/${made.id}/external-docs`)
      toast('Sent to Process review', 'check')
      onGo('case/' + made.id)
    } catch (e) { toast(e.message, 'alert') }
  }
  const replaceRow = updated => setData(d => ({ ...d, results: d.results.map(r => r.lead_id === updated.lead_id ? updated : r) }))

  async function assign(agentId) {
    const ids = allIds || [...picked]
    const agent = meta.agents.find(a => String(a.id) === agentId)
    try {
      const r = await apiPost('/api/leads/assign', { lead_ids: ids, agent: +agentId })
      toast(`${r.assigned} lead${r.assigned === 1 ? '' : 's'} assigned to ${agent.name}`)
      setPicked(new Set()); setAllIds(null); load()
    } catch (err) { toast(err.message, 'alert') }
  }

  const goPage = p => { setPage(p); topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }) }
  const from = data.total ? (data.page - 1) * data.page_size + 1 : 0

  const actions = (can.add || can.ref_add || can.assign) && <>
    {can.assign && meta.agents.length > 0 && <button className="btn" onClick={() => setBulk(true)}><Icon name="user" />Bulk assign</button>}
    {can.ref_add && <button className="btn" onClick={() => setReferring(true)}><Icon name="plus" />Add referred lead</button>}
    {can.add && <>
    {me.role === 'owner' && <button className="btn" onClick={() => apiDownload('/api/admin/filed-archive/export?type=xlsx', `taxpolis_filed_closed_leads_${new Date().toISOString().slice(0, 10)}.xlsx`).catch(e => toast(e.message, 'alert'))}>
      <Icon name="down" />Filed &amp; closed leads (Excel)</button>}
    <button className="btn" onClick={() => onGo('import')}><Icon name="upload" />Upload CSV</button>
    <button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Add lead</button>
    </>}
  </>

  return (
    <>
      {head(actions)}
      <div className="kpis">
        {card('all', 'Total leads', data.counts.all, nFx || query ? 'matching filters' : me.role === 'caller' ? 'assigned to you' : 'in the workspace', 'user', '')}
        {card('callback', 'Call back', data.counts.callback, 'scheduled callbacks', 'clock', 'amber')}
        {card('interested', 'Interested', data.counts.interested, 'share the document link', 'star', 'green')}
        <button className="kpi kpi-btn" title="Open the Cases section" onClick={() => onGo('cases')}>
          <div className="row sb"><div className="l">Moved to Cases</div><span className="kpi-ic violet"><Icon name="check" /></span></div>
          <div className="v">{data.counts.moved}</div><div className="d n">documents received · open Cases →</div>
        </button>
      </div>

      {meta.sources.length > 0 && (
        <div className="muted" style={{ fontSize: 12, margin: '-4px 0 10px' }}><b>All lead IDs</b> · {meta.sources.map(s => <span key={s.prefix} style={{ marginRight: 12 }}><span className="mono">{s.prefix}-</span> {s.name}</span>)}</div>
      )}
      <div className="filt fx-bar" ref={topRef}>
        <div className="search-in"><Icon name="search" />
          <input placeholder="Search name, phone, email, lead IDs or file numbers (MT-1024, TP-0359)" value={q} onChange={e => setQ(e.target.value)} aria-label="Search leads" />
        </div>
        <button className={'btn fx-btn' + (nFx ? ' on' : '')} aria-haspopup="dialog" onClick={() => setShowFx(true)}>
          <Icon name="filter" />Filters{nFx > 0 && <span className="fx-n">{nFx}</span>}
        </button>
        <span className="muted fcount">{data.total.toLocaleString()} lead{data.total === 1 ? '' : 's'}{data.pages > 1 ? ` · page ${data.page} of ${data.pages}` : ''}</span>
        {data.by_status?.lost > 0 && (
          <button className={'btn sm' + (fx.st.length === 1 && fx.st[0] === 'lost' ? ' on' : '')} title="Wrong number, not interested and do-not-call leads"
            onClick={() => setFx(f => ({ ...f, st: f.st.length === 1 && f.st[0] === 'lost' ? [] : ['lost'] }))}>
            {fx.st.length === 1 && fx.st[0] === 'lost' ? 'Back to active leads' : `Lost leads (${data.by_status.lost})`}
          </button>
        )}
        {can.assign && data.total > 0 && (
          <button className="btn sm" title="Download the leads shown by these filters (up to 10,000) as an Excel file"
            onClick={() => apiDownload('/api/leads' + qs({ ...filterParams(fx, query), export: 'xlsx' }),
              `taxpolis_${fx.st.length ? fx.st.join('_') : 'active'}_leads_${new Date().toISOString().slice(0, 10)}.xlsx`)
              .then(() => toast(`Downloaded ${Math.min(data.total, 10000).toLocaleString()} leads`, 'down')).catch(e => toast(e.message, 'alert'))}>
            <Icon name="down" />Download this list (Excel)
          </button>
        )}
      </div>
      {tags.length > 0 && (
        <div className="fx-tags">
          {tags.map(([k, t]) => (
            <span key={k} className="fx-tag">{t}
              <button aria-label={`Remove ${t}`} onClick={() => setFx(f => ({ ...f, [k]: k === 'st' ? [] : k === 'stale' ? false : '' }))}><Icon name="x" /></button>
            </span>
          ))}
          <button className="btn xs ghost" onClick={() => setFx(emptyFilters())}>Clear all</button>
        </div>
      )}
      {meta.access_text && me.role !== 'caller' && (
        <div style={{ marginBottom: 14 }}><Note icon="shield"><b>{me.role_label} access.</b> {meta.access_text}</Note></div>
      )}
      {can.message_all && !can.assign && (picked.size > 0 || allIds) && <div className="filt"><span className="b">{allIds ? allIds.length : picked.size} selected</span><button className="btn sm pri" onClick={() => setMessaging(true)}>Message selected</button></div>}
      {can.assign && (picked.size > 0 || allIds) && (
        <BulkBar canMessage={!!can.message_all} onMessage={() => setMessaging(true)} count={allIds ? allIds.length : picked.size} all={!!allIds} agents={meta.agents}
          canSelectAll={allOnPage && data.total > rows.length}
          total={data.total} onAssign={assign}
          onSelectAll={async () => {
            const r = await apiGet('/api/leads' + qs({ ...filterParams(fx, query), ids_only: 1 }))
            setAllIds(r.lead_ids)
          }}
          onClear={() => { setAllIds(null); setPicked(new Set()) }} />
      )}

      <Panel flush>
        {rows.length ? (
          <div className="tw"><table className="t">
            <thead><tr>
              {can.assign && <th><input type="checkbox" className="chk chk-all" aria-label="Select all on this page" checked={allOnPage}
                onChange={() => { setAllIds(null); setPicked(allOnPage ? new Set() : new Set(pageIds)) }} /></th>}
              <th>Lead ID · File no</th><th>Name</th><th>Visa</th><th>State</th><th>Phone</th><th>Status</th><th>Agent</th><th>{meta.sources.length ? 'Source' : 'Remarks'}</th><th>Last touch</th><th className="r" />
            </tr></thead>
            <tbody>
              {rows.map(l => (
                <tr key={l.lead_id} data-go="lead" style={{ cursor: 'pointer' }}
                  onClick={e => { if (!e.target.closest('button,select,input,a,label')) onGo('lead/' + l.lead_id) }}>
                  {can.assign && <td><input type="checkbox" className="chk" aria-label={`Select ${l.name}`}
                    checked={!!allIds || picked.has(l.lead_id)} onChange={() => { setAllIds(null); togglePick(l.lead_id) }} /></td>}
                  <td><span className="lid nolab" style={{ fontSize: 12 }}>{l.lead_id}</span>{l.old_file_nos && <div className="mono muted" style={{ fontSize: 11 }} title="File number">{l.old_file_nos}</div>}{l.waiting_approval && <div><Pill tone="amber" title="A referred friend: the Owner or Compliance must approve before anyone calls">Waiting for approval</Pill></div>}</td>
                  <td><span className="nm">{l.name}</span> {l.untouched && <Pill tone="red">untouched 24h</Pill>}</td>
                  <td>{l.visa}</td>
                  <td>{l.state}</td>
                  <td><span className="mono nocopy">{pretty(l.phone)}</span></td>
                  <td>{l.can.status
                    ? <StatusPicker lead={l} statuses={statuses} onChanged={u => { replaceRow(u); load() }} />
                    : <Pill tone={STATUS_TONE[l.status]}>{l.status_label}</Pill>}</td>
                  <td>{l.owner ? l.owner.name : <span className="warn b">Unassigned</span>}</td>
                  <td>{l.source ? l.source.name : <RemarkCell lead={l} onSaved={load} />}</td>
                  <td><span className="muted">{ago(l.last_touch_at)}</span></td>
                  <td className="r">
                    {l.status === 'dnc' ? <span className="muted" style={{ fontSize: 12 }}>blocked</span> : (
                      <span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        {l.can.call && <CallLead lead={l} small onLogged={load} />}
                        {l.can.message && <button className="btn xs" title="Email or message this lead" aria-label={`Email ${l.name}`} onClick={() => onGo('conversation/' + l.lead_id)}><Icon name="mail" style={{ width: 13, height: 13 }} /></button>}
                        {l.can.link && <button className="btn xs" title="Generate document link" aria-label={`Generate document link for ${l.name}`} onClick={() => startLink(l)}><Icon name="link" style={{ width: 13, height: 13 }} /></button>}
                        {l.can.to_process && <button className="btn xs" title="Documents received on WhatsApp or email? Send to Process" aria-label={`Send ${l.name} to Process`} onClick={() => sendToProcess(l)}><Icon name="send" style={{ width: 13, height: 13 }} /></button>}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        ) : (
          <Empty title={query || nFx ? 'No leads match' : data.counts.all ? 'No active leads' : 'No leads yet'}
            action={can.add && !query && <button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Add lead</button>}>
            {me.role === 'caller' ? 'Leads appear here when the owner assigns them to you.' : 'Add a lead or upload a CSV to get started.'}
          </Empty>
        )}
      </Panel>
      <Pager total={data.total} page={data.page} pages={data.pages} from={from} to={from + rows.length - 1}
        size={size} onPage={goPage} onSize={s => { setSize(s); try { localStorage.setItem('tp-lead-size', s) } catch { /* storage blocked */ } }} />

      {linkFlow?.generate && <GenerateLinkModal lead={linkFlow.generate} onClose={() => setLinkFlow(null)} onMade={made => { setLinkFlow({ share: made }); load() }} />}
      {linkFlow?.share && <ShareLinkModal caseId={linkFlow.share.caseId} link={linkFlow.share.link} onClose={() => { setLinkFlow(null); load() }} />}
      {linkFlow?.reshare && <ReshareLink caseId={linkFlow.reshare} onClose={() => { setLinkFlow(null); load() }} />}
      {showFx && <LeadFilters initial={fx} q={query} meta={meta} onApply={setFx} onClose={() => setShowFx(false)} />}
      {messaging && <MessageAll ids={allIds || [...picked]} onClose={() => setMessaging(false)} />}
      {bulk && <BulkAssign agents={meta.agents} total={data.total} filtered={!!(nFx || query)}
        loadIds={async () => (await apiGet('/api/leads' + qs({ ...filterParams(fx, query), ids_only: 1 }))).lead_ids}
        onClose={() => setBulk(false)} onDone={() => { setPicked(new Set()); setAllIds(null); load() }} />}
      {referring && <ReferredLead onClose={() => setReferring(false)} onAdded={() => { setReferring(false); load() }} />}
      {adding && <AddLeadModal meta={meta} onClose={() => setAdding(false)} onAdded={lead => {
        toast(`Lead added · ${lead.lead_id}`)
        load()
      }} />}
    </>
  )
}

function BulkBar({ canMessage, onMessage, count, all, agents, canSelectAll, total, onAssign, onSelectAll, onClear }) {
  const [agent, setAgent] = useState(agents[0] ? String(agents[0].id) : '')
  return (
    <div className="filt" id="bulk">
      <span className="b">{all ? `All ${count.toLocaleString()} matching leads selected` : `${count} selected on this page`}</span>
      {all
        ? <button className="btn xs ghost" onClick={onClear}>Clear selection</button>
        : canSelectAll && <button className="btn xs ghost" onClick={onSelectAll}>Select all {total.toLocaleString()} matching leads</button>}
      {agents.length
        ? <>
          <select className="inp" style={{ height: 32, width: 'auto' }} value={agent} onChange={e => setAgent(e.target.value)} aria-label="Agent">
            {agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button className="btn sm pri" onClick={() => onAssign(agent)}>Assign</button>
        </>
        : <span className="muted">No agents yet · add one in Admin</span>}
      {canMessage && <button className="btn sm" onClick={onMessage}>Message selected</button>}
    </div>
  )
}

// The prototype's pagerHtml(): "Showing 1–50 of N", page size, page buttons.
function Pager({ total, page, pages, from, to, size, onPage, onSize }) {
  if (!total) return null
  const list = []
  if (pages <= 7) for (let i = 1; i <= pages; i++) list.push(i)
  else {
    const keep = [...new Set([1, 2, pages - 1, pages, page - 1, page, page + 1])].filter(x => x >= 1 && x <= pages).sort((a, b) => a - b)
    keep.forEach((x, i) => { if (i && x - keep[i - 1] > 1) list.push('…' + x); list.push(x) })
  }
  return (
    <div className="pager">
      <span className="info">Showing <b>{from.toLocaleString()}–{to.toLocaleString()}</b> of <b>{total.toLocaleString()}</b> leads</span>
      <label className="pg-size">Leads per page{' '}
        <select className="inp" value={size} onChange={e => onSize(+e.target.value)} aria-label="Leads per page">
          {[50, 100].map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <nav className="pg-nav" aria-label="Pages">
        <button className="btn sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">‹ Previous</button>
        {list.map(x => typeof x === 'string'
          ? <span key={x} className="gap">…</span>
          : <button key={x} className={'pg' + (x === page ? ' on' : '')} aria-current={x === page ? 'page' : undefined}
            aria-label={`Page ${x}`} onClick={() => onPage(x)}>{x}</button>)}
        <button className="btn sm" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">Next ›</button>
      </nav>
      <span className="pg-src">Page {page} of {pages}</span>
    </div>
  )
}

function AddLeadModal({ meta, onClose, onAdded }) {
  return (
    <Modal title="Add lead" submit="Add lead" onClose={onClose} onSubmit={async v => {
      const problem = checkLead(v)
      if (problem) return problem
      const lead = await apiPost('/api/leads', {
        name: v.name, phone: v.phone, email: v.email, visa: v.visa, state: v.state, source: v.source,
        notes: v.notes, owner: v.owner ? +v.owner : null, ...altPart(v),
      })
      onAdded(lead)
    }}>
      <LeadFields meta={meta} />
      <Field label="Assign to agent">
        <select className="inp" name="owner" defaultValue="">
          <option value="">Assign later</option>
          {meta.agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </Field>
    </Modal>
  )
}

// Bulk assign with the exact Lead IDs in view (client, 31 Dec 2026): the first N of the filtered list (newest or oldest first),
// a Lead ID range (IMP-1000 to IMP-1200), or pasted Lead IDs.
const num = id => { const m = /^([A-Z]+)-(\d+)$/i.exec(id.trim()); return m ? [m[1].toUpperCase(), +m[2]] : null }
export function BulkAssign({ agents, total, filtered, loadIds, onClose, onDone }) {
  const [ids, setIds] = useState(null)
  const [mode, setMode] = useState('first')
  const [order, setOrder] = useState('oldest')
  const [count, setCount] = useState(Math.min(total, 100))
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [paste, setPaste] = useState('')
  const [agent, setAgent] = useState(String(agents[0]?.id || ''))
  const [show, setShow] = useState(false)
  useEffect(() => { loadIds().then(setIds, e => toast(e.message, 'alert')) }, [])
  const list = ids ? (order === 'oldest' ? [...ids].reverse() : ids) : []
  let chosen = [], problem = ''
  if (mode === 'first') {
    const n = Math.floor(+count)
    if (!(n >= 1 && n <= 10000)) problem = 'Enter how many, from 1 to 10,000.'
    else chosen = list.slice(0, n)
  } else if (mode === 'range') {
    const a = num(from), b = num(to)
    if (!from.trim() || !to.trim()) problem = 'Enter the first and last Lead ID, e.g. IMP-1000 and IMP-1200.'
    else if (!a || !b) problem = 'Lead IDs look like IMP-1000.'
    else if (a[0] !== b[0]) problem = `Both Lead IDs need the same start (${a[0]}- or ${b[0]}-).`
    else {
      const [lo, hi] = a[1] <= b[1] ? [a[1], b[1]] : [b[1], a[1]]
      chosen = list.filter(id => { const x = num(id); return x && x[0] === a[0] && x[1] >= lo && x[1] <= hi }).sort((p, q) => num(p)[1] - num(q)[1])
      if (!chosen.length) problem = 'No leads in this filtered list have Lead IDs in that range.'
    }
  } else {
    chosen = [...new Set(paste.split(/[\s,;]+/).map(x => x.trim().toUpperCase()).filter(Boolean))]
    if (!chosen.length) problem = 'Paste one or more Lead IDs.'
    else if (chosen.length > 10000) problem = 'Up to 10,000 at a time.'
  }
  const name = agents.find(a => String(a.id) === agent)?.name
  const preview = chosen.length <= 12 ? chosen.join(', ') : `${chosen.slice(0, 5).join(', ')} … ${chosen.slice(-3).join(', ')}`
  return (
    <Modal title="Bulk assign leads" submit={chosen.length && !problem ? `Assign ${chosen.length.toLocaleString()} lead${chosen.length === 1 ? '' : 's'}` : 'Assign'} onClose={onClose} onSubmit={async () => {
      if (problem) return problem
      if (!agent) return 'Choose an agent.'
      const r = await apiPost('/api/leads/assign', { lead_ids: chosen, agent: +agent })
      toast(`${r.assigned.toLocaleString()} lead${r.assigned === 1 ? '' : 's'} assigned to ${name}${chosen.length > 1 ? ` · ${chosen[0]} to ${chosen[chosen.length - 1]}` : ''}`, 'check')
      onDone()
    }}>
      <Field label="Assign to"><select className="inp" value={agent} onChange={e => setAgent(e.target.value)}>{agents.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
      <Field label="Which leads">
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }} role="radiogroup" aria-label="Which leads">
          {[['first', 'First leads in this list'], ['range', 'Lead ID range'], ['paste', 'Paste Lead IDs']].map(([v, t]) =>
            <button type="button" key={v} role="radio" aria-checked={mode === v} className={'btn sm' + (mode === v ? ' pri' : '')} onClick={() => setMode(v)}>{t}</button>)}
        </div>
      </Field>
      {mode === 'first' && <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
        <Field label="How many"><input className="inp" type="number" min="1" max="10000" value={count} onChange={e => setCount(e.target.value)} aria-label="How many leads" /></Field>
        <Field label="Start from"><select className="inp" value={order} onChange={e => setOrder(e.target.value)}><option value="oldest">Oldest first</option><option value="newest">Newest first</option></select></Field>
      </div>}
      {mode === 'range' && <div className="row" style={{ gap: 10 }}>
        <Field label="From Lead ID"><input className="inp mono" value={from} onChange={e => setFrom(e.target.value.toUpperCase())} placeholder="IMP-1000" aria-label="From Lead ID" /></Field>
        <Field label="To Lead ID"><input className="inp mono" value={to} onChange={e => setTo(e.target.value.toUpperCase())} placeholder="IMP-1200" aria-label="To Lead ID" /></Field>
      </div>}
      {mode === 'paste' && <Field label="Lead IDs (one per line, or separated by commas)">
        <textarea className="inp mono" rows={4} value={paste} onChange={e => setPaste(e.target.value)} placeholder={'IMP-1001\nIMP-1007\nMT-1450'} aria-label="Lead IDs" /></Field>}
      <div className="fg2" style={{ fontSize: 12.5, margin: '2px 0 8px' }}>
        {mode === 'paste' ? 'Any Lead ID you can see, filtered or not.' : <>From the list as filtered now: {ids ? ids.length.toLocaleString() : '…'} lead{ids?.length === 1 ? '' : 's'}{filtered ? '' : ' · tip: filter Agent → Unassigned first'}.</>}
      </div>
      {ids === null && mode !== 'paste' ? <div className="skel" style={{ height: 40 }} />
        : problem ? <div className="muted" role="status" style={{ fontSize: 13 }}>{problem}</div>
        : <div style={{ padding: '10px 12px', background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 10 }} role="status">
          <div><b>{chosen.length.toLocaleString()} lead{chosen.length === 1 ? '' : 's'}</b>{chosen.length > 1 && <> · <span className="mono">{chosen[0]}</span> to <span className="mono">{chosen[chosen.length - 1]}</span></>}</div>
          <div className="mono muted" style={{ fontSize: 12, marginTop: 4, wordBreak: 'break-word' }}>{show ? chosen.join(', ') : preview}</div>
          {chosen.length > 12 && <a className="au-link" style={{ fontSize: 12 }} onClick={() => setShow(x => !x)}>{show ? 'Show less' : `Show all ${chosen.length.toLocaleString()} Lead IDs`}</a>}
        </div>}
      <Note icon="info">{name || 'The agent'} gets one notification and one task for the whole batch.</Note>
    </Modal>
  )
}
