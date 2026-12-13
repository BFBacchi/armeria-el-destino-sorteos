import { NextRequest, NextResponse, connection } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { verificarAdmin } from '@/lib/admin'

export async function GET(req: NextRequest) {
  await connection()
  try {
    const authHeader = req.headers.get('authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const token = authHeader.slice(7)
    const supabase = createAdminClient()

    const { data: { user }, error } = await supabase.auth.getUser(token)
    if (error || !user) {
      return NextResponse.json({ error: 'Token inválido' }, { status: 401 })
    }

    const esAdmin = await verificarAdmin(user.email)
    if (!esAdmin) {
      return NextResponse.json({ error: 'No autorizado como admin' }, { status: 403 })
    }

    return NextResponse.json({ ok: true, email: user.email })
  } catch (err) {
    console.error('Error check-admin:', err)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
