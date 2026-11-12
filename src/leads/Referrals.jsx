import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import ReferredLead from './ReferredLead.jsx'
import { Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Panel, ago, toast } from '../ui'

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
  return (
    <>
      {head(canAdd && <button className="btn" onClick={() => setAdding(true)}><Icon name="plus" />Add referred friend</button>)}
      {adding && <ReferredLead onClose={() => setAdding(false)} onAdded={() => { setAdding(false); load() }} />}
      {asking && <AskAgain client={asking} onClose={() => setAsking(null)} onAsked={() => { setAsking(null); load() }} />}
      <Kpis items={[{ l: 'Clients you can ask', v: d.kpis.clients }, { l: 'Friends referred', v: d.kpis.friends }, { l: 'Became paying clients', v: d.kpis.won }]} />
      <div className="grid g21" style={{ alignItems: 'start' }}>
        <Panel flush title="Clients">
          {d.clients.length ? (
            <div className="tw"><table className="t dense">
              <thead><tr><th>Client</th><th>Case</th><th>Last asked</th><th className="r">Friends</th><th className="r">Won</th><th className="r" /></tr></thead>
              <tbody>{d.clients.map(c => (
                <tr key={c.case_id}>
                  <td><a className="lnk" onClick={() => onGo('case/' + c.case_id)}>{c.name}</a><div className="muted mono" style={{ fontSize: 11 }}>{c.code}</div></td>
                  <td>{c.status}</td>
                  <td>{c.last_asked ? <>{ago(c.last_asked.at)}<div className="muted" style={{ fontSize: 11 }}>{c.last_asked.channel}</div></> : <span className="muted">Not asked yet</span>}</td>
                  <td className="r num">{c.friends}</td><td className="r num">{c.won}</td>
                  <td className="r"><span className="btns" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}><button className="btn xs" onClick={() => copy(c)}><Icon name="link" />Copy link</button><button className="btn xs soft" onClick={() => setAsking(c)}>Ask again</button></span></td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : <Empty title="No clients yet">Clients appear here once their file is past the document stage.</Empty>}
        </Panel>
        <Panel flush title="Friends referred">
          {d.friends.length ? d.friends.map(f => (
            <div key={f.lead_id} className="row sb" style={{ padding: '8px 14px', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
              <span><a className="lnk" onClick={() => onGo('lead/' + f.lead_id)}>{f.name}</a><div className="muted" style={{ fontSize: 11.5 }}>by {f.by} · {ago(f.at)}</div></span>
              <span className="muted" style={{ fontSize: 12 }}>{f.status}</span>
            </div>
          )) : <Empty title="No referrals yet">Share a client’s link and friends who sign up appear here.</Empty>}
        </Panel>
      </div>
      <div className="grid g21" style={{ alignItems: 'start', marginTop: 16 }}>
        <div className="stack">
          <Panel flush title="Friends I added">
            {d.added.length ? d.added.map(f => (
              <div key={f.lead_id} className="row sb" style={{ padding: '8px 14px', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
                <span><a className="lnk" onClick={() => onGo('lead/' + f.lead_id)}>{f.name}</a><div className="muted" style={{ fontSize: 11.5 }}>referred by {f.by}{f.via ? ' · ' + f.via : ''} · {ago(f.at)}</div></span>
                <span className="muted" style={{ fontSize: 12 }}>{f.status}</span>
              </div>
            )) : <Empty title="None yet">Friends you add with “Add referred lead” show here.</Empty>}
          </Panel>
          <Panel flush title="Referred leads">
            {d.referred.length ? (
              <div className="tw"><table className="t dense">
                <thead><tr><th>Lead</th><th>Referred by</th><th>Agent</th><th>Status</th></tr></thead>
                <tbody>{d.referred.map(f => <tr key={f.lead_id}><td><a className="lnk" onClick={() => onGo('lead/' + f.lead_id)}>{f.name}</a><div className="muted mono" style={{ fontSize: 11 }}>{f.lead_id} · {ago(f.at)}</div></td><td>{f.by}</td><td>{f.agent || '—'}</td><td>{f.status}</td></tr>)}</tbody>
              </table></div>
            ) : <Empty title="No referred leads yet" />}
          </Panel>
        </div>
        <Panel flush title="Agent leaderboard">
          {d.by_agent.length ? (
            <div className="tw"><table className="t dense">
              <thead><tr><th>Agent</th><th className="r">Friends</th><th className="r">Became clients</th></tr></thead>
              <tbody>{d.by_agent.map(a => <tr key={a.name}><td>{a.name}</td><td className="r num">{a.friends}</td><td className="r num">{a.won}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty title="No referrals yet" />}
        </Panel>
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
