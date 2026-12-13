import { NextResponse, type NextRequest } from 'next/server'
import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { verificarAdmin } from '@/lib/admin'

interface CookieToSet {
  name: string
  value: string
  options: CookieOptions
}

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

  let email: string | undefined
  let password: string | undefined
  try {
    const body = await req.json()
    email = body?.email
    password = body?.password
  } catch {
    return NextResponse.json({ error: 'Datos inválidos' }, { status: 400 })
  }

  if (!email || !password) {
    return NextResponse.json({ error: 'Email y contraseña requeridos' }, { status: 400 })
  }

  // Verificar si el email está autorizado como admin ANTES de intentar login
  const esAdmin = await verificarAdmin(email)
  if (!esAdmin) {
    return NextResponse.json({ error: 'Email no autorizado para administración' }, { status: 403 })
  }

  // Cliente server con cookies: signInWithPassword persiste la sesión
  // en cookies (sb-<ref>-auth-token) para que el layout SSR la lea.
  const cookiesToSet: CookieToSet[] = []

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return req.cookies.getAll()
      },
      setAll(toSet: CookieToSet[]) {
        cookiesToSet.push(...toSet)
        toSet.forEach(({ name, value }) => req.cookies.set(name, value))
      },
    },
  })

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return NextResponse.json({ error: 'Credenciales inválidas' }, { status: 401 })
  }

  const userEmail = data.user?.email
  if (!userEmail || !(await verificarAdmin(userEmail))) {
    await supabase.auth.signOut()
    const res = NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    cookiesToSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options))
    return res
  }

  const res = NextResponse.json({ success: true, user: data.user })
  cookiesToSet.forEach(({ name, value, options }) => res.cookies.set(name, value, options))
  return res
}
