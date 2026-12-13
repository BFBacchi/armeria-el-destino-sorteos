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
    <div className="min-h-screen bg-black text-white flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 group mb-6">
            <div className="flex h-12 w-12 items-center justify-center border-2 border-[#00ff41] bg-black text-[#00ff41] shadow-[2px_2px_0px_#00ff41] group-hover:bg-[#00ff41] group-hover:text-black transition-colors">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <span className="font-mono text-xl font-black tracking-wider text-white">EL DESTINO</span>
          </Link>
          <h1 className="text-2xl font-black tracking-tight">PANEL DE ADMINISTRACIÓN</h1>
          <p className="mt-1 text-zinc-500 text-sm">Acceso restringido a emails autorizados</p>
        </div>

        <div className="border-2 border-zinc-800 bg-zinc-950 shadow-[4px_4px_0px_#00ff41] p-6 sm:p-8">
          {error && (
            <div className="mb-5 flex items-start gap-2 border border-red-800 bg-red-950/30 px-4 py-3 text-xs text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <p>{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-xs font-mono tracking-widest text-zinc-400 mb-1.5">
                EMAIL AUTORIZADO
              </label>
              <input
                {...register('email')}
                id="email"
                type="email"
                autoComplete="email"
                className={`w-full border-2 bg-zinc-950 px-4 py-3 font-mono text-white transition-colors ${
                  errors.email ? 'border-red-700 focus:border-red-500' : 'border-zinc-700 focus:border-[#00ff41]'
                }`}
                placeholder="admin@armeriaeldestino.com"
                disabled={isLoading}
              />
              {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-mono tracking-widest text-zinc-400 mb-1.5">
                CONTRASEÑA
              </label>
              <div className="relative">
                <input
                  {...register('password')}
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className={`w-full border-2 bg-zinc-950 px-4 py-3 font-mono text-white transition-colors pr-12 ${
                    errors.password ? 'border-red-700 focus:border-red-500' : 'border-zinc-700 focus:border-[#00ff41]'
                  }`}
                  placeholder="••••••••"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white transition-colors"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-400">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className={`w-full border-2 px-6 py-3.5 font-black text-base transition-all ${
                isLoading
                  ? 'bg-zinc-800 text-zinc-500 border-zinc-700 cursor-not-allowed'
                  : 'bg-[#00ff41] border-black text-black shadow-[4px_4px_0px_#ffffff] hover:shadow-[6px_6px_0px_#ffffff] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0 active:shadow-[2px_2px_0px_#ffffff]'
              }`}
            >
              {isLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  ACCEDIENDO...
                </span>
              ) : (
                'ACCEDER AL PANEL'
              )}
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-zinc-500 font-mono">
            Solo emails configurados en <span className="text-white">admin_emails</span> pueden entrar.
          </p>
        </div>
      </div>
    </div>
  )
}
