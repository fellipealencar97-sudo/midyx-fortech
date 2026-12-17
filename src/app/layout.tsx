import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { ServiceWorkerRegister } from '@/components/pwa/ServiceWorkerRegister'
import { SplashScreen } from '@/components/pwa/SplashScreen'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'MIDYX — Gestão Inteligente | FILTRAMAX',
  description: 'CRM Comercial e Gestão de Vendas — FILTRAMAX Filtros Industriais & Cabines de Pintura',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'MIDYX',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F4F6FB' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0A10' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "if (localStorage.getItem('midyx-theme') === 'light') { document.documentElement.classList.remove('dark'); document.documentElement.classList.add('light'); }",
          }}
        />
      </head>
      <body
        className={`${inter.variable} font-sans bg-[#F4F6FB] text-[#0F172A] dark:bg-[#0B0A10] dark:text-[#F8FAFC] antialiased selection:bg-[#7C3AED]/30 selection:text-white`}
      >
        <SplashScreen />
        <ServiceWorkerRegister />
        {children}
      </body>
    </html>
  )
}
