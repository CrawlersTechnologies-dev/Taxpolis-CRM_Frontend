import { useEffect, useRef, useState } from 'react'

// Google's sign-in library. The address can be overridden in frontend/.env
// (VITE_GOOGLE_GSI_URL) only for local testing with a stand-in; leave it unset.
const GSI_URL = import.meta.env.VITE_GOOGLE_GSI_URL || 'https://accounts.google.com/gsi/client'
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

let loading = null
function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve()
  loading ??= new Promise((resolve, reject) => {
    const s = Object.assign(document.createElement('script'), { src: GSI_URL, async: true, defer: true })
    s.onload = resolve
    s.onerror = () => { loading = null; reject(new Error('Google sign-in could not load. Check your connection.')) }
    document.head.appendChild(s)
  })
  return loading
}

// Google's official "Continue with Google" button (Google Identity Services).
// onCredential gets the Google ID token; Django checks it, never this page.
export default function GoogleButton({ onCredential, disabled }) {
  const box = useRef(null)
  const latest = useRef(onCredential)
  const [error, setError] = useState(CLIENT_ID ? '' : 'Google sign-in is not set up (VITE_GOOGLE_CLIENT_ID).')
  latest.current = onCredential

  useEffect(() => {
    if (!CLIENT_ID) return
    let alive = true
    loadGoogle().then(() => {
      if (!alive || !box.current) return
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: response => latest.current(response.credential),
        ux_mode: 'popup',
        auto_select: false,
        cancel_on_tap_outside: true,
      })
      window.google.accounts.id.renderButton(box.current, {
        type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular',
        logo_alignment: 'center', width: Math.min(400, Math.max(200, box.current.offsetWidth || 360)),
      })
    }, err => alive && setError(err.message))
    return () => { alive = false }
  }, [])

  return (
    <div style={{ opacity: disabled ? 0.5 : 1, pointerEvents: disabled ? 'none' : undefined }}>
      <div ref={box} style={{ display: 'flex', justifyContent: 'center', minHeight: 44 }} aria-label="Sign in with Google" />
      {error && <span className="err" role="alert">{error}</span>}
    </div>
  )
}
