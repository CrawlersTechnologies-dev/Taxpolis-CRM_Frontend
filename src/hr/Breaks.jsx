import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, apiPut } from '../api'
import { DataTable } from '../parts'
import { Empty, Field, Modal, Panel, Pill, toast } from '../ui'

const inr = n => '₹' + Math.round(n).toLocaleString('en-IN')
const monthLabel = m => new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

export const BreakBar = ({ b }) => {
  const p = Math.min(100, b.over / Math.max(1, b.allow) * 100)
  return <div className="hr-bar"><i className={b.beyond ? 'b' : p >= 75 ? 'w' : ''} style={{ width: (b.beyond ? 100 : p) + '%' }} /></div>
}

// Break policy and penalties: daily break, monthly extra allowance and what happens past it.
export default function Breaks({ head }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const [draft, setDraft] = useState(null)
  const [extra, setExtra] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/breaks').then(d => { setData(d); setDraft(x => x || d.policy) }, setError), [])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load break rules">{error.message}</Empty></>
  if (!data || !draft) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const P = data.policy
  const set = p => setDraft(d => ({ ...d, ...p }))
  const save = async () => {
    if (!(draft.daily >= 0 && draft.extra >= 0)) return toast('Enter minutes as numbers', 'alert')
    try { await apiPut('/api/hr/breaks', { daily: +draft.daily, extra: +draft.extra, mode: draft.mode, block: +draft.block }); toast('Break policy saved', 'clock'); load() } catch (e) { toast(e.message, 'alert') }
  }
  const notify = async r => { try { await apiPost(`/api/hr/employees/${r.id}/break-notify`, {}); toast('Reminder sent to ' + r.name, 'send') } catch (e) { toast(e.message, 'alert') } }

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
      <DataTable dense title={monthLabel(data.month)} sub="Penalties are applied to that month’s payslip when payroll is built." rows={data.rows} empty="No employees yet" cols={[
        { h: 'Employee', cell: r => <span className="nm">{r.name}</span> },
        { h: 'Days', cell: r => <span className="num">{r.days}</span> },
        { h: 'Total break', cell: r => <span className="num">{r.used} min</span> },
        { h: 'Extra used', cell: r => <b className={'num' + (r.beyond ? ' bad' : '')}>{r.over} min</b> },
        { h: 'Allowance', cell: r => <><span className="num">{r.allow} min</span>{r.custom && <> <Pill tone="violet">custom</Pill></>}</> },
        { h: '', cell: r => <div style={{ minWidth: 120 }}><BreakBar b={r} /><div className="muted" style={{ fontSize: 11, marginTop: 3 }}>{r.beyond ? r.beyond + ' min over' : r.left + ' min left'}</div></div> },
        { h: 'Penalty', cell: r => (r.beyond ? <span className="bad b">{P.mode === 'lop' ? `${r.lop} day LOP · ${inr(r.penalty)}` : inr(r.penalty)}</span> : <span className="muted">—</span>) },
        { h: '', r: true, cell: r => <span className="btns" style={{ justifyContent: 'flex-end' }}><button className="btn xs" onClick={() => setExtra(r)}>Give extra</button>{r.over > 0 && <button className="btn xs ghost" onClick={() => notify(r)}>Notify</button>}</span> },
      ]} />
      {extra && (
        <Modal title={'Extra break allowance · ' + extra.name} onClose={() => setExtra(null)} onSubmit={async v => {
          if (v.m === '' || !(+v.m >= 0)) return 'Enter minutes.'
          await apiPut(`/api/hr/employees/${extra.id}/break-allowance`, { minutes: +v.m })
          toast('Allowance updated', 'clock')
          load()
        }}>
          <Field label="Monthly extra minutes"><input className="inp num" type="number" min="0" name="m" defaultValue={extra.allow} /></Field>
          <div className="muted" style={{ fontSize: 12 }}>The team default is {P.extra} min. Leave it equal to the default to remove the custom allowance.</div>
        </Modal>
      )}
    </>
  )
}
