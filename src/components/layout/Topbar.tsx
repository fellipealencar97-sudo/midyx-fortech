'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Search,
  Bell,
  Calendar,
  Sun,
  Moon,
  Building2,
  FileText,
  X,
  Loader2,
  Menu,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils/format'
import Link from 'next/link'
import type { UserProfile } from '@/types/database'

interface TopbarProps {
  unreadNotificationsCount?: number
  profile: UserProfile
  onOpenSidebar: () => void
}

interface GlobalClientHit {
  id: string
  company_name: string
  cnpj: string | null
  city: string | null
  state: string | null
}

interface GlobalQuoteHit {
  id: string
  quote_number: number
  total_amount: number
  status: string
  client_name: string
}

export function Topbar({ unreadNotificationsCount = 0, profile, onOpenSidebar }: TopbarProps) {
  const router = useRouter()
  const [searchQuery, setSearchQuery] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const [searching, setSearching] = useState(false)
  const [clientHits, setClientHits] = useState<GlobalClientHit[]>([])
  const [quoteHits, setQuoteHits] = useState<GlobalQuoteHit[]>([])
  const searchBoxRef = useRef<HTMLDivElement>(null)

  const [formattedDate, setFormattedDate] = useState<string>('')
  const [theme, setTheme] = useState<'dark' | 'light'>('dark')
  const initials = profile.full_name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

  useEffect(() => {
    const nowFormatted = new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date())

    setFormattedDate(nowFormatted.charAt(0).toUpperCase() + nowFormatted.slice(1))

    const savedTheme = localStorage.getItem('midyx-theme') as 'dark' | 'light' | null
    if (savedTheme === 'light') {
      setTheme('light')
      document.documentElement.classList.remove('dark')
      document.documentElement.classList.add('light')
    }
  }, [])

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Busca em tempo real (Clientes + Propostas)
  useEffect(() => {
    const term = searchQuery.trim()
    if (!term) {
      setClientHits([])
      setQuoteHits([])
      setIsDropdownOpen(false)
      return
    }

    setIsDropdownOpen(true)
    const timer = setTimeout(async () => {
      setSearching(true)
      const supabase = createClient()
      const numericTerm = term.replace(/\D/g, '')

      const clientsPromise = supabase
        .from('clients')
        .select('id, company_name, cnpj, city, state')
        .or(`company_name.ilike.%${term}%,cnpj.ilike.%${term}%`)
        .limit(5)

      let quotesQuery = supabase
        .from('quotes')
        .select('id, quote_number, total_amount, status, clients(company_name)')
        .order('created_at', { ascending: false })
        .limit(25)

      if (numericTerm && numericTerm === term.replace(/[#orcORC-]/g, '').trim()) {
        quotesQuery = supabase
          .from('quotes')
          .select('id, quote_number, total_amount, status, clients(company_name)')
          .eq('quote_number', Number(numericTerm))
          .limit(5)
      }

      const [{ data: cData }, { data: qData }] = await Promise.all([
        clientsPromise,
        quotesQuery,
      ])

      setClientHits((cData ?? []) as GlobalClientHit[])

      const lowerTerm = term.toLowerCase()
      const mappedQuotes: GlobalQuoteHit[] = (qData ?? [])
        .map((q: any) => {
          const clientObj = Array.isArray(q.clients) ? q.clients[0] : q.clients
          return {
            id: q.id,
            quote_number: q.quote_number,
            total_amount: Number(q.total_amount) || 0,
            status: q.status,
            client_name: clientObj?.company_name ?? 'Cliente',
          }
        })
        .filter((q) => {
          const code = `#orc-${String(q.quote_number).padStart(4, '0')}`
          return (
            code.includes(lowerTerm) ||
            String(q.quote_number).includes(lowerTerm) ||
            q.client_name.toLowerCase().includes(lowerTerm)
          )
        })
        .slice(0, 5)

      setQuoteHits(mappedQuotes)
      setSearching(false)
    }, 220)

    return () => clearTimeout(timer)
  }, [searchQuery])

  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    setTheme(nextTheme)
    localStorage.setItem('midyx-theme', nextTheme)

    if (nextTheme === 'light') {
      document.documentElement.classList.remove('dark')
      document.documentElement.classList.add('light')
    } else {
      document.documentElement.classList.remove('light')
      document.documentElement.classList.add('dark')
    }
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!searchQuery.trim()) return
    setIsDropdownOpen(false)
    router.push(`/clientes?q=${encodeURIComponent(searchQuery.trim())}`)
  }

  function handleNavigateHit(href: string) {
    setIsDropdownOpen(false)
    setSearchQuery('')
    router.push(href)
  }

  return (
    <header className="sticky top-0 z-20 h-20 bg-slate-50 dark:bg-[#0B0A10]/85 backdrop-blur-md border-b border-[#1E1C2E] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-6">
      <button type="button" onClick={onOpenSidebar} aria-label="Abrir menu" className="shrink-0 p-2 rounded-lg text-[#94A3B8] hover:bg-[#1A1829] lg:hidden"><Menu className="w-5 h-5" /></button>
      {/* Busca Global com Sugestões em Tempo Real */}
      <div ref={searchBoxRef} className="w-full max-w-md relative">
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => {
              if (searchQuery.trim().length > 0) setIsDropdownOpen(true)
            }}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar clientes, CNPJ, propostas..."
            className="w-full h-10 pl-11 pr-9 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-sm text-white placeholder:text-[#94A3B8] focus:outline-none focus:border-[#7C3AED] transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setIsDropdownOpen(false)
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Dropdown de Sugestões */}
        {isDropdownOpen && searchQuery.trim().length > 0 && (
          <div className="absolute z-40 left-0 right-0 mt-2 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl overflow-hidden max-h-96 overflow-y-auto">
            {searching ? (
              <div className="px-4 py-4 flex items-center gap-2 text-xs text-[#94A3B8]">
                <Loader2 className="w-4 h-4 animate-spin text-[#A855F7]" />
                <span>Buscando no sistema...</span>
              </div>
            ) : clientHits.length === 0 && quoteHits.length === 0 ? (
              <div className="px-4 py-4 text-xs text-[#94A3B8]">
                Nenhum cliente ou proposta encontrado para &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              <div className="divide-y divide-[#1E1C2E]">
                {clientHits.length > 0 && (
                  <div className="py-1.5">
                    <p className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Clientes
                    </p>
                    {clientHits.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleNavigateHit(`/clientes/${c.id}`)}
                        className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-[#1A1829] flex items-center gap-3 transition cursor-pointer"
                      >
                        <Building2 className="w-4 h-4 text-[#A855F7] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white truncate">
                            {c.company_name}
                          </p>
                          <p className="text-[11px] text-[#94A3B8] truncate">
                            {[c.cnpj, c.city ? `${c.city}/${c.state ?? ''}` : null]
                              .filter(Boolean)
                              .join(' • ') || 'Cliente cadastrado'}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {quoteHits.length > 0 && (
                  <div className="py-1.5">
                    <p className="px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                      Propostas Comerciais
                    </p>
                    {quoteHits.map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleNavigateHit(`/propostas/${q.id}`)}
                        className="w-full text-left px-4 py-2 hover:bg-slate-100 dark:hover:bg-[#1A1829] flex items-center justify-between gap-3 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-white truncate">
                              #ORC-{String(q.quote_number).padStart(4, '0')} —{' '}
                              {q.client_name}
                            </p>
                            <p className="text-[11px] text-[#94A3B8] capitalize">
                              Status: {q.status}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-emerald-400 shrink-0">
                          {formatCurrency(q.total_amount)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Direita: Data + Alternador de Tema + Sino de Notificações */}
      <div className="flex items-center gap-3.5 shrink-0">
        <Link href="/configuracoes?tab=perfil" title="Editar Perfil" className="flex items-center gap-2 rounded-xl border border-[#1E1C2E] bg-white dark:bg-[#13121D] px-2 py-1.5 hover:border-[#7C3AED]/50">
          <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#6366F1] overflow-hidden flex items-center justify-center text-xs font-bold text-white">{profile.avatar_url ? <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" /> : initials}</span>
          <span className="hidden xl:block text-xs text-white">Editar Perfil</span>
        </Link>
        <div className="hidden lg:flex items-center gap-2 text-xs text-[#94A3B8] bg-white dark:bg-[#13121D] border border-[#1E1C2E] px-3.5 py-2 rounded-xl min-w-[230px] h-10">
          <Calendar className="w-3.5 h-3.5 text-[#7C3AED] shrink-0" />
          <span>{formattedDate || 'Carregando data...'}</span>
        </div>

        {/* Botão Modo Claro / Escuro */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Ativar Modo Claro' : 'Ativar Modo Escuro'}
          className="w-10 h-10 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white transition cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="w-[18px] h-[18px] text-amber-400" />
          ) : (
            <Moon className="w-[18px] h-[18px] text-[#7C3AED]" />
          )}
        </button>

        {/* Notificações */}
        <button
          type="button"
          title="Notificações e alertas"
          className="relative w-10 h-10 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 flex items-center justify-center text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white transition cursor-pointer"
        >
          <Bell className="w-[18px] h-[18px]" />
          {unreadNotificationsCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center">
              {unreadNotificationsCount > 9 ? '9+' : unreadNotificationsCount}
            </span>
          )}
        </button>
      </div>
    </header>
  )
}
