'use client'

import { CheckCircle2, Clock, Lock, Sparkles } from 'lucide-react'
import type { Numero } from '@/types'

interface NumberGridProps {
  numeros: Numero[]
  seleccionados: string[]
  onToggle: (numero: string) => void
  disabled?: boolean
}

export function NumberGrid({ numeros, seleccionados, onToggle, disabled = false }: NumberGridProps) {
  const sorted = [...numeros].sort((a, b) => parseInt(a.numero) - parseInt(b.numero))

  return (
    <div
      role="grid"
      aria-label="Grilla de números del 00 al 99"
      className="grid grid-cols-5 xs:grid-cols-6 sm:grid-cols-10 gap-2 sm:gap-3"
    >
      {sorted.map((n) => {
        const isSelected = seleccionados.includes(n.numero)
        const isLibre = n.estado === 'libre'
        const isReservado = n.estado === 'reservado'
        const isVendido = n.estado === 'vendido'

        let buttonClasses = ''
        let icon = null

        if (isVendido) {
          buttonClasses = 'bg-obsidian-950 border-obsidian-900 text-obsidian-600 cursor-not-allowed grayscale'
          icon = <Lock className="absolute -top-1 -right-1 h-3 w-3 text-obsidian-700" />
        } else if (isReservado) {
          buttonClasses = 'bg-amber-950/20 border-amber-500/30 text-amber-500 cursor-not-allowed animate-pulse'
          icon = <Clock className="absolute -top-1 -right-1 h-3 w-3 text-amber-400" />
        } else if (isSelected) {
          buttonClasses = 'bg-emerald-prize/10 border-emerald-prize text-emerald-prize shadow-[0_0_15px_-3px_rgba(16,212,138,0.4)] ring-2 ring-emerald-prize/20'
          icon = <Sparkles className="absolute -top-1.5 -right-1.5 h-4 w-4 text-emerald-prize drop-shadow-sm" />
        } else {
          // Libre
          buttonClasses = 'bg-obsidian-900/60 border-obsidian-800 text-obsidian-200 hover:border-gold-500/50 hover:bg-obsidian-800 hover:text-white transition-all duration-200'
        }

        return (
          <button
            key={n.numero}
            onClick={() => isLibre && onToggle(n.numero)}
            disabled={disabled || !isLibre}
            className={`group relative flex aspect-square flex-col items-center justify-center rounded-xl border font-mono font-bold text-base transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-obsidian-950 ${buttonClasses}`}
            title={`Número ${n.numero} - ${n.estado}`}
          >
            {icon}
            <span className={isSelected ? 'scale-110' : ''}>{n.numero}</span>
            
            {/* Tooltip / Label for accessibility */}
            <span className="sr-only">Número {n.numero} - {n.estado}</span>
          </button>
        )
      })}
    </div>
  )
}
