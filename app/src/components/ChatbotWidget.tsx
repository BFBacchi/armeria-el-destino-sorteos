'use client'

import { useState } from 'react'
import Link from 'next/link'
import { MessageCircle, X, HelpCircle, ChevronDown, ChevronUp, ArrowRight, CheckCircle2, Clock } from 'lucide-react'

const FAQS = [
  { pregunta: '¿Cómo participo?', respuesta: 'Elegí tus números en la grilla, completá el formulario con tus datos y pagá con Mercado Pago. Tu reserva dura 30 minutos.' },
  { pregunta: '¿Cuánto cuesta cada número?', respuesta: 'El precio por número se muestra en la pantalla principal. Lo actualizamos automáticamente.' },
  { pregunta: '¿Qué métodos de pago aceptan?', respuesta: 'Mercado Pago: tarjeta de crédito/débito, dinero en cuenta y transferencia. Excluimos métodos de acreditación diferida (Rapipago/Pago Fácil) para confirmar al instante.' },
  { pregunta: '¿Cuándo es el sorteo y cómo me entero si gané?', respuesta: 'La fecha y los premios están en la pantalla principal. Te avisamos por WhatsApp y email. Los números ganadores salen por quiniela nocturna / escribano.' },
  { pregunta: '¿Qué pasa si mi pago tarda más de 30 min?', respuesta: 'Si la reserva venció y otro ya tomó tu número, tu pago pasa a revisión manual. Te contactamos para reasignar o reembolsar.' },
  { pregunta: '¿Puedo elegir varios números?', respuesta: 'Sí, podés elegir todos los que quieras en una sola operación. El monto es precio x cantidad.' },
]

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false)
  const [step, setStep] = useState<'menu' | 'faq' | 'consulta'>('menu')
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null)

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* Panel */}
      {isOpen && (
        <div className="w-[340px] max-w-[calc(100vw-2rem)] border-2 border-[#00ff41] bg-zinc-950 shadow-[6px_6px_0px_#00ff41] flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between border-b-2 border-zinc-800 bg-zinc-900 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 border-2 border-[#00ff41] bg-black flex items-center justify-center">
                <MessageCircle className="h-4 w-4 text-[#00ff41]" />
              </div>
              <div>
                <p className="text-sm font-black text-white leading-tight">ASISTENTE</p>
                <p className="text-[10px] font-mono text-zinc-500 leading-tight">EL DESTINO • AUTO</p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              aria-label="Cerrar asistente"
              className="text-zinc-500 hover:text-white transition-colors p-1"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Content */}
          <div className="max-h-[480px] overflow-y-auto p-4 space-y-4 bg-black">
            {step === 'menu' && (
              <>
                <div className="space-y-2">
                  <p className="text-sm text-zinc-300 font-medium">
                    ¡Hola! Soy el asistente de <strong className="text-white">Armería El Destino</strong>. ¿En qué te ayudo?
                  </p>
                </div>

                <div className="grid gap-2">
                  <Link
                    href="/numeros"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center justify-between border-2 border-zinc-700 bg-zinc-900 px-4 py-3 text-sm font-bold text-white hover:border-[#00ff41] hover:text-[#00ff41] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#00ff41] transition-all"
                  >
                    <span>🎲 Elegir números</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <button
                    onClick={() => setStep('consulta')}
                    className="flex items-center justify-between border-2 border-zinc-700 bg-zinc-900 px-4 py-3 text-sm font-bold text-white hover:border-[#00ff41] hover:text-[#00ff41] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#00ff41] transition-all text-left"
                  >
                    <span>🔍 Consultar mi reserva</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <button
                    onClick={() => setStep('faq')}
                    className="flex items-center justify-between border-2 border-zinc-700 bg-zinc-900 px-4 py-3 text-sm font-bold text-white hover:border-[#00ff41] hover:text-[#00ff41] hover:-translate-x-0.5 hover:-translate-y-0.5 hover:shadow-[3px_3px_0px_#00ff41] transition-all text-left"
                  >
                    <span>❓ Preguntas frecuentes</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <a
                    href="https://wa.me/?text=Hola,%20quiero%20info%20del%20sorteo"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between border-2 border-zinc-700 bg-[#00ff41]/10 px-4 py-3 text-sm font-bold text-[#00ff41] hover:bg-[#00ff41] hover:text-black transition-all"
                  >
                    <span>💬 Hablar por WhatsApp</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>
                </div>
              </>
            )}

            {step === 'faq' && (
              <div className="space-y-2">
                <button
                  onClick={() => setStep('menu')}
                  className="text-xs font-mono text-zinc-500 hover:text-[#00ff41] flex items-center gap-1 mb-2"
                >
                  ← Volver al menú
                </button>
                {FAQS.map((faq) => {
                  const isExpanded = expandedFaq === faq.pregunta
                  return (
                    <div key={faq.pregunta} className="border border-zinc-800 bg-zinc-900/50">
                      <button
                        onClick={() => setExpandedFaq(isExpanded ? null : faq.pregunta)}
                        className="w-full flex items-center justify-between px-3 py-2.5 text-left text-xs font-bold text-white hover:text-[#00ff41] transition-colors"
                        aria-expanded={isExpanded}
                      >
                        <span>{faq.pregunta}</span>
                        {isExpanded ? <ChevronUp className="h-4 w-4 text-[#00ff41]" /> : <ChevronDown className="h-4 w-4 text-zinc-500" />}
                      </button>
                      {isExpanded && (
                        <div className="border-t border-zinc-800 px-3 py-2.5 text-xs text-zinc-400 leading-relaxed bg-black">
                          {faq.respuesta}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {step === 'consulta' && (
              <div className="space-y-3">
                <button
                  onClick={() => setStep('menu')}
                  className="text-xs font-mono text-zinc-500 hover:text-[#00ff41] flex items-center gap-1"
                >
                  ← Volver al menú
                </button>
                <p className="text-sm text-zinc-300 font-medium">
                  Para consultar tu estado, ingresá a tu email: te enviamos el link de pago y la confirmación.
                </p>
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs border border-zinc-800 bg-zinc-900/50 px-3 py-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#00ff41] shrink-0" />
                    <span className="text-zinc-300">Si pagaste: <strong className="text-white">Confirmado 🎉</strong></span>
                  </div>
                  <div className="flex items-center gap-2 text-xs border border-zinc-800 bg-zinc-900/50 px-3 py-2.5">
                    <Clock className="h-4 w-4 text-yellow-500 shrink-0" />
                    <span className="text-zinc-300">Si está en revisión: <strong className="text-white">⏳ En revisión manual</strong></span>
                  </div>
                </div>
                <Link
                  href="/numeros"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 border-2 border-[#00ff41] bg-[#00ff41] px-4 py-3 text-sm font-black text-black hover:bg-black hover:text-[#00ff41] transition-colors"
                >
                  Ver mis números <ArrowRight className="h-4 w-4" />
                </Link>
                <p className="text-[11px] text-zinc-500 text-center font-mono">
                  ¿Perdiste el email? Escribinos por WhatsApp.
                </p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="border-t-2 border-zinc-800 bg-zinc-900 px-4 py-2.5">
            <p className="text-center text-[10px] font-mono text-zinc-500 tracking-wider">
              SIN LLM • RESPUESTA INMEDIATA
            </p>
          </div>
        </div>
      )}

      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={isOpen ? 'Cerrar asistente' : 'Abrir asistente'}
        aria-expanded={isOpen}
        className="group flex h-14 w-14 items-center justify-center border-2 border-black bg-[#00ff41] text-black shadow-[4px_4px_0px_#ffffff] hover:shadow-[6px_6px_0px_#ffffff] hover:-translate-x-0.5 hover:-translate-y-0.5 active:translate-x-0 active:translate-y-0 active:shadow-[2px_2px_0px_#ffffff] transition-all"
      >
        {isOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
      </button>
    </div>
  )
}
