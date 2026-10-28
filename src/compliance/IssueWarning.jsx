import { apiPost } from '../api'
import { Field, Modal, toast } from '../ui'

export const duration = s => {
  const m = Math.floor(s / 60)
  if (m < 60) return m + 'm'
  const h = Math.floor(m / 60)
  return h < 48 ? h + 'h' : Math.floor(h / 24) + 'd'
}

// A notice or warning to one team member, pre-filled by the screen that raised it (Lead watch, Response SLA …).
export default function IssueWarning({ person, severity = 'Warning', category = 'Other', reason = '', onClose }) {
  const notice = severity === 'Notice'
  return (
    <Modal title={notice ? 'Notify ' + person.name : 'Issue a warning to ' + person.name} submit={notice ? 'Send notice' : 'Issue warning'} danger={!notice} onClose={onClose} onSubmit={async v => {
      if (v.reason.trim().length < 8) return 'Write what happened and what you expect.'
      const r = await apiPost('/api/compliance/warnings', { person_id: person.id, severity, category, reason: v.reason.trim() })
      toast(r.alerted ? 'Sent · Owner and HR alerted (3 warnings in 90 days)' : notice ? 'Notice sent' : 'Warning sent', 'shield')
    }}>
      <Field label="Message to the team member *"><textarea className="inp" name="reason" style={{ minHeight: 100 }} defaultValue={reason} /></Field>
      <div className="muted" style={{ fontSize: 12 }}>They see this on their home page and must acknowledge it. Three warnings in 90 days alert the Owner and HR.</div>
    </Modal>
  )
}
