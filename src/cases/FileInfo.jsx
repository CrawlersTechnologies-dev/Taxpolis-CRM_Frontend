import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Field, Modal, Note, toast } from '../ui'

// Small tags for a file's types in a list. "File type not set" is shown so Process / the CPA notice it.
export function FileTypeTags({ k }) {
  const T = k.fileTypes || []
  return (
    <span style={{ display: 'inline-flex', gap: 3, flexWrap: 'wrap', verticalAlign: 1 }}>
      {T.length ? T.map(t => <span key={t} className="ft-tag">{t}</span>) : <span className="ft-tag none">File type not set</span>}
    </span>
  )
}

// The title / list text for old file numbers, e.g. "(TP-0310, TP-0200)".
export const oldNos = k => (k.oldFileNos || []).filter(x => x && x !== k.fileNo)

function TypeModal({ info, onClose, onSaved, id }) {
  const [extra, setExtra] = useState([])
  const [picked, setPicked] = useState(info.file_types)
  const all = [...info.types, ...extra.filter(t => !info.types.some(x => x.toLowerCase() === t.toLowerCase()))]
  const has = t => picked.some(x => x.toLowerCase() === t.toLowerCase())
  const toggle = t => setPicked(p => (has(t) ? p.filter(x => x.toLowerCase() !== t.toLowerCase()) : [...p, t]))
  const add = () => {
    const el = document.getElementById('ftNew')
    const v = el.value.trim()
    if (!v) return
    const found = all.find(t => t.toLowerCase() === v.toLowerCase())
    if (!found) setExtra(e => [...e, v])
    if (!has(found || v)) setPicked(p => [...p, found || v])
    el.value = ''
  }
  return (
    <Modal title="File type" submit="Save" onClose={onClose} onSubmit={async () => {
      const r = await apiPost(`/api/cases/${id}/file-info`, { file_types: picked })
      toast('File type saved', 'check')
      onSaved(r)
    }}>
      <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>Tick every type that fits this file. Process sets it when reviewing the documents; the CPA can change it later.</div>
      <div className="ft-pick" style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
        {all.map(t => <label key={t}><input type="checkbox" checked={has(t)} onChange={() => toggle(t)} /> {t}</label>)}
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <input className="inp" id="ftNew" data-noenter placeholder="Other type, e.g. Schedule F, Form 5472" onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
        <button type="button" className="btn" onClick={add}>Add type</button>
      </div>
    </Modal>
  )
}

function NoModal({ info, onClose, onSaved, id }) {
  return (
    <Modal title="Correct the file number" submit="Save" onClose={onClose} onSubmit={async v => {
      const r = await apiPost(`/api/cases/${id}/file-info`, { file_no: v.no })
      toast('File number corrected', 'check')
      onSaved(r)
    }}>
      <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>Use this only to fix a mistake. The change is written to the file’s history and the audit log. Last year’s file number is separate: use “Earlier file numbers” for that.</div>
      <Field label="File number"><input className="inp mono" name="no" defaultValue={info.file_no} maxLength={24} /></Field>
    </Modal>
  )
}

function KindModal({ info, onClose, onSaved, id }) {
  return (
    <Modal title="Kind of return" submit="Save" onClose={onClose} onSubmit={async v => {
      const r = await apiPost(`/api/cases/${id}/file-info`, { return_kind: v.kind, extension_filed: v.ext === true })
      toast('Return details saved', 'check')
      onSaved(r)
    }}>
      <Field label="This file is"><select className="inp" name="kind" defaultValue={info.return_kind}>{(info.return_kinds || [{ code: 'REG', label: 'A regular return' }, { code: 'AMD', label: 'An amendment of an earlier return' }]).map(k => <option key={k.code} value={k.code}>{k.label}</option>)}</select></Field>
      <div className="muted" style={{ fontSize: 12, marginBottom: 6 }}>The Owner can add more kinds in Admin → Case rules.</div>
      <label style={{ fontSize: 13 }}><input type="checkbox" name="ext" defaultChecked={info.extension_filed} /> Extension (Form 4868) filed for this client</label>
    </Modal>
  )
}

function OldModal({ info, onClose, onSaved, id }) {
  return (
    <Modal title="Old file numbers" submit="Save" onClose={onClose} onSubmit={async v => {
      const list = v.old.split(/[,\s]+/).filter(Boolean)
      const r = await apiPost(`/api/cases/${id}/file-info`, { old_files: list })
      toast('Old file numbers saved', 'check')
      onSaved(r)
    }}>
      <div className="fg2" style={{ fontSize: 12.5, marginBottom: 8 }}>File numbers this returning client had in earlier years. They show in brackets next to this file number, and searching any of them finds this file.</div>
      <Field label="Old file numbers (comma separated)"><input className="inp mono" name="old" defaultValue={info.old_file_nos.join(', ')} placeholder="TP-0310, TP-0200" /></Field>
    </Modal>
  )
}

// Case page: file type, old file numbers, "looks like a returning client" and the file history across years.
export default function FileInfoPanel({ k, onGo, onChanged }) {
  const [info, setInfo] = useState(null)
  const [dialog, setDialog] = useState(null)
  const load = () => apiGet(`/api/cases/${k.id}/file-info`).then(setInfo, () => setInfo(null))
  useEffect(() => { load() }, [k.id, k.status])
  if (!info) return null
  const saved = r => { setInfo(i => ({ ...i, ...r })); onChanged && onChanged(r) ; load() }
  const link = async m => {
    try {
      const r = await apiPost(`/api/cases/${k.id}/file-info`, { old_files: [...info.old_file_nos, m.fileNo] })
      toast(`Linked old file ${m.fileNo} · returning client`, 'check')
      saved(r)
    } catch (e) { toast(e.message, 'alert') }
  }
  const none = !info.file_types.length
  const first = info.possible[0]
  return (
    <>
      {info.can_edit && none && k.status !== 'link_shared' && (
        <Note icon="info" tone="amber"><b>File type not set.</b> Choose Standard, Itemized, 1040-NR, Schedule C/E, ITIN or business before the estimate is prepared. <a className="lnk" onClick={() => setDialog('type')}>Set file type</a></Note>
      )}
      {info.can_edit && first && (
        <Note icon="bolt" tone="blue"><b>Looks like a returning client.</b> {first.fileNo} (tax year {first.year}, {first.name}) · matched by {first.why}. <a className="lnk" onClick={() => link(first)}>Link as old file</a>
          {info.possible.length > 1 && <span className="muted"> · {info.possible.length - 1} more: {info.possible.slice(1, 4).map(m => <a key={m.fileNo} className="lnk" style={{ marginLeft: 6 }} onClick={() => link(m)}>{m.fileNo}</a>)}</span>}</Note>
      )}
      <div className="kv" style={{ marginTop: 8 }}>
        <div className="row sb"><span className="muted">File type</span><span style={{ textAlign: 'right' }}>{none ? <span className="muted">Not set</span> : info.file_types.join(', ')}{info.can_edit && <> <a className="lnk" style={{ fontSize: 12 }} onClick={() => setDialog('type')}>{none ? 'Set' : 'Edit'}</a></>}</span></div>
        <div className="row sb"><span className="muted">Return</span><span style={{ textAlign: 'right' }}>{info.return_kind === 'AMD' ? 'Amendment' : info.return_kind === 'REG' ? 'Regular' : ((info.return_kinds || []).find(k => k.code === info.return_kind)?.label || info.return_kind)}{info.extension_filed ? ' · extension filed' : ''}{info.can_edit && <> <a className="lnk" style={{ fontSize: 12 }} onClick={() => setDialog('kind')}>Edit</a></>}</span></div>
        {info.file_no && <div className="row sb"><span className="muted">File no</span><span className="mono b fno" style={{ textAlign: 'right' }}>{info.file_no}{info.can_edit_numbers && <> <a className="lnk" style={{ fontSize: 12, fontFamily: 'inherit', fontWeight: 400 }} onClick={() => setDialog('no')}>Correct</a></>}</span></div>}
        <div className="row sb"><span className="muted">Last year’s file no</span><span className="mono fno" style={{ fontSize: 12.5, textAlign: 'right' }}>{info.previous ? <>{info.previous.fileNo} <span className="muted">({info.previous.year})</span>{info.previous.caseId && <> <a className="lnk" style={{ fontFamily: 'inherit' }} onClick={() => onGo('case/' + info.previous.caseId)}>Open</a></>}</> : '—'}</span></div>
        {info.can_edit_numbers && <div className="row sb"><span className="muted">Earlier file numbers</span><span style={{ fontSize: 12.5, textAlign: 'right' }}>{info.old_file_nos.length ? info.old_file_nos.length + ' linked' : 'None'} <a className="lnk" style={{ fontSize: 12 }} onClick={() => setDialog('old')}>{info.old_file_nos.length ? 'Edit' : 'Add'}</a></span></div>}
      </div>
      {info.history.length > 1 && (
        <div style={{ marginTop: 10 }}>
          <div className="muted" style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase', marginBottom: 4 }}>File history</div>
          {info.history.map(h => (
            <div key={h.fileNo} style={{ fontSize: 12.5, padding: '3px 0' }}>
              <b>{h.year || 'Earlier'}</b> · <span className="mono fno">{h.fileNo}</span>{h.current ? <span className="muted"> · this file</span> : h.caseId ? <> · <a className="lnk" onClick={() => onGo('case/' + h.caseId)}>Open</a></> : null}
              <div className="muted" style={{ fontSize: 11.5 }}>{h.status}{h.ret && !h.current ? ' · ' + h.ret : ''}{h.fileTypes?.length ? ' · ' + h.fileTypes.join(', ') : ''}{h.refund ? ' · refund: ' + h.refund : ''}</div>
              {!h.current && (h.agent || h.cpa) && <div style={{ fontSize: 11.5 }}><span className="muted">Handled by </span>{[h.agent && 'Agent ' + h.agent, h.cpa && 'CPA ' + h.cpa].filter(Boolean).join(' · ')}</div>}
              {h.note && <div className="muted" style={{ fontSize: 11.5 }}>{h.note}</div>}
            </div>
          ))}
        </div>
      )}
      {dialog === 'type' && <TypeModal info={info} id={k.id} onClose={() => setDialog(null)} onSaved={saved} />}
      {dialog === 'kind' && <KindModal info={info} id={k.id} onClose={() => setDialog(null)} onSaved={saved} />}
      {dialog === 'no' && <NoModal info={info} id={k.id} onClose={() => setDialog(null)} onSaved={r => { saved(r); window.dispatchEvent(new Event('tx:case-changed')) }} />}
      {dialog === 'old' && <OldModal info={info} id={k.id} onClose={() => setDialog(null)} onSaved={saved} />}
    </>
  )
}
