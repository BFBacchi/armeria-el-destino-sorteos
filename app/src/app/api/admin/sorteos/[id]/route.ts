import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'
import { z } from 'zod'

const sorteoUpdateSchema = z.object({
  titulo: z.string().min(3).optional(),
  descripcion: z.string().optional().nullable(),
  fecha_inicio: z.string().optional(),
  fecha_sorteo: z.string().optional(),
  precio_por_numero: z.number().positive().optional(),
  estado: z.enum(['borrador', 'activo', 'finalizado', 'cancelado']).optional(),
})

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const adminEmail = await getAdminEmail(req)
    if (!adminEmail) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { id } = await params
    const body = await req.json()
    const parsed = sorteoUpdateSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.format() }, { status: 400 })
    }

    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('sorteos')
      .update({ ...parsed.data })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    // Si se cambió a activo, asegurar que todos los numeros (00-99) tengan sorteo_id asignado a este sorteo
    if (parsed.data.estado === 'activo') {
      await supabase
        .from('numeros')
        .update({ sorteo_id: id })
        .gte('numero', '00')
        .lte('numero', '99')

      const { count } = await supabase
        .from('numeros')
        .select('*', { count: 'exact', head: true })
      if ((count ?? 0) === 0) {
        const numerosRows = Array.from({ length: 100 }, (_, i) => ({
          numero: i.toString().padStart(2, '0'),
          estado: 'libre',
          sorteo_id: id,
        }))
        await supabase.from('numeros').upsert(numerosRows, { onConflict: 'numero' })
      }
    }

    return NextResponse.json({ success: true, sorteo: data })
  } catch (err: any) {
    console.error('Error PATCH sorteos:', err)
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const adminEmail = await getAdminEmail(req)
    if (!adminEmail) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { id } = await params
    const supabase = createAdminClient()

    // Verificar si hay órdenes o números asociados
    const [{ count: numsCount }, { count: ordersCount }] = await Promise.all([
      supabase.from('numeros').select('*', { count: 'exact', head: true }).eq('sorteo_id', id),
      supabase.from('ordenes').select('*', { count: 'exact', head: true }).eq('sorteo_id', id),
    ])

    const { count: artsCount } = await supabase
      .from('articulos')
      .select('*', { count: 'exact', head: true })
      .eq('sorteo_id', id)

    if ((numsCount ?? 0) > 0 || (ordersCount ?? 0) > 0 || (artsCount ?? 0) > 0) {
      // No permitir borrado duro si hay datos; solo cambio de estado a 'cancelado'
      const { data, error } = await supabase
        .from('sorteos')
        .update({ estado: 'cancelado' })
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      return NextResponse.json({ success: true, sorteo: data, message: 'Sorteo cancelado (no se pudo eliminar porque tiene datos asociados)' })
    }

    const { error } = await supabase.from('sorteos').delete().eq('id', id)
    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (err: any) {
    console.error('Error DELETE sorteos:', err)
    return NextResponse.json({ error: err.message || 'Error interno' }, { status: 500 })
  }
}
