import { useEffect, useState } from 'react'
import { apiGet, apiPut } from '../api'
import { Empty, Panel, Pill, toast } from '../ui'

// Mobile numbers: which teams see clients' full mobile numbers. The server hides the number before it reaches the browser. Owner only.
export default function MobileNumbers({ head }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/admin/phone-visibility').then(setD, setError) }, [])

  if (error) return <>{head()}<Empty title="Mobile number settings aren’t available">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 260 }} /></>

  const set = async (team, mode) => {
    try {
      setD(await apiPut('/api/admin/phone-visibility', { role: team.role, mode }))
      toast(`Saved · ${team.label}: ${d.modes.find(m => m.key === mode).label}`, 'lock')
    } catch (e) { toast(e.message, 'alert') }
  }
  const setCopy = async (team, copy) => {
    try {
      setD(await apiPut('/api/admin/phone-visibility', { role: team.role, copy }))
      toast(`Saved · ${team.label} ${copy ? 'can copy numbers' : 'can’t copy numbers'}`, 'lock')
    } catch (e) { toast(e.message, 'alert') }
  }

  const setEmailCopy = async (team, email_copy) => {
    try {
      setD(await apiPut('/api/admin/phone-visibility', { role: team.role, email_copy }))
      toast(`Saved · ${team.label} ${email_copy ? 'can copy emails' : 'can’t copy emails'}`, 'lock')
    } catch (e) { toast(e.message, 'alert') }
  }

  const setAnswers = async (team, signup_answers) => {
    try {
      setD(await apiPut('/api/admin/phone-visibility', { role: team.role, signup_answers }))
      toast(`Saved · ${team.label} ${signup_answers ? 'see the sign-up answers too' : 'see only the regular details'}`, 'eye')
    } catch (e) { toast(e.message, 'alert') }
  }

  return (
    <>
      {head()}
      <div className="grid g31" style={{ alignItems: 'start' }}>
        <div className="stack">
          <Panel title="Who sees client mobile numbers">
            {d.teams.map(t => (
              <div className="pc-row" key={t.role}>
                <div className="t"><b>{t.label}</b><span>Shows as: <span className="mono">{t.example}</span>{t.default ? '' : ' · changed from the default'}</span></div>
                <select className="inp" aria-label={t.label} style={{ height: 34, width: 'auto' }} value={t.mode} onChange={e => set(t, e.target.value)}>{d.modes.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}</select>
                <label className="row" style={{ gap: 6, fontSize: 12.5, whiteSpace: 'nowrap' }} title="Select, copy and drag the number out of the CRM"><input type="checkbox" checked={t.copy} aria-label={t.label + ' can copy numbers'} onChange={e => setCopy(t, e.target.checked)} />Can copy numbers</label>
                <label className="row" style={{ gap: 6, fontSize: 12.5, whiteSpace: 'nowrap' }} title="Select and copy client email addresses"><input type="checkbox" checked={!!t.email_copy} aria-label={t.label + ' can copy emails'} onChange={e => setEmailCopy(t, e.target.checked)} />Can copy emails</label>
              </div>
            ))}
            <div className="pc-row"><div className="t"><b>Owner / Admin</b><span>Always sees the full number</span></div><Pill tone="green">Full number</Pill></div>
          </Panel>
          <Panel title="What each team sees of a client’s sign-up">
            <div className="fg2" style={{ fontSize: 12.5, marginBottom: 6 }}>When a client signs up themselves they answer questions: marital status, visa, state, spouse, kinds of income and expenses. Choose who sees those answers on the lead page. Regular details (name, phone, email, visa, state) are always shown as set above.</div>
            {d.teams.map(t => (
              <div className="pc-row" key={'a' + t.role}>
                <div className="t"><b>{t.label}</b><span>{t.signup_answers ? 'Sees the regular details and the sign-up answers' : 'Sees only the regular details, like before'}</span></div>
                <select className="inp" aria-label={t.label + ' sign-up answers'} style={{ height: 34, width: 'auto' }} value={t.signup_answers ? 'all' : 'regular'} onChange={e => setAnswers(t, e.target.value === 'all')}>
                  <option value="regular">Regular details only</option>
                  <option value="all">Regular details + sign-up answers</option>
                </select>
              </div>
            ))}
            <div className="pc-row"><div className="t"><b>Owner / Admin</b><span>Always sees everything</span></div><Pill tone="green">All details</Pill></div>
          </Panel>
        </div>
        <div className="stack">
          <Panel title="How it works">
            <div className="fg2" style={{ fontSize: 13, lineHeight: 1.55 }}>
              The number is hidden on the server, so it never reaches that person’s browser. It applies on lead lists and pages, case pages, the Billing call list, Conversations and the WhatsApp inbox.<br /><br />
              <b>Last 4 digits</b> is enough to confirm the client on a call. <b>Hidden</b> shows no digits at all.<br /><br />
              People who can’t see numbers also can’t find a lead by typing its number into search.<br /><br />
              <b>Can copy numbers</b> and <b>Can copy emails</b> are separate: you can let a team copy emails while numbers stay locked (no team can until you allow it). A hidden or last-4 number has nothing to copy.<br /><br />
              A masked number can’t be dialled or opened in WhatsApp from the CRM until the phone system is connected.<br /><br />
              Every change is saved in the audit log.
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
