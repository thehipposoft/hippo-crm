import { NextResponse } from 'next/server'
import { SIN_CACHE } from '@/lib/mcp/oauth'
import { wpOauth } from '@/lib/wp'

// Token endpoint del conector de Claude (OAuth 2.1, cliente público con PKCE). Lo resuelve WordPress.

export const dynamic = 'force-dynamic'

export const POST = async (request: Request) => {
  const tipo = request.headers.get('content-type') ?? ''
  let campos: URLSearchParams
  if (tipo.includes('application/x-www-form-urlencoded')) {
    campos = new URLSearchParams(await request.text())
  } else if (tipo.includes('application/json')) {
    const json = (await request.json().catch(() => null)) as Record<string, unknown> | null
    campos = new URLSearchParams(Object.entries(json ?? {}).map(([k, v]) => [k, String(v)]))
  } else {
    return NextResponse.json({ error: 'invalid_request', error_description: 'Formato no soportado' }, { status: 400, headers: SIN_CACHE })
  }

  const { status, datos } = await wpOauth('/mcp/token', campos.toString())
  if (status === null) return NextResponse.json({ error: 'temporarily_unavailable' }, { status: 503, headers: SIN_CACHE })
  if (!datos) return NextResponse.json({ error: 'server_error' }, { status: 502, headers: SIN_CACHE })
  return NextResponse.json(datos, { status, headers: SIN_CACHE })
}
