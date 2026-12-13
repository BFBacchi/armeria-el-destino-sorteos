import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'
import { z } from 'zod'

// Un articulo/premio pertenece SIEMPRE a un sorteo (articulos.sorteo_id -> sorteos.id).
// Dentro de su sorteo se muestra en orden de creacion: creado_en asc, id asc.
const articuloCreateSchema = z.object({
  titulo: z.string().trim().min(1, 'El título es requerido'),
  descripcion: z.string().optional().nullable(),
  foto_url: z.string().trim().url('URL de foto inválida').optional().nullable().or(z.literal('')),
  precio_numero: z.number().nonnegative('El precio no puede ser negativo').default(0),
  // orden se conserva por compatibilidad; el orden visible es creado_en asc.
  orden: z.number().int().optional().nullable(),
  visible: z.boolean().default(true),
  sorteo_id: z.string().uuid('sorteo_id inválido: el artículo debe pertenecer a un sorteo'),
})

function isMissingSorteoColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.message?.includes('sorteo_id') === true
  )
}

function sanitizeIlike(q: string): string {
  // Evita romper la sintaxis de .or() de PostgREST con comas/parentesis del usuario.
  return q.replace(/[%_,()\\]/g, ' ').trim()
}

export async function GET(req: NextRequest) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const supabase = createAdminClient()
    const { searchParams } = new URL(req.url)
    const sorteoId = searchParams.get('sorteo_id')?.trim() || null
    const qRaw = searchParams.get('q')?.trim() || ''
    const visibleParam = searchParams.get('visible')

    let query = supabase.from('articulos').select('*')

    if (sorteoId) {
      query = query.eq('sorteo_id', sorteoId)
    }
    if (qRaw) {
      const q = sanitizeIlike(qRaw)
      if (q) {
        query = query.or(`titulo.ilike.%${q}%,descripcion.ilike.%${q}%`)
      }
    }
    if (visibleParam === 'true' || visibleParam === 'false') {
      query = query.eq('visible', visibleParam === 'true')
    }

    // Orden de creacion dentro del sorteo (desempate deterministico por id).
    query = query.order('creado_en', { ascending: true }).order('id', { ascending: true })

    const { data, error } = await query

    if (error) {
      // Migracion de sorteos aun no aplicada: sin columna sorteo_id no se puede
      // garantizar la pertenencia; devolvemos vacio senalizado en vez de 500.
      if (isMissingSorteoColumn(error)) {
        return NextResponse.json({ articulos: [], migrationPending: true })
      }
      throw error
    }

    const articulos = [...(data || [])].sort((a, b) => {
      const ac = a.creado_en ? new Date(a.creado_en).getTime() : 0
      const bc = b.creado_en ? new Date(b.creado_en).getTime() : 0
      if (ac !== bc) return ac - bc
      return String(a.id).localeCompare(String(b.id))
    })

    return NextResponse.json({ articulos })
  } catch (error) {
    console.error('Error listando artículos:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const supabase = createAdminClient()
    const body = await req.json()
    const parsed = articuloCreateSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: parsed.error.format() },
        { status: 400 }
      )
    }

    const input = parsed.data

    // El sorteo destino debe existir.
    const { data: sorteo, error: sorteoError } = await supabase
      .from('sorteos')
      .select('id')
      .eq('id', input.sorteo_id)
      .maybeSingle()

    if (sorteoError) {
      if (sorteoError.code === 'PGRST205' || sorteoError.message?.includes('schema cache')) {
        return NextResponse.json(
          { error: 'La tabla de sorteos aún no existe. Aplicá las migraciones de Supabase.' },
          { status: 409 }
        )
      }
      throw sorteoError
    }
    if (!sorteo) {
      return NextResponse.json({ error: 'El sorteo indicado no existe' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('articulos')
      .insert({
        titulo: input.titulo,
        descripcion: input.descripcion || null,
        foto_url: input.foto_url ? input.foto_url : null,
        precio_numero: input.precio_numero,
        orden: input.orden ?? 0,
        visible: input.visible,
        sorteo_id: input.sorteo_id,
      })
      .select()
      .single()

    if (error) {
      if (isMissingSorteoColumn(error)) {
        return NextResponse.json(
          { error: 'Falta la columna articulos.sorteo_id. Aplicá la migración de sorteos en Supabase.' },
          { status: 409 }
        )
      }
      throw error
    }

    return NextResponse.json({ articulo: data })
  } catch (error) {
    console.error('Error creando artículo:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
