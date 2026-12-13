import crypto from 'crypto'
import { MercadoPagoConfig, Preference, Payment } from 'mercadopago'

const accessToken = process.env.MP_ACCESS_TOKEN || 'TEST-placeholder-access-token'
export const client = new MercadoPagoConfig({ accessToken })

export const preferenceClient = new Preference(client)
export const paymentClient = new Payment(client)

interface CreatePreferenceParams {
  ordenId: string
  externalReference: string
  numeros: string[]
  precioUnitario: number
  email: string
  nombre: string
  apellido: string
}

export async function createMPPreference({
  ordenId,
  externalReference,
  numeros,
  precioUnitario,
  email,
  nombre,
  apellido,
}: CreatePreferenceParams) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  const expira = new Date(Date.now() + 30 * 60 * 1000).toISOString()

  const preference = await preferenceClient.create({
    body: {
      items: [
        {
          id: ordenId,
          title: `Sorteo El Destino - Número(s) ${numeros.join(', ')}`,
          description: `Participación en sorteo 00-99 por los números: ${numeros.join(', ')}`,
          quantity: numeros.length,
          unit_price: precioUnitario,
          currency_id: 'ARS',
        },
      ],
      payer: {
        email,
        name: nombre,
        surname: apellido,
      },
      external_reference: externalReference,
      notification_url: `${appUrl}/api/webhooks/mercadopago`,
      back_urls: {
        success: `${appUrl}/reserva/${ordenId}?estado=exito`,
        failure: `${appUrl}/reserva/${ordenId}?estado=fallo`,
        pending: `${appUrl}/reserva/${ordenId}?estado=pendiente`,
      },
      auto_return: 'approved',
      payment_methods: {
        excluded_payment_types: [
          { id: 'ticket' }, // Excluir Rapipago / Pago Fácil para cobro instantáneo
        ],
      },
      date_of_expiration: expira,
      expiration_date_from: new Date().toISOString(),
      expiration_date_to: expira,
    },
  })

  return preference
}

export function verifyMPSignature(
  xSignatureHeader: string | null,
  xRequestIdHeader: string | null,
  dataId: string | null
): boolean {
  const webhookSecret = process.env.MP_WEBHOOK_SECRET
  if (!webhookSecret) {
    // Si no está configurada en dev, permitimos para testing local
    return true
  }

  if (!xSignatureHeader || !dataId) {
    return false
  }

  try {
    // x-signature format: ts=1700000000,v1=hash...
    const parts = xSignatureHeader.split(',')
    let ts = ''
    let hash = ''

    for (const part of parts) {
      const [key, value] = part.trim().split('=')
      if (key === 'ts') ts = value
      if (key === 'v1') hash = value
    }

    if (!ts || !hash) return false

    // String a firmar: id:[data.id_url];request-id:[x-request-id_header];ts:[ts_header];
    const manifest = `id:${dataId};request-id:${xRequestIdHeader || ''};ts:${ts};`

    const hmac = crypto
      .createHmac('sha256', webhookSecret)
      .update(manifest)
      .digest('hex')

    return hmac === hash
  } catch (err) {
    console.error('Error al verificar firma MP:', err)
    return false
  }
}
