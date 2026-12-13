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
    <div className="min-h-screen bg-obsidian-950 text-obsidian-100 py-12 font-sans">
      <div className="container mx-auto max-w-2xl px-4">
        <Link
          href="/numeros"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-obsidian-400 hover:text-gold-400 transition-colors mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> VOLVER A GRILLA
        </Link>

        <div className="bg-obsidian-900/60 border border-obsidian-800 rounded-2xl shadow-xl backdrop-blur-md p-6 sm:p-8">
          <div className="text-center mb-8">
            <div className={`inline-flex h-16 w-16 items-center justify-center border border-gold-500/30 bg-obsidian-950 ${config.color} rounded-2xl mb-4 shadow-inner`}>
              <Icon className="h-8 w-8" />
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">{config.label}</h1>
            <p className="mt-1 text-obsidian-400 text-sm">Orden <span className="font-mono text-xs text-gold-400">#{orden.id.slice(0, 8)}</span></p>
          </div>

          <div className="space-y-4 mb-8 border-t border-b border-obsidian-800 py-6">
            <div className="flex items-center justify-between">
              <span className="text-obsidian-400 text-sm">Números elegidos</span>
              <span className="font-mono font-bold text-white text-base tracking-wider bg-obsidian-950 px-3 py-1 rounded-md border border-obsidian-800">{orden.numeros.join(', ')}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-obsidian-400 text-sm">Total a pagar</span>
              <span className="font-black text-gold-400 text-2xl">
                ${Number(orden.monto).toLocaleString('es-AR')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-obsidian-400 text-sm">Participante</span>
              <span className="font-medium text-white text-sm text-right max-w-[200px] truncate">
                {orden.participante ? `${orden.participante.nombre} ${orden.participante.apellido}` : '—'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-obsidian-400 text-sm">Fecha de creación</span>
              <span className="font-mono text-xs text-obsidian-500">
                {new Date(orden.creado_en).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })}
              </span>
            </div>
            {orden.pagado_en && (
              <div className="flex items-center justify-between">
                <span className="text-obsidian-400 text-sm">Fecha de pago</span>
                <span className="font-mono text-xs text-emerald-prize">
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
              className="block w-full text-center bg-gold-500 text-obsidian-950 px-6 py-4 rounded-xl font-bold text-base shadow-lg shadow-gold-500/20 hover:bg-gold-400 transition-all mb-4"
            >
              PAGAR CON MERCADO PAGO ➔
            </a>
          )}

          {orden.estado === 'pagado' && (
            <div className="text-center text-sm text-emerald-prize bg-emerald-prize/10 border border-emerald-prize/30 p-4 rounded-xl mb-6">
              <CheckCircle2 className="h-5 w-5 inline-block mr-2 align-text-bottom" />
              Tu participación está confirmada. ¡Mucha suerte en el sorteo!
            </div>
          )}

          {orden.estado === 'revision_manual' && (
            <div className="text-center text-sm text-amber-300 bg-amber-950/20 border border-amber-500/30 p-4 rounded-xl mb-6">
              <AlertCircle className="h-5 w-5 text-amber-400 inline-block mr-2 align-text-bottom" />
              Tu pago llegó con demora o los números fueron reasignados. <strong className="text-white">El equipo revisará tu caso manualmente</strong>.
            </div>
          )}

          {orden.estado === 'rechazado' && (
            <div className="text-center text-sm text-red-300 bg-red-950/20 border border-red-900/50 p-4 rounded-xl mb-6">
              <XCircle className="h-5 w-5 text-red-400 inline-block mr-2 align-text-bottom" />
              El pago fue rechazado. Los números quedaron liberados. Podés <Link href="/numeros" className="underline text-gold-400 hover:text-white">elegir otros números</Link>.
            </div>
          )}

          {orden.estado === 'vencido' && (
            <div className="text-center text-sm text-obsidian-400 bg-obsidian-950 border border-obsidian-800 p-4 rounded-xl mb-6">
              <XCircle className="h-5 w-5 text-obsidian-500 inline-block mr-2 align-text-bottom" />
              La reserva venció sin pago confirmado. Los números fueron liberados. Podés <Link href="/numeros" className="underline text-gold-400 hover:text-white">elegir otros números</Link>.
            </div>
          )}

          {(orden.comprobante_url || orden.operacion_manual) && (
            <div className="mb-6 space-y-2">
              {orden.comprobante_url && (
                <a
                  href={orden.comprobante_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center text-sm border border-obsidian-700 bg-obsidian-950 px-4 py-2.5 font-medium text-obsidian-300 rounded-lg hover:border-gold-500/50 hover:text-white transition-colors"
                >
                  VER COMPROBANTE SUBIDO
                </a>
              )}
            </div>
          )}

          {orden.notas_admin && (
            <div className="mb-6 p-4 bg-obsidian-950 border border-obsidian-800 rounded-xl text-sm text-obsidian-300">
              <p className="font-bold text-gold-400 mb-1">Nota del administrador:</p>
              <p>{orden.notas_admin}</p>
            </div>
          )}

          <div className="flex gap-3">
            <Link
              href="/"
              className="flex-1 text-center border border-obsidian-700 bg-obsidian-950 px-4 py-3 rounded-xl text-sm font-semibold text-obsidian-300 hover:border-gold-500/50 hover:text-white transition-colors"
            >
              Ver Premios
            </Link>
            <Link
              href="/numeros"
              className="flex-1 text-center border border-obsidian-700 bg-obsidian-950 px-4 py-3 rounded-xl text-sm font-semibold text-obsidian-300 hover:border-gold-500/50 hover:text-white transition-colors"
            >
              Elegir Más
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
