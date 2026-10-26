import { defineDemo } from './store'
import { makeDemoLeads } from './people'
import { buildCases } from './cases'
import { buildSupport } from './support'
import { buildDocFields, buildFirms, buildPerms, buildSources } from './admin'
import { buildRevHistory } from '../owner/shared'
import { buildTaxSheets } from '../portal/MyDetails'
import { buildOffers, buildPastCases, buildPhVis, buildPortalCfg } from './admin2'
import { buildAdvances, buildAppraisals, buildAttendance, buildEmployees, buildLeaves, buildLetters, buildLiveAttendance, buildPunches, buildShifts, buildSlips, defaultBreakPolicy } from './hr'
import { buildAudit, buildIncidents, buildLogins, buildWarnings, defaultRules } from './compliance'

// One generated set, shared: the Dialer, Analytics and Referrals read the same people.
let people
const shared = () => {
  if (!people) {
    people = makeDemoLeads()
    people.cases = buildCases(people.cases, people.leads) // adds the workflow fields and a few more cases
  }
  return people
}
defineDemo('leads', () => shared().leads)
defineDemo('cases', () => shared().cases)
defineDemo('refAsks', () => shared().asks)
let support
const supportData = () => (support ||= buildSupport(shared().cases, shared().leads))
defineDemo('tickets', () => supportData().tickets)
defineDemo('waChats', () => supportData().chats)
defineDemo('kb', () => supportData().kb)
defineDemo('templates', () => supportData().templates)
defineDemo('integrations', () => supportData().integrations)
defineDemo('threads', () => supportData().threads)
defineDemo('tchat', () => supportData().tchat)
defineDemo('bookings', () => [])

let hr
const hrData = () => {
  if (!hr) {
    const emps = buildEmployees(), attLog = buildAttendance(), live = buildLiveAttendance(), policy = defaultBreakPolicy(), advances = buildAdvances()
    hr = { emps, attLog, live, policy, advances, slips: buildSlips(emps, attLog, live, policy, advances), letters: buildLetters(emps), appr: buildAppraisals(), leaves: buildLeaves() }
  }
  return hr
}
defineDemo('hrEmps', () => hrData().emps)
defineDemo('hrAtt', () => hrData().attLog)
defineDemo('hrLive', () => hrData().live)
defineDemo('hrPolicy', () => hrData().policy)
defineDemo('hrAdv', () => hrData().advances)
defineDemo('hrSlips', () => hrData().slips)
defineDemo('hrLetters', () => hrData().letters)
defineDemo('hrAppr', () => hrData().appr)
defineDemo('hrLeaves', () => hrData().leaves)
defineDemo('hrShifts', buildShifts)
defineDemo('hrPunch', buildPunches)
defineDemo('hrLoc', () => ({ block: true }))
defineDemo('perms', buildPerms)
defineDemo('customRoles', () => ({}))
defineDemo('docFields', buildDocFields)
defineDemo('linkState', () => ({}))
defineDemo('srcIds', buildSources)
defineDemo('firms', buildFirms)
defineDemo('pastCases', buildPastCases)
defineDemo('portalCfg', buildPortalCfg)
defineDemo('phVis', buildPhVis)
defineDemo('refOffers', buildOffers)
defineDemo('revHistory', buildRevHistory)
defineDemo('portalUi', () => ({ caseId: null, dismissed: [] }))
defineDemo('taxSheets', () => buildTaxSheets(shared().cases))
defineDemo('cmpUi', () => ({ st: 'open', who: '', sel: null, unit: null })) // what the Compliance screens pass to each other
defineDemo('cmpRules', defaultRules)
defineDemo('cmpReview', () => ({}))
defineDemo('warnings', buildWarnings)
defineDemo('logins', buildLogins)
defineDemo('audit', buildAudit)
defineDemo('incidents', buildIncidents)
defineDemo('refRule', () => ({ amount: 50, cap: 0, trigger: 'paid when the referred client’s payment is confirmed', defaultCommission: 10 }))
defineDemo('refPaid', () => ['L-1010']) // referred leads whose reward has already been paid out
defineDemo('dialSession', () => ({ calls: 0, conn: 0, talk: 0, qs: ['new', 'no_answer', 'callback', 'interested'], due: false, auto: false, done: [] }))

// Sample data for the screens that aren't connected to the backend yet.
// Each phase adds its own lists here; shared people and cases come first.

const QL = [
  ['Important tax tools', 'IRS Online Account', 'https://www.irs.gov/your-account', 'user'],
  ['Important tax tools', 'Where’s My Refund?', 'https://www.irs.gov/wheres-my-refund', 'search'],
  ['Important tax tools', 'Get Your Tax Transcript', 'https://www.irs.gov/individuals/get-transcript', 'file'],
  ['Important tax tools', 'IRS Direct Pay', 'https://www.irs.gov/payments/direct-pay', 'receipt'],
  ['Important tax tools', 'Tax Withholding Estimator', 'https://www.irs.gov/individuals/tax-withholding-estimator', 'chart'],
  ['Important tax tools', 'Find an IRS Office', 'https://www.irs.gov/help/contact-your-local-irs-office', 'map'],
  ['Important tax tools', 'Authorized IRS E-File Providers', 'https://www.irs.gov/e-file-providers/authorized-irs-e-file-providers-for-individuals', 'shield'],
  ['Important tax tools', 'Tax Preparer Directory', 'https://www.irs.gov/tax-professionals/understanding-tax-return-preparer-credentials-and-qualifications', 'user'],
  ['Important tax tools', 'IRS Tax Tools', 'https://www.irs.gov/help/tools', 'gear'],
  ['Important tax tools', 'IRS Free File', 'https://www.irs.gov/filing/free-file-do-your-federal-taxes-for-free', 'file'],
  ['Important tax tools', 'IRS Forms & Instructions', 'https://www.irs.gov/forms-instructions', 'folder'],
  ['Important tax tools', 'Interactive Tax Assistant', 'https://www.irs.gov/help/ita', 'info'],
  ['Popular tax forms', 'Form 1040 · Individual Income Tax Return', 'https://www.irs.gov/pub/irs-pdf/f1040.pdf', 'file'],
  ['Popular tax forms', 'Form W-2 · Wage and Tax Statement', 'https://www.irs.gov/pub/irs-pdf/fw2.pdf', 'file'],
  ['Popular tax forms', 'Schedule 1 · Additional Income and Adjustments', 'https://www.irs.gov/pub/irs-pdf/f1040s1.pdf', 'file'],
  ['Popular tax forms', 'Schedule 2 · Additional Taxes', 'https://www.irs.gov/pub/irs-pdf/f1040s2.pdf', 'file'],
  ['Popular tax forms', 'Schedule 3 · Additional Credits and Payments', 'https://www.irs.gov/pub/irs-pdf/f1040s3.pdf', 'file'],
  ['Popular tax forms', 'Form 1040-X · Amended Return', 'https://www.irs.gov/forms-pubs/about-form-1040x', 'file'],
  ['Need help?', 'Contact Taxpolis', 'https://taxpolis.com/contact-us.php', 'mail'],
]

defineDemo('qlinks', () => QL.map(([g, l, u, i], n) => ({ id: 'q' + n, g, l, u, i, on: true })))
