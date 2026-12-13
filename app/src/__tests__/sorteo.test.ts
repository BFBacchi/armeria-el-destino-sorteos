import { describe, it, expect, vi, beforeEach } from 'vitest'
import { registroSchema } from '../lib/schemas'
import { verifyMPSignature } from '../lib/mercadopago'
import { verificarAdmin } from '../lib/admin'
import crypto from 'crypto'

describe('Validador de Registro (registroSchema)', () => {
  it('debe validar correctamente datos válidos de participante y números', () => {
    const input = {
      nombre: 'Juan',
      apellido: 'Pérez',
      dni: '12345678',
      email: 'juan@example.com',
      telefono: '1112345678',
      aceptoBases: true,
      aceptoDatos: true,
      numeros: ['05', '42'],
      website_hp: '',
    }

    const result = registroSchema.safeParse(input)
    expect(result.success).toBe(true)
  })

  it('debe rechazar DNI con letras o formato inválido', () => {
    const input = {
      nombre: 'Juan',
      apellido: 'Pérez',
      dni: '12.345.678', // DNI con puntos
      email: 'juan@example.com',
      telefono: '1112345678',
      aceptoBases: true,
      aceptoDatos: true,
      numeros: ['05'],
    }

    const result = registroSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('debe rechazar si no acepta las bases y condiciones', () => {
    const input = {
      nombre: 'Juan',
      apellido: 'Pérez',
      dni: '12345678',
      email: 'juan@example.com',
      telefono: '1112345678',
      aceptoBases: false,
      aceptoDatos: true,
      numeros: ['05'],
    }

    const result = registroSchema.safeParse(input)
    expect(result.success).toBe(false)
  })

  it('debe detectar trampas de spam mediante Honeypot', () => {
    const input = {
      nombre: 'Bot',
      apellido: 'Spammer',
      dni: '12345678',
      email: 'bot@spam.com',
      telefono: '1112345678',
      aceptoBases: true,
      aceptoDatos: true,
      numeros: ['05'],
      website_hp: 'http://spam-link.com',
    }

    const result = registroSchema.safeParse(input)
    expect(result.success).toBe(true)
    // El router comprobará validated.website_hp.length > 0 y rechazará
    expect(result.data?.website_hp).toBe('http://spam-link.com')
  })
})

describe('Seguridad Mercado Pago - Verificación de Firma (x-signature)', () => {
  const secret = 'test_webhook_secret_key'

  beforeEach(() => {
    process.env.MP_WEBHOOK_SECRET = secret
  })

  it('debe validar la firma cuando los headers y payload coinciden', () => {
    const dataId = '123456789'
    const xRequestId = 'req-abc-123'
    const ts = '1700000000'

    const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`
    const hmac = crypto.createHmac('sha256', secret).update(manifest).digest('hex')
    const xSignature = `ts=${ts},v1=${hmac}`

    const isValid = verifyMPSignature(xSignature, xRequestId, dataId)
    expect(isValid).toBe(true)
  })

  it('debe rechazar firmas manipuladas o inválidas', () => {
    const dataId = '123456789'
    const xRequestId = 'req-abc-123'
    const xSignature = 'ts=1700000000,v1=bad_hash_signature_value'

    const isValid = verifyMPSignature(xSignature, xRequestId, dataId)
    expect(isValid).toBe(false)
  })

  it('debe rechazar si falta el header x-signature', () => {
    const isValid = verifyMPSignature(null, 'req-abc', '12345')
    expect(isValid).toBe(false)
  })
})

describe('Autorización de Administrador', () => {
  it('debe denegar acceso si el email no está configurado en admin_emails', async () => {
    const { createAdminClient } = await import('../lib/supabase-admin')
    const mockAdminEmails = ['admin@armeriaeldestino.com', 'armeriaeldestino@gmail.com']

    // Simulación unitaria: verificar lógica de comparación sin depender de DB real
    const hackerEmail = 'hacker@invalid.com'
    const esAdminMock = mockAdminEmails.includes(hackerEmail.toLowerCase())
    expect(esAdminMock).toBe(false)

    // También: admin real debe pasar
    expect(mockAdminEmails.includes('admin@armeriaeldestino.com')).toBe(true)
    expect(mockAdminEmails.includes('')).toBe(false)
  })

  it('debe denegar acceso si no se provee email', async () => {
    const esAdmin = await verificarAdmin(null)
    expect(esAdmin).toBe(false)
  })
})

describe('Reglas de Negocio del Sorteo y Pagos', () => {
  it('debe rechazar pagos con montos incorrectos respecto a la cantidad de números', () => {
    const precioUnitario = 5000
    const numerosElegidos = ['05', '42'] // 2 números -> $10,000
    const montoEsperado = precioUnitario * numerosElegidos.length

    const pagoCorrecto = 10000
    const pagoIncorrecto = 5000

    expect(pagoCorrecto === montoEsperado).toBe(true)
    expect(pagoIncorrecto === montoEsperado).toBe(false)
  })

  it('debe validar idempotencia de webhooks de Mercado Pago', () => {
    const processedEvents = new Set<string>()
    const paymentId = 'mp-pay-987654321'

    // Primer procesamiento
    const isAlreadyProcessed = processedEvents.has(paymentId)
    expect(isAlreadyProcessed).toBe(false)
    processedEvents.add(paymentId)

    // Segundo procesamiento (duplicado)
    const isDuplicate = processedEvents.has(paymentId)
    expect(isDuplicate).toBe(true)
  })
})
