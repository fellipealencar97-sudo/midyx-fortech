'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  Plus,
  Search,
  FileText,
  ArrowRight,
  Building2,
  Calendar,
  X,
  Trash2,
  Loader2,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatShortDate } from '@/lib/utils/format'
import {
  QUOTE_STATUS_META,
  type QuoteListItem,
  type QuoteStatus,
} from '@/types/commercial'
import type { UserProfile } from '@/types/database'

interface QuotesBoardProps {
  initialQuotes: QuoteListItem[]
  currentUser: UserProfile
  initialClientId?: string | null
  initialClient?: { id: string; company_name: string } | null
}

export function QuotesBoard({ initialQuotes, currentUser, initialClientId = null, initialClient = null }: QuotesBoardProps) {
  const router = useRouter()
  const isAdmin = currentUser.role === 'admin'
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [quotes, setQuotes] = useState<QuoteListItem[]>(initialQuotes)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('todas')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const searchBoxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setQuotes(initialQuotes)
  }, [initialQuotes])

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

  async function handleDeleteQuote(quote: QuoteListItem) {
    if (!isAdmin) return

    const clientObj = Array.isArray(quote.clients)
      ? quote.clients[0]
      : quote.clients
    const clientName = clientObj?.company_name || 'Cliente'

    const confirmed = window.confirm(
      `Tem certeza que deseja excluir permanentemente a Proposta #${quote.quote_number} (${clientName})? Essa ação não pode ser desfeita.`
    )
    if (!confirmed) return

    setDeletingId(quote.id)
    const supabase = createClient()

    const { error: itemsError } = await supabase
      .from('quote_items')
      .delete()
      .eq('quote_id', quote.id)

    if (itemsError) {
      setDeletingId(null)
      window.alert(`Não foi possível excluir os itens da proposta: ${itemsError.message}`)
      return
    }

    const { error } = await supabase
      .from('quotes')
      .delete()
      .eq('id', quote.id)

    setDeletingId(null)

    if (error) {
      window.alert(
        `Não foi possível excluir a proposta: ${error.message}. Caso ela já tenha sido convertida em venda, exclua ou desvincule o pedido primeiro.`
      )
      return
    }

    setQuotes((prev) => prev.filter((item) => item.id !== quote.id))
    router.refresh()
  }

  const filteredQuotes = useMemo(() => {
    const term = search.trim().toLowerCase()
    const normalizedNum = term.replace(/[#orcORC-]/g, '').trim()

    return quotes.filter((q) => {
      if (initialClientId && q.client_id !== initialClientId) return false
      const matchesStatus =
        statusFilter === 'todas' || q.status === statusFilter
      if (!matchesStatus) return false
      if (!term) return true

      const clientObj = Array.isArray(q.clients) ? q.clients[0] : q.clients
      const formattedCode = `#orc-${String(q.quote_number).padStart(4, '0')}`

      const matchNumber =
        String(q.quote_number).includes(term) ||
        formattedCode.includes(term) ||
        (normalizedNum.length > 0 &&
          String(q.quote_number).includes(normalizedNum))

      const matchClient =
        Boolean(clientObj?.company_name) &&
        clientObj!.company_name.toLowerCase().includes(term)

      const matchCity =
        Boolean(clientObj?.city) &&
        clientObj!.city!.toLowerCase().includes(term)

      return matchNumber || matchClient || matchCity
    })
  }, [quotes, search, statusFilter, initialClientId])

  const searchSuggestions = useMemo(() => {
    if (!search.trim()) return []
    return filteredQuotes.slice(0, 8)
  }, [filteredQuotes, search])

  const pipelineTotal = quotes
    .filter((q) => q.status === 'enviada' || q.status === 'rascunho')
    .reduce((acc, q) => acc + Number(q.total_amount ?? 0), 0)

  const approvedTotal = quotes
    .filter((q) => q.status === 'aprovada')
    .reduce((acc, q) => acc + Number(q.total_amount ?? 0), 0)

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Propostas Comerciais</h1>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            Orçamentos técnicos FILTRAMAX • {filteredQuotes.length}{' '}
            {filteredQuotes.length === 1 ? 'proposta' : 'propostas'}
          </p>
        </div>

        <Link
          href="/propostas/nova"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-slate-900 dark:text-white shadow-lg shadow-[#7C3AED]/25 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Proposta</span>
        </Link>
      </div>
      {initialClientId && initialClient && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-950 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-100"><span>Exibindo propostas de: <Link className="font-semibold underline underline-offset-2" href={`/clientes/${initialClient.id}`}>{initialClient.company_name}</Link></span><button type="button" onClick={() => { const params = new URLSearchParams(searchParams.toString()); params.delete('cliente'); router.replace(`${pathname}${params.size ? `?${params}` : ''}`) }} className="font-medium underline underline-offset-2 transition-colors hover:text-violet-700 dark:hover:text-white">Limpar filtro / Ver todas</button></div>}

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
          <p className="text-xs text-[#94A3B8]">Total de Propostas</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {quotes.length}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
          <p className="text-xs text-[#94A3B8]">Em Negociação (Enviadas/Rascunho)</p>
          <p className="text-2xl font-bold text-indigo-400 mt-1">
            {formatCurrency(pipelineTotal)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
          <p className="text-xs text-[#94A3B8]">Propostas Aprovadas</p>
          <p className="text-2xl font-bold text-emerald-400 mt-1">
            {formatCurrency(approvedTotal)}
          </p>
        </div>
      </div>

      {/* Filtros com Sugestão em Tempo Real */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-3.5 rounded-2xl">
        <div ref={searchBoxRef} className="relative flex-1">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onFocus={() => {
              if (search.trim().length > 0) setIsDropdownOpen(true)
            }}
            onChange={(e) => {
              const val = e.target.value
              setSearch(val)
              setIsDropdownOpen(val.trim().length > 0)
            }}
            placeholder="Buscar por número (#ORC-0004), razão social ou cidade do cliente..."
            className="w-full h-10 pl-10 pr-9 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED] transition"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setIsDropdownOpen(false)
              }}
              title="Limpar busca"
              className="transition-colors absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white cursor-pointer"
            >
              <X className="transition-colors w-4 h-4" />
            </button>
          )}

          {/* Lista Suspensa de Sugestões de Propostas */}
          {isDropdownOpen && search.trim().length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl max-h-72 overflow-y-auto divide-y divide-[#1E1C2E]">
              {searchSuggestions.length === 0 ? (
                <div className="px-4 py-3.5 text-xs text-[#94A3B8]">
                  Nenhuma proposta encontrada para &ldquo;{search}&rdquo;.
                </div>
              ) : (
                searchSuggestions.map((q) => {
                  const clientObj = Array.isArray(q.clients)
                    ? q.clients[0]
                    : q.clients
                  const statusMeta =
                    QUOTE_STATUS_META[q.status] || QUOTE_STATUS_META.rascunho

                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setIsDropdownOpen(false)
                        router.push(`/propostas/${q.id}`)
                      }}
                      className="w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-100 dark:hover:bg-[#1A1829] transition cursor-pointer"
                    >
                      <div className="transition-colors min-w-0">
                        <p className="transition-colors text-xs font-semibold text-slate-900 dark:text-white truncate">
                          <span className="transition-colors text-[#A855F7] font-mono mr-1.5">
                            #ORC-{String(q.quote_number).padStart(4, '0')}
                          </span>
                          {clientObj?.company_name || 'Cliente'}
                        </p>
                        <p className="transition-colors text-[11px] text-[#94A3B8] truncate">
                          {formatShortDate(q.created_at)} • {statusMeta.label}
                        </p>
                      </div>

                      <div className="transition-colors flex items-center gap-2.5 shrink-0">
                        <span className="transition-colors text-xs font-bold text-emerald-400">
                          {formatCurrency(q.total_amount)}
                        </span>
                        <ArrowRight className="transition-colors w-3.5 h-3.5 text-[#94A3B8]" />
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          )}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
        >
          <option value="todas">Todos os Status</option>
          {(Object.keys(QUOTE_STATUS_META) as QuoteStatus[]).map((st) => (
            <option key={st} value={st}>
              {QUOTE_STATUS_META[st].label}
            </option>
          ))}
        </select>
      </div>

      {/* Tabela de Propostas */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E1C2E] text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] bg-[#0F0E17]">
                <th className="py-3.5 px-5">Nº</th>
                <th className="py-3.5 px-4">Cliente</th>
                {currentUser.role !== 'vendedor' && (
                  <th className="py-3.5 px-4">Consultor</th>
                )}
                <th className="py-3.5 px-4">Emissão</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Valor Total</th>
                <th className="py-3.5 px-5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C2E] text-sm">
              {filteredQuotes.length === 0 ? (
                <tr>
                  <td
                    colSpan={currentUser.role !== 'vendedor' ? 7 : 6}
                    className="py-12 text-center text-sm text-[#94A3B8]"
                  >
                    Nenhuma proposta encontrada. Clique em{' '}
                    <strong className="text-slate-900 dark:text-white">+ Nova Proposta</strong> para
                    criar o primeiro orçamento.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((q) => {
                  const clientObj = Array.isArray(q.clients)
                    ? q.clients[0]
                    : q.clients
                  const ownerObj = Array.isArray(q.profiles)
                    ? q.profiles[0]
                    : q.profiles
                  const statusMeta =
                    QUOTE_STATUS_META[q.status] || QUOTE_STATUS_META.rascunho

                  return (
                    <tr
                      key={q.id}
                      onClick={() => router.push(`/propostas/${q.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#1A1829]/80 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 group-hover:text-[#A855F7] transition">
                          <FileText className="w-4 h-4 text-[#7C3AED]" />#
                          {q.quote_number}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                          {clientObj?.company_name ? <Link href={`/clientes/${q.client_id}`} onClick={(event) => event.stopPropagation()} className="font-medium text-slate-900 dark:text-white hover:text-violet-700 dark:text-violet-300 hover:underline">{clientObj.company_name}</Link> : <span className="font-medium text-slate-900 dark:text-white">Cliente</span>}
                        </div>
                      </td>
                      {currentUser.role !== 'vendedor' && (
                        <td className="py-3.5 px-4 text-xs text-[#94A3B8]">
                          {ownerObj?.full_name || '—'}
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-xs text-[#94A3B8] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-[#7C3AED]" />
                          {formatShortDate(q.created_at)}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(q.total_amount)}
                      </td>
                      <td
                        className="py-3.5 px-5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-3">
                          <Link
                            href={`/propostas/${q.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
                          >
                            <span>Abrir Proposta</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>

                          {isAdmin && (
                            <button
                              type="button"
                              disabled={deletingId === q.id}
                              onClick={() => handleDeleteQuote(q)}
                              title="Excluir proposta (Admin)"
                              className="inline-flex items-center justify-center p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer disabled:opacity-50"
                            >
                              {deletingId === q.id ? (
                                <Loader2 className="transition-colors w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="transition-colors w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
