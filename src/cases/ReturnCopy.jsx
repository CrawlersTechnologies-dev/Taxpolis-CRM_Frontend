import { useEffect, useRef, useState } from 'react'
import { apiDownload, apiGet, apiPost } from '../api'
import { Icon, Panel, ago, toast } from '../ui'

export const fileSize = n => (n < 1024 * 1024 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1024 / 1024).toFixed(1) + ' MB')

// Case page, once the return is filed: the filed return (PDF) the client downloads from the portal.
// The CPA on the file, Support or the Owner adds it; it is stored encrypted and every download is in the audit log.
export default function ReturnCopy({ k }) {
  const [d, setD] = useState(null)
  const [busy, setBusy] = useState(false)
  const pick = useRef(null)
  const filed = ['filed', 'closed'].includes(k.status)
  useEffect(() => { if (filed) apiGet(`/api/cases/${k.id}/return-copy`).then(setD, () => setD(null)) }, [k.id, filed])
  if (!filed || !d) return null

  const upload = async f => {
    if (!f) return
    pick.current.value = ''
    if (!/\.pdf$/i.test(f.name)) return toast('Use the PDF of the filed return', 'alert')
    if (f.size > 10 * 1024 * 1024) return toast('That file is over 10 MB', 'alert')
    const body = new FormData()
    body.append('file', f)
    setBusy(true)
    try {
      setD(await apiPost(`/api/cases/${k.id}/return-copy`, body))
      toast('Filed return added · the client can download it in the portal', 'check')
    } catch (e) { toast(e.message, 'alert') } finally { setBusy(false) }
  }
  const download = () => apiDownload(`/api/cases/${k.id}/return-copy/download`, d.name).then(() => toast('Downloaded · logged'), e => toast(e.message, 'alert'))

  return (
    <Panel title="Filed return copy" sub="The client downloads this from the portal.">
      {d.available ? (
        <div className="row sb" style={{ fontSize: 13, flexWrap: 'nowrap', gap: 8 }}>
          <span style={{ minWidth: 0 }}><b>{d.name}</b><br /><span className="muted" style={{ fontSize: 12 }}>{fileSize(d.size)} · version {d.version} · {d.by || 'Staff'} · {ago(d.at)}</span></span>
          <button className="btn sm" onClick={download}><Icon name="down" />Download</button>
        </div>
      ) : <div className="muted" style={{ fontSize: 13 }}>Not added yet. The client sees “Your copy will be added soon”.</div>}
      {d.can_upload && (
        <div style={{ marginTop: 10 }}>
          <input ref={pick} type="file" accept="application/pdf,.pdf" hidden onChange={e => upload(e.target.files[0])} />
          <button className="btn sm" disabled={busy} onClick={() => pick.current.click()}><Icon name="upload" />{busy ? 'Uploading…' : d.available ? 'Replace with a new PDF' : 'Add the filed return (PDF)'}</button>
          <div className="muted" style={{ fontSize: 11.5, marginTop: 4 }}>PDF only, up to 10 MB. Stored encrypted; every download is logged.</div>
        </div>
      )}
    </Panel>
  )
}
