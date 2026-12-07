import { useCallback, useState } from 'react'
import { apiGet, apiPut } from '../api'
import { Modal } from '../ui'
import UploadQuestionnaire from '../UploadQuestionnaire.jsx'

// "Take details": the agent fills in the client's tax questionnaire while talking to them. It is the client's own form,
// saved to the same place (encrypted), so what the agent types is what the client would see in their link.
export default function TakeDetails({ lead, onClose, onChanged }) {
  const base = `/api/cases/${lead.case.id}/questionnaire/fill`
  const call = useCallback((method, _token, _path, _form, body) => (method === 'GET' ? apiGet(base) : apiPut(base, body)), [base])
  const [locked, setLocked] = useState(false)
  return (
    <Modal title={`Take details · ${lead.name}`} submit={null} wide portal onClose={onClose}>
      <UploadQuestionnaire call={call} token="agent" locked={locked} lockedLabel="Locked · return filed"
        title="Client details" intro={`You are filling this in for ${lead.name} while you talk. Answers are saved as you go and stored encrypted; SSN and ITIN numbers show masked once saved. Never read a number out on a message or write it in remarks.`}
        onData={r => setLocked(r.editable === false)} onComplete={() => onChanged?.()} />
    </Modal>
  )
}
