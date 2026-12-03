import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { VisorMockup } from '@/components/documentos/VisorMockup'
import { TEXTOS_PROPUESTA } from '@/lib/documentos/textosPropuesta'
import { obtenerPropuestaPublica } from '@/lib/publico'

type Props = { params: Promise<{ token: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params
  const propuesta = await obtenerPropuestaPublica(token, false)
  if (!propuesta) return {}
  return { title: `${TEXTOS_PROPUESTA[propuesta.idioma].mockupEtiqueta}: ${propuesta.titulo} · Hippo`, robots: { index: false } }
}

// Mockup de referencia desde el link de la propuesta (no la marca como vista)
export default async function MockupPublicoPage({ params }: Props) {
  const { token } = await params
  const propuesta = await obtenerPropuestaPublica(token, false)
  if (!propuesta?.mockup) notFound()
  return (
    <VisorMockup
      src={`/propuesta/${token}/mockup/contenido`}
      volverHref={`/propuesta/${token}`}
      idioma={propuesta.idioma}
      titulo={propuesta.titulo}
    />
  )
}
