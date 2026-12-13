'use client'

import { useState, useEffect, useCallback } from 'react'
import { Sorteo, Articulo } from '@/types'
import { fetchAdmin } from '@/lib/fetch-admin'
import { Trophy, Plus, Calendar, DollarSign, CheckCircle2, AlertCircle, Trash2, Edit3, Search, Filter, ChevronDown, ChevronUp, Box, X, GripVertical } from 'lucide-react'

interface SorteoConArticulos extends Sorteo {
  articulos?: Articulo[]
}

interface NuevoArticuloForm {
  titulo: string
  descripcion: string
  precio_numero: number
  visible: boolean
}

const emptyArticuloForm: NuevoArticuloForm = {
  titulo: '',
  descripcion: '',
  precio_numero: 5000,
  visible: true,
}

// Los articulos de un sorteo se muestran en orden de creacion (creado_en asc,
// desempate deterministico por id), tal como fueron agregados al sorteo.
function sortArticulosPorCreacion(a: Articulo, b: Articulo): number {
  const ac = a.creado_en ? new Date(a.creado_en).getTime() : 0
  const bc = b.creado_en ? new Date(b.creado_en).getTime() : 0
  if (ac !== bc) return ac - bc
  return String(a.id).localeCompare(String(b.id))
}

function formatFechaHora(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })
}

export function AdminSorteosClient() {
  const [sorteos, setSorteos] = useState<SorteoConArticulos[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingSorteo, setEditingSorteo] = useState<SorteoConArticulos | null>(null)
  const [showArticulos, setShowArticulos] = useState<Record<string, boolean>>({})
  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('')
  const [articulosQuery, setArticulosQuery] = useState('')
  const [debouncedArticulosQuery, setDebouncedArticulosQuery] = useState('')
  const [articulosVisibleFilter, setArticulosVisibleFilter] = useState<'todos' | 'visibles' | 'ocultos'>('todos')
  const [estadoFilter, setEstadoFilter] = useState<'todos' | 'borrador' | 'activo' | 'finalizado' | 'cancelado'>('todos')
  const [showAddArticulo, setShowAddArticulo] = useState<Record<string, boolean>>({})
  const [nuevoArticuloForms, setNuevoArticuloForms] = useState<Record<string, NuevoArticuloForm>>({})

  // Form fields
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fechaSorteo, setFechaSorteo] = useState('')
  const [precioPorNumero, setPrecioPorNumero] = useState(5000)
  const [estado, setEstado] = useState<'borrador' | 'activo' | 'finalizado' | 'cancelado'>('borrador')

  // Articulos management
  const [articulosLoading, setArticulosLoading] = useState<Record<string, boolean>>({})
  const [articulosError, setArticulosError] = useState<Record<string, string>>({})

  const loadSorteos = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (debouncedSearchQuery) params.set('q', debouncedSearchQuery)
      if (estadoFilter !== 'todos') params.set('estado', estadoFilter)
      params.set('include_articulos', 'true')
      if (debouncedArticulosQuery) params.set('articulos_q', debouncedArticulosQuery)

      const res = await fetchAdmin(`/api/admin/sorteos?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al cargar sorteos')
      const loaded: SorteoConArticulos[] = (data.sorteos || []).map((s: SorteoConArticulos) => ({
        ...s,
        articulos: [...(s.articulos || [])].sort(sortArticulosPorCreacion),
      }))
      setSorteos(loaded)
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [debouncedSearchQuery, debouncedArticulosQuery, estadoFilter])

  // Debounce de la busqueda de sorteos y de la busqueda de articulos.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearchQuery(searchQuery.trim()), 350)
    return () => clearTimeout(t)
  }, [searchQuery])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedArticulosQuery(articulosQuery.trim()), 350)
    return () => clearTimeout(t)
  }, [articulosQuery])

  useEffect(() => {
    loadSorteos()
  }, [loadSorteos])

  const handleOpenCreate = () => {
    setEditingSorteo(null)
    setTitulo('')
    setDescripcion('')
    setFechaSorteo('')
    setPrecioPorNumero(5000)
    setEstado('activo')
    setIsModalOpen(true)
  }

  const handleOpenEdit = (s: SorteoConArticulos) => {
    setEditingSorteo(s)
    setTitulo(s.titulo)
    setDescripcion(s.descripcion || '')
    setFechaSorteo(s.fecha_sorteo ? new Date(s.fecha_sorteo).toISOString().slice(0, 16) : '')
    setPrecioPorNumero(s.precio_por_numero)
    setEstado(s.estado)
    setIsModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    try {
      const payload = {
        titulo,
        descripcion,
        fecha_sorteo: new Date(fechaSorteo).toISOString(),
        precio_por_numero: Number(precioPorNumero),
        estado,
      }

      let res
      if (editingSorteo) {
        res = await fetchAdmin(`/api/admin/sorteos/${editingSorteo.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      } else {
        res = await fetchAdmin('/api/admin/sorteos', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al guardar')

      setSuccess('Sorteo guardado exitosamente')
      setIsModalOpen(false)
      loadSorteos()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de cancelar o eliminar este sorteo?')) return
    try {
      const res = await fetchAdmin(`/api/admin/sorteos/${id}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al eliminar')
      setSuccess(data.message || 'Sorteo actualizado / eliminado')
      loadSorteos()
    } catch (err: any) {
      setError(err.message)
    }
  }

  const toggleArticulos = (sorteoId: string) => {
    setShowArticulos(prev => ({ ...prev, [sorteoId]: !prev[sorteoId] }))
  }

  // Articulos management functions
  const loadArticulosForSorteo = async (sorteoId: string) => {
    setArticulosLoading(prev => ({ ...prev, [sorteoId]: true }))
    try {
      const params = new URLSearchParams({ sorteo_id: sorteoId })
      if (debouncedArticulosQuery) params.set('q', debouncedArticulosQuery)
      if (articulosVisibleFilter === 'visibles') params.set('visible', 'true')
      if (articulosVisibleFilter === 'ocultos') params.set('visible', 'false')
      const res = await fetchAdmin(`/api/admin/articulos?${params.toString()}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al cargar artículos')
      // Update the sorteo with articles, en orden de creacion
      const articulosOrdenados: Articulo[] = [...(data.articulos || [])].sort(sortArticulosPorCreacion)
      setSorteos(prev => prev.map(s =>
        s.id === sorteoId ? { ...s, articulos: articulosOrdenados } : s
      ))
    } catch (err: any) {
      setArticulosError(prev => ({ ...prev, [sorteoId]: err.message }))
    } finally {
      setArticulosLoading(prev => ({ ...prev, [sorteoId]: false }))
    }
  }

  const getNuevoArticuloForm = (sorteoId: string): NuevoArticuloForm =>
    nuevoArticuloForms[sorteoId] || emptyArticuloForm

  const setNuevoArticuloField = (sorteoId: string, patch: Partial<NuevoArticuloForm>) => {
    setNuevoArticuloForms(prev => ({
      ...prev,
      [sorteoId]: { ...getNuevoArticuloForm(sorteoId), ...patch },
    }))
  }

  const handleAddArticulo = async (sorteoId: string, newArticulo: Partial<Articulo>) => {
    try {
      const res = await fetchAdmin('/api/admin/articulos', {
        method: 'POST',
        body: JSON.stringify({ ...newArticulo, sorteo_id: sorteoId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al crear artículo')

      // Reload articles for this sorteo
      await loadArticulosForSorteo(sorteoId)
      setSuccess('Artículo agregado correctamente')
    } catch (err: any) {
      setError(err.message)
    }
  }

  const handleAddArticuloDesdeForm = async (sorteoId: string) => {
    const form = getNuevoArticuloForm(sorteoId)
    if (!form.titulo.trim()) {
      setArticulosError(prev => ({ ...prev, [sorteoId]: 'El título del artículo es requerido.' }))
      return
    }
    setArticulosError(prev => ({ ...prev, [sorteoId]: '' }))
    await handleAddArticulo(sorteoId, {
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim() || null,
      precio_numero: Number(form.precio_numero) || 0,
      visible: form.visible,
    })
    setNuevoArticuloForms(prev => ({ ...prev, [sorteoId]: emptyArticuloForm }))
  }

  const handleDeleteArticulo = async (sorteoId: string, articuloId: string) => {
    if (!confirm('¿Eliminar este artículo?')) return
    try {
      const res = await fetchAdmin(`/api/admin/articulos/${articuloId}`, { method: 'DELETE' })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al eliminar artículo')
      
      await loadArticulosForSorteo(sorteoId)
      setSuccess('Artículo eliminado')
    } catch (err: any) {
      setError(err.message)
    }
  }

  const handleUpdateArticulo = async (sorteoId: string, articuloId: string, updates: Partial<Articulo>) => {
    try {
      const res = await fetchAdmin(`/api/admin/articulos/${articuloId}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Error al actualizar artículo')
      
      await loadArticulosForSorteo(sorteoId)
      setSuccess('Artículo actualizado')
    } catch (err: any) {
      setError(err.message)
    }
  }

  // Los sorteos ya vienen filtrados por la API (busqueda + estado + articulos_q).
  // El filtro de visibilidad de articulos se aplica en cliente sobre lo cargado
  // (sin refetch: funciona aunque la busqueda este activa).
  const articulosVisibles = (articulos: Articulo[]) =>
    articulosVisibleFilter === 'todos'
      ? articulos
      : articulos.filter((a) => (articulosVisibleFilter === 'visibles' ? a.visible !== false : a.visible === false))

  const filteredSorteos = sorteos.map((s) => ({
    ...s,
    articulos: articulosVisibles(s.articulos || []),
  }))

  return (
    <div className="space-y-6">
      {/* Header with search and filters */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-obsidian-900 dark:text-white">Gestión de Sorteos</h1>
          <p className="text-sm text-obsidian-600 dark:text-obsidian-400">
            Administra los sorteos oficiales, fechas, estados, precio y artículos.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-600 text-obsidian-950 font-semibold shadow-lg transition-all"
        >
          <Plus className="w-5 h-5" />
          Nuevo Sorteo
        </button>
      </div>

      {/* Search and Filter Bar */}
      <div className="flex flex-col gap-4 p-4 bg-white dark:bg-obsidian-900 border border-obsidian-200 dark:border-obsidian-800 rounded-2xl">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-obsidian-400" />
            <input
              type="text"
              placeholder="Buscar sorteos por título..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
            />
          </div>
          <div className="flex items-center gap-3">
            <Filter className="w-5 h-5 text-obsidian-400" />
            <select
              value={estadoFilter}
              onChange={(e) => setEstadoFilter(e.target.value as any)}
              className="px-4 py-2.5 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
            >
              <option value="todos">Todos los estados</option>
              <option value="borrador">Borrador</option>
              <option value="activo">Activo</option>
              <option value="finalizado">Finalizado</option>
              <option value="cancelado">Cancelado</option>
            </select>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-4 border-t border-obsidian-100 dark:border-obsidian-800 pt-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-obsidian-400" />
            <input
              type="text"
              placeholder="Buscar artículos dentro de los sorteos mostrados (título o descripción)..."
              value={articulosQuery}
              onChange={(e) => setArticulosQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
            />
          </div>
          <div className="flex items-center gap-3">
            <Box className="w-5 h-5 text-obsidian-400" />
            <select
              value={articulosVisibleFilter}
              onChange={(e) => setArticulosVisibleFilter(e.target.value as any)}
              className="px-4 py-2.5 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
            >
              <option value="todos">Todos los artículos</option>
              <option value="visibles">Solo visibles</option>
              <option value="ocultos">Solo ocultos</option>
            </select>
          </div>
        </div>
        <p className="text-xs text-obsidian-500 dark:text-obsidian-400">
          Los artículos se muestran dentro de cada sorteo en orden de creación (más antiguos primero).
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-obsidian-500">Cargando sorteos...</div>
      ) : filteredSorteos.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-obsidian-300 dark:border-obsidian-700 rounded-2xl">
          <Trophy className="w-12 h-12 mx-auto text-obsidian-400 mb-3" />
          <p className="text-obsidian-600 dark:text-obsidian-400 font-medium">
            {searchQuery || estadoFilter !== 'todos' 
              ? 'No se encontraron sorteos con esos filtros.' 
              : 'No hay sorteos creados aún.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSorteos.map((s) => {
            const isExpanded = showArticulos[s.id]
            const articulos = s.articulos || []
            const isLoadingArticulos = articulosLoading[s.id]
            
            return (
              <div
                key={s.id}
                className="bg-white dark:bg-obsidian-900 border border-obsidian-200 dark:border-obsidian-800 rounded-2xl overflow-hidden"
              >
                {/* Sorteo Header */}
                <div className="p-6">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleArticulos(s.id)}
                        className="p-1 rounded-lg hover:bg-obsidian-100 dark:hover:bg-obsidian-800 transition"
                        aria-label={isExpanded ? 'Ocultar artículos' : 'Mostrar artículos'}
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-5 h-5 text-obsidian-600 dark:text-obsidian-400" />
                        ) : (
                          <ChevronDown className="w-5 h-5 text-obsidian-600 dark:text-obsidian-400" />
                        )}
                      </button>
                      <div>
                        <h3 className="text-lg font-bold text-obsidian-900 dark:text-white">{s.titulo}</h3>
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                            s.estado === 'activo'
                              ? 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
                              : s.estado === 'borrador'
                              ? 'bg-amber-500/10 text-amber-600 border border-amber-500/20'
                              : s.estado === 'finalizado'
                              ? 'bg-blue-500/10 text-blue-600 border border-blue-500/20'
                              : 'bg-red-500/10 text-red-600 border border-red-500/20'
                          }`}
                        >
                          {s.estado}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEdit(s)}
                        className="px-3 py-1.5 rounded-lg bg-obsidian-100 dark:bg-obsidian-800 hover:bg-obsidian-200 text-obsidian-800 dark:text-obsidian-200 text-sm font-medium transition"
                      >
                        <Edit3 className="w-4 h-4 inline mr-1" /> Editar
                      </button>
                      <button
                        onClick={() => handleDelete(s.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 text-sm font-medium transition"
                      >
                        <Trash2 className="w-4 h-4 inline mr-1" /> Cancelar
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-obsidian-600 dark:text-obsidian-400 mb-4 line-clamp-3">
                    {s.descripcion || 'Sin descripción'}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-sm text-obsidian-700 dark:text-obsidian-300">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gold-500" />
                      <span>Sorteo: {new Date(s.fecha_sorteo).toLocaleString()}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-gold-500" />
                      <span>Precio por número: ${s.precio_por_numero.toLocaleString()} ARS</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Box className="w-4 h-4 text-gold-500" />
                      <span>{articulos.length} artículo(s)</span>
                    </div>
                  </div>
                </div>

                {/* Articulos Section (expandable) */}
                {isExpanded && (
                  <div className="border-t border-obsidian-100 dark:border-obsidian-800 bg-obsidian-50 dark:bg-obsidian-950 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                      <h4 className="font-semibold text-obsidian-900 dark:text-white">
                        Artículos / Premios del Sorteo{' '}
                        <span className="text-xs font-normal text-obsidian-500">(orden de creación)</span>
                      </h4>
                      <button
                        onClick={() => setShowAddArticulo(prev => ({ ...prev, [s.id]: !prev[s.id] }))}
                        className="px-3 py-1.5 rounded-lg bg-gold-500/10 hover:bg-gold-500/20 text-gold-600 text-sm font-medium transition"
                      >
                        <Plus className="w-4 h-4 inline mr-1" /> Agregar Artículo
                      </button>
                    </div>

                    {showAddArticulo[s.id] && (
                      <div className="mb-4 bg-white dark:bg-obsidian-900 border border-gold-500/30 rounded-xl p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            placeholder="Título del premio *"
                            value={getNuevoArticuloForm(s.id).titulo}
                            onChange={(e) => setNuevoArticuloField(s.id, { titulo: e.target.value })}
                            className="w-full px-3 py-2 rounded-lg bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
                          />
                          <input
                            type="number"
                            min="0"
                            placeholder="Precio por número"
                            value={getNuevoArticuloForm(s.id).precio_numero}
                            onChange={(e) => setNuevoArticuloField(s.id, { precio_numero: Number(e.target.value) })}
                            className="w-full px-3 py-2 rounded-lg bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
                          />
                        </div>
                        <textarea
                          rows={2}
                          placeholder="Descripción (opcional)"
                          value={getNuevoArticuloForm(s.id).descripcion}
                          onChange={(e) => setNuevoArticuloField(s.id, { descripcion: e.target.value })}
                          className="w-full px-3 py-2 rounded-lg bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="flex items-center gap-2 text-sm text-obsidian-600 dark:text-obsidian-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={getNuevoArticuloForm(s.id).visible}
                              onChange={(e) => setNuevoArticuloField(s.id, { visible: e.target.checked })}
                              className="rounded border-obsidian-300 text-gold-500 focus:ring-gold-500"
                            />
                            Visible en el sitio público
                          </label>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setShowAddArticulo(prev => ({ ...prev, [s.id]: false }))}
                              className="px-3 py-1.5 rounded-lg bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 text-sm font-medium hover:bg-obsidian-200 transition"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAddArticuloDesdeForm(s.id)}
                              disabled={isLoadingArticulos}
                              className="px-3 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-600 text-obsidian-950 text-sm font-semibold transition disabled:opacity-50"
                            >
                              Guardar artículo
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {isLoadingArticulos && !articulos.length ? (
                      <div className="text-center py-8 text-obsidian-500">Cargando artículos...</div>
                    ) : articulosError[s.id] ? (
                      <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 flex items-center gap-3">
                        <AlertCircle className="w-5 h-5 flex-shrink-0" />
                        <span>{articulosError[s.id]}</span>
                      </div>
                    ) : articulos.length === 0 ? (
                      <div className="text-center py-8 border border-dashed border-obsidian-300 dark:border-obsidian-700 rounded-xl">
                        <Box className="w-10 h-10 mx-auto text-obsidian-400 mb-2" />
                        <p className="text-obsidian-600 dark:text-obsidian-400">
                          {debouncedArticulosQuery || articulosVisibleFilter !== 'todos'
                            ? 'Ningún artículo coincide con la búsqueda/filtro en este sorteo.'
                            : 'No hay artículos en este sorteo'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {articulos.map((articulo, index) => (
                          <ArticuloRow
                            key={articulo.id}
                            articulo={articulo}
                            index={index}
                            onUpdate={(updates) => handleUpdateArticulo(s.id, articulo.id, updates)}
                            onDelete={() => handleDeleteArticulo(s.id, articulo.id)}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Modal Crear/Editar Sorteo */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/80 backdrop-blur-sm">
          <div className="bg-white dark:bg-obsidian-900 border border-obsidian-200 dark:border-obsidian-800 rounded-3xl p-6 w-full max-w-lg shadow-2xl">
            <h2 className="text-xl font-bold text-obsidian-900 dark:text-white mb-4">
              {editingSorteo ? 'Editar Sorteo' : 'Nuevo Sorteo'}
            </h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-obsidian-700 dark:text-obsidian-300 mb-1">
                  Título del Sorteo
                </label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
                  placeholder="Ej: Gran Sorteo Aniversario"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-obsidian-700 dark:text-obsidian-300 mb-1">
                  Descripción / Premios
                </label>
                <textarea
                  rows={3}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
                  placeholder="Detalle de los premios..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-obsidian-700 dark:text-obsidian-300 mb-1">
                    Fecha y Hora del Sorteo
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={fechaSorteo}
                    onChange={(e) => setFechaSorteo(e.target.value)}
                    className="w-full px-4 py-2 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-obsidian-700 dark:text-obsidian-300 mb-1">
                    Precio por Número ($ ARS)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={precioPorNumero}
                    onChange={(e) => setPrecioPorNumero(Number(e.target.value))}
                    className="w-full px-4 py-2 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-obsidian-700 dark:text-obsidian-300 mb-1">
                  Estado
                </label>
                <select
                  value={estado}
                  onChange={(e) => setEstado(e.target.value as any)}
                  className="w-full px-4 py-2 rounded-xl bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-gold-500"
                >
                  <option value="borrador">Borrador</option>
                  <option value="activo">Activo (Visible y disponible)</option>
                  <option value="finalizado">Finalizado</option>
                  <option value="cancelado">Cancelado</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-obsidian-100 dark:border-obsidian-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 font-medium hover:bg-obsidian-200 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gold-500 hover:bg-gold-600 text-obsidian-950 font-semibold shadow-md transition"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

// Sub-component for rendering an article row with inline editing
interface ArticuloRowProps {
  articulo: Articulo
  index: number
  onUpdate: (updates: Partial<Articulo>) => void
  onDelete: () => void
}

function ArticuloRow({ articulo, index, onUpdate, onDelete }: ArticuloRowProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitulo, setEditTitulo] = useState(articulo.titulo)
  const [editDescripcion, setEditDescripcion] = useState(articulo.descripcion || '')
  const [editPrecio, setEditPrecio] = useState(articulo.precio_numero)
  const [editVisible, setEditVisible] = useState(articulo.visible ?? true)

  const handleSaveEdit = () => {
    onUpdate({
      titulo: editTitulo,
      descripcion: editDescripcion,
      precio_numero: editPrecio,
      visible: editVisible,
    })
    setIsEditing(false)
  }

  const handleCancelEdit = () => {
    setEditTitulo(articulo.titulo)
    setEditDescripcion(articulo.descripcion || '')
    setEditPrecio(articulo.precio_numero)
    setEditVisible(articulo.visible ?? true)
    setIsEditing(false)
  }

  return (
    <div className="bg-white dark:bg-obsidian-900 border border-obsidian-200 dark:border-obsidian-800 rounded-xl p-4">
      {isEditing ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-obsidian-500 dark:text-obsidian-400 mb-1">Título</label>
              <input
                type="text"
                value={editTitulo}
                onChange={(e) => setEditTitulo(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>
            <p className="text-xs text-obsidian-500 dark:text-obsidian-400 self-end pb-2">
              Creado: {formatFechaHora(articulo.creado_en)} · la posición sigue el orden de creación.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-obsidian-500 dark:text-obsidian-400 mb-1">Precio por número</label>
              <input
                type="number"
                min="0"
                value={editPrecio}
                onChange={(e) => setEditPrecio(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
              />
            </div>
            <div className="flex items-end gap-2">
              <label className="flex items-center gap-2 text-xs font-medium text-obsidian-500 dark:text-obsidian-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editVisible}
                  onChange={(e) => setEditVisible(e.target.checked)}
                  className="rounded border-obsidian-300 text-gold-500 focus:ring-gold-500"
                />
                Visible
              </label>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-obsidian-500 dark:text-obsidian-400 mb-1">Descripción</label>
            <textarea
              rows={2}
              value={editDescripcion}
              onChange={(e) => setEditDescripcion(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-obsidian-50 dark:bg-obsidian-950 border border-obsidian-300 dark:border-obsidian-700 text-obsidian-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-gold-500"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-3 py-1.5 rounded-lg bg-obsidian-100 dark:bg-obsidian-800 text-obsidian-700 dark:text-obsidian-300 text-sm font-medium hover:bg-obsidian-200 transition"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveEdit}
              className="px-3 py-1.5 rounded-lg bg-gold-500 hover:bg-gold-600 text-obsidian-950 text-sm font-semibold transition"
            >
              Guardar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-4">
          <div className="flex flex-col items-center justify-center gap-1 text-obsidian-400 w-8">
            <GripVertical className="w-4 h-4 opacity-50" />
            <span className="text-xs font-mono text-obsidian-500">{index + 1}</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h5 className="font-semibold text-obsidian-900 dark:text-white truncate">{articulo.titulo}</h5>
              <div className="flex items-center gap-2">
                {articulo.visible ? (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">Visible</span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-obsidian-500/10 text-obsidian-500 border border-obsidian-500/20">Oculto</span>
                )}
              </div>
            </div>
            {articulo.descripcion && (
              <p className="text-sm text-obsidian-600 dark:text-obsidian-400 mt-1 line-clamp-2">{articulo.descripcion}</p>
            )}
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-obsidian-700 dark:text-obsidian-300">
              <span className="font-mono text-gold-500">${articulo.precio_numero.toLocaleString()} ARS</span>
              <span className="text-obsidian-500">Creado: {formatFechaHora(articulo.creado_en)}</span>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsEditing(true)}
              className="p-2 rounded-lg hover:bg-obsidian-100 dark:hover:bg-obsidian-800 text-obsidian-500 transition"
              title="Editar artículo"
            >
              <Edit3 className="w-4 h-4" />
            </button>
            <button
              onClick={onDelete}
              className="p-2 rounded-lg hover:bg-red-500/10 text-red-500 transition"
              title="Eliminar artículo"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}