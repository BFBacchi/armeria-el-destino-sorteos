export const instant = false

import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { verificarAdmin } from '@/lib/admin'
import { AdminLayoutClient } from '../AdminLayoutClient'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await connection()
  const supabase = await createSupabaseServerClient()

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    redirect('/admin/login')
  }

  const esAdmin = await verificarAdmin(user.email)
  if (!esAdmin) {
    redirect('/admin/login?error=unauthorized')
  }

  return <AdminLayoutClient user={{ email: user.email! }}>{children}</AdminLayoutClient>
}
