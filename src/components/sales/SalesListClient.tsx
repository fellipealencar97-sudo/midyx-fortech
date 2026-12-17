'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ShoppingBag,
  Search,
  CheckCircle2,
  Clock,
  Truck,
  FileCheck2,
  XCircle,
  ExternalLink,
  Receipt,
  TrendingUp,
  AlertCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils/format'

export interface SaleRow {
  id: string
  sale_number: number
  quote_id: string | null
  client_id: string
  status: string
  total_amount: number
  payment_terms: string | null
  delivery_time: string | null
  invoice_number: string | null
  notes: string | null
  closed_at: string
  client: {
    id: string
    company_name: string
    cnpj: string | null
    city: string | null
    state: string | null
  } | null
  quote: {
    id: string
    quote_number: number
  } | null
}

const SALE_STATUS_CONFIG: Record<
  string,
  { label: string; badgeClass: string; icon: typeof Clock }
> = {
  faturamento_pendente: {
    label: 'Aguardando Faturamento',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    icon: Clock,
  },
  em_producao: {
    label: 'Em Separação / Produção',
    badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    icon: ShoppingBag,
  },
  faturado: {
    label: 'Faturado (NF Emitida)',
    badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
    icon: Receipt,
  },
  entregue: {
    label: 'Entregue / Concluído',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    icon: Truck,
  },
  cancelado: {
    label: 'Cancelado',
    badgeClass: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/30',
    icon: XCircle,
  },
}

export function SalesListClient({ initialSales }: { initialSales: SaleRow[] }) {
  const router = useRouter()
  const [sales, setSales] = useState<SaleRow[]>(initialSales)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('todos')
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [editingNfId, setEditingNfId] = useState<string | null>(null)
  const [nfInput, setNfInput] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const metrics = useMemo(() => {
    const validSales = sales.filter((s) => s.status !== 'cancelado')
    const totalRevenue = validSales.reduce((acc, s) => acc + s.total_amount, 0)
    const pendingRevenue = sales
      .filter((s) =>
        ['faturamento_pendente', 'em_producao'].includes(s.status)
      )
      .reduce((acc, s) => acc + s.total_amount, 0)
    const avgTicket =
      validSales.length > 0 ? totalRevenue / validSales.length : 0

    return {
      totalCount: validSales.length,
      totalRevenue,
      pendingRevenue,
      avgTicket,
    }
  }, [sales])

  const filteredSales = useMemo(() => {
    const term = search.trim().toLowerCase()
    return sales.filter((sale) => {
      const matchesStatus =
        statusFilter === 'todos' || sale.status === statusFilter
      if (!matchesStatus) return false

      if (!term) return true
      const company = sale.client?.company_name.toLowerCase() ?? ''
      const cnpj = sale.client?.cnpj?.toLowerCase() ?? ''
      const saleNum = String(sale.sale_number)
      const nf = sale.invoice_number?.toLowerCase() ?? ''

      return (
        company.includes(term) ||
        cnpj.includes(term) ||
        saleNum.includes(term) ||
        nf.includes(term)
      )
    })
  }, [sales, search, statusFilter])

  async function handleStatusChange(saleId: string, newStatus: string) {
    setUpdatingId(saleId)
    setErrorMsg(null)
    const supabase = createClient()

    const { error } = await supabase
      .from('sales')
      .update({ status: newStatus })
      .eq('id', saleId)

    if (error) {
      setErrorMsg(`Não foi possível alterar o status: ${error.message}`)
    } else {
      setSales((prev) =>
        prev.map((s) => (s.id === saleId ? { ...s, status: newStatus } : s))
      )
      router.refresh()
    }
    setUpdatingId(null)
  }

  async function handleSaveInvoice(saleId: string) {
    setUpdatingId(saleId)
    setErrorMsg(null)
    const supabase = createClient()
    const cleanNf = nfInput.trim() || null

    const nextStatus =
      cleanNf &&
      sales.find((s) => s.id === saleId)?.status === 'faturamento_pendente'
        ? 'faturado'
        : undefined

    const payload: Record<string, string | null> = {
      invoice_number: cleanNf,
    }
    if (nextStatus) {
      payload.status = nextStatus
    }

    const { error } = await supabase
      .from('sales')
      .update(payload)
      .eq('id', saleId)

    if (error) {
      setErrorMsg(`Não foi possível salvar a NF-e: ${error.message}`)
    } else {
      setSales((prev) =>
        prev.map((s) =>
          s.id === saleId
            ? {
                ...s,
                invoice_number: cleanNf,
                status: nextStatus ?? s.status,
              }
            : s
        )
      )
      setEditingNfId(null)
      router.refresh()
    }
    setUpdatingId(null)
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Pedidos de Venda
          </h1>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            Acompanhamento de propostas aprovadas, faturamento e entregas
          </p>
        </div>

        <Link
          href="/propostas"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-xs font-medium text-slate-900 dark:text-white transition"
        >
          <FileCheck2 className="w-4 h-4 text-[#A855F7]" />
          <span>Ver Propostas Comerciais</span>
        </Link>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center gap-2.5 text-xs text-red-600 dark:text-red-300">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPIs de Vendas */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Pedidos Fechados</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {metrics.totalCount}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            Pedidos ativos no histórico
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Volume Total Vendido</span>
            <TrendingUp className="w-4 h-4 text-[#A855F7]" />
          </div>
          <p className="text-2xl font-bold text-emerald-400 mt-2">
            {formatCurrency(metrics.totalRevenue)}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            Soma de vendas válidas
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Aguardando Faturamento</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-2">
            {formatCurrency(metrics.pendingRevenue)}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            Pendentes ou em separação
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Ticket Médio</span>
            <ShoppingBag className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {formatCurrency(metrics.avgTicket)}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            Média por pedido fechado
          </p>
        </div>
      </div>

      {/* Barra de Busca e Filtros */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nº do pedido, empresa, CNPJ ou NF-e..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3.5 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
        >
          <option value="todos">Todos os Status</option>
          <option value="faturamento_pendente">Aguardando Faturamento</option>
          <option value="em_producao">Em Separação / Produção</option>
          <option value="faturado">Faturado (NF Emitida)</option>
          <option value="entregue">Entregue / Concluído</option>
          <option value="cancelado">Cancelado</option>
        </select>
      </div>

      {/* Tabela de Pedidos */}
      {filteredSales.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-12 text-center space-y-3">
          <ShoppingBag className="w-10 h-10 text-[#94A3B8] mx-auto opacity-50" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Nenhum pedido de venda encontrado
          </h3>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Quando você aprovar uma proposta comercial em{' '}
            <strong className="text-slate-900 dark:text-white">/propostas</strong>, o pedido de
            venda aparecerá automaticamente aqui.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1C2E] text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-3.5 px-4">Pedido</th>
                  <th className="py-3.5 px-4">Cliente</th>
                  <th className="py-3.5 px-4">Fechamento</th>
                  <th className="py-3.5 px-4">NF-e</th>
                  <th className="py-3.5 px-4">Status Operacional</th>
                  <th className="py-3.5 px-4 text-right">Valor Total</th>
                  <th className="py-3.5 px-4 text-right">Origem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1C2E] text-sm">
                {filteredSales.map((sale) => {
                  const statusInfo =
                    SALE_STATUS_CONFIG[sale.status] ??
                    SALE_STATUS_CONFIG.faturamento_pendente

                  return (
                    <tr
                      key={sale.id}
                      onClick={() => router.push(`/vendas/${sale.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#1A1829]/80 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-4 font-mono text-xs font-bold">
                        <Link
                          href={`/vendas/${sale.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-[#A855F7] group-hover:text-slate-900 dark:hover:text-white dark:text-white underline-offset-4 hover:underline transition"
                        >
                          #PED-{String(sale.sale_number).padStart(4, '0')}
                        </Link>
                      </td>

                      <td className="py-3.5 px-4">
                        {sale.client ? (
                          <Link
                            href={`/clientes/${sale.client.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-medium text-slate-900 dark:text-white hover:text-[#A855F7] transition block"
                          >
                            {sale.client.company_name}
                          </Link>
                        ) : (
                          <span className="text-[#94A3B8]">
                            Cliente não identificado
                          </span>
                        )}
                        <span className="text-[11px] text-[#94A3B8]">
                          {sale.payment_terms || 'Condição padrão'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-xs text-[#94A3B8]">
                        {new Date(sale.closed_at).toLocaleDateString('pt-BR')}
                      </td>

                      <td
                        className="py-3.5 px-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {editingNfId === sale.id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={nfInput}
                              onChange={(e) => setNfInput(e.target.value)}
                              placeholder="Nº NF"
                              className="w-24 h-7 px-2 rounded bg-slate-50 dark:bg-[#0B0A10] border border-[#7C3AED] text-xs text-slate-900 dark:text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveInvoice(sale.id)}
                              className="transition-colors hover:bg-slate-100 dark:hover:bg-[#1A1829] px-2 h-7 rounded bg-[#7C3AED] text-[11px] font-medium text-slate-900 dark:text-white cursor-pointer"
                            >
                              OK
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingNfId(sale.id)
                              setNfInput(sale.invoice_number ?? '')
                            }}
                            className="text-xs px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-slate-700 dark:text-slate-300 transition cursor-pointer"
                          >
                            {sale.invoice_number
                              ? `NF ${sale.invoice_number}`
                              : '+ Informar NF'}
                          </button>
                        )}
                      </td>

                      <td
                        className="py-3.5 px-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          disabled={updatingId === sale.id}
                          value={sale.status}
                          onChange={(e) =>
                            handleStatusChange(sale.id, e.target.value)
                          }
                          className={`h-8 px-2.5 rounded-lg border text-xs font-medium bg-slate-50 dark:bg-[#0B0A10] focus:outline-none cursor-pointer ${statusInfo.badgeClass}`}
                        >
                          <option value="faturamento_pendente">
                            Aguardando Faturamento
                          </option>
                          <option value="em_producao">
                            Em Separação / Produção
                          </option>
                          <option value="faturado">Faturado (NF Emitida)</option>
                          <option value="entregue">Entregue / Concluído</option>
                          <option value="cancelado">Cancelado</option>
                        </select>
                      </td>

                      <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                        {formatCurrency(sale.total_amount)}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        {sale.quote ? (
                          <Link
                            href={`/propostas/${sale.quote.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white transition"
                          >
                            <span>
                              #ORC-
                              {String(sale.quote.quote_number).padStart(4, '0')}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        ) : (
                          <span className="text-xs text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}