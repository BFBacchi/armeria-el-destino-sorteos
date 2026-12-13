import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { paymentClient, verifyMPSignature } from '@/lib/mercadopago'
import { sendEmailConfirmacion } from '@/lib/email'

export async function GET(req: NextRequest) {
  // Mercado Pago a veces hace test de URL con GET
  return NextResponse.json({ ok: true })
}

export async function POST(req: NextRequest) {
  const xSignature = req.headers.get('x-signature')
  const xRequestId = req.headers.get('x-request-id')

  let payload: any
  try {
    payload = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const supabase = createAdminClient()

  const topic = payload?.type || payload?.topic || 'payment'
  const action = payload?.action || ''
  const dataId = payload?.data?.id ? String(payload.data.id) : (req.nextUrl.searchParams.get('data.id') || req.nextUrl.searchParams.get('id') || null)

  // Registrar evento (antes o después de verificar, para auditoría)
  const { data: evento } = await supabase
    .from('eventos_webhook')
    .insert({
      mp_id: dataId,
      topic,
      action,
      payload_json: payload,
      verificado: false,
    })
    .select('id')
    .single()

  const eventoId = evento?.id

  // Validar firma si hay secret configurado
  if (process.env.MP_WEBHOOK_SECRET && dataId) {
    const isValid = verifyMPSignature(xSignature, xRequestId, dataId)
    if (!isValid) {
      console.warn('[WEBHOOK] Firma inválida rechazada', { dataId, eventoId })
      return NextResponse.json({ error: 'Firma inválida' }, { status: 401 })
    }
    if (eventoId) {
      await supabase.from('eventos_webhook').update({ verificado: true }).eq('id', eventoId)
    }
  }

  // Solo procesamos payments
  if (topic !== 'payment' || !dataId) {
    return NextResponse.json({ received: true, ignored: true })
  }

  try {
    // Obtener detalles del pago directamente de la API de MP (nunca confiamos en el payload)
    const payment = await paymentClient.get({ id: dataId })

    if (!payment || !payment.id) {
      return NextResponse.json({ error: 'Pago no encontrado en MP' }, { status: 404 })
    }

    const externalReference = payment.external_reference
    const status = payment.status
    const transactionAmount = Number(payment.transaction_amount)
    const currency = payment.currency_id
    const collectorId = payment.collector_id ? Number(payment.collector_id) : null
    const operationNumber = (payment as any).operation_number ? String((payment as any).operation_number) : null

    const configCollectorId = process.env.MP_COLLECTOR_ID ? Number(process.env.MP_COLLECTOR_ID) : null

    // Buscar orden por external_reference
    const { data: orden } = await supabase
      .from('ordenes')
      .select('id, participante_id, numeros, monto, estado')
      .eq('external_reference', externalReference)
      .single()

    if (!orden) {
      console.error('[WEBHOOK] Orden no encontrada para external_reference:', externalReference)
      return NextResponse.json({ error: 'Orden no encontrada' }, { status: 404 })
    }

    // Obtener participante
    const { data: participante } = await supabase
      .from('participantes')
      .select('email, nombre')
      .eq('id', orden.participante_id)
      .single()

    // Idempotencia: si ya existe un pago con este mp_payment_id, ignorar duplicado
    const { data: pagoExistente } = await supabase
      .from('pagos')
      .select('id')
      .eq('mp_payment_id', String(payment.id))
      .maybeSingle()

    if (pagoExistente) {
      return NextResponse.json({ received: true, duplicate: true })
    }

    // Registrar el pago
    const { data: pagoInsertado } = await supabase
      .from('pagos')
      .insert({
        orden_id: orden.id,
        mp_payment_id: String(payment.id),
        monto: transactionAmount,
        moneda: currency,
        estado_mp: status,
        collector_id: collectorId,
        operation_number: operationNumber ? String(operationNumber) : null,
        payload_json: payment,
      })
      .select('id')
      .single()

    // Auditoría
    try {
      await supabase.from('auditoria').insert({
        tabla: 'pagos',
        accion: 'webhook_mp',
        registro_id: pagoInsertado?.id || orden.id,
        usuario_email: 'webhook:mercadopago',
        antes_json: { orden_estado_anterior: orden.estado },
        despues_json: { pago_estado: status, monto: transactionAmount },
        ip: req.headers.get('x-forwarded-for')?.split(',')[0] || 'mp-webhook',
      })
    } catch {}

    // Reglas de aprobación estrictas
    const montoEsperado = Number(orden.monto)
    const montoCoincide = Math.abs(transactionAmount - montoEsperado) < 0.01
    const collectorCoincide = !configCollectorId || collectorId === configCollectorId

    if (status === 'approved' && montoCoincide && currency === 'ARS' && collectorCoincide) {
      // Verificar si la reserva sigue vigente o ya venció y fue reasignada
      const { data: numerosActuales } = await supabase
        .from('numeros')
        .select('numero, estado, orden_id, reserva_expira_en')
        .eq('orden_id', orden.id)

      const ahora = new Date()
      const vencio = numerosActuales?.some((n) => {
        if (n.estado === 'reservado' && n.reserva_expira_en) {
          return ahora > new Date(n.reserva_expira_en)
        }
        return false
      })

      // Si la orden ya estaba vencida o los números expiraron y fueron tomados por otro,
      // marcamos como revisión manual
      const numerosReasignados = await verificarReasignacion(supabase, orden.numeros, orden.id)

      if (vencio || numerosReasignados || orden.estado === 'vencido') {
        await supabase
          .from('ordenes')
          .update({ estado: 'revision_manual', pagado_en: new Date().toISOString() })
          .eq('id', orden.id)

        console.warn('[WEBHOOK] Pago aprobado pero tardío -> revisión manual', { ordenId: orden.id })
      } else {
        // Aprobar: marcar orden como pagada y números como vendidos
        await supabase
          .from('ordenes')
          .update({ estado: 'pagado', pagado_en: new Date().toISOString() })
          .eq('id', orden.id)

        await supabase
          .from('numeros')
          .update({ estado: 'vendido' })
          .eq('orden_id', orden.id)

        // Enviar email de confirmación
        if (participante) {
          sendEmailConfirmacion({
            to: participante.email,
            nombre: participante.nombre,
            numeros: orden.numeros,
            montoTotal: montoEsperado,
            ordenId: orden.id,
            mpPaymentId: String(payment.id),
          }).catch((e) => console.error('Error enviando email confirmación', e))
        }
      }
    } else if (status === 'rejected' || status === 'cancelled') {
      // Si la orden aún está pendiente, liberamos números y marcamos rechazada
      if (orden.estado === 'pendiente') {
        await supabase
          .from('ordenes')
          .update({ estado: 'rechazado' })
          .eq('id', orden.id)

        await supabase
          .from('numeros')
          .update({ estado: 'libre', reserva_expira_en: null, orden_id: null })
          .eq('orden_id', orden.id)
      }
    }
    // Para pending/in_process no hacemos nada (esperamos otro webhook)

    return NextResponse.json({ received: true, success: true })
  } catch (error) {
    console.error('[WEBHOOK] Error procesando pago MP:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}

async function verificarReasignacion(
  supabase: ReturnType<typeof createAdminClient>,
  numeros: string[],
  ordenIdActual: string
): Promise<boolean> {
  const { data } = await supabase
    .from('numeros')
    .select('numero, estado, orden_id')
    .in('numero', numeros)

  if (!data) return false

  // Si algún número ya no pertenece a esta orden (fue reasignado), es tardío
  return data.some((n: any) => n.orden_id !== ordenIdActual)
}
