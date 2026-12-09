import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { apiGet, apiPost, apiPut, qs } from '../api'
import { Avatar, Empty, Field, Icon, Modal, ago, toast } from '../ui'

const MIN = 60000
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const ftime = t => new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

// Message text with case IDs (TX-4101) and @mentions highlighted. A case ID is a link only if this person may open that case.
function Fmt({ text, openable, names, onGo }) {
  return text.split(/(\bTX-\d{4,}\b|@[A-Z][a-z]+(?: [A-Z][a-z]*\.?)?)/).map((p, i) => {
    if (/^TX-\d+$/.test(p)) return openable.includes(p)
      ? <span key={i} className="tc-ref" title="Open case" onClick={() => onGo('case/' + p)}>{p}</span> : <span key={i} className="tc-ref" style={{ cursor: 'default' }}>{p}</span>
    if (p.startsWith('@') && names.includes(p.slice(1))) return <span key={i} className="tc-at">{p}</span>
    return <Fragment key={i}>{p}</Fragment>
  })
}

// Team chat: one-to-one and group messages between staff. The screen checks for new messages every few seconds while
// it is open. The Owner is in every group and can also read other staff's direct chats, read only ("Staff direct
// chats"); each such opening is written to the audit log. Everyone sees a line saying so.
export default function TeamChat({ head, onGo, id }) {
  const [list, setList] = useState(null)
  const [error, setError] = useState(null)
  const [sel, setSel] = useState(id ? Number(id) : null) // a bell item opens the chat it is about (address "chat/12")
  useEffect(() => { if (id) setSel(Number(id)) }, [id])
  const [detail, setDetail] = useState(null)
  const [q, setQ] = useState('')
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [dialog, setDialog] = useState(null) // 'dm' | 'group' | 'edit' | 'leave'
  const [staff, setStaff] = useState(null) // the Owner's read-only view: { rows, sel, detail } while it is open
  const box = useRef(null)

  const loadList = useCallback(() => apiGet('/api/chat/channels' + qs({ q })).then(setList, setError), [q])
  useEffect(() => { const t = setTimeout(loadList, q ? 250 : 0); return () => clearTimeout(t) }, [loadList, q])

  const channels = list?.channels || []
  const selected = channels.find(c => c.id === sel)?.id || (q ? null : channels[0]?.id) || sel
  const lastId = useRef(0)

  // Open a chat: load it, mark it read.
  useEffect(() => {
    setDetail(null); lastId.current = 0
    if (!selected) return
    let alive = true
    apiGet('/api/chat/channels/' + selected).then(d => {
      if (!alive) return
      setDetail(d); lastId.current = d.messages.at(-1)?.id || 0
      if (d.unread) apiPost(`/api/chat/channels/${selected}/read`, {}).then(loadList, () => {})
    }, e => alive && setDetail({ error: e.message }))
    return () => { alive = false }
  }, [selected])

  // Look for new messages every few seconds while the page is visible.
  useEffect(() => {
    let n = 0
    const tick = () => {
      if (document.hidden) return
      if (n++ % 3 === 0) loadList() // the open chat is checked every 4 seconds; the list of chats every 12
      if (!selected || !lastId.current) return
      apiGet(`/api/chat/channels/${selected}` + qs({ after: lastId.current })).then(d => {
        if (!d.messages.length) return
        lastId.current = d.messages.at(-1).id
        setDetail(old => old && !old.error && old.id === d.id ? { ...old, ...d, messages: [...old.messages, ...d.messages], authors: { ...old.authors, ...d.authors }, cases: [...new Set([...old.cases, ...d.cases])] } : old)
        apiPost(`/api/chat/channels/${selected}/read`, {}).then(loadList, () => {})
      }, () => {})
    }
    const id = setInterval(tick, 4000)
    return () => clearInterval(id)
  }, [selected, loadList])

  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [detail?.id, detail?.messages?.length])

  if (error) return <>{head()}<Empty title="Couldn’t load Team chat">{error.message}</Empty></>
  if (!list) return <>{head()}<div className="skel" style={{ height: 500 }} /></>

  const meId = list.me
  const c = detail && !detail.error ? detail : null
  const openStaff = () => { setStaff({ rows: null }); apiGet('/api/chat/staff-dms').then(r => setStaff(s => s && { ...s, rows: r.channels }), e => { toast(e.message, 'alert'); setStaff(null) }) }
  const pickStaff = id => {
    setStaff(s => ({ ...s, sel: id, detail: null }))
    apiGet('/api/chat/staff-dms/' + id).then(d => setStaff(s => s && s.sel === id ? { ...s, detail: d } : s), e => setStaff(s => s && { ...s, detail: { error: e.message } }))
  }

  async function send() {
    const text = draft.trim()
    if (!text || !c || sending) return
    setSending(true)
    try {
      const m = await apiPost(`/api/chat/channels/${c.id}/send`, { text })
      lastId.current = m.id
      setDetail(d => ({ ...d, messages: [...d.messages, m], authors: { ...d.authors, [meId]: d.members.find(x => x.id === meId) || d.authors[meId] } }))
      setDraft(''); loadList()
    } catch (e) {
      toast(e.message, 'alert')
    } finally {
      setSending(false)
    }
  }
  const open = d => { setSel(d.id); setQ(''); loadList() }
  const item = x => (
    <button key={x.id} className={'wa-it' + (x.id === selected ? ' on' : '')} onClick={() => setSel(x.id)}>
      {x.kind === 'dm' ? <Avatar name={x.name} small /> : <span className="gi"><Icon name="users" /></span>}
      <div className="grow">
        <div className="row sb" style={{ flexWrap: 'nowrap' }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</b><span className="muted" style={{ fontSize: 11, flex: 'none' }}>{x.last ? ago(x.last.at) : ''}</span></div>
        <div className="s">{x.last ? (x.last.by === meId ? 'You: ' : '') + x.last.text : 'No messages yet'}</div>
      </div>
      {x.unread > 0 && <span className="cm-unread" style={{ background: 'var(--brand)' }}>{x.unread}</span>}
    </button>
  )
  const groups = channels.filter(x => x.kind === 'group'), dms = channels.filter(x => x.kind === 'dm')
  const nameOf = id => c?.authors?.[id]?.name || c?.members.find(m => m.id === id)?.name || 'Someone'
  const roleOf = id => c?.authors?.[id]?.role || c?.members.find(m => m.id === id)?.role || ''
  let lastDay = '', prev = null
  const text = q.toLowerCase()

  return (
    <>
      {head()}
      <div className="wa tc" style={{ minHeight: 600 }}>
        <div className="wa-list">
          <div style={{ padding: 10, borderBottom: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="search-in"><Icon name="search" /><input placeholder="Search chats and messages" aria-label="Search chats" value={q} onChange={e => setQ(e.target.value)} /></div>
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
              <button className="btn sm" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setDialog('dm')}><Icon name="plus" />Message</button>
              {list.can_create_groups && <button className="btn sm" style={{ flex: 1, justifyContent: 'center' }} onClick={() => setDialog('group')}><Icon name="users" />Group</button>}
            </div>
          </div>
          <div className="muted" style={{ padding: '8px 12px 0', fontSize: 11.5 }}>The Owner can read all team chats, including direct messages.</div>
          {list.can_read_all && (
            <div className="row" style={{ gap: 6, padding: '8px 10px 0', flexWrap: 'nowrap' }}>
              <button className={'btn xs' + (staff ? '' : ' pri')} style={{ flex: 1, justifyContent: 'center' }} onClick={() => setStaff(null)}>My chats</button>
              <button className={'btn xs' + (staff ? ' pri' : '')} style={{ flex: 1, justifyContent: 'center' }} onClick={openStaff}>Staff direct chats</button>
            </div>
          )}
          {staff ? (
            <>
              <div className="tc-sec">Staff direct chats · read only</div>
              {!staff.rows ? <div className="skel" style={{ height: 120, margin: 10 }} />
                : staff.rows.length ? staff.rows.map(x => (
                  <button key={x.id} className={'wa-it' + (x.id === staff.sel ? ' on' : '')} onClick={() => pickStaff(x.id)}>
                    <span className="gi"><Icon name="eye" /></span>
                    <div className="grow">
                      <div className="row sb" style={{ flexWrap: 'nowrap' }}><b style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x.name}</b><span className="muted" style={{ fontSize: 11, flex: 'none' }}>{ago(x.last.at)}</span></div>
                      <div className="s">{x.last.text}</div>
                    </div>
                  </button>
                )) : <div className="muted" style={{ padding: 16, fontSize: 12.5 }}>No direct chats between other staff yet.</div>}
            </>
          ) : <>
          {groups.length > 0 && <><div className="tc-sec">Groups</div>{groups.map(item)}</>}
          {dms.length > 0 && <><div className="tc-sec">Direct messages</div>{dms.map(item)}</>}
          {!channels.length && <div className="muted" style={{ padding: 16, fontSize: 12.5 }}>{q ? 'No chats match.' : 'No chats yet. Start one above.'}</div>}
          </>}
        </div>
        {staff ? <StaffChat staff={staff} onGo={onGo} />
          : !selected ? <div className="wa-main"><Empty title="No chat selected">Start a conversation with your team.</Empty></div>
          : !detail ? <div className="wa-main"><div className="skel" style={{ height: 400, margin: 16 }} /></div>
            : detail.error ? <div className="wa-main"><Empty title="Not available">{detail.error}</Empty></div> : (
              <>
                <div className="wa-main">
                  <div className="cm-head">
                    {c.kind === 'dm' ? <Avatar name={c.name} small /> : <span className="gi" style={{ width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', background: 'var(--surface-2)' }}><Icon name="users" style={{ width: 15, height: 15 }} /></span>}
                    <div style={{ minWidth: 0 }}><b>{c.name}</b><div className="muted" style={{ fontSize: 12 }}>{c.subtitle}</div></div>
                  </div>
                  <div className="wa-msgs" ref={box}>
                    {c.messages.length ? c.messages.map(m => {
                      const d = fdate(m.at)
                      const day = d !== lastDay ? <div className="tc-day">{d === fdate(Date.now()) ? 'Today' : d}</div> : null
                      if (day) { lastDay = d; prev = null }
                      if (!m.by) { prev = null; return <Fragment key={m.id}>{day}<div className="tc-day" style={{ fontWeight: 500 }}>{m.text}</div></Fragment> }
                      const cont = prev && prev.by === m.by && new Date(m.at) - new Date(prev.at) < 5 * MIN
                      prev = m
                      const hit = text && m.text.toLowerCase().includes(text)
                      return (
                        <Fragment key={m.id}>{day}
                          <div className={'tc-m' + (cont ? ' cont' : '') + (m.by === meId ? ' mine' : '') + (hit ? ' hit' : '')}>
                            <Avatar name={nameOf(m.by)} small />
                            <div className="body">
                              {!cont && <div className="who">{m.by === meId ? 'You' : nameOf(m.by)}<span>{roleOf(m.by)} · {ftime(m.at)}</span></div>}
                              <div className="txt"><Fmt text={m.text} openable={c.cases} names={c.members.map(x => x.name)} onGo={onGo} /></div>
                            </div>
                          </div>
                        </Fragment>
                      )
                    }) : <div className="muted" style={{ textAlign: 'center', fontSize: 12.5, marginTop: 30 }}>No messages yet.</div>}
                  </div>
                  <form className="tc-comp" onSubmit={e => { e.preventDefault(); send() }}>
                    <textarea className="inp" rows={1} aria-label="Message" placeholder={`Message ${c.name} · Enter to send, Shift+Enter for a new line`} value={draft}
                      onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
                    <button className="btn pri" type="submit" disabled={sending}><Icon name="send" />Send</button>
                  </form>
                </div>
                <div className="wa-side">
                  {c.kind === 'dm' ? (() => {
                    const o = c.members.find(u => u.id !== meId) || c.members[0]
                    return <div style={{ textAlign: 'center', padding: '8px 0 4px' }}><Avatar name={o.name} /><div className="b" style={{ marginTop: 8 }}>{o.name}</div><div className="muted" style={{ fontSize: 12.5 }}>{o.role}</div></div>
                  })() : (
                    <>
                      <div className="sub-h">Members · {c.members.length}</div>
                      {c.members.map(u => <div className="tc-mem" key={u.id}><Avatar name={u.name} small /><div className="grow"><b style={{ fontWeight: 600 }}>{u.name}{u.id === meId ? ' (you)' : ''}</b><small>{u.role}{u.creator ? ' · creator' : ''}</small></div></div>)}
                      <div className="btns" style={{ marginTop: 12 }}>
                        {c.can_edit && <button className="btn sm" onClick={() => setDialog('edit')}>Edit group</button>}
                        {c.can_leave && <button className="btn sm ghost" onClick={() => setDialog('leave')}>Leave</button>}
                      </div>
                    </>
                  )}
                  <div className="muted" style={{ fontSize: 11.5, marginTop: 14 }}>Only people in this chat, and the Owner, can read it. Messages can’t be edited or deleted.</div>
                </div>
              </>
            )}
      </div>
      {dialog === 'dm' && <PersonPicker onClose={() => setDialog(null)} onPick={async userId => open(await apiPost('/api/chat/dm', { user_id: userId }))} />}
      {(dialog === 'group' || dialog === 'edit') && <GroupForm edit={dialog === 'edit' ? c : null} meId={meId} onClose={() => setDialog(null)} onSaved={d => { open(d); toast(dialog === 'edit' ? 'Group updated' : 'Group created') }} />}
      {dialog === 'leave' && c && (
        <Modal title={`Leave “${c.name}”?`} submit="Leave group" danger onClose={() => setDialog(null)} onSubmit={async () => {
          await apiPost(`/api/chat/channels/${c.id}/leave`, {})
          setSel(null); setDetail(null); await loadList(); toast('You left the group')
        }}>
          <div className="fg2">You’ll stop getting messages from this group. Someone in the group can add you back.</div>
        </Modal>
      )}
    </>
  )
}

// The Owner reading a direct chat between two other staff members: messages only, no reply box.
function StaffChat({ staff, onGo }) {
  const box = useRef(null)
  const d = staff.detail
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight }, [d?.id])
  if (!staff.sel) return <div className="wa-main"><Empty title="Pick a chat">Direct chats between other staff, read only. Each one you open is recorded in the audit log.</Empty></div>
  if (!d) return <div className="wa-main"><div className="skel" style={{ height: 400, margin: 16 }} /></div>
  if (d.error) return <div className="wa-main"><Empty title="Not available">{d.error}</Empty></div>
  const nameOf = id => d.authors?.[id]?.name || 'Someone'
  return (
    <div className="wa-main">
      <div className="cm-head">
        <span className="gi" style={{ width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', background: 'var(--surface-2)' }}><Icon name="eye" style={{ width: 15, height: 15 }} /></span>
        <div style={{ minWidth: 0 }}><b>{d.name}</b><div className="muted" style={{ fontSize: 12 }}>{d.subtitle}</div></div>
      </div>
      <div className="wa-msgs" ref={box}>
        {d.messages.length ? d.messages.map(m => (
          !m.by ? <div key={m.id} className="tc-day" style={{ fontWeight: 500 }}>{m.text}</div> : (
            <div key={m.id} className="tc-m">
              <Avatar name={nameOf(m.by)} small />
              <div className="body">
                <div className="who">{nameOf(m.by)}<span>{d.authors?.[m.by]?.role || ''} · {fdate(m.at)} {ftime(m.at)}</span></div>
                <div className="txt"><Fmt text={m.text} openable={d.cases} names={d.members.map(x => x.name)} onGo={onGo} /></div>
              </div>
            </div>
          ))) : <div className="muted" style={{ textAlign: 'center', fontSize: 12.5, marginTop: 30 }}>No messages yet.</div>}
      </div>
      <div className="muted" style={{ padding: '10px 14px', borderTop: '1px solid var(--line)', fontSize: 12 }}>Read only. Opening this chat was recorded in the audit log.</div>
    </div>
  )
}

function usePeople() {
  const [people, setPeople] = useState(null)
  useEffect(() => { apiGet('/api/chat/people').then(r => setPeople(r.people), () => setPeople([])) }, [])
  return people
}

function PersonPicker({ onClose, onPick }) {
  const people = usePeople()
  return (
    <Modal title="New message" submit="Open chat" onClose={onClose} onSubmit={v => onPick(Number(v.u))}>
      <Field label="To"><select className="inp" name="u">{(people || []).map(u => <option key={u.id} value={u.id}>{u.name} · {u.role}</option>)}</select></Field>
    </Modal>
  )
}

function GroupForm({ edit, meId, onClose, onSaved }) {
  const people = usePeople()
  const inGroup = id => !!edit?.members.some(m => m.id === id)
  const iAmIn = !edit || inGroup(meId)
  return (
    <Modal title={edit ? 'Edit group' : 'New group chat'} submit={edit ? 'Save' : 'Create group'} onClose={onClose} onSubmit={async v => {
      const members = (people || []).filter(u => v['m:' + u.id] === true).map(u => u.id)
      if ((v.name || '').trim().length < 2) return 'Name the group.'
      if (!members.length) return 'Add at least one member.'
      const body = { name: v.name.trim(), members: iAmIn ? [meId, ...members] : members }
      onSaved(edit ? await apiPut(`/api/chat/channels/${edit.id}`, body) : await apiPost('/api/chat/groups', body))
    }}>
      <Field label="Group name *"><input className="inp" name="name" defaultValue={edit ? edit.name : ''} placeholder="e.g. FBAR cases" /></Field>
      <Field label="Members"><div className="kv2" style={{ gap: '6px 12px' }}>
        {(people || []).map(u => <label className="cb" key={u.id}><input type="checkbox" className="chk" name={'m:' + u.id} defaultChecked={inGroup(u.id)} /> {u.name} <span className="muted" style={{ fontSize: 11.5 }}>· {u.role}</span></label>)}</div></Field>
    </Modal>
  )
}
