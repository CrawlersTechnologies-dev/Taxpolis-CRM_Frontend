import { useCallback, useEffect, useState } from 'react'
import { apiDelete, apiGet, apiPost } from '../api'
import { Field, Icon, Note, Panel, toast } from '../ui'

// Book a CPA call: pick the client, the CPA and a Thursday slot (Central time, with the same moment in India). Saved for real;
// the CPA is told and the client gets an email invite. The booking form shows only when `open` (bookings are rare);
// the upcoming calls always show, in a panel of their own.
export default function CpaCalls({ open = true, onClose, onBooked }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])
  const [client, setClient] = useState(null)
  const [cpa, setCpa] = useState('')
  const [slot, setSlot] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => apiGet('/api/support/calls').then(r => { setD(r); setCpa(c => c || String(r.cpas?.[0]?.id || '')) }, setError), [])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (client || q.trim().length < 2) { setFound([]); return undefined }
    const t = setTimeout(() => apiGet('/api/cases?q=' + encodeURIComponent(q.trim())).then(r => setFound((r.results || []).slice(0, 8)), () => setFound([])), 250)
    return () => clearTimeout(t)
  }, [q, client])
  if (error) return <Panel title="Upcoming CPA calls"><div className="muted" style={{ fontSize: 13 }}>{error.message}</div></Panel>
  if (!d) return <Panel title="Upcoming CPA calls"><div className="skel" style={{ height: 120 }} /></Panel>

  const book = async () => {
    if (!client) return toast('Choose the client', 'alert')
    if (!slot) return toast('Pick a slot', 'alert')
    setBusy(true)
    try {
      const r = await apiPost('/api/support/calls', { case: client.id, cpa: +cpa, slot })
      toast(r.invite_sent ? 'Booked · the CPA is told and the client has an email invite' : 'Booked · the CPA is told (the client email could not be sent)')
      setSlot(''); setClient(null); setQ(''); load(); onBooked?.()
    } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) }
  }
  const cancel = async c => { try { await apiDelete('/api/support/calls/' + c.id); toast('Booking cancelled'); load() } catch (e) { toast(e.message, 'alert') } }
  const picked = d.days?.flatMap(x => x.times).find(t => t.at === slot)

  const upcoming = (
    <Panel title="Upcoming CPA calls" right={<span className="muted num">{d.upcoming.length}</span>}>
      {d.upcoming.length ? d.upcoming.map(c => (
        <div className="li" key={c.id} style={{ padding: '6px 0', display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <span className="grow">{c.client} · {c.ct} <span className="muted">({c.ist})</span><div className="muted" style={{ fontSize: 11.5 }}>with {c.cpa}{c.by ? ' · booked by ' + c.by : ''}</div></span>
          {d.can_book && <button className="btn xs ghost" onClick={() => cancel(c)}>Cancel</button>}
        </div>
      )) : <div className="muted" style={{ fontSize: 13 }}>No calls booked yet.</div>}
    </Panel>
  )

  return (
    <div className="stack">
      {open && d.can_book && (
        <Panel title="Book a CPA call" right={onClose && <button className="btn xs ghost" aria-label="Close booking" onClick={onClose}><Icon name="x" /></button>}>
          <Field label="Client">
            {client ? <div className="row sb"><b>{client.clientName} <span className="mono muted" style={{ fontSize: 12 }}>{client.fileNo || client.id}</span></b><a className="lnk" onClick={() => { setClient(null); setQ('') }}>Change</a></div> : (
              <>
                <input className="inp" value={q} onChange={e => setQ(e.target.value)} placeholder="Type a client name, file number or email" />
                {found.map(c => <div key={c.id} style={{ padding: '6px 2px', cursor: 'pointer' }} onClick={() => setClient(c)}>{c.clientName} <span className="mono muted" style={{ fontSize: 12 }}>{c.fileNo || c.id}</span></div>)}
              </>
            )}
          </Field>
          <Field label="CPA"><select className="inp" value={cpa} onChange={e => setCpa(e.target.value)}>{d.cpas.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          {d.days.map(day => (
            <div key={day.date} style={{ marginTop: 10 }}>
              <div className="sub-h">{day.label} (Central time)</div>
              <div className="btns">{day.times.map(t => {
                const full = t.taken.includes(+cpa)
                return <button key={t.at} className={'slot' + (slot === t.at ? ' on' : '')} disabled={full} title={full ? 'This CPA is already booked' : ''} onClick={() => setSlot(t.at)}>{t.ct}{full ? ' · full' : ''}</button>
              })}</div>
            </div>
          ))}
          {picked && <div style={{ marginTop: 12 }}><Note icon="clock">Same slot in India: <b>{picked.ist}</b> · 30 minutes</Note></div>}
          <button className="btn pri" style={{ width: '100%', justifyContent: 'center', marginTop: 14 }} disabled={busy} onClick={book}><Icon name="cal" />Confirm booking</button>
          <div className="muted" style={{ fontSize: 12, marginTop: 8, textAlign: 'center' }}>The CPA is told and the client gets an email invite.</div>
        </Panel>
      )}
      {upcoming}
    </div>
  )
}
