import { describe, expect, it } from 'vitest'
import { propuesta } from '@/lib/test-utils'
import type { LlamarWp, RespuestaWp } from './herramientas'
import { leerPedidoAutorizacion, metadatosRecurso, rutaDeVueltaSegura, urlDeVuelta } from './oauth'
import { procesarMensaje } from './servidor'

const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'

type Pedido = { ruta: string; metodo: string; cuerpo: unknown }

// WordPress falso: responde por ruta y guarda lo que se le pidió
const wpFalso = (respuestas: Record<string, RespuestaWp>) => {
  const pedidos: Pedido[] = []
  const wp: LlamarWp = async (ruta, metodo = 'GET', cuerpo) => {
    pedidos.push({ ruta, metodo, cuerpo })
    return respuestas[`${metodo} ${ruta}`] ?? { status: 404, datos: null }
  }
  return { wp, pedidos }
}

const llamar = (wp: LlamarWp, method: string, params: unknown = {}) =>
  procesarMensaje({ jsonrpc: '2.0', id: 1, method, params }, { wp, origen: 'https://crm.test', version: '1.0.0' })

const textoDe = (salida: unknown): string =>
  (salida as { result: { content: { text: string }[] } }).result.content[0].text

describe('oauth', () => {
  it('el recurso es la URL exacta del servidor MCP', () => {
    expect(metadatosRecurso('https://crm.test').resource).toBe('https://crm.test/api/mcp')
  })

  it('exige PKCE S256 y response_type code', () => {
    const base = { client_id: 'hippo_abc', redirect_uri: 'https://claude.ai/api/mcp/auth_callback', response_type: 'code', code_challenge: CHALLENGE }
    expect(leerPedidoAutorizacion({ ...base, code_challenge_method: 'S256' }).ok).toBe(true)
    expect(leerPedidoAutorizacion({ ...base, code_challenge_method: 'plain' }).ok).toBe(false)
    expect(leerPedidoAutorizacion({ ...base, code_challenge_method: 'S256', response_type: 'token' }).ok).toBe(false)
    expect(leerPedidoAutorizacion({ ...base, code_challenge_method: 'S256', client_id: '../x' }).ok).toBe(false)
  })

  it('arma la vuelta con code y state, sin state si no vino', () => {
    expect(urlDeVuelta('https://claude.ai/api/mcp/auth_callback', { code: 'abc', state: 'x y' })).toBe(
      'https://claude.ai/api/mcp/auth_callback?code=abc&state=x+y'
    )
    expect(urlDeVuelta('http://localhost:5555/callback', { code: 'abc', state: null })).toBe('http://localhost:5555/callback?code=abc')
  })

  it('solo vuelve a rutas internas después del login', () => {
    expect(rutaDeVueltaSegura('/oauth/autorizar?x=1')).toBe('/oauth/autorizar?x=1')
    expect(rutaDeVueltaSegura('//evil.com')).toBeNull()
    expect(rutaDeVueltaSegura('/\\evil.com')).toBeNull()
    expect(rutaDeVueltaSegura('https://evil.com')).toBeNull()
  })
})

describe('servidor MCP', () => {
  it('initialize negocia la versión y anuncia herramientas', async () => {
    const { wp } = wpFalso({})
    const salida = (await llamar(wp, 'initialize', { protocolVersion: '2025-06-18' })) as { result: { protocolVersion: string; capabilities: object } }
    expect(salida.result.protocolVersion).toBe('2025-06-18')
    expect(salida.result.capabilities).toHaveProperty('tools')
    const otra = (await llamar(wp, 'initialize', { protocolVersion: '1999-01-01' })) as { result: { protocolVersion: string } }
    expect(otra.result.protocolVersion).toBe('2025-11-25')
  })

  it('las notificaciones no llevan respuesta', async () => {
    const { wp } = wpFalso({})
    expect(await procesarMensaje({ jsonrpc: '2.0', method: 'notifications/initialized' }, { wp, origen: '', version: '' })).toBeNull()
  })

  it('tools/list da esquemas JSON sin $schema', async () => {
    const { wp } = wpFalso({})
    const salida = (await llamar(wp, 'tools/list')) as { result: { tools: { name: string; inputSchema: Record<string, unknown> }[] } }
    const nombres = salida.result.tools.map((t) => t.name)
    expect(nombres).toContain('crear_borrador_propuesta')
    const crear = salida.result.tools.find((t) => t.name === 'crear_borrador_propuesta')!
    expect(crear.inputSchema.type).toBe('object')
    expect(crear.inputSchema.required).toEqual(expect.arrayContaining(['cliente_id', 'titulo', 'items']))
    expect(crear.inputSchema).not.toHaveProperty('$schema')
  })

  it('buscar_clientes filtra sin acentos y no expone el token público', async () => {
    const { wp } = wpFalso({
      'GET /clientes': {
        status: 200,
        datos: [
          { id: 1, nombre: 'Reynoso', contacto: 'José Pérez', emailContacto: '', pais: 'AR', telefono: '', tokenPublico: 'secreto' },
          { id: 2, nombre: 'Otro', contacto: '', emailContacto: '', pais: '', telefono: '', tokenPublico: null },
        ],
      },
    })
    const texto = textoDe(await llamar(wp, 'tools/call', { name: 'buscar_clientes', arguments: { texto: 'perez' } }))
    expect(JSON.parse(texto).clientes).toEqual([{ id: 1, nombre: 'Reynoso', contacto: 'José Pérez', email: null, pais: 'AR' }])
    expect(texto).not.toContain('secreto')
  })

  it('crear_borrador manda el payload de WordPress con cuentas de la moneda y devuelve el link', async () => {
    const { wp, pedidos } = wpFalso({
      'GET /cuentas-bancarias': {
        status: 200,
        datos: [
          { id: 7, nombre: 'Wise USD', moneda: 'USD', detalle: '' },
          { id: 8, nombre: 'ARS', moneda: 'ARS', detalle: '' },
        ],
      },
      'POST /propuestas': { status: 201, datos: { id: 55 } },
    })
    const salida = await llamar(wp, 'tools/call', {
      name: 'crear_borrador_propuesta',
      arguments: { cliente_id: 3, titulo: 'Sitio', fecha: '2026-12-01', items: [{ descripcion: 'Diseño', cantidad: 1, precio: 900 }] },
    })
    const resultado = JSON.parse(textoDe(salida))
    expect(resultado.link).toBe('https://crm.test/propuestas/55')
    const post = pedidos.find((p) => p.metodo === 'POST')!.cuerpo as Record<string, unknown>
    expect(post).toMatchObject({ cliente_id: 3, tipo: 'PROPUESTA', idioma: 'es', moneda: 'USD', cuentas: [7], descuento: 0, secciones: [], fecha_vencimiento: '2026-12-16' })
    expect(post).not.toHaveProperty('estado')
  })

  it('argumentos inválidos vuelven como error de la herramienta', async () => {
    const { wp, pedidos } = wpFalso({})
    const salida = (await llamar(wp, 'tools/call', { name: 'crear_borrador_propuesta', arguments: { titulo: 'x', items: [] } })) as {
      result: { isError: boolean }
    }
    expect(salida.result.isError).toBe(true)
    expect(pedidos).toHaveLength(0)
  })

  it('no edita propuestas enviadas', async () => {
    const { wp, pedidos } = wpFalso({ 'GET /propuestas/9': { status: 200, datos: propuesta({ id: 9, estado: 'ENVIADA' }) } })
    const salida = (await llamar(wp, 'tools/call', { name: 'editar_borrador_propuesta', arguments: { id: 9, titulo: 'Nuevo' } })) as {
      result: { isError: boolean; content: { text: string }[] }
    }
    expect(salida.result.isError).toBe(true)
    expect(pedidos.some((p) => p.metodo === 'PUT')).toBe(false)
  })

  it('editar manda solo los campos que cambian', async () => {
    const { wp, pedidos } = wpFalso({
      'GET /propuestas/9': { status: 200, datos: propuesta({ id: 9 }) },
      'PUT /propuestas/9': { status: 200, datos: { success: true } },
    })
    await llamar(wp, 'tools/call', { name: 'editar_borrador_propuesta', arguments: { id: 9, titulo: 'Nuevo', descuento: 50 } })
    expect(pedidos.find((p) => p.metodo === 'PUT')!.cuerpo).toEqual({ titulo: 'Nuevo', descuento: 50 })
  })

  it('ver_propuesta no expone el token del link público', async () => {
    const { wp } = wpFalso({ 'GET /propuestas/9': { status: 200, datos: propuesta({ id: 9, token: 'secreto' }) } })
    expect(textoDe(await llamar(wp, 'tools/call', { name: 'ver_propuesta', arguments: { id: 9 } }))).not.toContain('secreto')
  })

  it('token rechazado por WordPress → no autorizado', async () => {
    const { wp } = wpFalso({ 'GET /clientes': { status: 401, datos: null } })
    expect(await llamar(wp, 'tools/call', { name: 'buscar_clientes', arguments: {} })).toBe('no-autorizado')
  })
})
