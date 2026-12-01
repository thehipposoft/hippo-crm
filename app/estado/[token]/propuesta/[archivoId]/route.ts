import { NextResponse } from 'next/server'
import { redirigirAPropuesta } from '@/lib/documentos/descargaPropuesta'

const TOKEN_VALIDO = /^[a-f0-9]{64}$/
const STATUS_NO_ENCONTRADO = 404

// Link "Ver propuesta (PDF)" del estado de cuenta público
export async function GET(_request: Request, { params }: { params: Promise<{ token: string; archivoId: string }> }) {
  const { token, archivoId } = await params
  if (!TOKEN_VALIDO.test(token)) return new NextResponse(null, { status: STATUS_NO_ENCONTRADO })
  return redirigirAPropuesta(`/publico/estado-de-cuenta/${token}/archivos/${archivoId}/ticket`, archivoId)
}
