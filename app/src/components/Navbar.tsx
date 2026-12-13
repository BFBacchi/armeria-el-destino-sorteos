'use client'

import Link from 'next/link'
import { useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ShieldCheck, Trophy, Sparkles } from 'lucide-react'

interface NavbarProps {
  libresCount?: number
}

export function Navbar({ libresCount = 100 }: NavbarProps) {
  const router = useRouter()
  const clickTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const clickCountRef = useRef(0)

  const handleLogoClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    clickCountRef.current += 1

    if (clickCountRef.current === 1) {
      clickTimeoutRef.current = setTimeout(() => {
        clickCountRef.current = 0
      }, 300)
    } else if (clickCountRef.current === 2) {
      if (clickTimeoutRef.current) clearTimeout(clickTimeoutRef.current)
      clickCountRef.current = 0
      e.preventDefault()
      router.push('/admin/login')
    }
  }

  return (
    <header className="sticky top-0 z-40 w-full border-b border-obsidian-800/60 bg-obsidian-950/80 backdrop-blur-xl">
      <div className="container mx-auto flex h-18 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* Logo - Double click para acceso admin */}
        <Link
          href="/"
          className="flex items-center gap-3.5 group cursor-pointer select-none"
          onClick={handleLogoClick}
          onDoubleClick={(e) => e.preventDefault()}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold-500/40 bg-obsidian-900 text-gold-400 shadow-lg shadow-gold-500/10 group-hover:scale-105 group-hover:bg-gold-500 group-hover:text-obsidian-950 transition-all duration-300">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <span className="font-display text-xl font-extrabold tracking-tight text-white group-hover:text-gold-400 transition-colors">
              ARMERÍA EL DESTINO
            </span>
            <span className="block text-[10px] font-mono tracking-widest text-obsidian-400">
              SORTEOS OFICIALES • 00–99
            </span>
          </div>
        </Link>

        {/* Navigation Actions */}
        <div className="flex items-center gap-3">
          <Link
            href="/numeros"
            className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-obsidian-700 bg-obsidian-900/80 px-4 py-2 text-xs font-semibold text-obsidian-200 hover:border-gold-500/50 hover:text-white transition-all duration-200"
          >
            <Trophy className="h-4 w-4 text-gold-400" />
            <span>Ver Grilla</span>
          </Link>

          <Link
            href="/numeros"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-gold-500 to-gold-600 px-4.5 py-2.5 text-xs font-bold text-obsidian-950 shadow-lg shadow-gold-500/20 hover:from-gold-400 hover:to-gold-500 hover:shadow-gold-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
          >
            <Sparkles className="h-4 w-4" />
            <span>Participar</span>
          </Link>
        </div>
      </div>
    </header>
  )
}
