'use client'

import Link from 'next/link'
import { useRef, useState, useTransition, type DragEvent } from 'react'
import { useRouter } from 'next/navigation'
import { mockupSubido, pedirSubidaMockup, quitarMockup } from '@/app/(crm)/propuestas/[id]/actions'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { MOCKUP_MAX_MB, problemaMockup } from '@/lib/documentos/mockup'
import { fechaEnZona } from '@/lib/fechas'
import { formatFechaCorta, formatTamano } from '@/lib/format'
import type { MockupRow } from '@/lib/types'

interface MockupPropuestaProps {
  propuestaId: number
  mockup: MockupRow | null
}

// Se manda comprimido con gzip, como "mockup.bin" y con el nombre real (sin extensión) en otro campo:
// el firewall del hosting corta con 403 (y sin CORS) los formularios con HTML o archivos .html.
// WordPress lo descomprime y lo valida.
const comprimir = async (archivo: File): Promise<Blob> => {
  const flujo = archivo.stream().pipeThrough(new CompressionStream('gzip'))
  return new Blob([await new Response(flujo).arrayBuffer()], { type: 'application/octet-stream' })
}

// Subida "simple" (fetch con FormData, sin headers propios): así no hay preflight OPTIONS (ver ArchivosProyecto)
const subir = async (url: string, archivo: File): Promise<string | null> => {
  const datos = new FormData()
  datos.append('nombre', archivo.name.replace(/\.html?$/i, ''))
  datos.append('archivo', await comprimir(archivo), 'mockup.bin')
  try {
    const respuesta = await fetch(url, { method: 'POST', body: datos })
    if (respuesta.ok) return null
    const cuerpo = (await respuesta.json().catch(() => null)) as { error?: string } | null
    return cuerpo?.error ?? 'No se pudo subir el mockup.'
  } catch {
    return 'No se pudo conectar con WordPress para subir el mockup (puede que el firewall del hosting lo haya bloqueado). Intentá de nuevo.'
  }
}

// Página HTML de referencia que el cliente abre con "Ver mockup de referencia", al lado de "Empezar a leer"
export const MockupPropuesta = ({ propuestaId, mockup }: MockupPropuestaProps) => {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  const capas = useRef(0)
  const [arrastrando, setArrastrando] = useState(false)
  const [subiendo, setSubiendo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmar, setConfirmar] = useState(false)
  const [pending, startTransition] = useTransition()

  const subirMockup = async (archivo: File | undefined) => {
    if (!archivo || subiendo) return
    setError(null)
    const local = problemaMockup(archivo)
    if (local) return setError(local)
    setSubiendo(archivo.name)
    const permiso = await pedirSubidaMockup(propuestaId)
    const fallo = permiso.error !== null ? permiso.error : await subir(permiso.url, archivo)
    if (input.current) input.current.value = ''
    setSubiendo(null)
    if (fallo) return setError(fallo)
    await mockupSubido(propuestaId)
    router.refresh()
  }

  const alArrastrar = (e: DragEvent<HTMLLabelElement>, entra: boolean) => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    capas.current += entra ? 1 : -1
    setArrastrando(capas.current > 0)
  }
  const alSoltar = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    capas.current = 0
    setArrastrando(false)
    subirMockup(e.dataTransfer.files[0])
  }

  const subido = mockup?.subidoEl ? fechaEnZona(mockup.subidoEl) : null
  const idInput = `mockup-${propuestaId}`

  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <header className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-dark-text">Mockup de referencia</h2>
        <p className="mt-0.5 text-xs text-dark-text/50">
          Un archivo .html que el cliente abre con &ldquo;Ver mockup de referencia&rdquo;, al lado de &ldquo;Empezar a leer&rdquo;. Se
          muestra con un aviso de que es una referencia, no el sitio final.
        </p>
      </header>

      <div className="space-y-3 px-5 py-4">
        {mockup && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-4 py-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-white text-[0.625rem] font-semibold uppercase text-dark-text/60">
                html
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-dark-text">{mockup.nombre}</p>
                <p className="text-xs text-dark-text/50">{[formatTamano(mockup.tamano), subido && formatFechaCorta(subido)].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs">
              <Link href={`/documentos/propuesta/${propuestaId}/mockup`} className="rounded-md px-2 py-1 font-medium text-dark-text/70 hover:bg-brand-blue/10 hover:text-dark-text">
                Ver
              </Link>
              <button type="button" onClick={() => setConfirmar(true)} className="rounded-md px-2 py-1 font-medium text-rose-600 hover:bg-rose-50">
                Quitar
              </button>
            </div>
          </div>
        )}

        <input
          ref={input}
          type="file"
          accept=".html,.htm,text/html"
          disabled={subiendo !== null}
          className="peer sr-only"
          id={idInput}
          onChange={(e) => subirMockup(e.target.files?.[0])}
        />
        <label
          htmlFor={idInput}
          onDragEnter={(e) => alArrastrar(e, true)}
          onDragLeave={(e) => alArrastrar(e, false)}
          onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
          onDrop={alSoltar}
          aria-disabled={subiendo !== null}
          className={`flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 text-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-brand-blue ${
            mockup ? 'py-3' : 'py-7'
          } ${
            arrastrando
              ? 'border-brand-blue bg-brand-blue/10'
              : subiendo
                ? 'pointer-events-none border-slate-200 bg-brand-white'
                : 'cursor-pointer border-slate-200 bg-white hover:border-dark-text/30 hover:bg-brand-white'
          }`}
        >
          {subiendo ? (
            <>
              <p className="text-sm font-medium text-dark-text">Subiendo…</p>
              <p className="max-w-full truncate text-xs text-dark-text/50">{subiendo}</p>
            </>
          ) : (
            <>
              <p className="text-sm text-dark-text/70">
                <span className="font-medium text-dark-text">{mockup ? 'Reemplazar mockup' : 'Arrastrá el .html acá'}</span>
                {mockup ? ' (arrastrá o hacé clic)' : ' o hacé clic para elegirlo'}
              </p>
              <p className="text-xs text-dark-text/40">Un solo archivo HTML, con estilos e imágenes adentro o desde links · Máx. {MOCKUP_MAX_MB} MB</p>
            </>
          )}
        </label>

        {error && !confirmar && (
          <p role="alert" className="text-xs text-rose-600">
            {error}
          </p>
        )}
      </div>

      <ConfirmDialog
        abierto={confirmar}
        titulo="¿Quitar el mockup?"
        mensaje="El cliente deja de ver el botón en la propuesta. Se borra el archivo de WordPress."
        textoConfirmar="Quitar"
        pending={pending}
        error={error}
        onConfirmar={() =>
          mockup &&
          startTransition(async () => {
            const resultado = await quitarMockup(propuestaId, mockup.id)
            if (resultado.error) setError(resultado.error)
            else {
              setConfirmar(false)
              router.refresh()
            }
          })
        }
        onCancelar={() => setConfirmar(false)}
      />
    </section>
  )
}
