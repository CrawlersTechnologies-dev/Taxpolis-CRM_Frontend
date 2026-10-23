import { createClient } from '@supabase/supabase-js'

// "Keep me signed in on this device": ticked keeps the session in
// localStorage (survives closing the browser); unticked keeps it in
// sessionStorage (gone when the browser closes).
const KEEP_KEY = 'tx-keep-signed-in'

export function setKeepSignedIn(keep) {
  try { localStorage.setItem(KEEP_KEY, keep ? '1' : '0') } catch { /* storage blocked */ }
}

function keepSignedIn() {
  try { return localStorage.getItem(KEEP_KEY) !== '0' } catch { return true }
}

const sessionStore = {
  getItem: key => {
    try { return localStorage.getItem(key) ?? sessionStorage.getItem(key) } catch { return null }
  },
  setItem: (key, value) => {
    try {
      const [keep, drop] = keepSignedIn() ? [localStorage, sessionStorage] : [sessionStorage, localStorage]
      keep.setItem(key, value)
      drop.removeItem(key)
    } catch { /* storage blocked */ }
  },
  removeItem: key => {
    try { localStorage.removeItem(key); sessionStorage.removeItem(key) } catch { /* storage blocked */ }
  },
}

// Only public values: the project URL and the publishable key.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { storage: sessionStore } },
)
