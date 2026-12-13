import { createAdminClient } from './supabase-admin'

const FALLBACK_ADMIN_EMAILS = [
  'admin@armeriaeldestino.com',
  'armeriaeldestino@gmail.com',
]

export async function verificarAdmin(email: string | null | undefined): Promise<boolean> {
  if (!email) return false

  const normalizedEmail = email.toLowerCase().trim()

  // 1. Verificar contra fallbacks predeterminados (para evitar bloqueos si la DB no está seedada)
  if (FALLBACK_ADMIN_EMAILS.map(e => e.toLowerCase()).includes(normalizedEmail)) {
    return true
  }

  try {
    const supabase = createAdminClient()
    const { data } = await supabase
      .from('configuracion')
      .select('valor')
      .eq('clave', 'admin_emails')
      .single()

    if (!data) return false

    const adminEmails: string[] = Array.isArray(data.valor) ? data.valor : []
    return adminEmails.map((e) => String(e).toLowerCase().trim()).includes(normalizedEmail)
  } catch {
    return false
  }
}
