'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import Link from 'next/link'
import { ShieldCheck, LogOut, Users, List, LayoutDashboard, Menu, X, FileText } from 'lucide-react'
import { createClient } from '@/lib/supabase'

interface AdminLayoutClientProps {
  children: React.ReactNode
  user: { email: string }
}

export function AdminLayoutClient({ children, user }: AdminLayoutClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/admin/login')
    router.refresh()
  }

  const navItems = [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/admin/sorteos', label: 'Sorteos', icon: FileText },
    { href: '/admin/participantes', label: 'Participantes y Órdenes', icon: Users },
    { href: '/admin/articulos', label: 'Artículos / Premios', icon: List },
  ]

  const isActive = (path: string) => {
    if (path === '/admin') {
      return pathname === '/admin' || pathname === '/admin/'
    }
    return pathname?.startsWith(path)
  }

  return (
    <div className="min-h-screen bg-obsidian-950 text-obsidian-50 font-sans antialiased selection:bg-emerald-prize selection:text-obsidian-950">
      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between border-b border-obsidian-800 bg-obsidian-950/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gold-500/20 border border-gold-500/40 flex items-center justify-center text-gold-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display font-black text-sm text-emerald-prize">EL DESTINO</span>
            <span className="block text-[10px] text-obsidian-400 uppercase tracking-widest font-bold">Admin Panel</span>
          </div>
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="rounded-lg p-2 text-obsidian-300 hover:bg-obsidian-900 transition-colors"
          aria-label="Abrir menú"
        >
          {sidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </header>

      {/* Backdrop for mobile */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-obsidian-950/80 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed top-0 left-0 bottom-0 z-50 w-72 border-r border-obsidian-800 bg-obsidian-950/95 backdrop-blur-xl flex flex-col
          transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="p-6 border-b border-obsidian-800/80 hidden lg:flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gold-500/20 border border-gold-500/40 flex items-center justify-center text-gold-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="font-display font-black text-base text-emerald-prize">EL DESTINO</span>
            <span className="block text-[10px] text-obsidian-400 uppercase tracking-widest font-bold">Panel de Control</span>
          </div>
        </div>

        <nav className="flex-1 p-6 space-y-2 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`
                  flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200
                  ${
                    active
                      ? 'bg-emerald-prize text-obsidian-950 shadow-sm font-semibold'
                      : 'text-obsidian-400 hover:bg-obsidian-900 hover:text-obsidian-100'
                  }
                `}
              >
                <Icon className="h-5 w-5 flex-shrink-0" />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* User profile & Logout */}
        <div className="p-6 border-t border-obsidian-800/80 bg-obsidian-900/40">
          <div className="mb-4">
            <span className="text-[10px] font-mono text-obsidian-500 uppercase tracking-widest">Conectado como</span>
            <p className="text-xs font-medium text-obsidian-300 truncate mt-0.5">{user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-obsidian-900 px-4 py-2.5 text-xs font-semibold text-rose-400 hover:bg-rose-500/10 border border-rose-500/20 transition-all"
          >
            <LogOut className="h-4 w-4" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:pl-72 min-h-screen flex flex-col">
        <div className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">
          {children}
        </div>
      </main>
    </div>
  )
}
