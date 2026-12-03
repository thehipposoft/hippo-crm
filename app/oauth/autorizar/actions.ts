'use server'

import { redirect } from 'next/navigation'
import { getToken } from '@/lib/auth'
import { leerPedidoAutorizacion, urlDeVuelta } from '@/lib/mcp/oauth'
import { wpPublico } from '@/lib/wp'

// Los datos vuelven a validarse en WordPress: el form se puede manipular

const leerForm = (formData: FormData) => {
  const campo = (clave: string) => {
    const valor = formData.get(clave)
    return typeof valor === 'string' && valor !== '' ? valor : undefined
  }
  return leerPedidoAutorizacion({
    response_type: 'code',
    client_id: campo('client_id'),
    redirect_uri: campo('redirect_uri'),
    state: campo('state'),
    code_challenge: campo('code_challenge'),
    code_challenge_method: campo('code_challenge_method'),
  })
}

export async function permitirAcceso(formData: FormData): Promise<void> {
  const lectura = leerForm(formData)
  const token = await getToken()
  if (!lectura.ok || !token) redirect('/login')
  const { pedido } = lectura

  const { status, datos } = await wpPublico<{ code?: string }>('/mcp/autorizar', {
    method: 'POST',
    token,
    body: {
      client_id: pedido.clientId,
      redirect_uri: pedido.redirectUri,
      code_challenge: pedido.codeChallenge,
      code_challenge_method: pedido.codeChallengeMethod,
    },
  })
  if (status !== 200 || !datos?.code) redirect('/oauth/autorizar/error')
  redirect(urlDeVuelta(pedido.redirectUri, { code: datos.code, state: pedido.state }))
}

export async function cancelarAcceso(formData: FormData): Promise<void> {
  const lectura = leerForm(formData)
  const token = await getToken()
  if (!lectura.ok || !token) redirect('/')
  const { pedido } = lectura

  // Solo se vuelve a un destino registrado por esa app
  const { status } = await wpPublico(
    `/mcp/clientes/${pedido.clientId}?redirect_uri=${encodeURIComponent(pedido.redirectUri)}`,
    { token }
  )
  if (status !== 200) redirect('/')
  redirect(urlDeVuelta(pedido.redirectUri, { error: 'access_denied', state: pedido.state }))
}
