import { useState } from 'react'
import { useDemo } from '../demo/store'
import { LT, LT_TONE, SLIP_ST, ADV_TONE, fD, inr, joinedBy, lastMonths, mKey, mLbl, payM, curM } from '../demo/hr'
import { DataTable, Kpis } from '../demo/parts'
import { Avatar, Empty, Icon, Panel, Pill } from '../ui'
import { EmpModal, LetterModal, NewLetterModal, SlipModal, fdate, useHr } from './shared'

const STATUS_TONE = { Active: 'green', Probation: 'blue', 'Notice period': 'amber' }
const stars = n => '★'.repeat(n)

// Employees (demo data): everyone on the team with salary, payslip and letter status.
export default function Employees({ head, me, onGo }) {
  const hr = useHr(me)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const pm = payM()
  const text = q.toLowerCase()
  const rows = hr.staff.filter(u => !text || `${hr.name(u)} ${hr.emps[u].desig} ${hr.emps[u].empId}`.toLowerCase().includes(text))
  return (
    <>
      {head(<button className="btn pri" onClick={() => setAdding(true)}><Icon name="plus" />Add employee</button>)}
      <div className="filt"><div className="search-in" style={{ maxWidth: 360 }}><Icon name="search" /><input placeholder="Search name, ID or designation" aria-label="Search" value={q} onChange={e => setQ(e.target.value)} /></div></div>
      <DataTable rows={rows.map(u => ({ id: u, u }))} empty="No employees" onRow={r => onGo('employee/' + r.u)} cols={[
        { h: 'Employee', cell: ({ u }) => <span className="row gap4" style={{ flexWrap: 'nowrap' }}><Avatar name={hr.name(u)} small /><span><span className="nm">{hr.name(u)}</span><div className="muted mono" style={{ fontSize: 11 }}>{hr.emps[u].empId} · {hr.emps[u].desig}</div></span></span> },
        { h: 'Joined', cell: ({ u }) => fdate(hr.emps[u].join) + ' ' + new Date(hr.emps[u].join).getFullYear() },
        { h: 'Monthly gross', cell: ({ u }) => <span className="num">{inr(hr.emps[u].ctc)}</span> },
        { h: 'Status', cell: ({ u }) => <Pill tone={STATUS_TONE[hr.emps[u].status]}>{hr.emps[u].status}</Pill> },
        { h: 'Payslip ' + mLbl(pm), cell: ({ u }) => <Pill tone={SLIP_ST[hr.slipSt(u, pm)][1]}>{SLIP_ST[hr.slipSt(u, pm)][0]}</Pill> },
        { h: 'Letters', cell: ({ u }) => { const L = hr.letters.filter(l => l.uid === u), open = L.filter(l => ['Sent', 'Viewed'].includes(l.status)).length; return <><span className="num">{L.length}</span>{open > 0 && <> <Pill tone="amber">{open} pending</Pill></>}</> } },
        { h: 'Break (month)', cell: ({ u }) => { const b = hr.brk(u); return <span className={b.beyond ? 'bad b' : b.over ? 'warn' : 'muted'}>{b.over}/{b.allow} min</span> } },
      ]} />
      {adding && <EmpModal hr={hr} onClose={() => setAdding(false)} onSaved={id => onGo('employee/' + id)} />}
    </>
  )
}

// One employee: details, payslips, advances, letters and their appraisal.
export function EmployeeProfile({ head, me, onGo, id }) {
  const hr = useHr(me)
  const [warnings] = useDemo('warnings')
  const [attLog] = useDemo('hrAtt')
  const [dialog, setDialog] = useState(null)
  const back = <button className="btn ghost" onClick={() => onGo('hremp')}>← Employees</button>
  const e = hr.emps[id]
  if (!e) return <>{head(back, 'Employee')}<Empty title="Employee not found" /></>
  const name = hr.name(id)
  const L = hr.letters.filter(l => l.uid === id)
  const A = hr.advances.filter(a => a.uid === id)
  const b = hr.brk(id)
  const months = lastMonths(7).slice(0, 6).filter(k => joinedBy(e, k))
  const att = attLog.filter(a => a.uid === id && mKey(a.in) === curM())
  const W = warnings.filter(w => w.uid === id)
  const ap = hr.appr.items[id] || {}
  const leaveUsed = hr.leaves.filter(l => l.uid === id && l.status === 'approved').reduce((s, l) => s + l.days, 0)
  const warnLetters = L.filter(l => l.type === 'warning')
  const actions = (
    <>
      {back}
      <button className="btn" onClick={() => setDialog({ letter: { type: 'warning', uid: id, level: warnLetters.length >= 2 ? 'Final' : warnLetters.length === 1 ? 'Second' : 'First' } })}><Icon name="alert" />Warning letter</button>
      <button className="btn" onClick={() => setDialog({ letter: { type: 'appraisal', uid: id } })}><Icon name="file" />Send letter</button>
      <button className="btn" onClick={() => setDialog({ edit: true })}>Edit</button>
    </>
  )
  return (
    <>
      {head(actions, name)}
      <div className="panel" style={{ marginBottom: 16 }}><div className="panel-b">
        <div className="hr-card">
          <div className="hr-av">{name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="row" style={{ gap: 8 }}><b style={{ fontSize: 18 }}>{name}</b><Pill tone={STATUS_TONE[e.status]}>{e.status}</Pill></div>
            <div className="hr-meta"><span>ID <b className="mono">{e.empId}</b></span><span><b>{e.desig}</b></span><span>Joined <b>{fD(e.join)}</b></span><span>Gross <b>{inr(e.ctc)}/month</b></span><span>Bank <b>{e.bank}</b></span>{e.email && <span>{e.email}</span>}</div>
          </div>
        </div>
      </div></div>
      <Kpis items={[{ l: 'Present this month', v: att.length + ' days', d: `${att.filter(a => a.late).length} late` },
        { l: 'Extra break used', v: `${b.over} / ${b.allow} min`, d: b.beyond ? (hr.policy.mode === 'lop' ? b.lop + ' day LOP' : inr(b.ded) + ' deduction') : b.left + ' min left' },
        { l: 'Leave left', v: 35 - leaveUsed + ' days' }, { l: 'Warnings', v: warnLetters.length + ' letters', d: W.length + ' compliance notices' }]} />
      <div className="grid g2">
        <div className="stack">
          <Panel title="Payslips" flush>
            <div className="tw"><table className="t hr-mx"><thead><tr><th>Month</th><th>Net pay</th><th>Status</th><th /></tr></thead><tbody>
              {months.slice().reverse().map(m => {
                const st = hr.slipSt(id, m), c = hr.calc(id, m), r = hr.slips[m]?.[id]
                return <tr key={m}><td>{mLbl(m)}</td><td className="num">{inr(c.net)}</td><td><Pill tone={SLIP_ST[st][1]}>{SLIP_ST[st][0]}</Pill>{r?.viewedAt && <span className="muted" style={{ fontSize: 11 }}> opened</span>}</td><td><button className="btn xs ghost" onClick={() => setDialog({ slip: m })}>View</button></td></tr>
              })}</tbody></table></div>
          </Panel>
          {A.length > 0 ? <DataTable dense title="Salary advances" rows={A} cols={[
            { h: 'Date', cell: a => fdate(a.reqAt) }, { h: 'Amount', cell: a => inr(a.amt) }, { h: 'Recovered', cell: a => inr(hr.recovered(a)) },
            { h: 'Status', cell: a => <Pill tone={ADV_TONE[hr.advSt(a)]}>{hr.advSt(a)}</Pill> }]} /> : <Panel title="Salary advances"><Empty title="No advances" /></Panel>}
        </div>
        <div className="stack">
          <Panel title="Letters" flush>
            {L.length ? (
              <div className="cm-att">
                {L.map(l => (
                  <div className="li" key={l.id} style={{ cursor: 'pointer' }} onClick={() => setDialog({ view: l })}>
                    <span className="cm-ch"><Icon name={l.type === 'warning' ? 'alert' : 'file'} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}><div className="b" style={{ fontSize: 13 }}>{LT[l.type]}{l.level ? ' · ' + l.level : ''}</div>
                      <div className="muted" style={{ fontSize: 12 }}>{l.sentAt ? 'Sent ' + fdate(l.sentAt) : 'Draft'}{l.viewedAt ? ' · opened' : ''}</div></div>
                    <Pill tone={LT_TONE[l.status]}>{l.status}</Pill>
                  </div>
                ))}
              </div>
            ) : <Empty title="No letters yet" />}
          </Panel>
          <Panel title={hr.appr.cycle}>
            <div className="row sb" style={{ fontSize: 13 }}><span className="muted">Status</span><Pill tone={ap.status === 'Letter sent' ? 'green' : ap.status === 'Not started' ? '' : 'blue'}>{ap.status || 'Not started'}</Pill></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 8 }}><span className="muted">Self rating</span><span>{ap.self ? stars(ap.self) : '—'}</span></div>
            <div className="row sb" style={{ fontSize: 13, marginTop: 8 }}><span className="muted">Manager rating</span><span>{ap.mgr ? stars(ap.mgr) : '—'}</span></div>
            {ap.comment && <div className="fg2" style={{ fontSize: 12.5, marginTop: 8 }}>“{ap.comment}”</div>}
            <div style={{ marginTop: 10 }}><button className="btn xs ghost" onClick={() => onGo('hrappr')}>Open appraisals →</button></div>
          </Panel>
          {W.length > 0 && (
            <Panel title="Compliance notices">
              {W.map(w => <div key={w.id} style={{ fontSize: 12.5, padding: '6px 0', borderBottom: '1px solid var(--line)' }}><b>{w.sev} · {w.cat}</b> <span className="muted">{fdate(w.t)}{w.ack ? ' · acknowledged' : ''}</span><div className="fg2">{w.reason}</div></div>)}
            </Panel>
          )}
        </div>
      </div>
      {dialog?.edit && <EmpModal hr={hr} uid={id} onClose={() => setDialog(null)} />}
      {dialog?.letter && <NewLetterModal hr={hr} init={dialog.letter} onClose={() => setDialog(null)} onCreated={l => setDialog({ view: l })} />}
      {dialog?.view && <LetterModal hr={hr} letter={dialog.view} mine={false} onClose={() => setDialog(null)} />}
      {dialog?.slip && <SlipModal hr={hr} u={id} m={dialog.slip} onClose={() => setDialog(null)} />}
    </>
  )
}
