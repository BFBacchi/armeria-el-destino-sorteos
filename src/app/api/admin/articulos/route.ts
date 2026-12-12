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

    const { data, error } = await supabase
      .from('articulos')
      .select('*')
      .order('orden', { ascending: true })

    if (error) throw error

    return NextResponse.json({ articulos: data || [] })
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

    const { data, error } = await supabase
      .from('articulos')
      .insert({
        titulo: body.titulo,
        descripcion: body.descripcion || null,
        foto_url: body.foto_url || null,
        precio_numero: body.precio_numero || 5000,
        orden: body.orden || 0,
        visible: body.visible !== false,
      })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ articulo: data })
  } catch (error) {
    console.error('Error creando artículo:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
