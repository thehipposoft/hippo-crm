import { NextResponse } from 'next/server'
import { redirigirAPropuesta } from '@/lib/documentos/descargaPropuesta'
import { getPortalToken } from '@/lib/portal/sesion'

// Link "Ver propuesta (PDF)" del portal: con la sesión del portal
export async function GET(request: Request, { params }: { params: Promise<{ archivoId: string }> }) {
  const { archivoId } = await params
  const token = await getPortalToken()
  if (!token) return NextResponse.redirect(new URL('/portal', request.url))
  return redirigirAPropuesta(`/portal/archivos/${archivoId}/ticket`, archivoId, token)
}
