'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ShieldCheck, Loader2, AlertCircle, Eye, EyeOff } from 'lucide-react'

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
})

type LoginInput = z.infer<typeof loginSchema>

function safeCallbackUrl(raw: string | null): string {
  // Solo rutas internas absolutas; nunca URLs externas (open redirect).
  if (raw && raw.startsWith('/') && !raw.startsWith('//')) return raw
  return '/admin'
}

export function AdminLoginClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackUrl = safeCallbackUrl(searchParams.get('callbackUrl'))
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  })

  const onSubmit = async (data: LoginInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      const result = await res.json()

      if (!res.ok) {
        throw new Error(result.error || 'Credenciales inválidas')
      }

      router.push(callbackUrl)
      router.refresh()
      // Nota: la ruta /api/auth/login ya persistió la sesión en cookies
      // (sb-<ref>-auth-token) con @supabase/ssr; el refresh recarga el layout.
    } catch (err: any) {
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-obsidian-950 text-obsidian-100 flex items-center justify-center px-4 font-sans">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-3 group mb-8">
            <div className="flex h-14 w-14 items-center justify-center border border-gold-500/30 bg-obsidian-900 text-gold-500 rounded-lg group-hover:bg-gold-500/10 transition-colors">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <span className="font-display text-2xl font-bold tracking-tight text-white">EL DESTINO</span>
          </Link>
          <h1 className="text-xl font-medium tracking-wide text-obsidian-300">PANEL DE ADMINISTRACIÓN</h1>
          <p className="mt-2 text-obsidian-500 text-sm">Acceso restringido para el equipo</p>
        </div>

        <div className="bg-obsidian-900/50 border border-obsidian-800 p-8 rounded-2xl shadow-xl backdrop-blur-sm">
          {error && (
            <div className="mb-6 flex items-start gap-3 border border-red-900/50 bg-red-950/20 px-4 py-3 text-xs text-red-200 rounded-md">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
            <div>
              <label htmlFor="email" className="block text-[10px] uppercase tracking-widest text-obsidian-400 mb-2">
                Email
              </label>
              <input
                {...register('email')}
                id="email"
                type="email"
                autoComplete="email"
                className={`w-full border bg-obsidian-950 px-4 py-2.5 text-obsidian-100 rounded-md transition-all focus:ring-2 focus:ring-gold-500/20 focus:border-gold-500 ${
                  errors.email ? 'border-red-700' : 'border-obsidian-700'
                }`}
                placeholder="admin@armeriaeldestino.com"
                disabled={isLoading}
              />
              {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-[10px] uppercase tracking-widest text-obsidian-400 mb-2">
                Contraseña
              </label>
              <div className="relative">
                <input
                  {...register('password')}
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`w-full border bg-obsidian-950 px-4 py-2.5 text-obsidian-100 rounded-md transition-all focus:ring-2 focus:ring-gold-500/20 focus:border-gold-500 ${
                    errors.password ? 'border-red-700' : 'border-obsidian-700'
                  }`}
                  placeholder="••••••••"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-obsidian-500 hover:text-obsidian-300 transition-colors"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className={`w-full px-6 py-3 rounded-md font-medium text-sm transition-all flex items-center justify-center gap-2 ${
                isLoading
                  ? 'bg-obsidian-800 text-obsidian-500 cursor-not-allowed'
                  : 'bg-gold-500 text-obsidian-950 hover:bg-gold-400 shadow-lg shadow-gold-900/20'
              }`}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  ACCEDIENDO...
                </>
              ) : (
                'ACCEDER'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
