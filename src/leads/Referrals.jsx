import { useState } from 'react'
import { useDemo } from '../demo/store'
import { AGENTS, CASE_ST, LEAD_ST, PAID_STATUSES, agentName, myAgentId } from '../demo/people'
import { DataTable, Kpis } from '../demo/parts'
import { Field, Icon, Modal, Pill, toast } from '../ui'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const REWARD = '$50'
const CHANNELS = [['WhatsApp', 'WhatsApp'], ['Email', 'Email'], ['SMS', 'SMS']]
const SIGNUPS = ['Kavya Hegde', 'Rohan Shetty', 'Sameer Patil', 'Nisha Kulkarni', 'Arvind Desai', 'Pooja Joshi', 'Tarun Hegde', 'Divya Shetty']

const agentCode = id => AGENTS.find(a => a.id === id)?.code || ''
const linkFor = (c, agent) => `https://taxpolis.com/r/${c.refCode}?a=${agentCode(agent)}`

// Referrals (demo data): agents ask paid clients to refer friends; every signup is credited to the asking agent.
export default function Referrals({ head, me }) {
  const [leads, setLeads] = useDemo('leads')
  const [cases] = useDemo('cases')
  const [asks, setAsks] = useDemo('refAsks')
  const [asking, setAsking] = useState(null)
  const u = me.role === 'caller' ? myAgentId(me) : null // null = every agent

  const caseOf = id => cases.find(k => k.id === id)
  const referrer = l => caseOf(l.referredBy)
  const agentOfLead = l => l.refAgent || referrer(l)?.agent
  const stats = a => {
    const A = asks.filter(x => !a || x.agent === a)
    const L = leads.filter(l => l.referredBy && (!a || agentOfLead(l) === a))
    const conv = L.filter(l => { const k = cases.find(c => c.leadId === l.id); return k && PAID_STATUSES.includes(k.status) })
    return { asks: A.length, opens: A.reduce((s, x) => s + (x.opens || 0), 0), leads: L.length, conv: conv.length, L }
  }
  const S = stats(u)
  const clients = cases.filter(k => (!u || k.agent === u) && PAID_STATUSES.includes(k.status))
  const lastAsk = id => asks.filter(a => a.caseId === id && (!u || a.agent === u)).sort((a, b) => b.t - a.t)[0]
  const board = AGENTS.map(a => ({ a, ...stats(a.id) })).sort((x, y) => y.leads - x.leads || y.asks - x.asks)

  function simulate(ask) {
    const k = caseOf(ask.caseId)
    const name = SIGNUPS[Math.floor(Math.random() * SIGNUPS.length)]
    const n = leads.length + 1001
    setLeads(list => [{
      id: 'L-' + n, name, phone: '4085550' + String(n).slice(-3), state: k.state, visa: 'H1B', status: 'new', owner: ask.agent, created: Date.now(),
      consent: { call: true, wa: true }, notes: `Signed up with ${k.clientName}’s referral link (${agentCode(ask.agent)}).`, calls: [], callbackAt: null,
      caseId: null, referredBy: k.id, refAgent: ask.agent,
    }, ...list])
    setAsks(list => list.map(a => (a.id === ask.id ? { ...a, opens: (a.opens || 0) + 1 } : a)))
    toast(`${name} signed up · credited to ${agentName(ask.agent)}`, 'plus')
  }

  const askAgent = u || myAgentId(me)
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Referral links sent', v: S.asks }, { l: 'Link opens', v: S.opens }, { l: 'Friends signed up', v: S.leads }, { l: 'Became clients', v: S.conv, d: 'paid and filing' }]} />
      <div className="grid g21">
        <div className="stack">
          <DataTable dense title={u ? 'My clients' : 'Clients to ask'} rows={clients} empty="No clients yet" cols={[
            { h: 'Client', cell: k => <><span className="nm">{k.clientName}</span><div className="muted mono" style={{ fontSize: 11 }}>{k.refCode}</div></> },
            { h: 'Case', cell: k => <Pill tone={CASE_ST[k.status][1]} dot={k.status !== 'closed'}>{CASE_ST[k.status][0]}</Pill> },
            { h: 'Last asked', cell: k => { const a = lastAsk(k.id); return a ? <>{fdate(a.t)} · {a.ch}{a.opens > 0 && <div className="muted" style={{ fontSize: 11 }}>opened {a.opens}×</div>}</> : <span className="muted">Not asked</span> } },
            { h: 'Signed up via link', cell: k => { const n = leads.filter(l => l.referredBy === k.id && (!u || agentOfLead(l) === u)).length; return n ? <b>{n}</b> : <span className="muted">0</span> } },
            { h: '', r: true, cell: k => {
              const a = lastAsk(k.id)
              return (
                <span className="btns" style={{ justifyContent: 'flex-end' }}>
                  {a && <button className="btn xs ghost" title="Demo: a friend signs up with this link" onClick={() => simulate(a)}>Simulate signup</button>}
                  <button className={'btn xs' + (a ? '' : ' pri')} onClick={() => setAsking(k)}><Icon name="send" style={{ width: 13, height: 13 }} />{a ? 'Ask again' : 'Ask for referrals'}</button>
                </span>
              )
            } },
          ]} />
          <DataTable dense title="Referred leads" empty="No referrals yet" rows={S.L.slice().sort((a, b) => b.created - a.created)} cols={[
            { h: 'Lead', cell: l => <><span className="nm">{l.name}</span><div className="muted mono" style={{ fontSize: 11 }}>{l.id} · {fdate(l.created)}</div></> },
            { h: 'Referred by', cell: l => referrer(l)?.clientName },
            { h: 'Agent', cell: l => agentName(agentOfLead(l)) },
            { h: 'Status', cell: l => { const k = cases.find(c => c.leadId === l.id); return k ? <Pill tone={CASE_ST[k.status][1]}>{CASE_ST[k.status][0]}</Pill> : <Pill tone={LEAD_ST[l.status][1]}>{LEAD_ST[l.status][0]}</Pill> } },
          ]} />
        </div>
        <div className="stack">
          <DataTable dense title="Agent leaderboard" sub="Each agent has a code in the referral link, so every signup is credited to the right agent." rows={board.map(b => ({ ...b, id: b.a.id }))} cols={[
            { h: 'Agent', cell: b => <><span className="nm">{b.a.name}</span>{b.a.id === u && <> <Pill tone="blue">You</Pill></>}<div className="mono muted" style={{ fontSize: 11 }}>{b.a.code}</div></> },
            { h: 'Sent', cell: b => <span className="num">{b.asks}</span> },
            { h: 'Signups', cell: b => <b className="num">{b.leads}</b> },
            { h: 'Won', cell: b => <span className="num">{b.conv}</span> },
          ]} />
        </div>
      </div>
      {asking && <AskModal client={asking} agent={askAgent} onClose={() => setAsking(null)}
        onSend={ch => { setAsks(list => [{ id: 'RA-' + Date.now(), caseId: asking.id, agent: askAgent, t: Date.now(), ch, opens: 0 }, ...list]); toast(`Referral link sent to ${asking.clientName.split(' ')[0]}`, 'send') }} />}
    </>
  )
}

function AskModal({ client, agent, onClose, onSend }) {
  const link = linkFor(client, agent)
  const first = client.clientName.split(' ')[0]
  const message = `Hi ${first}, thank you for filing with Taxpolis! If your friends or colleagues need help with their US taxes, share your personal link below. You earn ${REWARD} for every friend who files with us.\n\n${link}`
  return (
    <Modal title={`Ask ${client.clientName} for referrals`} submit="Send" onClose={onClose} onSubmit={v => { if (!v.ch) return 'Choose how to send it.'; onSend(v.ch) }}>
      <Field label="Send by">
        <div className="chips">{CHANNELS.map(([v, t]) => <label key={v} className="chip"><input type="radio" name="ch" value={v} defaultChecked={v === 'WhatsApp'} style={{ marginRight: 6 }} />{t}</label>)}</div>
      </Field>
      <Field label="Message"><textarea className="inp" name="b" style={{ minHeight: 150 }} defaultValue={message} /></Field>
      <div className="row sb">
        <span className="muted mono" style={{ fontSize: 11.5 }}>{link}</span>
        <button type="button" className="btn xs ghost" onClick={() => navigator.clipboard?.writeText(link).then(() => toast('Referral link copied'))}><Icon name="link" />Copy link</button>
      </div>
      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>Anyone who signs up with this link is recorded as referred by {client.clientName} through you ({agentCode(agent)}) and assigned to you.</div>
    </Modal>
  )
}
