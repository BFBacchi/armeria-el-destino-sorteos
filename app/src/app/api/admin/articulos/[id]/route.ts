import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'
import { z } from 'zod'

const articuloUpdateSchema = z.object({
  titulo: z.string().trim().min(1).optional(),
  descripcion: z.string().optional().nullable(),
  foto_url: z.string().trim().url('URL de foto inválida').optional().nullable().or(z.literal('')),
  precio_numero: z.number().nonnegative().optional(),
  orden: z.number().int().optional().nullable(),
  visible: z.boolean().optional(),
  // Permite mover el articulo a otro sorteo (o desvincularlo en la vista global legacy).
  sorteo_id: z.string().uuid('sorteo_id inválido').nullable().optional(),
})

function isMissingSorteoColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  return (
    error.code === '42703' ||
    error.code === 'PGRST204' ||
    error.message?.includes('sorteo_id') === true
  )
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { id } = await params

  try {
    const supabase = createAdminClient()
    const body = await req.json()
    const parsed = articuloUpdateSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Datos inválidos', details: parsed.error.format() },
        { status: 400 }
      )
    }

    const input = parsed.data

    if (input.sorteo_id) {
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
    }

    const updateData: Record<string, unknown> = {}
    if (input.titulo !== undefined) updateData.titulo = input.titulo
    if (input.descripcion !== undefined) updateData.descripcion = input.descripcion || null
    if (input.foto_url !== undefined) updateData.foto_url = input.foto_url ? input.foto_url : null
    if (input.precio_numero !== undefined) updateData.precio_numero = input.precio_numero
    if (input.orden !== undefined) updateData.orden = input.orden
    if (input.visible !== undefined) updateData.visible = input.visible
    if (input.sorteo_id !== undefined) updateData.sorteo_id = input.sorteo_id

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'Sin cambios para aplicar' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('articulos')
      .update(updateData)
      .eq('id', id)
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
    console.error('Error actualizando artículo:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { id } = await params

  try {
    const supabase = createAdminClient()
    const { error } = await supabase.from('articulos').delete().eq('id', id)

    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error eliminando artículo:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
