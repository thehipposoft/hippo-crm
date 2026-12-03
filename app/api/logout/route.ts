import { NextResponse } from 'next/server'
import { TOKEN_COOKIE, USER_NAME_COOKIE } from '@/lib/cookies'
import { rutaDeVueltaSegura } from '@/lib/mcp/oauth'

export const POST = async (request: Request) => {
  // Opcional: a dónde volver después de iniciar sesión (ej. la autorización del conector de Claude)
  const datos = await request.formData().catch(() => null)
  const volverCampo = datos?.get('volver')
  const volver = rutaDeVueltaSegura(typeof volverCampo === 'string' ? volverCampo : null)
  const login = new URL('/login', request.url)
  if (volver) login.searchParams.set('volver', volver)

  const response = NextResponse.redirect(login, 303)
  response.cookies.delete(TOKEN_COOKIE)
  response.cookies.delete(USER_NAME_COOKIE)
  return response
}
