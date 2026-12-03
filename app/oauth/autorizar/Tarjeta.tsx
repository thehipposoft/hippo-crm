import Image from 'next/image'

// Logo del manual de marca (proporción 1350 × 338)
const LOGO_ANCHO = 120
const LOGO_ALTO = 30

export const Tarjeta = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
    <Image src="/hippo-logo.svg" alt="Hippo" width={LOGO_ANCHO} height={LOGO_ALTO} priority />
    <h1 className="mt-6 text-lg font-semibold">{titulo}</h1>
    <div className="mt-3 text-sm text-dark-text/70">{children}</div>
  </div>
)

export const ErrorAutorizacion = ({ mensaje }: { mensaje: string }) => (
  <Tarjeta titulo="No se pudo conectar">
    <p>{mensaje}</p>
    <p className="mt-3">Volvé a Claude y probá conectar el CRM de nuevo.</p>
  </Tarjeta>
)
