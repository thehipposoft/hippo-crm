import { getToken } from '@/lib/auth'
import { respuestaMockup } from '@/lib/documentos/mockup'
import { wpHtml } from '@/lib/wp'

// HTML del mockup para el iframe de la vista previa del CRM (también de borradores)
export const dynamic = 'force-dynamic'

export const GET = async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params
  const token = await getToken()
  if (!/^\d+$/.test(id) || !token) return respuestaMockup(null)
  return respuestaMockup(await wpHtml(`/propuestas/${id}/mockup`, token))
}
