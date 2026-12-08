import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import ReferredLead from './ReferredLead.jsx'
import { Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Panel, Pill, ago, toast } from '../ui'

const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// Referrals: clients to ask for referrals. Each client has a personal link; friends who sign up with it are tracked to the client.
export default function Referrals({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [adding, setAdding] = useState(false) // add a friend a client told us about
  const [asking, setAsking] = useState(null) // the client we are asking again
  const [canAdd, setCanAdd] = useState(false)
  const load = () => apiGet('/api/leads/agent-referrals').then(setD, setError)
  useEffect(() => { load(); apiGet('/api/leads/meta').then(m => setCanAdd(!!m.can?.ref_add), () => {}) }, [])
  if (error) return <>{head()}<Empty title="Referrals aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const copy = c => navigator.clipboard?.writeText(c.link).then(() => toast('Referral link copied'), () => toast('Could not copy', 'alert'))
  const st = { padding: '8px 14px' }
  return (
    <>
      {head(canAdd && <button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Add referred friend</button>)}
      {adding && <ReferredLead onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} />}
      {asking && <AskAgain client={asking} onClose={() => setAsking(null)} onAsked={() => { setAsking(null); load() }} />}
      {(canAdd || d.added.length > 0) && <>
        <Panel flush title="Friends I added" right={canAdd && <button className="btn xs" onClick={() => setAdding(true)}><Icon name="plus" />Add</button>}>
          {d.added.length ? (
            <div className="tw"><table className="t dense">
              <thead><tr><th>Friend</th><th>Mobile</th><th>Referred by</th><th>Received</th><th>Agent</th><th>Status</th><th className="r" /></tr></thead>
              <tbody>{d.added.map(f => (
                <tr key={f.lead_id}>
                  <td><span className="nm">{f.name}</span><div className="mono muted" style={{ fontSize: 11 }}>{f.lead_id}</div></td>
                  <td><span className="mono nocopy">{f.phone || '—'}</span>{f.email && <div className="muted" style={{ fontSize: 11 }}>{f.email}</div>}</td>
                  <td>{f.by}</td>
                  <td>{f.via || '—'}<div className="muted" style={{ fontSize: 11 }}>{ago(f.at)}</div></td>
                  <td>{f.agent || <span className="warn b">Unassigned</span>}</td>
                  <td><Pill tone={f.won ? 'green' : ''}>{f.status}</Pill></td>
                  <td className="r"><button className="btn xs ghost" onClick={() => onGo('lead/' + f.lead_id)}>Open</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <div className="muted" style={{ fontSize: 13, ...st }}>Friends you add with <b>Add referred friend</b> show here.</div>}
        </Panel>
        <div style={{ height: 16 }} />
      </>}
      <Kpis items={[{ l: 'Referral links sent', v: d.kpis.asks }, { l: 'Link opens', v: d.kpis.opens }, { l: 'Friends signed up', v: d.kpis.friends }, { l: 'Became clients', v: d.kpis.won, d: 'paid and filing' }]} />
      <div className="grid g21" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel flush title={d.all ? 'Clients to ask' : 'My clients'}>
            {d.clients.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th>Client</th><th>Case</th><th>Last asked</th><th className="r">Signed up via link</th><th className="r" /></tr></thead>
                <tbody>{d.clients.map(c => (
                  <tr key={c.case_id}>
                    <td><a className="lnk nm" onClick={() => onGo('case/' + c.case_id)}>{c.name}</a><div className="muted mono" style={{ fontSize: 11 }}>{c.code}</div></td>
                    <td><Pill>{c.status}</Pill></td>
                    <td>{c.last_asked ? <>{fdate(c.last_asked.at)} · {c.last_asked.channel}{c.last_asked.opens > 0 && <div className="muted" style={{ fontSize: 11 }}>opened {c.last_asked.opens}×</div>}</> : <span className="muted">Not asked</span>}</td>
                    <td className="r num">{c.friends ? <b>{c.friends}</b> : <span className="muted">0</span>}{c.won > 0 && <div className="muted" style={{ fontSize: 11 }}>{c.won} became client{c.won > 1 ? 's' : ''}</div>}</td>
                    <td className="r"><span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                      <button className="btn xs ghost" onClick={() => copy(c)} title="Copy this client’s referral link"><Icon name="link" />Copy link</button>
                      <button className={'btn xs' + (c.last_asked ? '' : ' pri')} onClick={() => setAsking(c)}><Icon name="send" />{c.last_asked ? 'Ask again' : 'Ask for referrals'}</button>
                    </span></td>
                  </tr>
                ))}</tbody>
              </table></div>
            ) : <Empty title="No clients yet">Clients appear here once they have paid.</Empty>}
          </Panel>
          <Panel flush title="Referred leads">
            {d.referred.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th>Lead</th><th>Referred by</th><th>Agent</th><th>Status</th></tr></thead>
                <tbody>{d.referred.map(f => <tr key={f.lead_id} data-go="1" onClick={() => onGo('lead/' + f.lead_id)}><td><span className="nm">{f.name}</span><div className="muted mono" style={{ fontSize: 11 }}>{f.lead_id} · {fdate(f.at)}</div></td><td>{f.by}</td><td>{f.agent || '—'}</td><td><Pill>{f.status}</Pill></td></tr>)}</tbody>
              </table></div>
            ) : <Empty title="No referrals yet">Send referral links to your clients to get started.</Empty>}
          </Panel>
        </div>
        <div className="stack">
          <Panel flush title="Agent leaderboard" sub="Each referral is credited to the client’s agent, so every signup counts for the agent who asked.">
            {d.by_agent.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th>Agent</th><th className="r">Sent</th><th className="r">Signups</th><th className="r">Won</th></tr></thead>
                <tbody>{d.by_agent.map(a => <tr key={a.id}><td><span className="nm">{a.name}</span>{a.me && <> <Pill tone="blue">You</Pill></>}</td><td className="r num">{a.asks}</td><td className="r num"><b>{a.friends}</b></td><td className="r num">{a.won}</td></tr>)}</tbody>
              </table></div>
            ) : <Empty title="No agents yet" />}
          </Panel>
        </div>
      </div>
    </>
  )
}

// Ask a client to refer friends: the message and their personal link, then the agent says how they asked.
function AskAgain({ client, onClose, onAsked }) {
  const first = client.name.split(' ')[0]
  const message = `Hi ${first}, thank you for filing with Taxpolis. If a friend needs help with their US taxes, share your personal link and you both get a reward: ${client.link}`
  return (
    <Modal title={'Ask ' + client.name + ' to refer friends'} submit="I asked them" onClose={onClose} onSubmit={async v => {
      await apiPost('/api/leads/agent-referrals/ask', { case: client.case_id, channel: v.channel })
      toast('Saved. ' + first + ' was asked by ' + v.channel, 'check')
      onAsked()
    }}>
      <Field label="Message"><textarea className="inp" readOnly style={{ minHeight: 90 }} value={message} /></Field>
      <div className="btns" style={{ marginBottom: 10 }}>
        <button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(message).then(() => toast('Message copied', 'link'), () => toast('Could not copy', 'alert'))}><Icon name="link" />Copy message</button>
      </div>
      <Field label="How did you ask?">
        <select className="inp" name="channel" defaultValue="WhatsApp">{['WhatsApp', 'Email', 'SMS', 'Phone call'].map(c => <option key={c}>{c}</option>)}</select>
      </Field>
      <div className="muted" style={{ fontSize: 12 }}>Send the message yourself, then press “I asked them”. We keep the date so you know when to ask again.</div>
    </Modal>
  )
}
