import { createClient } from '@/lib/supabase'

export async function fetchAdmin(url: string, options: RequestInit = {}) {
  const supabase = createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  const headers = {
    'Content-Type': 'application/json',
    ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    ...options.headers,
  }

  const res = await fetch(url, { ...options, headers })
  return res
}
