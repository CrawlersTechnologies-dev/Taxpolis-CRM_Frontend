import { ApiError } from './api'

const API_URL = import.meta.env.VITE_API_URL
const PARAM = 'upload'

export const uploadToken = () => new URLSearchParams(window.location.search).get(PARAM)

// No sign-in on the upload page: the secret link is the key, and every call carries it.
// Pass a FormData as `body` (file uploads) or a plain object as `json`.
export async function call(method, token, path, body, json) {
  let res
  try {
    res = await fetch(`${API_URL}/api/upload/${encodeURIComponent(token)}${path}`, {
      method, body: json ? JSON.stringify(json) : body, headers: json ? { 'Content-Type': 'application/json' } : undefined,
    })
  } catch {
    throw new ApiError(0, 'Can’t reach Taxpolis right now. Check your internet and try again.')
  }
  const out = await res.json().catch(() => ({}))
  if (!res.ok) {
    const first = Array.isArray(out) ? out[0] : out.detail || Object.values(out).flat().find(v => typeof v === 'string')
    throw new ApiError(res.status, first && res.status < 500 ? first : "Something went wrong on our side. Please try again in a moment.", out)
  }
  return out
}
