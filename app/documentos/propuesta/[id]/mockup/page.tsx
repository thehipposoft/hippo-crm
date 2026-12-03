import { notFound } from 'next/navigation'
import { VisorMockup } from '@/components/documentos/VisorMockup'
import type { PropuestaRow } from '@/lib/types'
import { wpGetONotFound } from '@/lib/wp'

// Vista previa del mockup en el CRM (también de borradores), igual a la que ve el cliente
export default async function MockupPreviaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const propuesta = await wpGetONotFound<PropuestaRow>(`/propuestas/${id}`)
  if (!propuesta.mockup) notFound()
  return (
    <VisorMockup
      src={`/documentos/propuesta/${id}/mockup/contenido`}
      volverHref={`/documentos/propuesta/${id}`}
      idioma={propuesta.idioma}
      titulo={propuesta.titulo}
    />
  )
}
