import { useEffect, useRef, useState } from 'react'
import { useDemo } from '../demo/store'
import { CASE_ST } from '../demo/people'
import { Avatar, Field, Icon, Modal, Pill, ago, toast } from '../ui'

const initials = n => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
// SSNs and long account numbers are blocked, as in the prototype.
const sensitive = text => /\b\d{3}[- ]?\d{2}[- ]?\d{4}\b/.test(text) || /\b\d{9,}\b/.test(text.replace(/[\s-]/g, ''))

// WhatsApp inbox (demo data): two-way chat on the client timeline.
export default function WhatsAppInbox({ head }) {
  const [chats, setChats] = useDemo('waChats')
  const [cases] = useDemo('cases')
  const [kb] = useDemo('kb')
  const [tickets] = useDemo('tickets')
  const [sel, setSel] = useState(chats[0]?.key)
  const [draft, setDraft] = useState('')
  const [sim, setSim] = useState(false)
  const box = useRef(null)
  const ch = chats.find(c => c.key === sel) || chats[0]

  useEffect(() => { if (ch?.unread) setChats(list => list.map(c => (c.key === ch.key ? { ...c, unread: 0 } : c))) }, [ch?.key, ch?.unread])
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [ch?.msgs.length, ch?.key])

  const push = (key, msg) => setChats(list => list.map(c => (c.key === key ? { ...c, msgs: [...c.msgs, msg] } : c)))
  const send = e => {
    e.preventDefault()
    const text = draft.trim()
    if (!text) return
    if (sensitive(text)) return toast('Blocked: contains an SSN or account number', 'shield')
    push(ch.key, { from: 'agent', text, t: Date.now(), by: 's1' })
    setDraft('')
  }
  if (!ch) return <>{head()}<div className="empty">No conversations</div></>
  const k = cases.find(c => c.id === ch.key)

  return (
    <>
      {head(<button className="btn soft" onClick={() => setSim(true)}>Simulate incoming message</button>)}
      <div className="wa">
        <div className="wa-list">
          {chats.map(x => {
            const last = x.msgs[x.msgs.length - 1]
            return (
              <button key={x.key} className={'wa-it' + (x.key === ch.key ? ' on' : '')} onClick={() => setSel(x.key)}>
                <Avatar name={x.name} small />
                <div className="grow">
                  <div className="row sb"><b>{x.name}</b><span className="muted" style={{ fontSize: 11 }}>{last ? ago(last.t) : ''}</span></div>
                  <div className="s">{last?.text}</div>
                </div>
                {x.unread > 0 && <span className="badge-dot" style={{ position: 'static', border: 0 }}>{x.unread}</span>}
              </button>
            )
          })}
        </div>
        <div className="wa-main">
          <div className="row" style={{ padding: '12px 16px', borderBottom: '1px solid var(--line)', background: 'var(--bg)' }}>
            <b>{ch.name}</b><Pill tone={ch.optIn ? 'green' : 'red'}>{ch.optIn ? 'Opted in' : 'No opt-in'}</Pill>
            {k && <span className="muted" style={{ fontSize: 12 }}>Return: {CASE_ST[k.status][0]}</span>}
          </div>
          <div className="wa-msgs" ref={box}>
            <div className="chat">
              {ch.msgs.map((m, i) => <div key={i} className={'bub ' + (m.from === 'agent' ? 'me' : m.from === 'sys' ? 'sys' : 'them')}>{m.text}<small>{ftime(m.t)}{m.by ? ' · Farah S.' : ''}</small></div>)}
            </div>
          </div>
          <form className="wa-comp" onSubmit={send}>
            <button type="button" className="btn sm ghost" onClick={() => setDraft(d => d + (d ? ' ' : '') + 'Upload securely here: https://portal.taxpolis.com/secure')}><Icon name="link" />Secure link</button>
            <input className="inp" placeholder="Type a reply…" style={{ flex: 1, minWidth: 160, height: 34 }} aria-label="Reply" value={draft} onChange={e => setDraft(e.target.value)} />
            <button className="btn pri sm" type="submit"><Icon name="send" />Send</button>
          </form>
        </div>
        <div className="wa-side">
          <div className="sub-h">Client</div>
          {k ? (
            <>
              <div className="kv">
                <div><div className="k">Return</div><div className="v">{k.ret}</div></div>
                <div><div className="k">Stage</div><div className="v">{CASE_ST[k.status][0]}</div></div>
                <div><div className="k">Open tickets</div><div className="v">{tickets.filter(t => t.client === k.clientName && t.status === 'open').length}</div></div>
                <div><div className="k">SSN</div><div className="v mono">•••-••-{k.ssn4}</div></div>
              </div>
            </>
          ) : <div className="muted" style={{ fontSize: 12.5 }}>Not a client yet.</div>}
          <div className="hr" />
          <div className="sub-h">Canned replies</div>
          <div className="list">
            {kb.map(a => (
              <button key={a.t} className="li" style={{ width: '100%', textAlign: 'left', fontSize: 12.5 }} onClick={() => setDraft(a.body)}>
                <Icon name="file" style={{ width: 13, height: 13, color: 'var(--muted)' }} /><span className="grow">{a.t}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      {sim && (
        <Modal title="Incoming WhatsApp message" submit="Receive message" onClose={() => setSim(false)} onSubmit={v => {
          push(v.k, { from: 'client', text: v.t, t: Date.now(), by: null })
          setChats(list => list.map(c => (c.key === v.k ? { ...c, unread: (c.unread || 0) + 1 } : c)))
          setSel(v.k)
          toast('New message from ' + chats.find(c => c.key === v.k).name)
        }}>
          <Field label="From"><select className="inp" name="k" defaultValue={ch.key}>{chats.map(c => <option key={c.key} value={c.key}>{c.name}</option>)}</select></Field>
          <Field label="Message"><textarea className="inp" name="t" defaultValue="Hi, when will my return be filed?" /></Field>
        </Modal>
      )}
    </>
  )
}
