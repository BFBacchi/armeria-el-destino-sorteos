import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { id } = await params

  try {
    const supabase = createAdminClient()
    const body = await req.json()

    const updateData: Record<string, any> = {}
    if (body.titulo !== undefined) updateData.titulo = body.titulo
    if (body.descripcion !== undefined) updateData.descripcion = body.descripcion
    if (body.foto_url !== undefined) updateData.foto_url = body.foto_url
    if (body.precio_numero !== undefined) updateData.precio_numero = body.precio_numero
    if (body.orden !== undefined) updateData.orden = body.orden
    if (body.visible !== undefined) updateData.visible = body.visible

    const { data, error } = await supabase
      .from('articulos')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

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
