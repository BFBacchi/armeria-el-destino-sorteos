import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'

export async function GET(req: NextRequest) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const supabase = createAdminClient()

    const { searchParams } = new URL(req.url)
    const q = searchParams.get('q') || ''
    const estado = searchParams.get('estado') || ''
    const page = parseInt(searchParams.get('page') || '1')
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 200)
    const offset = (page - 1) * limit

    let query = supabase
      .from('ordenes')
      .select(
        `id, numeros, monto, cantidad, estado, external_reference, preference_id, init_point, comprobante_url, operacion_manual, notas_admin, creado_en, pagado_en, participante_id, participantes!inner(nombre, apellido, dni, email, telefono, creado_en)`,
        { count: 'exact' }
      )
      .order('creado_en', { ascending: false })

    if (q) {
      query = query.or(`participantes.nombre.ilike.%${q}%,participantes.apellido.ilike.%${q}%,participantes.email.ilike.%${q}%,participantes.dni.ilike.%${q}%`)
    }

    if (estado) {
      query = query.eq('estado', estado)
    }

    query = query.range(offset, offset + limit - 1)

    const { data, error, count } = await query

    if (error) throw error

    return NextResponse.json({
      participantes: data || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    })
  } catch (error) {
    console.error('Error listando participantes:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
