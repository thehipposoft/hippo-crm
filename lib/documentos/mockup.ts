// Mockup en HTML de una propuesta (referencia visual para el cliente).
//
// El HTML lo sube el equipo y puede traer scripts: se sirve con CSP "sandbox" sin allow-same-origin,
// así corre en un origen opaco y no puede leer cookies ni hablar con el CRM como si fuera la página.

export const PERMISOS_SANDBOX = ['allow-scripts', 'allow-popups', 'allow-popups-to-escape-sandbox', 'allow-forms', 'allow-modals'] as const

export const CABECERAS_MOCKUP: Record<string, string> = {
  'Content-Type': 'text/html; charset=utf-8',
  'Content-Security-Policy': `sandbox ${PERMISOS_SANDBOX.join(' ')}`,
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'no-referrer',
  'Cache-Control': 'private, no-store',
}

export const respuestaMockup = (html: string | null): Response =>
  html === null
    ? new Response('Mockup no encontrado', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } })
    : new Response(html, { headers: CABECERAS_MOCKUP })

// Límite del plugin (WordPress lo vuelve a controlar)
export const MOCKUP_MAX_MB = 5
export const MOCKUP_EXTENSIONES = ['html', 'htm']

export const problemaMockup = (archivo: { name: string; size: number }): string | null => {
  const extension = archivo.name.split('.').pop()?.toLowerCase() ?? ''
  if (!MOCKUP_EXTENSIONES.includes(extension)) return 'El mockup tiene que ser un archivo .html.'
  if (archivo.size > MOCKUP_MAX_MB * 1024 * 1024) return `El mockup supera los ${MOCKUP_MAX_MB} MB.`
  return null
}
