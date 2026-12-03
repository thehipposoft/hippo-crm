import { respuestaMockup } from '@/lib/documentos/mockup'
import { wpHtml } from '@/lib/wp'

// HTML del mockup para el iframe del visor (público, mismas reglas que el link de la propuesta)
export const dynamic = 'force-dynamic'

export const GET = async (_request: Request, { params }: { params: Promise<{ token: string }> }) => {
  const { token } = await params
  if (!/^[a-f0-9]{64}$/.test(token)) return respuestaMockup(null)
  return respuestaMockup(await wpHtml(`/publico/propuesta/${token}/mockup`))
}
