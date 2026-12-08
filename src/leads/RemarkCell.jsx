import { useState } from 'react'
import { apiPost } from '../api'
import { Icon, toast } from '../ui'

// The Remarks column of the leads list: the latest remark, and (for people who may add remarks) a "+" that opens a small box right
// there, so a note doesn't need the lead page. Enter saves, Escape closes.
export default function RemarkCell({ lead, onSaved }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(e) {
    e?.preventDefault()
    const t = text.trim()
    if (!t || busy) return
    setBusy(true)
    try {
      await apiPost(`/api/leads/${lead.lead_id}/remarks`, { text: t })
      toast('Remark added')
      setOpen(false)
      setText('')
      onSaved?.()
    } catch (err) {
      toast(err.message, 'alert')
    } finally {
      setBusy(false)
    }
  }

  if (open) {
    return (
      <form onSubmit={save} onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 6, alignItems: 'center', minWidth: 260 }}>
        <input className="inp" autoFocus maxLength={1000} placeholder="Add a remark…" aria-label={`Remark for ${lead.name}`} value={text}
          onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setOpen(false); setText('') } }} />
        <button className="btn xs pri" type="submit" disabled={busy || !text.trim()}>{busy ? 'Saving…' : 'Save'}</button>
        <button className="btn xs ghost" type="button" aria-label="Cancel" onClick={() => { setOpen(false); setText('') }}><Icon name="x" style={{ width: 12, height: 12 }} /></button>
      </form>
    )
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, maxWidth: 260 }}>
      <span className="muted" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={lead.remarks}>{lead.remarks || '—'}</span>
      {lead.can.remark && <button className="btn xs ghost" type="button" title="Add a remark" aria-label={`Add a remark for ${lead.name}`} onClick={() => setOpen(true)}>
        <Icon name="plus" style={{ width: 13, height: 13 }} /></button>}
    </span>
  )
}
