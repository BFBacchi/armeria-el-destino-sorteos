import type { Metadata } from 'next'
import './globals.css'
import { Navbar } from '@/components/Navbar'
import { ChatbotWidget } from '@/components/ChatbotWidget'

export const metadata: Metadata = {
  title: 'Armería El Destino — Sorteo 00 al 99',
  description: 'Venta de números del sorteo de Armería El Destino. Elegí tu número del 00 al 99 y participá por premios increíbles. Pago seguro con Mercado Pago.',
  openGraph: {
    title: 'Armería El Destino — Sorteo 00 al 99',
    description: 'Elegí tu número del 00 al 99 y participá. Pago seguro con Mercado Pago.',
    url: 'https://armeriaeldestino.com',
    siteName: 'Armería El Destino',
    locale: 'es_AR',
    type: 'website',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className="dark">
      <body className="min-h-screen bg-black text-white antialiased font-sans">
        <Navbar />
        <main>{children}</main>
        <ChatbotWidget />
      </body>
    </html>
  )
}
