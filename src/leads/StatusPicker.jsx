import { useState } from 'react'
import { apiPost } from '../api'
import { Field, Modal, toast } from '../ui'
import { fmtIn, zoneOf, zonedAt } from './leadUtils'

const HR = 3600e3

// The status dropdown on a lead (the prototype's statusSelect + statusFlow).
// "Call back" asks when, in the lead's own time zone; "DNC" asks for a reason.
export default function StatusPicker({ lead, statuses, onChanged }) {
  const [asking, setAsking] = useState(null) // 'callback' | 'dnc' | null

  async function save(status, extra = {}) {
    const updated = await apiPost(`/api/leads/${lead.lead_id}/status`, { status, ...extra })
    onChanged(updated)
    return updated
  }

  async function pick(status) {
    if (status === 'callback' || status === 'dnc') return setAsking(status)
    try {
      await save(status)
      const lost = ['wrong', 'not_interested'].includes(status)
      toast(`${lead.name.split(' ')[0]} → ${statuses.find(s => s.key === status).label}` + (lost ? ' · moved to Lost leads (button next to the lead count)' : ''))
    } catch (err) {
      toast(err.message, 'alert')
    }
  }

  return (
    <>
      <select className={`st-sel s-${lead.status}`} aria-label={`Lead status for ${lead.name}`}
        value={lead.status} onChange={e => pick(e.target.value)} onClick={e => e.stopPropagation()}>
        {statuses.map(s => <option key={s.key} value={s.key}>{s.key === 'dnc' ? 'Do not call (DNC)' : s.label}</option>)}
      </select>
      {asking === 'callback' && <CallbackModal lead={lead} onClose={() => setAsking(null)}
        onSave={async (at, note) => {
          await save('callback', { callback_at: new Date(at).toISOString(), note })
          toast(`Call back set · ${fmtIn(at, zoneOf(lead.state))} their time`, 'clock')
        }} />}
      {asking === 'dnc' && (
        <Modal title={`Mark ${lead.name} as do-not-call?`} submit="Mark as DNC" danger onClose={() => setAsking(null)}
          onSubmit={async v => { await save('dnc', { note: v.note.trim() }); toast(`${lead.name} marked do-not-call`, 'lock') }}>
          <div className="fg2">All calls, WhatsApp and SMS to this lead are blocked right away. This is logged for Compliance.</div>
          <Field label="Reason"><input className="inp" name="note" placeholder="e.g. Asked not to be contacted again" /></Field>
        </Modal>
      )}
    </>
  )
}

function CallbackModal({ lead, onSave, onClose }) {
  const tz = zoneOf(lead.state)
  const now = Date.now()
  const presets = [
    ['am', 'This morning', zonedAt(tz, 0, 10, 0)], ['eve', 'This evening', zonedAt(tz, 0, 18, 0)],
    ['tm', 'Tomorrow morning', zonedAt(tz, 1, 10, 0)], ['te', 'Tomorrow evening', zonedAt(tz, 1, 18, 0)],
    ['1h', 'In 1 hour', now + HR], ['3h', 'In 3 hours', now + 3 * HR], ['cu', 'Pick a time', null],
  ].filter(p => p[2] === null || p[2] > now + 5 * 60e3)
  const [when, setWhen] = useState(presets[0][0])

  return (
    <Modal title={`Call back ${lead.name}`} submit="Set call back" onClose={onClose}
      onSubmit={async v => {
        let at
        if (v.when === 'cu') {
          at = new Date(v.at).getTime()
          if (!v.at || Number.isNaN(at)) return 'Pick a date and time.'
          if (at < Date.now()) return 'Pick a time in the future.'
        } else at = presets.find(p => p[0] === v.when)[2]
        await onSave(at, v.note.trim())
      }}>
      <div className="muted" style={{ fontSize: '12.5px' }}>
        {lead.name.split(' ')[0]}’s local time is {fmtIn(now, tz)}. Times below are in their time zone.
      </div>
      <div className="cb-presets">
        {presets.map(([k, label, t]) => (
          <label key={k}>
            <input type="radio" name="when" value={k} checked={when === k} onChange={() => setWhen(k)} />
            <span>{label}{t && <small>{fmtIn(t, tz)}</small>}</span>
          </label>
        ))}
      </div>
      <div className="field" hidden={when !== 'cu'}>
        <label>Date and time (your time)</label><input className="inp" type="datetime-local" name="at" />
      </div>
      <Field label="Note"><input className="inp" name="note" placeholder="e.g. Asked to call after work" /></Field>
    </Modal>
  )
}
