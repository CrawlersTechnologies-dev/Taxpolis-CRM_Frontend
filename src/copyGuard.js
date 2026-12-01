// Keeps phone numbers from leaving the CRM through copy, cut, drag and the right-click menu. Used on every staff screen.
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

// Starts the guard; returns a function that stops it. `onBlock` is told each time a copy was changed (the screen shows a short notice).
export function installCopyGuard(onBlock) {
  const selected = e => {
    const t = e.target
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && typeof t.selectionStart === 'number') {
      try { return t.value.slice(t.selectionStart, t.selectionEnd) } catch { return '' }
    }
    return String(window.getSelection?.() ?? '')
  }
  const locked = e => e.target?.closest?.('a[href^="tel:"], .nocopy')

  const onCopy = e => {
    const text = selected(e)
    if (!hasPhone(text)) return
    e.clipboardData?.setData('text/plain', maskPhones(text))
    e.preventDefault()
    onBlock?.()
  }
  const onCut = e => { if (hasPhone(selected(e))) { e.preventDefault(); onBlock?.() } }
  const onMenu = e => { if (locked(e)) e.preventDefault() }
  const onDrag = e => { if (locked(e) || hasPhone(selected(e))) e.preventDefault() }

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
