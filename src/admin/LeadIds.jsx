import { useState } from 'react'
import { useDemo } from '../demo/store'
import { Field, Icon, Modal } from '../ui'
import { DataTable } from '../demo/parts'
import { toast } from '../ui'

// Lead IDs (demo data): each lead gets an ID from its source, like MT-1000.
export default function LeadIds({ head }) {
  const [sources, setSources] = useDemo('srcIds')
  const [, setAudit] = useDemo('audit')
  const [edit, setEdit] = useState(null) // null = closed, -1 = new, index = edit
  const s = edit != null && edit >= 0 ? sources[edit] : { label: '', px: '', next: 100 }
  return (
    <>
      {head(<button className="btn pri" onClick={() => setEdit(-1)}><Icon name="plus" />Add source</button>)}
      <DataTable sub="Referral links and “Who referred you?” always give REF. Returning clients get EX. Admin can change any single lead ID from the lead page." rows={sources.map((x, i) => ({ ...x, id: x.px, i }))} cols={[
        { h: 'Source', cell: x => <><span className="nm">{x.label}</span><div className="muted" style={{ fontSize: 11.5 }}>{x.src}</div></> },
        { h: 'Prefix', cell: x => <b className="mono">{x.px}</b> },
        { h: 'Next ID', cell: x => <span className="mono">{x.px}-{x.next}</span> },
        { h: 'Leads', cell: x => <span className="num">{x.leads.toLocaleString()}</span> },
        { h: '', r: true, cell: x => <button className="btn xs ghost" onClick={() => setEdit(x.i)}>Edit</button> },
      ]} />
      {edit != null && (
        <Modal title={edit === -1 ? 'Add source' : 'Edit ' + s.label} onClose={() => setEdit(null)} onSubmit={v => {
          const px = v.p.trim().toUpperCase()
          if (!v.l.trim() || !/^[A-Z]{1,6}$/.test(px)) return 'Enter a name and a 1–6 letter prefix.'
          if (sources.some((x, j) => j !== edit && x.px === px)) return px + ' is already used by another source.'
          const next = +v.n || 100
          setSources(l => (edit === -1 ? [...l, { label: v.l.trim(), src: v.l.trim(), px, next, leads: 0 }] : l.map((x, j) => (j === edit ? { ...x, label: v.l.trim(), px, next } : x))))
          setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev: 'Lead ID source saved', rec: `${v.l.trim()} → ${px}`, res: 'ok', ip: '103.211.18.40' }, ...a])
          toast(`Saved · new leads from this source get ${px}-${next}`)
        }}>
          <div className="kv2">
            <Field label="Source name *"><input className="inp" name="l" defaultValue={s.label} placeholder="e.g. Instagram influencer" /></Field>
            <Field label="Prefix *"><input className="inp mono" name="p" defaultValue={s.px} maxLength={6} placeholder="e.g. IG" /></Field>
          </div>
          <Field label="Next number"><input className="inp num" type="number" min="1" name="n" defaultValue={s.next} /></Field>
        </Modal>
      )}
    </>
  )
}
