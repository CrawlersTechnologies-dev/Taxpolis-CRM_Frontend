import { useEffect, useState } from 'react'
import { apiGet, apiPost } from './api'
import { getToken, setToken } from './authToken'
import { Icon, Modal, toast } from './ui'

const KEY = 'tx-owner-token'
const stash = () => { try { return sessionStorage.getItem(KEY) } catch { return null } }

// Testing aid, shown only when the server says it is switched on (Owner, this computer, DEV_VIEW_AS=true).
export default function DevViewAs() {
  const [people, setPeople] = useState(null)
  const [open, setOpen] = useState(false)
  const back = stash()
  useEffect(() => { if (!back) apiGet('/api/dev/people').then(r => setPeople(r.people), () => setPeople(null)) }, [back])

  if (back) {
    return <button onClick={() => { try { sessionStorage.removeItem(KEY) } catch { /* storage blocked */ } setToken(back) }}><Icon name="x" />Back to Owner (testing)</button>
  }
  if (!people) return null
  return (
    <>
      <button onClick={() => setOpen(true)}><Icon name="eye" />View as… (testing)</button>
      {open && (
        <Modal title="View as a sample person" submit="Open" onClose={() => setOpen(false)} onSubmit={async v => {
          if (!v.who) return 'Pick a person.'
          const r = await apiPost('/api/dev/view-as', { profile_id: +v.who })
          try { sessionStorage.setItem(KEY, getToken()) } catch { return 'This browser blocked storage; cannot switch.' }
          toast('Opened as a sample person. Use Back to Owner in the account menu.')
          setToken(r.token)
        }}>
          <div className="field"><label>Person</label>
            <select className="inp" name="who" defaultValue="">
              <option value="">Choose…</option>
              {people.map(p => <option key={p.id} value={p.id}>{p.role_label} · {p.name}</option>)}
            </select>
          </div>
          <div className="muted" style={{ fontSize: 12 }}>Sample people only. Every use is written to the audit log.</div>
        </Modal>
      )}
    </>
  )
}
