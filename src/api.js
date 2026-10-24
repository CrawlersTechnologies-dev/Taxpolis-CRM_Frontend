import { clearToken, getToken } from './authToken'
import { supabase } from './supabase'

const API_URL = import.meta.env.VITE_API_URL

export class ApiError extends Error {
  constructor(status, message, data = {}) {
    super(message)
    this.status = status
    this.data = data
  }
}

// The first readable message in a Django REST Framework error body:
// {"detail": "..."} or {"field": ["..."]}.
function messageOf(body, status) {
  if (body.detail) return body.detail
  const first = Object.values(body).flat().find(v => typeof v === 'string')
  return first || `Request failed (HTTP ${status})`
}

// Calls the Django API with the signed-in user's Supabase token.
// Django checks the token and decides what this person may see and do.
// The signed-in person's token: Django's own (Google + emailed code) if there
// is one, else the older Supabase session's.
async function currentToken() {
  const own = getToken()
  if (own) return own
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token
}

async function request(method, path, body) {
  const token = await currentToken()
  const headers = token ? { Authorization: `Bearer ${token}` } : {}
  let payload
  if (body instanceof FormData) payload = body
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
    payload = JSON.stringify(body)
  }
  let res
  try {
    res = await fetch(API_URL + path, { method, headers, body: payload })
  } catch {
    throw new ApiError(0, 'Can’t reach the CRM server. Is Django running on ' + API_URL + '?')
  }
  const json = await res.json().catch(() => ({}))
  // Django's token expired or was refused: sign out of it, back to sign-in.
  if (res.status === 401 && token && token === getToken()) clearToken()
  if (!res.ok) throw new ApiError(res.status, messageOf(json, res.status), json)
  // Something changed: let the counters and the bell refresh.
  if (method !== 'GET') window.dispatchEvent(new Event('tx:changed'))
  return json
}

export const apiGet = path => request('GET', path)
export const apiPost = (path, body) => request('POST', path, body)
export const apiPatch = (path, body) => request('PATCH', path, body)

// Query string from an object, leaving out empty values.
export function qs(params) {
  const p = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => {
    if (v !== '' && v !== null && v !== undefined && v !== false) p.set(k, v === true ? '1' : v)
  })
  const s = p.toString()
  return s ? '?' + s : ''
}

// A file from the API (not JSON), e.g. the sample CSV.
export async function apiBlob(path) {
  const res = await fetch(API_URL + path, { headers: { Authorization: `Bearer ${await currentToken()}` } })
  if (!res.ok) throw new ApiError(res.status, 'Download failed')
  return res.blob()
}

export async function apiDownload(path, filename) {
  const url = URL.createObjectURL(await apiBlob(path))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}
