import { useDemo } from '../demo/store'
import { bannerLive } from '../demo/admin2'
import { ST } from '../demo/people'
import { Icon } from '../ui'
import { Banner } from '../admin/PortalControl'

export const fdt = t => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
export const fdate = t => new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

// A client's view of a case. Real clients will see their own case; until they can sign in,
// staff pick a client to see exactly what that client sees.
export function usePortal(me) {
  const [cases, setCases] = useDemo('cases')
  const [ui, setUi] = useDemo('portalUi')
  const [cfg] = useDemo('portalCfg')
  const preferred = cases.find(k => k.status === 'invoiced') || cases[0]
  const k = cases.find(c => c.id === ui.caseId) || preferred
  const update = fn => setCases(list => list.map(c => (c.id === k.id ? fn(c) : c)))
  const pageOff = id => me.role === 'client' && (!!cfg.pages[id] || !!({ phelp: cfg.hide.help, pprev: cfg.hide.prev }[id]))
  const sectionOn = key => !cfg.hide[key]
  const bar = me.role === 'client' ? null : (
    <div className="portal-bar">
      <Icon name="eye" /><span>Demo · viewing the portal as</span>
      <select className="inp" aria-label="Client" value={k.id} onChange={e => setUi(u => ({ ...u, caseId: e.target.value }))}>
        {cases.map(c => <option key={c.id} value={c.id}>{c.clientName} · {ST[c.status].label}</option>)}
      </select>
    </div>
  )
  return { k, cases, setCases, update, bar, cfg, ui, setUi, pageOff, sectionOn }
}

// Banners the Owner posted that apply to this client and are live.
export function Banners({ k, cfg, ui, setUi }) {
  const list = cfg.banners.filter(b => bannerLive(b) && !(ui.dismissed || []).includes(b.id) && (b.aud === 'all'
    || (b.aud === 'unpaid' && k.status === 'invoiced') || (b.aud === 'sign' && k.status === 'esign' && k.esign.status !== 'signed')
    || (b.aud === 'docs' && ['link_shared', 'resubmission'].includes(k.status)) || (b.aud === 'returning' && k.id.endsWith('1')) || (b.aud === 'new' && !k.id.endsWith('1'))))
  return list.map(b => (
    <div key={b.id} style={{ position: 'relative' }}>
      <Banner b={b} />
      <button type="button" className="x" aria-label="Dismiss" style={{ position: 'absolute', right: 12, top: 8, background: 'none', border: 0, fontSize: 16, cursor: 'pointer', opacity: 0.6 }}
        onClick={() => setUi(u => ({ ...u, dismissed: [...(u.dismissed || []), b.id] }))}>×</button>
    </div>
  ))
}

// The emails Taxpolis sent this client, worked out from the case history.
const SUBJECT = { link: 'Your secure document link', invoice: 'Your Taxpolis invoice is ready', payment: 'Payment received · thank you', esign: 'Sign your return (Form 8879)', review: 'An update on your documents', work: 'Your return is being prepared', close: 'Your return is filed' }
export const emailsOf = k => k.history.filter(h => SUBJECT[h.kind]).map(h => ({ subject: SUBJECT[h.kind], body: h.text, t: h.t, esign: h.kind === 'esign' })).slice(-6)

export function Steps({ list, cur }) {
  return (
    <div className="steps">
      {list.map((s, i) => <div key={s} className={'step ' + (i < cur ? 'done' : i === cur ? 'cur' : '')}><i /><span>{s}</span></div>)}
    </div>
  )
}
