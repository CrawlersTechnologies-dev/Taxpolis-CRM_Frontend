import { useState } from 'react'
import { useDemo } from '../demo/store'
import { Empty, Field, Icon, Modal, Note, Panel, ago, toast } from '../ui'
import { download, csvCell } from '../demo/admin2'
import { fdt, usePortal } from './shared'

const MARITAL = ['Single', 'Married', 'Divorced', 'Widowed']
const YESNO = [['fbar', 'Do you have bank accounts outside the US (FBAR)?'], ['biz', 'Do you have income from a business or side work?'], ['rent', 'Do you have rental income (for example in India)?'], ['item', 'Do you pay mortgage interest or plan to itemize deductions?']]
const FIELDS = [
  ['first', 'First name'], ['last', 'Last name'], ['marital', 'Marital status'], ['visa', 'Visa'], ['street', 'Street address'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP code'],
  ['emp1', 'Employer'], ['emp2', 'Second employer'], ['st1', 'State lived in 2025'], ['st2', 'Moved to'], ['deps', 'Dependants'], ...YESNO,
]
const label = k => FIELDS.find(f => f[0] === k)?.[1] || k

// A first version of the sheet for the sample clients, so the page has something to show.
export function buildTaxSheets(cases) {
  const out = {}
  cases.forEach((k, i) => {
    if (i % 3 === 2) return
    const [first, ...rest] = k.clientName.split(' ')
    out[k.id] = { v: { first, last: rest.join(' '), marital: i % 2 ? 'Married' : 'Single', visa: k.visa, street: `${100 + i * 7} Maple Street`, city: 'Plano', state: k.state, zip: '75024', emp1: 'Acme Technologies', emp2: '', st1: k.state, st2: '', deps: String(i % 3), fbar: i % 2 ? 'Yes' : 'No', biz: 'No', rent: i % 4 === 1 ? 'Yes' : 'No', item: 'No' }, t: Date.now() - (3 + i) * 86400000, by: 'client', log: [{ t: Date.now() - (3 + i) * 86400000, by: 'client', n: 0 }] }
  })
  return out
}

// My details (client portal, demo data): the tax notes sheet, kept up to date by the client.
export default function MyDetails({ head, me }) {
  const p = usePortal(me)
  const { k } = p
  const [sheets, setSheets] = useDemo('taxSheets')
  const [editing, setEditing] = useState(false)
  const d = sheets[k.id]
  const rows = d ? FIELDS.filter(([key]) => d.v[key]).map(([key, l]) => [l, d.v[key]]) : []

  const save = v => {
    const changed = d ? Object.keys(v).filter(x => (d.v[x] || '') !== v[x]).length : Object.values(v).filter(Boolean).length
    setSheets(s => ({ ...s, [k.id]: { v, t: Date.now(), by: 'client', log: [{ t: Date.now(), by: 'client', n: changed }, ...(s[k.id]?.log || [])] } }))
    toast(d ? 'Details updated · your team is notified' : 'Thank you · your details are saved')
  }
  const csv = () => {
    const lines = [['Question', 'Answer'], ...FIELDS.map(([key, l]) => [l, d.v[key] || ''])]
    download(`${k.clientName.replace(/\W+/g, '_')}_tax_notes_${k.tax_year}.csv`, lines.map(r => r.map(csvCell).join(',')).join('\n'), 'text/csv')
  }
  return (
    <>
      {p.bar}
      {head()}
      {d ? (
        <div className="grid g31" style={{ alignItems: 'start' }}>
          <div className="stack">
            <Panel title={`Your tax notes sheet · ${k.tax_year}`}>
              <div className="cdf-sum">{rows.map(([a, b]) => <div className="row sb" key={a}><span className="muted">{a}</span><span style={{ textAlign: 'right', maxWidth: '62%' }}>{b}</span></div>)}</div>
            </Panel>
          </div>
          <div className="stack">
            <Panel title="Keep it current">
              <div className="fg2" style={{ fontSize: 13 }}>Last updated {fdt(d.t)}. Moved, married, changed visa or job? Update it here and your team is notified.</div>
              <div className="btns" style={{ marginTop: 10 }}>
                <button className="btn pri" onClick={() => setEditing(true)}><Icon name="file" />Update my details</button>
                <button className="btn" onClick={csv}><Icon name="down" />Download</button>
              </div>
            </Panel>
            <Panel title="Change history">
              {d.log.slice(0, 6).map((x, i) => <div className="row sb" key={i} style={{ fontSize: 12.5, padding: '5px 0' }}><span>You{x.n ? ` · ${x.n} change${x.n > 1 ? 's' : ''}` : ''}</span><span className="muted">{ago(x.t)}</span></div>)}
            </Panel>
          </div>
        </div>
      ) : (
        <Panel><Empty title="Fill your tax notes sheet" action={<button className="btn pri" onClick={() => setEditing(true)}><Icon name="file" />Fill my details</button>}>The same questions as our Excel sheet. Fill it here and your team gets it with your documents.</Empty></Panel>
      )}
      {editing && (
        <Modal title="My tax notes sheet" wide submit="Save details" onClose={() => setEditing(false)} onSubmit={v => {
          if (!v.first.trim() || !v.last.trim()) return 'Enter your first and last name.'
          save(Object.fromEntries(FIELDS.map(([key]) => [key, String(v[key] ?? '').trim()])))
        }}>
          <div className="kv2"><Field label="First name *"><input className="inp" name="first" defaultValue={d?.v.first || k.clientName.split(' ')[0]} /></Field><Field label="Last name *"><input className="inp" name="last" defaultValue={d?.v.last || k.clientName.split(' ').slice(1).join(' ')} /></Field></div>
          <div className="kv2">
            <Field label="Marital status"><select className="inp" name="marital" defaultValue={d?.v.marital || 'Single'}>{MARITAL.map(m => <option key={m}>{m}</option>)}</select></Field>
            <Field label="Visa"><input className="inp" name="visa" defaultValue={d?.v.visa || k.visa} /></Field>
          </div>
          <Field label="Street address"><input className="inp" name="street" defaultValue={d?.v.street || ''} /></Field>
          <div className="kv2"><Field label="City"><input className="inp" name="city" defaultValue={d?.v.city || ''} /></Field><Field label="State"><input className="inp" name="state" defaultValue={d?.v.state || k.state} /></Field></div>
          <div className="kv2"><Field label="ZIP code"><input className="inp" name="zip" defaultValue={d?.v.zip || ''} /></Field><Field label="Dependants"><input className="inp" type="number" min="0" name="deps" defaultValue={d?.v.deps || '0'} /></Field></div>
          <div className="kv2"><Field label="Employer"><input className="inp" name="emp1" defaultValue={d?.v.emp1 || ''} /></Field><Field label="Second employer"><input className="inp" name="emp2" defaultValue={d?.v.emp2 || ''} /></Field></div>
          <div className="kv2"><Field label="State lived in 2025"><input className="inp" name="st1" defaultValue={d?.v.st1 || ''} /></Field><Field label="Moved to (if you moved)"><input className="inp" name="st2" defaultValue={d?.v.st2 || ''} /></Field></div>
          {YESNO.map(([key, q]) => <Field key={key} label={q}><select className="inp" name={key} defaultValue={d?.v[key] || 'No'}><option>No</option><option>Yes</option></select></Field>)}
          <Note icon="lock">We never ask for your SSN here. Your agent will take it on a secure call or the upload page.</Note>
        </Modal>
      )}
    </>
  )
}
