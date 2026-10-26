import { useEffect, useRef, useState } from 'react'
import { useDemo } from '../demo/store'
import { DAY, HOUR, LEAD_ST, agentName, digits, fmtDur, fmtNum, localInfo, myAgentId } from '../demo/people'
import { Kpis } from '../demo/parts'
import { Avatar, Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'

const KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']]
const QUEUE_KINDS = [['new', 'New'], ['no_answer', 'No answer'], ['callback', 'Call back'], ['interested', 'Interested']]
const OUTCOMES = [['interested', 'Interested'], ['callback', 'Call back'], ['no_answer', 'No answer'], ['not_interested', 'Not interested'], ['wrong', 'Wrong number'], ['dnc', 'DNC']]
const initials = n => n.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()
const untouched = l => !l.calls.length && Date.now() - l.created > DAY
const clock = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')
const inputTime = t => new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16)

// Dialer (demo data): the phone, the call queue and the lead being called.
export default function Dialer({ head, me }) {
  const [leads, setLeads] = useDemo('leads')
  const [session, setSession] = useDemo('dialSession')
  const mine = me.role === 'caller' ? myAgentId(me) : null // callers see their own leads; others see all
  const [phase, setPhase] = useState('idle') // idle, ringing, live, wrap
  const [num, setNum] = useState('')
  const [leadId, setLeadId] = useState(null)
  const [started, setStarted] = useState(0)
  const [ctl, setCtl] = useState({ muted: false, held: false, keypad: false })
  const [outcome, setOutcome] = useState(null)
  const [notes, setNotes] = useState('')
  const [cb, setCb] = useState(inputTime(Date.now() + DAY))
  const [dur, setDur] = useState(0)
  const [, tick] = useState(0)
  const ring = useRef(null)

  useEffect(() => () => clearTimeout(ring.current), [])
  useEffect(() => {
    if (phase !== 'live') return
    const t = setInterval(() => tick(n => n + 1), 1000)
    return () => clearInterval(t)
  }, [phase])

  const lead = leadId ? leads.find(l => l.id === leadId) : (digits(num).length === 10 ? leads.find(l => digits(l.phone) === digits(num)) : null) || null
  const li = lead ? localInfo(lead.state) : null
  const pool = leads.filter(l => ['new', 'callback', 'no_answer', 'interested'].includes(l.status) && !l.caseId && l.consent.call && (!mine || l.owner === mine))
  const queue = pool
    .filter(l => session.qs.includes(l.status) && (!session.due || l.status !== 'callback' || (l.callbackAt && l.callbackAt < Date.now() + HOUR)))
    .sort((a, b) => {
      const p = l => (l.status === 'callback' && l.callbackAt && l.callbackAt < Date.now() + HOUR ? 0 : l.status === 'interested' ? 1 : untouched(l) ? 2 : l.status === 'new' ? 3 : 4)
      return p(a) - p(b) || (a.callbackAt || a.created) - (b.callbackAt || b.created)
    })
  const recent = leads.filter(l => !mine || l.owner === mine).flatMap(l => l.calls.filter(c => !mine || c.by === mine).map(c => ({ ...c, lead: l }))).sort((a, b) => b.t - a.t).slice(0, 6)

  const patch = p => setSession(s => ({ ...s, ...p }))
  const pick = l => { if (phase !== 'idle') return toast('Finish the current call first', 'alert'); setLeadId(l.id); setNum(l.phone) }

  function start(force) {
    if (digits(num).length !== 10) return toast('Enter a 10-digit US number', 'alert')
    if (lead && (lead.status === 'dnc' || !lead.consent.call)) return toast(`${lead.name} is on the do-not-call list. Call blocked.`, 'lock')
    if (mine && lead && lead.owner !== mine) return toast(`This lead is assigned to ${agentName(lead.owner)}`, 'lock')
    const info = localInfo(lead ? lead.state : 'New York')
    if (!info.ok && !force) { setWarn(info); return }
    setLeadId(lead ? lead.id : null); setPhase('ringing'); setStarted(Date.now()); setCtl({ muted: false, held: false, keypad: false }); setOutcome(null); setNotes('')
    patch({ calls: session.calls + 1 })
    ring.current = setTimeout(() => { setPhase('live'); setStarted(Date.now()); setSession(s => ({ ...s, conn: s.conn + 1 })) }, 2600)
  }
  const [warn, setWarn] = useState(null)

  function end() {
    clearTimeout(ring.current)
    const wasLive = phase === 'live'
    const d = wasLive ? (Date.now() - started) / 1000 : 0
    if (wasLive) patch({ talk: session.talk + d })
    setDur(d); setPhase('wrap'); if (!wasLive) setOutcome('no_answer')
  }

  function nextLead(prevId, done) {
    const n = queue.find(x => x.id !== prevId && !done.includes(x.id))
    if (n) { setLeadId(n.id); setNum(n.phone) }
    return n
  }

  function save(next) {
    if (lead && !outcome) return toast('Pick how the call went', 'alert')
    const prev = lead?.id
    if (lead) {
      setLeads(list => list.map(l => (l.id === lead.id ? {
        ...l, status: outcome, callbackAt: outcome === 'callback' ? new Date(cb).getTime() || Date.now() + DAY : null,
        consent: outcome === 'dnc' ? { ...l.consent, call: false } : l.consent, notes: notes.trim() ? notes.trim() : l.notes,
        calls: [{ t: Date.now(), outcome, dur, by: l.owner }, ...l.calls],
      } : l)))
      toast(`Call saved · ${LEAD_ST[outcome][0]}`)
    } else toast('Call logged')
    const done = prev ? [...session.done, prev] : session.done
    patch({ done })
    setPhase('idle'); setNum(''); setLeadId(null); setOutcome(null); setNotes(''); setDur(0)
    if (next) {
      const n = nextLead(prev, done)
      toast(n ? `Next lead: ${n.name}${session.auto ? ' · calling in 2 seconds' : ''}` : 'Queue finished · no more leads match your filters', n ? 'phone' : 'check')
      if (n && session.auto) setTimeout(() => setAutoStart(n.id), 1800)
    }
  }
  // Auto-call: start once the next lead is on screen.
  const [autoStart, setAutoStart] = useState(null)
  useEffect(() => {
    if (autoStart && phase === 'idle' && leadId === autoStart) { setAutoStart(null); start(false) }
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const press = k => {
    if (phase === 'idle') { if (digits(num).length >= 10 && /\d/.test(k)) return; setNum(num + k); setLeadId(null) } else toast('Sent tone ' + k)
  }
  const pad = (
    <div className="keypad">
      {KEYS.map(([k, s]) => <button key={k} className="key" onClick={() => press(k)}>{k}<small>{s}</small></button>)}
    </div>
  )
  const elapsed = Math.floor((Date.now() - started) / 1000)

  const phone = phase === 'idle' ? (
    <div className="dial">
      <input className="dial-num nocopy" value={fmtNum(num)} placeholder="Enter a number" inputMode="tel" aria-label="Phone number"
        onChange={e => { setNum(e.target.value.replace(/[^\d+]/g, '')); setLeadId(null) }} />
      <div style={{ minHeight: 20, fontSize: 13 }}>
        {lead ? <><b>{lead.name}</b> <span className="muted">· {lead.state} · {li.t} {li.z}</span> {li.ok ? <Pill tone="green">Good time</Pill> : <Pill tone="amber">Outside hours</Pill>}</>
          : digits(num).length === 10 ? <span className="muted">Not in your leads</span> : <span className="muted">Pick a lead from the queue or type a number</span>}
      </div>
      {pad}
      <div className="row" style={{ gap: 28, alignItems: 'center' }}>
        <span style={{ width: 44 }} />
        <button className="callbtn" aria-label="Call" disabled={digits(num).length !== 10} onClick={() => start(false)}><Icon name="phone" /></button>
        <button className="icon-btn" aria-label="Delete digit" onClick={() => { setNum(num.replace(/\D/g, '').slice(0, -1)); setLeadId(null) }}><Icon name="x" /></button>
      </div>
    </div>
  ) : phase === 'wrap' ? (
    <div className="dial" style={{ alignItems: 'stretch' }}>
      <div style={{ textAlign: 'center' }}>
        <div className="b" style={{ fontSize: 17 }}>{lead ? lead.name : fmtNum(num)}</div>
        <div className="muted">Call ended · {fmtDur(dur)}</div>
      </div>
      {lead ? <>
        <div className="sub-h">How did it go? · required</div>
        <div className="chips">
          {OUTCOMES.map(([v, t]) => <button key={v} className={'chip' + (outcome === v ? ' on' : '') + (v === 'dnc' ? ' red' : '')} onClick={() => setOutcome(v)}>{t}</button>)}
        </div>
        {outcome === 'callback' && <Field label="Call back at"><input className="inp" type="datetime-local" value={cb} onChange={e => setCb(e.target.value)} /></Field>}
        <Field label="Notes"><textarea className="inp" placeholder="What did they say?" value={notes} onChange={e => setNotes(e.target.value)} /></Field>
      </> : <div className="note"><Icon name="info" /><div>This number isn’t linked to a lead. The call is logged in the audit trail.</div></div>}
      <div className="btns" style={{ justifyContent: 'center' }}>
        <button className="btn pri" onClick={() => save(true)}>Save &amp; next lead</button>
        <button className="btn" onClick={() => save(false)}>Save</button>
      </div>
    </div>
  ) : (
    <div className="dial">
      <div className={'live-ring' + (phase === 'ringing' ? ' ringing' : '')}>{lead ? initials(lead.name) : <Icon name="phone" />}</div>
      <div style={{ textAlign: 'center' }}>
        <div className="b" style={{ fontSize: 18 }}>{lead ? lead.name : fmtNum(num)}</div>
        <div className="muted mono nocopy" style={{ fontSize: 13 }}>{fmtNum(num)}</div>
        <div style={{ marginTop: 6 }}>
          {phase === 'ringing' ? <span className="muted">Ringing…</span> : <><span className="rec">Recording</span> <span className="mono b">{clock(elapsed)}</span>{ctl.held && <> <Pill tone="amber">On hold</Pill></>}</>}
        </div>
      </div>
      {ctl.keypad && phase === 'live' ? pad : (
        <div className="ctrls">
          <button className={'ctrl' + (ctl.muted ? ' on' : '')} disabled={phase !== 'live'} onClick={() => setCtl({ ...ctl, muted: !ctl.muted })}><span><Icon name="x" /></span>{ctl.muted ? 'Unmute' : 'Mute'}</button>
          <button className={'ctrl' + (ctl.keypad ? ' on' : '')} disabled={phase !== 'live'} onClick={() => setCtl({ ...ctl, keypad: !ctl.keypad })}><span><Icon name="grid" /></span>Keypad</button>
          <button className={'ctrl' + (ctl.held ? ' on' : '')} disabled={phase !== 'live'} onClick={() => setCtl({ ...ctl, held: !ctl.held })}><span><Icon name="pause" /></span>{ctl.held ? 'Resume' : 'Hold'}</button>
        </div>
      )}
      {ctl.keypad && phase === 'live' && <button className="btn sm ghost" onClick={() => setCtl({ ...ctl, keypad: false })}>Hide keypad</button>}
      <button className="callbtn end" aria-label="End call" onClick={end}><Icon name="phone" style={{ transform: 'rotate(135deg)' }} /></button>
    </div>
  )

  const toggleKind = k => {
    if (session.qs.includes(k)) {
      if (session.qs.length === 1) return toast('Keep at least one type in the queue', 'info')
      patch({ qs: session.qs.filter(x => x !== k) })
    } else patch({ qs: [...session.qs, k] })
  }
  const connect = session.calls ? Math.round(session.conn / session.calls * 100) + '% connect rate' : ''

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Calls this session', v: session.calls }, { l: 'Connected', v: session.conn, d: connect },
        { l: 'Talk time', v: fmtDur(session.talk) }, { l: 'In queue', v: queue.length, d: queue.filter(x => x.status === 'callback').length + ' callbacks' }]} />
      <div className="grid g121">
        <Panel title="Call queue">
          <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>Dial only these leads</div>
          <div className="chips" style={{ marginBottom: 6 }}>
            {QUEUE_KINDS.map(([k, t]) => (
              <button key={k} className={'chip' + (session.qs.includes(k) ? ' on' : '')} aria-pressed={session.qs.includes(k)} onClick={() => toggleKind(k)}>
                {t} <span className="count">{pool.filter(l => l.status === k).length}</span>
              </button>
            ))}
          </div>
          <label className="cb" style={{ fontSize: 12.5, marginBottom: 8 }}><input type="checkbox" className="chk" checked={session.due} onChange={e => patch({ due: e.target.checked })} /> Call backs only when due (within the hour)</label>
          <label className="cb" style={{ fontSize: 12.5, marginBottom: 8 }}><input type="checkbox" className="chk" checked={session.auto} onChange={e => patch({ auto: e.target.checked })} /> Auto-call the next lead after Save &amp; next</label>
          <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>
            {queue.length} of {pool.length} leads in your queue
            {session.qs.length < 4 && <> · <a className="au-link" onClick={() => patch({ qs: QUEUE_KINDS.map(k => k[0]) })}>Show all</a></>}
          </div>
          {queue.length ? queue.slice(0, 60).map(x => {
            const xi = localInfo(x.state)
            return (
              <button key={x.id} className={'q-it' + (x.id === leadId ? ' on' : '')} onClick={() => pick(x)}>
                <Avatar name={x.name} small />
                <div className="grow">
                  <div className="b" style={{ fontSize: 13 }}>{x.name} <span className="mono muted" style={{ fontSize: 11, fontWeight: 500 }}>{x.id}</span></div>
                  <div className="s muted" style={{ fontSize: 12 }}>{xi.t} {xi.z} · {x.status === 'callback' && x.callbackAt ? 'callback ' + ago(x.callbackAt) : LEAD_ST[x.status][0]}</div>
                </div>
                {x.status === 'callback' ? <Pill tone="amber">Callback</Pill> : untouched(x) ? <Pill tone="red">24h+</Pill> : xi.ok ? null : <Pill>{xi.h < 8 ? 'Before 8 AM' : 'After 9 PM'}</Pill>}
              </button>
            )
          }) : <Empty title="Queue is empty">{me.role === 'caller' ? 'New leads appear when the owner assigns them to you.' : ''}</Empty>}
        </Panel>
        <Panel title={phase === 'idle' ? 'Phone' : phase === 'wrap' ? 'Wrap up' : 'On call'} right={phase === 'idle' && <span className="muted" style={{ fontSize: 12 }}>Caller ID: local US number</span>}>
          {phone}
        </Panel>
        <div className="stack">
          {lead ? (
            <Panel title={<>{lead.name} <Pill tone="blue">{lead.visa}</Pill></>}>
              <div className="kv">
                <div className="row sb"><span className="muted">Lead ID</span><span className="mono" style={{ fontSize: 12.5 }}>{lead.id}</span></div>
                <div className="row sb"><span className="muted">Status</span><Pill tone={LEAD_ST[lead.status][1]}>{LEAD_ST[lead.status][0]}</Pill></div>
                <div className="row sb"><span className="muted">State</span><span>{lead.state}</span></div>
                <div className="row sb"><span className="muted">Local time</span><span>{li.t} {li.z}</span></div>
                <div className="row sb"><span className="muted">Consent</span><span className="row gap4"><Pill tone={lead.consent.call ? 'green' : 'red'}>Call</Pill><Pill tone={lead.consent.wa ? 'green' : 'red'}>WA</Pill></span></div>
                <div><div className="k">Notes</div><div className="v" style={{ fontWeight: 500 }}>{lead.notes || '—'}</div></div>
              </div>
              {lead.calls.length > 0 && <>
                <div className="hr" /><div className="sub-h">Previous calls</div>
                {lead.calls.slice(0, 3).map((c, i) => (
                  <div className="li" key={i} style={{ padding: '6px 0' }}><span className="grow" style={{ fontSize: 12.5 }}>{LEAD_ST[c.outcome][0]} · {fmtDur(c.dur)}</span><span className="s">{ago(c.t)}</span></div>
                ))}
              </>}
              <div className="btns" style={{ marginTop: 12 }}>
                <button className="btn xs pri" onClick={() => toast('Document link copied (demo)')}><Icon name="link" style={{ width: 13, height: 13 }} />Generate document link</button>
                <button className="btn xs" onClick={() => toast(`${lead.name} sent to Process (demo)`)}><Icon name="send" style={{ width: 13, height: 13 }} />Send to Process</button>
                {lead.status !== 'dnc' && <button className="btn xs" onClick={() => toast('Message composer opens here (demo)')}><Icon name="sms" style={{ width: 13, height: 13 }} />Message</button>}
              </div>
            </Panel>
          ) : <Panel title="Lead"><Empty title="No lead selected">Pick one from the queue.</Empty></Panel>}
          <Panel title="Recent calls">
            {recent.length ? recent.map((c, i) => (
              <button key={i} className="li" style={{ width: '100%', textAlign: 'left' }} onClick={() => pick(c.lead)}>
                <div className="grow"><div className="b" style={{ fontSize: 12.5 }}>{c.lead.name}</div>
                  <div className="s">{LEAD_ST[c.outcome][0]} · {fmtDur(c.dur)} · {ago(c.t)}</div></div>
                <Icon name="phone" style={{ color: 'var(--muted)' }} />
              </button>
            )) : <Empty title="No calls yet" />}
          </Panel>
        </div>
      </div>
      {warn && (
        <Modal title="Outside calling hours" submit="Call anyway" danger onClose={() => setWarn(null)} onSubmit={() => { setWarn(null); start(true) }}>
          <div className="note warn"><Icon name="clock" /><div>It’s <b>{warn.t} {warn.z}</b> for {lead ? lead.name : 'this number'}. Calls are allowed between 8 AM and 9 PM in the client’s time zone.</div></div>
          <div className="fg2" style={{ fontSize: 13 }}>Only call now if the client asked you to. This call will be flagged in the audit log.</div>
        </Modal>
      )}
    </>
  )
}
