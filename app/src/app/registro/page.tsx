'use client'

import { Suspense, useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { registroSchema, type RegistroInput } from '@/lib/schemas'
import { ArrowLeft, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react'
import { createClient } from '@/lib/supabase'

const PRECIO_NUMERO = 5000 // demo; en prod leer de config

function RegistroFormContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [successData, setSuccessData] = useState<{
    ordenId: string
    numeros: string[]
    montoTotal: number
    initPoint: string | null
    expiraEn: string
  } | null>(null)

  const numerosParam = searchParams.get('numeros')
  const sorteoIdParam = searchParams.get('sorteo_id')
  const numeros = numerosParam ? numerosParam.split(',').sort() : []
  const [precioPorNumero, setPrecioPorNumero] = useState<number>(5000)
  const [sorteoId, setSorteoId] = useState<string | null>(sorteoIdParam)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<RegistroInput>({
    resolver: zodResolver(registroSchema),
    defaultValues: {
      numeros,
      aceptoBases: false,
      aceptoDatos: false,
      website_hp: '',
    },
  })

  useEffect(() => {
    setValue('numeros', numeros)
  }, [numerosParam, setValue])

  useEffect(() => {
    async function fetchSorteo() {
      const supabase = createClient()
      let query = supabase
        .from('sorteos')
        .select('id, precio_por_numero')

      if (sorteoIdParam) {
        query = query.eq('id', sorteoIdParam)
      } else {
        query = query.eq('estado', 'activo').order('fecha_sorteo', { ascending: true })
      }

      const { data } = await query.limit(1).maybeSingle()
      
      if (data) {
        setPrecioPorNumero(Number(data.precio_por_numero))
        setSorteoId(data.id)
      }
    }
    fetchSorteo()
  }, [sorteoIdParam])

  const total = numeros.length * precioPorNumero

  const onSubmit = async (data: RegistroInput) => {
    // Honeypot check
    if (data.website_hp) {
      console.warn('Bot detected via honeypot')
      router.push('/numeros')
      return
    }

    if (numeros.length === 0) {
      setSubmitError('No seleccionaste ningún número. Volvé a la grilla para elegirlos.')
      return
    }

    setIsSubmitting(true)
    setSubmitError(null)

    try {
      const res = await fetch('/api/reserva', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          numeros,
          sorteo_id: sorteoId,
        }),
      })

      const result = await res.json()

      if (!res.ok) {
        throw new Error(result.error || 'Error al procesar la reserva')
      }

      setSuccessData({
        ordenId: result.ordenId,
        numeros: result.numeros,
        montoTotal: result.montoTotal,
        initPoint: result.initPoint,
        expiraEn: result.expiraEn,
      })
    } catch (err: any) {
      setSubmitError(err.message || 'Ocurrió un error inesperado')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (numeros.length === 0 && !successData) {
    return (
      <div className="container mx-auto max-w-lg px-4 py-16 text-center">
        <div className="border-2 border-zinc-800 bg-zinc-950 p-8 shadow-[4px_4px_0px_#00ff41]">
          <AlertCircle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
          <h2 className="text-xl font-black mb-2">SIN NÚMEROS SELECCIONADOS</h2>
          <p className="text-zinc-400 text-sm mb-6">Tenés que elegir al menos un número del 00 al 99 antes de registrarte.</p>
          <Link
            href="/numeros"
            className="inline-flex items-center gap-2 border-2 border-black bg-[#00ff41] px-6 py-3 font-black text-black shadow-[3px_3px_0px_#ffffff] hover:shadow-[5px_5px_0px_#ffffff] transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            IR A LA GRILLA DE NÚMEROS
          </Link>
        </div>
      </div>
    )
  }

  if (successData) {
    return (
      <div className="container mx-auto max-w-xl px-4 py-12">
        <div className="border-2 border-[#00ff41] bg-zinc-950 p-6 sm:p-8 shadow-[6px_6px_0px_#00ff41] text-center space-y-6">
          <div className="flex h-16 w-16 items-center justify-center border-2 border-[#00ff41] bg-[#00ff41]/10 text-[#00ff41] mx-auto rounded-full">
            <CheckCircle2 className="h-8 w-8" />
          </div>

          <div>
            <h1 className="text-2xl font-black tracking-tight">¡RESERVA CREADA CON ÉXITO!</h1>
            <p className="mt-2 text-zinc-400 text-sm">
              Tus números están reservados por <span className="text-[#00ff41] font-bold">30 minutos</span>. Pagá ahora para asegurarlos definitivamente.
            </p>
          </div>

          <div className="border-2 border-zinc-800 bg-zinc-900 p-4 text-left space-y-2 font-mono text-xs">
            <div className="flex justify-between">
              <span className="text-zinc-500">NÚMEROS:</span>
              <span className="text-[#00ff41] font-bold">{successData.numeros.join(', ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">TOTAL A PAGAR:</span>
              <span className="text-white font-bold">${successData.montoTotal.toLocaleString('es-AR')} ARS</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">EXPIRA:</span>
              <span className="text-yellow-400">{new Date(successData.expiraEn).toLocaleTimeString('es-AR')} hs</span>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {successData.initPoint ? (
              <a
                href={successData.initPoint}
                className="block w-full border-2 border-black bg-[#00ff41] px-6 py-4 font-black text-black text-center shadow-[4px_4px_0px_#ffffff] hover:shadow-[6px_6px_0px_#ffffff] hover:-translate-x-0.5 hover:-translate-y-0.5 transition-all text-base"
              >
                PAGAR CON MERCADO PAGO ➔
              </a>
            ) : (
              <p className="text-xs text-yellow-400 font-mono">Generando link de pago directo...</p>
            )}

            <Link
              href={`/reserva/${successData.ordenId}`}
              className="block w-full border-2 border-zinc-700 bg-zinc-900 px-6 py-3 font-bold text-white text-center hover:border-[#00ff41] hover:text-[#00ff41] transition-colors text-sm"
            >
              VER ESTADO DE LA RESERVA
            </Link>
          </div>

          <p className="text-[11px] font-mono text-zinc-500">
            También te enviamos un email con el resumen y enlace de pago.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-xl px-4 py-12">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/numeros?refreshed=true" className="inline-flex items-center gap-1.5 text-xs font-mono text-obsidian-400 hover:text-gold-400 transition-colors">
          <ArrowLeft className="h-4 w-4" />
          VOLVER A LA GRILLA
        </Link>
        <span className="text-xs font-mono text-gold-400 bg-gold-500/10 border border-gold-500/30 px-2.5 py-1">
          {numeros.length} {numeros.length === 1 ? 'número seleccionado' : 'números seleccionados'}
        </span>
      </div>

      <div className="bg-obsidian-900/60 border border-obsidian-800 p-6 sm:p-8 rounded-2xl shadow-xl backdrop-blur-md">
        <div className="mb-6 border-b border-obsidian-800 pb-4">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white">COMPLETÁ TUS DATOS</h1>
          <p className="mt-2 text-obsidian-400 text-sm">
            Números: <span className="font-mono text-gold-400 font-bold">{numeros.join(', ')}</span> — Total: <span className="text-white font-bold">${total.toLocaleString('es-AR')} ARS</span>
          </p>
        </div>

        {submitError && (
          <div className="mb-6 flex items-start gap-3 border border-red-900/50 bg-red-950/20 p-4 text-xs text-red-200 rounded-md">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>{submitError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="nombre" className="block text-[10px] uppercase tracking-widest text-obsidian-400 mb-2">NOMBRE *</label>
              <input
                {...register('nombre')}
                id="nombre"
                type="text"
                className={`w-full border bg-obsidian-950 px-4 py-2.5 text-obsidian-100 rounded-md transition-all focus:ring-2 focus:ring-gold-500/20 focus:border-gold-500 ${
                  errors.nombre ? 'border-red-700' : 'border-obsidian-700'
                }`}
                placeholder="Juan"
              />
              {errors.nombre && <p className="mt-1 text-xs text-red-400">{errors.nombre.message}</p>}
            </div>

            <div>
              <label htmlFor="apellido" className="block text-[10px] uppercase tracking-widest text-obsidian-400 mb-2">APELLIDO *</label>
              <input
                {...register('apellido')}
                id="apellido"
                type="text"
                className={`w-full border bg-obsidian-950 px-4 py-2.5 text-obsidian-100 rounded-md transition-all focus:ring-2 focus:ring-gold-500/20 focus:border-gold-500 ${
                  errors.apellido ? 'border-red-700' : 'border-obsidian-700'
                }`}
                placeholder="Pérez"
              />
              {errors.apellido && <p className="mt-1 text-xs text-red-400">{errors.apellido.message}</p>}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="dni" className="block text-[10px] uppercase tracking-widest text-obsidian-400 mb-2">DNI (sin puntos) *</label>
              <input
                {...register('dni')}
                id="dni"
                type="text"
                maxLength={8}
                className={`w-full border bg-obsidian-950 px-4 py-2.5 text-obsidian-100 rounded-md transition-all focus:ring-2 focus:ring-gold-500/20 focus:border-gold-500 ${
                  errors.dni ? 'border-red-700' : 'border-obsidian-700'
                }`}
                placeholder="12345678"
              />
              {errors.dni && <p className="mt-1 text-xs text-red-400">{errors.dni.message}</p>}
            </div>

            <div>
              <label htmlFor="telefono" className="block text-[10px] uppercase tracking-widest text-obsidian-400 mb-2">TELÉFONO *</label>
              <input
                {...register('telefono')}
                id="telefono"
                type="tel"
                className={`w-full border bg-obsidian-950 px-4 py-2.5 text-obsidian-100 rounded-md transition-all focus:ring-2 focus:ring-gold-500/20 focus:border-gold-500 ${
                  errors.telefono ? 'border-red-700' : 'border-obsidian-700'
                }`}
                placeholder="1112345678"
              />
              {errors.telefono && <p className="mt-1 text-xs text-red-400">{errors.telefono.message}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="email" className="block text-[10px] uppercase tracking-widest text-obsidian-400 mb-2">EMAIL *</label>
            <input
              {...register('email')}
              id="email"
              type="email"
              className={`w-full border bg-obsidian-950 px-4 py-2.5 text-obsidian-100 rounded-md transition-all focus:ring-2 focus:ring-gold-500/20 focus:border-gold-500 ${
                errors.email ? 'border-red-700' : 'border-obsidian-700'
              }`}
              placeholder="juan@example.com"
            />
            {errors.email && <p className="mt-1 text-xs text-red-400">{errors.email.message}</p>}
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                {...register('aceptoBases')}
                type="checkbox"
                className="mt-1 h-4 w-4 border border-obsidian-600 bg-obsidian-950 rounded appearance-none checked:bg-gold-500 checked:border-gold-500 focus:ring-2 focus:ring-gold-500/20"
              />
              <div className="text-sm text-obsidian-300 leading-relaxed">
                Acepto las <Link href="/#bases" className="text-gold-400 underline underline-offset-4 hover:text-gold-300">bases y condiciones</Link>.
              </div>
            </label>
            {errors.aceptoBases && <p className="ml-7 text-xs text-red-400">{errors.aceptoBases.message}</p>}

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                {...register('aceptoDatos')}
                type="checkbox"
                className="mt-1 h-4 w-4 border border-obsidian-600 bg-obsidian-950 rounded appearance-none checked:bg-gold-500 checked:border-gold-500 focus:ring-2 focus:ring-gold-500/20"
              />
              <div className="text-sm text-obsidian-300 leading-relaxed">
                <span className="font-bold text-white">Acepto el tratamiento de mis datos personales.</span>
              </div>
            </label>
            {errors.aceptoDatos && <p className="ml-7 text-xs text-red-400">{errors.aceptoDatos.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className={`w-full px-6 py-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
              isSubmitting
                ? 'bg-obsidian-800 text-obsidian-500 cursor-not-allowed'
                : 'bg-gold-500 text-obsidian-950 hover:bg-gold-400 shadow-lg shadow-gold-900/20'
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                PROCESANDO...
              </>
            ) : (
              `CONFIRMAR Y PAGAR $${total.toLocaleString('es-AR')}`
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-obsidian-500 font-mono">
          Tus datos son confidenciales y seguros.
        </p>
      </div>
    </div>
  )
}

export default function RegistroPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#00ff41] mx-auto mb-2" />
          <p className="text-zinc-500 text-sm">Cargando formulario...</p>
        </div>
      </div>
    }>
      <RegistroFormContent />
    </Suspense>
  )
}
