'use client'

import { useEffect, useState } from 'react'
import { fetchAdmin } from '@/lib/fetch-admin'
import { Search, Download, Loader2, Sparkles, CheckCircle2, Clock, XCircle, AlertTriangle, Shield, FileDown, Edit3, Save, X, Trash2, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react'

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
  notas_admin: string | null
  sorteo_id: string | null
  participantes: {
    id: string
    nombre: string
    apellido: string
    dni: string
    email: string
    telefono: string
    creado_en: string
  }
}

interface EditingState {
  participanteId: string | null
  ordenId: string | null
  field: 'participante' | 'orden' | null
}

export function AdminParticipantesClient() {
  const [ordenes, setOrdenes] = useState<OrdenParticipante[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [estadoFilter, setEstadoFilter] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [editing, setEditing] = useState<EditingState>({ participanteId: null, ordenId: null, field: null })
  const [editData, setEditData] = useState<{
    participante?: Partial<OrdenParticipante['participantes']>
    orden?: Partial<Pick<OrdenParticipante, 'numeros' | 'monto' | 'cantidad' | 'notas_admin'>>
  }>({})
  const [saving, setSaving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const fetchOrdenes = async () => {
    setIsLoading(true)
    setError(null)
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
    } catch (err: any) {
      setError(err.message)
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

  const startEditingParticipante = (o: OrdenParticipante) => {
    setEditing({ participanteId: o.participantes.id, ordenId: o.id, field: 'participante' })
    setEditData({
      participante: {
        nombre: o.participantes.nombre,
        apellido: o.participantes.apellido,
        dni: o.participantes.dni,
        email: o.participantes.email,
        telefono: o.participantes.telefono,
      },
    })
  }

  const startEditingOrden = (o: OrdenParticipante) => {
    setEditing({ participanteId: o.participantes.id, ordenId: o.id, field: 'orden' })
    setEditData({
      orden: {
        numeros: o.numeros,
        monto: o.monto,
        cantidad: o.cantidad,
        notas_admin: o.notas_admin,
      },
    })
  }

  const cancelEditing = () => {
    setEditing({ participanteId: null, ordenId: null, field: null })
    setEditData({})
  }

  const saveEdit = async (type: 'participante' | 'orden', ordenId: string, participanteId: string) => {
    setSaving(ordenId)
    setError(null)
    setSuccess(null)

    try {
      const endpoint = type === 'participante'
        ? `/api/admin/participantes/${participanteId}`
        : `/api/admin/ordenes/${ordenId}`

      const body = type === 'participante' ? editData.participante : editData.orden

      const res = await fetchAdmin(endpoint, {
        method: 'PATCH',
        body: JSON.stringify(body),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al guardar')

      setSuccess('Guardado correctamente')
      cancelEditing()
      fetchOrdenes()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(null)
    }
  }

  const handleAction = async (ordenId: string, accion: 'aprobar' | 'rechazar' | 'liberar') => {
    if (!confirm(`¿Confirmás ${accion} esta orden?`)) return

    setSaving(ordenId)
    setError(null)
    setSuccess(null)

    try {
      const res = await fetchAdmin(`/api/admin/ordenes/${ordenId}`, {
        method: 'PATCH',
        body: JSON.stringify({ accion }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error en la acción')

      setSuccess(`Orden ${accion}da correctamente`)
      fetchOrdenes()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(null)
    }
  }

  const handleDeleteOrden = async (ordenId: string) => {
    if (!confirm('¿Eliminar esta orden y liberar sus números?')) return

    setSaving(ordenId)
    try {
      const res = await fetchAdmin(`/api/admin/ordenes/${ordenId}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al eliminar')

      setSuccess('Orden eliminada y números liberados')
      fetchOrdenes()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(null)
    }
  }

  const handleDeleteParticipante = async (participanteId: string) => {
    if (!confirm('¿Eliminar participante? (Solo si no tiene órdenes)')) return

    setSaving(participanteId)
    try {
      const res = await fetchAdmin(`/api/admin/participantes/${participanteId}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al eliminar')

      setSuccess('Participante eliminado')
      fetchOrdenes()
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(null)
    }
  }

  const handleNumerosChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    const numeros = value.split(',').map(n => n.trim().padStart(2, '0')).filter(n => /^\d{2}$/.test(n))
    setEditData(prev => ({
      ...prev,
      orden: {
        ...prev.orden!,
        numeros,
        cantidad: numeros.length,
      },
    }))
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

      {/* Notifications */}
      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 flex items-center gap-3 animate-in slide-in-from-top-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center gap-3 animate-in slide-in-from-top-2">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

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
                  <th className="py-4 px-6 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-obsidian-800/80 text-sm">
                {ordenes.map((o) => {
                  const p = o.participantes
                  const isEditingParticipante = editing.field === 'participante' && editing.participanteId === p.id
                  const isEditingOrden = editing.field === 'orden' && editing.ordenId === o.id
                  const isSavingThis = saving === o.id || saving === p.id

                  return (
                    <tr key={o.id} className="hover:bg-obsidian-900/40 transition-colors">
                      <td className="py-4 px-6">
                        {isEditingParticipante ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={editData.participante?.nombre || ''}
                                onChange={(e) => setEditData(prev => ({
                                  ...prev,
                                  participante: { ...prev.participante!, nombre: e.target.value },
                                }))}
                                className="px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                                placeholder="Nombre"
                              />
                              <input
                                type="text"
                                value={editData.participante?.apellido || ''}
                                onChange={(e) => setEditData(prev => ({
                                  ...prev,
                                  participante: { ...prev.participante!, apellido: e.target.value },
                                }))}
                                className="px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                                placeholder="Apellido"
                              />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={editData.participante?.dni || ''}
                                onChange={(e) => setEditData(prev => ({
                                  ...prev,
                                  participante: { ...prev.participante!, dni: e.target.value },
                                }))}
                                className="px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs font-mono text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                                placeholder="DNI"
                                maxLength={8}
                              />
                              <input
                                type="email"
                                value={editData.participante?.email || ''}
                                onChange={(e) => setEditData(prev => ({
                                  ...prev,
                                  participante: { ...prev.participante!, email: e.target.value },
                                }))}
                                className="px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                                placeholder="Email"
                              />
                            </div>
                            <input
                              type="tel"
                              value={editData.participante?.telefono || ''}
                              onChange={(e) => setEditData(prev => ({
                                ...prev,
                                participante: { ...prev.participante!, telefono: e.target.value },
                              }))}
                              className="w-full px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                              placeholder="Teléfono"
                            />
                            <div className="flex gap-2 pt-1">
                              <button
                                onClick={() => saveEdit('participante', o.id, p.id)}
                                disabled={isSavingThis}
                                className="px-3 py-1.5 rounded-lg bg-emerald-prize hover:bg-emerald-400 text-obsidian-950 text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1"
                              >
                                <Save className="h-3.5 w-3.5" /> Guardar
                              </button>
                              <button
                                onClick={cancelEditing}
                                disabled={isSavingThis}
                                className="px-3 py-1.5 rounded-lg bg-obsidian-700 hover:bg-obsidian-600 text-obsidian-200 text-xs font-medium transition disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" /> Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="font-semibold text-obsidian-100">
                              {p ? `${p.nombre} ${p.apellido}` : 'Desconocido'}
                            </div>
                            <div className="text-xs font-mono text-obsidian-400 mt-0.5">
                              DNI: {p?.dni || '—'}
                            </div>
                          </>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        {isEditingParticipante ? null : (
                          <>
                            <div className="text-obsidian-300">{p?.email || '—'}</div>
                            <div className="text-xs text-obsidian-500 mt-0.5">{p?.telefono || '—'}</div>
                          </>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        {isEditingOrden ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editData.orden?.numeros?.join(', ') || ''}
                              onChange={handleNumerosChange}
                              className="w-full px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs font-mono text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                              placeholder="Ej: 05, 12, 33"
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                min="1"
                                value={editData.orden?.monto || 0}
                                onChange={(e) => setEditData(prev => ({
                                  ...prev,
                                  orden: { ...prev.orden!, monto: Number(e.target.value) },
                                }))}
                                className="px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs font-mono text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                                placeholder="Monto"
                              />
                              <input
                                type="number"
                                min="1"
                                value={editData.orden?.cantidad || 0}
                                onChange={(e) => setEditData(prev => ({
                                  ...prev,
                                  orden: { ...prev.orden!, cantidad: Number(e.target.value) },
                                }))}
                                className="px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs font-mono text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                                placeholder="Cantidad"
                                readOnly
                              />
                            </div>
                            <textarea
                              value={editData.orden?.notas_admin || ''}
                              onChange={(e) => setEditData(prev => ({
                                ...prev,
                                orden: { ...prev.orden!, notas_admin: e.target.value },
                              }))}
                              rows={2}
                              className="w-full px-2 py-1 rounded bg-obsidian-950 border border-obsidian-700 text-xs text-obsidian-100 focus:outline-none focus:border-emerald-prize"
                              placeholder="Notas admin (opcional)"
                            />
                            <div className="flex gap-2 pt-1">
                              <button
                                onClick={() => saveEdit('orden', o.id, p.id)}
                                disabled={isSavingThis}
                                className="px-3 py-1.5 rounded-lg bg-emerald-prize hover:bg-emerald-400 text-obsidian-950 text-xs font-semibold transition disabled:opacity-50 flex items-center gap-1"
                              >
                                <Save className="h-3.5 w-3.5" /> Guardar
                              </button>
                              <button
                                onClick={cancelEditing}
                                disabled={isSavingThis}
                                className="px-3 py-1.5 rounded-lg bg-obsidian-700 hover:bg-obsidian-600 text-obsidian-200 text-xs font-medium transition disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" /> Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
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
                        )}
                      </td>
                      <td className="py-4 px-6 font-mono font-bold text-emerald-prize">
                        {isEditingOrden ? null : `$${o.monto?.toLocaleString('es-AR')}`}
                      </td>
                      <td className="py-4 px-6">
                        {getEstadoBadge(o.estado)}
                      </td>
                      <td className="py-4 px-6 text-xs text-obsidian-400">
                        {o.creado_en ? new Date(o.creado_en).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                      </td>
                      <td className="py-4 px-6 text-right">
                        {isEditingParticipante || isEditingOrden ? null : (
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => startEditingParticipante(o)}
                              className="p-1.5 rounded-lg hover:bg-obsidian-800 text-obsidian-400 transition"
                              title="Editar participante"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={() => startEditingOrden(o)}
                              disabled={['pagado', 'rechazado'].includes(o.estado)}
                              className="p-1.5 rounded-lg hover:bg-obsidian-800 text-obsidian-400 disabled:opacity-30 disabled:cursor-not-allowed transition"
                              title="Editar orden (números, monto, notas)"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            {o.estado === 'pendiente' && (
                              <>
                                <button
                                  onClick={() => handleAction(o.id, 'aprobar')}
                                  className="p-1.5 rounded-lg hover:bg-emerald-500/20 text-emerald-400 transition"
                                  title="Aprobar (marcar como pagado)"
                                >
                                  <CheckCircle2 className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => handleAction(o.id, 'rechazar')}
                                  className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400 transition"
                                  title="Rechazar y liberar números"
                                >
                                  <XCircle className="h-4 w-4" />
                                </button>
                              </>
                            )}
                            {o.estado === 'vencido' && (
                              <button
                                onClick={() => handleAction(o.id, 'liberar')}
                                className="p-1.5 rounded-lg hover:bg-amber-500/20 text-amber-400 transition"
                                title="Liberar números (marcar como libre)"
                              >
                                <Shield className="h-4 w-4" />
                              </button>
                            )}
                            {['revision_manual', 'rechazado', 'vencido'].includes(o.estado) && (
                              <button
                                onClick={() => handleDeleteOrden(o.id)}
                                className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400 transition"
                                title="Eliminar orden y liberar números"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        )}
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