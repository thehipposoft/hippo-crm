'use client'

import { useState } from 'react'

const MS_COPIADO = 2000

export const CopiarTexto = ({ texto }: { texto: string }) => {
  const [copiado, setCopiado] = useState(false)
  const copiar = async () => {
    await navigator.clipboard.writeText(texto)
    setCopiado(true)
    setTimeout(() => setCopiado(false), MS_COPIADO)
  }
  return (
    <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-3 pr-1.5">
      <code className="flex-1 truncate font-mono text-sm text-dark-text">{texto}</code>
      <button
        type="button"
        onClick={copiar}
        className="rounded-md bg-white px-3 py-1 text-xs font-medium text-dark-text shadow-sm ring-1 ring-slate-200 transition-colors hover:bg-brand-blue/10"
      >
        {copiado ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  )
}
