import { useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Field, Icon, Modal, Note, toast } from '../ui'

// Lead IDs: each lead gets an ID from its source, like MT-1000. Owner only.
export default function LeadIds({ head }) {
  const [sources, setSources] = useState(null)
  const [error, setError] = useState(null)
  const [edit, setEdit] = useState(null) // null = closed, {} = new, source = edit
  const load = () => apiGet('/api/admin/lead-sources').then(r => setSources(r.sources), setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Lead IDs aren’t available">{error.message}</Empty></>
  if (!sources) return <>{head()}<div className="skel" style={{ height: 240 }} /></>
  const s = edit || {}

  return (
    <>
      {head(<button className="btn pri" onClick={() => setEdit({})}><Icon name="plus" />Add source</button>)}
      <DataTable sub="Admin can also change any single lead ID from the lead page." rows={sources} cols={[
        { h: 'Source', cell: x => <span className="nm">{x.name}</span> },
        { h: 'Prefix', cell: x => <b className="mono">{x.prefix}</b> },
        { h: 'Next ID', cell: x => <span className="mono">{x.next_id}</span> },
        { h: 'Leads', cell: x => <span className="num">{x.leads.toLocaleString()}</span> },
        { h: '', r: true, cell: x => <button className="btn xs ghost" onClick={() => setEdit(x)}>Edit</button> },
      ]} />
      {edit && (
        <Modal title={s.id ? 'Edit ' + s.name : 'Add source'} onClose={() => setEdit(null)} onSubmit={async v => {
          const body = { name: v.l.trim(), prefix: v.p.trim().toUpperCase(), next_number: v.n === '' ? 1000 : +v.n }
          if (!body.name || !/^[A-Z]{1,6}$/.test(body.prefix)) return 'Enter a name and a 1–6 letter prefix.'
          const r = s.id ? await apiPut(`/api/admin/lead-sources/${s.id}`, body) : await apiPost('/api/admin/lead-sources', body)
          toast(`Saved · new leads from this source get ${r.next_id}`)
          load()
        }}>
          <div className="kv2">
            <Field label="Source name *"><input className="inp" name="l" defaultValue={s.name || ''} placeholder="e.g. Instagram influencer" /></Field>
            <Field label="Prefix *"><input className="inp mono" name="p" defaultValue={s.prefix || ''} maxLength={6} placeholder="e.g. IG" /></Field>
          </div>
          <Field label="Next number"><input className="inp num" type="number" min="1" name="n" defaultValue={s.next_number || 1000} /></Field>
          {s.id && <Note icon="info">Changing the prefix affects new leads only. Existing leads keep the IDs they have.</Note>}
        </Modal>
      )}
    </>
  )
}
