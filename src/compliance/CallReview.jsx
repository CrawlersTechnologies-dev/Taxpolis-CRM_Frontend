import { useState } from 'react'
import { hitsFor, markText } from '../demo/compliance'
import { LEAD_ST, fmtDur } from '../demo/people'
import { staffName } from '../demo/cases'
import { DataTable, Kpis } from '../demo/parts'
import { Icon, Panel, Pill, ago, toast } from '../ui'
import { fdt, useCompliance } from './shared'

const REVIEW_PILL = { open: ['Open', 'amber'], violation: ['violation', 'red'], clean: ['reviewed', 'green'] }

// Call & email review (demo data): every agent call and email, scanned for risky wording.
export default function CallReview({ head, me }) {
  const c = useCompliance(me)
  const [sel, setSel] = useState(null)

  const items = [
    ...c.leads.flatMap(l => l.calls.map(k => ({ key: `c:${l.id}:${k.t}`, kind: 'call', t: k.t, by: k.by, lead: l, dur: k.dur, outcome: k.outcome, text: k.notes || '' }))),
    ...c.comms.filter(m => m.ch === 'Email' && m.dir === 'out').map(m => ({ key: m.key, kind: 'email', t: m.t, by: m.by, lead: { name: m.to }, dur: 0, text: (m.subject ? m.subject + ' — ' : '') + m.body })),
  ].map(i => {
    const hits = hitsFor(c.rules, i.kind === 'call' ? 'Call' : 'Email', i.text)
    const rv = c.review[i.key]
    return { ...i, hits, review: rv ? rv.st : hits.length ? 'open' : null, rv }
  }).sort((a, b) => b.t - a.t)

  const cur = items.find(i => i.key === sel) || items.find(i => i.review === 'open') || items[0]
  const mark = (st, note, msg) => { c.mark(cur.key, st, note); c.logAudit(msg, `${staffName(cur.by)} · ${cur.lead.name}`, st === 'violation' ? 'alert' : 'ok'); toast(msg) }

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Calls logged', v: items.filter(i => i.kind === 'call').length }, { l: 'Emails logged', v: items.filter(i => i.kind === 'email').length },
        { l: 'Open flags', v: items.filter(i => i.review === 'open').length }, { l: 'Violations', v: items.filter(i => i.review === 'violation').length }]} />
      <div className="grid g2">
        <DataTable dense title="Calls and emails" rows={items.slice(0, 50).map(i => ({ ...i, id: i.key }))} onRow={i => setSel(i.key)} cols={[
          { h: 'Type', cell: i => (i.kind === 'call' ? <Pill>Call · {fmtDur(i.dur)}</Pill> : <Pill tone="blue">Email</Pill>) },
          { h: 'Agent', cell: i => <span className="nm">{staffName(i.by)}</span> },
          { h: 'Lead', cell: i => i.lead.name },
          { h: 'When', cell: i => <span className="muted">{ago(i.t)}</span> },
          { h: 'Flags', cell: i => (i.hits.length ? <Pill tone="red">Risky phrase</Pill> : <span className="muted">None</span>) },
          { h: 'Review', cell: i => (i.review ? <Pill tone={REVIEW_PILL[i.review][1]}>{REVIEW_PILL[i.review][0]}</Pill> : <span className="muted">—</span>) },
        ]} />
        {cur && (
          <Panel title={`${staffName(cur.by)} → ${cur.lead.name}`} right={cur.kind === 'call' ? <button className="btn xs soft" onClick={() => toast('Playing recording', 'play')}><Icon name="play" />{fmtDur(cur.dur)}</button> : null}>
            <div className="muted" style={{ fontSize: 12, marginBottom: 10 }}>{cur.kind === 'call' ? 'Call' : 'Email'} · {fdt(cur.t)}{cur.kind === 'call' ? ` · ${fmtDur(cur.dur)} · ${LEAD_ST[cur.outcome][0]}` : ''}</div>
            <div className="chat">
              {cur.kind === 'call' && <div className="bub them"><b>Agent</b> This is Taxpolis, calls may be recorded. <Pill tone="green">disclosure</Pill></div>}
              <div className="bub them"><b>{cur.kind === 'call' ? 'Call notes' : 'Email'}</b><br /><span dangerouslySetInnerHTML={{ __html: cur.text ? markText(cur.text, cur.hits) : '—' }} /></div>
            </div>
            {cur.rv && <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>{cur.rv.st === 'violation' ? 'Violation recorded' : 'Reviewed'} by {staffName(cur.rv.by)} · {ago(cur.rv.t)}{cur.rv.note ? ' · ' + cur.rv.note : ''}</div>}
            <div className="btns" style={{ marginTop: 14 }}>
              <button className="btn dan" onClick={() => mark('violation', '', 'Violation recorded')}>Mark violation</button>
              <button className="btn" onClick={() => mark('clean', 'Coaching note added', 'Coaching note added')}>Coaching note</button>
              <button className="btn ghost" onClick={() => mark('clean', 'Flag dismissed', 'Flag dismissed')}>Dismiss</button>
            </div>
          </Panel>
        )}
      </div>
    </>
  )
}
