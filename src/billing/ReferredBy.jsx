import { useEffect, useState } from 'react'
import { apiGet, apiPost } from '../api'
import { Field, Modal, Pill, toast } from '../ui'

// The "Referred by" line on a lead: who gave this person their referral code, and a button to record it.
export default function ReferredBy({ lead }) {
  const [r, setR] = useState(null)
  const [open, setOpen] = useState(false)
  useEffect(() => { apiGet(`/api/leads/${lead.lead_id}/referral`).then(setR, () => setR(null)) }, [lead.lead_id])
  if (!r) return null
  return (
    <>
      <div><div className="k">Referred by</div><div className="v">
        {r.referrer ? <>{r.referrer.name} <span className="mono muted">{r.referrer.code}</span>{r.referrer.paid && <> <Pill tone="green">Reward paid</Pill></>}</> : '—'}
        {r.can_set && <> <a className="lnk" style={{ fontSize: 12 }} onClick={() => setOpen(true)}>{r.referrer ? 'Change' : 'Add referral code'}</a></>}
      </div></div>
      {open && (
        <Modal title="Who referred this person?" submit="Save" onClose={() => setOpen(false)} onSubmit={async v => {
          if (!v.code.trim()) return 'Enter the referral code.'
          setR(await apiPost(`/api/leads/${lead.lead_id}/referral`, { code: v.code.trim() }))
          toast('Referral recorded')
        }}>
          <Field label="Referral code"><input className="inp mono" name="code" placeholder="e.g. REF2101" /></Field>
          <div className="muted" style={{ fontSize: 12 }}>Each client has a referral code (on their case). When this person’s payment is confirmed, the referrer earns a reward.</div>
        </Modal>
      )}
    </>
  )
}
