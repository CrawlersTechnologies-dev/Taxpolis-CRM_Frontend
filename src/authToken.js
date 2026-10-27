// Django's login token (after Google + the emailed code).
// Kept in localStorage when "Keep me signed in" is ticked (survives closing
// the browser), in sessionStorage when it isn't.
const KEY = 'tx-token'
const KEEP_KEY = 'tx-keep-signed-in'

const keep = () => { try { return localStorage.getItem(KEEP_KEY) !== '0' } catch { return true } }

// The token's expiry, read from its middle part (no secrets in it).
function expiresAt(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(part)).exp * 1000
  } catch {
    return 0
  }
}

export function setKeepSignedIn(on) {
  try { localStorage.setItem(KEEP_KEY, on ? '1' : '0') } catch { /* storage blocked */ }
}

export function getToken() {
  let token = null
  try { token = localStorage.getItem(KEY) || sessionStorage.getItem(KEY) } catch { /* storage blocked */ }
  if (token && expiresAt(token) <= Date.now()) {
    clearToken()
    return null
  }
  return token
}

export function setToken(token) {
  try {
    const [store, other] = keep() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
    store.setItem(KEY, token)
    other.removeItem(KEY)
  } catch { /* storage blocked */ }
  window.dispatchEvent(new Event('tx:auth'))
}

export function clearToken() {
  try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY) } catch { /* storage blocked */ }
  window.dispatchEvent(new Event('tx:auth'))
}
