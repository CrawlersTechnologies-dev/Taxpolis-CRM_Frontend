import { useState } from 'react'
import { useDemo } from '../demo/store'
import { CPAS, staffName } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { Field, Icon, Modal, Pill, toast } from '../ui'

const fileNo = f => `${f.px}-${String(f.next).padStart(4, '0')}`

// CPA firms (demo data): each firm has its own file number series.
export default function CpaFirms({ head }) {
  const [data, setData] = useDemo('firms')
  const [cases] = useDemo('cases')
  const [, setAudit] = useDemo('audit')
  const [edit, setEdit] = useState(null) // null = closed, {} = new, firm = edit
  const { firms, def, cpaFirm } = data
  const patch = p => setData(d => ({ ...d, ...p }))
  const active = f => cases.filter(k => (k.fileNo || '').startsWith(f.px + '-') && k.status !== 'closed').length

  return (
    <>
      {head(<button className="btn pri" onClick={() => setEdit({})}><Icon name="plus" />Add firm</button>)}
      <DataTable sub="The default firm numbers files when Process receives them. If Process assigns a CPA from another firm, the number moves to that firm’s series." rows={firms} cols={[
        { h: 'Firm', cell: f => <span className="nm">{f.name}</span> },
        { h: 'Prefix', cell: f => <b className="mono">{f.px}</b> },
        { h: 'Next file no', cell: f => <span className="mono">{fileNo(f)}</span> },
        { h: 'CPAs', cell: f => { const names = CPAS.filter(c => cpaFirm[c.id] === f.id).map(c => c.name); return names.length ? names.join(', ') : <span className="muted">None</span> } },
        { h: 'Active files', cell: f => <span className="num">{active(f)}</span> },
        { h: 'Default', cell: f => (def === f.id ? <Pill tone="blue">Default</Pill> : <button className="btn xs ghost" onClick={() => { patch({ def: f.id }); toast(f.name + ' is now the default') }}>Make default</button>) },
        { h: '', r: true, cell: f => <button className="btn xs ghost" onClick={() => setEdit(f)}>Edit</button> },
      ]} />
      {edit && (
        <Modal title={edit.id ? 'Edit ' + edit.name : 'Add CPA firm'} onClose={() => setEdit(null)} onSubmit={v => {
          const px = v.p.trim().toUpperCase()
          if (!v.n.trim() || !/^[A-Z]{1,4}$/.test(px)) return 'Enter a name and a 1–4 letter prefix.'
          if (firms.some(x => x.id !== edit.id && x.px === px)) return px + ' is already used.'
          const F = edit.id ? { ...edit, name: v.n.trim(), px, next: +v.x || edit.next } : { id: px, name: v.n.trim(), px, next: +v.x || 1 }
          const next = { ...cpaFirm }
          CPAS.forEach(c => { if (v['c_' + c.id]) next[c.id] = F.id; else if (next[c.id] === F.id) delete next[c.id] })
          patch({ firms: edit.id ? firms.map(x => (x.id === edit.id ? F : x)) : [...firms, F], cpaFirm: next })
          setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev: 'CPA firm saved', rec: `${F.name} · ${px}`, res: 'ok', ip: '103.211.18.40' }, ...a])
          toast('Firm saved')
        }}>
          <div className="kv2">
            <Field label="Firm name *"><input className="inp" name="n" defaultValue={edit.name || ''} /></Field>
            <Field label="File prefix *"><input className="inp mono" name="p" defaultValue={edit.px || ''} maxLength={4} placeholder="e.g. TP" /></Field>
          </div>
          <Field label="Next file number"><input className="inp num" type="number" min="1" name="x" defaultValue={edit.next || 1} /></Field>
          <Field label="CPAs in this firm"><div className="ft-pick">
            {CPAS.map(c => <label key={c.id}><input type="checkbox" name={'c_' + c.id} defaultChecked={cpaFirm[c.id] === (edit.id || '__')} />{staffName(c.id)}</label>)}</div></Field>
        </Modal>
      )}
    </>
  )
}
