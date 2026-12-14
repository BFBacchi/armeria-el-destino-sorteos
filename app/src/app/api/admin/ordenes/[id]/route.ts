import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { getAdminEmail } from '@/lib/auth-admin'
import { sendEmailConfirmacion } from '@/lib/email'
import { z } from 'zod'

const ordenEditSchema = z.object({
  numeros: z.array(z.string().regex(/^\d{2}$/)).min(1).optional(),
  monto: z.number().positive().optional(),
  cantidad: z.number().int().positive().optional(),
  notas_admin: z.string().optional().nullable(),
})

const ordenActionSchema = z.object({
  accion: z.enum(['aprobar', 'rechazar', 'liberar']),
  notas: z.string().optional(),
})

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const adminEmail = await getAdminEmail(req)
    if (!adminEmail) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const supabase = createAdminClient()

    // Get existing order
    const { data: orden, error: ordErr } = await supabase
      .from('ordenes')
      .select('id, numeros, monto, cantidad, estado, participante_id, sorteo_id')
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

    // Check if it's an action (aprobar, rechazar, liberar) or an edit
    const actionParsed = ordenActionSchema.safeParse(body)
    const editParsed = ordenEditSchema.safeParse(body)

    if (actionParsed.success) {
      // Handle state actions
      const { accion, notas } = actionParsed.data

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
    }

    if (editParsed.success) {
      // Handle editing order details
      const updates = editParsed.data

      // If changing numbers, validate availability and sync numeros table
      if (updates.numeros) {
        // Only allow editing numbers if order is pendiente or vencido
        if (!['pendiente', 'vencido'].includes(orden.estado)) {
          return NextResponse.json(
            { error: 'Solo se pueden editar números en órdenes pendientes o vencidas' },
            { status: 400 }
          )
        }

        const nuevosNumeros = updates.numeros
        const viejosNumeros = orden.numeros
        const sorteoId = orden.sorteo_id

        // Validate that new numbers are available (libre or expired reserved)
        const { data: numsCheck } = await supabase
          .from('numeros')
          .select('numero, estado, orden_id, reserva_expira_en')
          .in('numero', nuevosNumeros)

        if (!numsCheck || numsCheck.length !== nuevosNumeros.length) {
          return NextResponse.json(
            { error: 'Algunos números no existen' },
            { status: 400 }
          )
        }

        for (const n of numsCheck) {
          const esMio = viejosNumeros.includes(n.numero) && n.orden_id === orden.id
          const estaLibre = n.estado === 'libre'
          const expiro = n.estado === 'reservado' && n.reserva_expira_en && new Date(n.reserva_expira_en) < new Date()

          if (!esMio && !estaLibre && !expiro) {
            return NextResponse.json(
              { error: `El número ${n.numero} no está disponible` },
              { status: 409 }
            )
          }
        }

        // Liberar números antiguos que ya no están en la lista
        const numerosALiberar = viejosNumeros.filter((n: string) => !nuevosNumeros.includes(n))
        if (numerosALiberar.length > 0) {
          await supabase
            .from('numeros')
            .update({ estado: 'libre', reserva_expira_en: null, orden_id: null })
            .in('numero', numerosALiberar)
        }

        // Reservar nuevos números
        const nuevosNumerosAReservar = nuevosNumeros.filter((n) => !viejosNumeros.includes(n))
        if (nuevosNumerosAReservar.length > 0) {
          await supabase
            .from('numeros')
            .update({ estado: 'reservado', orden_id: orden.id, reserva_expira_en: new Date(Date.now() + 30 * 60 * 1000).toISOString() })
            .in('numero', nuevosNumerosAReservar)
        }

        // Update order with new numbers and cantidad
        const updateData: Record<string, any> = {
          numeros: nuevosNumeros,
          cantidad: nuevosNumeros.length,
        }
        if (updates.monto !== undefined) updateData.monto = updates.monto
        if (updates.notas_admin !== undefined) updateData.notas_admin = updates.notas_admin

        const { data, error } = await supabase
          .from('ordenes')
          .update(updateData)
          .eq('id', id)
          .select()
          .single()

        if (error) throw error

        return NextResponse.json({ success: true, orden: data })
      }

      // Edit other fields (monto, cantidad, notas_admin) without changing numbers
      const updateData: Record<string, any> = {}
      if (updates.monto !== undefined) updateData.monto = updates.monto
      if (updates.cantidad !== undefined) updateData.cantidad = updates.cantidad
      if (updates.notas_admin !== undefined) updateData.notas_admin = updates.notas_admin

      if (Object.keys(updateData).length === 0) {
        return NextResponse.json({ error: 'Sin cambios para aplicar' }, { status: 400 })
      }

      const { data, error } = await supabase
        .from('ordenes')
        .update(updateData)
        .eq('id', id)
        .select()
        .single()

      if (error) throw error

      return NextResponse.json({ success: true, orden: data })
    }

    return NextResponse.json({ error: 'Payload inválido: debe ser una acción o una edición' }, { status: 400 })
  } catch (error) {
    console.error('Error en PATCH admin/ordenes:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const adminEmail = await getAdminEmail(req)
    if (!adminEmail) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const { id } = await params
    const supabase = createAdminClient()

    // Get order to release numbers
    const { data: orden } = await supabase
      .from('ordenes')
      .select('numeros')
      .eq('id', id)
      .single()

    if (orden?.numeros?.length) {
      await supabase
        .from('numeros')
        .update({ estado: 'libre', reserva_expira_en: null, orden_id: null })
        .in('numero', orden.numeros)
    }

    const { error } = await supabase.from('ordenes').delete().eq('id', id)
    if (error) throw error

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error DELETE admin/ordenes:', error)
    return NextResponse.json({ error: 'Error interno' }, { status: 500 })
  }
}