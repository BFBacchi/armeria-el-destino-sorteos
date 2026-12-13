import { Resend } from 'resend'

const resendApiKey = process.env.RESEND_API_KEY
const fromEmail = process.env.RESEND_FROM_EMAIL || 'sorteos@armeriaeldestino.com'

const resend = resendApiKey ? new Resend(resendApiKey) : null

interface EmailReservaParams {
  to: string
  nombre: string
  numeros: string[]
  montoTotal: number
  initPoint: string
  expiraEn: string
}

interface EmailConfirmacionParams {
  to: string
  nombre: string
  numeros: string[]
  montoTotal: number
  ordenId: string
  mpPaymentId?: string
}

export async function sendEmailReserva({
  to,
  nombre,
  numeros,
  montoTotal,
  initPoint,
  expiraEn,
}: EmailReservaParams) {
  if (!resend) {
    console.log('[EMAIL DEMO - RESERVA]', { to, nombre, numeros, montoTotal, initPoint })
    return { success: true, demo: true }
  }

  try {
    const formattedMonto = new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(montoTotal)

    await resend.emails.send({
      from: `Armería El Destino <${fromEmail}>`,
      to: [to],
      subject: `🎲 Reserva recibida: Números ${numeros.join(', ')} — Armería El Destino`,
      html: `
        <div style="font-family: Arial, sans-serif; background-color: #050505; color: #ffffff; padding: 24px; border: 2px solid #00ff41;">
          <h1 style="color: #00ff41; margin-top: 0;">¡Reserva Recibida!</h1>
          <p>Hola <strong>${nombre}</strong>,</p>
          <p>Reservaste los siguientes números para el sorteo de <strong>Armería El Destino</strong>:</p>
          <div style="background-color: #1a1a1a; padding: 16px; font-family: monospace; font-size: 20px; font-weight: bold; color: #00ff41; border: 1px solid #333; margin: 16px 0;">
            ${numeros.join(' — ')}
          </div>
          <p><strong>Total a pagar:</strong> ${formattedMonto}</p>
          <p style="color: #eab308; font-weight: bold;">⚠️ Recordá que tenés 30 minutos para completar el pago antes de que los números se liberen automáticamente.</p>
          <div style="margin: 24px 0;">
            <a href="${initPoint}" style="background-color: #00ff41; color: #000000; font-weight: bold; padding: 12px 24px; text-decoration: none; display: inline-block; border: 2px solid #000000;">
              PAGAR AHORA EN MERCADO PAGO
            </a>
          </div>
          <hr style="border-color: #333; margin: 24px 0;" />
          <p style="font-size: 12px; color: #888888;">
            Armería El Destino • Sorteo 00 al 99. Si tenés dudas, contactanos respondiendo este mail o por WhatsApp.
          </p>
        </div>
      `,
    })

    return { success: true }
  } catch (error) {
    console.error('Error enviando email de reserva', error)
    return { success: false, error }
  }
}

export async function sendEmailConfirmacion({
  to,
  nombre,
  numeros,
  montoTotal,
  ordenId,
  mpPaymentId,
}: EmailConfirmacionParams) {
  if (!resend) {
    console.log('[EMAIL DEMO - CONFIRMACION]', { to, nombre, numeros, montoTotal, ordenId, mpPaymentId })
    return { success: true, demo: true }
  }

  try {
    const formattedMonto = new Intl.NumberFormat('es-AR', {
      style: 'currency',
      currency: 'ARS',
      maximumFractionDigits: 0,
    }).format(montoTotal)

    await resend.emails.send({
      from: `Armería El Destino <${fromEmail}>`,
      to: [to],
      subject: `✅ ¡Pago Confirmado! Números ${numeros.join(', ')} — Armería El Destino`,
      html: `
        <div style="font-family: Arial, sans-serif; background-color: #050505; color: #ffffff; padding: 24px; border: 2px solid #00ff41;">
          <h1 style="color: #00ff41; margin-top: 0;">¡Pago Confirmado! 🎉</h1>
          <p>Hola <strong>${nombre}</strong>,</p>
          <p>Recibimos tu pago con éxito. Ya estás participando oficialmente del sorteo de <strong>Armería El Destino</strong>.</p>
          <div style="background-color: #1a1a1a; padding: 16px; font-family: monospace; font-size: 24px; font-weight: bold; color: #00ff41; border: 1px solid #333; margin: 16px 0; text-align: center;">
            TUS NÚMEROS: ${numeros.join(' — ')}
          </div>
          <table style="width: 100%; color: #ccc; font-size: 14px; margin: 16px 0; border-collapse: collapse;">
            <tr><td style="padding: 6px 0; border-bottom: 1px solid #222;">Monto Abonado:</td><td style="text-align: right; color: #fff; font-weight: bold;">${formattedMonto}</td></tr>
            <tr><td style="padding: 6px 0; border-bottom: 1px solid #222;">ID de Orden:</td><td style="text-align: right; font-family: monospace;">${ordenId}</td></tr>
            ${mpPaymentId ? `<tr><td style="padding: 6px 0; border-bottom: 1px solid #222;">ID Pago Mercado Pago:</td><td style="text-align: right; font-family: monospace;">${mpPaymentId}</td></tr>` : ''}
          </table>
          <p>¡Muchos éxitos! Publicaremos los ganadores en nuestros canales oficiales.</p>
          <hr style="border-color: #333; margin: 24px 0;" />
          <p style="font-size: 12px; color: #888888;">
            Armería El Destino • Sorteo 00 al 99.
          </p>
        </div>
      `,
    })

    return { success: true }
  } catch (error) {
    console.error('Error enviando email de confirmación', error)
    return { success: false, error }
  }
}
