import type { Metadata } from 'next'

// Pantallas del conector de Claude: sin la sidebar del CRM, fuera de buscadores
export const metadata: Metadata = {
  title: 'Conectar Claude · Hippo CRM',
  robots: { index: false, follow: false },
}

export default function OauthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-brand-white px-4 py-10 text-dark-text">
      <div className="w-full max-w-md">{children}</div>
    </main>
  )
}
