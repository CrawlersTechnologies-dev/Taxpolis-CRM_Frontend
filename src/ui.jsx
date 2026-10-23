import { useEffect, useRef, useState } from 'react'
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
