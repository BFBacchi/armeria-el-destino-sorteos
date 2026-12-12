export const instant = false

import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { AdminDashboardClient } from '../AdminDashboardClient'

interface Stats {
  totalNumeros: number
  libres: number
  reservados: number
  vendidos: number
  totalParticipantes: number
  totalMonto: number
  ordenesPendientes: number
  ordenesPagadas: number
  ordenesRevision: number
}

async function getStats(): Promise<Stats> {
  const cookieStore = await cookies()
  
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
        set() {},
        remove() {},
      },
    }
  )

  try {
    const [
      { count: totalNumeros },
      { count: libres },
      { count: reservados },
      { count: vendidos },
      { count: totalParticipantes },
      { data: ordenes },
    ] = await Promise.all([
      supabase.from('numeros').select('*', { count: 'exact', head: true }),
      supabase.from('numeros').select('*', { count: 'exact', head: true }).eq('estado', 'libre'),
      supabase.from('numeros').select('*', { count: 'exact', head: true }).eq('estado', 'reservado'),
      supabase.from('numeros').select('*', { count: 'exact', head: true }).eq('estado', 'vendido'),
      supabase.from('participantes').select('*', { count: 'exact', head: true }),
      supabase.from('ordenes').select('estado, monto').order('creado_en', { ascending: false }).limit(500),
    ])

    const totalMonto = ordenes?.reduce((sum, o) => sum + Number(o.monto), 0) || 0
    const ordenesPendientes = ordenes?.filter((o) => o.estado === 'pendiente').length || 0
    const ordenesPagadas = ordenes?.filter((o) => o.estado === 'pagado').length || 0
    const ordenesRevision = ordenes?.filter((o) => o.estado === 'revision_manual').length || 0

    return {
      totalNumeros: totalNumeros || 100,
      libres: libres || 0,
      reservados: reservados || 0,
      vendidos: vendidos || 0,
      totalParticipantes: totalParticipantes || 0,
      totalMonto,
      ordenesPendientes,
      ordenesPagadas,
      ordenesRevision,
    }
  } catch {
    // Fallback demo
    return {
      totalNumeros: 100,
      libres: 85,
      reservados: 5,
      vendidos: 10,
      totalParticipantes: 8,
      totalMonto: 425000,
      ordenesPendientes: 3,
      ordenesPagadas: 7,
      ordenesRevision: 1,
    }
  }
}

export default async function AdminDashboard() {
  const stats = await getStats()
  return <AdminDashboardClient initialStats={stats} />
}