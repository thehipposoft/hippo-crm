// Conector de Claude: metadatos OAuth (RFC 9728 y RFC 8414) y helpers compartidos.
// El estado (clientes, códigos, tokens) vive en WordPress (plugin, includes/mcp.php).

export const RUTA_MCP = '/api/mcp'
export const SCOPE = 'propuestas'

// URL pública del CRM. CRM_URL fija el valor en producción (Claude compara `resource` con la URL exacta).
export const origenCrm = (request: Request): string =>
  (process.env.CRM_URL ?? new URL(request.url).origin).replace(/\/+$/, '')

export const metadatosRecurso = (origen: string) => ({
  resource: `${origen}${RUTA_MCP}`,
  authorization_servers: [origen],
  scopes_supported: [SCOPE],
  bearer_methods_supported: ['header'],
  resource_name: 'Hippo CRM',
})

export const metadatosServidor = (origen: string) => ({
  issuer: origen,
  authorization_endpoint: `${origen}/oauth/autorizar`,
  token_endpoint: `${origen}/api/oauth/token`,
  registration_endpoint: `${origen}/api/oauth/registro`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  scopes_supported: [SCOPE, 'offline_access'],
})

// Lo que Claude lee para descubrir dónde iniciar sesión
export const cabeceraNoAutorizado = (origen: string): string =>
  `Bearer resource_metadata="${origen}/.well-known/oauth-protected-resource${RUTA_MCP}", scope="${SCOPE}"`

export const SIN_CACHE = { 'Cache-Control': 'no-store' } as const

// Parámetros que manda Claude a /oauth/autorizar
export type PedidoAutorizacion = {
  clientId: string
  redirectUri: string
  state: string | null
  codeChallenge: string
  codeChallengeMethod: string
}

const PATRON_CLIENT_ID = /^[a-z0-9_]{1,64}$/
const PATRON_CHALLENGE = /^[A-Za-z0-9_-]{43,128}$/

type Parametros = Record<string, string | string[] | undefined>

const primero = (valor: string | string[] | undefined): string | null =>
  (Array.isArray(valor) ? valor[0] : valor) ?? null

// Valida la forma del pedido. Que el cliente y el destino existan lo valida WordPress.
export const leerPedidoAutorizacion = (
  params: Parametros
): { ok: true; pedido: PedidoAutorizacion } | { ok: false; error: string } => {
  const clientId = primero(params.client_id)
  const redirectUri = primero(params.redirect_uri)
  if (!clientId || !PATRON_CLIENT_ID.test(clientId) || !redirectUri) {
    return { ok: false, error: 'El pedido no identifica a la app que quiere conectarse.' }
  }
  if (primero(params.response_type) !== 'code') return { ok: false, error: 'Tipo de respuesta no soportado.' }
  const codeChallenge = primero(params.code_challenge)
  const codeChallengeMethod = primero(params.code_challenge_method)
  if (codeChallengeMethod !== 'S256' || !codeChallenge || !PATRON_CHALLENGE.test(codeChallenge)) {
    return { ok: false, error: 'Falta la verificación PKCE (S256).' }
  }
  return { ok: true, pedido: { clientId, redirectUri, state: primero(params.state), codeChallenge, codeChallengeMethod } }
}

// URL de vuelta a Claude con el código (o el error) y el state
export const urlDeVuelta = (redirectUri: string, valores: Record<string, string | null>): string => {
  const url = new URL(redirectUri)
  for (const [clave, valor] of Object.entries(valores)) {
    if (valor !== null) url.searchParams.set(clave, valor)
  }
  return url.toString()
}

// Solo rutas internas (evita redirecciones a otros sitios después del login)
export const rutaDeVueltaSegura = (valor: string | null | undefined): string | null =>
  valor && valor.startsWith('/') && !valor.startsWith('//') && !valor.startsWith('/\\') ? valor : null
