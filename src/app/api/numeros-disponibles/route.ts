import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'

export async function GET() {
  try {
    const supabase = createAdminClient()

    const { data: numeros, error } = await supabase
      .from('numeros')
      .select('numero, estado, reserva_expira_en')
      .eq('estado', 'libre')
      .order('numero', { ascending: true })

    if (error) throw error

    return NextResponse.json({ numeros: numeros || [] })
  } catch (error) {
    console.error('Error obteniendo números disponibles:', error)
    // Fallback demo
    const demo = Array.from({ length: 100 }, (_, i) => ({
      numero: String(i).padStart(2, '0'),
      estado: 'libre',
      reserva_expira_en: null,
    }))
    return NextResponse.json({ numeros: demo })
  }
}
