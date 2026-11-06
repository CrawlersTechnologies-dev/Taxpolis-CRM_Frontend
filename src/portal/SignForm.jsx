import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Modal, Note, Panel, Pill, toast } from '../ui'

// Letters, spaces, hyphens, apostrophes and dots only.
const clean = s => String(s || '').replace(/[^A-Za-zÀ-ɏ .'’-]/g, '').replace(/\s{2,}/g, ' ').slice(0, 60)
const ready = s => /\s/.test(s.trim()) && s.replace(/[\s.'’-]/g, '').length >= 3

// Form 8879 in the portal: read it, type your full legal name, tick the box. The name must match the one on the return;
// the expected name is never shown, and five wrong tries pause signing until Support confirms who you are.
function SignModal({ d, k, onClose, onDone }) {
  const [name, setName] = useState('')
  const [agree, setAgree] = useState(false)
  const [hint, setHint] = useState('Use the same first and last name that is on your tax return.')
  return (
    <Modal title="Form 8879 · IRS e-file signature authorization" submit="Sign" onClose={onClose} onSubmit={async () => {
      if (!ready(name)) return 'Type your first and last name.'
      if (!agree) return 'Tick the box to agree.'
      try {
        const r = await apiPost(`/api/portal/sign/${k.id}`, { name: name.trim(), agree: true })
        toast('Signed · thank you. We’ll finish filing now.')
        onDone(r)
      } catch (e) {
        if (e.data?.locked) { onDone({ ...d, locked: true, can_sign: false }); return false }
        return e.message
      }
    }}>
      <div style={{ background: 'var(--surface)', borderRadius: 10, padding: 14, fontSize: 12.5, maxHeight: 200, overflow: 'auto' }}>
        <b>Tax Year {d.tax_year} · {d.return_type}</b><br /><br />{d.text}
      </div>
      <div className="field">
        <label htmlFor="sg">Type your full legal name to sign</label>
        <input className="inp" id="sg" autoComplete="off" spellCheck={false} maxLength={60} placeholder="First and last name, as on your return" value={name} data-noenter
          onChange={e => { const c = clean(e.target.value); setName(c); setHint(c !== e.target.value ? 'Only letters, spaces, hyphens and apostrophes.' : !c.trim() ? 'Use the same first and last name that is on your tax return.' : ready(c) ? '✓ First and last name entered' : 'Add your last name') }}
          onPaste={e => { e.preventDefault(); toast('Please type your name to sign', 'alert') }} />
        <div className="muted" style={{ fontSize: 12, marginTop: 5 }}>{hint}</div>
        <div style={{ fontFamily: '"Brush Script MT","Segoe Script","Lucida Handwriting",cursive', fontSize: 26, borderBottom: '1px solid var(--line)', minHeight: 40, margin: '2px 0 8px' }} aria-hidden="true">{name}</div>
      </div>
      <label><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} /> I agree my typed name is my legal electronic signature.</label>
      <div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{d.tries_left < 5 ? `${d.tries_left} attempt${d.tries_left === 1 ? '' : 's'} left. ` : ''}Signing is saved with the time in your case record.</div>
    </Modal>
  )
}

export default function SignForm({ k, onSigned }) {
  const [d, setD] = useState(null)
  const [open, setOpen] = useState(false)
  useEffect(() => { apiGet(`/api/portal/sign/${k.id}`).then(setD, () => setD(null)) }, [k.id, k.status])
  if (!d) return null
  if (d.status !== 'sent') return null
  return (
    <>
      <Panel title="Sign your return" right={d.locked ? <Pill tone="amber">Paused</Pill> : <Pill tone="blue" dot>Waiting for you</Pill>}>
        {d.locked ? (
          <Note icon="lock" tone="warn">Signing is paused to protect your return. Our Support team will contact you to confirm your identity and then you can sign.</Note>
        ) : (
          <>
            <div className="fg2" style={{ fontSize: 13 }}>Your return is ready. Sign Form 8879 so we can file it with the IRS.{d.summary && <> <span className="muted">{d.summary}</span></>}</div>
            <button className="btn pri" style={{ marginTop: 10 }} onClick={() => setOpen(true)}>Review and sign Form 8879</button>
          </>
        )}
      </Panel>
      {open && <SignModal d={d} k={k} onClose={() => setOpen(false)} onDone={r => { setD(r); setOpen(false); onSigned?.() }} />}
    </>
  )
}
