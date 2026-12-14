import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Empty, Field, Modal, Panel, Pill, toast } from '../ui'

const REFUND = { refund: 'Refund', due_f: 'Federal balance due', due_s: 'State balance due', due_b: 'Federal and state balance due', nil: 'No refund or balance', due: 'Balance due' }
const fD = t => (t ? new Date(t).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : '')

// Previous years (client portal): returns filed with Taxpolis in earlier years and the documents sent each year.
export default function PreviousYears({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [pick, setPick] = useState(null)
  const [ask, setAsk] = useState(false)
  useEffect(() => { apiGet('/api/portal/previous').then(setD, setError) }, [])
  if (error) return <>{head()}<Empty title="Couldn’t load your previous years">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>
  const sel = d.years.find(y => y.file_no === pick) || d.years[0]

  const askModal = ask && (
    <Modal title="Ask for an older year" submit="Send request" onClose={() => setAsk(false)} onSubmit={async v => {
      await apiPost('/api/portal/previous/ask', { year: v.y, what: v.w })
      toast('Request sent · our team will share it', 'send')
    }}>
      <Field label="Tax year"><select className="inp" name="y">{d.older.map(y => <option key={y}>{y}</option>)}</select></Field>
      <Field label="What do you need?"><select className="inp" name="w">{d.what.map(w => <option key={w}>{w}</option>)}</select></Field>
      <div className="muted" style={{ fontSize: 12.5 }}>We keep copies for 7 years. This goes to our support team as a help request.</div>
    </Modal>
  )
  if (!d.years.length) {
    return (
      <>
        {head()}
        <Panel><Empty title="No previous years yet" action={<button className="btn" onClick={() => setAsk(true)}>Ask for an older year</button>}>This is your first year with Taxpolis. Your filed return and documents will show here after filing.</Empty></Panel>
        {askModal}
      </>
    )
  }
  return (
    <>
      {head()}
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title={`Tax year ${sel.year}`} right={<Pill tone="green">Filed</Pill>}>
            <div className="kv">
              <div className="row sb"><span className="muted">File number</span><span className="mono fno">{sel.file_no}</span></div>
              <div className="row sb"><span className="muted">Return</span><span>{sel.return_type}</span></div>
              {sel.filed && <div className="row sb"><span className="muted">Filed</span><span>{fD(sel.filed)}</span></div>}
              {sel.refund && <div className="row sb"><span className="muted">Result</span><span>{REFUND[sel.refund] || sel.refund}</span></div>}
            </div>
            <div className="sub-h" style={{ marginTop: 12 }}>Documents you sent</div>
            {sel.docs.length ? sel.docs.map(n => <div key={n} className="row" style={{ padding: '4px 0', fontSize: 13 }}>{n}</div>) : <div className="muted" style={{ fontSize: 12.5 }}>{sel.source === 'archive' ? 'This year was filed before the new system. Ask us for the documents and our team will share them.' : 'No documents were sent.'}</div>}
          </Panel>
        </div>
        <div className="stack">
          <Panel title="All years">
            {d.years.map(y => (
              <div key={y.file_no} className="row sb" style={{ padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 13, cursor: 'pointer' }} onClick={() => setPick(y.file_no)}>
                <span><b>{y.year}</b> · <span className="mono fno" style={{ fontSize: 12 }}>{y.file_no}</span><div className="muted" style={{ fontSize: 12 }}>{y.filed ? 'Filed ' + fD(y.filed) : 'Filed'}</div></span>
                {y.file_no === sel.file_no && <Pill tone="blue">Showing</Pill>}
              </div>
            ))}
          </Panel>
          <Panel title="Need an older year?">
            <div className="fg2" style={{ fontSize: 13 }}>We keep copies for 7 years. Ask us and our team will share it.</div>
            <button className="btn" style={{ marginTop: 10 }} onClick={() => setAsk(true)}>Ask for an older year</button>
          </Panel>
        </div>
      </div>
      {askModal}
    </>
  )
}
