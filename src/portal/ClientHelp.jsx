import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Kpis } from '../parts'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const STATUS = { open: <Pill tone="amber">Open</Pill>, replied: <Pill tone="blue">Support replied</Pill>, resolved: <Pill tone="green">Resolved</Pill> }

// Help & requests (client portal): raise a request and see every reply. A client only ever sees their own.
export default function ClientHelp({ head, openNew }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(openNew ? { create: true } : null)
  const load = useCallback(() => apiGet('/api/portal/tickets').then(setD, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load your requests">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const cur = dialog?.view && d.tickets.find(t => t.id === dialog.view)
  const newBtn = <button className="btn pri" onClick={() => setDialog({ create: true })}><Icon name="plus" />Raise a request</button>

  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Open', v: d.tickets.filter(t => t.status !== 'resolved').length }, { l: 'Resolved', v: d.tickets.filter(t => t.status === 'resolved').length }, { l: 'Replies within', v: '1 day', d: 'business days' }]} />
      <Panel title="Your requests">
        {d.tickets.length ? <>
          <div style={{ margin: '-4px 0 12px' }}>{newBtn}</div>
          {d.tickets.map(t => {
            const last = t.messages.slice().reverse().find(m => m.from === 'taxpolis')
            return (
              <div key={t.id} style={{ border: '1px solid var(--line)', borderRadius: 12, padding: '12px 14px', marginBottom: 10, cursor: 'pointer' }} onClick={() => setDialog({ view: t.id })}>
                <div className="row sb"><span><b style={{ fontSize: 13.5 }}>{t.category}</b> <span className="mono muted" style={{ fontSize: 11.5 }}>{t.id}</span></span>{STATUS[t.status]}</div>
                <div className="muted" style={{ fontSize: 12.5, marginTop: 3 }}>Raised {fdt(t.created_at)}{t.resolution && ' · resolved ' + fdt(t.resolution.at)}</div>
                <div style={{ fontSize: 13, marginTop: 6 }}>{(t.messages.find(m => m.from === 'you') || {}).text || t.subject}</div>
                {t.resolution ? <div className="tk-res"><b>Resolution:</b> {t.resolution.note}</div>
                  : last && <div className="muted" style={{ fontSize: 12.5, marginTop: 6 }}><b>Taxpolis:</b> {last.text}</div>}
              </div>
            )
          })}
        </> : <Empty title="No requests yet" action={newBtn}>Problem with documents, payment, your refund or an IRS letter? Raise a request and our support team will contact you.</Empty>}
      </Panel>
      {dialog?.create && (
        <Modal title="Raise a request" submit="Send to support" onClose={() => setDialog(null)} onSubmit={async v => {
          if (v.msg.trim().length < 10) return 'Tell us a bit more (at least a sentence).'
          const t = await apiPost('/api/portal/tickets', { category: v.cat, message: v.msg.trim() })
          toast('Request ' + t.id + ' sent · we’ll reply within 1 business day', 'send')
          load()
        }}>
          <Field label="What is it about?"><select className="inp" name="cat">{d.categories.map(c => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Message"><textarea className="inp" name="msg" style={{ minHeight: 110 }} defaultValue={dialog.text || ''} placeholder="Describe what you need. Never include your SSN or account numbers." /></Field>
        </Modal>
      )}
      {cur && (
        <Modal title={`${cur.category} · ${cur.id}`} wide submit={cur.status === 'resolved' ? null : 'Send reply'} onClose={() => setDialog(null)} onSubmit={async v => {
          if (v.r.trim().length < 10) return 'Write a little more (at least a sentence).'
          await apiPost(`/api/portal/tickets/${cur.id}/reply`, { text: v.r.trim() })
          toast('Reply sent')
          load()
        }}>
          <div className="chat">
            {cur.messages.map((m, i) => <div key={i} className={'bub ' + (m.from === 'taxpolis' ? 'them' : 'me')}><b>{m.from === 'taxpolis' ? (m.by || 'Support') + ' · Taxpolis' : 'You'}</b><br />{m.text}<small>{fdt(m.at)}</small></div>)}
          </div>
          {cur.status === 'resolved' ? <div className="tk-res"><b>Resolved{cur.resolution ? ' ' + fdt(cur.resolution.at) : ''}</b> · {cur.resolution ? cur.resolution.note : 'our support team has closed this request.'}</div>
            : <Field label="Reply"><textarea className="inp" name="r" placeholder="Write a reply…" /></Field>}
        </Modal>
      )}
    </>
  )
}
