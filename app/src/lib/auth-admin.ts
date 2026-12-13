import { createAdminClient } from './supabase-admin'
import { verificarAdmin } from './admin'

/**
 * Valida el Bearer token de Supabase Auth y confirma que el email
 * pertenezca a la allowlist `admin_emails` de `configuracion`.
 * Devuelve el email admin o null si no está autorizado.
 * Nunca confía en headers falsificables como `x-user-email`.
 */
export async function getAdminEmail(req: Request): Promise<string | null> {
  const authHeader = req.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) return null

  const token = authHeader.slice(7).trim()
  if (!token) return null

  try {
    const supabase = createAdminClient()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token)
    if (error || !user?.email) return null
    if (!(await verificarAdmin(user.email))) return null
    return user.email
  } catch {
    return null
  }
}
