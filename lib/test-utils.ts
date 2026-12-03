// Helpers solo para tests (no se importan desde la app)
import type { FechaCalendario } from './fechas'
import type { CostoRow, PagoCostoRow, PagoRow, PropuestaRow, ProyectoRow, TareaRow, UnidadRow } from './types'

// Mes 1-12, como se escribe a mano
export const fecha = (anio: number, mes: number, dia: number): FechaCalendario => ({ anio, mes: mes - 1, dia })

// Intl usa espacio no separable entre "US$" y el número
export const normalizarEspacios = (texto: string): string => texto.replace(/ /g, ' ')

export const proyecto = (datos: Partial<ProyectoRow> = {}): ProyectoRow => ({
  id: 1,
  nombre: 'Proyecto',
  clienteId: 1,
  clienteNombre: 'Cliente',
  estado: 'ACTIVO',
  fechaInicio: null,
  deadline: null,
  accionPendiente: null,
  tipoProyecto: 'ON_OFF',
  valor: 1000,
  moneda: 'USD',
  frecuenciaPago: null,
  url: null,
  ...datos,
})

export const recurrente = (datos: Partial<ProyectoRow> = {}): ProyectoRow =>
  proyecto({ tipoProyecto: 'RECURRENTE', valor: 300, frecuenciaPago: 'MENSUAL', fechaInicio: '2026-08-15', ...datos })

export const pago = (datos: Partial<PagoRow> = {}): PagoRow => ({
  id: 1,
  proyectoId: 1,
  proyectoNombre: 'Proyecto',
  clienteNombre: 'Cliente',
  fecha: '2026-10-01',
  monto: 100,
  moneda: 'USD',
  medioPago: 'Transferencia',
  notas: null,
  ...datos,
})

export const costo = (datos: Partial<CostoRow> = {}): CostoRow => ({
  id: 1,
  nombreCosto: 'Costo',
  monto: 10,
  moneda: 'USD',
  metodoPago: 'Tarjeta',
  frecuencia: 'MENSUAL',
  fechaRenovacion: null,
  fechaInicio: null,
  fechaBaja: null,
  ...datos,
})

export const unidad = (datos: Partial<UnidadRow> = {}): UnidadRow => ({
  id: 1,
  proyectoId: 1,
  nombre: 'casilla@cliente.com',
  fechaAlta: '2026-01-01',
  fechaBaja: null,
  notas: null,
  ...datos,
})

// Proyecto cobrado por casilla: USD 5 por casilla por mes
export const porCasilla = (unidades: UnidadRow[], datos: Partial<ProyectoRow> = {}): ProyectoRow =>
  recurrente({ unidad: 'casilla', valor: 5, frecuenciaPago: 'MENSUAL', fechaInicio: '2026-01-01', unidades, ...datos })

export const tarea = (datos: Partial<TareaRow> = {}): TareaRow => ({
  id: 1,
  titulo: 'Tarea',
  descripcion: null,
  estado: 'PENDIENTE',
  prioridad: 'MEDIA',
  responsableId: null,
  responsableNombre: null,
  fechaLimite: null,
  proyectoId: null,
  proyectoNombre: null,
  clienteNombre: null,
  creada: '2026-10-01',
  fechaHecha: null,
  ...datos,
})

export const pagoCosto = (datos: Partial<PagoCostoRow> = {}): PagoCostoRow => ({
  id: 1,
  costoId: 1,
  fecha: '2026-10-05',
  periodo: '2026-10',
  monto: 10,
  moneda: 'USD',
  metodoPago: 'Tarjeta',
  notas: null,
  ...datos,
})

export const propuesta = (datos: Partial<PropuestaRow> = {}): PropuestaRow => ({
  id: 1,
  tipo: 'PROPUESTA',
  idioma: 'es',
  titulo: 'Sitio web',
  resumen: null,
  estado: 'BORRADOR',
  clienteId: 1,
  clienteNombre: 'Cliente',
  proyectoId: null,
  proyectoNombre: null,
  moneda: 'USD',
  fecha: '2026-11-01',
  fechaVencimiento: null,
  descuento: 0,
  secciones: [],
  items: [],
  notas: null,
  cuentas: [],
  token: null,
  enviadaEl: null,
  vistaEl: null,
  respondidaEl: null,
  respuestaNombre: null,
  respuestaComentario: null,
  mockup: null,
  ...datos,
})
