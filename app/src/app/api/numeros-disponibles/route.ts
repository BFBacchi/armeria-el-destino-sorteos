import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'
import { z } from 'zod'

const querySchema = z.object({
  sorteo_id: z.string().optional(),
})

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const sorteo_id = searchParams.get('sorteo_id')

    const supabase = createAdminClient()

    let query = supabase.from('numeros').select('numero, estado, reserva_expira_en').eq('estado', 'libre')

    if (sorteo_id) {
      query = query.eq('sorteo_id', sorteo_id)
    }

    const { data: numeros, error } = await query.order('numero', { ascending: true })

    if (error) throw error

    // Si no hay sorteo_id especificado y no hay números libres, mostrar fallback demo
    if (!sorteo_id && (!numeros || numeros.length === 0)) {
      const demo = Array.from({ length: 100 }, (_, i) => ({
        numero: String(i).padStart(2, '0'),
        estado: 'libre',
        reserva_expira_en: null,
      }))
      return NextResponse.json({ numeros: demo })
    }

    return NextResponse.json({ numeros: numeros || [] })
  } catch (error) {
    console.error('Error obteniendo números disponibles:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
