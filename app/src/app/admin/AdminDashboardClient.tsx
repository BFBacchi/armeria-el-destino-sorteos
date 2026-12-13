'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Trophy, Clock, XCircle, Users, List, BarChart2, Sparkles, CheckCircle2, Shield, ArrowUpRight } from 'lucide-react'

interface Stats {
  totalNumeros: number
  libres: number
  reservados: number
  vendidos: number
  totalParticipantes: number
  totalMonto: number
  ordenesPendientes: number
  ordenesPagadas: number
  ordenesRevision: number
}

interface AdminDashboardClientProps {
  initialStats: Stats
}

export function AdminDashboardClient({ initialStats }: AdminDashboardClientProps) {
  const stats = initialStats

  const porcentajeVendidos = ((stats.vendidos / stats.totalNumeros) * 100).toFixed(1)
  const porcentajeLibres = ((stats.libres / stats.totalNumeros) * 100).toFixed(1)

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-obsidian-800 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-obsidian-50">
            Panel de Control
          </h1>
          <p className="text-obsidian-400 text-sm mt-1">
            Resumen en tiempo real del Sorteo Armería El Destino (00 al 99).
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/api/admin/export-csv"
            target="_blank"
            className="rounded-xl px-4 py-2.5 text-xs font-medium bg-emerald-prize text-obsidian-950 hover:bg-emerald-400 transition-all shadow-sm flex items-center gap-2"
          >
            <Sparkles className="h-4 w-4" />
            <span>Exportar CSV Completo</span>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Recaudación */}
        <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 p-6 backdrop-blur-md relative overflow-hidden group hover:border-gold-500/40 transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-gold-500/5 rounded-full blur-xl group-hover:bg-gold-500/10 transition-colors" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono font-medium uppercase tracking-widest text-obsidian-400">Recaudación Total</span>
            <div className="h-10 w-10 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400">
              <Trophy className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-gold-400">
            ${stats.totalMonto.toLocaleString('es-AR')}
          </div>
          <p className="text-xs text-obsidian-500 mt-2">
            Basado en órdenes pagadas y confirmadas.
          </p>
        </div>

        {/* Card 2: Números Vendidos */}
        <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 p-6 backdrop-blur-md relative overflow-hidden group hover:border-emerald-prize/40 transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-emerald-prize/5 rounded-full blur-xl group-hover:bg-emerald-prize/10 transition-colors" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono font-medium uppercase tracking-widest text-obsidian-400">Números Vendidos</span>
            <div className="h-10 w-10 rounded-xl bg-emerald-prize/10 border border-emerald-prize/30 flex items-center justify-center text-emerald-prize">
              <CheckCircle2 className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-emerald-prize">
            {stats.vendidos} <span className="text-base font-normal text-obsidian-400">/ {stats.totalNumeros}</span>
          </div>
          <div className="w-full bg-obsidian-800 rounded-full h-1.5 mt-3 overflow-hidden">
            <div className="bg-emerald-prize h-full rounded-full transition-all" style={{ width: `${porcentajeVendidos}%` }} />
          </div>
          <p className="text-xs text-obsidian-500 mt-2">{porcentajeVendidos}% del total completado</p>
        </div>

        {/* Card 3: Reservados y Pendientes */}
        <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 p-6 backdrop-blur-md relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-amber-500/5 rounded-full blur-xl group-hover:bg-amber-500/10 transition-colors" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono font-medium uppercase tracking-widest text-obsidian-400">Reservados / Pendientes</span>
            <div className="h-10 w-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Clock className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-amber-400">
            {stats.reservados} <span className="text-base font-normal text-obsidian-400">({stats.ordenesPendientes} órdenes)</span>
          </div>
          <p className="text-xs text-obsidian-500 mt-2">
            Bloqueados temporalmente (30 min).
          </p>
        </div>

        {/* Card 4: Libres */}
        <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 p-6 backdrop-blur-md relative overflow-hidden group hover:border-blue-500/40 transition-all">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-blue-500/5 rounded-full blur-xl group-hover:bg-blue-500/10 transition-colors" />
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-mono font-medium uppercase tracking-widest text-obsidian-400">Números Libres</span>
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Users className="h-5 w-5" />
            </div>
          </div>
          <div className="text-3xl font-display font-black text-blue-400">
            {stats.libres}
          </div>
          <div className="w-full bg-obsidian-800 rounded-full h-1.5 mt-3 overflow-hidden">
            <div className="bg-blue-400 h-full rounded-full transition-all" style={{ width: `${porcentajeLibres}%` }} />
          </div>
          <p className="text-xs text-obsidian-500 mt-2">{porcentajeLibres}% disponibles para la venta</p>
        </div>
      </div>

      {/* Quick Action Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 p-6 sm:p-8 backdrop-blur-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl bg-emerald-prize/10 border border-emerald-prize/30 flex items-center justify-center text-emerald-prize">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="font-display text-xl font-bold">Gestión de Participantes y Órdenes</h3>
            </div>
            <p className="text-obsidian-400 text-sm mb-6">
              Revisá todos los compradores inscritos, sus números seleccionados, el estado de sus pagos con Mercado Pago y notas administrativas.
            </p>
          </div>
          <Link
            href="/admin/participantes"
            className="inline-flex items-center justify-between rounded-xl bg-obsidian-900 px-5 py-3 text-sm font-semibold text-emerald-prize hover:bg-obsidian-800 border border-emerald-prize/20 transition-all"
          >
            <span>Ver listado completo</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="rounded-3xl border border-obsidian-800 bg-obsidian-900/40 p-6 sm:p-8 backdrop-blur-md flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-xl bg-gold-500/10 border border-gold-500/30 flex items-center justify-center text-gold-400">
                <List className="h-5 w-5" />
              </div>
              <h3 className="font-display text-xl font-bold">Gestión de Artículos / Premios</h3>
            </div>
            <p className="text-obsidian-400 text-sm mb-6">
              Agregá, editá u ocultá los premios principales del sorteo que se muestran en la página de inicio y en la grilla oficial.
            </p>
          </div>
          <Link
            href="/admin/articulos"
            className="inline-flex items-center justify-between rounded-xl bg-obsidian-900 px-5 py-3 text-sm font-semibold text-gold-400 hover:bg-obsidian-800 border border-gold-500/20 transition-all"
          >
            <span>Administrar premios</span>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
