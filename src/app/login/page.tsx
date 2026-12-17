'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  Clock,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { MidyxLogo } from '@/components/brand/MidyxLogo'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [inactivityNotice, setInactivityNotice] = useState(false)

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search)
      if (params.get('reason') === 'inactivity') {
        setInactivityNotice(true)
      }
    } catch {
      // Ignora indisponibilidade de window
    }
  }, [])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setErrorMessage(null)
    setInactivityNotice(false)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) {
      setErrorMessage(
        'E-mail ou senha inválidos. Verifique suas credenciais e tente novamente.'
      )
      setLoading(false)
      return
    }

    try {
      window.localStorage.setItem('midyx-last-activity', String(Date.now()))
    } catch {
      // Ignora indisponibilidade de localStorage
    }

    router.push('/')
    router.refresh()
  }

  return (
    <div className="min-h-screen w-full bg-[#0B0A10] relative flex items-center justify-center p-6 overflow-hidden">
      {/* Ondas e iluminação radial roxa de fundo */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-[#7C3AED]/15 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-[#6366F1]/15 blur-[130px]" />

      <div className="relative z-10 w-full max-w-[420px] bg-[#13121D]/95 border border-[#1E1C2E] rounded-2xl p-8 shadow-2xl shadow-black/60 backdrop-blur-xl">
        {/* Marca MIDYX */}
        <div className="flex flex-col items-center text-center mb-8">
          <MidyxLogo showSubtitle size="lg" />
          <div className="mt-6">
            <h1 className="text-xl font-semibold text-white">
              Bem-vindo de volta!
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Acesse sua conta para continuar •{' '}
              <span className="text-slate-300 font-medium">FILTRAMAX</span>
            </p>
          </div>
        </div>

        {/* Aviso de sessão encerrada por inatividade */}
        {inactivityNotice && !errorMessage && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-amber-800 dark:text-amber-300">
            <Clock className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0 mt-0.5" />
            <span>
              Sua sessão foi encerrada após 30 minutos de inatividade por
              segurança. Faça login novamente para continuar.
            </span>
          </div>
        )}

        {/* Alerta de erro */}
        {errorMessage && (
          <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-red-500/10 border border-red-500/30 p-3.5 text-xs text-red-700 dark:text-red-300">
            <AlertCircle className="w-4 h-4 text-red-500 dark:text-red-400 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Formulário */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              E-mail corporativo
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="nome@filtramax.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED] transition"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED] focus:ring-1 focus:ring-[#7C3AED] transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white transition cursor-pointer"
                tabIndex={-1}
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 mt-2 rounded-xl bg-gradient-to-r from-[#6366F1] to-[#7C3AED] hover:from-[#5558E6] hover:to-[#6D28D9] text-white font-medium text-sm shadow-lg shadow-[#7C3AED]/25 flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Entrando...
              </>
            ) : (
              'Entrar'
            )}
          </button>
        </form>

        <div className="mt-8 pt-5 border-t border-[#1E1C2E] flex items-center justify-between text-[11px] text-[#94A3B8]">
          <span>MIDYX • Gestão Inteligente</span>
          <span>v1.0 Desktop</span>
        </div>
      </div>
    </div>
  )
}
