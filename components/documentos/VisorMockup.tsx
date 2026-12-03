'use client'

import Link from 'next/link'
import { useState } from 'react'
import type { Idioma } from '@/lib/documentos/idioma'
import { PERMISOS_SANDBOX } from '@/lib/documentos/mockup'
import { TEXTOS_PROPUESTA } from '@/lib/documentos/textosPropuesta'

// Ancho de un celular común, para ver la versión mobile del mockup
const ANCHO_CELULAR = 390

interface VisorMockupProps {
  src: string
  volverHref: string
  idioma: Idioma
  titulo: string
}

// Pantalla completa con una barra fija que deja claro que es una referencia, no el sitio final
export const VisorMockup = ({ src, volverHref, idioma, titulo }: VisorMockupProps) => {
  const t = TEXTOS_PROPUESTA[idioma]
  const [celular, setCelular] = useState(false)

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-100">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-dark-text px-4 py-3 text-white sm:px-6">
        <Link href={volverHref} className="shrink-0 text-sm text-white/70 transition-colors hover:text-white">
          ← {t.volverPropuesta}
        </Link>
        <span className="shrink-0 rounded-full bg-brand-blue px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-wider text-white">
          {t.mockupEtiqueta}
        </span>
        <p className="hidden min-w-0 flex-1 text-xs text-white/70 md:block">{t.mockupExplicacion}</p>
        <span className="flex-1 md:hidden" aria-hidden />
        <div role="group" aria-label={t.mockupEtiqueta} className="hidden shrink-0 rounded-full bg-white/10 p-0.5 text-xs sm:flex">
          {[
            { valor: false, etiqueta: t.escritorio },
            { valor: true, etiqueta: t.celular },
          ].map((opcion) => (
            <button
              key={opcion.etiqueta}
              type="button"
              aria-pressed={celular === opcion.valor}
              onClick={() => setCelular(opcion.valor)}
              className={`rounded-full px-3 py-1 font-medium transition-colors ${
                celular === opcion.valor ? 'bg-white text-dark-text' : 'text-white/70 hover:text-white'
              }`}
            >
              {opcion.etiqueta}
            </button>
          ))}
        </div>
        {/* En pantallas chicas el aviso va en su propia línea */}
        <p className="w-full text-xs text-white/70 md:hidden">{t.mockupAviso}</p>
      </header>

      <div className={`flex min-h-0 flex-1 justify-center ${celular ? 'overflow-auto py-6' : ''}`}>
        <iframe
          src={src}
          title={`${t.mockupEtiqueta}: ${titulo}`}
          sandbox={PERMISOS_SANDBOX.join(' ')}
          referrerPolicy="no-referrer"
          style={celular ? { width: ANCHO_CELULAR } : undefined}
          className={`bg-white ${celular ? 'h-[844px] max-h-full shrink-0 rounded-[2rem] border-[10px] border-dark-text shadow-xl' : 'h-full w-full'}`}
        />
      </div>
    </div>
  )
}
