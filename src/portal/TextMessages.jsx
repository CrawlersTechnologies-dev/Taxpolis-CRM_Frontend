import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Panel, toast } from '../ui'

// Text messages (client portal): the exact wording, a clear tick box, and a way to turn texts off.
// Each choice is saved with the wording shown and the time, as proof of consent.
export default function TextMessages() {
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState(null)
  useEffect(() => { apiGet('/api/portal/texts').then(setD, () => setD({ people: [], wording: '' })) }, [])
  if (!d || d.people.length === 0) return null

  const change = async (p, agree) => {
    setBusy(p.lead_id)
    try { setD(await apiPost('/api/portal/texts', { lead_id: p.lead_id, agree })); toast(agree ? 'Text messages are on.' : 'Text messages are off.') } catch (e) { toast(e.message, 'alert') }
    setBusy(null)
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <Panel title="Text messages">
        {d.people.map(p => (
          <div key={p.lead_id} style={{ padding: '6px 0' }}>
            <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
              <input type="checkbox" checked={p.on} disabled={busy === p.lead_id} onChange={e => change(p, e.target.checked)} style={{ marginTop: 4 }} aria-label={`Text messages for ${p.name}`} />
              <span>
                <b>{d.people.length > 1 ? p.name + ': ' : ''}Send me text messages{p.last4 ? ` (number ending ${p.last4})` : ''}</b>
                <span className="muted" style={{ display: 'block', fontSize: 13, marginTop: 3 }}>{d.wording}</span>
                <span className="muted" style={{ display: 'block', fontSize: 12.5, marginTop: 4 }}>
                  {p.on ? 'Texts are on' : 'Texts are off'}{p.since ? ` · saved ${new Date(p.since).toLocaleString()}${p.how ? ' (' + p.how.toLowerCase() + ')' : ''}` : ''}
                </span>
              </span>
            </label>
          </div>
        ))}
      </Panel>
    </div>
  )
}
