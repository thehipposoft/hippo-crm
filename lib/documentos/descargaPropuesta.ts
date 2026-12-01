import { NextResponse } from 'next/server'
import { wpPublico } from '@/lib/wp'

const ID_VALIDO = /^\d+$/
const STATUS_NO_ENCONTRADO = 404

const noDisponible = () =>
  new NextResponse('La propuesta no está disponible. Si el problema sigue, escribinos.', {
    status: STATUS_NO_ENCONTRADO,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })

// PDF de la propuesta subida a mano: WordPress da un link de descarga temporal (solo para archivos
// de tipo PROPUESTA de un proyecto de ese cliente) y se redirige ahí
export const redirigirAPropuesta = async (path: string, archivoId: string, token?: string): Promise<NextResponse> => {
  if (!ID_VALIDO.test(archivoId)) return noDisponible()
  const { datos } = await wpPublico<{ url?: string }>(path, { method: 'POST', token })
  if (!datos?.url) return noDisponible()
  return NextResponse.redirect(datos.url, { headers: { 'Cache-Control': 'no-store' } })
}
