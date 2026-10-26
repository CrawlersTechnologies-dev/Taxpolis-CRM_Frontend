import './seeds.js'
import QuickLinks from '../admin/QuickLinks.jsx'
import Analytics from '../leads/Analytics.jsx'
import Dialer from '../leads/Dialer.jsx'
import Referrals from '../leads/Referrals.jsx'
import Billing from '../billing/Billing.jsx'
import BillingDialer from '../billing/BillingDialer.jsx'
import ReferralPayouts from '../billing/ReferralPayouts.jsx'
import HelpRequests from '../portal/HelpRequests.jsx'
import MyCase from '../portal/MyCase.jsx'
import MyDetails from '../portal/MyDetails.jsx'
import MyReferrals from '../portal/MyReferrals.jsx'
import PrevYears from '../portal/PrevYears.jsx'
import TaxTools from '../portal/TaxTools.jsx'
import DailyReport from '../owner/DailyReport.jsx'
import OwnerDashboard from '../owner/OwnerDashboard.jsx'
import Scorecards from '../owner/Scorecards.jsx'
import CpaFirms from '../admin/CpaFirms.jsx'
import CpaMove from '../admin/CpaMove.jsx'
import FiledArchive from '../admin/FiledArchive.jsx'
import MobileNumbers from '../admin/MobileNumbers.jsx'
import PortalControl from '../admin/PortalControl.jsx'
import ReferralRules from '../admin/ReferralRules.jsx'
import DocFields from '../admin/DocFields.jsx'
import DocLinks from '../admin/DocLinks.jsx'
import LeadIds from '../admin/LeadIds.jsx'
import Roles from '../admin/Roles.jsx'
import SheetImport from '../admin/SheetImport.jsx'
import Breaks from '../hr/Breaks.jsx'
import Leave from '../hr/Leave.jsx'
import LiveBoard from '../hr/LiveBoard.jsx'
import MyAttendance from '../hr/MyAttendance.jsx'
import MyHr from '../hr/MyHr.jsx'
import Shifts from '../hr/Shifts.jsx'
import Advances from '../hr/Advances.jsx'
import Appraisals from '../hr/Appraisals.jsx'
import Employees, { EmployeeProfile } from '../hr/Employees.jsx'
import Letters from '../hr/Letters.jsx'
import HrOverview from '../hr/Overview.jsx'
import Payroll from '../hr/Payroll.jsx'
import AgentActivity from '../compliance/AgentActivity.jsx'
import Archive from '../compliance/Archive.jsx'
import AuditLog from '../compliance/AuditLog.jsx'
import CallReview from '../compliance/CallReview.jsx'
import Incidents from '../compliance/Incidents.jsx'
import Warnings from '../compliance/Warnings.jsx'
import CommsMonitor from '../compliance/CommsMonitor.jsx'
import LeadWatch from '../compliance/LeadWatch.jsx'
import Overview from '../compliance/Overview.jsx'
import ResponseSla from '../compliance/ResponseSla.jsx'
import SignInMonitor from '../compliance/SignInMonitor.jsx'
import Conversations from '../comms/Conversations.jsx'
import TeamChat from '../comms/TeamChat.jsx'
import ESignatures from '../support/ESignatures.jsx'
import KnowledgeBase from '../support/KnowledgeBase.jsx'
import Templates from '../support/Templates.jsx'
import Tickets, { TicketPage } from '../support/Tickets.jsx'
import WhatsAppInbox from '../support/WhatsAppInbox.jsx'
import CasePage from '../cases/CasePage.jsx'
import CaseTracker from '../cases/CaseTracker.jsx'
import CpaDesk from '../cases/CpaDesk.jsx'
import CpaLeads from '../cases/CpaLeads.jsx'
import FiledReturns from '../cases/FiledReturns.jsx'
import Review from '../cases/Review.jsx'

// Detail pages on demo data, by the list screen they belong to ("case/TX-4101" lives under "cases").
export const DEMO_DETAIL = { cases: CasePage, tickets: TicketPage, hremp: EmployeeProfile }

// Screens that run on demo data (in the browser) until their backend is built.
// Each front-end phase adds its screens here, keyed by the screen id.
export const DEMO = {
  portal: MyCase,
  pdetails: MyDetails,
  pprev: PrevYears,
  phelp: HelpRequests,
  myrefs: MyReferrals,
  ptools: TaxTools,
  owner: OwnerDashboard,
  daily: DailyReport,
  scorecards: Scorecards,
  farchive: FiledArchive,
  cpamove: CpaMove,
  pcontrol: PortalControl,
  phvis: MobileNumbers,
  refrules: ReferralRules,
  roles: Roles,
  doclinks: DocLinks,
  docfields: DocFields,
  leadids: LeadIds,
  cpafirms: CpaFirms,
  sheetimp: SheetImport,
  hrbreak: Breaks,
  leave: Leave,
  liveboard: LiveBoard,
  shifts: Shifts,
  hrme: MyAttendance,
  myhr: MyHr,
  hrhome: HrOverview,
  hremp: Employees,
  hrletters: Letters,
  hrpay: Payroll,
  hradv: Advances,
  hrappr: Appraisals,
  cmpwarn: Warnings,
  callreview: CallReview,
  archive: Archive,
  audit: AuditLog,
  incidents: Incidents,
  cmphome: Overview,
  cmpcomms: CommsMonitor,
  cmpleads: LeadWatch,
  cmpsla: ResponseSla,
  cmpact: AgentActivity,
  cmplogins: SignInMonitor,
  esign: ESignatures,
  tickets: Tickets,
  inbox: WhatsAppInbox,
  kb: KnowledgeBase,
  templates: Templates,
  comms: Conversations,
  chat: TeamChat,
  billing: Billing,
  billdial: BillingDialer,
  refpay: ReferralPayouts,
  cases: CaseTracker,
  efiled: FiledReturns,
  review: Review,
  cpadesk: CpaDesk,
  cpaleads: CpaLeads,
  qlinks: QuickLinks,
  dialer: Dialer,
  analytics: Analytics,
  agrefs: Referrals,
}
