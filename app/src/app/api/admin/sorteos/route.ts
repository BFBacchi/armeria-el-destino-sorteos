import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'
import { z } from 'zod'

const sorteoSchema = z.object({
  titulo: z.string().min(3, 'Título requerido'),
  descripcion: z.string().optional().nullable(),
  fecha_inicio: z.string().optional(),
  fecha_sorteo: z.string().min(1, 'Fecha de sorteo requerida'),
  precio_por_numero: z.number().positive('El precio debe ser mayor a 0'),
  estado: z.enum(['borrador', 'activo', 'finalizado', 'cancelado']),
})

export async function GET(req: NextRequest) {
  try {
    const adminEmail = await getAdminEmail(req)
    if (!adminEmail) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const includeArticulos = searchParams.get('include_articulos') === 'true'
    const q = searchParams.get('q')?.trim()
    const articulosQRaw = searchParams.get('articulos_q')?.trim() || ''
    const articulosQ = articulosQRaw.replace(/[%_,()\\]/g, ' ').trim()
    const estado = searchParams.get('estado')

    const supabase = createAdminClient()

    // 1. Fetch sorteos with optional filters
    let sorteosQuery = supabase.from('sorteos').select('*')

    if (q) {
      sorteosQuery = sorteosQuery.ilike('titulo', `%${q}%`)
    }
    if (estado) {
      sorteosQuery = sorteosQuery.eq('estado', estado)
    }

    sorteosQuery = sorteosQuery.order('fecha_sorteo', { ascending: false })

    const { data: sorteos, error } = await sorteosQuery

    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
        return NextResponse.json({ sorteos: [] })
      }
      throw error
    }

    // 2. Optionally fetch articles for each sorteo.
    //    Cada sorteo CONTIENE sus articulos (articulos.sorteo_id), en orden de
    //    creacion ascendente (creado_en, desempate por id). Filtro opcional de
    //    busqueda por articulo via ?articulos_q= (titulo/descripcion).
    if (includeArticulos && sorteos?.length) {
      const sorteoIds = sorteos.map((s) => s.id)
      let articulosQuery = supabase
        .from('articulos')
        .select('*')
        .in('sorteo_id', sorteoIds)

      if (articulosQ) {
        articulosQuery = articulosQuery.or(
          `titulo.ilike.%${articulosQ}%,descripcion.ilike.%${articulosQ}%`
        )
      }

      articulosQuery = articulosQuery
        .order('creado_en', { ascending: true })
        .order('id', { ascending: true })

      const { data: articulos, error: artError } = await articulosQuery

      // Si la columna sorteo_id todavia no existe (migracion pendiente), se
      // devuelven los sorteos sin articulos en vez de romper la pantalla.
      if (!artError && articulos) {
        // Group articles by sorteo_id, preserving creation order
        const articulosBySorteo = articulos.reduce((acc, art) => {
          if (art.sorteo_id) {
            if (!acc[art.sorteo_id]) acc[art.sorteo_id] = []
            acc[art.sorteo_id].push(art)
          }
          return acc
        }, {} as Record<string, typeof articulos>)

        // Attach articles to each sorteo, sorted by creation order
        sorteos.forEach((sorteo) => {
          ;(sorteo as any).articulos = (articulosBySorteo[sorteo.id] || []).sort((a: any, b: any) => {
            const ac = a.creado_en ? new Date(a.creado_en).getTime() : 0
            const bc = b.creado_en ? new Date(b.creado_en).getTime() : 0
            if (ac !== bc) return ac - bc
            return String(a.id).localeCompare(String(b.id))
          })
        })
      } else {
        sorteos.forEach((sorteo) => {
          ;(sorteo as any).articulos = []
        })
      }
    }

    return NextResponse.json({ sorteos: sorteos || [] })
  } catch (err: any) {
    console.error('Error GET sorteos:', err)
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminEmail = await getAdminEmail(req)
    if (!adminEmail) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const body = await req.json()
    const parsed = sorteoSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.format() }, { status: 400 })
    }

    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('sorteos')
      .insert([parsed.data])
      .select()
      .single()

    if (error) {
      if (error.code === 'PGRST205' || error.message?.includes('schema cache')) {
        return NextResponse.json(
          { error: 'La tabla de sorteos aún no existe en Supabase. Aplicá la migración de sorteos (supabase/migrations/20261212200000_sorteos_entity.sql) en el SQL Editor de Supabase.' },
          { status: 409 }
        )
      }
      throw error
    }

    // Si se creó como activo, asignar todos los números 00-99 a este sorteo
    if (data && data.estado === 'activo') {
      await supabase
        .from('numeros')
        .update({ sorteo_id: data.id })
        .gte('numero', '00')
        .lte('numero', '99')
      
      const { count } = await supabase
        .from('numeros')
        .select('*', { count: 'exact', head: true })
      if ((count ?? 0) === 0) {
        const numerosRows = Array.from({ length: 100 }, (_, i) => ({
          numero: i.toString().padStart(2, '0'),
          estado: 'libre',
          sorteo_id: data.id,
        }))
        await supabase.from('numeros').upsert(numerosRows, { onConflict: 'numero' })
      }
    }

    return NextResponse.json({ success: true, sorteo: data })
  } catch (err: any) {
    console.error('Error POST sorteos:', err)
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 })
  }
}
