import { NextResponse } from 'next/server'
import { metadatosRecurso, origenCrm } from '@/lib/mcp/oauth'

// RFC 9728. Responde en /.well-known/oauth-protected-resource y en …/api/mcp (Claude prueba ambas)
export const dynamic = 'force-dynamic'

export const GET = (request: Request) => NextResponse.json(metadatosRecurso(origenCrm(request)))
