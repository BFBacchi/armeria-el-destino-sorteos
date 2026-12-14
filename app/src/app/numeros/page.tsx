'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import type { Numero } from '@/types'
import { NumberGrid } from '@/components/NumberGrid'
import Link from 'next/link'
import { ArrowRight, ArrowLeft, RefreshCw, CheckCircle2, Clock, Lock, ShieldAlert, Sparkles } from 'lucide-react'

const FALLBACK_NUMEROS: Numero[] = Array.from({ length: 100 }, (_, i) => ({
  numero: String(i).padStart(2, '0'),
  estado: 'libre',
  reserva_expira_en: null,
  orden_id: null,
  sorteo_id: null,
}))

type SorteoInfo = {
  id: string
  precio_por_numero: number
} | null

export default function NumerosPage() {
  const [numeros, setNumeros] = useState<Numero[]>([])
  const [seleccionados, setSeleccionados] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isUpdating, setIsUpdating] = useState(false)
  const [lastSync, setLastSync] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sorteoInfo, setSorteoInfo] = useState<SorteoInfo>(null)

  const fetchNumeros = useCallback(async (silent = false) => {
    if (!silent) setIsLoading(true)
    if (silent) setIsUpdating(true)
    setError(null)
    try {
      const supabase = createClient()
      const { data: sorteoData, error: sorteoError } = await supabase
        .from('sorteos')
        .select('id, precio_por_numero')
        .eq('estado', 'activo')
        .order('fecha_sorteo', { ascending: true })
        .limit(1)
        .maybeSingle()

      if (sorteoError) throw sorteoError
      if (!sorteoData?.id) throw new Error('No hay un sorteo activo')

      setSorteoInfo({ id: sorteoData.id, precio_por_numero: Number(sorteoData.precio_por_numero) })

      const { data, error } = await supabase
        .from('numeros')
        .select('numero, estado, reserva_expira_en, orden_id, sorteo_id')
        .eq('sorteo_id', sorteoData.id)
        .order('numero', { ascending: true })

      if (error) throw error

      if (data && data.length === 100) {
        setNumeros(data as Numero[])
      } else {
        // Si la DB no está conectada todavía, mostramos demo
        setNumeros(FALLBACK_NUMEROS)
      }
      setLastSync(new Date())
    } catch (e) {
      console.error('Error fetching numeros', e)
      setNumeros(FALLBACK_NUMEROS)
      setError('Modo demo: conectá Supabase para ver los números reales en vivo.')
      setLastSync(new Date())
    } finally {
      setIsLoading(false)
      setIsUpdating(false)
    }
  }, [])

  useEffect(() => {
    fetchNumeros()
    // Polling cada 15 segundos según spec
    const interval = setInterval(() => fetchNumeros(true), 15000)
    return () => clearInterval(interval)
  }, [fetchNumeros])

  // Re-fetch immediately if ?refreshed=true (e.g. after reservation from registro)
  // Verificamos el parámetro al mount y cada vez que cambia la URL (SPA navigation)
  useEffect(() => {
    // Ejecutar check al montar
    const checkRefreshed = () => {
      try {
        const params = new URLSearchParams(window.location.search)
        if (params.get('refreshed') === 'true') {
          fetchNumeros()
          // Limpiar parámetro en URL para evitar re-fetch en futuros visits
          window.history.pushState(null, '', '/numeros')
        }
      } catch (e) {
        console.error('Error checking refreshed param', e)
      }
    }
    
    // Ejecutar al montar
    checkRefreshed()
    
    // También ejecutar al cambiar de página en navegación SPA (botón atrás/adelante)
    const handlePop = () => checkRefreshed()
    window.addEventListener('popstate', handlePop)
    
    // LIMPIEZA
    return () => {
      window.removeEventListener('popstate', handlePop)
    }
  }, []) // [] = solo se ejecuta una vez al mount inicial de la app

  const libres = numeros.filter((n) => n.estado === 'libre').length
  const precioPorNumero = sorteoInfo?.precio_por_numero ?? 5000

  const toggle = (numero: string) => {
    setSeleccionados((prev) =>
      prev.includes(numero) ? prev.filter((n) => n !== numero) : [...prev, numero].sort()
    )
  }

  const total = seleccionados.length * precioPorNumero

  if (isLoading) {
    return (
      <div className="container mx-auto max-w-6xl px-4 py-12">
        <div className="flex items-center justify-center gap-3 text-obsidian-500">
          <RefreshCw className="h-5 w-5 animate-spin text-emerald-prize" />
          <span className="font-mono text-sm">Cargando grilla...</span>
        </div>
        <div className="mt-8 grid grid-cols-10 gap-3 sm:gap-2.5 opacity-30">
          {Array.from({ length: 100 }).map((_, i) => (
            <div key={i} className="aspect-square border-2 border-obsidian-800 bg-obsidian-900 animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <section className="relative bg-obsidian-950 pb-32 sm:pb-10">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-mono text-obsidian-500 hover:text-emerald-prize transition-colors mb-3">
            <ArrowLeft className="h-3.5 w-3.5" /> VOLVER A PREMIOS
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-black tracking-tight">ELEGÍ TUS NÚMEROS</h1>
          <p className="mt-1 text-xs text-obsidian-400 text-sm sm:text-base">
            Tocá los números libres para seleccionarlos. Podés elegir varios en una sola compra.
          </p>
        </div>

        {/* Estado / Leyenda */}
        <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3 border border-emerald-prize/30 bg-emerald-prize/[0.02] rounded-xl p-3 sm:p-4">
          <span className="flex items-center gap-1.5 font-bold">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-prize" /> {libres} disponibles
          </span>
          <span className="flex items-center gap-1.5 text-obsidian-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-prize" /> Libre
          </span>
          <span className="flex items-center gap-1.5 text-obsidian-500">
            <Clock className="h-4 w-4 text-amber-500" /> Reservado
          </span>
          <span className="flex items-center gap-1.5 text-obsidian-500">
            <Lock className="h-4 w-4 text-obsidian-600" /> Vendido
          </span>
          <span className="ml-auto text-xs text-obsidian-500 font-mono tracking-widest">
            {isUpdating ? (
              <>
                <RefreshCw className="h-3 w-3 animate-spin text-emerald-prize" /> Actualizando…
              </>
            ) : lastSync ? (
              <>Actualizado {lastSync.toLocaleTimeString('es-AR')}</>
            ) : null}
          </span>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2 border border-amber-500/30 bg-amber-950/30 px-4 py-3 text-xs text-amber-300 rounded">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {/* Grilla */}
        <NumberGrid numeros={numeros} seleccionados={seleccionados} onToggle={toggle} />

        {/* Panel inferior desktop */}
        <div className="mt-12 sm:mt-6 hidden sm:flex items-center justify-between border border-emerald-prize/30 bg-emerald-prize/[0.02] rounded-xl p-4">
          <div>
            <p className="text-xs font-mono tracking-widest text-obsidian-500">SELECCIONADOS</p>
            <p className="text-lg font-black text-white">
              {seleccionados.length === 0 ? '—' : seleccionados.join(', ')}
            </p>
            <p className="text-xs text-obsidian-500">
              {seleccionados.length} número{seleccionados.length !== 1 ? 's' : ''} × ${precioPorNumero.toLocaleString('es-AR')}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-mono tracking-widest text-obsidian-500">TOTAL</p>
            <p className="text-2xl font-black text-emerald-prize">${total.toLocaleString('es-AR')}</p>
          </div>
          <Link
            href={seleccionados.length > 0 ? `/registro?numeros=${seleccionados.join(',')}` : '#'}
            aria-disabled={seleccionados.length === 0}
            className={`inline-flex items-center gap-2 rounded-xl border border-obsidian-800 px-6 py-3.5 font-bold text-black transition-all ${
              seleccionados.length === 0
                ? 'bg-obsidian-900 text-obsidian-500 cursor-not-allowed border-emerald-prize'
                : 'bg-emerald-prize text-obsidian-950 shadow-lg shadow-emerald-prize/20 hover:shadow-2xl hover:-translate-y-0.5 active:translate-y-0 active:shadow-2xl transition-all duration-300'
            }`}
            onClick={(e) => { if (seleccionados.length === 0) e.preventDefault() }}
          >
            CONTINUAR <ArrowRight className="h-5 w-5" />
          </Link>
        </div>

        {/* Barra fija mobile */}
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-emerald-prize/30 bg-obsidian-950/95 backdrop-blur-md sm:hidden">
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-mono tracking-widest text-obsidian-500">
                {seleccionados.length} SELECCIONADO{seleccionados.length !== 1 ? 'S' : ''}
              </p>
              <p className="truncate text-sm font-black text-white">
                {seleccionados.length > 0 ? seleccionados.join(', ') : 'Ninguno'}
              </p>
              <p className="text-xs font-bold text-emerald-prize">${total.toLocaleString('es-AR')}</p>
            </div>
            <Link
              href={seleccionados.length > 0 ? `/registro?numeros=${seleccionados.join(',')}` : '#'}
              aria-disabled={seleccionados.length === 0}
              className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-obsidian-800 px-4 py-3 text-sm font-bold transition-all ${
                seleccionados.length === 0
                  ? 'bg-obsidian-900 text-obsidian-500 border-emerald-prize'
                  : 'bg-emerald-prize text-obsidian-950 shadow-sm'
              }`}
              onClick={(e) => { if (seleccionados.length === 0) e.preventDefault() }}
            >
              CONTINUAR <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
