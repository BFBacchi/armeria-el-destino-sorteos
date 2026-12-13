import { createAdminClient } from './supabase-admin'

export async function checkLatePayments() {
  const supabase = createAdminClient()
  const { data: count } = await supabase.rpc('limpiar_reservas_vencidas')
  return count
}
