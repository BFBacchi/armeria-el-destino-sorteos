import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'
import { sendEmailConfirmacion } from '@/lib/email'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const email = await getAdminEmail(req)
  if (!email) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  const { id } = await params
  const body = await req.json().catch(() => ({}))
  const accion = body.accion
  const notas = body.notas || ''

  if (!['aprobar', 'rechazar', 'liberar'].includes(accion)) {
    return NextResponse.json({ error: 'Acción inválida' }, { status: 400 })
  }

  try {
    const supabase = createAdminClient()

    const { data: orden, error: ordErr } = await supabase
      .from('ordenes')
      .select('id, numeros, monto, estado, participante_id')
      .eq('id', id)
      .single()

    if (ordErr || !orden) {
      return NextResponse.json({ error: 'Orden no encontrada' }, { status: 404 })
    }

    const { data: participante } = await supabase
      .from('participantes')
      .select('email, nombre')
      .eq('id', orden.participante_id)
      .single()

    const antes = { estado: orden.estado }

    if (accion === 'aprobar') {
      if (orden.estado === 'pagado') {
        return NextResponse.json({ error: 'Ya estaba aprobada' }, { status: 400 })
      }

      // Verificar si los números siguen disponibles
      const { data: nums } = await supabase
        .from('numeros')
        .select('numero, estado, orden_id, reserva_expira_en')
        .in('numero', orden.numeros)

      const reasignados = nums?.some((n: any) => n.orden_id !== orden.id) || false
      const vencidos = nums?.some((n: any) => n.estado === 'reservado' && n.reserva_expira_en && new Date(n.reserva_expira_en) < new Date()) || false

      if (reasignados || vencidos) {
        await supabase
          .from('ordenes')
          .update({ estado: 'revision_manual', notas_admin: notas })
          .eq('id', id)

        return NextResponse.json({
          success: true,
          estado: 'revision_manual',
          mensaje: 'Los números fueron reasignados o la reserva venció. Queda en revisión manual.',
        })
      }

      // Aprobar
      await supabase
        .from('ordenes')
        .update({ estado: 'pagado', pagado_en: new Date().toISOString(), notas_admin: notas })
        .eq('id', id)

      await supabase
        .from('numeros')
        .update({ estado: 'vendido' })
        .in('numero', orden.numeros)

      // Email
      if (participante) {
        sendEmailConfirmacion({
          to: participante.email,
          nombre: participante.nombre,
          numeros: orden.numeros,
          montoTotal: Number(orden.monto),
          ordenId: orden.id,
        }).catch((e) => console.error('Error email confirmación', e))
      }

      return NextResponse.json({ success: true, estado: 'pagado' })
    }

    if (accion === 'rechazar') {
      if (orden.estado === 'rechazado') {
        return NextResponse.json({ error: 'Ya estaba rechazada' }, { status: 400 })
      }

      await supabase
        .from('ordenes')
        .update({ estado: 'rechazado', notas_admin: notas })
        .eq('id', id)

      await supabase
        .from('numeros')
        .update({ estado: 'libre', reserva_expira_en: null, orden_id: null })
        .in('numero', orden.numeros)

      return NextResponse.json({ success: true, estado: 'rechazado' })
    }

    if (accion === 'liberar') {
      await supabase
        .from('ordenes')
        .update({ estado: 'vencido', notas_admin: notas })
        .eq('id', id)

      await supabase
        .from('numeros')
        .update({ estado: 'libre', reserva_expira_en: null, orden_id: null })
        .in('numero', orden.numeros)

      return NextResponse.json({ success: true, estado: 'vencido' })
    }

    return NextResponse.json({ error: 'Acción no implementada' }, { status: 400 })
  } catch (error) {
    console.error('Error en PATCH admin/ordenes:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}
