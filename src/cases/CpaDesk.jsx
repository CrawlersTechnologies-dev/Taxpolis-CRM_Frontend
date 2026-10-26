import { Kpis } from '../demo/parts'
import { CaseTable, useCases } from './parts'

// CPA desk: quote approved cases, file paid cases, close cases once the signature is verified.
export default function CpaDesk({ head, me, onGo }) {
  const { mine: K } = useCases(me)
  const sec = (title, list, empty) => <CaseTable key={title} title={title} rows={list} onGo={onGo} empty={empty || 'Nothing here'} sub={`${list.length} case${list.length === 1 ? '' : 's'}`} />
  const by = s => K.filter(k => k.status === s)
  return (
    <>
      {head()}
      <Kpis items={[{ l: 'To quote', v: by('cpa_review').length }, { l: 'Filing work', v: by('in_progress').length },
        { l: 'Ready to file', v: by('verified').length }, { l: 'Closed', v: by('closed').length }]} />
      <div className="stack">
        {sec('1 · Review documents and quote', by('cpa_review'), 'Approved cases from Process appear here.')}
        {sec('2 · Filing work (payment confirmed)', by('in_progress'), 'Cases appear here after billing confirms payment.')}
        {sec('3 · Ready to file (signature verified)', by('verified'), 'Support verifies signatures before cases land here.')}
        {sec('Waiting on billing, client or support', K.filter(k => ['billing', 'invoiced', 'paid', 'esign', 'filed'].includes(k.status)))}
      </div>
    </>
  )
}
