import { useEffect, useState } from 'react'
import { apiDownload, apiGet } from '../api'
import { Empty, Icon, Modal, Note, Panel, Pill, toast } from '../ui'

const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// On the case page: what the client answered in the tax questionnaire. SSN / ITIN numbers show only their last four digits;
// Owner, Process and CPA can open the full numbers, and every such view is recorded in the audit log.
const READ = ['owner', 'process', 'cpa', 'caller', 'support'] // the roles the server lets read it; the others are not asked
export default function QuestionnairePanel({ k, role }) {
  const [d, setD] = useState(null)
  const [open, setOpen] = useState(false)
  const [full, setFull] = useState(null)
  useEffect(() => { setD(null); if (!READ.includes(role)) { setD(false); return } apiGet(`/api/cases/${k.id}/questionnaire`).then(setD, () => setD(false)) }, [k.id, role])
  if (d === null || d === false) return null
  const q = d.questionnaire
  const shown = full || q

  const reveal = async () => {
    try { setFull((await apiGet(`/api/cases/${k.id}/questionnaire?reveal=1`)).questionnaire); toast('Full numbers shown · this view is logged', 'alert') } catch (e) { toast(e.message, 'alert') }
  }
  const close = () => { setOpen(false); setFull(null) }

  return (
    <>
      <Panel title="Client questionnaire" right={q ? <Pill tone={q.complete ? 'green' : 'amber'}>{q.complete ? 'Complete' : 'In progress'}</Pill> : <Pill>Not started</Pill>}>
        {q ? (
          <>
            <div className="fg2" style={{ fontSize: 13 }}>{q.sections.reduce((n, s) => n + s.rows.length, 0)} answers · last saved {fdt(q.updated_at)}</div>
            <div className="btns" style={{ marginTop: 10 }}><button className="btn sm" onClick={() => setOpen(true)}><Icon name="file" />View answers</button><button className="btn sm" title="SSN numbers are masked. The download is logged." onClick={() => apiDownload(`/api/cases/${k.id}/questionnaire/export`, `${k.id}_tax_notes.xlsx`).catch(e => toast(e.message, 'alert'))}><Icon name="down" />Excel</button></div>
          </>
        ) : <div className="fg2" style={{ fontSize: 13 }}>The client hasn’t started the questionnaire yet. It is on their upload page.</div>}
        {d.link_questions?.length > 0 && (
          <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 10 }}>
            <div className="b" style={{ fontSize: 13, marginBottom: 4 }}>Questions on the link</div>
            {d.link_questions.map((x, i) => (
              <div key={i} className="row sb" style={{ fontSize: 13, padding: '3px 0', gap: 12 }}>
                <span className="muted">{x.label}{!x.required && ' (optional)'}</span>
                <span style={{ textAlign: 'right' }}>{x.value ? (x.kind === 'date' ? new Date(x.value + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : x.value) : <span className={x.required ? 'warn' : 'muted'}>Not answered</span>}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
      {open && shown && (
        <Modal title={'Questionnaire · ' + k.clientName} submit="Close" onClose={close} onSubmit={() => {}}>
          <Note icon="lock">SSN and ITIN numbers are masked. {d.can_reveal ? 'Opening the full numbers is logged in the audit log.' : 'Your role can’t open the full numbers.'}</Note>
          {d.can_reveal && !full && <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={reveal}><Icon name="eye" />Show full SSN numbers</button>}
          {shown.sections.length ? shown.sections.map(s => (
            <div key={s.title}>
              <div className="sub-h">{s.title}</div>
              <div className="kv">
                {s.rows.map((r, i) => <div className="row sb" key={i} style={{ alignItems: 'flex-start', gap: 12 }}><span className="fg2" style={{ fontSize: 13 }}>{r.label}</span><b style={{ fontSize: 13, textAlign: 'right', fontWeight: 600 }}>{r.value}</b></div>)}
              </div>
            </div>
          )) : <Empty title="No answers yet" />}
        </Modal>
      )}
    </>
  )
}
