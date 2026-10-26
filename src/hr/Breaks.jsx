import { useState } from 'react'
import { curM, inr, mLbl } from '../demo/hr'
import { DataTable } from '../demo/parts'
import { Field, Modal, Panel, Pill, toast } from '../ui'
import { useHr } from './shared'

export const BreakBar = ({ b }) => {
  const p = Math.min(100, b.over / Math.max(1, b.allow) * 100)
  return <div className="hr-bar"><i className={b.beyond ? 'b' : p >= 75 ? 'w' : ''} style={{ width: (b.beyond ? 100 : p) + '%' }} /></div>
}

// Break policy and penalties (demo data): daily break, monthly extra allowance and what happens past it.
export default function Breaks({ head, me }) {
  const hr = useHr(me)
  const P = hr.policy
  const [draft, setDraft] = useState(P)
  const [extra, setExtra] = useState(null)
  const rows = hr.staff.map(u => ({ id: u, u, b: hr.brk(u) })).sort((a, b) => b.b.over - a.b.over)
  const set = p => setDraft(d => ({ ...d, ...p }))
  const save = () => {
    if (!(draft.daily >= 0 && draft.extra >= 0)) return toast('Enter minutes as numbers', 'alert')
    hr.setPolicy(p => ({ ...p, daily: +draft.daily, extra: +draft.extra, mode: draft.mode, block: +draft.block }))
    hr.audit('Break policy updated', `${draft.daily} min daily · ${draft.extra} min extra monthly`)
    toast('Break policy saved', 'clock')
  }
  const notify = u => {
    const b = hr.brk(u)
    toast(`Reminder sent to ${hr.name(u)}: ${b.beyond ? `crossed by ${b.beyond} min` : `${b.over} of ${b.allow} extra minutes used`}`, 'send')
  }
  return (
    <>
      {head()}
      <Panel title="Policy">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 12 }}>
          <Field label="Daily break (min)"><input className="inp num" type="number" min="0" value={draft.daily} onChange={e => set({ daily: e.target.value })} /></Field>
          <Field label="Monthly extra allowance (min)"><input className="inp num" type="number" min="0" value={draft.extra} onChange={e => set({ extra: e.target.value })} /></Field>
          <Field label="When the allowance is crossed"><select className="inp" value={draft.mode} onChange={e => set({ mode: e.target.value })}><option value="lop">Loss of pay</option><option value="deduct">Deduct per minute</option></select></Field>
          <Field label="Loss of pay rule"><select className="inp" disabled={draft.mode !== 'lop'} value={String(draft.block)} onChange={e => set({ block: e.target.value })}>
            {[30, 60, 120].map(n => <option key={n} value={n}>½ day for every {n} min over</option>)}</select></Field>
        </div>
        <div className="row sb" style={{ marginTop: 6 }}>
          <span className="muted" style={{ fontSize: 12.5 }}>Example: with {draft.daily} min daily and {draft.extra} min extra, someone taking {+draft.daily + 30} min every day uses the extra allowance in about {Math.ceil(draft.extra / 30)} days.</span>
          <button className="btn sm pri" onClick={save}>Save policy</button>
        </div>
      </Panel>
      <div style={{ height: 16 }} />
      <DataTable dense title={mLbl(curM(), true)} sub="Penalties are applied automatically to that month’s payslip." rows={rows} cols={[
        { h: 'Employee', cell: ({ u }) => <span className="nm">{hr.name(u)}</span> },
        { h: 'Days', cell: ({ b }) => <span className="num">{b.days.length}</span> },
        { h: 'Total break', cell: ({ b }) => <span className="num">{b.used} min</span> },
        { h: 'Extra used', cell: ({ b }) => <b className={'num' + (b.beyond ? ' bad' : '')}>{b.over} min</b> },
        { h: 'Allowance', cell: ({ u, b }) => <><span className="num">{b.allow} min</span>{P.ovr[u] != null && <> <Pill tone="violet">custom</Pill></>}</> },
        { h: '', cell: ({ b }) => <div style={{ minWidth: 120 }}><BreakBar b={b} /><div className="muted" style={{ fontSize: 11, marginTop: 3 }}>{b.beyond ? b.beyond + ' min over' : b.left + ' min left'}</div></div> },
        { h: 'Penalty', cell: ({ b }) => (b.beyond ? <span className="bad b">{P.mode === 'lop' ? `${b.lop} day LOP · ${inr(b.ded)}` : inr(b.ded)}</span> : <span className="muted">—</span>) },
        { h: '', r: true, cell: ({ u, b }) => <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs" onClick={() => setExtra(u)}>Give extra</button>{b.over > 0 && <button className="btn xs ghost" onClick={() => notify(u)}>Notify</button>}</span> },
      ]} />
      {extra && (
        <Modal title={'Extra break allowance · ' + hr.name(extra)} onClose={() => setExtra(null)} onSubmit={v => {
          const n = +v.m
          if (!(n >= 0) || v.m === '') return 'Enter minutes.'
          hr.setPolicy(p => { const ovr = { ...p.ovr }; if (n === p.extra) delete ovr[extra]; else ovr[extra] = n; return { ...p, ovr } })
          hr.audit('Break allowance changed', `${hr.name(extra)} · ${n} min`)
          toast('Allowance updated', 'clock')
        }}>
          <Field label="Monthly extra minutes"><input className="inp num" type="number" min="0" name="m" defaultValue={P.ovr[extra] ?? P.extra} /></Field>
          <div className="muted" style={{ fontSize: 12 }}>The team default is {P.extra} min. Leave it equal to the default to remove the custom allowance.</div>
        </Modal>
      )}
    </>
  )
}
