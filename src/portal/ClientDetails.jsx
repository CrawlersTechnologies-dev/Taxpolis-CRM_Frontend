import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Empty, Note, Panel } from '../ui'
import TaxNotes from './TaxNotes.jsx'
import TextMessages from './TextMessages.jsx'

// My details (client portal): the contact details Taxpolis has on file. The SSN and bank account show only their last four digits.
export default function ClientDetails({ head, onGo }) {
  const [d, setD] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => { apiGet('/api/portal/details').then(setD, setError) }, [])

  if (error) return <>{head()}<Empty title="Couldn’t load your details">{error.message}</Empty></>
  if (!d) return <>{head()}<div className="skel" style={{ height: 300 }} /></>
  const row = (a, b) => <div className="row sb" key={a}><span className="muted">{a}</span><span style={{ textAlign: 'right', maxWidth: '62%' }}>{b || '—'}</span></div>

  return (
    <>
      {head()}
      {d.people.length === 0 && <Empty title="No details on file yet">Your agent will add them when your case is opened.</Empty>}
      {d.people.map(p => (
        <div key={p.email + p.name} style={{ marginBottom: 16 }}>
          <Panel title={p.name}>
            <div className="cdf-sum">
              {row('Email', p.email)}{row('Phone', p.phone)}{row('State', p.state)}{row('Visa', p.visa)}
              {row('Social Security number', p.ssn_last4 ? '•••-••-' + p.ssn_last4 : 'Not on file')}
              {row('Bank account for your refund', p.bank_last4 ? `${p.bank_name ? p.bank_name + ' ' : ''}••••${p.bank_last4}` : 'Not on file')}
            </div>
          </Panel>
        </div>
      ))}
      <TextMessages />
      <TaxNotes />
      <div style={{ height: 14 }} />
      <Note icon="lock">Your SSN and bank details are stored encrypted and never shown in full here. Something out of date? <a className="au-link" onClick={() => onGo('phelp')}>Tell our support team</a> and we will update it.</Note>
    </>
  )
}
