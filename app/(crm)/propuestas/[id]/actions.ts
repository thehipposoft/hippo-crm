'use server'

import { revalidatePath } from 'next/cache'
import { unstable_rethrow } from 'next/navigation'
import { enviarAWp } from '@/lib/acciones'
import { getToken } from '@/lib/auth'
import { wpFetch } from '@/lib/wp'

const refrescar = (id: number) => {
  revalidatePath(`/propuestas/${id}`)
  revalidatePath(`/documentos/propuesta/${id}`)
}

// El HTML va directo del navegador a WordPress (como los archivos de proyectos): acá solo el permiso
export async function pedirSubidaMockup(id: number): Promise<{ url: string; maxMb: number; error: null } | { error: string }> {
  try {
    const { url, maxMb } = await wpFetch<{ url: string; maxMb: number }>(`/propuestas/${id}/mockup/ticket`, await getToken(), { method: 'POST' })
    return { url, maxMb, error: null }
  } catch (error) {
    unstable_rethrow(error)
    return { error: 'No se pudo preparar la subida. Intentá de nuevo.' }
  }
}

export async function mockupSubido(id: number): Promise<void> {
  refrescar(id)
}

export async function quitarMockup(id: number, archivoId: number): Promise<{ error: string | null }> {
  const error = await enviarAWp(`/archivos/${archivoId}`, 'DELETE', undefined, 'No se pudo quitar el mockup.')
  if (error) return { error: error.error }
  refrescar(id)
  return { error: null }
}
