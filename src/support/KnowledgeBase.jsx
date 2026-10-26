import { useState } from 'react'
import { useDemo } from '../demo/store'
import { Empty, Field, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

const SLOTS = [['9:00 AM CT', '7:30 PM IST'], ['10:30 AM CT', '9:00 PM IST'], ['12:00 PM CT', '10:30 PM IST'], ['2:00 PM CT', '12:30 AM IST']]

// Knowledge base and booking (Support): searchable answers in English and Hindi, and CPA call booking.
export default function KnowledgeBase({ head }) {
  const [kb, setKb] = useDemo('kb')
  const [cases] = useDemo('cases')
  const [bookings, setBookings] = useDemo('bookings')
  const [q, setQ] = useState('')
  const [slot, setSlot] = useState(1)
  const [client, setClient] = useState(cases[0]?.id)
  const [adding, setAdding] = useState(false)
  const shown = kb.filter(x => !q || (x.t + ' ' + x.body).toLowerCase().includes(q.toLowerCase()))

  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Add article</button>)}
      <div className="grid g21">
        <div className="stack">
          <div className="search-in" style={{ maxWidth: 'none' }}><Icon name="search" />
            <input placeholder="Search articles" aria-label="Search articles" value={q} onChange={e => setQ(e.target.value)} /></div>
          {shown.length ? shown.map(x => (
            <Panel key={x.t} title={x.t}>
              <div className="fg2" style={{ fontSize: 13 }}>{x.body}</div>
              <div className="row" style={{ marginTop: 10 }}>
                {x.lang.split(', ').map(l => <Pill key={l} tone={l === 'HI' ? 'violet' : 'blue'}>{l}</Pill>)}
                <span className="muted" style={{ fontSize: 12 }}>used {x.u}×</span>
              </div>
            </Panel>
          )) : <Empty title="No articles match" />}
        </div>
        <Panel title="Book a CPA call">
          <Field label="Client"><select className="inp" value={client} onChange={e => setClient(e.target.value)}>{cases.map(c => <option key={c.id} value={c.id}>{c.clientName}</option>)}</select></Field>
          <div className="sub-h" style={{ marginTop: 12 }}>Thu slot (Central time)</div>
          <div className="btns">{SLOTS.map((s, i) => <button key={s[0]} className={'slot' + (i === slot ? ' on' : '')} onClick={() => setSlot(i)}>{s[0]}</button>)}</div>
          <div style={{ marginTop: 12 }}><Note icon="clock">Same slot in India: <b>{SLOTS[slot][1]}</b></Note></div>
          <div style={{ marginTop: 12 }}>
            <button className="btn pri" onClick={() => {
              const c = cases.find(x => x.id === client)
              setBookings(b => [{ client: c.clientName, slot: SLOTS[slot][0], t: Date.now() }, ...b])
              toast('Booked · invites sent in both time zones')
            }}>Confirm booking</button>
          </div>
          {bookings.length > 0 && <><div className="hr" /><div className="sub-h">Booked this session</div>
            {bookings.map((b, i) => <div className="li" key={i} style={{ padding: '6px 0' }}><span className="grow">{b.client} · Thu {b.slot}</span></div>)}</>}
        </Panel>
      </div>
      {adding && (
        <Modal title="Add article" submit="Add article" onClose={() => setAdding(false)} onSubmit={v => {
          if (!v.t.trim() || !v.body.trim()) return 'Add a title and the answer.'
          setKb(list => [{ t: v.t.trim(), body: v.body.trim(), lang: v.hi ? 'EN, HI' : 'EN', u: 0 }, ...list])
          toast('Article added')
        }}>
          <Field label="Title *"><input className="inp" name="t" /></Field>
          <Field label="Answer *"><textarea className="inp" name="body" style={{ minHeight: 120 }} /></Field>
          <label className="cb"><input type="checkbox" className="chk" name="hi" /> Also available in Hindi</label>
        </Modal>
      )}
    </>
  )
}
