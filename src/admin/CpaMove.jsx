import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { DataTable, Kpis } from '../demo/parts'
import { Empty, Icon, Modal, Pill, ago, toast } from '../ui'

// Reassign CPA files: move open files from one CPA to another. Each file's history, both CPAs and the audit log are told. Owner only.
export default function CpaMove({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [from, setFrom] = useState(null)
  const [to, setTo] = useState(null)
  const [why, setWhy] = useState('')
  const [picked, setPicked] = useState(null) // null = everything ticked
  const [confirm, setConfirm] = useState(null)

  const load = cpa => apiGet('/api/admin/cpa-files' + (cpa ? '?cpa=' + cpa : '')).then(r => {
    setD(r)
    setFrom(r.cpa)
    setWhy(w => w || r.reasons[0])
    setTo(t => (t && t !== r.cpa ? t : r.cpas.find(c => c.id !== r.cpa)?.id ?? null))
  }, setError)
  useEffect(() => { load() }, [])

  if (error) return <>{head()}<Empty title="Reassigning isn’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>
  if (d.cpas.length < 2) return <>{head()}<Empty title="You need two CPAs">Add another CPA in Team accounts to move files between them.</Empty></>

  const K = d.files
  const tick = id => (picked ? picked.includes(id) : true)
  const ids = K.filter(k => tick(k.id)).map(k => k.id)
  const name = id => d.cpas.find(c => c.id === id)?.name
  const toOptions = d.cpas.filter(c => c.id !== from)
  const toId = toOptions.some(c => c.id === to) ? to : toOptions[0].id
  const changeFrom = v => { setPicked(null); load(+v) }

  return (
    <>
      {head()}
      <Kpis items={d.cpas.map(c => ({ l: c.name, v: c.open, d: 'open files' }))} />
      <div className="filt">
        <label className="muted" style={{ fontSize: 13 }}>From CPA</label>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="From CPA" value={from} onChange={e => changeFrom(e.target.value)}>{d.cpas.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <label className="muted" style={{ fontSize: 13, marginLeft: 8 }}>to</label>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="To CPA" value={toId} onChange={e => setTo(+e.target.value)}>{toOptions.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="inp" style={{ height: 36, width: 'auto' }} aria-label="Reason" value={why} onChange={e => setWhy(e.target.value)}>{d.reasons.map(w => <option key={w}>{w}</option>)}</select>
        <button className="btn pri" onClick={() => (ids.length ? setConfirm(ids) : toast('Tick at least one file', 'alert'))}><Icon name="send" />Move selected</button>
      </div>
      <DataTable dense rows={K} empty="No open files" sub={K.length ? `${ids.length} of ${K.length} selected` : undefined} cols={[
        { h: <input type="checkbox" className="chk" aria-label="Select all" checked={ids.length === K.length && K.length > 0} onChange={e => setPicked(e.target.checked ? null : [])} />, cell: k => <input type="checkbox" className="chk" aria-label={'Select ' + k.id} checked={tick(k.id)} onChange={e => setPicked(p => { const cur = p || K.map(x => x.id); return e.target.checked ? [...cur, k.id] : cur.filter(x => x !== k.id) })} /> },
        { h: 'File no', cell: k => <span className="mono b" style={{ fontSize: 12.5 }}>{k.file_no}</span> },
        { h: 'Client', cell: k => <span className="nm">{k.name}</span> },
        { h: 'Filing', cell: k => <span className="fl-chip">REG-{k.tax_year}</span> },
        { h: 'Stage', cell: k => <Pill tone="blue">{k.status_label}</Pill> },
        { h: 'In this stage', cell: k => ago(k.since) },
      ]} />
      {confirm && (
        <Modal title={`Move ${confirm.length} file${confirm.length > 1 ? 's' : ''} to ${name(toId)}?`} submit="Move files" onClose={() => setConfirm(null)} onSubmit={async () => {
          await apiPost('/api/admin/cpa-files/move', { from, to: toId, cases: confirm, reason: why })
          toast(`${confirm.length} file${confirm.length > 1 ? 's' : ''} moved to ${name(toId)}`, 'check')
          setPicked(null)
          load(from)
        }}>
          <div className="fg2">{confirm.length} open file{confirm.length > 1 ? 's' : ''} move from <b>{name(from)}</b> to <b>{name(toId)}</b> · {why}. File numbers stay the same. Their open to-dos move with them, and both CPAs are notified.</div>
        </Modal>
      )}
    </>
  )
}
