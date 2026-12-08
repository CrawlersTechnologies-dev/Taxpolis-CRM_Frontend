import { useEffect, useState } from 'react'
import { apiGet } from '../api'
import { Pill } from '../ui'

// Whether each open file has the client's refund bank (or a paper cheque), from the server. Keyed by case id.
export function useBankFlags() {
  const [flags, setFlags] = useState({})
  useEffect(() => { apiGet('/api/cases/cpa-flags').then(setFlags, () => {}) }, [])
  return flags
}

export function BankCell({ fl }) {
  if (!fl) return <span className="muted">—</span>
  if (fl.cheque) return <Pill tone="blue">Paper cheque</Pill>
  return fl.bank_missing ? <Pill tone="amber">Missing</Pill> : <span className="muted">On file</span>
}
