import { NextRequest, NextResponse } from 'next/server'
import { checkLatePayments } from '@/lib/cron'

// Este endpoint debería ser llamado por un cron job (ej: Vercel Cron) cada 5 o 10 minutos
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const count = await checkLatePayments()
    return NextResponse.json({ success: true, liberados: count })
  } catch (err: any) {
    console.error('Error en cron cleanup:', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
