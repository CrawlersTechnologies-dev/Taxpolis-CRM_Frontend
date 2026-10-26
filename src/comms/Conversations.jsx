import { useEffect, useRef, useState } from 'react'
import { useDemo } from '../demo/store'
import { LEAD_ST, agentName, fmtDur } from '../demo/people'
import { actor, docLink, staffName } from '../demo/cases'
import { TPL_CH } from '../demo/support'
import { Avatar, Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'
import { StPill, usePhone } from '../cases/parts'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const emailOf = l => l.name.toLowerCase().replace(/\s+/g, '.') + '@gmail.com'

// Conversations (demo data): calls, email, WhatsApp and SMS with each client, in one timeline.
export default function Conversations({ head, me, onGo }) {
  const [leads] = useDemo('leads')
  const [cases] = useDemo('cases')
  const [threads, setThreads] = useDemo('threads')
  const [templates, setTemplates] = useDemo('templates')
  const [ints] = useDemo('integrations')
  const [sel, setSel] = useState(null)
  const [q, setQ] = useState('')
  const [chan, setChan] = useState('')
  const [adding, setAdding] = useState(false)
  const box = useRef(null)
  const phone = usePhone(me)
  const by = actor(me)
  const readOnly = ['compliance', 'hr'].includes(me.role)

  const scope = leads.filter(l => me.role !== 'caller' || l.owner === by)
  const thread = l => [
    ...l.calls.map(c => ({ kind: 'call', t: c.t, by: c.by, text: `${LEAD_ST[c.outcome][0]} · ${c.dur ? fmtDur(c.dur) : 'no answer'}` })),
    ...(threads[l.id] || []),
  ].sort((a, b) => a.t - b.t)
  const unseen = l => (threads[l.id] || []).filter(m => m.dir === 'in' && !m.seen).length
  const list = scope.map(l => ({ l, last: thread(l).at(-1) })).filter(x => x.last || x.l.id === sel)
    .filter(x => (!q || x.l.name.toLowerCase().includes(q.toLowerCase())) && (!chan || thread(x.l).some(i => i.ch === chan)))
    .sort((a, b) => (b.last?.t || 0) - (a.last?.t || 0))
  const lead = scope.find(l => l.id === sel) || list[0]?.l
  const T = lead ? thread(lead) : []

  useEffect(() => {
    if (lead && unseen(lead)) setThreads(t => ({ ...t, [lead.id]: t[lead.id].map(m => (m.dir === 'in' ? { ...m, seen: true } : m)) }))
  })
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [lead?.id, T.length])

  return (
    <>
      {head()}
      <div className="wa cm" style={{ minHeight: 600 }}>
        <div className="wa-list">
          <div style={{ padding: 10, borderBottom: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="search-in"><Icon name="search" /><input placeholder="Search clients" aria-label="Search clients" value={q} onChange={e => setQ(e.target.value)} /></div>
            <div className="seg" style={{ width: '100%' }}>
              {[['', 'All'], ['Email', 'Email'], ['WhatsApp', 'WhatsApp'], ['SMS', 'SMS']].map(([k, t]) => <button key={k} className={chan === k ? 'on' : ''} style={{ flex: 1 }} onClick={() => setChan(k)}>{t}</button>)}
            </div>
            {!readOnly && <button className="btn sm" style={{ justifyContent: 'center' }} onClick={() => setAdding(true)}><Icon name="plus" />New conversation</button>}
          </div>
          {list.length ? list.map(({ l: x, last: m }) => (
            <button key={x.id} className={'wa-it' + (lead && x.id === lead.id ? ' on' : '')} onClick={() => setSel(x.id)}>
              <Avatar name={x.name} small />
              <div className="grow">
                <div className="row sb" style={{ flexWrap: 'nowrap' }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</b><span className="muted" style={{ fontSize: 11, flex: 'none' }}>{m ? ago(m.t) : ''}</span></div>
                <div className="s">{m ? (m.kind === 'call' ? '📞 ' : '') + (m.subject || m.body || m.text || '').slice(0, 60) : 'No messages yet'}</div>
              </div>
              {unseen(x) > 0 && <span className="cm-unread">{unseen(x)}</span>}
            </button>
          )) : <div className="muted" style={{ padding: 16, fontSize: 12.5 }}>{scope.length ? 'No conversations match.' : 'No clients in your scope yet.'}</div>}
        </div>
        {lead ? <Main lead={lead} T={T} box={box} me={me} by={by} readOnly={readOnly} cases={cases} ints={ints} templates={templates} setTemplates={setTemplates}
          onSend={m => setThreads(t => ({ ...t, [lead.id]: [...(t[lead.id] || []), m] }))} />
          : <div className="wa-main"><Empty title="No conversation selected">Pick a client on the left.</Empty></div>}
        {lead && <Side lead={lead} cases={cases} ints={ints} readOnly={readOnly} phone={phone} />}
      </div>
      {adding && (
        <Modal title="New conversation" submit="Open conversation" onClose={() => setAdding(false)} onSubmit={v => { setSel(v.l); setQ(''); setChan('') }}>
          <Field label="Client"><select className="inp" name="l">{scope.filter(l => l.status !== 'dnc').sort((a, b) => a.name.localeCompare(b.name)).map(l => <option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
        </Modal>
      )}
    </>
  )
}

function channelBlock(l, c, ints) {
  if (!ints[c].on) return 'Not connected'
  if (c === 'whatsapp' && !l.consent.wa) return 'No WhatsApp consent'
  if (c === 'sms' && l.consent.sms === false) return 'No SMS consent'
  return ''
}

function Main({ lead, T, box, me, by, readOnly, cases, ints, templates, setTemplates, onSend }) {
  const k = cases.find(c => c.leadId === lead.id)
  const can = !readOnly && lead.status !== 'dnc'
  const first = ['whatsapp', 'email', 'sms'].find(c => !channelBlock(lead, c, ints))
  const [ch, setCh] = useState(first)
  const [tid, setTid] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  useEffect(() => { setCh(first); setTid(''); setSubject(''); setBody('') }, [lead.id])
  const vars = { first_name: lead.name.split(' ')[0], full_name: lead.name, agent_name: agentName(lead.owner), sender_name: staffName(by), doc_link: k ? docLink(k) : '', invoice_amount: '', tax_year: '2025', company: 'Taxpolis' }
  const fill = t => String(t || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, key) => vars[key] || m)
  const usable = templates.filter(t => t.channel === ch && t.status === 'active' && (t.channel !== 'whatsapp' || t.approval === 'approved') && (me.role === 'owner' || t.teams.includes(me.role)))

  const send = e => {
    e.preventDefault()
    if (!body.trim()) return toast('Write a message or pick a template.', 'alert')
    if (/\{\{\s*\w+\s*\}\}/.test(body + subject)) return toast('Fill in the placeholders before sending.', 'alert')
    if (ch === 'email' && !subject.trim()) return toast('Add a subject.', 'alert')
    const t = usable.find(x => x.id === tid)
    onSend({ kind: 'msg', ch: TPL_CH[ch][0], dir: 'out', subject: ch === 'email' ? subject.trim() : '', body: body.trim(), t: Date.now(), by, seen: true, tpl: t?.name })
    if (t) setTemplates(list => list.map(x => (x.id === t.id ? { ...x, uses: x.uses + 1 } : x)))
    setBody(''); setSubject(''); setTid('')
    toast(TPL_CH[ch][0] + ' sent to ' + lead.name.split(' ')[0])
  }
  let lastDay = ''
  return (
    <div className="wa-main">
      <div className="cm-head"><Avatar name={lead.name} small /><b>{lead.name}</b>{k && <StPill k={k} />}<span className="grow" /><span className="muted" style={{ fontSize: 12 }}>{T.length} item{T.length === 1 ? '' : 's'}</span></div>
      <div className="wa-msgs" ref={box}>
        <div className="chat">
          {T.length ? T.map((i, n) => {
            const d = fdate(i.t), sep = d !== lastDay ? <div className="cm-day">{d === fdate(Date.now()) ? 'Today' : d}</div> : null
            lastDay = d
            return (
              <div key={n}>
                {sep}
                {i.kind === 'call'
                  ? <div className="bub call"><Icon name="phone" style={{ width: 13, height: 13, verticalAlign: -2 }} /> {i.text}<div className="meta">{staffName(i.by)} · {ftime(i.t)}</div></div>
                  : <div className={'bub ' + (i.dir === 'out' ? 'me' : 'them')}>{i.subject && <span className="subj">{i.subject}</span>}{i.body}
                    <div className="meta"><span className="cm-chip">{i.ch}</span>{i.dir === 'out' ? staffName(i.by) : lead.name.split(' ')[0]}{i.tpl ? ` · template “${i.tpl}”` : ''} · {ftime(i.t)}</div></div>}
              </div>
            )
          }) : <div className="muted" style={{ textAlign: 'center', fontSize: 12.5, marginTop: 30 }}>No messages yet. Say hello below.</div>}
        </div>
      </div>
      {can && first ? (
        <form className="cm-comp" onSubmit={send}>
          <div className="row">
            {['email', 'whatsapp', 'sms'].map(c => {
              const why = channelBlock(lead, c, ints)
              return <button type="button" key={c} className={'tp-ch' + (c === ch ? ' on' : '')} disabled={!!why} title={why} onClick={() => { setCh(c); setTid(''); setBody(''); setSubject('') }}><Icon name={TPL_CH[c][1]} />{TPL_CH[c][0]}</button>
            })}
            <span className="grow" />
            <select className="inp" aria-label="Template" value={tid} onChange={e => { const t = usable.find(x => x.id === e.target.value); setTid(e.target.value); setBody(t ? fill(t.body) : ''); setSubject(t ? fill(t.subject) : '') }}>
              <option value="">{usable.length ? 'Write without a template' : 'No templates for your team'}</option>{usable.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          {ch === 'email' && <input className="inp" placeholder="Subject" style={{ height: 34 }} value={subject} onChange={e => setSubject(e.target.value)} />}
          <textarea className="inp" placeholder="Write a message…" value={body} onChange={e => setBody(e.target.value)} />
          <div className="row sb"><span className="muted" style={{ fontSize: 12 }}>Saved on {lead.name.split(' ')[0]}’s timeline · reviewed by Compliance</span><button className="btn sm pri" type="submit"><Icon name="send" />Send</button></div>
        </form>
      ) : <div className="cm-ro"><Icon name="lock" style={{ width: 13, height: 13, verticalAlign: -2 }} /> {readOnly ? 'Read-only view.' : lead.status === 'dnc' ? 'This client asked not to be contacted.' : 'No channel is available for this client.'}</div>}
    </div>
  )
}

function Side({ lead, cases, ints, readOnly, phone }) {
  const k = cases.find(c => c.leadId === lead.id)
  return (
    <div className="wa-side">
      <div className="sub-h">Client</div>
      <div className="kv">
        <div><div className="k">Agent</div><div className="v">{agentName(lead.owner)}</div></div>
        <div><div className="k">Stage</div><div className="v">{k ? <StPill k={k} /> : <Pill tone={LEAD_ST[lead.status][1]}>{LEAD_ST[lead.status][0]}</Pill>}</div></div>
        <div><div className="k">Phone</div><div className="v"><span className="mono nocopy" style={{ fontSize: 12 }}>{phone(lead.phone)}</span></div></div>
        <div><div className="k">Email</div><div className="v"><span className="nocopy" style={{ fontSize: 12.5, wordBreak: 'break-all' }}>{emailOf(lead)}</span></div></div>
        <div><div className="k">Consent</div><div className="v row gap4" style={{ flexWrap: 'wrap' }}>
          <Pill tone={lead.consent.call ? 'green' : 'red'}>Call</Pill><Pill tone={lead.consent.wa ? 'green' : 'red'}>WhatsApp</Pill><Pill tone={lead.consent.sms === false ? 'red' : 'green'}>SMS</Pill></div></div>
      </div>
      <div className="hr" />
      <div className="sub-h">Channels</div>
      <div className="list">
        {['email', 'whatsapp', 'sms'].map(c => {
          const why = channelBlock(lead, c, ints)
          return <div className="li" key={c} style={{ fontSize: 12.5 }}><Icon name={TPL_CH[c][1]} style={{ width: 14, height: 14 }} /><span className="grow">{TPL_CH[c][0]}</span>{why ? <span className="muted" style={{ fontSize: 11.5 }}>{why}</span> : <Pill tone="green">Ready</Pill>}</div>
        })}
      </div>
      {readOnly && <Panel><div className="muted" style={{ fontSize: 12 }}>Compliance and HR can read conversations but not send.</div></Panel>}
    </div>
  )
}
