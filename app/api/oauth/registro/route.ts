import { NextResponse } from 'next/server'
import { SIN_CACHE } from '@/lib/mcp/oauth'
import { wpOauth } from '@/lib/wp'

// Registro dinámico de clientes (RFC 7591): Claude se registra antes de pedir autorización.
// WordPress solo acepta los destinos de vuelta de Claude.

export const dynamic = 'force-dynamic'

export const POST = async (request: Request) => {
  const cuerpo = await request.json().catch(() => null)
  if (!cuerpo || typeof cuerpo !== 'object') {
    return NextResponse.json({ error: 'invalid_client_metadata' }, { status: 400, headers: SIN_CACHE })
  }
  const { status, datos } = await wpOauth('/mcp/registro', cuerpo)
  if (status === null) return NextResponse.json({ error: 'temporarily_unavailable' }, { status: 503, headers: SIN_CACHE })
  if (!datos) return NextResponse.json({ error: 'server_error' }, { status: 502, headers: SIN_CACHE })
  return NextResponse.json(datos, { status, headers: SIN_CACHE })
}
