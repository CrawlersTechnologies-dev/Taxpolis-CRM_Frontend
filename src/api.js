import { clearToken, getToken } from './authToken'

const API_URL = import.meta.env.VITE_API_URL

export class ApiError extends Error {
  constructor(status, message, data = {}) {
    super(message)
    this.status = status
    this.data = data
  }
}

// What a person sees when something fails: plain words, never a status code.
const PLAIN = {
  400: 'Something in what was sent isn’t right. Check it and try again.',
  401: 'Your sign-in has ended. Please sign in again.',
  403: 'Your role isn’t allowed to do this.',
  404: 'We couldn’t find that. It may have been moved or removed.',
  405: 'That action isn’t available here.',
  409: 'That clashes with something already saved. Reload and try again.',
  413: 'That file is too large.',
  429: 'Too many tries. Please wait a few minutes and try again.',
}
// Messages Django REST Framework gives when the server has nothing better to say.
const GENERIC = {
  'Not found.': PLAIN[404],
  'You do not have permission to perform this action.': PLAIN[403],
  'Authentication credentials were not provided.': PLAIN[401],
  'Invalid token.': PLAIN[401],
}
const plainStatus = status => PLAIN[status] || (status >= 500 ? 'Something went wrong on our side. Please try again in a moment. If it keeps happening, tell the Owner.' : 'That didn’t work. Please try again.')

// The first readable message in a Django REST Framework error body:
// {"detail": "..."} or {"field": ["..."]}.
function messageOf(body, status) {
  const first = typeof body.detail === 'string' ? body.detail : Object.values(body).flat().find(v => typeof v === 'string')
  if (!first || status >= 500 || /^<|Traceback|HTTP \d{3}/.test(first)) return plainStatus(status)
  return GENERIC[first] || first
}

// Calls the Django API with the signed-in person's login token.
// Django checks the token and decides what this person may see and do.
async function currentToken() {
  return getToken()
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
    throw new ApiError(0, 'Can’t reach Taxpolis right now. Check your internet and try again.')
  }
  const json = await res.json().catch(() => ({}))
  // The token expired or was refused: sign out, back to sign-in.
  if (res.status === 401 && token && token === getToken()) clearToken()
  if (!res.ok) throw new ApiError(res.status, messageOf(json, res.status), json)
  // Something changed: let the counters and the bell refresh.
  if (method !== 'GET') window.dispatchEvent(new Event('tx:changed'))
  return json
}

export const apiGet = path => request('GET', path)
export const apiPost = (path, body) => request('POST', path, body)
export const apiPatch = (path, body) => request('PATCH', path, body)
export const apiPut = (path, body) => request('PUT', path, body)
export const apiDelete = (path, body) => request('DELETE', path, body)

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
  if (!res.ok) {
    let said = ''
    try { said = (await res.json()).detail || '' } catch { /* not JSON */ }
    throw new ApiError(res.status, said && res.status < 500 ? said : 'The download didn’t work. Please try again.')
  }
  return res.blob()
}

// Saves a file from the API. The link is put on the page and cleaned up a little later: some browsers (Chrome on Chromebooks
// especially) cancel the download if the link is removed or revoked in the same instant it is clicked.
export async function apiDownload(path, filename) {
  const url = URL.createObjectURL(await apiBlob(path))
  const a = Object.assign(document.createElement('a'), { href: url, download: filename, style: 'display:none' })
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url) }, 60000)
}
