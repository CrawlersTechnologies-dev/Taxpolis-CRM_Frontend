import { useEffect, useRef } from 'react'

// The prototype's 6-box code input: moves to the next box as you type,
// goes back on Backspace, accepts a pasted code, and calls onComplete
// when all 6 digits are in.
export default function OtpInput({ value, onChange, onComplete, shake }) {
  const boxes = useRef([])
  const digits = Array.from({ length: 6 }, (_, i) => value[i] || '')

  useEffect(() => { setTimeout(() => boxes.current[0]?.focus(), 60) }, [])
  useEffect(() => { if (!value) boxes.current[0]?.focus() }, [value])

  function set(next) {
    onChange(next)
    if (next.length === 6) onComplete(next)
  }

  function onInput(i, e) {
    const typed = e.target.value.replace(/\D/g, '')
    // Several digits at once (phone or password-manager code autofill): fill the boxes like a paste.
    if (typed.length > 1) {
      const all = (value.slice(0, i) + typed).slice(0, 6)
      set(all)
      boxes.current[Math.min(all.length, 5)].focus()
      return
    }
    const d = typed.slice(-1)
    const next = (value.slice(0, i) + d + value.slice(i + 1)).slice(0, 6)
    set(next.replace(/\s/g, ''))
    if (d && boxes.current[i + 1]) boxes.current[i + 1].focus()
  }

  function onKeyDown(i, e) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      onChange(value.slice(0, i - 1))
      boxes.current[i - 1].focus()
    }
  }

  function onPaste(e) {
    const d = (e.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 6)
    if (!d) return
    e.preventDefault()
    set(d)
    boxes.current[Math.min(d.length, 5)].focus()
  }

  return (
    <div className={'otp' + (shake ? ' shake' : '')}>
      {digits.map((d, i) => (
        <input key={i} ref={el => { boxes.current[i] = el }} className={d ? 'f' : ''} inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={i === 0 ? 6 : 1} aria-label={`Digit ${i + 1}`}
          value={d} onChange={e => onInput(i, e)} onKeyDown={e => onKeyDown(i, e)} onPaste={onPaste} />
      ))}
    </div>
  )
}
