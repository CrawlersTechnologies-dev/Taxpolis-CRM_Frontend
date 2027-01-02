import { useEffect, useMemo, useState } from 'react'
import { apiGet, apiPost } from './api'
import { setKeepSignedIn, setToken } from './authToken'
import { CertifiedStrip } from './AuthLayout.jsx'
import OtpInput from './OtpInput.jsx'
import './onboarding.css'

// Client sign-up, one question per screen (client's request, 31 Dec 2026). Answers fill the lead and the tax questionnaire,
// so nobody asks twice. The email is confirmed with a 6-digit code; no password and never an SSN or bank detail here.

const STATES = ['Alabama', 'Alaska', 'Arizona', 'Arkansas', 'California', 'Colorado', 'Connecticut', 'Delaware', 'District of Columbia', 'Florida', 'Georgia', 'Hawaii', 'Idaho', 'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiana', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi', 'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey', 'New Mexico', 'New York', 'North Carolina', 'North Dakota', 'Ohio', 'Oklahoma', 'Oregon', 'Pennsylvania', 'Rhode Island', 'South Carolina', 'South Dakota', 'Tennessee', 'Texas', 'Utah', 'Vermont', 'Virginia', 'Washington', 'West Virginia', 'Wisconsin', 'Wyoming', 'Other']
const COUNTRIES = ['India', 'Nepal', 'Bangladesh', 'Sri Lanka', 'Pakistan', 'Canada', 'United Kingdom', 'United Arab Emirates', 'Singapore', 'Philippines', 'China', 'Mexico', 'Brazil', 'Nigeria', 'Other']
const VISA_TYPES = ['H1B', 'H4 EAD', 'H4 / L2', 'OPT / F-1']
const NOW = new Date().getFullYear() - 1 // the return filed now covers last year; moves on by itself every 1 January
const YEARS = [NOW, NOW - 1, NOW - 2].map(String)

const P = { // small stroke icons, same 24px style as the app
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  login: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  two: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5.5 5"/>',
  family: '<circle cx="8" cy="7" r="3"/><circle cx="16" cy="7" r="3"/><circle cx="12" cy="15" r="2"/><path d="M2 21a6 6 0 0 1 9-5"/><path d="M22 21a6 6 0 0 0-9-5"/>',
  split: '<circle cx="7" cy="8" r="3"/><circle cx="17" cy="8" r="3"/><path d="M2 20a5 5 0 0 1 10 0"/><path d="M12 20a5 5 0 0 1 10 0"/><path d="M12 3v18" stroke-dasharray="2 2"/>',
  dove: '<path d="M12 21s-7-4.5-7-11a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 6.5-7 11-7 11z"/>',
  passport: '<rect x="5" y="2" width="14" height="20" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 17h6"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2.5"/><path d="M13 10h5M13 14h4"/>',
  flag: '<path d="M4 22V4"/><path d="M4 4h13l-2 4 2 4H4"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20a15 15 0 0 1 0-20"/>',
  brief: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/>',
  bank: '<path d="m3 9 9-6 9 6"/><path d="M5 9v9M10 9v9M14 9v9M19 9v9"/><path d="M3 21h18"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-7"/>',
  swap: '<path d="M4 7h14l-3-3"/><path d="M20 17H6l3 3"/>',
  piggy: '<path d="M5 11a7 7 0 0 1 13-2h2v4l-2 1a7 7 0 0 1-3 4v3h-3v-2h-2v2H7v-3a7 7 0 0 1-2-7z"/><circle cx="15" cy="10" r=".5"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  laptop: '<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  rupee: '<path d="M6 4h12M6 8h12"/><path d="M6 4h3a4 4 0 0 1 0 8H6l8 8"/>',
  coins: '<ellipse cx="9" cy="6" rx="6" ry="3"/><path d="M3 6v5c0 1.7 2.7 3 6 3s6-1.3 6-3V6"/><path d="M9 14v4c0 1.7 2.7 3 6 3s6-1.3 6-3v-5c0-1.7-2.7-3-6-3"/>',
  plus: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>',
  cap: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5"/>',
  loan: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M7 12h.01M17 12h.01"/>',
  baby: '<circle cx="12" cy="7" r="4"/><path d="M8 21v-3a4 4 0 0 1 8 0v3"/>',
  heart: '<path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3a4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z"/>',
  med: '<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M12 10v6M9 13h6"/><path d="M9 6V4h6v2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  none: '<circle cx="12" cy="12" r="9"/><path d="m6 6 12 12"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
}
const Ic = ({ n }) => <svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: P[n] || '' }} />
const tick = <svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10" /></svg>

const MARITAL = [
  ['single', 'Single (never married)', 'Includes domestic partnerships that the IRS doesn’t treat as marriage.', 'user'],
  ['married', 'Married', 'Legally married on 31 December, even if you live apart without a court order.', 'two'],
  ['married_kids', 'Married with children or dependents', 'You, your spouse, and children or others you support.', 'family'],
  ['divorced', 'Divorced or legally separated', 'A final decree or court-ordered separation on or before 31 December.', 'split'],
  ['widowed', 'Widowed', 'Your spouse passed away.', 'dove'],
]
const IMMIGRATION = [
  ['visa', 'U.S. visa holder', 'H-1B, H-4, L-2, F-1 / OPT and similar.', 'passport'],
  ['green_card', 'Green card holder', 'A lawful permanent resident of the U.S.', 'card'],
  ['citizen', 'U.S. citizen', 'A citizen of the United States.', 'flag'],
  ['nri', 'Living outside the U.S.', 'NRI with U.S. income or a U.S. filing to do.', 'globe'],
]
const INCOME = [
  ['w2', 'Job wages', 'Salary or bonus from an employer. You’ll get a Form W-2 from each job.', 'brief'],
  ['interest', 'Bank or CD interest', 'Interest from savings, CDs or brokerage cash (Form 1099-INT).', 'bank'],
  ['dividends', 'Stock dividends', 'Dividends from shares or mutual funds (Form 1099-DIV).', 'chart'],
  ['stocks', 'Sold stocks, crypto or property', 'Brokerage sales, crypto, RSU / ESPP or a home sale (Form 1099-B).', 'swap'],
  ['retirement', 'Retirement, pension or HSA payout', '401(k) or IRA withdrawals, pension, HSA (Form 1099-R / SA).', 'piggy'],
  ['rental', 'Rental property', 'Rent from a house, flat or room, in the U.S. or India.', 'home'],
  ['business', 'Freelance or side business', 'Consulting or self-employment (Form 1099-NEC / 1099-K).', 'laptop'],
  ['india_income', 'Income in India', 'Salary, rent, interest or capital gains in India (Form 16, bank statements).', 'rupee'],
  ['india_accounts', 'India accounts over $10,000', 'All your India bank, FD or demat balances together crossed $10,000 at any time. Needed for FBAR.', 'coins'],
  ['other', 'Other income', 'Prizes, alimony, K-1s, gambling or anything else.', 'plus'],
]
const EXPENSES = [
  ['ira_hsa', 'IRA, HSA or 529 contributions', 'Money you put into retirement, health or college plans.', 'key'],
  ['rent', 'Rent paid', 'Rent for your home or flat. Keep your lease handy.', 'home'],
  ['mortgage', 'Home loan interest', 'Mortgage interest on a home you own (Form 1098).', 'bank'],
  ['tuition', 'Tuition or education fees', 'College fees for you or a dependent (Form 1098-T).', 'cap'],
  ['student_loan', 'Student loan interest', 'Interest paid on a student loan (Form 1098-E).', 'loan'],
  ['child_care', 'Child or dependent care', 'Daycare, babysitter or after-school care while you work.', 'baby'],
  ['charity', 'Donations', 'Gifts to charities, temples or churches with a receipt.', 'heart'],
  ['medical', 'Medical bills', 'Doctor, hospital or pharmacy bills insurance didn’t pay.', 'med'],
  ['ev_solar', 'Electric car or solar', 'An EV, home solar or energy-saving upgrade.', 'sun'],
  ['estimated', 'Estimated tax paid', 'Quarterly payments already sent to the IRS or your state.', 'receipt'],
  ['none', 'None of these', 'That’s fine. Your agent will check with you.', 'none'],
]
const STAGES = ['About you', 'Your situation', 'Income & expenses', 'Confirm']
const DRAFT = 'tx_signup_draft'

function load() {
  try { return JSON.parse(sessionStorage.getItem(DRAFT)) || null } catch { return null }
}

export default function ClientSignUp({ onBack }) {
  const saved = useMemo(load, [])
  const refInLink = new URLSearchParams(window.location.search).get('ref') || ''
  const [step, setStep] = useState(saved?.step && !['code', 'feedback', 'done'].includes(saved.step) ? saved.step : 'start')
  const [f, setF] = useState(saved?.f || { name: '', email: '', country: 'US', phone: '', consent: true, terms: false, ref: refInLink })
  const [a, setA] = useState(saved?.a || { tax_year: YEARS[0], income: [], expenses: [], moved_states: false, state: '' })
  const [offer, setOffer] = useState(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shake, setShake] = useState(false)
  const [locked, setLocked] = useState(false)
  const [wait, setWait] = useState(0)
  const [token, setTok] = useState(null)
  const [rating, setRating] = useState('')
  const set = (k, v) => { setError(''); setF(x => ({ ...x, [k]: v })) }
  const put = (k, v) => { setError(''); setA(x => ({ ...x, [k]: v })) }
  const toggle = (k, v) => setA(x => {
    const now = x[k].includes(v) ? x[k].filter(y => y !== v) : [...x[k].filter(y => v === 'none' ? false : y !== 'none'), v]
    setError('')
    return { ...x, [k]: now }
  })
  const first = f.name.trim().split(' ')[0]
  const married = ['married', 'married_kids'].includes(a.marital)
  const year = a.tax_year

  useEffect(() => { apiGet('/api/portal/signup/offer').then(setOffer).catch(() => {}) }, [])
  useEffect(() => { // a referral link was opened: tell the agent's Referrals page (once per visit)
    const c = refInLink.trim()
    if (!c || sessionStorage.getItem('tx_ref_open') === c) return
    sessionStorage.setItem('tx_ref_open', c)
    apiPost('/api/portal/ref-open', { code: c }).catch(() => {})
  }, [])
  useEffect(() => { // keep the answers if the page is refreshed (no SSN or bank details are ever asked here)
    try { if (step === 'done') sessionStorage.removeItem(DRAFT); else sessionStorage.setItem(DRAFT, JSON.stringify({ step, f, a })) } catch { /* storage blocked */ }
  }, [step, f, a])
  useEffect(() => { window.scrollTo(0, 0) }, [step])
  useEffect(() => {
    if (wait <= 0) return
    const t = setInterval(() => setWait(w => Math.max(0, w - 1)), 1000)
    return () => clearInterval(t)
  }, [wait > 0])

  // The order of the screens; some only appear after an earlier answer.
  const flow = ['start', 'contact', 'year', 'referral', 'marital', 'immigration', ...(a.immigration !== 'nri' ? ['state'] : []), ...(married ? ['spouse'] : []), 'income', 'expenses', 'review', 'code']
  const stageOf = s => ['contact', 'year', 'referral'].includes(s) ? 0 : ['marital', 'immigration', 'state', 'spouse'].includes(s) ? 1 : ['income', 'expenses'].includes(s) ? 2 : 3
  const go = s => { setError(''); setStep(s) }
  const next = () => go(flow[flow.indexOf(step) + 1])
  const back = () => step === 'start' ? onBack() : go(flow[Math.max(0, flow.indexOf(step) - 1)])

  function check() {
    if (step === 'contact') {
      if (f.name.trim().length < 2) return 'Enter your full name.'
      if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return 'Enter a valid email address.'
      if (f.phone.replace(/\D/g, '').replace(/^(1|91)(?=\d{10}$)/, '').length !== 10) return 'Enter your 10-digit mobile number without the country code.'
    }
    if (step === 'marital' && !a.marital) return 'Choose one.'
    if (step === 'immigration') {
      if (!a.immigration) return 'Choose one.'
      if (a.immigration === 'visa' && !a.visa_type) return 'Choose your visa type.'
      if (a.immigration !== 'citizen' && !a.citizenship) return 'Choose your country of citizenship.'
    }
    if (step === 'state' && !a.state) return 'Choose the state you lived in on 31 December.'
    if (step === 'income' && !a.income.length) return 'Pick at least one kind of income.'
    if (step === 'review' && !f.terms) return 'Please accept the terms and privacy policy to continue.'
    return ''
  }

  async function sendCode() {
    setBusy(true); setError('')
    try {
      const answers = { ...a, ...(a.immigration === 'nri' ? { state: undefined } : {}) }
      await apiPost('/api/portal/signup/request', { ...f, email: f.email.trim(), name: f.name.trim(), answers })
      setCode(''); setLocked(false); setWait(60); go('code')
    } catch (err) {
      setError(err.message)
      if (err.data?.field && err.data.field !== 'answers') setStep('contact')
    } finally { setBusy(false) }
  }

  async function verify(entered = code) {
    if (busy || locked) return
    if (!/^\d{6}$/.test(entered)) return setError('Enter all 6 digits.')
    setBusy(true); setError('')
    setKeepSignedIn(false)
    try {
      const r = await apiPost('/api/portal/signup/verify', { email: f.email.trim(), code: entered })
      setTok(r.token); go('feedback')
    } catch (err) {
      setCode(''); setShake(false); requestAnimationFrame(() => setShake(true))
      setError(err.message)
      if (err.status === 429) setLocked(true)
    } finally { setBusy(false) }
  }

  async function rate(r) {
    setRating(r)
    try { // the new client's own token, before the portal opens
      await fetch(import.meta.env.VITE_API_URL + '/api/portal/signup/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ rating: r }),
      })
    } catch { /* feedback is optional */ }
    setTimeout(() => go('done'), 450)
  }

  function onContinue() {
    const problem = check()
    if (problem) return setError(problem)
    if (step === 'review') return sendCode()
    if (step === 'code') return verify()
    next()
  }

  const off = offer && Number(offer.friend_off) > 0 ? `$${offer.friend_off}` : ''
  const card = (key, value, title, sub, icon, onPick, extra = {}) => (
    <button type="button" key={value} className={'ob-card' + (key ? ' sel' : '') + (extra.big ? ' big' : '')} aria-pressed={!!key} onClick={onPick}>
      <span className="ob-ic"><Ic n={icon} /></span>
      <span><b>{title}</b><small>{sub}</small></span>
      {extra.multi && <span className="ob-tick">{key && tick}</span>}
    </button>
  )
  const one = (field, list) => <div className="ob-cards">{list.map(([v, t, s, i]) => card(a[field] === v, v, t, s, i, () => { put(field, v) }))}</div>
  const many = (field, list) => <div className="ob-grid">{list.map(([v, t, s, i]) => card(a[field].includes(v), v, t, s, i, () => toggle(field, v), { multi: true }))}</div>
  const label = (list, v) => list.find(x => x[0] === v)?.[1] || ''

  let body, wide = false, cta = 'Continue', hint = ''
  if (step === 'start') {
    body = <>
      <h1>Is this your first time filing with <em>Taxpolis</em>?</h1>
      <p className="ob-sub">A few quick questions, about 2 minutes. Your agent will already know your situation when they call, so you won’t be asked twice.</p>
      <div className="ob-cards">
        {card(false, 'new', 'Yes, I’m new to Taxpolis', off && f.ref ? `Create your account. Your friend’s referral gives you ${off} off your first filing.` : 'Create your account and tell us about your taxes.', 'user', () => go('contact'), { big: true })}
        {card(false, 'old', 'No, I’m already a client', 'Sign in with your email. We send you a code.', 'login', onBack, { big: true })}
      </div>
      <div className="ob-cert"><CertifiedStrip /></div>
    </>
  } else if (step === 'contact') {
    body = <>
      <h1>Your contact details</h1>
      <p className="ob-sub">We use these to set up your account and reach you about your return.</p>
      <div className="ob-panel">
        <div className="ob-field"><label className="ob-lbl" htmlFor="ob-name">Full name</label>
          <input id="ob-name" className="inp" autoComplete="name" autoFocus value={f.name} onChange={e => set('name', e.target.value)} placeholder="As on your passport" /></div>
        <div className="ob-field"><label className="ob-lbl" htmlFor="ob-email">Email</label>
          <input id="ob-email" className="inp" type="email" autoComplete="email" value={f.email} onChange={e => set('email', e.target.value)} placeholder="you@example.com" /></div>
        <div className="ob-field"><label className="ob-lbl" htmlFor="ob-phone">Mobile number</label>
          <div className="row" style={{ flexWrap: 'nowrap', gap: 8 }}>
            <select className="inp" style={{ width: 110 }} aria-label="Country code" value={f.country} onChange={e => set('country', e.target.value)}><option value="US">US +1</option><option value="IN">IN +91</option></select>
            <input id="ob-phone" className="inp" inputMode="tel" autoComplete="tel-national" value={f.phone} onChange={e => set('phone', e.target.value)} placeholder="10-digit number" />
          </div></div>
        <label className="cb" style={{ fontSize: 13 }}><input type="checkbox" className="chk" checked={f.consent} onChange={e => set('consent', e.target.checked)} /> Taxpolis may contact me by phone call, WhatsApp and SMS about my taxes</label>
      </div>
    </>
    hint = 'Name, email and mobile needed'
  } else if (step === 'year') {
    body = <>
      <h1>Which year are you filing for?</h1>
      <p className="ob-sub">The current year is picked for you. Choose an earlier year if you missed a filing.</p>
      <div className="ob-cards">{YEARS.map((y, i) => card(a.tax_year === y, y, `Tax year ${y}${i === 0 ? ' (current)' : ''}`, i === 0 ? 'Income from January to December ' + y + ', filed in ' + (Number(y) + 1) + '.' : 'A late or catch-up filing.', 'receipt', () => put('tax_year', y)))}</div>
    </>
  } else if (step === 'referral') {
    body = <>
      <h1>Were you referred by someone?</h1>
      <p className="ob-sub">{off ? `If a friend shared their Taxpolis referral code, enter it and you get ${off} off your first filing.` : 'If a friend shared their Taxpolis referral code, enter it here.'}</p>
      <div className="ob-panel">
        <label className="ob-lbl" htmlFor="ob-ref">Referral code</label>
        <input id="ob-ref" className="inp mono" value={f.ref} onChange={e => set('ref', e.target.value.toUpperCase())} placeholder="e.g. REF1024" maxLength={30} />
        {refInLink && <div className="ob-note"><Ic n="info" />Filled in from your friend’s link.</div>}
      </div>
      <button type="button" className="ob-skip" onClick={() => { set('ref', ''); next() }}>No referral, skip</button>
    </>
    hint = 'Optional'
  } else if (step === 'marital') {
    body = <><h1>What was your marital status on 31 December {year}?</h1><p className="ob-sub">This decides how you can file (single, jointly or separately).</p>{one('marital', MARITAL)}</>
  } else if (step === 'immigration') {
    body = <>
      <h1>What was your U.S. immigration status on 31 December {year}?</h1>
      <p className="ob-sub">It changes which forms you file and whether you count as a U.S. resident for tax.</p>
      {one('immigration', IMMIGRATION)}
      {a.immigration && a.immigration !== 'citizen' && <div className="ob-more">
        {a.immigration === 'visa' && <div className="ob-field"><span className="ob-lbl">Visa type</span>
          <div className="ob-chips">{VISA_TYPES.map(v => <button type="button" key={v} className={'ob-chip' + (a.visa_type === v ? ' sel' : '')} onClick={() => put('visa_type', v)}>{v}</button>)}</div></div>}
        <label className="ob-lbl" htmlFor="ob-cit">Country of citizenship</label>
        <select id="ob-cit" className="inp" value={a.citizenship || ''} onChange={e => put('citizenship', e.target.value)}>
          <option value="">Choose country…</option>{COUNTRIES.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>}
    </>
  } else if (step === 'state') {
    body = <>
      <h1>Which state did you live in on 31 December {year}?</h1>
      <p className="ob-sub">Most states need their own return as well as the federal one.</p>
      <div className="ob-panel">
        <label className="ob-lbl" htmlFor="ob-state">State</label>
        <select id="ob-state" className="inp" value={a.state} onChange={e => put('state', e.target.value)}><option value="">Choose state…</option>{STATES.map(s => <option key={s}>{s}</option>)}</select>
        <div className="ob-field" style={{ marginTop: 16, marginBottom: 0 }}><span className="ob-lbl">Did you move to another state during {year}?</span>
          <div className="ob-chips">{[[false, 'No, the whole year'], [true, 'Yes, I moved']].map(([v, t]) => <button type="button" key={t} className={'ob-chip' + (a.moved_states === v ? ' sel' : '')} onClick={() => put('moved_states', v)}>{t}</button>)}</div></div>
        {a.moved_states && <div className="ob-note"><Ic n="info" />No problem. You may file a part-year return in each state; your agent will ask for the dates.</div>}
      </div>
    </>
  } else if (step === 'spouse') {
    body = <>
      <h1>About your spouse</h1>
      <p className="ob-sub">Married couples can often save by filing together. Two quick questions.</p>
      <div className="ob-panel">
        <div className="ob-field"><span className="ob-lbl">Spouse’s status</span>
          <div className="ob-chips">{[...VISA_TYPES, 'Green card', 'US citizen', 'NRI'].map(v => <button type="button" key={v} className={'ob-chip' + (a.spouse_visa === v ? ' sel' : '')} onClick={() => put('spouse_visa', v)}>{v === 'NRI' ? 'Lives outside the U.S.' : v}</button>)}</div></div>
        <div className="ob-field" style={{ marginBottom: 0 }}><span className="ob-lbl">Does your spouse have an SSN or ITIN?</span>
          <div className="ob-chips">{[['yes', 'Yes'], ['no', 'Not yet'], ['unsure', 'Not sure']].map(([v, t]) => <button type="button" key={v} className={'ob-chip' + (a.spouse_tin === v ? ' sel' : '')} onClick={() => put('spouse_tin', v)}>{t}</button>)}</div></div>
        {a.spouse_tin === 'no' && <div className="ob-note"><Ic n="info" />We can apply for an ITIN for your spouse along with your return.</div>}
      </div>
    </>
    hint = 'You can skip these'
  } else if (step === 'income') {
    wide = true
    body = <><h1>Hi <em>{first}</em>, what income did you have in {year}?</h1><p className="ob-sub">Pick all that apply. You’ll upload the forms later, nothing is needed now.</p>{many('income', INCOME)}</>
    hint = a.income.length ? `${a.income.length} selected` : 'Pick at least one'
  } else if (step === 'expenses') {
    wide = true
    body = <><h1>Any of these expenses in {year}?</h1><p className="ob-sub">These can lower your tax. Pick all that apply.</p>{many('expenses', EXPENSES)}</>
    hint = a.expenses.length ? `${a.expenses.length} selected` : 'Skipping is fine'
  } else if (step === 'review') {
    const rows = [
      ['Name', f.name, 'contact'], ['Email', f.email, 'contact'], ['Mobile', `${f.country === 'US' ? '+1' : '+91'} ${f.phone}`, 'contact'],
      ['Tax year', year, 'year'], ...(f.ref ? [['Referral code', f.ref, 'referral']] : []),
      ['Marital status', label(MARITAL, a.marital), 'marital'],
      ['Status', label(IMMIGRATION, a.immigration) + (a.immigration === 'visa' && a.visa_type ? ` · ${a.visa_type}` : '') + (a.citizenship ? ` · ${a.citizenship}` : ''), 'immigration'],
      ...(a.immigration !== 'nri' ? [['State', a.state + (a.moved_states ? ' · moved during the year' : ''), 'state']] : []),
      ...(married && (a.spouse_visa || a.spouse_tin) ? [['Spouse', [a.spouse_visa, { yes: 'has SSN / ITIN', no: 'no SSN / ITIN yet', unsure: 'not sure about SSN / ITIN' }[a.spouse_tin]].filter(Boolean).join(' · '), 'spouse']] : []),
      ['Income', a.income.map(v => label(INCOME, v)).join(', '), 'income'], ['Expenses', a.expenses.map(v => label(EXPENSES, v)).join(', ') || 'None picked', 'expenses'],
    ]
    body = <>
      <h1>Check your answers</h1>
      <p className="ob-sub">Then we email a 6-digit code to <b>{f.email.trim()}</b> to confirm it’s you. No password needed.</p>
      <div className="ob-sum">{rows.map(([k, v, s]) => <div key={k}><span>{k}</span><p>{v}</p><a onClick={() => go(s)}>Change</a></div>)}</div>
      <label className="cb" style={{ fontSize: 13, marginTop: 16 }}><input type="checkbox" className="chk" checked={f.terms} onChange={e => set('terms', e.target.checked)} /> I agree to the terms and privacy policy</label>
      <div className="ob-note"><Ic n="shield" />We never ask for your SSN, bank details or a password here. Those are added later in your secure portal.</div>
    </>
    cta = busy ? 'Sending…' : 'Email me a code'
  } else if (step === 'code') {
    body = <>
      <h1>Enter your code</h1>
      <p className="ob-sub">We emailed a 6-digit code to <b>{f.email.trim()}</b>. It works once and expires in 15 minutes.</p>
      <div className="ob-panel" style={{ maxWidth: 420, margin: '0 auto', textAlign: 'center' }}>
        <form onSubmit={e => { e.preventDefault(); verify() }}><OtpInput value={code} onChange={setCode} onComplete={verify} shake={shake} /></form>
        <p className="muted" style={{ fontSize: 13, marginTop: 16 }}>
          {wait > 0 ? <>Didn’t get it? Ask again in {wait}s</> : <>Didn’t get it? <a className="au-link" onClick={sendCode}>Send a new code</a></>}
          {' · '}<a className="au-link" onClick={() => go('contact')}>Change email</a>
        </p>
      </div>
    </>
    cta = busy ? 'Checking…' : 'Create my account'
  } else if (step === 'feedback') {
    body = <>
      <div className="ob-done-ic">{tick}</div>
      <h1>Welcome to Taxpolis, {first}!</h1>
      <p className="ob-sub">Your account is ready. One last tap: how was signing up?</p>
      <div className="ob-panel" style={{ maxWidth: 460, margin: '0 auto' }}>
        <div className="ob-rate">{[['love', '😍', 'Loved it'], ['better', '🙂', 'Could be better'], ['hate', '😕', 'Didn’t like it']].map(([v, e, t]) =>
          <button type="button" key={v} className={rating === v ? 'sel' : ''} onClick={() => rate(v)}><span>{e}</span>{t}</button>)}</div>
      </div>
      <button type="button" className="ob-skip" onClick={() => go('done')}>Skip</button>
    </>
  } else if (step === 'done') {
    body = <>
      <h1>{first}, here’s <em>what happens next</em></h1>
      <p className="ob-sub">{rating ? 'Thanks for telling us. ' : ''}We’ve saved your answers, so you won’t be asked them again.</p>
      <div className="ob-panel">
        <ol className="ob-steps">
          <li><i>1</i><div><b>A Taxpolis agent contacts you</b><small>They already have your answers and will confirm your fee range for {year}.</small></div></li>
          <li><i>2</i><div><b>Upload your documents</b><small>You get a secure checklist in your portal, made for {a.income.length > 1 ? 'your kinds of income' : 'your situation'}.</small></div></li>
          <li><i>3</i><div><b>Your CPA prepares the return</b><small>You see the estimate first and pay only after you agree.</small></div></li>
          <li><i>4</i><div><b>Review, sign and we file</b><small>Track every step in your portal until the IRS accepts it.</small></div></li>
        </ol>
      </div>
      {off && <div className="ob-ref">
        <span className="ob-lbl" style={{ color: 'var(--brand-ink)' }}>Refer friends and family</span>
        <h3>Friends get <em>{off} off</em> their first filing</h3>
        <small className="muted">{offer.headline}. Your own referral code appears in your portal as soon as your file opens.</small>
      </div>}
    </>
    cta = 'Go to my portal'
  }

  const shown = flow.indexOf(step) > 0 && !['feedback', 'done'].includes(step)
  const stage = stageOf(step)
  const inStage = flow.filter(s => stageOf(s) === stage && s !== 'start')
  const part = Math.max(1, inStage.indexOf(step) + 1) / Math.max(1, inStage.length)
  return (
    <div className="ob" id="onboarding">
      <header className="ob-top">
        <div className="au-logo"><span className="logo">T</span>Taxpolis</div>
        {off ? <span className="ob-offer">Referred by a friend? {off} off your first filing</span> : <span />}
      </header>
      <main className={'ob-body' + (wide ? ' wide' : '')}>
        {shown && <div className="ob-prog" aria-label={`Step ${flow.indexOf(step)} of ${flow.length - 1}`}>
          {STAGES.map((t, i) => <div key={t} className={i === stage ? 'on' : i < stage ? 'done' : ''}><i><b style={{ width: i < stage ? '100%' : i === stage ? `${part * 100}%` : 0 }} /></i>{t}</div>)}
        </div>}
        <div className="ob-step" key={step}>{body}</div>
        {error && <div className="err" role="alert" style={{ textAlign: 'center', marginTop: 14 }}>{error}</div>}
      </main>
      {step !== 'start' && step !== 'feedback' && <footer className="ob-bar"><div>
        {step !== 'done' && <button type="button" className="btn ghost" onClick={back}>← Back</button>}
        <span className="hint">{hint}</span>
        <button type="button" className="btn pri" disabled={busy || (step === 'code' && locked)}
          onClick={step === 'done' ? () => setToken(token) : onContinue}>{cta}</button>
      </div></footer>}
    </div>
  )
}
