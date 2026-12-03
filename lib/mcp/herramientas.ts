import { z } from 'zod'
import { aIso, hoy, parseFecha, sumarDias } from '@/lib/fechas'
import { DIAS_VALIDEZ_POR_DEFECTO, PLANTILLAS_BASE, cuentasSugeridas, numeroPropuesta, totalesPropuesta } from '@/lib/propuestas'
import {
  ESTADO_PROPUESTA_VALUES,
  IDIOMA_VALUES,
  MONEDAS,
  MONEDA_POR_DEFECTO,
  TIPO_PROPUESTA_VALUES,
  type ClienteRow,
  type CuentaBancariaRow,
  type PlantillaRow,
  type PropuestaRow,
} from '@/lib/types'

// Herramientas del conector de Claude. Todo pasa por la API de WordPress con el token
// del conector, que solo permite leer y crear/editar borradores (ver includes/mcp.php).

export type RespuestaWp = { status: number | null; datos: unknown }
export type LlamarWp = (ruta: string, metodo?: 'GET' | 'POST' | 'PUT', cuerpo?: unknown) => Promise<RespuestaWp>

// WordPress rechazó el token: el servidor MCP responde 401 para que Claude lo renueve
export class TokenInvalido extends Error {}

// Error que Claude ve y puede corregir (ej. un dato inválido)
class ErrorHerramienta extends Error {}

type Contexto = { wp: LlamarWp; origen: string }
type Resultado = { content: { type: 'text'; text: string }[]; isError?: boolean }

const MAX_RESULTADOS = 50
const MAX_TITULO = 200
const MAX_TEXTO = 20000
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/

const FORMATO_SECCIONES =
  'Formato del contenido de las secciones (subconjunto de Markdown): "### Subtítulo", "- ítem" (con sangría: subítem), "1. ítem", **negrita**, *cursiva*, [texto](https://link) y tablas con | barras |. Sin HTML.'

const pedir = async <T>({ wp }: Contexto, ruta: string, metodo: 'GET' | 'POST' | 'PUT' = 'GET', cuerpo?: unknown): Promise<T> => {
  const { status, datos } = await wp(ruta, metodo, cuerpo)
  if (status === 401 || status === 403) throw new TokenInvalido()
  if (status === null) throw new ErrorHerramienta('No se pudo conectar con el CRM. Probá de nuevo en un rato.')
  if (status === 404) throw new ErrorHerramienta('No se encontró en el CRM.')
  if (status >= 400) {
    const mensaje = (datos as { error?: string } | null)?.error
    throw new ErrorHerramienta(mensaje ? `El CRM rechazó el pedido: ${mensaje}` : `El CRM respondió con un error (${status}).`)
  }
  return datos as T
}

const sinAcentos = (texto: string): string =>
  texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

const linkCrm = (ctx: Contexto, id: number): string => `${ctx.origen}/propuestas/${id}`

// ==== Esquemas de entrada ====

const fecha = z.string().regex(PATRON_FECHA, 'Formato YYYY-MM-DD')
const texto = (max: number) => z.string().trim().max(max)

const item = z.object({
  descripcion: texto(500).min(1).describe('Nombre del ítem (ej. "Diseño UX/UI")'),
  detalle: texto(MAX_TEXTO).nullish().describe('Qué incluye, debajo de la descripción. Admite el mismo formato que las secciones.'),
  plazo: texto(100).nullish().describe('Tiempo estimado (ej. "2 semanas")'),
  cantidad: z.number().positive(),
  precio: z.number().min(0).describe('Precio unitario, sin símbolo de moneda'),
})

const seccion = z.object({
  titulo: texto(200).min(1),
  contenido: z.string().max(MAX_TEXTO).describe(FORMATO_SECCIONES),
})

const camposPropuesta = {
  titulo: texto(MAX_TITULO).min(1).describe('Título del documento (ej. "Rediseño del sitio web")'),
  resumen: texto(1000).nullish().describe('Bajada corta de la portada'),
  tipo: z.enum(TIPO_PROPUESTA_VALUES).describe('PROPUESTA (con secciones) o COTIZACION (solo ítems y precios)'),
  idioma: z.enum(IDIOMA_VALUES).describe('Idioma del documento que ve el cliente'),
  moneda: z.enum(MONEDAS),
  fecha: fecha.describe('Fecha del documento (por defecto, hoy)'),
  fecha_vencimiento: fecha.nullish().describe(`Válida hasta (por defecto, ${DIAS_VALIDEZ_POR_DEFECTO} días después de la fecha)`),
  descuento: z.number().min(0).describe('Descuento en monto fijo, en la moneda del documento'),
  secciones: z.array(seccion).max(40).describe('Secciones de texto, en orden. Reemplaza la lista completa.'),
  items: z.array(item).min(1).max(100).describe('Ítems con precio, en orden. Reemplaza la lista completa.'),
  cuentas: z.array(z.number().int().positive()).describe('IDs de cuentas bancarias a mostrar (ver_opciones_propuesta). Por defecto, las de la moneda.'),
  notas: texto(MAX_TEXTO).nullish().describe('Condiciones u observaciones al pie'),
}

const esquemas = {
  buscar_clientes: z.object({
    texto: z.string().trim().max(100).optional().describe('Parte del nombre, contacto o email. Vacío: todos.'),
  }),
  ver_opciones_propuesta: z.object({}),
  ver_plantilla: z.object({
    id: z.union([z.number().int().positive(), z.string().regex(/^base-(PROPUESTA|COTIZACION)-(es|en)$/)]).describe('ID de la plantilla (de ver_opciones_propuesta)'),
  }),
  listar_propuestas: z.object({
    cliente_id: z.number().int().positive().optional(),
    estado: z.enum(ESTADO_PROPUESTA_VALUES).optional(),
    texto: z.string().trim().max(100).optional().describe('Parte del título'),
  }),
  ver_propuesta: z.object({ id: z.number().int().positive() }),
  crear_borrador_propuesta: z.object({
    cliente_id: z.number().int().positive().describe('ID del cliente (de buscar_clientes)'),
    titulo: camposPropuesta.titulo,
    resumen: camposPropuesta.resumen,
    tipo: camposPropuesta.tipo.default('PROPUESTA'),
    idioma: camposPropuesta.idioma.default('es'),
    moneda: camposPropuesta.moneda.default(MONEDA_POR_DEFECTO),
    fecha: camposPropuesta.fecha.optional(),
    fecha_vencimiento: camposPropuesta.fecha_vencimiento,
    descuento: camposPropuesta.descuento.default(0),
    secciones: camposPropuesta.secciones.default([]),
    items: camposPropuesta.items,
    cuentas: camposPropuesta.cuentas.optional(),
    notas: camposPropuesta.notas,
  }),
  editar_borrador_propuesta: z.object({
    id: z.number().int().positive().describe('ID de la propuesta (tiene que estar en BORRADOR)'),
    cliente_id: z.number().int().positive().optional(),
    ...Object.fromEntries(Object.entries(camposPropuesta).map(([clave, esquema]) => [clave, esquema.optional()])),
  } as { id: z.ZodNumber; cliente_id: z.ZodOptional<z.ZodNumber> } & { [K in keyof typeof camposPropuesta]: z.ZodOptional<(typeof camposPropuesta)[K]> }),
}

type Nombre = keyof typeof esquemas
type Entrada<N extends Nombre> = z.output<(typeof esquemas)[N]>

// ==== Respuestas ====

const clienteResumen = (c: ClienteRow) => ({ id: c.id, nombre: c.nombre, contacto: c.contacto || null, email: c.emailContacto || null, pais: c.pais || null })

const propuestaResumen = (ctx: Contexto, p: PropuestaRow) => ({
  id: p.id,
  numero: numeroPropuesta(p),
  titulo: p.titulo,
  tipo: p.tipo,
  estado: p.estado,
  cliente: p.clienteNombre,
  clienteId: p.clienteId,
  fecha: p.fecha,
  moneda: p.moneda,
  total: totalesPropuesta(p.items, p.descuento).total,
  link: linkCrm(ctx, p.id),
})

// Sin el token del link público ni datos de seguimiento
const propuestaCompleta = (ctx: Contexto, p: PropuestaRow) => ({
  ...propuestaResumen(ctx, p),
  idioma: p.idioma,
  resumen: p.resumen,
  fechaVencimiento: p.fechaVencimiento,
  descuento: p.descuento,
  secciones: p.secciones,
  items: p.items,
  cuentas: p.cuentas,
  notas: p.notas,
  totales: totalesPropuesta(p.items, p.descuento),
})

// ==== Implementación ====

const implementaciones: { [N in Nombre]: (ctx: Contexto, args: Entrada<N>) => Promise<unknown> } = {
  buscar_clientes: async (ctx, { texto }) => {
    const clientes = await pedir<ClienteRow[]>(ctx, '/clientes')
    const buscado = sinAcentos(texto ?? '')
    const encontrados = clientes
      .filter((c) => !buscado || [c.nombre, c.contacto, c.emailContacto].some((v) => v && sinAcentos(v).includes(buscado)))
      .sort((a, b) => a.nombre.localeCompare(b.nombre))
    return { total: encontrados.length, clientes: encontrados.slice(0, MAX_RESULTADOS).map(clienteResumen) }
  },

  ver_opciones_propuesta: async (ctx) => {
    const [plantillas, cuentas] = await Promise.all([
      pedir<PlantillaRow[]>(ctx, '/plantillas'),
      pedir<CuentaBancariaRow[]>(ctx, '/cuentas-bancarias'),
    ])
    return {
      plantillas: [
        ...plantillas.map((p) => ({ id: p.id, nombre: p.nombre, tipo: p.tipo, idioma: p.idioma })),
        ...PLANTILLAS_BASE.map((p) => ({ id: p.id, nombre: p.nombre, tipo: p.tipo, idioma: p.idioma })),
      ],
      cuentas: cuentas.map((c) => ({ id: c.id, nombre: c.nombre, moneda: c.moneda ?? 'cualquiera' })),
      tipos: TIPO_PROPUESTA_VALUES,
      idiomas: IDIOMA_VALUES,
      monedas: MONEDAS,
      formatoSecciones: FORMATO_SECCIONES,
    }
  },

  ver_plantilla: async (ctx, { id }) => {
    if (typeof id === 'string') return PLANTILLAS_BASE.find((p) => p.id === id)
    return pedir<PlantillaRow>(ctx, `/plantillas/${id}`)
  },

  listar_propuestas: async (ctx, { cliente_id, estado, texto }) => {
    const propuestas = await pedir<PropuestaRow[]>(ctx, '/propuestas')
    const buscado = sinAcentos(texto ?? '')
    const encontradas = propuestas
      .filter((p) => (!cliente_id || p.clienteId === cliente_id) && (!estado || p.estado === estado))
      .filter((p) => !buscado || sinAcentos(p.titulo).includes(buscado))
      .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id)
    return { total: encontradas.length, propuestas: encontradas.slice(0, MAX_RESULTADOS).map((p) => propuestaResumen(ctx, p)) }
  },

  ver_propuesta: async (ctx, { id }) => propuestaCompleta(ctx, await pedir<PropuestaRow>(ctx, `/propuestas/${id}`)),

  crear_borrador_propuesta: async (ctx, args) => {
    const fechaDoc = args.fecha ?? aIso(hoy())
    if (args.fecha_vencimiento && args.fecha_vencimiento < fechaDoc) throw new ErrorHerramienta('fecha_vencimiento no puede ser anterior a fecha.')
    const cuentas = args.cuentas ?? cuentasSugeridas(await pedir<CuentaBancariaRow[]>(ctx, '/cuentas-bancarias'), args.moneda)
    const { id } = await pedir<{ id: number }>(ctx, '/propuestas', 'POST', {
      ...args,
      fecha: fechaDoc,
      fecha_vencimiento: args.fecha_vencimiento ?? aIso(sumarDias(parseFecha(fechaDoc) ?? hoy(), DIAS_VALIDEZ_POR_DEFECTO)),
      resumen: args.resumen ?? null,
      notas: args.notas ?? null,
      proyecto_id: null,
      cuentas,
    })
    return {
      id,
      estado: 'BORRADOR',
      link: linkCrm(ctx, id),
      mensaje: 'Borrador creado en el CRM. Revisalo y envialo al cliente desde el link.',
    }
  },

  editar_borrador_propuesta: async (ctx, { id, ...cambios }) => {
    const actual = await pedir<PropuestaRow>(ctx, `/propuestas/${id}`)
    if (actual.estado !== 'BORRADOR') throw new ErrorHerramienta(`La propuesta está ${actual.estado}: desde Claude solo se editan borradores.`)
    const fechaDoc = cambios.fecha ?? actual.fecha
    const vence = cambios.fecha_vencimiento === undefined ? actual.fechaVencimiento : cambios.fecha_vencimiento
    if (vence && vence < fechaDoc) throw new ErrorHerramienta('fecha_vencimiento no puede ser anterior a fecha.')
    const cuerpo = Object.fromEntries(Object.entries(cambios).filter(([, valor]) => valor !== undefined))
    if (Object.keys(cuerpo).length === 0) throw new ErrorHerramienta('No hay cambios para guardar.')
    await pedir(ctx, `/propuestas/${id}`, 'PUT', cuerpo)
    return { id, estado: 'BORRADOR', link: linkCrm(ctx, id), cambiados: Object.keys(cuerpo) }
  },
}

// ==== Definiciones para tools/list ====

type Definicion = { descripcion: string; titulo: string; soloLectura: boolean }

const DEFINICIONES: Record<Nombre, Definicion> = {
  buscar_clientes: {
    titulo: 'Buscar clientes',
    descripcion: 'Busca clientes del CRM de Hippo por nombre, contacto o email. Devuelve el id que piden las propuestas.',
    soloLectura: true,
  },
  ver_opciones_propuesta: {
    titulo: 'Ver opciones de propuesta',
    descripcion: 'Lista plantillas, cuentas bancarias, monedas, tipos e idiomas disponibles para armar una propuesta, y el formato del texto de las secciones.',
    soloLectura: true,
  },
  ver_plantilla: {
    titulo: 'Ver plantilla',
    descripcion: 'Devuelve las secciones, ítems y notas de una plantilla, para usarlas de base en un borrador.',
    soloLectura: true,
  },
  listar_propuestas: {
    titulo: 'Listar propuestas',
    descripcion: 'Lista propuestas y cotizaciones del CRM (las más recientes primero), con filtros por cliente, estado o título.',
    soloLectura: true,
  },
  ver_propuesta: {
    titulo: 'Ver propuesta',
    descripcion: 'Devuelve una propuesta completa: secciones, ítems, totales y notas. Sirve para tomar una anterior como referencia.',
    soloLectura: true,
  },
  crear_borrador_propuesta: {
    titulo: 'Crear borrador de propuesta',
    descripcion:
      'Crea una propuesta o cotización en BORRADOR en el CRM. No se envía al cliente: el equipo la revisa y la envía desde el CRM. Devuelve el link para abrirla.',
    soloLectura: false,
  },
  editar_borrador_propuesta: {
    titulo: 'Editar borrador de propuesta',
    descripcion:
      'Cambia campos de una propuesta en BORRADOR. Solo se tocan los campos enviados; secciones e ítems reemplazan la lista completa. No cambia el estado.',
    soloLectura: false,
  },
}

export const NOMBRES_HERRAMIENTAS = Object.keys(esquemas) as Nombre[]

export const listaHerramientas = () =>
  NOMBRES_HERRAMIENTAS.map((nombre) => {
    const inputSchema = z.toJSONSchema(esquemas[nombre], { io: 'input' }) as Record<string, unknown>
    delete inputSchema.$schema
    const def = DEFINICIONES[nombre]
    return {
      name: nombre,
      title: def.titulo,
      description: def.descripcion,
      inputSchema,
      annotations: { title: def.titulo, readOnlyHint: def.soloLectura, destructiveHint: false, idempotentHint: def.soloLectura, openWorldHint: false },
    }
  })

const textoResultado = (datos: unknown, isError = false): Resultado => ({
  content: [{ type: 'text', text: typeof datos === 'string' ? datos : JSON.stringify(datos, null, 2) }],
  ...(isError ? { isError: true } : {}),
})

// tools/call. Tira TokenInvalido si WordPress rechaza el token; el resto vuelve como isError.
export const llamarHerramienta = async (ctx: Contexto, nombre: string, args: unknown): Promise<Resultado | null> => {
  if (!(nombre in esquemas)) return null
  const validacion = esquemas[nombre as Nombre].safeParse(args ?? {})
  if (!validacion.success) {
    const detalle = validacion.error.issues.map((i) => `${i.path.join('.') || 'argumentos'}: ${i.message}`).join('; ')
    return textoResultado(`Argumentos inválidos. ${detalle}`, true)
  }
  try {
    const implementacion = implementaciones[nombre as Nombre] as (c: Contexto, a: unknown) => Promise<unknown>
    const datos = await implementacion(ctx, validacion.data)
    return datos === undefined ? textoResultado('No se encontró.', true) : textoResultado(datos)
  } catch (error) {
    if (error instanceof ErrorHerramienta) return textoResultado(error.message, true)
    throw error
  }
}
