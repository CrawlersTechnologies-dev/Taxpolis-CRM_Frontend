import { useState } from 'react'
import { apiPost } from '../api'
import { Field, Modal, Panel, toast } from '../ui'

const COMMON = ['1099-B (stocks sold)', '1099-R (IRA / pension)', '1098-T (tuition)', '1098-E (student loan interest)', '1095-A (Marketplace insurance)', 'Form 5498 (IRA contribution)',
  'Property tax bill', 'Charity receipts', 'Child care receipts', 'Rental expense receipts', 'Business expense receipts', 'India income / Form 16', 'Other bank statement']
const OTHER = 'Other (type the name)'

// Add a document any time before the return is filed: name it, attach one or more files, as many different documents as needed.
export default function AddDocument({ k, onAdded }) {
  const [open, setOpen] = useState(false)
  const [pick, setPick] = useState('')
  const [files, setFiles] = useState([])
  return (
    <>
      <Panel title="Something else to send?">
        <div className="fg2" style={{ fontSize: 13 }}>Found another document for your return? Add it here any time before it is filed. Your team is told.</div>
        <button className="btn" style={{ marginTop: 10 }} onClick={() => { setOpen(true); setPick(''); setFiles([]) }}>Add a document</button>
      </Panel>
      {open && (
        <Modal title="Add a document" submit="Upload" onClose={() => setOpen(false)} onSubmit={async v => {
          const name = (pick === OTHER ? v.nm || '' : pick).trim()
          if (!name) return 'Choose the document or type its name.'
          if (!files.length) return 'Attach at least one file.'
          const big = files.find(f => f.size > 10 * 1024 * 1024)
          if (big) return `“${big.name}” is over 10 MB.`
          const body = new FormData()
          body.append('name', name)
          body.append('note', (v.note || '').trim())
          files.forEach(f => body.append('files', f))
          const r = await apiPost(`/api/portal/cases/${k.id}/documents`, body)
          toast(`${r.added} file${r.added === 1 ? '' : 's'} sent · thank you`)
          onAdded()
        }}>
          <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>Pick the document or type its name, then attach the files. You can add as many different documents as you need.</div>
          <Field label="Which document? *"><select className="inp" value={pick} onChange={e => setPick(e.target.value)}><option value="">Choose</option>{[...COMMON, OTHER].map(n => <option key={n}>{n}</option>)}</select></Field>
          {pick === OTHER && <Field label="Document name *"><input className="inp" name="nm" maxLength={60} placeholder="e.g. 1099-B from Robinhood, Rent agreement" /></Field>}
          <Field label="Files *">
            <input className="inp" type="file" multiple accept=".pdf,.jpg,.jpeg,.png" onChange={e => setFiles([...e.target.files])} />
            <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>PDF, JPG or PNG · up to 10 MB each · pick several files at once if needed</div>
            {files.map(f => <div key={f.name + f.size} className="row sb" style={{ fontSize: 12.5, padding: '3px 0' }}><span>{f.name}</span><span className="muted">{Math.max(1, Math.round(f.size / 1024))} KB</span></div>)}
          </Field>
          <Field label="Note for your team (optional)"><input className="inp" name="note" maxLength={200} placeholder="e.g. Second W-2 from my new employer" /></Field>
        </Modal>
      )}
    </>
  )
}
