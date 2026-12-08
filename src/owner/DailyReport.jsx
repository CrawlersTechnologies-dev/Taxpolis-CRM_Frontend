import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable } from '../parts'
import { Empty, Icon, Note, Panel, toast } from '../ui'

// Daily report: the morning summary, built from live numbers. "Send now" emails it to you.
export default function DailyReport({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { apiGet('/api/owner/daily').then(setD, setError) }, [])

  const send = async () => {
    setBusy(true)
    try { const r = await apiPost('/api/owner/daily/send', {}); toast('Daily report emailed to ' + r.sent_to, 'send') } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) }
  }
  const actions = <button className="btn pri" disabled={busy} onClick={send}><Icon name="send" />Email me now</button>
  if (error) return <>{head()}<Empty title="Couldn’t load the daily report">{error.message}</Empty></>
  if (!d) return <>{head(actions)}<div className="skel" style={{ height: 300 }} /></>
  const E = d.exceptions

  return (
    <>
      {head(actions)}
      <Note>This goes to your own email only. Sending to WhatsApp, and a 7:00 AM schedule, come when WhatsApp is connected.</Note>
      <div className="grid g12">
        <Panel title="Preview">
          <div style={{ background: 'var(--surface)', borderRadius: 12, padding: 12 }}>
            <div className="bub them" style={{ maxWidth: '100%', background: 'var(--bg)', lineHeight: 1.65 }}>
              <b>Taxpolis daily summary · {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</b><br />
              {d.lines.map(l => <span key={l}>{l}<br /></span>)}<br />
              <b>Exceptions ({E.length})</b><br />
              {E.length ? E.slice(0, 6).map((e, i) => <span key={i}>• {e[1]}<br /></span>) : 'None'}
            </div>
          </div>
        </Panel>
        <DataTable title="Exception alerts" rows={E.map((e, i) => ({ id: i, e }))} empty="No exceptions" cols={[
          { h: 'Alert', cell: ({ e }) => <span className="nm">{e[1]}</span> },
          { h: 'Detail', cell: ({ e }) => <span className="muted">{e[2]}</span> },
          { h: '', cell: ({ e }) => <button className="btn xs soft" onClick={() => onGo(e[3])}>Open</button> },
        ]} />
      </div>
    </>
  )
}
