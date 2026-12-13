import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'

function escapeCSV(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function formatFecha(iso: string | null): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })
  } catch {
    return iso
  }
}

export async function GET(req: NextRequest) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  try {
    const supabase = createAdminClient()

    const { searchParams } = new URL(req.url)
    const estado = searchParams.get('estado') || ''

    let query = supabase
      .from('ordenes')
      .select(
        `id, numeros, monto, cantidad, estado, external_reference, preference_id, init_point, comprobante_url, operacion_manual, notas_admin, creado_en, pagado_en, participante_id, participantes!inner(nombre, apellido, dni, email, telefono, creado_en)`
      )
      .order('creado_en', { ascending: false })

    if (estado) {
      query = query.eq('estado', estado)
    }

    const { data, error } = await query

    if (error) throw error

    const headers = [
      'Orden ID',
      'Participante',
      'DNI',
      'Email',
      'Teléfono',
      'Números',
      'Cantidad',
      'Monto (ARS)',
      'Estado',
      'External Reference',
      'Preference ID',
      'Init Point',
      'Comprobante URL',
      'Operación Manual',
      'Notas Admin',
      'Creado En',
      'Pagado En',
    ]

    const rows = (data || []).map((o: any) => {
      const p = o.participantes
      return [
        escapeCSV(o.id),
        escapeCSV(`${p.nombre} ${p.apellido}`),
        escapeCSV(p.dni),
        escapeCSV(p.email),
        escapeCSV(p.telefono),
        escapeCSV(o.numeros.join(', ')),
        escapeCSV(o.cantidad),
        escapeCSV(o.monto),
        escapeCSV(o.estado),
        escapeCSV(o.external_reference),
        escapeCSV(o.preference_id),
        escapeCSV(o.init_point),
        escapeCSV(o.comprobante_url),
        escapeCSV(o.operacion_manual),
        escapeCSV(o.notas_admin),
        escapeCSV(formatFecha(o.creado_en)),
        escapeCSV(formatFecha(o.pagado_en)),
      ]
    })

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')

    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="participantes-${new Date().toISOString().split('T')[0]}.csv"`,
      },
    })
  } catch (error) {
    console.error('Error exportando CSV:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
