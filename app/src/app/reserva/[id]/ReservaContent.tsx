'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import Link from 'next/link'
import { CheckCircle2, Clock, XCircle, AlertCircle, Loader2, ArrowLeft } from 'lucide-react'

interface OrdenEstado {
  id: string
  numeros: string[]
  monto: number
  estado: 'pendiente' | 'pagado' | 'rechazado' | 'revision_manual' | 'vencido'
  init_point: string | null
  comprobante_url: string | null
  operacion_manual: string | null
  notas_admin: string | null
  creado_en: string
  pagado_en: string | null
  participante: {
    nombre: string
    apellido: string
    email: string
  } | null
}

export default function ReservaContent({ id }: { id: string }) {
  const [orden, setOrden] = useState<OrdenEstado | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let mounted = true
    async function fetchOrden() {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from('ordenes')
          .select(
            `id, numeros, monto, estado, init_point, comprobante_url, operacion_manual, notas_admin, creado_en, pagado_en, participante:participantes(nombre, apellido, email)`
          )
          .eq('id', id)
          .single()

        if (error) throw error
        if (!data) throw new Error('No encontrada')
        if (mounted) setOrden(data as unknown as OrdenEstado)
      } catch (err: any) {
        if (mounted) setError(err.message)
      } finally {
        if (mounted) setIsLoading(false)
      }
    }
    fetchOrden()
    return () => { mounted = false }
  }, [id])

  const estadoConfig = {
    pagado: { icon: CheckCircle2, color: 'text-[#00ff41]', bg: 'bg-[#00ff41]/10 border-[#00ff41]', label: 'PAGADO Y CONFIRMADO' },
    pendiente: { icon: Clock, color: 'text-yellow-400', bg: 'bg-yellow-950/30 border-yellow-800', label: 'PENDIENTE DE PAGO' },
    rechazado: { icon: XCircle, color: 'text-red-400', bg: 'bg-red-950/30 border-red-800', label: 'RECHAZADO' },
    revision_manual: { icon: AlertCircle, color: 'text-orange-400', bg: 'bg-orange-950/30 border-orange-800', label: 'EN REVISIÓN MANUAL' },
    vencido: { icon: XCircle, color: 'text-zinc-500', bg: 'bg-zinc-800 border-zinc-700', label: 'VENCIDO' },
  } as const

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-4">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-[#00ff41] mx-auto mb-4" />
          <p className="text-zinc-400">Cargando estado de la reserva...</p>
        </div>
      </div>
    )
  }

  if (error || !orden) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center px-4">
        <div className="text-center max-w-md">
          <AlertCircle className="h-16 w-16 text-zinc-700 mx-auto mb-4" />
          <h1 className="text-2xl font-black mb-2">Reserva no encontrada</h1>
          <p className="text-zinc-400 mb-6">{error || 'El ID de reserva no existe o hubo un error.'}</p>
          <Link
            href="/numeros"
            className="inline-flex items-center gap-2 border-2 border-black bg-[#00ff41] px-6 py-3 font-black text-black shadow-[4px_4px_0px_#ffffff] hover:shadow-[6px_6px_0px_#ffffff] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all"
          >
            ELEGIR NÚMEROS <ArrowLeft className="h-5 w-5 rotate-180" />
          </Link>
        </div>
      </div>
    )
  }

  const config = estadoConfig[orden.estado]
  const Icon = config.icon

  return (
    <div className="min-h-screen bg-black text-white py-12">
      <div className="container mx-auto max-w-2xl px-4">
        <Link
          href="/numeros"
          className="inline-flex items-center gap-1 text-xs font-mono text-zinc-500 hover:text-[#00ff41] transition-colors mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> VOLVER A GRILLA
        </Link>

        <div className={`border-2 ${config.bg} shadow-[4px_4px_0px_#00ff41] p-6 sm:p-8`}>
          <div className="text-center mb-6">
            <div className={`inline-flex h-16 w-16 items-center justify-center border-2 ${config.color} bg-black mb-4`}>
              <Icon className="h-8 w-8" />
            </div>
            <h1 className="text-2xl font-black text-white">{config.label}</h1>
            <p className="mt-1 text-zinc-400">Orden <span className="font-mono text-xs text-white">{orden.id.slice(0, 8)}...</span></p>
          </div>

          <div className="space-y-3 mb-6 border-t border-zinc-800 pt-6">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Números</span>
              <span className="font-mono font-bold text-white text-lg">{orden.numeros.join(', ')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Total</span>
              <span className="font-black text-[#00ff41] text-xl">
                ${Number(orden.monto).toLocaleString('es-AR')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Participante</span>
              <span className="font-mono text-sm text-zinc-300 text-right max-w-[180px] truncate">
                {orden.participante ? `${orden.participante.nombre} ${orden.participante.apellido}` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">Creado</span>
              <span className="font-mono text-xs text-zinc-500">
                {new Date(orden.creado_en).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}
              </span>
            </div>
            {orden.pagado_en && (
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Pagado</span>
                <span className="font-mono text-xs text-zinc-500">
                  {new Date(orden.pagado_en).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}
                </span>
              </div>
            )}
          </div>

          {orden.estado === 'pendiente' && orden.init_point && (
            <a
              href={orden.init_point}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full text-center border-2 border-black bg-[#00ff41] px-6 py-3.5 font-black text-black shadow-[4px_4px_0px_#ffffff] hover:shadow-[6px_6px_0px_#ffffff] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0 active:shadow-[2px_2px_0px_#ffffff] transition-all mb-4"
            >
              PAGAR AHORA EN MERCADO PAGO
            </a>
          )}

          {orden.estado === 'pagado' && (
            <div className="text-center text-sm text-zinc-300 bg-[#00ff41]/5 border-2 border-[#00ff41] p-4 mb-4">
              <CheckCircle2 className="h-4 w-4 text-[#00ff41] inline-block mr-1" />
              Tu participación está confirmada. Recibirás novedades por email y WhatsApp.
            </div>
          )}

          {orden.estado === 'revision_manual' && (
            <div className="text-center text-sm text-zinc-300 bg-orange-950/5 border-2 border-orange-800 p-4 mb-4">
              <AlertCircle className="h-4 w-4 text-orange-400 inline-block mr-1" />
              Tu pago llegó tarde o los números fueron reasignados. <strong className="text-white">El equipo revisará tu caso manualmente</strong> y te contactará por email/WhatsApp para reasignar o reembolsar.
            </div>
          )}

          {orden.estado === 'rechazado' && (
            <div className="text-center text-sm text-zinc-300 bg-red-950/5 border-2 border-red-800 p-4 mb-4">
              <XCircle className="h-4 w-4 text-red-400 inline-block mr-1" />
              El pago fue rechazado. Los números quedaron liberados. Podés <Link href="/numeros" className="underline text-[#00ff41] hover:text-white">elegir otros números</Link>.
            </div>
          )}

          {orden.estado === 'vencido' && (
            <div className="text-center text-sm text-zinc-300 bg-zinc-800 border-2 border-zinc-700 p-4 mb-4">
              <XCircle className="h-4 w-4 text-zinc-500 inline-block mr-1" />
              La reserva venció sin pago confirmado. Los números quedaron liberados. Podés <Link href="/numeros" className="underline text-[#00ff41] hover:text-white">elegir otros números</Link>.
            </div>
          )}

          {(orden.comprobante_url || orden.operacion_manual) && (
            <div className="mt-4 space-y-2">
              {orden.comprobante_url && (
                <a
                  href={orden.comprobante_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center text-sm border-2 border-zinc-700 bg-zinc-900 px-4 py-2.5 font-bold text-white hover:border-[#00ff41] hover:text-[#00ff41] transition-colors"
                >
                  VER COMPROBANTE SUBIDO
                </a>
              )}
              {orden.operacion_manual && (
                <p className="text-center text-sm text-zinc-400">
                  Operación manual: <span className="font-mono text-white">{orden.operacion_manual}</span>
                </p>
              )}
            </div>
          )}

          {orden.notas_admin && (
            <div className="mt-4 p-4 bg-zinc-900 border border-zinc-800 text-sm text-zinc-400">
              <p className="font-bold text-white mb-1">Nota del admin:</p>
              <p>{orden.notas_admin}</p>
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <Link
              href="/"
              className="flex-1 text-center border-2 border-zinc-700 px-4 py-2.5 text-sm font-bold text-white hover:border-[#00ff41] hover:text-[#00ff41] transition-colors"
            >
              VER PREMIOS
            </Link>
            <Link
              href="/numeros"
              className="flex-1 text-center border-2 border-zinc-700 px-4 py-2.5 text-sm font-bold text-white hover:border-[#00ff41] hover:text-[#00ff41] transition-colors"
            >
              ELEGIR MÁS
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
