import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Panel, Pill, ago } from '../ui'

// On the case and lead pages: what the client has done (opened the link, uploaded, submitted, signed, paid...), newest first.
export default function ActivityPanel({ path }) {
  const [rows, setRows] = useState(null)
  useEffect(() => { apiGet(path).then(r => setRows(r.rows), () => setRows(false)) }, [path])
  if (rows === null || rows === false) return null
  return (
    <Panel title="Client activity" right={<span className="muted" style={{ fontSize: 12 }}>{rows.length ? `${rows.length} recent` : ''}</span>}>
      {rows.length ? rows.slice(0, 8).map((a, i) => (
        <div key={i} className="row sb" style={{ padding: '5px 0', fontSize: 12.5, alignItems: 'flex-start' }}>
          <span><Pill tone={a.tone}>{a.label}</Pill>{a.detail && <span className="muted"> · {a.detail}</span>}</span>
          <span className="muted" style={{ whiteSpace: 'nowrap' }}>{ago(a.at)}</span>
        </div>
      )) : <div className="muted" style={{ fontSize: 12.5 }}>Nothing yet. Opening the link, uploading, signing and paying will show here.</div>}
    </Panel>
  )
}
