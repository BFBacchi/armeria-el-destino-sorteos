import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { registroSchema } from '@/lib/schemas'
import { createMPPreference } from '@/lib/mercadopago'
import { sendEmailReserva } from '@/lib/email'
import { z } from 'zod'

// Esquema extendido para reserva (agrega sorteds_id opcional)
const reservaSchema = registroSchema.extend({
  sorteo_id: z.string().optional(),
})

// Rate limiting en memoria (simple). Para producción en Vercel usar Upstash o similar.
const ipRequests = new Map<string, number[]>()
function checkRateLimit(ip: string): boolean {
  const now = Date.now()
  const requests = (ipRequests.get(ip) || []).filter((t) => now - t < 60000) // 1 min
  if (requests.length >= 10) return false
  requests.push(now)
  ipRequests.set(ip, requests)
  return true
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'unknown'
  if (!checkRateLimit(ip)) {
    return NextResponse.json({ error: 'Demasiadas solicitudes. Esperá un minuto.' }, { status: 429 })
  }

  try {
    const body = await req.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 })
    }

    const validated = reservaSchema.parse(body)

    // Honeypot anti-spam
    if (validated.website_hp && validated.website_hp.length > 0) {
      return NextResponse.json({ error: 'Solicitud sospechosa' }, { status: 400 })
    }

    const supabase = createAdminClient()

    // 1. Resolver sorteo y precio desde el sorteo activo (fuente unica: sorteos)
    let sorteoId = validated.sorteo_id ?? null
    let precioUnitario = 5000
    try {
      let sorteoQuery = supabase
        .from('sorteos')
        .select('id, precio_por_numero, estado')

      sorteoQuery = sorteoId
        ? sorteoQuery.eq('id', sorteoId)
        : sorteoQuery.eq('estado', 'activo').order('fecha_sorteo', { ascending: true })

      const { data: sorteoData } = await sorteoQuery.limit(1).maybeSingle()

      if (sorteoData) {
        sorteoId = sorteoData.id
        precioUnitario = Number(sorteoData.precio_por_numero)
      }
    } catch {
      // fallback to defaults below
    }

    if (!sorteoId) {
      return NextResponse.json(
        { error: 'No hay un sorteo activo. Volvé a la grilla e intentá de nuevo.' },
        { status: 409 }
      )
    }

    // Backfill: asegurar que los numeros seleccionados pertenezcan al sorteo activo
    try {
      await supabase
        .from('numeros')
        .update({ sorteo_id: sorteoId })
        .in('numero', validated.numeros)
    } catch (be) {
      console.error('Backfill exception (non-fatal):', be)
    }

    const montoTotal = precioUnitario * validated.numeros.length

    // 2. Insertar participante (o reutilizar si el DNI/email ya existe)
    const { data: participante, error: partError } = await supabase
      .from('participantes')
      .upsert(
        {
          nombre: validated.nombre,
          apellido: validated.apellido,
          dni: validated.dni,
          email: validated.email,
          telefono: validated.telefono,
          acepto_bases: validated.aceptoBases,
          acepto_datos: validated.aceptoDatos,
        },
        { onConflict: 'dni', ignoreDuplicates: false }
      )
      .select()
      .single()

    if (partError) throw partError
    if (!participante) throw new Error('No se pudo registrar al participante')

    // 3. Reserva atómica via función RPC (incluye sorteo_id garantizado)
    const { data: resultadoRpc, error: rpcError } = await supabase.rpc('reservar_numeros_atomic', {
      p_numeros: validated.numeros,
      p_participante_id: participante.id,
      p_monto: montoTotal,
      p_sorteo_id: sorteoId,
      p_minutos: 30,
    })

    if (rpcError) throw rpcError

    const resultado = resultadoRpc as unknown as {
      success: boolean
      error?: string
      orden_id?: string
      external_reference?: string
      reserva_expira_en?: string
    }

    if (!resultado.success) {
      console.error('RPC Error details:', resultado)
      return NextResponse.json(
        { error: resultado.error || 'Algunos números ya no están disponibles. Actualizá la grilla.' },
        { status: 409 }
      )
    }

    const ordenId = resultado.orden_id!
    const externalReference = resultado.external_reference!
    const expiraEn = resultado.reserva_expira_en || new Date(Date.now() + 30 * 60 * 1000).toISOString()

    // 4. Crear preferencia de Mercado Pago
    let initPoint: string | null = null
    try {
      const preference = await createMPPreference({
        ordenId,
        externalReference,
        numeros: validated.numeros,
        precioUnitario,
        email: validated.email,
        nombre: validated.nombre,
        apellido: validated.apellido,
      })

      initPoint = preference.init_point || null

      // Guardar preference_id e init_point en la orden
      await supabase
        .from('ordenes')
        .update({ preference_id: preference.id, init_point: initPoint })
        .eq('id', ordenId)

    } catch (mpErr) {
      console.error('Error creando preferencia MP:', mpErr)
      // La reserva queda pendiente; el usuario puede reintentar desde el link email o admin
      // Devolvemos la orden igual para que vea la pantalla de pago manual/instrucciones
    }

    // 5. Enviar email de reserva (fire-and-forget, no bloquea la respuesta)
    sendEmailReserva({
      to: validated.email,
      nombre: `${validated.nombre}`,
      numeros: validated.numeros,
      montoTotal,
      initPoint: initPoint || `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/reserva/${ordenId}`,
      expiraEn,
    }).catch((e) => console.error('Error enviando email reserva', e))

    // 6. Responder
    return NextResponse.json({
      success: true,
      ordenId,
      externalReference,
      numeros: validated.numeros,
      montoTotal,
      expiraEn,
      initPoint,
    })
  } catch (err: any) {
    console.error('Error en POST /api/reserva', err)
    if (err.name === 'ZodError') {
      return NextResponse.json({ error: 'Datos inválidos', details: err.errors }, { status: 400 })
    }
    return NextResponse.json({ error: 'Error interno al procesar la reserva' }, { status: 500 })
  }
}
