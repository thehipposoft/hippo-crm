import { NextResponse } from 'next/server'
import { metadatosServidor, origenCrm } from '@/lib/mcp/oauth'

// RFC 8414: dónde autorizar, pedir tokens y registrarse
export const dynamic = 'force-dynamic'

export const GET = (request: Request) => NextResponse.json(metadatosServidor(origenCrm(request)))
