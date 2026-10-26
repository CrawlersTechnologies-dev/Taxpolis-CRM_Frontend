import { useState } from 'react'
import { useDemo } from '../demo/store'
import { CPA_STAGES, CPA_WHY, curCpa, moveCpa } from '../demo/admin2'
import { CPAS, staffName } from '../demo/cases'
import { DataTable, Kpis } from '../demo/parts'
import { Icon, Modal, toast } from '../ui'
import { StPill } from '../cases/parts'
import { ago } from '../ui'

// Reassign CPA files (demo data): move open files from one CPA to another, logged on each file.
export default function CpaMove({ head }) {
  const [cases, setCases] = useDemo('cases')
  const [firms] = useDemo('firms')
  const [, setAudit] = useDemo('audit')
  const [from, setFrom] = useState(CPAS[0].id)
  const [to, setTo] = useState(CPAS[1].id)
  const [why, setWhy] = useState(CPA_WHY[0])
  const [picked, setPicked] = useState(null) // null = everything ticked
  const [confirm, setConfirm] = useState(null)

  const open = id => cases.filter(k => CPA_STAGES.includes(k.status) && curCpa(k) === id)
  const K = open(from)
  const tick = id => (picked ? picked.includes(id) : true)
  const ids = K.filter(k => tick(k.id)).map(k => k.id)
  const toOptions = CPAS.filter(c => c.id !== from)
  const toId = to === from ? toOptions[0]?.id : to
  const firmName = id => firms.firms.find(f => f.id === firms.cpaFirm[id])?.name || ''
  const changeFrom = v => { setFrom(v); setPicked(null) }

  return (
    <>
      {head()}
      <Kpis items={CPAS.map(c => ({ l: staffName(c.id), v: open(c.id).length, d: firmName(c.id) }))} />
      <div className="filt">
        <label className="muted" style={{ fontSize: 13 }}>From CPA</label>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="From CPA" value={from} onChange={e => changeFrom(e.target.value)}>{CPAS.map(c => <option key={c.id} value={c.id}>{staffName(c.id)}</option>)}</select>
        <label className="muted" style={{ fontSize: 13, marginLeft: 8 }}>to</label>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="To CPA" value={toId} onChange={e => setTo(e.target.value)}>{toOptions.map(c => <option key={c.id} value={c.id}>{staffName(c.id)}</option>)}</select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Reason" value={why} onChange={e => setWhy(e.target.value)}>{CPA_WHY.map(w => <option key={w}>{w}</option>)}</select>
        <button className="btn pri" onClick={() => (ids.length ? setConfirm(ids) : toast('Tick at least one file', 'alert'))}><Icon name="send" />Move selected</button>
      </div>
      <DataTable dense rows={K} empty="No open files" sub={K.length ? `${ids.length} of ${K.length} selected` : undefined} cols={[
        { h: <input type="checkbox" className="chk" aria-label="Select all" checked={ids.length === K.length && K.length > 0} onChange={e => setPicked(e.target.checked ? null : [])} />, cell: k => <input type="checkbox" className="chk" aria-label={'Select ' + k.id} checked={tick(k.id)} onChange={e => setPicked(p => { const cur = p || K.map(x => x.id); return e.target.checked ? [...cur, k.id] : cur.filter(x => x !== k.id) })} /> },
        { h: 'File no', cell: k => <span className="mono b" style={{ fontSize: 12.5 }}>{k.fileNo || k.id}</span> },
        { h: 'Client', cell: k => <span className="nm">{k.clientName}</span> },
        { h: 'Filing', cell: k => <span className="fl-chip">REG-{k.tax_year}</span> },
        { h: 'Stage', cell: k => <StPill k={k} /> },
        { h: 'With CPA since', cell: k => ago(k.statusSince) },
      ]} />
      {confirm && (
        <Modal title={`Move ${confirm.length} file${confirm.length > 1 ? 's' : ''} to ${staffName(toId)}?`} submit="Move files" onClose={() => setConfirm(null)} onSubmit={() => {
          setCases(list => list.map(k => (confirm.includes(k.id) ? moveCpa(k, toId, why, 'o1') : k)))
          setAudit(a => [{ id: 'AU' + Date.now(), t: Date.now(), user: 'o1', ev: 'CPA files reassigned', rec: `${confirm.length} files · ${staffName(from)} → ${staffName(toId)} · ${why}`, res: 'ok', ip: '103.211.18.40' }, ...a])
          setPicked(null)
          toast(`${confirm.length} file${confirm.length > 1 ? 's' : ''} moved to ${staffName(toId)}`, 'check')
        }}>
          <div className="fg2">{confirm.length} open file{confirm.length > 1 ? 's' : ''} move from <b>{staffName(from)}</b> to <b>{staffName(toId)}</b> · {why}. File numbers stay the same. Both CPAs are notified.</div>
        </Modal>
      )}
    </>
  )
}
