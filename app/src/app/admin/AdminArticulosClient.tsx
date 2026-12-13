'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { fetchAdmin } from '@/lib/fetch-admin'
import { Plus, PencilLine, Trash2, Eye, EyeOff, Loader2, Sparkles, X, Trophy } from 'lucide-react'

interface Articulo {
  id: string
  titulo: string
  descripcion: string | null
  foto_url: string | null
  precio_numero: number
  orden: number
  visible: boolean
  creado_en: string | null
  sorteo_id: string | null // <-- AÑADIDO
}

interface Sorteo {
  id: string
  titulo: string
}

export function AdminArticulosClient() {
  const [articulos, setArticulos] = useState<Articulo[]>([])
  const [sorteos, setSorteos] = useState<Sorteo[]>([]) // <-- AÑADIDO
  const [isLoading, setIsLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingArticulo, setEditingArticulo] = useState<Articulo | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Form states
  const [titulo, setTitulo] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [fotoUrl, setFotoUrl] = useState('')
  const [precioNumero, setPrecioNumero] = useState(5000)
  const [orden, setOrden] = useState(1)
  const [visible, setVisible] = useState(true)
  const [sorteoId, setSorteoId] = useState<string>('') // <-- AÑADIDO

  const fetchData = async () => {
    setIsLoading(true)
    try {
      const [artRes, sortRes] = await Promise.all([
        fetchAdmin('/api/admin/articulos'),
        fetchAdmin('/api/admin/sorteos')
      ])
      if (!artRes.ok || !sortRes.ok) throw new Error('Error al cargar datos')
      const artData = await artRes.json()
      const sortData = await sortRes.json()
      setArticulos(artData.articulos || [])
      setSorteos(sortData.sorteos || [])
    } catch (error) {
      console.error(error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [])

  const handleOpenCreate = () => {
    setEditingArticulo(null)
    setTitulo('')
    setDescripcion('')
    setFotoUrl('')
    setPrecioNumero(5000)
    setOrden(articulos.length + 1)
    setVisible(true)
    setSorteoId(sorteos.length > 0 ? sorteos[0].id : '') // Seleccionar el primero por defecto
    setShowModal(true)
  }

  const handleOpenEdit = (art: Articulo) => {
    setEditingArticulo(art)
    setTitulo(art.titulo)
    setDescripcion(art.descripcion || '')
    setFotoUrl(art.foto_url || '')
    setPrecioNumero(art.precio_numero)
    setOrden(art.orden ?? 1)
    setVisible(art.visible ?? true)
    setSorteoId(art.sorteo_id || '') // <-- AÑADIDO
    setShowModal(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSubmitting(true)

    try {
      const payload = {
        titulo,
        descripcion,
        foto_url: fotoUrl || null,
        precio_numero: Number(precioNumero),
        orden: Number(orden),
        visible,
        sorteo_id: sorteoId || null, // <-- AÑADIDO
      }

      let res: Response
      if (editingArticulo) {
        res = await fetchAdmin(`/api/admin/articulos/${editingArticulo.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
      } else {
        res = await fetchAdmin('/api/admin/articulos', {
          method: 'POST',
          body: JSON.stringify(payload),
        })
      }

      if (!res.ok) throw new Error('Error al guardar artículo')

      setShowModal(false)
      await fetchData() // Usar la nueva función fetchData
    } catch (error) {
      console.error(error)
      alert('Hubo un error al guardar el artículo.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Estás seguro de eliminar este artículo / premio?')) return

    try {
      const res = await fetchAdmin(`/api/admin/articulos/${id}`, {
        method: 'DELETE',
      })
      if (!res.ok) throw new Error('Error al eliminar')
      await fetchData()
    } catch (error) {
      console.error(error)
      alert('Error al eliminar el artículo.')
    }
  }

  const handleToggleVisible = async (art: Articulo) => {
    try {
      const res = await fetchAdmin(`/api/admin/articulos/${art.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ visible: !art.visible }),
      })
      if (!res.ok) throw new Error('Error al actualizar visibilidad')
      await fetchData()
    } catch (error) {
      console.error(error)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-prize" />
        <span className="ml-4 font-mono text-sm text-obsidian-400">Cargando artículos...</span>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-obsidian-800 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-obsidian-50">
            Artículos y Premios
          </h1>
          <p className="text-obsidian-400 text-sm mt-1">
            Configurá los premios principales que se muestran en el sitio público.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="rounded-xl px-5 py-3 text-sm font-semibold bg-emerald-prize text-obsidian-950 hover:bg-emerald-400 transition-all shadow-sm flex items-center gap-2"
        >
          <Plus className="h-4 w-4" />
          <span>Nuevo Artículo</span>
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {articulos.map((art) => (
          <div
            key={art.id}
            className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 backdrop-blur-md overflow-hidden flex flex-col justify-between group hover:border-gold-500/40 transition-all"
          >
            <div className="relative aspect-[16/10] bg-obsidian-800 overflow-hidden">
              {art.foto_url ? (
                <img
                  src={art.foto_url}
                  alt={art.titulo}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-obsidian-600 bg-obsidian-900">
                  <Trophy className="h-12 w-12 opacity-30" />
                </div>
              )}
              <div className="absolute top-3 left-3 flex gap-2">
                <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${art.visible ? 'bg-emerald-prize/20 text-emerald-prize border border-emerald-prize/40 backdrop-blur-md' : 'bg-rose-500/20 text-rose-400 border border-rose-500/40 backdrop-blur-md'}`}>
                  {art.visible ? 'Visible' : 'Oculto'}
                </span>
              </div>
              <div className="absolute top-3 right-3">
                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-obsidian-950/80 text-gold-400 border border-gold-500/30 backdrop-blur-md">
                  {sorteos.find(s => s.id === art.sorteo_id)?.titulo || 'Sin Sorteo'}
                </span>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-obsidian-100 line-clamp-1">{art.titulo}</h3>
                <p className="text-xs text-obsidian-400 line-clamp-2 mt-1 leading-relaxed">{art.descripcion || 'Sin descripción'}</p>
              </div>

              <div className="pt-4 border-t border-obsidian-800/80 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase text-obsidian-500 block">Precio ref.</span>
                  <span className="font-bold text-emerald-prize">${art.precio_numero.toLocaleString('es-AR')}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggleVisible(art)}
                    className="p-2 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 text-obsidian-300 hover:text-white transition-colors"
                    title={art.visible ? 'Ocultar' : 'Mostrar'}
                  >
                    {art.visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => handleOpenEdit(art)}
                    className="p-2 rounded-lg bg-obsidian-900 hover:bg-obsidian-800 text-gold-400 transition-colors"
                    title="Editar"
                  >
                    <PencilLine className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(art.id)}
                    className="p-2 rounded-lg bg-obsidian-900 hover:bg-rose-500/10 text-rose-400 transition-colors"
                    title="Eliminar"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal Create / Edit */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/80 backdrop-blur-md">
          <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900 p-6 sm:p-8 max-w-lg w-full shadow-2xl">
            <div className="flex items-center justify-between mb-6 border-b border-obsidian-800 pb-4">
              <h2 className="font-display text-xl font-bold">
                {editingArticulo ? 'Editar Artículo' : 'Nuevo Artículo / Premio'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="rounded-lg p-2 text-obsidian-400 hover:bg-obsidian-800 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase text-obsidian-400 mb-1.5">Título del Premio</label>
                <input
                  type="text"
                  required
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder="Ej: Rifle de Aire Comprimido 5.5mm"
                  className="w-full rounded-xl bg-obsidian-950 border border-obsidian-800 px-4 py-3 text-sm text-obsidian-100 placeholder-obsidian-600 focus:outline-none focus:border-emerald-prize transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono uppercase text-obsidian-400 mb-1.5">Precio por Número ($)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={precioNumero}
                    onChange={(e) => setPrecioNumero(Number(e.target.value))}
                    className="w-full rounded-xl bg-obsidian-950 border border-obsidian-800 px-4 py-3 text-sm text-obsidian-100 focus:outline-none focus:border-emerald-prize transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono uppercase text-obsidian-400 mb-1.5">Sorteo Destino</label>
                  <select
                    required
                    value={sorteoId}
                    onChange={(e) => setSorteoId(e.target.value)}
                    className="w-full rounded-xl bg-obsidian-950 border border-obsidian-800 px-4 py-3 text-sm text-obsidian-100 focus:outline-none focus:border-emerald-prize transition-colors"
                  >
                    <option value="">Seleccionar Sorteo</option>
                    {sorteos.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.titulo}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-obsidian-400 mb-1.5">URL de la Foto</label>
                <input
                  type="url"
                  value={fotoUrl}
                  onChange={(e) => setFotoUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full rounded-xl bg-obsidian-950 border border-obsidian-800 px-4 py-3 text-sm text-obsidian-100 placeholder-obsidian-600 focus:outline-none focus:border-emerald-prize transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-obsidian-400 mb-1.5">Descripción Detallada</label>
                <textarea
                  rows={3}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  placeholder="Detalles técnicos, accesorios incluidos..."
                  className="w-full rounded-xl bg-obsidian-950 border border-obsidian-800 px-4 py-3 text-sm text-obsidian-100 placeholder-obsidian-600 focus:outline-none focus:border-emerald-prize transition-colors resize-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <input
                  type="checkbox"
                  id="visibleCheckbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                  className="h-5 w-5 rounded border-obsidian-800 bg-obsidian-950 accent-emerald-prize cursor-pointer"
                />
                <label htmlFor="visibleCheckbox" className="text-sm font-medium text-obsidian-300 cursor-pointer">
                  Visible en la página principal y grilla
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-6 border-t border-obsidian-800">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl px-5 py-3 text-sm font-semibold bg-obsidian-800 text-obsidian-300 hover:bg-obsidian-700 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl px-6 py-3 text-sm font-semibold bg-emerald-prize text-obsidian-950 hover:bg-emerald-400 transition-all shadow-sm flex items-center gap-2 disabled:opacity-50"
                >
                  {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editingArticulo ? 'Actualizar Artículo' : 'Crear Artículo'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
