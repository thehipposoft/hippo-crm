import { redirect } from 'next/navigation'
import { getNombreCompletoUsuario, getToken } from '@/lib/auth'
import { leerPedidoAutorizacion } from '@/lib/mcp/oauth'
import { wpPublico } from '@/lib/wp'
import { cancelarAcceso, permitirAcceso } from './actions'
import { ErrorAutorizacion, Tarjeta } from './Tarjeta'

// Pantalla de consentimiento del conector: Claude manda acá al usuario para que autorice el acceso.

const PERMISOS = [
  'Ver clientes, plantillas y cuentas bancarias',
  'Ver propuestas y cotizaciones',
  'Crear y editar borradores de propuestas',
]

const NO_PUEDE = 'No puede enviar propuestas, cambiar su estado ni ver pagos, proyectos o costos.'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

export default async function AutorizarPage({ searchParams }: Props) {
  const params = await searchParams
  const lectura = leerPedidoAutorizacion(params)
  if (!lectura.ok) return <ErrorAutorizacion mensaje={lectura.error} />
  const { pedido } = lectura

  const esta = `/oauth/autorizar?${new URLSearchParams(
    Object.entries(params).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : []))
  ).toString()}`
  const token = await getToken()
  if (!token) redirect(`/login?volver=${encodeURIComponent(esta)}`)

  const { status, datos } = await wpPublico<{ nombre: string }>(
    `/mcp/clientes/${pedido.clientId}?redirect_uri=${encodeURIComponent(pedido.redirectUri)}`,
    { token }
  )

  if (status === 401 || status === 403) {
    return (
      <Tarjeta titulo="Tu sesión del CRM venció">
        <p>Iniciá sesión de nuevo para conectar Claude.</p>
        <form action="/api/logout" method="post" className="mt-5">
          <input type="hidden" name="volver" value={esta} />
          <button className="w-full rounded-lg bg-dark-text px-4 py-2.5 text-sm font-medium text-white transition hover:bg-dark-text/85">
            Iniciar sesión
          </button>
        </form>
      </Tarjeta>
    )
  }
  // Nunca se redirige a un destino que la app no registró
  if (status !== 200 || !datos) return <ErrorAutorizacion mensaje="La app que pide acceso no está registrada o el destino no coincide." />

  const usuario = await getNombreCompletoUsuario()
  const destino = new URL(pedido.redirectUri).hostname

  return (
    <Tarjeta titulo={`${datos.nombre} quiere conectarse a Hippo CRM`}>
      {usuario && (
        <p>
          Con tu cuenta: <span className="font-medium text-dark-text">{usuario}</span>
        </p>
      )}
      <p className="mt-4 font-medium text-dark-text">Va a poder:</p>
      <ul className="mt-2 space-y-1.5">
        {PERMISOS.map((permiso) => (
          <li key={permiso} className="flex gap-2">
            <span aria-hidden className="text-brand-blue">✓</span>
            {permiso}
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-dark-text/50">{NO_PUEDE}</p>
      <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-xs">
        Al permitir, vas a volver a <span className="font-mono font-medium text-dark-text">{destino}</span>
      </p>

      <form className="mt-6 flex gap-3">
        <input type="hidden" name="client_id" value={pedido.clientId} />
        <input type="hidden" name="redirect_uri" value={pedido.redirectUri} />
        <input type="hidden" name="state" value={pedido.state ?? ''} />
        <input type="hidden" name="code_challenge" value={pedido.codeChallenge} />
        <input type="hidden" name="code_challenge_method" value={pedido.codeChallengeMethod} />
        <button
          formAction={cancelarAcceso}
          className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-dark-text/70 transition hover:bg-slate-50"
        >
          Cancelar
        </button>
        <button
          formAction={permitirAcceso}
          className="flex-1 rounded-lg bg-dark-text px-4 py-2.5 text-sm font-medium text-white transition hover:bg-dark-text/85"
        >
          Permitir
        </button>
      </form>
    </Tarjeta>
  )
}
