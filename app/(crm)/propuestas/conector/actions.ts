'use server'

import { revalidatePath } from 'next/cache'
import { enviarAWp } from '@/lib/acciones'

export async function revocarConexion(id: number): Promise<{ error: string | null }> {
  const error = await enviarAWp(`/mcp/conexiones/${id}`, 'DELETE', undefined, 'No se pudo desconectar.')
  if (error) return { error: error.error }
  revalidatePath('/propuestas/conector')
  return { error: null }
}
