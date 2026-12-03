import { NextResponse } from 'next/server'
import { cabeceraNoAutorizado, origenCrm } from '@/lib/mcp/oauth'
import type { LlamarWp } from '@/lib/mcp/herramientas'
import { ERROR_PARSEO, errorRpc, procesarMensaje } from '@/lib/mcp/servidor'
import { wpPublico } from '@/lib/wp'

// Servidor MCP del conector de Claude: https://crm.thehipposoft.com/api/mcp
// El token es del conector (no la sesión del CRM): WordPress lo limita a leer y a borradores.

export const dynamic = 'force-dynamic'

const VERSION = '1.0.0'

const noAutorizado = (origen: string) =>
  NextResponse.json(
    { error: 'invalid_token', error_description: 'Conectá Claude con el CRM de nuevo.' },
    { status: 401, headers: { 'WWW-Authenticate': cabeceraNoAutorizado(origen) } }
  )

const tokenDe = (request: Request): string | null =>
  request.headers.get('authorization')?.match(/^Bearer\s+([a-f0-9]{64})$/i)?.[1] ?? null

export const POST = async (request: Request) => {
  const origen = origenCrm(request)
  const token = tokenDe(request)
  if (!token) return noAutorizado(origen)

  let mensaje: unknown
  try {
    mensaje = await request.json()
  } catch {
    return NextResponse.json(errorRpc(null, ERROR_PARSEO, 'JSON inválido'), { status: 400 })
  }

  const wp: LlamarWp = async (ruta, metodo = 'GET', cuerpo) =>
    wpPublico(ruta, { method: metodo, body: cuerpo, token })

  // tools/call valida el token en el mismo pedido a WordPress; el resto lo valida acá
  const esLlamada = (mensaje as { method?: unknown } | null)?.method === 'tools/call'
  if (!esLlamada) {
    const { status } = await wp('/mcp/yo')
    if (status === 401 || status === 403) return noAutorizado(origen)
    if (status !== 200) return NextResponse.json({ error: 'No se pudo conectar con el CRM' }, { status: 502 })
  }

  const salida = await procesarMensaje(mensaje, { wp, origen, version: VERSION })
  if (salida === 'no-autorizado') return noAutorizado(origen)
  if (salida === null) return new NextResponse(null, { status: 202 })
  return NextResponse.json(salida)
}

// Sin streaming del lado del servidor (no hay notificaciones que mandar)
const noPermitido = () => new NextResponse(null, { status: 405, headers: { Allow: 'POST' } })
export const GET = noPermitido
export const DELETE = noPermitido
