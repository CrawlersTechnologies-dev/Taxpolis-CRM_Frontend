import { useState } from 'react'
import { apiPost } from '../api'
import { Modal } from '../ui'
import { localInfo } from '../util'

// A tap-to-call link click, as a phone number would be tapped.
export function openTel(href) {
  const a = document.createElement('a')
  a.href = href
  document.body.appendChild(a)
  a.click()
  a.remove()
}

// Calls are allowed 8 AM to 9 PM in the client's time zone. `guard(lead, go)` runs `go` at once inside those hours; outside them it asks first,
// and "Call anyway" is written to the audit log (and the lead's history) before the call starts.
export function useOutsideHours() {
  const [ask, setAsk] = useState(null)
  const guard = (lead, go) => {
    const li = localInfo(lead.state)
    if (li.ok) return go()
    setAsk({ lead, li, go })
  }
  // For a call link: inside hours the link works as it is; outside them the click waits for the answer.
  const linkProps = (lead, href) => ({ href, onClick: e => { if (!localInfo(lead.state).ok) { e.preventDefault(); guard(lead, () => openTel(href)) } } })
  const modal = ask && (
    <Modal title="Outside calling hours" submit="Call anyway" danger onClose={() => setAsk(null)} onSubmit={async () => {
      await apiPost(`/api/leads/${ask.lead.lead_id}/outside-hours`, { local: `${ask.li.t} ${ask.li.z}` })
      const go = ask.go
      setAsk(null)
      go()
    }}>
      <div className="fg2">It’s {ask.li.t} {ask.li.z} for {ask.lead.name}. Calls are allowed between 8 AM and 9 PM in the client’s time zone.</div>
      <div className="fg2 muted">Only call now if the client asked you to. This call will be flagged in the audit log.</div>
    </Modal>
  )
  return { guard, linkProps, modal }
}
