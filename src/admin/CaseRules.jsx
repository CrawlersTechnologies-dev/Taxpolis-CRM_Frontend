import { useEffect, useState } from 'react'
import { apiGet, apiPut } from '../api'
import { Empty, Note, Panel, Pill, ago, toast } from '../ui'

const Switch = ({ on, label, onChange, disabled }) => <label className="sw"><input type="checkbox" aria-label={label} checked={on} disabled={disabled} onChange={e => onChange(e.target.checked)} /><span /></label>

// Case rules: how cases move. The Owner decides whether a new client's case has to wait for the completed questionnaire before the staff steps.
export default function CaseRules({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => { apiGet('/api/admin/case-rules').then(setD, setError) }, [])

  if (error) return <>{head()}<Empty title="Case rules aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 220 }} /></>

  const on = d.questionnaire_required
  const set = async value => {
    setBusy(true)
    try {
      setD(await apiPut('/api/admin/case-rules', { questionnaire_required: value }))
      toast(value ? 'The questionnaire is required again' : 'The questionnaire is no longer required')
    } catch (e) { toast(e.message, 'alert') }
    setBusy(false)
  }

  return (
    <>
      {head()}
      <div style={{ maxWidth: 760 }}>
        <Panel title="Questionnaire" right={<Pill tone={on ? 'amber' : 'green'}>{on ? 'Required' : 'Not required'}</Pill>}>
          <div className="pc-row">
            <div className="t">
              <b>A new client’s case waits for the completed questionnaire</b>
              <span>When this is on, Process, the CPA and Billing can’t move a new client’s case forward until every required question is answered. Returning clients, whose case has old file numbers, never wait.</span>
            </div>
            <Switch on={on} label="Questionnaire required before the staff steps" disabled={busy} onChange={set} />
          </div>
          {!on && <Note icon="alert" tone="amber"><b>Cases move on without the questionnaire.</b> Staff can send a case to Process review and on to the next steps even if the client has not answered the questions. Turn this back on if the questions are needed for the return.</Note>}
          <div className="muted" style={{ fontSize: 12, marginTop: 10 }}>
            {d.chosen ? <>Last changed by {d.changed_by || 'the Owner'} {d.changed_at ? ago(new Date(d.changed_at).getTime()) : ''}. Every change is in the audit log.</> : <>Not changed here yet, so the server’s own setting applies ({d.default ? 'required' : 'not required'}). Every change made here is in the audit log.</>}
          </div>
        </Panel>
      </div>
    </>
  )
}
