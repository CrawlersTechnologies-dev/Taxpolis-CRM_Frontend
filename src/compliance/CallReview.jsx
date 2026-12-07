import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../parts'
import { Empty, Note, Panel, Pill, ago, toast } from '../ui'

const STATE_PILL = { open: ['Open', 'amber'], violation: ['violation', 'red'], clean: ['reviewed', 'green'] }
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// The text with risky wording highlighted. The text is escaped first, so nothing a person typed can run as code.
function marked(text, patterns) {
  let out = esc(text)
  patterns.forEach(p => { try { out = out.replace(new RegExp('(' + p + ')', 'gi'), '<mark>$1</mark>') } catch { /* skip a bad pattern */ } })
  return out
}

// Call and email review: staff emails to clients and the notes agents wrote about calls, scanned for risky wording.
export default function CallReview({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [sel, setSel] = useState(null)
  const load = useCallback(() => apiGet('/api/compliance/review').then(setData, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load the review list">{error.message}</Empty></>
  if (!data) return <>{head()}<div className="skel" style={{ height: 300 }} /></>

  const key = i => i.kind + ':' + i.ref
  const rows = data.items
  const cur = rows.find(i => key(i) === sel) || rows.find(i => i.state === 'open') || rows[0]
  const k = data.kpis
  const verdict = async (status, note, msg) => {
    try { await apiPost(`/api/compliance/review/${cur.kind}/${cur.ref}`, { status, note }); toast(msg); load() } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <>
      {head()}
      <Note>Calls logged in the Dialer are listed with their outcome, length and notes. There are no audio recordings yet: the agent rings from their own phone.</Note>
      <Kpis items={[{ l: 'Calls logged', v: k.calls }, { l: 'Emails', v: k.emails }, { l: 'Call notes', v: k.notes }, { l: 'Open flags', v: k.open }, { l: 'Violations', v: k.violations }]} />
      {rows.length === 0 ? <Empty title="Nothing to review yet">Emails sent to clients and call notes will show up here.</Empty> : (
        <div className="grid g2">
          <DataTable dense title="Calls, emails and call notes" rows={rows.map(i => ({ ...i, id: key(i) }))} onRow={i => setSel(key(i))} cols={[
            { h: 'Type', cell: i => (i.kind === 'call' ? <Pill tone="green">Call · {i.minutes ? i.minutes + ' min' : i.outcome}</Pill> : i.kind === 'note' ? <Pill>Call note</Pill> : <Pill tone="blue">Email</Pill>) },
            { h: 'Agent', cell: i => <span className="nm">{i.by}</span> },
            { h: 'Lead', cell: i => i.lead },
            { h: 'When', cell: i => <span className="muted">{ago(new Date(i.at).getTime())}</span> },
            { h: 'Flags', cell: i => (i.hits.length ? <Pill tone="red">Risky phrase</Pill> : <span className="muted">None</span>) },
            { h: 'Review', cell: i => (i.state ? <Pill tone={STATE_PILL[i.state][1]}>{STATE_PILL[i.state][0]}</Pill> : <span className="muted">—</span>) },
          ]} />
          {cur && (
            <Panel title={`${cur.by} → ${cur.lead}`}>
              <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>{cur.kind === 'call' ? 'Call · ' + cur.outcome : cur.kind === 'note' ? 'Call note' : 'Email'} · {cur.lead_id} · {fdt(cur.at)}</div>
              <div className="chat">
                <div className="bub them"><b>{cur.kind === 'call' ? 'Call · ' + cur.outcome : cur.kind === 'note' ? 'Call note' : 'Email'}</b><br /><span dangerouslySetInnerHTML={{ __html: cur.text ? marked(cur.text, cur.hit_patterns || []) : '—' }} /></div>
              </div>
              {cur.hits.length > 0 && <div style={{ marginTop: 8 }}>{cur.hits.map(h => <Pill key={h} tone="red">{h}</Pill>)}</div>}
              {cur.review && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>{cur.review.status === 'violation' ? 'Violation recorded' : 'Reviewed'} by {cur.review.by} · {ago(new Date(cur.review.at).getTime())}{cur.review.note ? ' · ' + cur.review.note : ''}</div>}
              <div className="btns" style={{ marginTop: 14 }}>
                <button className="btn dan" onClick={() => verdict('violation', '', 'Violation recorded')}>Mark violation</button>
                <button className="btn" onClick={() => verdict('clean', 'Coaching note added', 'Coaching note added')}>Coaching note</button>
                <button className="btn ghost" onClick={() => verdict('clean', 'Flag dismissed', 'Flag dismissed')}>Dismiss</button>
              </div>
            </Panel>
          )}
        </div>
      )}
    </>
  )
}
