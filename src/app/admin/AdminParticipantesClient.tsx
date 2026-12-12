'use client'

import { useEffect, useState } from 'react'
import { fetchAdmin } from '@/lib/fetch-admin'
import { Search, Download, Loader2, Sparkles, CheckCircle2, Clock, XCircle, AlertTriangle, Shield, FileDown } from 'lucide-react'

interface OrdenParticipante {
  id: string
  numeros: string[]
  monto: number
  cantidad: number
  estado: 'pendiente' | 'pagado' | 'rechazado' | 'revision_manual' | 'vencido'
  external_reference: string | null
  comprobante_url: string | null
  creado_en: string | null
  pagado_en: string | null
  participantes: {
    nombre: string
    apellido: string
    dni: string
    email: string
    telefono: string
    creado_en: string
  }
}

export function AdminParticipantesClient() {
  const [ordenes, setOrdenes] = useState<OrdenParticipante[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [estadoFilter, setEstadoFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)

  const fetchOrdenes = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams()
      if (searchQuery) params.set('q', searchQuery)
      if (estadoFilter) params.set('estado', estadoFilter)
      params.set('page', page.toString())
      params.set('limit', '25')

      const res = await fetchAdmin(`/api/admin/participantes?${params.toString()}`)
      if (!res.ok) throw new Error('Error al cargar participantes')
      const data = await res.json()
      setOrdenes(data.participantes || [])
      setTotalPages(data.pagination?.totalPages || 1)
    } catch (error) {
      console.error(error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchOrdenes()
  }, [searchQuery, estadoFilter, page])

  const getEstadoBadge = (estado: string) => {
    switch (estado) {
      case 'pagado':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-prize/15 text-emerald-prize border border-emerald-prize/30">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Pagado</span>
          </span>
        )
      case 'pendiente':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Clock className="h-3.5 w-3.5" />
            <span>Pendiente</span>
          </span>
        )
      case 'revision_manual':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/30">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Revisión Manual</span>
          </span>
        )
      case 'vencido':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-zinc-500/15 text-zinc-400 border border-zinc-500/30">
            <XCircle className="h-3.5 w-3.5" />
            <span>Vencido</span>
          </span>
        )
      case 'rechazado':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <XCircle className="h-3.5 w-3.5" />
            <span>Rechazado</span>
          </span>
        )
      default:
        return <span className="text-xs text-obsidian-400">{estado}</span>
    }
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-obsidian-800 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-obsidian-50">
            Participantes y Órdenes
          </h1>
          <p className="text-obsidian-400 text-sm mt-1">
            Listado completo de inscripciones, números seleccionados y estado de pagos de Mercado Pago.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a
            href={`/api/admin/export-csv${estadoFilter ? `?estado=${estadoFilter}` : ''}`}
            target="_blank"
            className="rounded-xl px-5 py-3 text-sm font-semibold bg-emerald-prize text-obsidian-950 hover:bg-emerald-400 transition-all shadow-sm flex items-center gap-2"
          >
            <FileDown className="h-4 w-4" />
            <span>Exportar CSV</span>
          </a>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-obsidian-500" />
          <input
            type="text"
            placeholder="Buscar por nombre, apellido, DNI o email..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(1)
            }}
            className="w-full rounded-2xl bg-obsidian-900 border border-obsidian-800 pl-11 pr-4 py-3 text-sm text-obsidian-100 placeholder-obsidian-500 focus:outline-none focus:border-emerald-prize transition-colors"
          />
        </div>

        <div>
          <select
            value={estadoFilter}
            onChange={(e) => {
              setEstadoFilter(e.target.value)
              setPage(1)
            }}
            className="w-full rounded-2xl bg-obsidian-900 border border-obsidian-800 px-4 py-3 text-sm text-obsidian-200 focus:outline-none focus:border-emerald-prize transition-colors"
          >
            <option value="">Todos los estados</option>
            <option value="pagado">Pagados</option>
            <option value="pendiente">Pendientes</option>
            <option value="revision_manual">Revisión Manual</option>
            <option value="vencido">Vencidos</option>
            <option value="rechazado">Rechazados</option>
          </select>
        </div>
      </div>

      {/* Table / List */}
      <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 backdrop-blur-md overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-emerald-prize" />
            <span className="ml-4 font-mono text-sm text-obsidian-400">Cargando participantes...</span>
          </div>
        ) : ordenes.length === 0 ? (
          <div className="text-center py-20">
            <Sparkles className="h-12 w-12 text-obsidian-600 mx-auto mb-4 opacity-40" />
            <p className="text-obsidian-300 font-medium">No se encontraron participantes u órdenes</p>
            <p className="text-xs text-obsidian-500 mt-1">Probá cambiando los filtros o la búsqueda.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-obsidian-800 text-xs font-mono uppercase tracking-wider text-obsidian-400 bg-obsidian-950/60">
                  <th className="py-4 px-6">Participante</th>
                  <th className="py-4 px-6">Contacto</th>
                  <th className="py-4 px-6">Números</th>
                  <th className="py-4 px-6">Monto</th>
                  <th className="py-4 px-6">Estado</th>
                  <th className="py-4 px-6">Fecha</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-obsidian-800/80 text-sm">
                {ordenes.map((o) => {
                  const p = o.participantes
                  return (
                    <tr key={o.id} className="hover:bg-obsidian-900/40 transition-colors">
                      <td className="py-4 px-6">
                        <div className="font-semibold text-obsidian-100">
                          {p ? `${p.nombre} ${p.apellido}` : 'Desconocido'}
                        </div>
                        <div className="text-xs font-mono text-obsidian-400 mt-0.5">
                          DNI: {p?.dni || '—'}
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="text-obsidian-300">{p?.email || '—'}</div>
                        <div className="text-xs text-obsidian-500 mt-0.5">{p?.telefono || '—'}</div>
                      </td>
                      <td className="py-4 px-6">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {o.numeros?.map((num) => (
                            <span
                              key={num}
                              className="px-2 py-0.5 rounded-lg bg-obsidian-950 font-mono text-xs font-bold text-gold-400 border border-gold-500/30"
                            >
                              {num}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-4 px-6 font-mono font-bold text-emerald-prize">
                        ${o.monto?.toLocaleString('es-AR')}
                      </td>
                      <td className="py-4 px-6">
                        {getEstadoBadge(o.estado)}
                      </td>
                      <td className="py-4 px-6 text-xs text-obsidian-400">
                        {o.creado_en ? new Date(o.creado_en).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-obsidian-800 flex items-center justify-between bg-obsidian-950/40">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
              className="px-4 py-2 rounded-xl bg-obsidian-900 text-xs font-medium text-obsidian-300 disabled:opacity-40 hover:bg-obsidian-800 transition-colors"
            >
              Anterior
            </button>
            <span className="text-xs font-mono text-obsidian-400">
              Página {page} de {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
              disabled={page === totalPages}
              className="px-4 py-2 rounded-xl bg-obsidian-900 text-xs font-medium text-obsidian-300 disabled:opacity-40 hover:bg-obsidian-800 transition-colors"
            >
              Siguiente
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
