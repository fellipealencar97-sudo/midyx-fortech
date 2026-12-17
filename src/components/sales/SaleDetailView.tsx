'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft,
  Building2,
  Calendar,
  FileText,
  Receipt,
  Truck,
  Clock,
  ShoppingBag,
  XCircle,
  User,
  CreditCard,
  Package,
  Award,
  ExternalLink,
  Check,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils/format'

export interface SaleDetailData {
  id: string
  sale_number: number
  quote_id: string | null
  status: string
  total_amount: number
  commission_amount: number | null
  payment_terms: string | null
  delivery_time: string | null
  invoice_number: string | null
  notes: string | null
  closed_at: string
  client: {
    id: string
    company_name: string
    trade_name: string | null
    cnpj: string | null
    phone: string | null
    email: string | null
    city: string | null
    state: string | null
  } | null
  quote: {
    id: string
    quote_number: number
  } | null
  owner: {
    full_name: string
    commission_rate: number | null
  } | null
}

interface SaleDetailViewProps {
  initialSale: SaleDetailData
  quoteItems: any[]
}

const SALE_STATUS_META: Record<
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

export function SaleDetailView({
  initialSale,
  quoteItems,
}: SaleDetailViewProps) {
  const router = useRouter()
  const [sale, setSale] = useState<SaleDetailData>(initialSale)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [editingNf, setEditingNf] = useState(false)
  const [nfInput, setNfInput] = useState(initialSale.invoice_number ?? '')
  const [savingNf, setSavingNf] = useState(false)
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const statusInfo =
    SALE_STATUS_META[sale.status] ?? SALE_STATUS_META.faturamento_pendente
  const StatusIcon = statusInfo.icon

  const totalAmount = Number(sale.total_amount ?? 0)
  const commissionAmount =
    sale.commission_amount !== null && sale.commission_amount !== undefined
      ? Number(sale.commission_amount)
      : (totalAmount * Number(sale.owner?.commission_rate ?? 5)) / 100

  async function handleStatusChange(newStatus: string) {
    if (newStatus === sale.status) return
    setUpdatingStatus(true)
    setFeedback(null)

    const supabase = createClient()
    const { error } = await supabase
      .from('sales')
      .update({ status: newStatus })
      .eq('id', sale.id)

    if (error) {
      setFeedback({
        type: 'error',
        text: `Não foi possível atualizar o status: ${error.message}`,
      })
    } else {
      setSale((prev) => ({ ...prev, status: newStatus }))
      setFeedback({
        type: 'success',
        text: 'Status operacional atualizado com sucesso.',
      })
      router.refresh()
    }
    setUpdatingStatus(false)
  }

  async function handleSaveInvoice() {
    setSavingNf(true)
    setFeedback(null)

    const supabase = createClient()
    const cleanNf = nfInput.trim() || null
    const nextStatus =
      cleanNf && sale.status === 'faturamento_pendente'
        ? 'faturado'
        : sale.status

    const { error } = await supabase
      .from('sales')
      .update({
        invoice_number: cleanNf,
        status: nextStatus,
      })
      .eq('id', sale.id)

    if (error) {
      setFeedback({
        type: 'error',
        text: `Erro ao salvar NF-e: ${error.message}`,
      })
    } else {
      setSale((prev) => ({
        ...prev,
        invoice_number: cleanNf,
        status: nextStatus,
      }))
      setEditingNf(false)
      setFeedback({
        type: 'success',
        text: 'Nota fiscal atualizada com sucesso.',
      })
      router.refresh()
    }
    setSavingNf(false)
  }

  return (
    <div className="space-y-6">
      {/* Barra Superior de Navegação e Controle de Status */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/vendas"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white transition"
            title="Voltar para Pedidos de Venda"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">
                #PED-{String(sale.sale_number).padStart(4, '0')}
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-medium ${statusInfo.badgeClass}`}
              >
                <StatusIcon className="w-3.5 h-3.5" />
                {statusInfo.label}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              Pedido fechado em{' '}
              {new Date(sale.closed_at).toLocaleDateString('pt-BR', {
                day: '2-digit',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Seletor de Status Operacional */}
          <div className="flex items-center gap-2 bg-white dark:bg-[#13121D] border border-[#1E1C2E] px-3 py-1.5 rounded-xl">
            <span className="text-xs text-[#94A3B8]">Status:</span>
            <select
              disabled={updatingStatus}
              value={sale.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="h-8 px-2 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] focus:border-[#7C3AED] text-xs font-medium text-slate-900 dark:text-white focus:outline-none cursor-pointer"
            >
              <option value="faturamento_pendente">Aguardando Faturamento</option>
              <option value="em_producao">Em Separação / Produção</option>
              <option value="faturado">Faturado (NF Emitida)</option>
              <option value="entregue">Entregue / Concluído</option>
              <option value="cancelado">Cancelado</option>
            </select>
            {updatingStatus && (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A855F7]" />
            )}
          </div>

          {sale.quote && (
            <Link
              href={`/propostas/${sale.quote.id}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-xs font-medium text-slate-900 dark:text-white transition"
            >
              <FileText className="w-4 h-4 text-[#A855F7]" />
              <span>
                Ver Proposta #ORC-
                {String(sale.quote.quote_number).padStart(4, '0')}
              </span>
              <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8]" />
            </Link>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center gap-2 text-xs ${ feedback.type === 'error' ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-300' : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300' }`}
        >
          {feedback.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Check className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Cards de Resumo Financeiro e Operacional */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Valor Total do Pedido</span>
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-emerald-400 mt-2">
            {formatCurrency(totalAmount)}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            {sale.payment_terms || 'Condição comercial padrão'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Comissão Calculada</span>
            <Award className="w-4 h-4 text-[#A855F7]" />
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
            {formatCurrency(commissionAmount)}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            Consultor: {sale.owner?.full_name || 'Não identificado'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Nota Fiscal (NF-e)</span>
            <Receipt className="w-4 h-4 text-purple-400" />
          </div>
          {editingNf ? (
            <div className="flex items-center gap-1.5 mt-2">
              <input
                type="text"
                value={nfInput}
                onChange={(e) => setNfInput(e.target.value)}
                placeholder="Nº NF-e"
                className="w-full h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#7C3AED] text-xs text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={savingNf}
                onClick={handleSaveInvoice}
                className="px-2.5 h-8 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-medium text-slate-900 dark:text-white cursor-pointer"
              >
                {savingNf ? '...' : 'OK'}
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 mt-2">
              <p className="text-xl font-bold text-slate-900 dark:text-white">
                {sale.invoice_number ? `NF ${sale.invoice_number}` : 'Pendente'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setNfInput(sale.invoice_number ?? '')
                  setEditingNf(true)
                }}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-[#A855F7] hover:text-slate-900 dark:hover:text-white dark:text-white transition cursor-pointer"
              >
                {sale.invoice_number ? 'Editar' : '+ Informar'}
              </button>
            </div>
          )}
          <p className="text-[11px] text-[#94A3B8] mt-1">
            {sale.invoice_number
              ? 'Faturamento registrado'
              : 'Aguardando emissão fiscal'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E]">
          <div className="flex items-center justify-between text-xs text-[#94A3B8]">
            <span>Prazo de Entrega</span>
            <Truck className="w-4 h-4 text-indigo-400" />
          </div>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-2">
            {sale.delivery_time || 'A combinar'}
          </p>
          <p className="text-[11px] text-[#94A3B8] mt-1">
            Previsão acordada no fechamento
          </p>
        </div>
      </div>

      {/* Bloco Cliente + Condições Comerciais */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#A855F7]" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Dados do Cliente
              </h2>
            </div>
            {sale.client && (
              <Link
                href={`/clientes/${sale.client.id}`}
                className="text-xs font-medium text-[#A855F7] hover:text-slate-900 dark:hover:text-white dark:text-white inline-flex items-center gap-1 transition"
              >
                <span>Abrir ficha do cliente</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {sale.client ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-sm">
              <div>
                <p className="text-xs text-[#94A3B8]">Razão Social</p>
                <p className="font-medium text-slate-900 dark:text-white mt-0.5">
                  {sale.client.company_name}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">CNPJ</p>
                <p className="font-medium text-slate-200 mt-0.5">
                  {sale.client.cnpj || 'Não informado'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Cidade / UF</p>
                <p className="font-medium text-slate-200 mt-0.5">
                  {sale.client.city
                    ? `${sale.client.city}${sale.client.state ? ` / ${sale.client.state}` : ''}`
                    : 'Não informado'}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Contato</p>
                <p className="font-medium text-slate-200 mt-0.5">
                  {[sale.client.phone, sale.client.email]
                    .filter(Boolean)
                    .join(' • ') || 'Não informado'}
                </p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[#94A3B8]">
              Cliente não vinculado a este pedido.
            </p>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-4">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-[#A855F7]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Informações do Pedido
            </h2>
          </div>

          <div className="space-y-3 text-sm pt-1">
            <div className="flex items-center justify-between py-2 border-b border-[#1E1C2E]">
              <span className="text-xs text-[#94A3B8] inline-flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                Responsável
              </span>
              <span className="font-medium text-slate-900 dark:text-white">
                {sale.owner?.full_name || 'Não identificado'}
              </span>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-[#1E1C2E]">
              <span className="text-xs text-[#94A3B8] inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Data de Fechamento
              </span>
              <span className="font-medium text-slate-900 dark:text-white">
                {new Date(sale.closed_at).toLocaleDateString('pt-BR')}
              </span>
            </div>

            <div className="flex items-center justify-between py-2">
              <span className="text-xs text-[#94A3B8]">Pagamento</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {sale.payment_terms || 'Não especificado'}
              </span>
            </div>
          </div>

          {sale.notes && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1">
                Observações do Pedido
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {sale.notes}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Itens do Pedido (via Proposta de Origem) */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden">
        <div className="p-6 border-b border-[#1E1C2E] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#A855F7]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Itens do Pedido
            </h2>
          </div>
          <span className="text-xs text-[#94A3B8]">
            {quoteItems.length}{' '}
            {quoteItems.length === 1 ? 'item listado' : 'itens listados'}
          </span>
        </div>

        {quoteItems.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#94A3B8]">
            Nenhum item detalhado vinculado a este pedido.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/60 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-3.5 px-6">Produto / Especificação</th>
                  <th className="py-3.5 px-6 text-right">Qtd.</th>
                  <th className="py-3.5 px-6 text-right">Valor Unitário</th>
                  <th className="py-3.5 px-6 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1C2E] text-sm">
                {quoteItems.map((item: any) => {
                  const qty = Number(item.quantity ?? 1)
                  const unitPrice = Number(item.unit_price ?? 0)
                  const subtotal = Number(
                    item.total_price ?? item.subtotal ?? qty * unitPrice
                  )

                  return (
                    <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-[#161522] transition">
                      <td className="py-3.5 px-6">
                        <p className="font-medium text-slate-900 dark:text-white">
                          {item.product_name ||
                            item.description ||
                            item.name ||
                            'Item comercial'}
                        </p>
                        {item.specifications && (
                          <p className="text-xs text-[#94A3B8] mt-0.5">
                            {item.specifications}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-6 text-right text-slate-700 dark:text-slate-300">
                        {qty}
                      </td>
                      <td className="py-3.5 px-6 text-right text-slate-700 dark:text-slate-300">
                        {formatCurrency(unitPrice)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(subtotal)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}