import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Field, Modal, toast } from '../ui'

const STAGES = ['cpa_review', 'billing', 'invoiced', 'paid', 'in_progress', 'esign', 'verified']
// The CPA a file is with right now (the same rule the Reassign screen uses): the quoting CPA while it is being quoted, the filing CPA after payment.
export const currentCpaId = k => (k.status === 'cpa_review' ? k.reviewCpaId : (k.execCpaId || k.reviewCpaId))
export const canChangeCpa = (me, k) => (me.role === 'owner' || k.canChangeCpa) && STAGES.includes(k.status) && !!currentCpaId(k)  // the Owner, or a role the Owner switched on in Roles & permissions

// Owner (or a role the Owner allowed): hand this one file to another CPA from the case page. Same server action as Admin → Reassign CPA files (logged on the file, both CPAs told).
export default function ChangeCpa({ k, onClose, onDone }) {
  const [d, setD] = useState(null)
  useEffect(() => { apiGet('/api/admin/cpa-files').then(setD, e => { toast(e.message, 'alert'); onClose() }) }, [])
  const from = currentCpaId(k)
  const options = (d?.cpas || []).filter(c => c.id !== from)
  if (!d) return null
  return (
    <Modal title="Change CPA" submit="Move file" onClose={onClose} onSubmit={async v => {
      if (!v.to) return 'Pick the new CPA.'
      await apiPost('/api/admin/cpa-files/move', { from, to: +v.to, cases: [k.id], reason: v.why })
      toast('File moved to ' + options.find(c => c.id === +v.to)?.name, 'check')
      onDone()
    }}>
      <div className="fg2" style={{ fontSize: 13 }}>Moves {k.clientName}’s file from {d.cpas.find(c => c.id === from)?.name} to another CPA. The file number stays the same, their open to-dos move with it, and both CPAs are told.</div>
      <Field label="New CPA"><select className="inp" name="to" defaultValue={options[0]?.id}>{options.map(c => <option key={c.id} value={c.id}>{c.name} · {c.open} open</option>)}</select></Field>
      <Field label="Reason"><select className="inp" name="why">{d.reasons.map(r => <option key={r}>{r}</option>)}</select></Field>
    </Modal>
  )
}
