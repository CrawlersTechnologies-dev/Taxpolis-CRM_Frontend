import { useState } from 'react'
import { useDemo } from '../demo/store'
import { STAFF, agoShort, emailOf, markText } from '../demo/compliance'
import { staffName } from '../demo/cases'
import { Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'
import { CH_ICON, WarnModal, fdt, useCompliance } from './shared'

const STATE_PILL = { open: ['Needs review', 'red'], violation: ['Violation', 'red'], clean: ['Cleared', 'green'] }
const CHANNELS = ['all', 'Email', 'WhatsApp', 'SMS', 'Call', 'Ticket', 'Portal', 'Team chat']

// Communications monitor (demo data): every message sent from Taxpolis, scanned for risky wording.
export default function CommsMonitor({ head, me, onGo }) {
  const c = useCompliance(me)
  const [ui, setUi] = useDemo('cmpUi')
  const [q, setQ] = useState('')
  const [ch, setCh] = useState('all')
  const [dir, setDir] = useState('out')
  const [dialog, setDialog] = useState(null)
  const { st, who, sel } = ui
  const text = q.toLowerCase().trim()
  const base = c.comms.filter(m => (ch === 'all' || m.ch === ch) && (!who || m.by === who) && (dir === 'all' || m.dir === dir) &&
    (!text || `${m.subject || ''} ${m.body} ${m.to} ${m.from || ''} ${m.by ? staffName(m.by) : ''}`.toLowerCase().includes(text)))
  const by = { all: base, open: base.filter(m => m.st === 'open'), violation: base.filter(m => m.st === 'violation'), clean: base.filter(m => m.st === 'clean'), flagged: base.filter(m => m.hits.length) }
  const rows = by[st] || base
  const cur = rows.find(m => m.key === sel) || rows[0]
  const set = p => setUi(u => ({ ...u, ...p }))

  const warnDefaults = m => ({
    cat: /SSN/i.test(m.hits[0]?.label) ? 'SSN / data privacy' : /payment/i.test(m.hits[0]?.label) ? 'Off-platform payment' : 'Risky language',
    reason: m.hits.length ? `Your ${m.ch} to ${m.to} on ${new Date(m.t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} contains “${m.hits.map(h => h.label.toLowerCase()).join(', ')}”. This breaks our client communication policy. Do not repeat it.` : '',
    refInfo: { key: m.key, label: `${m.ch} to ${m.to} · ${fdt(m.t)}` },
  })

  return (
    <>
      {head(<button className="btn" onClick={() => setDialog({ rules: true })}><Icon name="gear" />Risk rules</button>)}
      <Kpis items={[{ l: 'Sent (7 days)', v: c.comms.filter(m => m.dir === 'out' && m.t > Date.now() - 7 * 86400000).length, d: 'all channels' },
        { l: 'Flagged', v: c.comms.filter(m => m.hits.length).length, d: `by ${c.rules.filter(r => !r.off).length} rules` },
        { l: 'Needs review', v: c.comms.filter(m => m.st === 'open').length }, { l: 'Violations', v: c.comms.filter(m => m.st === 'violation').length }]} />
      <div className="filt"><div className="chips">
        {[['open', 'Needs review'], ['flagged', 'All flagged'], ['violation', 'Violations'], ['clean', 'Cleared'], ['all', 'Everything']].map(([k, l]) => (
          <button key={k} className={'chip' + (st === k ? ' on' : '')} onClick={() => set({ st: k, sel: null })}>{l} <span className="count">{by[k].length}</span></button>
        ))}
      </div></div>
      <div className="cm-filters">
        <div className="search-in" style={{ flex: 1, minWidth: 200, maxWidth: 'none' }}><Icon name="search" /><input placeholder="Search text, client or team member" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div>
        <select className="inp" aria-label="Channel" value={ch} onChange={e => setCh(e.target.value)}>{CHANNELS.map(x => <option key={x} value={x}>{x === 'all' ? 'All channels' : x}</option>)}</select>
        <select className="inp" aria-label="Team member" value={who} onChange={e => set({ who: e.target.value })}><option value="">All team members</option>{STAFF.map(u => <option key={u} value={u}>{staffName(u)}</option>)}</select>
        <select className="inp" aria-label="Direction" value={dir} onChange={e => setDir(e.target.value)}><option value="out">Sent by team</option><option value="in">From clients</option><option value="all">Both directions</option></select>
      </div>
      <div className="cm-split">
        <div>
          <Panel title={`${rows.length} message${rows.length === 1 ? '' : 's'}`} flush>
            {rows.length ? <>
              {rows.slice(0, 80).map(m => (
                <div key={m.key} className={'cm-row' + (cur && m.key === cur.key ? ' on' : '')} onClick={() => set({ sel: m.key })}>
                  <span className={'cm-ch' + (m.hits.length && m.st !== 'clean' ? ' red' : '')}><Icon name={CH_ICON[m.ch] || 'mail'} /></span>
                  <div className="cm-main">
                    <div className="cm-h"><b>{m.dir === 'in' ? m.from || 'Client' : staffName(m.by)}</b><span className="muted">→ {m.to}</span><span className="muted">· {m.ch}</span></div>
                    <div className="cm-p">{(m.subject ? m.subject + ' — ' : '') + m.body}</div>
                    {m.hits.length > 0 && <div className="cm-tags">{m.hits.slice(0, 2).map(r => <span key={r.id} className={'cm-sev ' + r.sev}>{r.label}</span>)}{STATE_PILL[m.st] && <Pill tone={STATE_PILL[m.st][1]}>{STATE_PILL[m.st][0]}</Pill>}</div>}
                  </div>
                  <span className="cm-t">{agoShort(m.t)}</span>
                </div>
              ))}
              {rows.length > 80 && <div className="muted" style={{ padding: '10px 16px', fontSize: 12 }}>Showing the latest 80. Narrow with search or filters.</div>}
            </> : <Empty title="Nothing here">No messages match these filters.</Empty>}
          </Panel>
        </div>
        <div className="stick">
          {cur ? (
            <Panel title={cur.subject || cur.ch + (cur.dir === 'in' ? ' from client' : ' message')} right={STATE_PILL[cur.st] && <Pill tone={STATE_PILL[cur.st][1]}>{STATE_PILL[cur.st][0]}</Pill>}>
              <div className="cm-kv">
                <span>From</span><span>{cur.dir === 'in' ? cur.from || 'Client' : <>{staffName(cur.by)} <span className="muted mono" style={{ fontSize: 11.5 }}>&lt;{emailOf(cur.by)}&gt;</span></>}</span>
                <span>To</span><span>{cur.to}</span>
                <span>Channel</span><span>{cur.ch}{cur.internal ? ' · internal' : ''}</span>
                <span>Sent</span><span>{fdt(cur.t)}</span>
              </div>
              <div className="cm-msg" dangerouslySetInnerHTML={{ __html: markText(cur.body, cur.hits) }} />
              {cur.hits.map(r => <div className="cm-hit" key={r.id}><Icon name="alert" /><div><span className={'cm-sev ' + r.sev}>{r.sev}</span> <b>{r.label}</b></div></div>)}
              {cur.rv && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>{cur.rv.st === 'clean' ? 'Cleared' : 'Marked as a violation'} by {staffName(cur.rv.by)} · {ago(cur.rv.t)}{cur.rv.warn ? ' · warning ' + cur.rv.warn : ''}{cur.rv.note && <><br />{cur.rv.note}</>}</div>}
              {cur.dir !== 'in' && cur.by && (
                <div className="btns" style={{ marginTop: 14 }}>
                  <button className="btn sm dan" onClick={() => setDialog({ warn: cur, sev: 'Warning' })}><Icon name="alert" />Warn</button>
                  <button className="btn sm" onClick={() => setDialog({ warn: cur, sev: 'Notice' })}><Icon name="send" />Notify</button>
                  {cur.st !== 'violation' && <button className="btn sm ghost" onClick={() => { c.mark(cur.key, 'violation'); c.logAudit('Message marked as violation', `${staffName(cur.by)} · ${cur.ch} to ${cur.to}`, 'alert'); toast('Marked as violation', 'shield') }}>Mark violation</button>}
                  {cur.st !== 'clean' && <button className="btn sm ghost" onClick={() => { c.mark(cur.key, 'clean'); c.logAudit('Flag cleared', `${staffName(cur.by)} · ${cur.ch} to ${cur.to}`); toast('Cleared', 'check') }}><Icon name="check" />Clear</button>}
                </div>
              )}
              {cur.go && <div style={{ marginTop: 10 }}><button className="btn xs soft" onClick={() => onGo(cur.go)}>Open {cur.go.split('/')[0]} →</button></div>}
            </Panel>
          ) : <Panel><Empty title="Nothing here">Try another filter.</Empty></Panel>}
        </div>
      </div>
      {dialog?.warn && (() => {
        const d = warnDefaults(dialog.warn)
        return <WarnModal uid={dialog.warn.by} sev={dialog.sev} cat={dialog.sev === 'Notice' ? 'Risky language' : d.cat} refInfo={d.refInfo} staff={STAFF} onClose={() => setDialog(null)} onIssue={c.issueWarning}
          reason={dialog.sev === 'Notice' ? `Please review your ${dialog.warn.ch} to ${dialog.warn.to}. Follow the approved templates and wording.` : d.reason} />
      })()}
      {dialog?.rules && <RulesModal rules={c.rules} setRules={c.setRules} onClose={() => setDialog(null)} onSaved={n => { c.logAudit('Risk rules updated', n + ' rules'); toast('Risk rules saved', 'shield') }} />}
    </>
  )
}

function RulesModal({ rules, setRules, onClose, onSaved }) {
  const [list, setList] = useState(rules)
  return (
    <Modal title="Risk rules" wide submit="Save rules" onClose={onClose} onSubmit={v => {
      let next = list
      if (v.label.trim() || v.p.trim()) {
        if (!v.label.trim() || !v.p.trim()) return 'Give the new rule a name and the words to catch.'
        try { new RegExp(v.p) } catch { return 'Check the words: the pattern is not valid.' }
        next = [...list, { id: 'r' + Date.now(), label: v.label.trim(), p: v.p.trim(), sev: v.sev, ch: v.ch }]
      }
      setRules(next); onSaved(next.length)
    }}>
      <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Messages sent by the team are scanned against these words and patterns. “Text only” rules apply to WhatsApp, SMS and team chat.</div>
      <div>
        {list.map((r, i) => (
          <div className="row" key={r.id} style={{ flexWrap: 'nowrap', gap: 8, padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
            <input type="checkbox" className="chk" checked={!r.off} aria-label="On" onChange={e => setList(l => l.map((x, n) => (n === i ? { ...x, off: !e.target.checked } : x)))} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="b" style={{ fontSize: 13 }}>{r.label} <span className={'cm-sev ' + r.sev}>{r.sev}</span>{r.ch === 'text' && <span className="muted" style={{ fontSize: 11 }}> text only</span>}</div>
              <div className="mono muted" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.p}</div>
            </div>
            <button type="button" className="icon-btn" aria-label="Delete rule" onClick={() => setList(l => l.filter((_, n) => n !== i))}><Icon name="x" /></button>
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
