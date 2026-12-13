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

    const { data: config } = await supabase
      .from('configuracion')
      .select('*')
      .order('clave')

    return NextResponse.json({ config: config || [] })
  } catch (error) {
    console.error('Error:', error)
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
    const { clave, valor } = await req.json()

    if (!clave) return NextResponse.json({ error: 'Clave requerida' }, { status: 400 })

    const { data, error } = await supabase
      .from('configuracion')
      .upsert({ clave, valor, actualizado_en: new Date().toISOString() })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ config: data })
  } catch (error) {
    console.error('Error actualizando config:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
