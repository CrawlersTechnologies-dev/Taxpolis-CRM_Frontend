import { useCallback, useEffect, useRef, useState } from 'react'
import { apiGet, apiPost, qs } from '../api'
import { Avatar, Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const CH = { email: ['Email', 'mail'], whatsapp: ['WhatsApp', 'wa'], sms: ['SMS', 'sms'] }
const fillWith = vars => text => String(text || '').replace(/\{\{\s*(\w+)\s*\}\}/g, (m, key) => vars[key] || m)

// Conversations: email, WhatsApp and SMS with each client in one timeline. Who can send, on which channel and to whom
// is decided by the server; this screen only shows what is allowed.
export default function Conversations({ head, id }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState(null)
  const [sel, setSel] = useState(id || null)
  const [detail, setDetail] = useState(null)
  const [q, setQ] = useState('')
  const [chan, setChan] = useState('')
  const [adding, setAdding] = useState(false)

  useEffect(() => { if (id) setSel(id) }, [id])
  const loadList = useCallback(() => apiGet('/api/conversations' + qs({ q, channel: chan })).then(setList, setError), [q, chan])
  useEffect(() => { const t = setTimeout(loadList, q ? 250 : 0); return () => clearTimeout(t) }, [loadList, q])
  // New WhatsApp messages: ask Invytra now and every 20 seconds, and refresh the list when something arrives.
  useEffect(() => {
    const check = () => apiPost('/api/whatsapp/pull', {}).then(r => { if (r.new) loadList() }, () => {})
    check()
    const id = setInterval(() => { if (!document.hidden) check() }, 20000)
    return () => clearInterval(id)
  }, [loadList])

  const selected = sel || list?.conversations[0]?.lead_id || null
  const loadDetail = useCallback(() => {
    if (!selected) return setDetail(null)
    return apiGet('/api/conversations/' + selected).then(d => {
      setDetail(d)
      if (d.messages.some(m => m.direction === 'in' && !m.seen)) apiPost(`/api/conversations/${selected}/read`, {}).then(loadList, () => {})
    }, e => setDetail({ error: e.message }))
  }, [selected, loadList])
  useEffect(() => { setDetail(null); loadDetail() }, [loadDetail])

  if (error) return <>{head()}<Empty title="Couldn’t load conversations">{error.message}</Empty></>
  if (!list) return <>{head()}<div className="skel" style={{ height: 500 }} /></>

  const rows = list.conversations
  return (
    <>
      {head()}
      <div className="wa cm" style={{ minHeight: 600 }}>
        <div className="wa-list">
          <div style={{ padding: 10, borderBottom: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="search-in"><Icon name="search" /><input placeholder="Search clients" aria-label="Search clients" value={q} onChange={e => setQ(e.target.value)} /></div>
            <div className="seg" style={{ width: '100%' }}>
              {[['', 'All'], ['email', 'Email'], ['whatsapp', 'WhatsApp'], ['sms', 'SMS']].map(([k, t]) => <button key={k} className={chan === k ? 'on' : ''} style={{ flex: 1 }} onClick={() => setChan(k)}>{t}</button>)}
            </div>
            {list.can_send && <button className="btn sm" style={{ justifyContent: 'center' }} onClick={() => setAdding(true)}><Icon name="plus" />New conversation</button>}
          </div>
          {rows.length ? rows.map(x => (
            <button key={x.lead_id} className={'wa-it' + (x.lead_id === selected ? ' on' : '')} onClick={() => setSel(x.lead_id)}>
              <Avatar name={x.name} small />
              <div className="grow">
                <div className="row sb" style={{ flexWrap: 'nowrap' }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</b><span className="muted" style={{ fontSize: 11, flex: 'none' }}>{ago(x.last.at)}</span></div>
                <div className="s">{x.last.preview}</div>
              </div>
              {x.unseen > 0 && <span className="cm-unread">{x.unseen}</span>}
            </button>
          )) : <div className="muted" style={{ padding: 16, fontSize: 12.5 }}>{q || chan ? 'No conversations match.' : 'No conversations yet. Press New conversation to start one.'}</div>}
        </div>
        {!selected ? <div className="wa-main"><Empty title="No conversation selected">Pick a client on the left.</Empty></div>
          : !detail ? <div className="wa-main"><div className="skel" style={{ height: 400, margin: 16 }} /></div>
            : detail.error ? <div className="wa-main"><Empty title="Not available">{detail.error}</Empty></div>
              : <Main key={detail.lead.lead_id} d={detail} onSent={() => { loadDetail(); loadList() }} />}
        {detail && !detail.error && <Side d={detail} onChanged={() => { loadDetail(); loadList() }} />}
      </div>
      {adding && <NewConversation onClose={() => setAdding(false)} onPick={leadId => { setSel(leadId); setQ(''); setChan('') }} />}
    </>
  )
}

function NewConversation({ onClose, onPick }) {
  const [found, setFound] = useState([])
  const search = text => {
    if (text.trim().length < 2) return setFound([])
    apiGet('/api/leads' + qs({ q: text.trim() })).then(r => setFound((r.results || []).slice(0, 8)), () => {})
  }
  return (
    <Modal title="New conversation" submit="Open conversation" onClose={onClose} onSubmit={v => {
      const leadId = (v.client || '').trim().split(' ')[0]
      if (!leadId) return 'Choose a client.'
      onPick(leadId)
    }}>
      <Field label="Client"><input className="inp" name="client" list="ncl" autoComplete="off" placeholder="Lead ID or name" onChange={e => search(e.target.value)} />
        <datalist id="ncl">{found.map(l => <option key={l.lead_id} value={`${l.lead_id} · ${l.name}`} />)}</datalist></Field>
    </Modal>
  )
}

function Main({ d, onSent }) {
  const box = useRef(null)
  const first = Object.keys(CH).find(c => !d.channels[c].reason)
  const [ch, setCh] = useState(first)
  const [tid, setTid] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [to, setTo] = useState('main') // which of the client's addresses: main, alt or both
  const fill = fillWith(d.variables)
  const usable = d.templates.filter(t => t.channel === ch)
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [d.messages.length])

  const send = async e => {
    e.preventDefault()
    setBusy(true)
    try {
      const sent = await apiPost(`/api/conversations/${d.lead.lead_id}/send`, { channel: ch, subject, body, template_id: tid || null, to })
      setBody(''); setSubject(''); setTid('')
      if (sent.delivery === 'retrying') toast(sent.error, 'alert')
      else toast(CH[ch][0] + ' sent to ' + d.lead.name.split(' ')[0])
    } catch (err) {
      toast(err.message, 'alert')
    } finally {
      setBusy(false)
      onSent()
    }
  }
  let lastDay = ''
  return (
    <div className="wa-main">
      <div className="cm-head"><Avatar name={d.lead.name} small /><b>{d.lead.name}</b>{d.case && <Pill>{d.case.case_id}</Pill>}<span className="grow" /><span className="muted" style={{ fontSize: 12 }}>{d.messages.length} message{d.messages.length === 1 ? '' : 's'}</span></div>
      <div className="wa-msgs" ref={box}>
        <div className="chat">
          {d.messages.length ? d.messages.map(m => {
            const day = fdate(m.at), sep = day !== lastDay ? <div className="cm-day">{day === fdate(Date.now()) ? 'Today' : day}</div> : null
            lastDay = day
            return (
              <div key={m.id}>
                {sep}
                <div className={'bub ' + (m.direction === 'out' ? 'me' : 'them')}>{m.subject && <span className="subj">{m.subject}</span>}{m.body}
                  <div className="meta"><span className="cm-chip">{CH[m.channel][0]}</span>{m.direction === 'out' ? m.by || 'Taxpolis' : d.lead.name.split(' ')[0]}{m.template ? ` · template “${m.template}”` : ''} · {ftime(m.at)}{m.delivery === 'retrying' && <b className="bad"> · trying again…</b>}{m.delivery === 'failed' && <b className="bad"> · not delivered{m.error ? ': ' + m.error : ''}</b>}</div></div>
              </div>
            )
          }) : <div className="muted" style={{ textAlign: 'center', fontSize: 12.5, marginTop: 30 }}>No messages yet.{d.can_send ? ' Say hello below.' : ''}</div>}
        </div>
      </div>
      {d.can_send && first ? (
        <form className="cm-comp" onSubmit={send}>
          <div className="row">
            {Object.keys(CH).map(c => (
              <button type="button" key={c} className={'tp-ch' + (c === ch ? ' on' : '')} disabled={!!d.channels[c].reason} title={d.channels[c].reason}
                onClick={() => { setCh(c); setTid(''); setBody(''); setSubject('') }}><Icon name={CH[c][1]} />{CH[c][0]}</button>
            ))}
            <span className="grow" />
            <select className="inp" aria-label="Template" value={tid} onChange={e => { const t = usable.find(x => x.id === e.target.value); setTid(e.target.value); setBody(t ? fill(t.body) : ''); setSubject(t ? fill(t.subject) : '') }}>
              <option value="">{usable.length ? 'Write without a template' : 'No templates for this channel'}</option>{usable.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
          {ch === 'email' && <input className="inp" placeholder="Subject" style={{ height: 34 }} value={subject} onChange={e => setSubject(e.target.value)} />}
          <textarea className="inp" placeholder="Write a message…" value={body} onChange={e => setBody(e.target.value)} />
          {(ch === 'email' ? d.lead.alt_email : d.lead.alt_phone) && (
            <div className="row" style={{ gap: 8 }}><label className="muted" style={{ fontSize: 12 }} htmlFor="sendTo">Send to</label>
              <select className="inp" id="sendTo" style={{ height: 32, width: 'auto' }} value={to} onChange={e => setTo(e.target.value)}>
                <option value="main">Main · {ch === 'email' ? d.lead.email || 'no email' : d.lead.phone}</option>
                <option value="alt">Alternate · {ch === 'email' ? d.lead.alt_email : d.lead.alt_phone}</option>
                <option value="both">Both</option>
              </select></div>
          )}
          <div className="row sb"><span className="muted" style={{ fontSize: 12 }}>Saved on {d.lead.name.split(' ')[0]}’s timeline · reviewed by Compliance</span><button className="btn sm pri" type="submit" disabled={busy}><Icon name="send" />Send</button></div>
        </form>
      ) : <div className="cm-ro"><Icon name="lock" style={{ width: 13, height: 13, verticalAlign: -2 }} /> {d.read_only_reason || 'No channel is available for this client.'}</div>}
    </div>
  )
}

// Test tool (Owner, simulator mode only): pretend the client just replied by text, to try the inbox and the STOP rule.
function Simulator({ d, onChanged }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async body => {
    if (!body.trim() || busy) return
    setBusy(true)
    try {
      const r = await apiPost('/api/telephony/simulate/sms', { lead_id: d.lead.lead_id, body })
      toast(r.result === 'opted_out' ? 'The client replied STOP: texts are now off' : r.result === 'opted_in' ? 'The client replied START: texts are back on' : 'Pretend reply saved', 'check')
      setText(''); onChanged()
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }
  return (
    <>
      <div className="hr" />
      <div className="sub-h">Simulator <Pill tone="amber">Test only</Pill></div>
      <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Pretend {d.lead.name.split(' ')[0]} texted you back. Nothing real is sent.</div>
      <input className="inp" aria-label="Pretend reply" placeholder="e.g. I will upload today" value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') go(text) }} />
      <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
        <button className="btn xs pri" disabled={busy || !text.trim()} onClick={() => go(text)}>Receive reply</button>
        <button className="btn xs" disabled={busy} onClick={() => go('STOP')}>Reply STOP</button>
        <button className="btn xs" disabled={busy} onClick={() => go('START')}>Reply START</button>
      </div>
    </>
  )
}

function Side({ d, onChanged }) {
  const l = d.lead
  return (
    <div className="wa-side">
      <div className="sub-h">Client</div>
      <div className="kv">
        <div><div className="k">Agent</div><div className="v">{l.agent || '—'}</div></div>
        <div><div className="k">Stage</div><div className="v">{d.case ? <Pill>{d.case.status.replace(/_/g, ' ')}</Pill> : <Pill>{l.status.replace(/_/g, ' ')}</Pill>}</div></div>
        <div><div className="k">Phone</div><div className="v"><span className="mono nocopy" style={{ fontSize: 12 }}>{l.phone}</span></div></div>
        <div><div className="k">Email</div><div className="v"><span className="nocopy" style={{ fontSize: 12.5, wordBreak: 'break-all' }}>{l.email || '—'}</span></div></div>
        <div><div className="k">Consent</div><div className="v row gap4" style={{ flexWrap: 'wrap' }}>
          <Pill tone={l.consent.call ? 'green' : 'red'}>Call</Pill><Pill tone={l.consent.whatsapp ? 'green' : 'red'}>WhatsApp</Pill><Pill tone={l.consent.sms ? 'green' : 'red'}>SMS</Pill></div></div>
        {l.sms_proof && (
          <div><div className="k">Text proof</div><div className="v" style={{ fontSize: 12.5 }}>
            {l.sms_proof.since
              ? <>{l.sms_proof.on ? 'Agreed' : 'Turned off'} {new Date(l.sms_proof.since).toLocaleString()}{l.sms_proof.how ? ` · ${l.sms_proof.how.toLowerCase()}` : ''}{l.sms_proof.on && !l.sms_proof.proof && <span className="muted"> · by reply, no wording saved</span>}</>
              : <span className="muted">{l.sms_proof.on ? 'On, but no saved proof yet' : 'Off'}</span>}
          </div></div>
        )}
      </div>
      <div className="hr" />
      <div className="sub-h">Channels</div>
      <div className="list">
        {Object.keys(CH).map(c => (
          <div className="li" key={c} style={{ fontSize: 12.5 }}><Icon name={CH[c][1]} style={{ width: 14, height: 14 }} /><span className="grow">{CH[c][0]}</span>
            {d.channels[c].reason ? <span className="muted" style={{ fontSize: 11.5 }}>{d.channels[c].reason}</span> : <Pill tone="green">Ready</Pill>}</div>
        ))}
      </div>
      <div className="hr" />
      <div className="muted" style={{ fontSize: 12 }}>Calls will appear on this timeline when the dialer is connected.</div>
      {d.simulator && <Simulator d={d} onChanged={onChanged} />}
      {!d.can_send && <Panel><div className="muted" style={{ fontSize: 12 }}>You can read this conversation but not send.</div></Panel>}
    </div>
  )
}
