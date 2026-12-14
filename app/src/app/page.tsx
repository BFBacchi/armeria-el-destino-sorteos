export const instant = false

import { createAdminClient } from '@/lib/supabase-admin'
import type { Articulo, Configuracion, Sorteo } from '@/types'
import Link from 'next/link'
import { ArrowRight, Calendar, DollarSign, ShieldCheck, Trophy, Hash, Users, Sparkles, Clock, Lock, Check, CheckCircle2 } from 'lucide-react'

// Sorteo mockeado: respaldo cuando Supabase todavia no tiene datos reales.
// Los 3 articulos/premios pertenecen a ESTE sorteo (sorteo_id), igual que en DB.
const MOCK_SORTEO_ID = 'mock-sorteo-inaugural'

const FALLBACK_SORTEO: Sorteo = {
  id: MOCK_SORTEO_ID,
  titulo: 'Sorteo Inaugural — Gran Premio de Armería',
  descripcion: 'Gran sorteo inaugural de Armería El Destino. Cada número del 00 al 99 participa por todos los premios.',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_sorteo: '2026-12-31T21:00:00Z',
  precio_por_numero: 5000,
  estado: 'activo',
  creado_en: '2026-01-01T00:00:00.000Z',
}

const FALLBACK_ARTICULOS: Articulo[] = [
  {
    id: '1',
    titulo: 'Rifle de Aire Comprimido Nitropistón 5.5mm',
    descripcion: 'Rifle de alta precisión con mira telescópica 4x32 incluida. Ideal para tiro deportivo y caza menor. Acabado sintético de alta resistencia y culata ergonómica.',
    foto_url: 'https://images.unsplash.com/photo-1595590424283-b8f17842773f?auto=format&fit=crop&w=800&q=80',
    precio_numero: 5000,
    orden: 1,
    visible: true,
    creado_en: '2026-01-01T00:00:00.000Z',
    sorteo_id: MOCK_SORTEO_ID,
  },
  {
    id: '2',
    titulo: 'Pistola Co2 Beretta APX 4.5mm Blowback',
    descripcion: 'Réplica oficial de Co2 con corredera móvil blowback y cargador de 19 balines de acero. Cuerpo metálico y polímero reforzado. Incluye funda rígida.',
    foto_url: 'https://images.unsplash.com/photo-1584036561566-baf8f5f1b144?auto=format&fit=crop&w=800&q=80',
    precio_numero: 5000,
    orden: 2,
    visible: true,
    creado_en: '2026-01-01T00:01:00.000Z',
    sorteo_id: MOCK_SORTEO_ID,
  },
  {
    id: '3',
    titulo: 'Kit Completo de Caza & Camping Tactical Pro',
    descripcion: 'Incluye cuchillo táctico de acero inoxidable, linterna LED 2000 lúmenes impermeable, mochila táctica 45L y navaja multiuso con funda de kydex.',
    foto_url: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?auto=format&fit=crop&w=800&q=80',
    precio_numero: 5000,
    orden: 3,
    visible: true,
    creado_en: '2026-01-01T00:02:00.000Z',
    sorteo_id: MOCK_SORTEO_ID,
  },
]

const FALLBACK_CONFIG: Record<string, unknown> = {
  precio_por_numero: 5000,
  fecha_sorteo: '2026-12-31T21:00:00Z',
  organizador: 'Armería El Destino',
  reserva_minutos: 30,
  bases_y_condiciones: 'Sorteo organizado por Armería El Destino. Cada número del 00 al 99 participa por todos los premios estipulados. El sorteo se realizará ante escribano público / quiniela nocturna oficial. El pago debe estar verificado al momento del sorteo.',
}

async function getData() {
  'use cache'
  try {
    const supabase = createAdminClient()

    // Sorteo activo: contiene los articulos/premios que se muestran aca.
    // Si no hay sorteo activo, se cae al mas reciente por fecha de sorteo.
    const { data: sorteoActivo } = await supabase
      .from('sorteos')
      .select('id, titulo, descripcion, fecha_sorteo, precio_por_numero, estado')
      .eq('estado', 'activo')
      .order('fecha_sorteo', { ascending: true })
      .limit(1)
      .maybeSingle()

    let sorteoParaArticulos = sorteoActivo
    if (!sorteoParaArticulos) {
      const { data: sorteoReciente } = await supabase
        .from('sorteos')
        .select('id, titulo, descripcion, fecha_sorteo, precio_por_numero, estado')
        .order('fecha_sorteo', { ascending: false })
        .limit(1)
        .maybeSingle()
      sorteoParaArticulos = sorteoReciente
    }

    let articulosQuery = supabase
      .from('articulos')
      .select('*')
      .eq('visible', true)

    if (sorteoParaArticulos?.id) {
      articulosQuery = articulosQuery.eq('sorteo_id', sorteoParaArticulos.id)
    }

    // Orden de creacion dentro del sorteo (se respeta al renderizar).
    const { data: articulosDataRaw, error: articulosError } = await articulosQuery
      .order('creado_en', { ascending: true })
      .order('id', { ascending: true })

    // Si la migracion de sorteos todavia no fue aplicada (falta la columna
    // sorteo_id o la tabla sorteos), se listan los visibles sin filtrar por
    // sorteo para no dejar la home vacia.
    let articulosData = articulosDataRaw
    if (articulosError || !articulosData) {
      const { data: fallbackData } = await supabase
        .from('articulos')
        .select('*')
        .eq('visible', true)
        .order('creado_en', { ascending: true })
        .order('id', { ascending: true })
      articulosData = fallbackData
    }
    
    const { data: configData } = await supabase
      .from('configuracion')
      .select('*')
    
    const { count: libresCount } = await supabase
      .from('numeros')
      .select('*', { count: 'exact', head: true })
      .eq('estado', 'libre')

    const config: Record<string, unknown> = { ...FALLBACK_CONFIG }
    if (configData) {
      configData.forEach((c: Configuracion) => {
        config[c.clave] = c.valor
      })
    }

    return {
      // El sorteo manda: si hay sorteo real, sus articulos; si no hay DB/sorteo,
      // el sorteo mockeado con sus 3 premios (nunca articulos sueltos sin sorteo).
      sorteo: sorteoParaArticulos ?? FALLBACK_SORTEO,
      articulos: (articulosData && articulosData.length > 0 ? articulosData : FALLBACK_ARTICULOS) as Articulo[],
      config,
      libres: libresCount ?? 100,
    }
  } catch (e) {
    return {
      sorteo: FALLBACK_SORTEO,
      articulos: FALLBACK_ARTICULOS,
      config: FALLBACK_CONFIG,
      libres: 100,
    }
  }
}

function formatPrecio(n: number) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n)
}

function formatFecha(iso: string) {
  try {
    const d = new Date(iso)
    return new Intl.DateTimeFormat('es-AR', { dateStyle: 'full', timeStyle: 'short' }).format(d)
  } catch {
    return iso as string
  }
}

export default async function Home() {
  const { sorteo, articulos, config, libres } = await getData()
  
  const precio = typeof sorteo?.precio_por_numero === 'number' ? sorteo.precio_por_numero : (typeof config.precio_por_numero === 'number' ? config.precio_por_numero : 5000)
  const fechaSorteo = typeof sorteo?.fecha_sorteo === 'string' ? sorteo.fecha_sorteo : (typeof config.fecha_sorteo === 'string' ? config.fecha_sorteo : '2026-12-31T21:00:00Z')
  const organizador = typeof config.organizador === 'string' ? config.organizador : 'Armería El Destino'
  const bases = typeof config.bases_y_condiciones === 'string' ? config.bases_y_condiciones : FALLBACK_CONFIG.bases_y_condiciones

  return (
    <div className="min-h-screen bg-obsidian-950 text-white selection:bg-gold-500/30 selection:text-gold-300">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-24 sm:pt-24 sm:pb-32">
        {/* Abstract Background Glows */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-gold-600/10 blur-[120px] rounded-full -z-10 opacity-60" />
        <div className="absolute top-1/4 right-0 w-[400px] h-[400px] bg-emerald-prize/10 blur-[100px] rounded-full -z-10 opacity-30" />

        <div className="container mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col items-center text-center">
            {/* Prize Badge */}
            <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/30 bg-gold-500/10 px-4 py-1.5 text-xs font-bold tracking-wider text-gold-400 uppercase mb-8 shadow-sm">
              <Trophy className="h-3.5 w-3.5" />
              {sorteo?.titulo ? sorteo.titulo : 'Sorteo Activo • Gran Premio'}
            </div>

            <h1 className="font-display text-5xl sm:text-7xl lg:text-8xl font-black leading-[1.1] tracking-tight mb-8">
              Tu suerte comienza <br />
              <span className="bg-gradient-to-r from-gold-300 via-gold-500 to-gold-300 bg-clip-text text-transparent">
                en El Destino
              </span>
            </h1>

            <p className="max-w-2xl text-lg sm:text-xl text-obsidian-300 leading-relaxed mb-12">
              Elegí tus números del <span className="text-white font-bold">00 al 99</span> y participá por premios exclusivos de armería y camping. Solo 100 números disponibles.
            </p>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-4xl mb-12">
              <div className="flex flex-col items-center p-6 rounded-2xl border border-obsidian-800 bg-obsidian-900/40 backdrop-blur-md">
                <DollarSign className="h-6 w-6 text-gold-400 mb-2" />
                <span className="text-xl font-bold">{formatPrecio(precio)}</span>
                <span className="text-[10px] uppercase tracking-widest text-obsidian-500 font-bold mt-1">Precio x Número</span>
              </div>
              <div className="flex flex-col items-center p-6 rounded-2xl border border-obsidian-800 bg-obsidian-900/40 backdrop-blur-md">
                <Calendar className="h-6 w-6 text-emerald-prize mb-2" />
                <span className="text-xl font-bold capitalize">{new Date(fechaSorteo).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })}</span>
                <span className="text-[10px] uppercase tracking-widest text-obsidian-500 font-bold mt-1">Fecha Sorteo</span>
              </div>
              <div className="flex flex-col items-center p-6 rounded-2xl border border-obsidian-800 bg-obsidian-900/40 backdrop-blur-md">
                <Hash className="h-6 w-6 text-gold-400 mb-2" />
                <span className="text-xl font-bold">{libres}</span>
                <span className="text-[10px] uppercase tracking-widest text-obsidian-500 font-bold mt-1">Disponibles</span>
              </div>
              <div className="flex flex-col items-center p-6 rounded-2xl border border-obsidian-800 bg-obsidian-900/40 backdrop-blur-md">
                <ShieldCheck className="h-6 w-6 text-emerald-prize mb-2" />
                <span className="text-xl font-bold">100%</span>
                <span className="text-[10px] uppercase tracking-widest text-obsidian-500 font-bold mt-1">Seguro</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 items-center">
              <Link
                href="/numeros"
                className="group relative inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r from-gold-500 to-gold-600 px-10 py-5 text-lg font-bold text-obsidian-950 shadow-2xl shadow-gold-600/20 hover:scale-[1.03] active:scale-[0.98] transition-all duration-300"
              >
                <span>ELEGIR MIS NÚMEROS</span>
                <ArrowRight className="h-6 w-6 group-hover:translate-x-1 transition-transform" />
              </Link>
              <p className="text-xs text-obsidian-500 font-medium">
                Pago verificado al instante con Mercado Pago
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Prizes Grid */}
      <section className="py-24 bg-obsidian-900/20">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-16 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-4xl sm:text-5xl font-black mb-4">Premios en Juego</h2>
              <p className="text-obsidian-400 text-lg">
                Cada número comprado te da una chance de ganar <span className="text-gold-400 font-bold">todos</span> los artículos listados a continuación.
              </p>
            </div>
            <div className="hidden md:flex items-center gap-2 rounded-full border border-obsidian-800 bg-obsidian-900 px-5 py-2.5 text-xs font-bold text-obsidian-400">
              <Sparkles className="h-4 w-4 text-gold-400" />
              {articulos.length} PREMIOS TOTALES
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {articulos.map((articulo) => (
              <article key={articulo.id} className="group relative flex flex-col rounded-3xl border border-obsidian-800 bg-obsidian-900/60 backdrop-blur-xl overflow-hidden hover:border-gold-500/40 hover:shadow-2xl hover:shadow-gold-500/5 transition-all duration-500">
                <div className="relative aspect-[1.2] overflow-hidden">
                  {articulo.foto_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={articulo.foto_url}
                      alt={articulo.titulo}
                      className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-700 ease-out"
                      loading="lazy"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-obsidian-800 text-obsidian-600">
                      <Trophy className="h-16 w-16 opacity-20" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-transparent to-transparent opacity-60" />

                  {/* Badge con número de premio - visible y con estilo oro */}
                  <span className="absolute top-4 left-4 rounded-full border border-gold-500/40 bg-obsidian-950/80 backdrop-blur-md px-3 py-1 text-[10px] font-bold tracking-widest text-gold-400 uppercase">
                    {articulo.orden !== undefined ? `${articulo.orden}° Premio` : '1° Premio'}
                  </span>

                </div>
                
                <div className="flex flex-1 flex-col p-8">
                  <h3 className="text-xl font-bold mb-3 group-hover:text-gold-400 transition-colors leading-tight">{articulo.titulo}</h3>
                  <p className="text-obsidian-400 text-sm leading-relaxed mb-6 line-clamp-3">
                    {articulo.descripcion}
                  </p>
                  <div className="mt-auto pt-6 border-t border-obsidian-800 flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold text-obsidian-500 tracking-widest uppercase">Costo × Nro</span>
                      <span className="text-lg font-black text-white">{formatPrecio(articulo.precio_numero || precio)}</span>
                    </div>
                    <div className="h-10 w-10 rounded-full bg-gold-500/10 flex items-center justify-center text-gold-400 group-hover:bg-gold-500 group-hover:text-obsidian-950 transition-all duration-300">
                      <Check className="h-5 w-5" />
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Guide Section */}
      <section className="py-24 container mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/60 p-8 sm:p-12 backdrop-blur-xl">
            <h3 className="font-display text-3xl font-bold mb-8">Estado de los Números</h3>
            <div className="space-y-6">
              <div className="flex items-center gap-5 group">
                <div className="h-14 w-14 rounded-2xl border border-obsidian-700 bg-obsidian-800 flex items-center justify-center font-mono font-bold text-xl group-hover:border-gold-500/50 transition-colors">42</div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-white font-bold">Disponible</span>
                    <CheckCircle2 className="h-4 w-4 text-emerald-prize" />
                  </div>
                  <p className="text-sm text-obsidian-400">Podés elegirlo y reservarlo al instante.</p>
                </div>
              </div>
              <div className="flex items-center gap-5 group">
                <div className="h-14 w-14 rounded-2xl border border-amber-500/30 bg-amber-950/20 flex items-center justify-center font-mono font-bold text-xl text-amber-500">07</div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-white font-bold">En proceso</span>
                    <Clock className="h-4 w-4 text-amber-400" />
                  </div>
                  <p className="text-sm text-obsidian-400">Reservado por otro usuario (30 min max).</p>
                </div>
              </div>
              <div className="flex items-center gap-5 group">
                <div className="h-14 w-14 rounded-2xl border border-obsidian-900 bg-obsidian-950 flex items-center justify-center font-mono font-bold text-xl text-obsidian-700">99</div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-white font-bold">Vendido</span>
                    <Lock className="h-4 w-4 text-obsidian-600" />
                  </div>
                  <p className="text-sm text-obsidian-400">Ya no participa. Fue pagado y verificado.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-8">
            <div className="rounded-3xl border border-emerald-prize/20 bg-emerald-prize/[0.02] p-8">
              <div className="flex items-center gap-4 mb-4">
                <div className="h-12 w-12 rounded-xl bg-emerald-prize/10 flex items-center justify-center text-emerald-prize">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <h4 className="text-xl font-bold uppercase tracking-tight">Transparencia Total</h4>
              </div>
              <p className="text-obsidian-400 leading-relaxed text-sm">
                Sorteamos con la Quiniela Nocturna Nacional / ante escribano. El número ganador se publica en nuestras redes al instante.
              </p>
            </div>

            <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 p-8">
              <h4 className="text-lg font-bold mb-4">Bases y Condiciones</h4>
              <div className="max-h-40 overflow-y-auto pr-4 text-sm text-obsidian-500 leading-relaxed scrollbar-thin scrollbar-thumb-obsidian-700">
                <p className="whitespace-pre-wrap">{String(bases)}</p>
                <hr className="my-6 border-obsidian-800" />
                <p className="font-bold text-obsidian-400 mb-2">Privacidad:</p>
                <p>Tus datos personales (nombre, DNI, email y teléfono) se utilizan exclusivamente para gestionar tu participación en el sorteo y contactarte en caso de resultar ganador. Podés ejercer tus derechos escribiendo a hola@armeriaeldestino.com.ar.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-obsidian-800 bg-obsidian-950 py-12">
        <div className="container mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-gold-500 flex items-center justify-center text-obsidian-950">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <span className="font-display font-bold text-lg">EL DESTINO</span>
            </div>
            
            <div className="flex flex-wrap justify-center gap-8 text-sm font-medium text-obsidian-400">
              <Link href="/disponibles" className="hover:text-white transition-colors">Números Libres</Link>
              <Link href="/numeros" className="hover:text-white transition-colors">Participar</Link>
              <Link href="/admin/login" className="hover:text-white transition-colors">Admin</Link>
            </div>

            <div className="text-center md:text-right">
              <p className="text-xs text-obsidian-500 font-mono tracking-widest uppercase">© 2026 {organizador}</p>
              <p className="text-[10px] text-obsidian-700 mt-1 uppercase tracking-[0.2em]">Crafted for winners</p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
