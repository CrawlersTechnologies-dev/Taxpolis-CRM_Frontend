// Keeps phone numbers and email addresses from leaving the CRM through copy, cut, drag and the right-click menu. Used on every staff screen.
//
// What it does: when someone copies text that contains a phone number, the number on the clipboard is replaced by dots
// (the rest of the text is copied as normal). Phone links and anything marked "nocopy" can't be selected, dragged or
// right-clicked. This stops copy and paste. It can't stop someone reading a number off the screen or taking a photo of it.

// Digits with the usual separators (an opening bracket or + may start it). Counted below, so dates and amounts are left alone;
// a run that is followed by ":digit" is a time ("2026-12-01 06:05"), not a phone number.
const RUN = /[+(]?\d[\d\s().-]{8,}\d(?!:\d)/g
export const HIDDEN = '••• ••• ••••'

export function maskPhones(text) {
  return String(text ?? '').replace(RUN, m => (m.replace(/\D/g, '').length >= 10 ? HIDDEN : m))
}

export function hasPhone(text) {
  return maskPhones(text) !== String(text ?? '')
}

// Email addresses are hidden the same way (the rest of the text is kept).
const EMAIL = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+/g
export const HIDDEN_EMAIL = '••••@••••'

export function maskContacts(text) {
  return maskPhones(text).replace(EMAIL, HIDDEN_EMAIL)
}

export function hasContact(text) {
  return maskContacts(text) !== String(text ?? '')
}

// Only what the Owner hasn't allowed is hidden: phones, emails or both (Admin → Mobile numbers).
export function maskWhat(text, { phones = true, emails = true } = {}) {
  let out = String(text ?? '')
  if (phones) out = maskPhones(out)
  if (emails) out = out.replace(EMAIL, HIDDEN_EMAIL)
  return out
}

// Starts the guard; returns a function that stops it. `onBlock` is told each time a copy was changed (the screen shows a short notice).
// `what` says what to keep in: { phones, emails } (both by default).
export function installCopyGuard(onBlock, what = { phones: true, emails: true }) {
  const has = text => maskWhat(text, what) !== String(text ?? '')
  const selected = e => {
    const t = e.target
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && typeof t.selectionStart === 'number') {
      try { return t.value.slice(t.selectionStart, t.selectionEnd) } catch { return '' }
    }
    return String(window.getSelection?.() ?? '')
  }
  const locked = e => what.phones && e.target?.closest?.('a[href^="tel:"], .nocopy')

  const onCopy = e => {
    const text = selected(e)
    if (!has(text)) return
    e.clipboardData?.setData('text/plain', maskWhat(text, what))
    e.preventDefault()
    onBlock?.()
  }
  const onCut = e => { if (has(selected(e))) { e.preventDefault(); onBlock?.() } }
  const onMenu = e => { if (locked(e)) e.preventDefault() }
  const onDrag = e => { if (locked(e) || has(selected(e))) e.preventDefault() }

  document.addEventListener('copy', onCopy, true)
  document.addEventListener('cut', onCut, true)
  document.addEventListener('contextmenu', onMenu, true)
  document.addEventListener('dragstart', onDrag, true)
  return () => {
    document.removeEventListener('copy', onCopy, true)
    document.removeEventListener('cut', onCut, true)
    document.removeEventListener('contextmenu', onMenu, true)
    document.removeEventListener('dragstart', onDrag, true)
  }
}
