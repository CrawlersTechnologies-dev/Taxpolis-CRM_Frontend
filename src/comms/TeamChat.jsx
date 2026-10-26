import { Fragment, useEffect, useRef, useState } from 'react'
import { useDemo } from '../demo/store'
import { actor } from '../demo/cases'
import { CHAT_STAFF, chatName, chatRole } from '../demo/support'
import { Avatar, Field, Icon, Modal, ago, toast } from '../ui'

const MIN = 60000
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
const replyTo = text => (/call|phone/i.test(text) ? 'Sure, I’ll call them now.' : /doc|w-2|upload|link/i.test(text) ? 'Okay, I’ll check the documents and update the case.'
  : /invoice|pay/i.test(text) ? 'Got it, I’ll follow up on the payment.' : /\?$/.test(text.trim()) ? 'Yes, give me a few minutes and I’ll confirm.' : 'Got it, thanks!')

// Message text with case IDs (TX-4101) and @mentions highlighted.
function Fmt({ text, cases, onGo }) {
  return text.split(/(\bTX-\d{4,}\b|@[A-Z][a-z]+(?: [A-Z][a-z]*\.?)?)/).map((p, i) => {
    if (/^TX-\d+$/.test(p)) return cases.some(c => c.id === p)
      ? <span key={i} className="tc-ref" title="Open case" onClick={() => onGo('case/' + p)}>{p}</span> : <span key={i} className="tc-ref" style={{ cursor: 'default' }}>{p}</span>
    if (p.startsWith('@') && CHAT_STAFF.some(u => '@' + u.name === p)) return <span key={i} className="tc-at">{p}</span>
    return <Fragment key={i}>{p}</Fragment>
  })
}

// Team chat (demo data): one-to-one and group messages between staff.
export default function TeamChat({ head, me, onGo }) {
  const [chat, setChat] = useDemo('tchat')
  const [cases] = useDemo('cases')
  const [sel, setSel] = useState(null)
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState('')
  const [typing, setTyping] = useState({})
  const [dialog, setDialog] = useState(null) // 'dm' | 'group' | 'edit' | 'leave'
  const box = useRef(null)
  const meId = actor(me)

  const mine = chat.channels.filter(c => c.members.includes(meId))
  const msgsOf = c => chat.msgs[c.id] || []
  const last = c => msgsOf(c).at(-1)
  const readAt = c => (chat.read[meId] || {})[c.id] || 0
  const unread = c => msgsOf(c).filter(m => m.t > readAt(c) && m.by && m.by !== meId).length
  const name = c => (c.type === 'dm' ? chatName(c.members.find(u => u !== meId) || meId) : c.name)
  const sub = c => (c.type === 'dm' ? chatRole(c.members.find(u => u !== meId)) : c.members.length + ' members')
  const sorted = mine.slice().sort((a, b) => (last(b)?.t || b.created) - (last(a)?.t || a.created))
  const text = q.toLowerCase()
  const shown = sorted.filter(x => !text || name(x).toLowerCase().includes(text) || msgsOf(x).some(m => m.text.toLowerCase().includes(text)))
  const c = mine.find(x => x.id === sel) || sorted[0]

  const markRead = ch => setChat(s => ({ ...s, read: { ...s.read, [meId]: { ...(s.read[meId] || {}), [ch.id]: Date.now() } } }))
  useEffect(() => { if (c && unread(c)) markRead(c) })
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [c?.id, c && msgsOf(c).length])

  const add = (chId, m) => setChat(s => ({ ...s, msgs: { ...s.msgs, [chId]: [...(s.msgs[chId] || []), { id: chId + '-' + Date.now() + Math.random(), t: Date.now(), ...m }] } }))
  function send() {
    const t = draft.trim()
    if (!t || !c) return
    add(c.id, { by: meId, text: t })
    setDraft('')
    if (c.type === 'dm') {
      const other = c.members.find(u => u !== meId)
      setTimeout(() => setTyping(s => ({ ...s, [c.id]: other })), 900)
      setTimeout(() => { setTyping(s => ({ ...s, [c.id]: null })); add(c.id, { by: other, text: replyTo(t) }) }, 3200)
    }
  }
  const openDm = u => {
    const ex = chat.channels.find(x => x.type === 'dm' && x.members.includes(u) && x.members.includes(meId))
    if (ex) return ex.id
    const id = 'ch' + Date.now()
    setChat(s => ({ ...s, channels: [{ id, type: 'dm', name: '', members: [meId, u], by: meId, created: Date.now() }, ...s.channels], msgs: { ...s.msgs, [id]: [] } }))
    return id
  }
  const others = CHAT_STAFF.filter(u => u.id !== meId)
  const item = x => {
    const l = last(x), u = unread(x)
    return (
      <button key={x.id} className={'wa-it' + (c && x.id === c.id ? ' on' : '')} onClick={() => setSel(x.id)}>
        {x.type === 'dm' ? <Avatar name={name(x)} small /> : <span className="gi"><Icon name="users" /></span>}
        <div className="grow">
          <div className="row sb" style={{ flexWrap: 'nowrap' }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name(x)}</b><span className="muted" style={{ fontSize: 11, flex: 'none' }}>{l ? ago(l.t) : ''}</span></div>
          <div className="s">{l ? (l.by === meId ? 'You: ' : l.by && x.type === 'group' ? chatName(l.by).split(' ')[0] + ': ' : '') + l.text.slice(0, 60) : 'No messages yet'}</div>
        </div>
        {u > 0 && <span className="cm-unread" style={{ background: 'var(--brand)' }}>{u}</span>}
      </button>
    )
  }
  const groups = shown.filter(x => x.type === 'group'), dms = shown.filter(x => x.type === 'dm')
  let lastDay = '', prev = null

  return (
    <>
      {head()}
      <div className="wa tc" style={{ minHeight: 600 }}>
        <div className="wa-list">
          <div style={{ padding: 10, borderBottom: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="search-in"><Icon name="search" /><input placeholder="Search chats and messages" aria-label="Search chats" value={q} onChange={e => setQ(e.target.value)} /></div>
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
              <button className="btn sm" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setDialog('dm')}><Icon name="plus" />Message</button>
              {['owner', 'process', 'billing', 'support'].includes(me.role) && <button className="btn sm" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setDialog('group')}><Icon name="users" />Group</button>}
            </div>
          </div>
          {groups.length > 0 && <><div className="tc-sec">Groups</div>{groups.map(item)}</>}
          {dms.length > 0 && <><div className="tc-sec">Direct messages</div>{dms.map(item)}</>}
          {!shown.length && <div className="muted" style={{ padding: 16, fontSize: 12.5 }}>{mine.length ? 'No chats match.' : 'No chats yet. Start one above.'}</div>}
        </div>
        {c ? (
          <>
            <div className="wa-main">
              <div className="cm-head">
                {c.type === 'dm' ? <Avatar name={name(c)} small /> : <span className="gi" style={{ width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', background: 'var(--surface-2)' }}><Icon name="users" style={{ width: 15, height: 15 }} /></span>}
                <div style={{ minWidth: 0 }}><b>{name(c)}</b><div className="muted" style={{ fontSize: 12 }}>{sub(c)}</div></div>
              </div>
              <div className="wa-msgs" ref={box}>
                {msgsOf(c).length ? msgsOf(c).map(m => {
                  const d = fdate(m.t)
                  const day = d !== lastDay ? <div className="tc-day">{d === fdate(Date.now()) ? 'Today' : d}</div> : null
                  if (day) { lastDay = d; prev = null }
                  if (!m.by) { prev = null; return <Fragment key={m.id}>{day}<div className="tc-day" style={{ fontWeight: 500 }}>{m.text}</div></Fragment> }
                  const cont = prev && prev.by === m.by && m.t - prev.t < 5 * MIN
                  prev = m
                  const hit = text && m.text.toLowerCase().includes(text)
                  return (
                    <Fragment key={m.id}>{day}
                      <div className={'tc-m' + (cont ? ' cont' : '') + (m.by === meId ? ' mine' : '') + (hit ? ' hit' : '')}>
                        <Avatar name={chatName(m.by)} small />
                        <div className="body">
                          {!cont && <div className="who">{m.by === meId ? 'You' : chatName(m.by)}<span>{chatRole(m.by)} · {ftime(m.t)}</span></div>}
                          <div className="txt"><Fmt text={m.text} cases={cases} onGo={onGo} /></div>
                        </div>
                      </div>
                    </Fragment>
                  )
                }) : <div className="muted" style={{ textAlign: 'center', fontSize: 12.5, marginTop: 30 }}>No messages yet.</div>}
              </div>
              <div className="tc-typing">{typing[c.id] && <span className="dotting">{chatName(typing[c.id])} is typing</span>}</div>
              <form className="tc-comp" onSubmit={e => { e.preventDefault(); send() }}>
                <textarea className="inp" rows={1} aria-label="Message" placeholder={`Message ${name(c)} · Enter to send, Shift+Enter for a new line`} value={draft}
                  onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
                <button className="btn pri" type="submit"><Icon name="send" />Send</button>
              </form>
            </div>
            <div className="wa-side">
              {c.type === 'dm' ? (() => {
                const o = c.members.find(u => u !== meId)
                return <div style={{ textAlign: 'center', padding: '8px 0 4px' }}><Avatar name={chatName(o)} /><div className="b" style={{ marginTop: 8 }}>{chatName(o)}</div><div className="muted" style={{ fontSize: 12.5 }}>{chatRole(o)}</div></div>
              })() : (
                <>
                  <div className="sub-h">Members · {c.members.length}</div>
                  {c.members.map(u => <div className="tc-mem" key={u}><Avatar name={chatName(u)} small /><div className="grow"><b style={{ fontWeight: 600 }}>{chatName(u)}{u === meId ? ' (you)' : ''}</b><small>{chatRole(u)}{u === c.by ? ' · creator' : ''}</small></div></div>)}
                  <div className="btns" style={{ marginTop: 12 }}>
                    {(c.by === meId || me.role === 'owner') && <button className="btn sm" onClick={() => setDialog('edit')}>Edit group</button>}
                    {c.members.length > 2 && <button className="btn sm ghost" onClick={() => setDialog('leave')}>Leave</button>}
                  </div>
                </>
              )}
            </div>
          </>
        ) : <div className="wa-main"><div className="empty"><b>No chat selected</b>Start a conversation with your team.</div></div>}
      </div>
      {dialog === 'dm' && (
        <Modal title="New message" submit="Open chat" onClose={() => setDialog(null)} onSubmit={v => setSel(openDm(v.u))}>
          <Field label="To"><select className="inp" name="u">{others.map(u => <option key={u.id} value={u.id}>{u.name} · {u.role}</option>)}</select></Field>
        </Modal>
      )}
      {(dialog === 'group' || dialog === 'edit') && (
        <Modal title={dialog === 'edit' ? 'Edit group' : 'New group chat'} submit={dialog === 'edit' ? 'Save' : 'Create group'} onClose={() => setDialog(null)} onSubmit={v => {
          const nm = v.name.trim(), mem = others.filter(u => v['m:' + u.id] === true).map(u => u.id)
          if (nm.length < 2) return 'Name the group.'
          if (!mem.length) return 'Add at least one member.'
          if (dialog === 'edit') {
            const added = mem.filter(u => !c.members.includes(u)), removed = c.members.filter(u => u !== meId && !mem.includes(u))
            setChat(s => ({ ...s, channels: s.channels.map(x => (x.id === c.id ? { ...x, name: nm, members: [meId, ...mem] } : x)) }))
            if (added.length) add(c.id, { by: null, text: `${chatName(meId)} added ${added.map(chatName).join(', ')}` })
            if (removed.length) add(c.id, { by: null, text: `${chatName(meId)} removed ${removed.map(chatName).join(', ')}` })
            toast('Group updated'); return
          }
          const id = 'g' + Date.now()
          setChat(s => ({ ...s, channels: [{ id, type: 'group', name: nm, members: [meId, ...mem], by: meId, created: Date.now() }, ...s.channels], msgs: { ...s.msgs, [id]: [{ id: id + '-0', t: Date.now(), by: null, text: chatName(meId) + ' created the group' }] } }))
          setSel(id); toast('Group created')
        }}>
          <Field label="Group name *"><input className="inp" name="name" defaultValue={dialog === 'edit' ? c.name : ''} placeholder="e.g. FBAR cases" /></Field>
          <Field label="Members"><div className="kv2" style={{ gap: '6px 12px' }}>
            {others.map(u => <label className="cb" key={u.id}><input type="checkbox" className="chk" name={'m:' + u.id} defaultChecked={dialog === 'edit' && c.members.includes(u.id)} /> {u.name} <span className="muted" style={{ fontSize: 11.5 }}>· {u.role}</span></label>)}</div></Field>
        </Modal>
      )}
      {dialog === 'leave' && (
        <Modal title={`Leave “${c.name}”?`} submit="Leave group" danger onClose={() => setDialog(null)} onSubmit={() => {
          add(c.id, { by: null, text: chatName(meId) + ' left the group' })
          setChat(s => ({ ...s, channels: s.channels.map(x => (x.id === c.id ? { ...x, members: x.members.filter(u => u !== meId) } : x)) }))
          setSel(null); toast('You left the group')
        }}>
          <div className="fg2">You’ll stop getting messages from this group. Someone in the group can add you back.</div>
        </Modal>
      )}
    </>
  )
}
