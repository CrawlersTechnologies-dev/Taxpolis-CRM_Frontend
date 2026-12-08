import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ICONS } from './iconPaths'

// Same markup as the prototype's ic(): <svg class="i"> with the icon's paths.
// The paths are fixed strings from iconPaths.js, never user input.
export function Icon({ name, style, className = 'i' }) {
  return <svg className={className} viewBox="0 0 24 24" style={style}
    dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />
}

export function Avatar({ name, small }) {
  const ini = (name || '?').split(/\s+/).map(x => x[0]).join('').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase()
  return <span className={'av' + (small ? ' sm' : '')}>{ini || '?'}</span>
}

/* Toasts: the prototype's bottom-right messages. */
let pushToast = () => {}
export function toast(msg, icon = 'check') { pushToast(msg, icon) }

export function Toasts() {
  const [items, setItems] = useState([])
  useEffect(() => {
    pushToast = (msg, icon) => {
      const id = Math.random()
      setItems(t => [...t, { id, msg, icon }])
      setTimeout(() => setItems(t => t.map(x => x.id === id ? { ...x, out: true } : x)), 2800)
      setTimeout(() => setItems(t => t.filter(x => x.id !== id)), 3060)
    }
    return () => { pushToast = () => {} }
  }, [])
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map(t => <div key={t.id} className={'toast' + (t.out ? ' out' : '')}><Icon name={t.icon} /><span>{t.msg}</span></div>)}
    </div>
  )
}

/* Small pieces with the prototype's markup (pill(), panel(), fld(), note(), empty()). */
export function Pill({ tone = '', dot, children }) {
  return <span className={'pill ' + tone}>{dot && <span className="d" />}{children}</span>
}

export function Panel({ title, right, sub, flush, children, className = '' }) {
  return (
    <section className={'panel ' + className}>
      {title && <div className="panel-h"><h3>{title}</h3>{right && <div className="r">{right}</div>}</div>}
      {sub && <div className="panel-sub">{sub}</div>}
      <div className={'panel-b' + (flush ? ' flush' : '')}>{children}</div>
    </section>
  )
}

export function Field({ label, children, className = '' }) {
  return <div className={'field ' + className}><label>{label}</label>{children}</div>
}

export function Note({ icon = 'info', tone = '', children }) {
  return <div className={'note ' + tone}><Icon name={icon} /><div>{children}</div></div>
}

export function Empty({ title, children, action }) {
  return (
    <div className="empty">
      <Icon name="folder" style={{ width: 28, height: 28, color: 'var(--faint)' }} />
      <b style={{ marginTop: 8, display: 'block' }}>{title}</b>
      {children}
      {action && <div style={{ marginTop: 12 }}>{action}</div>}
    </div>
  )
}

/* "3h ago", "yesterday" — the prototype's ago(). */
export function ago(iso) {
  const d = Date.now() - new Date(iso).getTime()
  const MIN = 60e3, HR = 60 * MIN, DAY = 24 * HR
  if (d < MIN) return 'just now'
  if (d < HR) return Math.floor(d / MIN) + 'm ago'
  if (d < DAY) return Math.floor(d / HR) + 'h ago'
  const n = Math.floor(d / DAY)
  return n === 1 ? 'yesterday' : n + 'd ago'
}

/* The prototype's modal(): a form in a centred window. onSubmit gets the form
   values; return a string to show it as an error, or a promise. */
export function Modal({ title, submit = 'Save', danger, wide, portal = false, onSubmit, onClose, children }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState(false)
  const form = useRef(null)

  const close = () => { setOut(true); setTimeout(onClose, 180) }

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') close() }
    document.addEventListener('keydown', onKey)
    const first = form.current?.querySelector('input:not([type=hidden]):not([readonly]):not([type=checkbox]):not([type=radio]),select,textarea')
    setTimeout(() => first?.focus(), 50)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  async function submitForm(e) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(form.current).entries())
    form.current.querySelectorAll('input[type=checkbox][name]').forEach(c => { values[c.name] = c.checked })
    setError('')
    setBusy(true)
    try {
      const result = await onSubmit(values)
      if (typeof result === 'string') setError(result)
      else if (result !== false) close() // returning false keeps the form open (a multi-step form moving on)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const modal = (
    <div className={'mdl-wrap' + (out ? ' out' : '')}>
      <div className="mdl-scrim" onClick={close} />
      <form ref={form} className={'mdl' + (wide ? ' wide' : '')} noValidate onSubmit={submitForm}>
        <div className="mdl-h"><h3>{title}</h3>
          <button type="button" className="icon-btn" aria-label="Close" onClick={close}><Icon name="x" /></button>
        </div>
        <div className="mdl-b">{children}</div>
        <div className="mdl-f">
          {error && <span className="err" role="alert">{error}</span>}
          <button type="button" className="btn ghost" onClick={close}>{submit ? 'Cancel' : 'Close'}</button>
          {submit && <button type="submit" className={'btn ' + (danger ? 'dan' : 'pri')} disabled={busy}>{submit}</button>}
        </div>
      </form>
    </div>
  )
  return portal ? createPortal(modal, document.body) : modal
}

/* Dropdown like the prototype's .dd: opens on its button, closes on outside click or Escape. */
export function Dropdown({ id, button, children, className = '' }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = e => { if (e.type === 'keydown' ? e.key === 'Escape' : !ref.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close) }
  }, [open])
  return (
    <div id={id} ref={ref} className={'dd' + (open ? ' open' : '') + (className ? ' ' + className : '')}>
      {button({ open, toggle: () => setOpen(o => !o) })}
      <div onClick={e => { if (e.target.closest('button')) setOpen(false) }}>{children}</div>
    </div>
  )
}
