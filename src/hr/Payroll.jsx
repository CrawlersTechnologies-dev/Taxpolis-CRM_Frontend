import { useCallback, useEffect, useState } from 'react'
import { apiGet, apiPost, qs } from '../api'
import { DataTable, Kpis } from '../parts'
import { Empty, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

const inr = n => '₹' + Math.round(n).toLocaleString('en-IN')
const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const DOT = { sent: ['s', '✓', 'Sent'], none: ['n', '✕', 'Not sent'], na: ['f', '·', 'Not joined yet'] }

export function SlipModal({ url, onClose }) {
  const [s, setS] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet(url).then(setS, setError) }, [url])
  const line = (l, v, bad) => <div className="row sb" style={{ padding: '4px 0' }}><span className="fg2">{l}</span><span className={'num' + (bad ? ' bad' : '')}>{v}</span></div>
  return (
    <Modal title={s ? `Payslip · ${s.label}` : 'Payslip'} submit="Close" onClose={onClose} onSubmit={() => {}}>
      {error && <Empty title="Couldn’t open the payslip">{error.message}</Empty>}
      {!s && !error && <div className="skel" style={{ height: 200 }} />}
      {s && (
        <>
          <div className="b" style={{ fontSize: 15 }}>{s.name}</div>
          <div className="muted" style={{ fontSize: 12, marginBottom: 8 }}>{s.id} · {s.designation}{s.bank_last4 ? ` · ${s.bank_name} ····${s.bank_last4}` : ''}</div>
          {line('Basic', inr(s.basic))}{line('HRA', inr(s.hra))}{line('Special allowance', inr(s.special))}
          <div className="hr" />
          {line('Gross', inr(s.gross))}
          {s.lop > 0 && line(`Loss of pay · ${s.lop} days`, '−' + inr(s.lop_amt), true)}
          {s.brk_amt > 0 && line(`Break deduction · ${s.brk_over} min over`, '−' + inr(s.brk_amt), true)}
          {line('Provident fund', '−' + inr(s.pf))}{line('Professional tax', '−' + inr(s.pt))}
          {s.adv > 0 && line('Advance recovery', '−' + inr(s.adv))}
          {s.inc > 0 && line('Incentives', '+' + inr(s.inc))}
          <div className="hr" />
          <div className="row sb" style={{ fontSize: 16 }}><b>Net pay</b><b className="num">{inr(s.net)}</b></div>
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>{s.sent ? `Sent ${fdate(s.sent_at)}. The figures are frozen.` : 'Not sent yet. These figures update until the slip is sent.'}</div>
        </>
      )}
    </Modal>
  )
}

// Payroll and payslips: monthly salary with loss of pay and break penalties. Sending a slip freezes it and emails the employee.
export default function Payroll({ head }) {
  const [month, setMonth] = useState(null)
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = useCallback(() => apiGet('/api/hr/payroll' + qs({ month })).then(setD, setError), [month])
  useEffect(() => { load() }, [load])

  if (error) return <>{head()}<Empty title="Couldn’t load payroll">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const k = d.kpis
  const pending = d.rows.filter(r => !r.sent)
  const send = async ids => {
    try {
      const r = await apiPost('/api/hr/payroll/send', { month: d.month, employees: ids })
      toast(r.failed.length ? `${r.sent} sent, ${r.failed.length} could not be emailed: ${r.failed.join(', ')}` : `${r.sent} payslip${r.sent === 1 ? '' : 's'} sent`, 'send')
      load()
    } catch (e) { toast(e.message, 'alert') }
  }
  const sendAll = () => (d.running ? toast('This month is still running. Pick a finished month.', 'alert') : pending.length ? setDialog({ all: true }) : toast('All payslips for this month are already sent', 'check'))

  return (
    <>
      {head(<button className="btn pri" onClick={sendAll}><Icon name="send" />Send all pending</button>)}
      <div className="filt"><div className="chips">
        {d.months.map(m => <button key={m.key} className={'chip' + (m.key === d.month ? ' on' : '')} onClick={() => setMonth(m.key)}>{m.label}{m.running ? ' · in progress' : ''}</button>)}
      </div></div>
      <Kpis items={[{ l: 'Net payroll', v: inr(k.net) }, { l: 'Payslips sent', v: `${k.sent} / ${k.total}`, d: `${k.opened} opened` },
        { l: 'Loss of pay', v: k.lop_days + ' days', d: inr(k.lop_amount) }, { l: 'Advances recovered', v: inr(k.advances) }, ...(k.incentives ? [{ l: 'Incentives', v: inr(k.incentives), d: 'approved, paid with salary' }] : [])]} />
      {d.running && <div style={{ marginBottom: 14 }}><Note>This month is still running. Figures update live from attendance and breaks. Payslips are normally sent in the first week of next month.</Note></div>}
      <DataTable dense title={d.months.find(m => m.key === d.month).label} rows={d.rows} empty="No employees yet" cols={[
        { h: 'Employee', cell: x => <><span className="nm">{x.name}</span><div className="muted mono" style={{ fontSize: 11 }}>{x.id}</div></> },
        { h: 'Gross', cell: x => <span className="num">{inr(x.gross)}</span> },
        { h: 'Paid days', cell: x => <span className="num">{x.days}</span> },
        { h: 'Loss of pay', cell: x => (x.lop ? <span className="num bad">{x.lop}d · {inr(x.lop_amt)}</span> : <span className="muted">—</span>) },
        { h: 'Break penalty', cell: x => (x.brk_over ? <><span className="num bad">{x.brk_over} min over</span><div className="muted" style={{ fontSize: 11 }}>{x.brk_amt ? inr(x.brk_amt) + ' deducted' : 'counted in loss of pay'}</div></> : <span className="muted">—</span>) },
        { h: 'Net pay', cell: x => <b className="num">{inr(x.net)}</b> },
        { h: 'Payslip', cell: x => <><Pill tone={x.sent ? 'green' : 'amber'}>{x.sent ? 'Sent' : 'Not sent'}</Pill>{x.sent && <div className="muted" style={{ fontSize: 11 }}>{x.viewed_at ? 'opened ' + fdate(x.viewed_at) : 'sent ' + fdate(x.sent_at)}</div>}</> },
        { h: '', r: true, cell: x => (
          <span className="btns" style={{ justifyContent: 'flex-end' }}>
            <button className="btn xs ghost" onClick={() => setDialog({ slip: x.id })}>View</button>
            {!x.sent && !d.running && <button className="btn xs pri" onClick={() => send([x.id])}>Send</button>}
          </span>) },
      ]} />
      <div style={{ height: 16 }} />
      <Panel title="Payslip tracker · last 6 months" flush>
        <div className="tw"><table className="t hr-mx">
          <thead><tr><th>Employee</th>{d.months.slice(0, 6).map(m => <th key={m.key}>{m.label.split(' ')[0]}</th>)}</tr></thead>
          <tbody>
            {d.tracker.map(t => (
              <tr key={t.id}><td><span className="nm">{t.name}</span></td>
                {t.months.map((st, i) => <td key={i}><span className={'hr-dot ' + DOT[st][0]} title={DOT[st][2]}>{DOT[st][1]}</span></td>)}
              </tr>
            ))}
          </tbody>
        </table></div>
        <div className="row" style={{ gap: 14, padding: '10px 16px', fontSize: 12 }}><span><span className="hr-dot s">✓</span> Sent</span><span><span className="hr-dot n">✕</span> Not sent</span></div>
      </Panel>
      <Note>Each slip is emailed to the employee and is also available on their My HR page. Advance recovery is taken from the slip automatically.</Note>
      {dialog?.slip && <SlipModal url={`/api/hr/payroll/${dialog.slip}/${d.month}`} onClose={() => setDialog(null)} />}
      {dialog?.all && (
        <Modal title={`Send ${pending.length} payslips?`} submit={`Send ${pending.length} payslips`} onClose={() => setDialog(null)} onSubmit={() => send(null)}>
          <div className="fg2">{d.months.find(m => m.key === d.month).label} payslips go by email to {pending.map(r => r.name).join(', ')}. Once sent, the figures are frozen.</div>
        </Modal>
      )}
    </>
  )
}
