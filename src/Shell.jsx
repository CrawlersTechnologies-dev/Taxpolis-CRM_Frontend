import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { apiGet, apiPost } from './api'
import { Avatar, Dropdown, Icon, ago, toast } from './ui'
import { taxYear } from './util'
import { installCopyGuard } from './copyGuard.js'
import ErrorBoundary from './ErrorBoundary.jsx'
import TeamAccounts from './admin/TeamAccounts.jsx'
import Roles from './admin/Roles.jsx'
import Tickets, { TicketPage } from './support/Tickets.jsx'
import Templates from './support/Templates.jsx'
import ESignatures from './support/ESignatures.jsx'
import Conversations from './comms/Conversations.jsx'
import TeamChat from './comms/TeamChat.jsx'
import WhatsAppInbox from './support/WhatsAppInbox.jsx'
import KnowledgeBase from './support/KnowledgeBase.jsx'
import AuditLog from './compliance/AuditLog.jsx'
import Warnings from './compliance/Warnings.jsx'
import Incidents from './compliance/Incidents.jsx'
import CallReview from './compliance/CallReview.jsx'
import Archive from './compliance/Archive.jsx'
import LeadWatch from './compliance/LeadWatch.jsx'
import ResponseSla from './compliance/ResponseSla.jsx'
import SignInMonitor from './compliance/SignInMonitor.jsx'
import AgentActivity from './compliance/AgentActivity.jsx'
import Overview from './compliance/Overview.jsx'
import OwnerDashboard from './owner/OwnerDashboard.jsx'
import DailyReport from './owner/DailyReport.jsx'
import Scorecards from './owner/Scorecards.jsx'
import { Health, Leaderboard, TeamReport } from './boards/Boards.jsx'
import AllUpdates from './work/AllUpdates.jsx'
import LoginAlerts from './admin/LoginAlerts.jsx'
import Employees, { EmployeeProfile } from './hr/Employees.jsx'
import MyAttendance from './hr/MyAttendance.jsx'
import Breaks from './hr/Breaks.jsx'
import LiveBoard from './hr/LiveBoard.jsx'
import Leave from './hr/Leave.jsx'
import Shifts from './hr/Shifts.jsx'
import Payroll from './hr/Payroll.jsx'
import Advances from './hr/Advances.jsx'
import Appraisals from './hr/Appraisals.jsx'
import Letters from './hr/Letters.jsx'
import MyHr from './hr/MyHr.jsx'
import HrOverview from './hr/Overview.jsx'
import Security from './Security.jsx'
import DevViewAs from './DevViewAs.jsx'
import { ClockMenu, useSignOut } from './hr/clock.jsx'
import ClientCase from './portal/ClientCase.jsx'
import ClientDetails from './portal/ClientDetails.jsx'
import ClientHelp from './portal/ClientHelp.jsx'
import Dialer from './leads/Dialer.jsx'
import Analytics from './leads/Analytics.jsx'
import AgentReferrals from './leads/Referrals.jsx'
import HomeScreen from './HomeScreen.jsx'
import ImportScreen from './leads/ImportScreen.jsx'
import LeadPage from './leads/LeadPage.jsx'
import LeadsScreen from './leads/LeadsScreen.jsx'
import CasePage from './cases/CasePage.jsx'
import CaseTracker from './cases/CaseTracker.jsx'
import Billing from './billing/Billing.jsx'
import BillingLeads from './billing/BillingLeads.jsx'
import ProcessLeads from './cases/ProcessLeads.jsx'
import ReferralPayouts from './billing/ReferralPayouts.jsx'
import BillingDialer from './billing/BillingDialer.jsx'
import LeadIds from './admin/LeadIds.jsx'
import QuickLinks from './admin/QuickLinks.jsx'
import ReferralRules from './admin/ReferralRules.jsx'
import FiledReturns from './cases/FiledReturns.jsx'
import FiledArchive from './admin/FiledArchive.jsx'
import CpaMove from './admin/CpaMove.jsx'
import CpaFirms from './admin/CpaFirms.jsx'
import DocFields from './admin/DocFields.jsx'
import Visibility from './admin/Visibility.jsx'
import IrsDues from './support/IrsDues.jsx'
import NewSignups from './admin/NewSignups.jsx'
import ClientActivity from './owner/ClientActivity.jsx'
import ClientInbox from './portal/ClientInbox.jsx'
import ClientReferrals from './portal/ClientReferrals.jsx'
import ReferralLeads from './admin/ReferralLeads.jsx'
import InhouseTickets from './inhouse/InhouseTickets.jsx'
import Incentives from './hr/Incentives.jsx'
import { TicketDialer, TicketLeads } from './support/TicketLeads.jsx'
import PreviousYears from './portal/PreviousYears.jsx'
import DocLinks from './admin/DocLinks.jsx'
import MobileNumbers from './admin/MobileNumbers.jsx'
import PortalControl from './admin/PortalControl.jsx'
import SheetImport from './admin/SheetImport.jsx'
import CommsMonitor from './compliance/CommsMonitor.jsx'
import TaxTools from './portal/TaxTools.jsx'
import Review from './cases/Review.jsx'
import CpaDesk from './cases/CpaDesk.jsx'
import CpaLeads from './cases/CpaLeads.jsx'

// The prototype's app frame (.app): sidebar, top bar and the page area.
// The sidebar comes from Django (/api/me), built from the person's role.
// Opening a screen asks Django again, which refuses screens the role may not open.

const chevSmall = { width: 14, height: 14 }

// Data that should stay fresh: loaded again when `deps` change, after any
// saved change (the "tx:changed" event from api.js) and once a minute.
function useLive(path, initial, deps) {
  const [data, setData] = useState(initial)
  useEffect(() => {
    if (!path) return undefined // nothing to load (for example the client portal has no badges)
    let alive = true
    const load = () => apiGet(path).then(d => { if (alive) setData(d) }, () => {})
    load()
    const timer = setInterval(load, 60000)
    window.addEventListener('tx:changed', load)
    return () => { alive = false; clearInterval(timer); window.removeEventListener('tx:changed', load) }
  }, deps)
  return [data, setData]
}

// The prototype's red counter next to a sidebar item or tab.
function Badge({ of, badges }) {
  const b = badges[of]
  return b ? <span className={'nav-badge ' + b[1]}>{b[0]}</span> : null
}

// A closed section (or the slim sidebar) shows the total of its items' counters, red if any of them is.
function GroupBadge({ items, badges }) {
  const found = items.map(i => badges[i.key]).filter(Boolean)
  const n = found.reduce((a, b) => a + b[0], 0)
  return n ? <span className={'nav-badge grp-b ' + (found.some(b => b[1] === 'red') ? 'red' : '')} title={n + ' waiting in this section'}>{n}</span> : null
}

// Detail pages belong to a list screen: "lead/MT-1000" lives under "leads".
const DETAIL_OF = { lead: 'leads', case: 'cases', ticket: 'tickets', conversation: 'comms', employee: 'hremp' }
const DETAIL_LABEL = { leads: 'Lead detail', cases: 'Case', tickets: 'Ticket', comms: 'Conversation', hremp: 'Employee' }
export const baseOf = screen => {
  const [kind, id] = screen.split('/')
  return id && DETAIL_OF[kind] ? DETAIL_OF[kind] : screen
}

function readMini() {
  try { return localStorage.getItem('tp-side-mini') === '1' } catch { return false }
}

export default function Shell({ me, onSignOut }) {
  const screens = useMemo(() => me.sidebar.flatMap(s => s.items.map(i => ({ ...i, section: s }))), [me])
  const allowed = useMemo(() => new Set(screens.map(s => s.key)), [screens])
  const fromHash = () => {
    const key = window.location.hash.replace(/^#\/?/, '')
    if (allowed.has(baseOf(key))) return key
    // Not this role's screen: show home, and make the address say so too.
    if (key) history.replaceState(null, '', '#/' + me.home)
    return me.home
  }
  const [screen, setScreen] = useState(fromHash)
  const [openGroups, setOpenGroups] = useState(() => new Set())
  const [mini, setMini] = useState(readMini)
  const [sideOn, setSideOn] = useState(false)
  const [palOn, setPalOn] = useState(false)
  const [detailTitle, setDetailTitle] = useState('') // e.g. the open lead's name, for the breadcrumb
  const [badges] = useLive(me.role === 'client' ? null : '/api/work/badges', {}, [screen, me.role])
  const current = screens.find(s => s.key === baseOf(screen))
  const isDetail = baseOf(screen) !== screen
  useEffect(() => { setDetailTitle('') }, [screen])

  // Staff can't copy phone numbers out of the CRM (copying other text works as usual). Clients see their own details, so it is off for them.
  useEffect(() => {
    if (me.role === 'client') return undefined
    let lastNotice = 0
    return installCopyGuard(() => {
      if (Date.now() - lastNotice > 4000) { lastNotice = Date.now(); toast('Phone numbers can’t be copied', 'alert') }
    })
  }, [me.role])

  useEffect(() => {
    const onHash = () => setScreen(fromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })

  // The section of the open screen stays expanded, like the prototype.
  useEffect(() => { if (current) setOpenGroups(g => new Set(g).add(current.section.key)) }, [current])

  useEffect(() => {
    const onKey = e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalOn(o => !o) }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  const go = key => {
    window.location.hash = '/' + key
    setScreen(key)
    setSideOn(false)
  }

  const toggleMini = () => {
    setMini(m => {
      try { localStorage.setItem('tp-side-mini', m ? '0' : '1') } catch { /* storage blocked */ }
      return !m
    })
  }

  const toggleGroup = section => {
    setOpenGroups(g => {
      const next = new Set(g)
      if (next.has(section.key)) next.delete(section.key)
      else next.add(section.key)
      return next
    })
  }

  const sideLabel = mini ? 'Expand sidebar' : 'Collapse sidebar'

  return (
    <>
      <div className={'app' + (mini ? ' mini' : '')} id="app">
        <aside className={'side' + (sideOn ? ' on' : '')} id="side" aria-label="Modules">
          <div className="brand"><div className="logo">T</div><div><b>Taxpolis</b><small>CRM · Tax Year {taxYear()}</small></div></div>
          <nav className="nav" id="nav">
            {me.sidebar.map(section => {
              if (section.key === 'home') {
                const on = screen === 'home'
                return (
                  <button key="home" className="grp-h" title="My work" onClick={() => go('home')}
                    style={on ? { background: 'var(--brand-soft)', color: 'var(--brand-ink)' } : undefined}>
                    <Icon name="home" /><span>My work</span><Badge of="home" badges={badges} />
                  </button>
                )
              }
              const open = openGroups.has(section.key)
              const active = current?.section.key === section.key
              return (
                <div key={section.key} className={'grp' + (open ? ' open' : '') + (active ? ' active' : '')}>
                  <button className="grp-h" title={section.label} aria-expanded={open}
                    onClick={() => mini ? go(section.items[0].key) : toggleGroup(section)}>
                    <Icon name={section.icon} /><span>{section.label}</span>
                    {(!open || mini) && <GroupBadge items={section.items} badges={badges} />}
                    <Icon name="chev" className="i chev" style={chevSmall} />
                  </button>
                  <div className="grp-items"><div>
                    {section.items.map(item => (
                      <Fragment key={item.key}>
                        <button className={'nav-it' + (item.key === baseOf(screen) && !isDetail ? ' on' : '')}
                          aria-current={item.key === baseOf(screen) && !isDetail ? 'page' : undefined} onClick={() => go(item.key)}>
                          {item.label}<Badge of={item.key} badges={badges} />
                        </button>
                        {/* Like the prototype, an open lead shows as its own item under Leads. */}
                        {isDetail && item.key === baseOf(screen) && (
                          <button className="nav-it on" aria-current="page">{DETAIL_LABEL[item.key]}</button>
                        )}
                      </Fragment>
                    ))}
                  </div></div>
                </div>
              )
            })}
          </nav>
          <div className="side-foot">
            <button className="btn sm ghost side-tg" title={sideLabel} aria-label={sideLabel} onClick={toggleMini}>
              <svg className="i" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5" /><path d="M9 4v16M15 10l-2 2 2 2" /></svg>
              <span>{sideLabel}</span>
            </button>
          </div>
        </aside>
        <div className={'scrim' + (sideOn ? ' on' : '')} onClick={() => setSideOn(false)} />
        <div className="main">
          <TopBar me={me} current={current} title={isDetail ? detailTitle : ''} onGo={go} onMenu={() => (window.matchMedia('(max-width: 900px)').matches ? setSideOn(true) : toggleMini())}
            onSearch={() => setPalOn(true)} onSignOut={onSignOut} />
          <div className="scroll" id="scroll">
            <main className="content">
              <ErrorBoundary key={screen}><Screen screen={screen} me={me} onGo={go} onTitle={setDetailTitle} badges={badges} /></ErrorBoundary>
            </main>
          </div>
        </div>
      </div>
      <Palette open={palOn} onClose={() => setPalOn(false)} screens={screens} onGo={go} />
    </>
  )
}

function TopBar({ me, current, title, onGo, onMenu, onSearch, onSignOut }) {
  const [security, setSecurity] = useState(false)
  const signOut = useSignOut(onSignOut)
  const toggleTheme = () => {
    const rt = document.documentElement
    const cur = rt.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
    rt.dataset.theme = cur === 'dark' ? 'light' : 'dark'
    try { localStorage.setItem('tx-theme', rt.dataset.theme) } catch { /* storage blocked */ }
  }
  return (
    <header className="top">
      <button className={'burger' + (me.role === 'client' ? ' always' : '')} aria-label={me.role === 'client' ? 'Show or hide the menu' : 'Open menu'} title={me.role === 'client' ? 'Menu' : undefined} onClick={onMenu}>
        <svg className="i" viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <div className="crumb">
        {current && <>{current.section.label} <Icon name="chev" style={{ width: 13, height: 13 }} /> <b>{title || current.label}</b></>}
      </div>
      <button className="search" aria-label="Search" onClick={onSearch}>
        <Icon name="search" /><span>Search clients, leads, cases, SSN last 4…</span><span className="kbd">Ctrl K</span>
      </button>
      <div className="top-act">
        <button className="icon-btn hide-sm" aria-label="Toggle theme" onClick={toggleTheme}>
          <svg className="i" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" /></svg>
        </button>
        {me.is_staff_member && <ClockMenu onGo={onGo} canAttendance={me.sidebar.some(s => s.items.some(i => i.key === 'hrme'))} />}
        {me.role === 'client' ? <ClientInbox onGo={onGo} /> : <Bell onGo={onGo} />}
        <Dropdown id="ddMe" button={({ toggle }) => (
          <button className="me" aria-label="Account" onClick={toggle}>
            <Avatar name={me.full_name} />
            <span className="who"><b>{me.full_name}</b><small>{me.role_label}</small></span>
            <Icon name="down" style={chevSmall} />
          </button>
        )}>
          <div className="menu right" style={{ width: 260 }}>
            <div className="mh">Signed in</div>
            <div className="mi"><b style={{ display: 'block', fontWeight: 600 }}>{me.full_name}</b>
              <small className="muted">{me.email} · {me.role_label}</small></div>
            <div className="sep" />
            {me.is_staff_member && <button onClick={() => setSecurity(true)}><Icon name="shield" />Security</button>}
            <DevViewAs />
            <button onClick={signOut.request}><Icon name="x" />Sign out</button>
          </div>
        </Dropdown>
      </div>
      {security && <Security onClose={() => setSecurity(false)} />}
      {signOut.modal}
    </header>
  )
}

// The prototype's notification bell: unread count, latest items, each opens what it's about.
// Opening the bell marks everything read.
function Bell({ onGo }) {
  const [all, setAll] = useState(false)
  const [bell, setBell] = useLive('/api/work/notifications', { items: [], unread: 0 }, [])
  // Updates stay unread until you open them or press "Mark all read", so nothing you missed disappears by looking at the bell.
  const readOne = n => {
    if (n.read) return
    apiPost('/api/work/notifications', { id: n.id }).then(() => {}, () => {})
    setBell(b => ({ ...b, unread: Math.max(0, b.unread - 1), items: b.items.map(i => (i.id === n.id ? { ...i, read: true } : i)) }))
  }
  const readAll = () => {
    apiPost('/api/work/notifications').then(() => {}, () => {})
    setBell(b => ({ ...b, unread: 0, items: b.items.map(i => ({ ...i, read: true })) }))
  }
  return (
    <>
    <Dropdown id="ddBell" button={({ toggle }) => (
      <button className="icon-btn" aria-label={`Notifications${bell.unread ? `, ${bell.unread} unread` : ''}`}
        onClick={toggle}>
        <svg className="i" viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
        {bell.unread > 0 && <span className="badge-dot">{bell.unread}</span>}
      </button>
    )}>
      <div className="menu right" style={{ width: 320 }}>
        <div className="mh">Notifications</div>
        {bell.items.length ? bell.items.map(n => (
          <button key={n.id} style={{ alignItems: 'flex-start', whiteSpace: 'normal' }} onClick={() => { readOne(n); if (n.link) onGo(n.link) }}>
            {!n.read && <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--brand)', flex: 'none', marginTop: 6 }} />}
            <span><span style={{ display: 'block' }}>{n.text}</span><small className="muted">{ago(n.at)}</small></span>
          </button>
        )) : <div className="mi muted">Nothing yet</div>}
        <div className="sep" />
        <button onClick={() => setAll(true)}>View all updates</button>
        {bell.unread > 0 && <button onClick={readAll}>Mark all read</button>}
      </div>
    </Dropdown>
    {all && <AllUpdates onGo={onGo} onClose={() => { setAll(false); apiGet('/api/work/notifications').then(setBell, () => {}) }} />}
    </>
  )
}

// Which phase builds each section's real screen.
const PHASE = {
  leads: 'B', cases: 'D', process: 'D', cpa: 'E', billing: 'F', comms: 'G', support: 'I',
  chat: 'J', hr: 'K', compliance: 'L', owner: 'M', admin: 'N', portal: 'N', home: 'B',
}

function Screen({ screen, me, onGo, onTitle, badges }) {
  const [info, setInfo] = useState(null)
  const [error, setError] = useState(null)
  const base = baseOf(screen)
  const detailId = base !== screen ? screen.split('/')[1] : null

  useEffect(() => {
    apiGet(`/api/screens/${base}`).then(setInfo, setError)
  }, [base])

  if (error) return <div className="view"><div className="empty"><Icon name="lock" style={{ width: 28, height: 28, color: 'var(--faint)' }} /><b style={{ marginTop: 8, display: 'block' }}>Not available</b>{error.message}</div></div>
  if (!info) return (
    <div className="view" aria-busy="true">
      <div className="skel" style={{ height: 22, width: '38%', marginBottom: 12 }} />
      <div className="skel" style={{ height: 14, width: '60%', marginBottom: 24 }} />
      <div className="kpis">{[0, 1, 2, 3].map(i => <div key={i} className="skel" style={{ height: 84 }} />)}</div>
    </div>
  )
  // Heading, read-only banner and tabs (the prototype's ph-head), with the
  // screen's own buttons. Detail pages pass their own title (e.g. a lead's name).
  const head = (actions, title) => (
    <PageHeader info={title ? { ...info, title, lede: '' } : info} screen={base} onGo={onGo} actions={actions} badges={badges} />
  )
  const Built = detailId ? DETAIL[base] : (me.role === 'client' ? CLIENT_BUILT[screen] : (me.role === 'support' && SUPPORT_BUILT[screen]) || (me.role === 'billing' && BILLING_BUILT[screen]) || (me.role === 'process' && PROCESS_BUILT[screen]) || BUILT[screen])
  return (
    <div className="view">
      {Built ? <Built head={head} me={me} onGo={onGo} id={detailId} screen={screen} onTitle={onTitle} /> : <>
        {head()}
        <div className="panel">
          <div className="empty">
            <Icon name="folder" style={{ width: 28, height: 28, color: 'var(--faint)' }} />
            <b style={{ marginTop: 8, display: 'block' }}>{info.title} is coming in Phase {PHASE[info.section] || 'B'}</b>
            The layout above is final. This screen fills with real data when its phase is built.
          </div>
        </div>
      </>}
    </div>
  )
}

// Screens that are built so far; the rest show their phase.
const BUILT = {
  home: HomeScreen,
  leads: LeadsScreen,
  import: ImportScreen,
  users: TeamAccounts,
  roles: Roles,
  tickets: Tickets,
  templates: Templates,
  chat: TeamChat,
  inbox: WhatsAppInbox,
  esign: ESignatures,
  comms: Conversations,
  kb: KnowledgeBase,
  audit: AuditLog,
  cmpwarn: Warnings,
  incidents: Incidents,
  callreview: CallReview,
  archive: Archive,
  cmpleads: LeadWatch,
  cmpsla: ResponseSla,
  cmplogins: SignInMonitor,
  cmpact: AgentActivity,
  cmphome: Overview,
  owner: OwnerDashboard,
  daily: DailyReport,
  scorecards: Scorecards,
  teamrep: TeamReport,
  dialer: Dialer,
  analytics: Analytics,
  agrefs: AgentReferrals,
  health: Health,
  lbag: Leaderboard,
  lbbil: Leaderboard,
  lbproc: Leaderboard,
  lbcpa: Leaderboard,
  lbsup: Leaderboard,
  cact: ClientActivity,
  hremp: Employees,
  hrme: MyAttendance,
  hrbreak: Breaks,
  liveboard: LiveBoard,
  leave: Leave,
  shifts: Shifts,
  hrpay: Payroll,
  hradv: Advances,
  hrinc: Incentives,
  hrappr: Appraisals,
  hrletters: Letters,
  myhr: MyHr,
  hrhome: HrOverview,
  cases: CaseTracker,
  review: Review,
  cpadesk: CpaDesk,
  cpaleads: CpaLeads,
  billing: Billing,
  refpay: ReferralPayouts,
  billdial: BillingDialer,
  leadids: LeadIds,
  qlinks: QuickLinks,
  refrules: ReferralRules,
  reflds: ReferralLeads,
  inhouse: InhouseTickets,
  efiled: FiledReturns,
  farchive: FiledArchive,
  cpamove: CpaMove,
  cpafirms: CpaFirms,
  docfields: DocFields,
  visibility: Visibility,
  irsdues: IrsDues,
  signups: NewSignups,
  loginalerts: LoginAlerts,
  doclinks: DocLinks,
  phvis: MobileNumbers,
  pcontrol: PortalControl,
  sheetimp: SheetImport,
  cmpcomms: CommsMonitor,
}
// The client portal's real screens. Staff who open these (the Owner's preview) still see the sample-data versions.
// Support works tickets, not a lead list: its Leads and Dialer screens are the ticket versions.
const SUPPORT_BUILT = { leads: TicketLeads, dialer: TicketDialer }
// Billing's Leads are the clients whose estimate the CPA prepared, not the whole lead list.
const BILLING_BUILT = { leads: BillingLeads }
// Process's Leads are the files agents moved to Process.
const PROCESS_BUILT = { leads: ProcessLeads }
const CLIENT_BUILT = { portal: ClientCase, pdetails: ClientDetails, phelp: ClientHelp, ptools: TaxTools, pprev: PreviousYears, myrefs: ClientReferrals }
// Detail pages, by the list screen they belong to.
const DETAIL = {
  leads: LeadPage,
  cases: CasePage,
  tickets: TicketPage,
  comms: Conversations,
  hremp: EmployeeProfile,
}

function PageHeader({ info, screen, onGo, actions, badges }) {
  const portal = info.section === 'portal'
  return (
    <>
      {portal
        ? <h1 style={{ marginTop: 0 }}>{info.title}</h1>
        : <div className="ph-head">
            <div className="tt">
              <div className="eyebrow">{info.eyebrow}</div>
              <h1>{info.title}</h1>
              {info.lede && <p className="lede">{info.lede}</p>}
            </div>
            {actions && <div className="head-act">{actions}</div>}
          </div>}
      {info.read_only && <div className="ro-banner"><Icon name="eye" />Compliance view · read-only. Actions are disabled on this screen.</div>}
      {info.tabs.length > 0 && (
        <div className="tabs" role="tablist">
          {info.tabs.map(t => (
            <button key={t.key} className={'tab' + (t.key === screen ? ' on' : '')} role="tab"
              aria-selected={t.key === screen} onClick={() => onGo(t.key)}>{t.label}<Badge of={t.key} badges={badges} /></button>
          ))}
        </div>
      )}
    </>
  )
}

function Palette({ open, onClose, screens, onGo }) {
  const [q, setQ] = useState('')
  const [sel, setSel] = useState(0)
  const [found, setFound] = useState({ leads: [], cases: [], tickets: [] })
  const input = useRef(null)

  useEffect(() => {
    // Focus at once so the first letters typed after Ctrl+K are not lost.
    if (open) { setQ(''); setSel(0); setFound({ leads: [], cases: [], tickets: [] }); input.current?.focus() }
  }, [open])

  // Records (leads, cases, tickets) the person may open, looked up on the server a moment after they stop typing.
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) { setFound({ leads: [], cases: [], tickets: [] }); return }
    let live = true
    const t = setTimeout(() => apiGet('/api/search?q=' + encodeURIComponent(term)).then(r => { if (live) setFound(r) }, () => {}), 250)
    return () => { live = false; clearTimeout(t) }
  }, [q])

  const screenItems = screens.filter(s => !q || (s.label + ' ' + s.section.label).toLowerCase().includes(q.toLowerCase().trim())).map(s => ({ kind: 'screen', key: s.key, route: s.key, s }))
  const rec = (list, kind) => list.map(r => ({ kind, key: kind + r.id, route: r.route, r }))
  const records = [...rec(found.leads, 'Leads'), ...rec(found.cases, 'Cases'), ...rec(found.tickets, 'Tickets')]
  const items = [...records, ...screenItems]
  const pick = it => { onClose(); onGo(it.route) }

  const onKey = e => {
    if (e.key === 'ArrowDown') { setSel(i => Math.min(i + 1, items.length - 1)); e.preventDefault() }
    else if (e.key === 'ArrowUp') { setSel(i => Math.max(i - 1, 0)); e.preventDefault() }
    else if (e.key === 'Enter' && items[sel]) pick(items[sel])
    else if (e.key === 'Escape') onClose()
  }

  let last = ''
  return (
    <>
      <div className={'scrim' + (open ? ' on' : '')} id="palScrim" onClick={onClose} />
      <div className={'palette' + (open ? ' on' : '')} id="palette" role="dialog" aria-label="Search" aria-hidden={!open}>
        <input ref={input} placeholder="Search clients, leads, tickets, screens…" autoComplete="off" value={q}
          onChange={e => { setQ(e.target.value); setSel(0) }} onKeyDown={onKey} />
        <div className="pal-list">
          {items.map((it, i) => {
            const head = it.kind === 'screen' ? 'Screens' : it.kind
            const sec = head !== last ? <div className="pal-sec">{head}</div> : null
            last = head
            return (
              <div key={it.key}>
                {sec}
                <button className={'pal-it' + (i === sel ? ' on' : '')} onClick={() => pick(it)}>
                  {it.kind === 'screen' ? <><Icon name={it.s.section.icon} /><span>{it.s.label}</span><small>{it.s.section.label}</small></>
                    : <><Icon name={it.kind === 'Leads' ? 'phone' : it.kind === 'Cases' ? 'folder' : 'head'} /><span>{it.r.title}</span><small>{it.r.sub}</small></>}
                </button>
              </div>
            )
          })}
          {!items.length && <div className="muted" style={{ padding: 18 }}>No matches.</div>}
        </div>
      </div>
    </>
  )
}
