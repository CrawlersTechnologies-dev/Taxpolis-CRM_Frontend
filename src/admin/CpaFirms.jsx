import { useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../demo/parts'
import { Empty, Field, Icon, Modal, Pill, toast } from '../ui'

// CPA firms: each firm has its own file number series. Owner only.
export default function CpaFirms({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [edit, setEdit] = useState(null) // null = closed, {} = new, firm = edit
  const load = () => apiGet('/api/admin/cpa-firms').then(setD, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="CPA firms aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 240 }} /></>

  const makeDefault = f => apiPost(`/api/admin/cpa-firms/${f.id}/default`).then(() => { toast(f.name + ' is now the default'); load() }, e => toast(e.message, 'alert'))

  return (
    <>
      {head(<button className="btn pri" onClick={() => setEdit({})}><Icon name="plus" />Add firm</button>)}
      <DataTable sub="The default firm numbers files when Process receives them. If Process assigns a CPA from another firm, the number moves to that firm’s series." rows={d.firms} empty="No firms yet" cols={[
        { h: 'Firm', cell: f => <span className="nm">{f.name}</span> },
        { h: 'Prefix', cell: f => <b className="mono">{f.prefix}</b> },
        { h: 'Next file no', cell: f => <span className="mono">{f.next_file_no}</span> },
        { h: 'CPAs', cell: f => (f.cpas.length ? f.cpas.map(c => c.name).join(', ') : <span className="muted">None</span>) },
        { h: 'Active files', cell: f => <span className="num">{f.active}</span> },
        { h: 'Default', cell: f => (f.default ? <Pill tone="blue">Default</Pill> : <button className="btn xs ghost" onClick={() => makeDefault(f)}>Make default</button>) },
        { h: '', r: true, cell: f => <button className="btn xs ghost" onClick={() => setEdit(f)}>Edit</button> },
      ]} />
      {edit && (
        <Modal title={edit.id ? 'Edit ' + edit.name : 'Add CPA firm'} onClose={() => setEdit(null)} onSubmit={async v => {
          const prefix = v.p.trim().toUpperCase()
          if (!v.n.trim() || !/^[A-Z]{1,4}$/.test(prefix)) return 'Enter a name and a 1–4 letter prefix.'
          const body = { name: v.n.trim(), prefix, next_number: v.x === '' ? 1 : +v.x, cpas: d.cpas.filter(c => v['c_' + c.id]).map(c => c.id) }
          await (edit.id ? apiPut(`/api/admin/cpa-firms/${edit.id}`, body) : apiPost('/api/admin/cpa-firms', body))
          toast('Firm saved')
          load()
        }}>
          <div className="kv2">
            <Field label="Firm name *"><input className="inp" name="n" defaultValue={edit.name || ''} /></Field>
            <Field label="File prefix *"><input className="inp mono" name="p" defaultValue={edit.prefix || ''} maxLength={4} placeholder="e.g. TP" /></Field>
          </div>
          <Field label="Next file number"><input className="inp num" type="number" min="1" name="x" defaultValue={edit.next_number || 1} /></Field>
          <Field label="CPAs in this firm"><div className="ft-pick">
            {d.cpas.length ? d.cpas.map(c => <label key={c.id}><input type="checkbox" name={'c_' + c.id} defaultChecked={c.firm === edit.id && !!edit.id} />{c.name}{c.firm && c.firm !== edit.id ? <span className="muted"> · in {d.firms.find(f => f.id === c.firm)?.name}</span> : ''}</label>) : <span className="muted">No CPAs yet. Add them in Team accounts.</span>}</div></Field>
        </Modal>
      )}
    </>
  )
}
