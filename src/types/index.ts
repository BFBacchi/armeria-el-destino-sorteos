export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Sorteo {
  id: string
  titulo: string
  descripcion: string | null
  fecha_inicio: string
  fecha_sorteo: string
  precio_por_numero: number
  estado: 'borrador' | 'activo' | 'finalizado' | 'cancelado'
  creado_en: string | null
}

export interface Articulo {
  id: string
  titulo: string
  descripcion: string | null
  foto_url: string | null
  precio_numero: number
  orden: number | null
  visible: boolean | null
  creado_en: string | null
  sorteo_id: string | null
}

export interface SorteoConArticulos extends Sorteo {
  articulos: Articulo[]
}

export interface Numero {
  numero: string
  estado: 'libre' | 'reservado' | 'vendido'
  reserva_expira_en: string | null
  orden_id: string | null
  sorteo_id: string | null
}

export interface Participante {
  id: string
  nombre: string
  apellido: string
  dni: string
  email: string
  telefono: string
  acepto_bases: boolean
  acepto_datos: boolean
  creado_en: string
}

export interface Orden {
  id: string
  participante_id: string
  numeros: string[]
  monto: number
  cantidad: number
  estado: 'pendiente' | 'pagado' | 'rechazado' | 'revision_manual' | 'vencido'
  external_reference: string | null
  preference_id: string | null
  init_point: string | null
  comprobante_url: string | null
  operacion_manual: string | null
  notas_admin: string | null
  sorteo_id: string | null
  creado_en: string | null
  pagado_en: string | null
}

export interface Configuracion {
  clave: string
  valor: Json
  actualizado_en: string | null
}
