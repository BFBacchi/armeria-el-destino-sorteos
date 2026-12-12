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

    const { data: numeros } = await supabase
      .from('numeros')
      .select('numero, estado')
      .eq('estado', 'libre')
      .order('numero', { ascending: true })

    if (!numeros || numeros.length === 0) {
      return NextResponse.json({ mensaje: 'No hay números disponibles', url: '' })
    }

    const lista = numeros.map((n) => n.numero).join(', ')
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const texto = `🎲 Números DISPONIBLES para el sorteo de Armería El Destino:\n\n${lista}\n\n👉 Elegí el tuyo: ${appUrl}/numeros\n\nTotal: ${numeros.length} números libres`

    const url = `https://wa.me/?text=${encodeURIComponent(texto)}`

    return NextResponse.json({
      mensaje: 'OK',
      url,
      cantidad: numeros.length,
      numeros: lista,
    })
  } catch (error) {
    console.error('Error generando WhatsApp:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
