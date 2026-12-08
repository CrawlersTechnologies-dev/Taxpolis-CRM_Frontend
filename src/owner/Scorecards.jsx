import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { DataTable } from '../parts'
import { Avatar, Empty, Note } from '../ui'
import PersonPopup from '../boards/PersonPopup.jsx'

const TEAM = { caller: 'Calling agent', process: 'Document process', cpa: 'CPA', billing: 'Billing', support: 'Support' }

// Scorecards: output per person across the workflow, calculated live.
export default function Scorecards({ head, onGo }) {
  const [d, setD] = useState(null)
  const [who, setWho] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/owner/scorecards').then(setD, setError) }, [])

  if (error) return <>{head()}<Empty title="Couldn’t load scorecards">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  return (
    <>
      {head()}
      <Note>Compliance starts at 100 and loses 15 for each violation and 6 for each open flag from Call &amp; email review. Today shows whether the person has clocked in (from HR attendance).</Note>
      <DataTable rows={d.rows} empty="No team members yet" sub="Click a person to see their numbers, attendance and recent work." onRow={r => setWho(r.id)} cols={[
        { h: 'Person', cell: r => <span className="row gap4" style={{ flexWrap: 'nowrap' }}><Avatar name={r.name} small /><span className="nm">{r.name}</span></span> },
        { h: 'Team', cell: r => TEAM[r.role] || r.role },
        { h: 'Output', cell: r => r.output },
        { h: 'Today', cell: r => (r.today ? <span className={r.today === 'Present' ? 'ok' : 'bad'}>{r.today}</span> : <span className="muted">—</span>) },
        { h: 'Compliance', cell: r => <span className={'num b ' + (r.compliance < 80 ? 'bad' : r.compliance < 90 ? 'warn' : 'ok')}>{r.compliance}</span> },
      ]} />
      {who && <PersonPopup id={who} onGo={onGo} onClose={() => setWho(null)} />}
    </>
  )
}
