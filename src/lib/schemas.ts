import { z } from 'zod'

export const registroSchema = z.object({
  nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres'),
  apellido: z.string().trim().min(2, 'El apellido debe tener al menos 2 caracteres'),
  dni: z
    .string()
    .trim()
    .regex(/^\d{7,8}$/, 'Ingresá un DNI válido (7 u 8 dígitos sin puntos)'),
  email: z.string().trim().email('Ingresá un email válido'),
  telefono: z
    .string()
    .trim()
    .min(8, 'Ingresá un número de teléfono válido (ej: 1112345678)'),
  aceptoBases: z.boolean().refine((val) => val === true, {
    message: 'Debes aceptar las bases y condiciones',
  }),
  aceptoDatos: z.boolean().refine((val) => val === true, {
    message: 'Debes aceptar la política de tratamiento de datos',
  }),
  numeros: z.array(z.string().regex(/^\d{2}$/)).min(1, 'Seleccioná al menos un número'),
  website_hp: z.string().optional(), // Honeypot
})

export type RegistroInput = z.infer<typeof registroSchema>
