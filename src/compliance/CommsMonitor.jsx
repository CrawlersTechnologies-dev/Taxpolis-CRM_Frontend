import { Fragment, useEffect, useMemo, useState } from 'react'
import { apiDelete, apiGet, apiPost, apiPut } from '../api'
import { Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'
import IssueWarning from './IssueWarning.jsx'

const STATE_PILL = { open: ['Needs review', 'red'], violation: ['Violation', 'red'], clean: ['Cleared', 'green'] }
const CH_ICON = { Email: 'mail', WhatsApp: 'wa', SMS: 'sms', Call: 'phone', Ticket: 'brief', 'Team chat': 'grid' }
const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const short = t => { const m = Math.max(1, Math.round((Date.now() - new Date(t)) / 60000)); return m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h' : Math.floor(m / 1440) + 'd' }

// The text with the words that tripped a rule marked. Built from pieces (never HTML), so message text can't inject anything.
function Marked({ text, patterns }) {
  const parts = useMemo(() => {
    if (!patterns.length) return [text]
    try { return text.split(new RegExp('(' + patterns.join('|') + ')', 'gi')) } catch { return [text] }
  }, [text, patterns])
  return <>{parts.map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : <Fragment key={i}>{p}</Fragment>))}</>
}

// Communications monitor: everything sent from Taxpolis, and what clients sent back, scanned for risky wording. Compliance and the Owner only.
// Opening it reads the private team chats, which is written to the audit log.
export default function CommsMonitor({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [st, setSt] = useState('open')
  const [q, setQ] = useState('')
  const [ch, setCh] = useState('all')
  const [who, setWho] = useState('')
  const [dir, setDir] = useState('out')
  const [sel, setSel] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = () => apiGet('/api/compliance/comms').then(setD, setError)
  useEffect(() => { load() }, [])

  const people = useMemo(() => (d ? [...new Map(d.items.filter(m => m.by_id).map(m => [m.by_id, m.by])).entries()].sort((a, b) => a[1].localeCompare(b[1])) : []), [d])
  if (error) return <>{head()}<Empty title="The Communications monitor isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 320 }} /></>

  const text = q.toLowerCase().trim()
  const base = d.items.filter(m => (ch === 'all' || m.ch === ch) && (!who || String(m.by_id) === who) && (dir === 'all' || m.dir === dir) &&
    (!text || `${m.subject} ${m.body} ${m.to} ${m.from || ''} ${m.by}`.toLowerCase().includes(text)))
  const by = { all: base, open: base.filter(m => m.state === 'open'), violation: base.filter(m => m.state === 'violation'), clean: base.filter(m => m.state === 'clean'), flagged: base.filter(m => m.hits.length) }
  const rows = by[st] || base
  const cur = rows.find(m => m.key === sel) || rows[0]
  const week = Date.now() - 7 * 86400000

  const verdict = async (m, status) => {
    try { await apiPost(`/api/compliance/comms/${m.kind}/${m.ref}`, { status }); toast(status === 'violation' ? 'Marked as violation' : 'Cleared', status === 'violation' ? 'shield' : 'check'); load() } catch (e) { toast(e.message, 'alert') }
  }
  const warnFor = (m, severity) => {
    const first = m.hits[0]?.label || ''
    setDialog({ warn: {
      person: { id: m.by_id, name: m.by }, severity, category: /sensitive|ssn/i.test(first) ? 'Data handling' : 'Risky language',
      reason: severity === 'Notice' ? `Please review your ${m.ch} to ${m.to}. Follow the approved templates and wording.`
        : m.hits.length ? `Your ${m.ch} to ${m.to} on ${new Date(m.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} contains “${m.hits.map(h => h.label.toLowerCase()).join(', ')}”. This breaks our client communication policy. Do not repeat it.` : '',
    } })
  }

  return (
    <>
      {head(<button className="btn" onClick={() => setDialog({ rules: true })}><Icon name="gear" />Risk rules</button>)}
      <Kpis items={[{ l: 'Sent (7 days)', v: d.items.filter(m => m.dir === 'out' && new Date(m.at) > week).length, d: 'all channels' },
        { l: 'Flagged', v: d.items.filter(m => m.hits.length).length, d: `by ${d.rules.filter(r => !r.off).length} rules` },
        { l: 'Needs review', v: d.items.filter(m => m.state === 'open').length }, { l: 'Violations', v: d.items.filter(m => m.state === 'violation').length }]} />
      <div className="filt"><div className="chips">
        {[['open', 'Needs review'], ['flagged', 'All flagged'], ['violation', 'Violations'], ['clean', 'Cleared'], ['all', 'Everything']].map(([k, l]) => (
          <button key={k} className={'chip' + (st === k ? ' on' : '')} onClick={() => { setSt(k); setSel(null) }}>{l} <span className="count">{by[k].length}</span></button>
        ))}
      </div></div>
      <div className="cm-filters">
        <div className="search-in" style={{ flex: 1, minWidth: 200, maxWidth: 'none' }}><Icon name="search" /><input placeholder="Search text, client or team member" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="inp" aria-label="Channel" value={ch} onChange={e => setCh(e.target.value)}><option value="all">All channels</option>{d.channels.map(x => <option key={x} value={x}>{x}</option>)}</select>
        <select className="inp" aria-label="Team member" value={who} onChange={e => setWho(e.target.value)}><option value="">All team members</option>{people.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
        <select className="inp" aria-label="Direction" value={dir} onChange={e => setDir(e.target.value)}><option value="out">Sent by team</option><option value="in">From clients</option><option value="all">Both directions</option></select>
      </div>
      <div className="cm-split">
        <div>
          <Panel title={`${rows.length} message${rows.length === 1 ? '' : 's'}`} flush>
            {rows.length ? <>
              {rows.slice(0, 80).map(m => (
                <div key={m.key} className={'cm-row' + (cur && m.key === cur.key ? ' on' : '')} onClick={() => setSel(m.key)}>
                  <span className={'cm-ch' + (m.hits.length && m.state !== 'clean' ? ' red' : '')}><Icon name={CH_ICON[m.ch] || 'mail'} /></span>
                  <div className="cm-main">
                    <div className="cm-h"><b>{m.dir === 'in' ? m.from || 'Client' : m.by}</b><span className="muted">→ {m.to}</span><span className="muted">· {m.ch}</span></div>
                    <div className="cm-p">{(m.subject ? m.subject + ' — ' : '') + m.body}</div>
                    {m.hits.length > 0 && <div className="cm-tags">{m.hits.slice(0, 2).map((h, i) => <span key={i} className={'cm-sev ' + h.sev}>{h.label}</span>)}{STATE_PILL[m.state] && <Pill tone={STATE_PILL[m.state][1]}>{STATE_PILL[m.state][0]}</Pill>}</div>}
                  </div>
                  <span className="cm-t">{short(m.at)}</span>
                </div>
              ))}
              {rows.length > 80 && <div className="muted" style={{ padding: '10px 16px', fontSize: 12 }}>Showing the latest 80. Narrow with search or filters.</div>}
            </> : <Empty title="Nothing here">No messages match these filters.</Empty>}
          </Panel>
          <div className="muted" style={{ fontSize: 12, margin: '8px 2px' }}>Covers the last {d.window_days} days.</div>
        </div>
        <div className="stick">
          {cur ? (
            <Panel title={cur.subject || cur.ch + (cur.dir === 'in' ? ' from client' : ' message')} right={STATE_PILL[cur.state] && <Pill tone={STATE_PILL[cur.state][1]}>{STATE_PILL[cur.state][0]}</Pill>}>
              <div className="cm-kv">
                <span>From</span><span>{cur.dir === 'in' ? cur.from || 'Client' : cur.by || 'System'}</span>
                <span>To</span><span>{cur.to}</span>
                <span>Channel</span><span>{cur.ch}{cur.internal ? ' · internal' : ''}</span>
                <span>Sent</span><span>{fdt(cur.at)}</span>
              </div>
              <div className="cm-msg" style={{ whiteSpace: 'pre-wrap' }}><Marked text={cur.body} patterns={cur.patterns} /></div>
              {cur.hits.map((h, i) => <div className="cm-hit" key={i}><Icon name="alert" /><div><span className={'cm-sev ' + h.sev}>{h.sev}</span> <b>{h.label}</b></div></div>)}
              {cur.review && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>{cur.review.status === 'clean' ? 'Cleared' : 'Marked as a violation'} by {cur.review.by} · {ago(cur.review.at)}{cur.review.note && <><br />{cur.review.note}</>}</div>}
              {cur.dir !== 'in' && cur.by_id && (
                <div className="btns" style={{ marginTop: 14 }}>
                  <button className="btn sm dan" onClick={() => warnFor(cur, 'Warning')}><Icon name="alert" />Warn</button>
                  <button className="btn sm" onClick={() => warnFor(cur, 'Notice')}><Icon name="send" />Notify</button>
                  {cur.state !== 'violation' && <button className="btn sm ghost" onClick={() => verdict(cur, 'violation')}>Mark violation</button>}
                  {cur.state !== 'clean' && <button className="btn sm ghost" onClick={() => verdict(cur, 'clean')}><Icon name="check" />Clear</button>}
                </div>
              )}
              {cur.go && <div style={{ marginTop: 10 }}><button className="btn xs soft" onClick={() => onGo(cur.go)}>Open {cur.go.split('/')[0]} →</button></div>}
            </Panel>
          ) : <Panel><Empty title="Nothing here">Try another filter.</Empty></Panel>}
        </div>
      </div>
      {dialog?.warn && <IssueWarning {...dialog.warn} onClose={() => setDialog(null)} />}
      {dialog?.rules && <RulesModal rules={d.rules} onChanged={rules => setD(x => ({ ...x, rules }))} onClose={() => { setDialog(null); load() }} />}
    </>
  )
}

function RulesModal({ rules, onChanged, onClose }) {
  const [busy, setBusy] = useState(false)
  const run = async fn => { setBusy(true); try { onChanged((await fn()).rules) } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) } }
  return (
    <Modal title="Risk rules" wide submit="Add rule" onClose={onClose} onSubmit={async v => {
      if (!v.label.trim() || !v.p.trim()) return 'Give the new rule a name and the words to catch.'
      try { new RegExp(v.p) } catch { return 'Check the words: the pattern is not valid.' }
      const r = await apiPost('/api/compliance/rules', { label: v.label.trim(), pattern: v.p.trim(), severity: v.sev, text_only: v.ch === 'text' })
      onChanged(r.rules)
      toast('Risk rule added', 'shield')
      return false
    }}>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Messages are scanned against these words and patterns. “Text only” rules apply to WhatsApp, SMS and team chat. Switching a rule off or deleting it takes effect straight away.</div>
      <div>
        {rules.map(r => (
          <div className="row" key={r.id} style={{ flexWrap: 'nowrap', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
            <input type="checkbox" className="chk" checked={!r.off} aria-label={'Rule on: ' + r.label} disabled={busy} onChange={e => run(() => apiPut(`/api/compliance/rules/${r.id}`, { off: !e.target.checked }))} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="b" style={{ fontSize: 13 }}>{r.label} <span className={'cm-sev ' + r.severity}>{r.severity}</span>{r.text_only && <span className="muted" style={{ fontSize: 11 }}> text only</span>}</div>
              <div className="mono muted" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.pattern}</div>
            </div>
            <button type="button" className="icon-btn" aria-label={'Delete rule ' + r.label} disabled={busy} onClick={() => run(() => apiDelete(`/api/compliance/rules/${r.id}`))}><Icon name="x" /></button>
          </div>
        ))}
      </div>
      <div className="sub-h" style={{ marginTop: 14 }}>Add a rule</div>
      <div className="kv2">
        <Field label="Name"><input className="inp" name="label" placeholder="e.g. Fee discount promise" /></Field>
        <Field label="Words to catch (separate with |)"><input className="inp" name="p" placeholder="e.g. free filing|no fee" /></Field>
      </div>
      <div className="kv2">
        <Field label="Severity"><select className="inp" name="sev"><option>High</option><option>Medium</option></select></Field>
        <Field label="Applies to"><select className="inp" name="ch"><option value="all">All channels</option><option value="text">WhatsApp, SMS and chat only</option></select></Field>
      </div>
    </Modal>
  )
}
