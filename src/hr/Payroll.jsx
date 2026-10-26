import { useState } from 'react'
import { SLIP_ST, curM, inr, joinedBy, lastMonths, mLbl, payM } from '../demo/hr'
import { DataTable, Kpis } from '../demo/parts'
import { Icon, Modal, Note, Panel, Pill, toast } from '../ui'
import { SlipModal, fdate, useHr } from './shared'

const DOT = { sent: ['s', '✓'], gen: ['g', '!'], none: ['n', '✕'] }

// Payroll and payslips (demo data): monthly salary with loss of pay, break penalties and advance recovery.
export default function Payroll({ head, me }) {
  const hr = useHr(me)
  const months = lastMonths(7)
  const [pick, setPick] = useState(null)
  const [dialog, setDialog] = useState(null)
  const m = pick && months.includes(pick) ? pick : payM()
  const cur = m === curM()
  const C = hr.staff.map(u => ({ id: u, u, c: hr.calc(u, m), st: hr.slipSt(u, m), r: hr.slips[m]?.[u] }))

  const sendAll = () => {
    if (cur) return toast('This month is still running. Pick a finished month.', 'alert')
    const P = hr.staff.filter(u => hr.slipSt(u, m) !== 'sent' && joinedBy(hr.emps[u], m))
    if (!P.length) return toast(`All payslips for ${mLbl(m)} are already sent`, 'check')
    setDialog({ all: P })
  }
  return (
    <>
      {head(<button className="btn pri" onClick={sendAll}><Icon name="send" />Send all pending</button>)}
      <div className="filt"><div className="chips">
        {months.map(k => <button key={k} className={'chip' + (k === m ? ' on' : '')} onClick={() => setPick(k)}>{mLbl(k)}{k === curM() ? ' · in progress' : ''}</button>)}
      </div></div>
      <Kpis items={[{ l: 'Net payroll', v: inr(C.reduce((s, x) => s + x.c.net, 0)), d: mLbl(m, true) }, { l: 'Payslips sent', v: `${C.filter(x => x.st === 'sent').length} / ${C.length}`, d: `${C.filter(x => x.r?.viewedAt).length} opened` },
        { l: 'Loss of pay', v: C.reduce((s, x) => s + x.c.lop, 0) + ' days', d: inr(C.reduce((s, x) => s + x.c.lopAmt + x.c.brkAmt, 0)) }, { l: 'Advances recovered', v: inr(C.reduce((s, x) => s + x.c.adv, 0)) }]} />
      {cur && <div style={{ marginBottom: 14 }}><Note icon="info" tone="blue">This month is still running. Figures update live from attendance and breaks. Payslips are normally sent in the first week of next month.</Note></div>}
      <DataTable dense title={mLbl(m, true)} rows={C} cols={[
        { h: 'Employee', cell: x => <><span className="nm">{hr.name(x.u)}</span><div className="muted mono" style={{ fontSize: 11 }}>{hr.emps[x.u].empId}</div></> },
        { h: 'Gross', cell: x => <span className="num">{inr(x.c.g)}</span> },
        { h: 'Paid days', cell: x => <span className="num">{x.c.days}</span> },
        { h: 'Loss of pay', cell: x => (x.c.lop ? <span className="num bad">{x.c.lop}d · {inr(x.c.lopAmt)}</span> : <span className="muted">—</span>) },
        { h: 'Break penalty', cell: x => (x.c.brkOver ? <><span className="num bad">{x.c.brkOver} min over</span><div className="muted" style={{ fontSize: 11 }}>{x.c.brkAmt ? inr(x.c.brkAmt) + ' deducted' : 'counted in loss of pay'}</div></> : <span className="muted">—</span>) },
        { h: 'Advance', cell: x => (x.c.adv ? <span className="num">{inr(x.c.adv)}</span> : <span className="muted">—</span>) },
        { h: 'Net pay', cell: x => <b className="num">{inr(x.c.net)}</b> },
        { h: 'Payslip', cell: x => <><Pill tone={SLIP_ST[x.st][1]}>{SLIP_ST[x.st][0]}</Pill>{x.r?.viewedAt ? <div className="muted" style={{ fontSize: 11 }}>opened {fdate(x.r.viewedAt)}</div> : x.r?.sentAt ? <div className="muted" style={{ fontSize: 11 }}>not opened</div> : null}</> },
        { h: '', r: true, cell: x => (
          <span className="btns" style={{ justifyContent: 'flex-end' }}>
            <button className="btn xs ghost" onClick={() => setDialog({ slip: x.u })}>View</button>
            {x.st !== 'sent' && !cur && <button className="btn xs pri" onClick={() => { hr.sendSlip(x.u, m); toast('Payslip sent to ' + hr.name(x.u), 'send') }}>Send</button>}
          </span>) },
      ]} />
      <div style={{ height: 16 }} />
      <Panel title="Payslip tracker · last 6 months" flush>
        <div className="tw"><table className="t hr-mx">
          <thead><tr><th>Employee</th>{months.slice(0, 6).map(k => <th key={k}>{mLbl(k).split(' ')[0]}</th>)}</tr></thead>
          <tbody>
            {hr.staff.map(u => (
              <tr key={u}><td><span className="nm">{hr.name(u)}</span></td>
                {months.slice(0, 6).map(k => {
                  if (!joinedBy(hr.emps[u], k)) return <td key={k}><span className="hr-dot f">·</span></td>
                  const st = hr.slipSt(u, k), r = hr.slips[k]?.[u]
                  return <td key={k}><span className={'hr-dot ' + DOT[st][0]} title={SLIP_ST[st][0] + (r?.viewedAt ? ' · opened' : '')}>{DOT[st][1]}</span></td>
                })}
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="row" style={{ gap: 14, padding: '10px 16px', fontSize: 12 }}><span><span className="hr-dot s">✓</span> Sent</span><span><span className="hr-dot g">!</span> Generated, not sent</span><span><span className="hr-dot n">✕</span> Not generated</span></div>
      </Panel>
      {dialog?.slip && <SlipModal hr={hr} u={dialog.slip} m={m} onClose={() => setDialog(null)} />}
      {dialog?.all && (
        <Modal title={`Send ${dialog.all.length} payslips?`} submit={`Send ${dialog.all.length} payslips`} onClose={() => setDialog(null)} onSubmit={() => { dialog.all.forEach(u => hr.sendSlip(u, m)); toast(`${dialog.all.length} payslips sent`, 'send') }}>
          <div className="fg2">{mLbl(m, true)} payslips go to {dialog.all.map(hr.name).join(', ')} by email and on their My HR page.</div>
        </Modal>
      )}
    </>
  )
}
