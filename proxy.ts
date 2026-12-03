import { NextResponse, type NextRequest } from 'next/server'
import { TOKEN_COOKIE } from './lib/cookies'
import { rutaDeVueltaSegura } from './lib/mcp/oauth'

// Ojo: '/propuesta/' (link del cliente) no es '/propuestas' (CRM)
// '/portal' es el portal de clientes (tiene su propia sesión)
// '/.well-known/' son los metadatos OAuth del conector de Claude
const RUTAS_PUBLICAS = ['/estado/', '/propuesta/', '/portal', '/.well-known/']

// Después del login se vuelve a estas rutas (la autorización del conector de Claude)
const VUELVEN_DESPUES_DEL_LOGIN = ['/oauth/']

// Chequeo optimista de sesión: solo mira si existe la cookie. WordPress valida el token.
export const proxy = (request: NextRequest) => {
  // Links públicos del estado de cuenta: los ve el cliente, sin sesión
  if (RUTAS_PUBLICAS.some((ruta) => request.nextUrl.pathname.startsWith(ruta))) {
    return NextResponse.next()
  }

  const token = request.cookies.get(TOKEN_COOKIE)
  const isLoginPage = request.nextUrl.pathname.startsWith('/login')

  if (!token && !isLoginPage) {
    const { pathname, search } = request.nextUrl
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    if (VUELVEN_DESPUES_DEL_LOGIN.some((ruta) => pathname.startsWith(ruta))) url.searchParams.set('volver', pathname + search)
    return NextResponse.redirect(url)
  }

  if (token && isLoginPage) {
    const volver = rutaDeVueltaSegura(request.nextUrl.searchParams.get('volver'))
    return NextResponse.redirect(new URL(volver ?? '/proyectos', request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

