import { headers } from 'next/headers'
import { BotonEliminar } from '@/components/costos/BotonEliminar'
import { CopiarTexto } from '@/components/propuestas/CopiarTexto'
import { SubnavPropuestas } from '@/components/propuestas/SubnavPropuestas'
import { formatFecha } from '@/lib/format'
import { RUTA_MCP } from '@/lib/mcp/oauth'
import { wpGetOpcional } from '@/lib/wp'
import { revocarConexion } from './actions'

type Conexion = { id: number; cliente: string; creada: string; ultimoUso: string | null }

const PASOS = [
  'En Claude, abrí Configuración → Conectores y elegí "Agregar conector personalizado".',
  'Poné un nombre (ej. "Hippo CRM") y pegá la URL de arriba.',
  'Tocá "Conectar": se abre esta app para que inicies sesión y permitas el acceso.',
  'En cada proyecto o chat de Claude, activá el conector desde el menú de herramientas.',
]

const origen = async (): Promise<string> => {
  if (process.env.CRM_URL) return process.env.CRM_URL.replace(/\/+$/, '')
  const h = await headers()
  return `${h.get('x-forwarded-proto') ?? 'https'}://${h.get('host')}`
}

export default async function ConectorPage() {
  const [conexiones, base] = await Promise.all([wpGetOpcional<Conexion[]>('/mcp/conexiones', []), origen()])

  return (
    <div className="px-4 py-8 sm:px-8">
      <div className="mb-7">
        <h1 className="text-xl font-semibold text-dark-text">Propuestas</h1>
        <p className="mt-0.5 text-sm text-dark-text/50">Armá borradores desde tus proyectos de Claude</p>
      </div>
      <SubnavPropuestas activa="/propuestas/conector" />

      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-medium text-dark-text">Conectar Claude</h2>
          <p className="mt-1 text-sm text-dark-text/60">URL del conector:</p>
          <div className="mt-2">
            <CopiarTexto texto={`${base}${RUTA_MCP}`} />
          </div>
          <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-sm text-dark-text/70">
            {PASOS.map((paso) => (
              <li key={paso}>{paso}</li>
            ))}
          </ol>
          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs text-dark-text/60">
            Claude puede ver clientes, plantillas, cuentas y propuestas, y crear o editar borradores. Nunca envía nada al
            cliente: lo revisás y lo enviás desde acá.
          </p>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-medium text-dark-text">Conexiones activas</h2>
          {conexiones.length === 0 ? (
            <p className="mt-3 text-sm text-dark-text/50">Todavía no conectaste Claude.</p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {conexiones.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-dark-text">{c.cliente}</p>
                    <p className="text-xs text-dark-text/50">
                      Conectado el {formatFecha(c.creada)} · Último uso: {c.ultimoUso ? formatFecha(c.ultimoUso) : '—'}
                    </p>
                  </div>
                  <BotonEliminar
                    compacto
                    texto="Desconectar"
                    accion={revocarConexion.bind(null, c.id)}
                    titulo="¿Desconectar Claude?"
                    mensaje="Claude deja de tener acceso al CRM. Para volver a usarlo, conectalo de nuevo desde Claude."
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
