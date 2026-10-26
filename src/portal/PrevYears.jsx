import { useState } from 'react'
import { useDemo } from '../demo/store'
import { money } from '../demo/cases'
import { Empty, Field, Icon, Modal, Panel, Pill, toast } from '../ui'
import { usePortal } from './shared'

const fD = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })

// Returns filed in earlier years. Clients whose case number ends in 1, 3, 5… are returning clients in the demo.
function pastFor(k) {
  const n = +k.id.slice(3)
  if (n % 2 === 0) return []
  return [2024, 2023].map((year, i) => ({
    fileNo: `TP-0${300 + n - i * 7}`, year, ret: k.ret, filed: Date.UTC(year + 1, 2, 12 + i), refund: { fed: 640 - i * 210, state: 180 - i * 60 },
    docs: ['W-2', 'Passport / visa (I-797)', 'Prior-year return', ...(i === 0 ? ['India bank balances (FBAR)'] : [])],
  }))
}

// Previous years (client portal, demo data): past returns and the documents sent each year.
export default function PrevYears({ head, me, onGo }) {
  const p = usePortal(me)
  const [, setTickets] = useDemo('tickets')
  const { k } = p
  const [year, setYear] = useState(null)
  const [ask, setAsk] = useState(false)
  const P = pastFor(k)
  const sel = P.find(x => x.year === year) || P[0]

  const askModal = ask && (
    <Modal title="Ask for an older year" submit="Send request" onClose={() => setAsk(false)} onSubmit={v => {
      setTickets(l => [{ id: 'TK-' + (1001 + l.length), subject: `Older year request · ${v.y} · ${v.w}`, client: k.clientName, clientId: k.id, channel: 'Portal', category: 'Other', priority: 'Normal', created: Date.now(), firstResp: null, owner: 's1', status: 'open', csat: null,
        raisedBy: { k: 'client', l: 'Client · Portal' }, msgs: [{ from: 'client', text: `Please share my ${v.w.toLowerCase()} for tax year ${v.y}.`, t: Date.now() }] }, ...l])
      toast('Request sent · our team will share it', 'send')
    }}>
      <Field label="Tax year"><select className="inp" name="y">{['2022', '2021', '2020', '2019'].map(y => <option key={y}>{y}</option>)}</select></Field>
      <Field label="What do you need?"><select className="inp" name="w">{['Filed return copy', 'Documents I sent', 'Both'].map(w => <option key={w}>{w}</option>)}</select></Field>
    </Modal>
  )
  if (!P.length) {
    return (
      <>{p.bar}{head()}
        <Panel><Empty title="No previous years yet" action={<button className="btn" onClick={() => setAsk(true)}><Icon name="plus" />Ask for an older year</button>}>This is your first year with Taxpolis. Your filed return and documents will show here after filing.</Empty></Panel>
        {askModal}</>
    )
  }
  return (
    <>
      {p.bar}{head()}
      <div className="grid g31">
        <div className="stack">
          <Panel title={`Tax year ${sel.year}`} right={<Pill tone="green">Filed</Pill>}>
            <div className="kv">
              <div className="row sb"><span className="muted">File number</span><span className="mono">{sel.fileNo}</span></div>
              <div className="row sb"><span className="muted">Return</span><span>{sel.ret}</span></div>
              <div className="row sb"><span className="muted">Filed</span><span>{fD(sel.filed)}</span></div>
              <div className="row sb"><span className="muted">Refund</span><span>{money(sel.refund.fed + sel.refund.state)} <span className="muted">(federal {money(sel.refund.fed)} · state {money(sel.refund.state)})</span></span></div>
            </div>
            <div className="hr" /><div className="sub-h">Documents you sent</div>
            {sel.docs.map(d => <div className="li" key={d} style={{ padding: '6px 0' }}><Icon name="file" style={{ width: 14, height: 14, color: 'var(--muted)' }} /><span className="grow">{d}</span><button className="btn xs ghost" onClick={() => toast(`${d} · ${sel.year} (demo)`, 'file')}>Download</button></div>)}
            <div className="btns" style={{ marginTop: 12 }}><button className="btn" onClick={() => toast('Your ' + sel.year + ' return PDF is ready (demo)', 'file')}><Icon name="down" />Download copy of return</button></div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="All years">
            {P.map(x => (
              <div className="row sb" key={x.year} style={{ padding: '9px 0', borderBottom: '1px solid var(--line)', fontSize: 13, cursor: 'pointer' }} onClick={() => setYear(x.year)}>
                <span><b>{x.year}</b> · <span className="mono" style={{ fontSize: 12 }}>{x.fileNo}</span><div className="muted" style={{ fontSize: 12 }}>Filed {fD(x.filed)} · refund {money(x.refund.fed + x.refund.state)}</div></span>
                {x === sel ? <Pill tone="blue">Showing</Pill> : <span className="lnk" style={{ fontSize: 12.5 }}>View</span>}
              </div>
            ))}
          </Panel>
          <Panel title="Need an older year?"><div className="fg2" style={{ fontSize: 13 }}>We keep copies for 7 years. Ask us and our team will share it.</div><div style={{ marginTop: 10 }}><button className="btn" onClick={() => setAsk(true)}><Icon name="plus" />Ask for an older year</button></div></Panel>
        </div>
      </div>
      {askModal}
    </>
  )
}
