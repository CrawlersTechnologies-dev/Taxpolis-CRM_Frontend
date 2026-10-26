import { useState } from 'react'
import { useDemo } from '../demo/store'
import { staffName } from '../demo/cases'
import { DataTable } from '../demo/parts'
import { Empty, Panel, toast } from '../ui'

// Shifts and location (demo data): shift times per team, missed punch requests and the office-network rule.
export default function Shifts({ head }) {
  const [shifts, setShifts] = useDemo('hrShifts')
  const [punches, setPunches] = useDemo('hrPunch')
  const [loc, setLoc] = useDemo('hrLoc')
  const [draft, setDraft] = useState(shifts)
  const edit = (r, c, v) => setDraft(d => d.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)))
  const decide = (p, ok) => { setPunches(l => l.filter(x => x.id !== p.id)); toast(ok ? 'Punch corrected · attendance updated' : 'Request rejected') }

  return (
    <>
      {head()}
      <Panel title="Shift setup" flush>
        <div className="tw"><table className="t">
          <thead><tr><th>Team</th><th>Shift (IST)</th><th>US time</th><th>Days</th></tr></thead>
          <tbody>
            {draft.map((s, i) => (
              <tr key={s[0]}>
                <td><span className="nm">{s[0]}</span></td>
                {[1, 2, 3].map(j => <td key={j}><input className="inp" aria-label={`${s[0]} column ${j}`} value={s[j]} onChange={e => edit(i, j, e.target.value)} style={{ height: 32, minWidth: 120 }} /></td>)}
              </tr>
            ))}
          </tbody>
        </table></div>
        <div style={{ padding: '12px 16px 4px' }}><button className="btn pri sm" onClick={() => { setShifts(draft); toast('Shifts saved') }}>Save shifts</button></div>
      </Panel>
      <div style={{ height: 16 }} />
      <div className="grid g2">
        {punches.length ? <DataTable title="Missed punch requests" rows={punches} cols={[
          { h: 'Employee', cell: p => <span className="nm">{staffName(p.uid)}</span> }, { h: 'Date', cell: p => p.date }, { h: 'Requested', cell: p => p.req },
          { h: 'Reason', cell: p => <span className="muted">{p.why}</span> },
          { h: '', cell: p => <span className="btns"><button className="btn xs pri" onClick={() => decide(p, true)}>Approve</button><button className="btn xs" onClick={() => decide(p, false)}>Reject</button></span> }]} />
          : <Panel title="Missed punch requests"><Empty title="No requests" /></Panel>}
        <Panel title="Location restriction">
          <div className="kv">
            <div className="row sb"><span className="fg2">Block clock-in outside office network</span>
              <label className="sw"><input type="checkbox" checked={loc.block} aria-label="Block clock-in outside office network" onChange={e => { setLoc({ block: e.target.checked }); toast('Saved') }} /><span /></label></div>
            <div><div className="k">Approved remote exceptions</div><div className="v" style={{ fontWeight: 500 }}>Rahul M. (until Oct 30) · Nandini P. (Oct 28)</div></div>
          </div>
        </Panel>
      </div>
    </>
  )
}
