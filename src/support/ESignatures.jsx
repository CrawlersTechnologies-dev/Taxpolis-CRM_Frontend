import { isLate } from '../caseutil'
import { Kpis } from '../parts'
import { Panel, ago } from '../ui'
import { CaseTable, useCases } from '../cases/parts'

// E-signatures (Support): contact clients to sign, then verify the signature so the CPA can file.
export default function ESignatures({ head, me, onGo }) {
  const { mine: esign } = useCases(me, { status: 'esign' })
  const { total: verified } = useCases(me, { status: 'verified,filed,closed', sinceDays: 14, page: 1, pageSize: 1 }) // only the count is needed
  const P = esign.filter(k => k.esign.status !== 'signed')
  const Sg = esign.filter(k => k.esign.status === 'signed')
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'Waiting for signature', v: P.length, d: `${P.filter(isLate).length} over 3 days` }, { l: 'Signed · verify', v: Sg.length },
        { l: 'Verified (14 days)', v: verified }, { l: 'Contacts logged', v: P.reduce((a, k) => a + k.esign.contacts.length, 0) }]} />
      <div className="stack">
        <CaseTable title="Signed · verify now" rows={Sg} onGo={onGo} empty="Nothing to verify" extra={[{ h: 'Signed', cell: k => ago(k.esign.signedAt) }]} />
        <CaseTable title="Waiting for the client to sign" rows={P} onGo={onGo} empty="No pending signatures" extra={[
          { h: 'Contacts', cell: k => <span className="num">{k.esign.contacts.length}</span> },
          { h: 'CPA note', cell: k => <span className="muted" style={{ whiteSpace: 'normal' }}>{k.supportNote}</span> }]} />
        {!esign.length && <Panel><div className="muted" style={{ fontSize: 12.5 }}>Cases appear here when a CPA marks filing work complete.</div></Panel>}
      </div>
    </>
  )
}
