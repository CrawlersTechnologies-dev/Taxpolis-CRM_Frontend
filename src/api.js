import { supabase } from './supabase'

const API_URL = import.meta.env.VITE_API_URL

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

// Calls the Django API with the signed-in user's Supabase token.
// Django checks the token and decides what this person may see.
export async function apiGet(path) {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  let res
  try {
    res = await fetch(API_URL + path, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  } catch {
    throw new ApiError(0, 'Can’t reach the CRM server. Is Django running on ' + API_URL + '?')
  }
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, body.detail || `Request failed (HTTP ${res.status})`)
  return body
}
