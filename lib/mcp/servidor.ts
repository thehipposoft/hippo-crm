import { TokenInvalido, listaHerramientas, llamarHerramienta, type LlamarWp } from './herramientas'

// Servidor MCP mínimo (JSON-RPC 2.0 por HTTP, sin estado ni streaming): initialize, ping, tools/list y tools/call.

const VERSIONES = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const

const INSTRUCCIONES = `Conector del CRM de Hippo (agencia digital). Sirve para armar propuestas y cotizaciones para clientes.
Flujo sugerido: buscar_clientes para el id del cliente → ver_opciones_propuesta (plantillas, cuentas, formato) → opcionalmente ver_plantilla o ver_propuesta de una anterior como referencia → crear_borrador_propuesta.
Las propuestas quedan siempre en BORRADOR: el equipo las revisa y las envía desde el CRM. Compartí el link que devuelve la herramienta.`

type Id = string | number | null
type Mensaje = { jsonrpc?: unknown; id?: Id; method?: unknown; params?: unknown }

export type RespuestaRpc = { jsonrpc: '2.0'; id: Id } & ({ result: unknown } | { error: { code: number; message: string } })

// null: notificación (sin respuesta) · 'no-autorizado': el server tiene que contestar 401
export type Salida = RespuestaRpc | null | 'no-autorizado'

const ok = (id: Id, result: unknown): RespuestaRpc => ({ jsonrpc: '2.0', id, result })
const error = (id: Id, code: number, message: string): RespuestaRpc => ({ jsonrpc: '2.0', id, error: { code, message } })

export const ERROR_PARSEO = -32700
const PEDIDO_INVALIDO = -32600
const METODO_INEXISTENTE = -32601
const PARAMETROS_INVALIDOS = -32602

export const errorRpc = error

export const procesarMensaje = async (
  mensaje: unknown,
  ctx: { wp: LlamarWp; origen: string; version: string }
): Promise<Salida> => {
  if (!mensaje || typeof mensaje !== 'object' || Array.isArray(mensaje)) return error(null, PEDIDO_INVALIDO, 'Pedido inválido')
  const { jsonrpc, id, method, params } = mensaje as Mensaje
  if (jsonrpc !== '2.0' || typeof method !== 'string') return error(id ?? null, PEDIDO_INVALIDO, 'Pedido inválido')

  // Notificaciones (initialized, cancelled…): no llevan respuesta
  if (id === undefined) return null

  const p = (params ?? {}) as Record<string, unknown>
  try {
    switch (method) {
      case 'initialize': {
        const pedida = typeof p.protocolVersion === 'string' ? p.protocolVersion : ''
        return ok(id, {
          protocolVersion: (VERSIONES as readonly string[]).includes(pedida) ? pedida : VERSIONES[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'hippo-crm', title: 'Hippo CRM', version: ctx.version },
          instructions: INSTRUCCIONES,
        })
      }
      case 'ping':
        return ok(id, {})
      case 'tools/list':
        return ok(id, { tools: listaHerramientas() })
      case 'tools/call': {
        if (typeof p.name !== 'string') return error(id, PARAMETROS_INVALIDOS, 'Falta el nombre de la herramienta')
        const resultado = await llamarHerramienta(ctx, p.name, p.arguments)
        return resultado ? ok(id, resultado) : error(id, PARAMETROS_INVALIDOS, `Herramienta desconocida: ${p.name}`)
      }
      default:
        return error(id, METODO_INEXISTENTE, `Método no soportado: ${method}`)
    }
  } catch (e) {
    if (e instanceof TokenInvalido) return 'no-autorizado'
    throw e
  }
}
