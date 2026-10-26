import { useState } from 'react'
import { useDemo } from '../demo/store'
import { staffName } from '../demo/cases'
import { Kpis } from '../demo/parts'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'
import { fdt, usePortal } from './shared'

const CATEGORIES = ['Refund status', 'IRS notice', 'Document issue', 'Billing', 'Other']

// Help & requests (client portal, demo data): raise a ticket and see every reply.
export default function HelpRequests({ head, me }) {
  const p = usePortal(me)
  const [tickets, setTickets] = useDemo('tickets')
  const [dialog, setDialog] = useState(null)
  const { k } = p
  const mine = tickets.filter(t => t.clientId === k.id).sort((a, b) => b.created - a.created)
  const status = t => (t.status === 'closed' ? <Pill tone="green">Resolved</Pill> : t.msgs.some(m => m.from === 'agent') ? <Pill tone="blue">Support replied</Pill> : <Pill tone="amber">Open</Pill>)
  const cur = dialog?.view && tickets.find(t => t.id === dialog.view)
  const newBtn = <button className="btn pri" onClick={() => setDialog({ create: true })}><Icon name="plus" />Raise a ticket</button>

  return (
    <>
      {p.bar}
      {head()}
      <Kpis items={[{ l: 'Open', v: mine.filter(t => t.status !== 'closed').length }, { l: 'Resolved', v: mine.filter(t => t.status === 'closed').length }, { l: 'Replies within', v: '1 day', d: 'business days' }]} />
      <Panel title="Your tickets">
        {mine.length ? <>
          <div style={{ margin: '-4px 0 12px' }}>{newBtn}</div>
          {mine.map(t => {
            const last = t.msgs.slice().reverse().find(m => m.from === 'agent')
            return (
              <div key={t.id} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '12px 14px', marginBottom: 10, cursor: 'pointer' }} onClick={() => setDialog({ view: t.id })}>
                <div className="row sb"><span><b style={{ fontSize: 13.5 }}>{t.category}</b> <span className="mono muted" style={{ fontSize: 11.5 }}>{t.id}</span></span>{status(t)}</div>
                <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>Raised {fdt(t.created)}</div>
                <div style={{ fontSize: 13, marginTop: 6 }}>{(t.msgs.find(m => m.from === 'client') || {}).text || t.subject}</div>
                {last && <div className="muted" style={{ fontSize: 12.5, marginTop: 6 }}><b>Taxpolis:</b> {last.text}</div>}
              </div>
            )
          })}
        </> : <Empty title="No tickets yet" action={newBtn}>Problem with documents, payment, your refund or an IRS letter? Raise a ticket and our support team will contact you.</Empty>}
      </Panel>
      {dialog?.create && (
        <Modal title="Raise a ticket" submit="Send to support" onClose={() => setDialog(null)} onSubmit={v => {
          if (v.msg.trim().length < 10) return 'Tell us a bit more (at least a sentence).'
          const id = 'TK-' + (1001 + tickets.length)
          setTickets(l => [{ id, subject: `${v.cat} · ${v.msg.trim().slice(0, 40)}`, client: k.clientName, clientId: k.id, channel: 'Portal', category: v.cat, priority: v.cat === 'IRS notice' ? 'High' : 'Normal', created: Date.now(),
            firstResp: null, owner: 's1', status: 'open', csat: null, raisedBy: { k: 'client', l: 'Client · Portal' }, msgs: [{ from: 'client', text: v.msg.trim(), t: Date.now() }] }, ...l])
          toast('Ticket ' + id + ' raised · we’ll reply within 1 business day', 'send')
        }}>
          <Field label="What is it about?"><select className="inp" name="cat">{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Message"><textarea className="inp" name="msg" style={{ minHeight: 110 }} placeholder="Describe what you need. Never include your SSN." /></Field>
        </Modal>
      )}
      {cur && (
        <Modal title={`${cur.category} · ${cur.id}`} wide submit={cur.status === 'closed' ? null : 'Send reply'} onClose={() => setDialog(null)} onSubmit={v => {
          if (!v.r.trim()) return 'Write a reply first.'
          setTickets(l => l.map(t => (t.id === cur.id ? { ...t, msgs: [...t.msgs, { from: 'client', text: v.r.trim(), t: Date.now() }] } : t)))
          toast('Reply sent')
        }}>
          <div className="chat">
            {cur.msgs.map((m, i) => <div key={i} className={'bub ' + (m.from === 'agent' ? 'them' : m.from === 'sys' ? 'sys' : 'me')}>{m.from !== 'sys' && <b>{m.from === 'agent' ? staffName(m.by) + ' · Taxpolis' : 'You'}</b>}{m.from !== 'sys' && <br />}{m.text}<small>{fdt(m.t)}</small></div>)}
          </div>
          {cur.status === 'closed' ? <div className="tk-res"><b>Resolved</b> · our support team has closed this request.</div>
            : <Field label="Reply"><textarea className="inp" name="r" placeholder="Write a reply…" /></Field>}
        </Modal>
      )}
    </>
  )
}
