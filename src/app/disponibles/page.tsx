export const instant = false

import { Metadata } from 'next'
import { createAdminClient } from '@/lib/supabase-admin'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Números Disponibles — Armería El Destino',
  description: 'Ver todos los números libres del sorteo 00 al 99. Elige tu número y participá.',
  openGraph: {
    title: 'Números Disponibles — Sorteo Armería El Destino',
    description: 'Números libres para participar. Pago seguro con Mercado Pago.',
    type: 'website',
    locale: 'es_AR',
    url: 'https://armeriaeldestino.com/disponibles',
    siteName: 'Armería El Destino',
  },
}

async function getLibres() {
  'use cache'
  try {
    const supabase = createAdminClient()
    const { data, error } = await supabase
      .from('numeros')
      .select('numero, estado, reserva_expira_en')
      .eq('estado', 'libre')
      .order('numero', { ascending: true })

    if (error) throw error
    return data || []
  } catch {
    // Demo fallback
    return Array.from({ length: 100 }, (_, i) => ({
      numero: String(i).padStart(2, '0'),
      estado: 'libre',
      reserva_expira_en: null,
    }))
  }
}

export default async function DisponiblesPage() {
  const libres = await getLibres()

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto max-w-5xl px-4 py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-xs font-mono text-zinc-500 hover:text-[#00ff41] transition-colors mb-6"
        >
          ← VOLVER A PREMIOS
        </Link>

        <div className="mb-8">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">NÚMEROS DISPONIBLES</h1>
          <p className="mt-1 text-zinc-400">
            {libres.length} número{libres.length !== 1 ? 's' : ''} libre{libres.length !== 1 ? 's' : ''} de 100 totales.
            Tocá uno para ir a la grilla y seleccionarlo.
          </p>
        </div>

        {libres.length === 0 ? (
          <div className="text-center py-12 border-2 border-zinc-800 bg-zinc-950">
            <p className="text-zinc-400 text-lg">No quedan números disponibles.</p>
            <p className="text-zinc-500 mt-2">Todos los números fueron vendidos o reservados.</p>
          </div>
        ) : (
          <div className="grid grid-cols-10 gap-1.5 sm:gap-2.5">
            {libres.map((n) => (
              <Link
                key={n.numero}
                href={`/numeros?preselect=${n.numero}`}
                className="flex aspect-square items-center justify-center border-2 border-zinc-700 bg-zinc-900 font-mono font-black text-white shadow-[2px_2px_0px_#00ff41] hover:bg-zinc-800 hover:border-[#00ff41] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#00ff41] active:translate-x-0 active:translate-y-0 active:shadow-[1px_1px_0px_#00ff41] transition-all"
              >
                <span className="text-base leading-none sm:text-xl">{n.numero}</span>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-10 border-2 border-zinc-800 bg-zinc-950 p-4">
          <h3 className="text-sm font-black tracking-widest text-white mb-3">LEYENDA</h3>
          <div className="flex flex-wrap gap-4 text-xs text-zinc-300">
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center border-2 border-zinc-700 bg-zinc-900 font-mono font-black text-white shadow-[1px_1px_0px_#00ff41]">42</span>
              Disponible — clic para elegir
            </span>
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center border-2 border-yellow-800 bg-yellow-950/60 font-mono font-black text-yellow-600 shadow-[1px_1px_0px_#854d0e]">07</span>
              Reservado (30 min)
            </span>
            <span className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center border-2 border-black bg-zinc-950 font-mono font-black text-zinc-600">99</span>
              Vendido
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
