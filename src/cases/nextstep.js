import { canAct, docsUp, inStage, invPaid, invTotal, money } from '../caseutil'
import { ST } from '../caseutil'

const DAY = 86400000
const AGE = t => { const d = Date.now() - t; return d < 3600000 ? Math.max(1, Math.round(d / 60000)) + 'm ago' : d < DAY ? Math.round(d / 3600000) + 'h ago' : Math.round(d / DAY) + 'd ago' }

// What happens next on a case, in words, and which team does it. "mine" when it is this person's turn; "late" turns it red.
export function nextStep(k, me) {
  const s = k.status
  const fn = (k.clientName || 'the client').split(' ')[0]
  const o = { who: ST[s]?.owner || null, text: '', late: false, mine: !!me && canAct(k, me) }
  const due = k.invoice && !k.feeHidden ? invTotal(k) - invPaid(k) : null
  const e = k.esign || {}
  switch (s) {
    case 'link_shared':
      if (k.docsIn) { o.who = 'agent'; o.text = `Review ${fn}’s documents (${k.docsIn.n} in) and send to Process`; o.late = Date.now() - k.docsIn.t > 4 * 3600000; o.mine = !!me && me.role === 'caller' && k.agentId === me.profile_id } else o.text = `Get ${fn} to upload documents (${docsUp(k)}/${k.docs.length} in)`
      break
    case 'submitted': o.text = k.cpaBack ? `CPA sent it back: ${k.cpaBack.remarks} · ${k.cpaBack.want === 'agent' ? 'return it to the agent' : 'check it and send it back'}` : 'Check the documents, then approve and assign a CPA or return to the agent'; o.late = !!k.cpaBack && Date.now() - Date.parse(k.cpaBack.at) > 8 * 3600000; break
    case 'returned': { const rv = (k.reviews || []).slice(-1)[0]; o.text = 'Fix what Process returned' + (rv?.remarks ? ': ' + rv.remarks : ''); break }
    case 'resubmission': o.text = `Waiting for ${fn} to re-upload (${docsUp(k)}/${k.docs.length})`; break
    case 'cpa_review': o.text = 'Prepare the tax estimate and quote'; break
    case 'billing': o.text = `Send ${fn} the estimate and payment link`; break
    case 'invoiced': o.text = `Waiting for ${fn} to pay` + (due != null ? ' ' + money(due) : '') + (k.invoice?.sharedAt ? ' · link sent ' + AGE(k.invoice.sharedAt) : ''); o.late = !!(k.invoice?.sharedAt && Date.now() - k.invoice.sharedAt > 3 * DAY); break
    case 'paid': o.text = 'Confirm the payment and move the file to the CPA'; break
    case 'in_progress': o.text = 'Prepare the return for signature'; break
    case 'esign':
      if (e.status === 'signed') o.text = `Verify ${fn}’s signature so the CPA can file`
      else if (!e.sentAt) o.text = `Send Form 8879 to ${fn} to sign`
      else { const n = (e.contacts || []).length; o.text = `Get ${fn} to sign Form 8879 · sent ${AGE(e.sentAt)}` + (n ? ` · ${n} contact${n > 1 ? 's' : ''}` : ' · not called yet'); o.late = Date.now() - e.sentAt > 2 * DAY }
      break
    case 'verified': o.text = 'File the return with the IRS'; break
    case 'filed': o.text = k.irs?.informed?.length ? 'Close the case' : `Tell ${fn} the return is filed, then close`; break
    case 'closed': o.text = 'Done'; o.who = null; break
    default: o.text = ST[s]?.label || s
  }
  if (!o.late && s !== 'closed' && Date.now() - k.statusSince > 3 * DAY && inStage(k)) o.late = Date.now() - k.statusSince > 5 * DAY
  return o
}
