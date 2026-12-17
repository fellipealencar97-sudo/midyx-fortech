import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'MIDYX — Gestão Inteligente | FILTRAMAX',
  description: 'CRM Comercial e Gestão de Vendas — FILTRAMAX Filtros Industriais & Cabines de Pintura',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body
        className={`${inter.variable} font-sans bg-[#0B0A10] text-[#F8FAFC] antialiased selection:bg-[#7C3AED]/30 selection:text-white`}
      >
        {children}
      </body>
    </html>
  )
}