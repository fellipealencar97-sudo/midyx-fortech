'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  ArrowRight,
  FileDown,
  CheckCircle2,
  XCircle,
  Send,
  Loader2,
  Building2,
  FileText,
  Sparkles,
  Calendar,
  User,
  CreditCard,
  Truck,
  Package,
  Phone,
  Mail,
  MapPin,
  Receipt,
  StickyNote,
  Pencil,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatShortDate } from '@/lib/utils/format'
import { QUOTE_STATUS_META, type QuoteStatus } from '@/types/commercial'

export interface QuoteItemDetail {
  id: string
  description: string
  unit: string
  quantity: number
  unit_price: number
  total_price: number
}

export interface QuoteFullDetail {
  id: string
  quote_number: number
  client_id: string
  status: QuoteStatus
  subtotal: number
  discount_amount: number
  total_amount: number
  payment_terms: string | null
  delivery_time: string | null
  valid_until: string | null
  notes: string | null
  created_at: string
  clients: {
    company_name: string
    trade_name: string | null
    cnpj: string | null
    phone: string | null
    email: string | null
    city: string | null
    state: string | null
  } | null
  profiles: {
    full_name: string
  } | null
}

interface QuoteDetailViewProps {
  initialQuote: QuoteFullDetail
  items: QuoteItemDetail[]
}

export function QuoteDetailView({ initialQuote, items }: QuoteDetailViewProps) {
  const router = useRouter()
  const [quote, setQuote] = useState<QuoteFullDetail>(initialQuote)
  const [processing, setProcessing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const statusMeta =
    QUOTE_STATUS_META[quote.status] || QUOTE_STATUS_META.rascunho
  const formattedCode = `#ORC-${String(quote.quote_number).padStart(4, '0')}`

  async function handleChangeStatus(newStatus: QuoteStatus) {
    setProcessing(true)
    setErrorMsg(null)

    const supabase = createClient()
    const { error } = await supabase
      .from('quotes')
      .update({ status: newStatus })
      .eq('id', quote.id)

    if (error) {
      setErrorMsg('Não foi possível atualizar o status da proposta.')
    } else {
      setQuote((prev) => ({ ...prev, status: newStatus }))
      router.refresh()
    }
    setProcessing(false)
  }

  async function handleConvertToSale() {
    const confirmed = window.confirm(
      `Confirmar aprovação da Proposta ${formattedCode} e gerar o Pedido de Venda no valor de ${formatCurrency(quote.total_amount)}?`
    )
    if (!confirmed) return

    setProcessing(true)
    setErrorMsg(null)

    const supabase = createClient()
    const { error } = await supabase.rpc('convert_quote_to_sale', {
      p_quote_id: quote.id,
    })

    if (error) {
      setErrorMsg(
        error.message || 'Erro ao converter proposta em pedido de venda.'
      )
      setProcessing(false)
      return
    }

    setQuote((prev) => ({ ...prev, status: 'aprovada' }))
    setProcessing(false)
    router.refresh()
  }

  return (
    <>
      {/* =================================================================== */}
      {/* VISUALIZAÇÃO PADRÃO MIDYX DARK MODE (OCULTA NA IMPRESSÃO / PDF)      */}
      {/* =================================================================== */}
      <div className="print:hidden space-y-6">
        {/* Navegação Superior */}
        <div className="flex items-center justify-between">
          <Link
            href="/propostas"
            className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Voltar para Propostas</span>
          </Link>

          <Link
            href={`/clientes/${quote.client_id}`}
            className="text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
          >
            Ver Prontuário do Cliente →
          </Link>
        </div>

        {/* Cabeçalho Principal + Ações (incluindo Editar e PDF) */}
        <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 md:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="pointer-events-none absolute -right-24 -top-24 w-80 h-80 rounded-full bg-[#7C3AED]/15 blur-3xl" />

          <div className="relative z-10 space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#7C3AED]/15 border border-[#7C3AED]/30 text-xs font-mono font-bold text-[#A855F7]">
                <FileText className="w-3.5 h-3.5" />
                {formattedCode}
              </span>

              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full border ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            </div>

            <Link href={`/clientes/${quote.client_id}`} className="inline-flex items-center gap-2 text-2xl font-bold text-slate-900 dark:text-white hover:text-violet-700 dark:text-violet-300 hover:underline underline-offset-4">
              {quote.clients?.company_name || 'Cliente não identificado'}
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#94A3B8]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#A855F7]" />
                Emissão:{' '}
                <strong className="text-slate-200">
                  {formatShortDate(quote.created_at)}
                </strong>
              </span>

              {quote.valid_until && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-400" />
                  Validade:{' '}
                  <strong className="text-slate-200">
                    {formatShortDate(quote.valid_until)}
                  </strong>
                </span>
              )}

              {quote.profiles?.full_name && (
                <span className="inline-flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#A855F7]" />
                  Consultor:{' '}
                  <strong className="text-slate-200">
                    {quote.profiles.full_name}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Barra de Ações da Proposta */}
          <div className="relative z-10 flex flex-wrap items-center gap-2.5">
            {quote.status !== 'aprovada' && (
              <Link
                href={`/propostas/${quote.id}/editar`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED] hover:bg-slate-100 dark:hover:bg-[#1A1829] text-xs font-semibold text-slate-900 dark:text-white transition"
              >
                <Pencil className="w-3.5 h-3.5 text-[#A855F7]" />
                <span>Editar Proposta</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#7C3AED]/40 hover:border-[#A855F7] hover:bg-slate-100 dark:hover:bg-[#1A1829] text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
            >
              <FileDown className="w-4 h-4 text-[#A855F7]" />
              <span>Gerar / Salvar PDF</span>
            </button>

            {quote.status === 'rascunho' && (
              <button
                type="button"
                disabled={processing}
                onClick={() => handleChangeStatus('enviada')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-xs font-semibold text-slate-900 dark:text-white transition cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Marcar como Enviada</span>
              </button>
            )}

            {quote.status !== 'aprovada' && quote.status !== 'recusada' && (
              <>
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handleChangeStatus('recusada')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-red-500/30 hover:bg-red-500/10 disabled:opacity-50 text-xs font-medium text-red-400 transition cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Recusar</span>
                </button>

                <button
                  type="button"
                  disabled={processing}
                  onClick={handleConvertToSale}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:opacity-50 text-xs font-semibold text-slate-900 dark:text-white shadow-lg shadow-emerald-600/20 transition cursor-pointer"
                >
                  {processing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>Aprovar & Converter em Venda</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Alertas de Feedback */}
        {errorMsg && (
          <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {quote.status === 'aprovada' && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Proposta aprovada e convertida em Pedido de Venda! O
                faturamento já foi contabilizado no módulo de Vendas e nos
                Relatórios.
              </span>
            </div>
            <Link
              href="/vendas"
              className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:text-slate-900 dark:hover:text-white dark:text-white underline shrink-0"
            >
              Ir para Vendas →
            </Link>
          </div>
        )}

        {/* 4 Cards de Resumo Financeiro & Comercial */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
                Valor Total
              </span>
              <Receipt className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-bold text-emerald-400 mt-2.5">
              {formatCurrency(quote.total_amount)}
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              Subtotal: {formatCurrency(quote.subtotal)}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
                Desconto Aplicado
              </span>
              <FileText className="w-4 h-4 text-[#A855F7]" />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2.5">
              {formatCurrency(quote.discount_amount)}
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              {items.length} {items.length === 1 ? 'item cotado' : 'itens cotados'}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
                Condição de Pagamento
              </span>
              <CreditCard className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-base font-semibold text-slate-900 dark:text-white mt-3 line-clamp-2">
              {quote.payment_terms || 'Não informado'}
            </p>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
                Prazo de Entrega
              </span>
              <Truck className="w-4 h-4 text-amber-400" />
            </div>
            <p className="text-base font-semibold text-slate-900 dark:text-white mt-3 line-clamp-2">
              {quote.delivery_time || 'A combinar'}
            </p>
          </div>
        </div>

        {/* Grid: Dados do Cliente + Observações Comerciais */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card: Dados do Cliente */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-[#1E1C2E] pb-3.5">
              <div className="w-8 h-8 rounded-lg bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#A855F7]">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Dados do Cliente
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Destinatário da proposta comercial
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div>
                <p className="text-xs text-[#94A3B8]">Razão Social</p>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {quote.clients?.company_name || '—'}
                </p>
                {quote.clients?.trade_name && (
                  <p className="text-xs text-[#94A3B8]">
                    Fantasia: {quote.clients.trade_name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-xs text-[#94A3B8]">CNPJ</p>
                  <p className="text-slate-200 font-mono text-xs mt-0.5">
                    {quote.clients?.cnpj || 'Não cadastrado'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#94A3B8]">Cidade / UF</p>
                  <p className="text-slate-200 text-xs mt-0.5 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#A855F7]" />
                    {quote.clients?.city
                      ? `${quote.clients.city}${quote.clients.state ? `/${quote.clients.state}` : ''}`
                      : 'Não informado'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#94A3B8]">Telefone / WhatsApp</p>
                  <p className="text-slate-200 text-xs mt-0.5 inline-flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#A855F7]" />
                    {quote.clients?.phone || 'Não informado'}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-[#94A3B8]">E-mail</p>
                  <p className="text-slate-200 text-xs mt-0.5 inline-flex items-center gap-1 truncate">
                    <Mail className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />
                    <span className="truncate">
                      {quote.clients?.email || 'Não informado'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Card: Observações & Escopo Comercial */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 border-b border-[#1E1C2E] pb-3.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
                  <StickyNote className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Observações & Condições Técnicas
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    Notas incluídas no documento comercial
                  </p>
                </div>
              </div>

              {quote.notes ? (
                <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] rounded-xl p-4">
                  {quote.notes}
                </p>
              ) : (
                <div className="p-6 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-center text-xs text-[#94A3B8]">
                  Nenhuma observação adicional registrada nesta proposta.
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between text-xs text-[#94A3B8] border-t border-[#1E1C2E]">
              <span>Documento oficial pronto para envio ao cliente</span>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 font-semibold text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Abrir / Salvar PDF</span>
              </button>
            </div>
          </div>
        </div>

        {/* Tabela de Itens Técnicos da Proposta */}
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden print:overflow-visible">
          <div className="p-6 border-b border-[#1E1C2E] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Itens da Proposta Comercial
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  Produtos, mantas, filtros e serviços especificados
                </p>
              </div>
            </div>

            <span className="text-xs text-[#94A3B8] bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3 py-1.5 rounded-lg">
              {items.length} {items.length === 1 ? 'item' : 'itens'}
            </span>
          </div>

          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/60 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                  <th className="py-3.5 px-6">#</th>
                  <th className="py-3.5 px-4">Descrição Técnica / Serviço</th>
                  <th className="py-3.5 px-4 text-center">Unid.</th>
                  <th className="py-3.5 px-4 text-right">Qtd.</th>
                  <th className="py-3.5 px-4 text-right">Valor Unitário</th>
                  <th className="py-3.5 px-6 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1C2E] text-sm">
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-10 text-center text-xs text-[#94A3B8]"
                    >
                      Nenhum item vinculado a esta proposta.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#1A1829]/60 transition"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs text-[#94A3B8]">
                        {String(idx + 1).padStart(2, '0')}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-white">
                        {item.description}
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs text-[#94A3B8]">
                        {item.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-200">
                        {item.quantity}
                      </td>
                      <td className="py-3.5 px-4 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="py-3.5 px-6 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(item.total_price)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/70">
                  <td
                    colSpan={5}
                    className="py-4 px-6 text-right text-xs font-semibold uppercase tracking-wider text-[#94A3B8]"
                  >
                    Total Geral da Proposta
                  </td>
                  <td className="py-4 px-6 text-right text-lg font-bold text-emerald-400 whitespace-nowrap">
                    {formatCurrency(quote.total_amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* FOLHA TIMBRADA OFICIAL FILTRAMAX (EXIBIDA APENAS AO GERAR PDF)      */}
      {/* =================================================================== */}
      <div
        id="printable-quote"
        className="hidden print:block bg-white text-slate-900 p-0"
      >
        {/* Cabeçalho Corporativo FILTRAMAX */}
        <div className="flex items-start justify-between gap-6 pb-8 border-b-2 border-slate-900">
          <div>
            <div className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-lg">
                F
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
                  FILTRAMAX
                </h2>
                <p className="text-[11px] font-medium uppercase tracking-widest text-slate-600 dark:text-slate-600 dark:text-slate-400">
                  Filtros Industriais & Cabines de Pintura
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-3 leading-relaxed">
              Soluções Técnicas em Filtragem de Ar, Mantas e Equipamentos
              <br />
              Curitiba — PR • Comercial & Engenharia de Aplicação
            </p>
          </div>

          <div className="text-right space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded bg-slate-100 text-slate-800">
              Proposta Comercial
            </span>
            <p className="text-2xl font-extrabold text-slate-900 pt-1">
              {formattedCode}
            </p>
            <p className="text-xs text-slate-600">
              Emissão: <strong>{formatShortDate(quote.created_at)}</strong>
            </p>
            {quote.valid_until && (
              <p className="text-xs text-slate-600">
                Validade: <strong>{formatShortDate(quote.valid_until)}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Dados do Cliente */}
        <div className="my-8 p-5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-600 dark:text-slate-400 mb-1">
              Cliente / Destinatário
            </p>
            <p className="text-sm font-bold text-slate-900">
              {quote.clients?.company_name}
            </p>
            {quote.clients?.cnpj && (
              <p className="text-xs text-slate-600 mt-0.5">
                CNPJ: {quote.clients.cnpj}
              </p>
            )}
            {quote.clients?.city && (
              <p className="text-xs text-slate-600">
                {quote.clients.city}
                {quote.clients.state ? `/${quote.clients.state}` : ''}
              </p>
            )}
          </div>

          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-600 dark:text-slate-400 mb-1">
              Contato & Consultor Responsável
            </p>
            {quote.clients?.phone && (
              <p className="text-xs text-slate-700">Tel: {quote.clients.phone}</p>
            )}
            {quote.clients?.email && (
              <p className="text-xs text-slate-700">{quote.clients.email}</p>
            )}
            {quote.profiles?.full_name && (
              <p className="text-xs text-slate-700 mt-1">
                Consultor: <strong>{quote.profiles.full_name}</strong>
              </p>
            )}
          </div>
        </div>

        {/* Tabela de Itens */}
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-900 text-[11px] font-bold uppercase tracking-wider text-slate-700">
              <th className="py-3 pr-4">Item</th>
              <th className="py-3 px-3">Descrição Técnica / Serviço</th>
              <th className="py-3 px-3 text-center">Unid.</th>
              <th className="py-3 px-3 text-right">Qtd.</th>
              <th className="py-3 px-3 text-right">Unitário</th>
              <th className="py-3 pl-3 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs">
            {items.map((item, idx) => (
              <tr key={item.id}>
                <td className="py-3.5 pr-4 font-semibold text-slate-600 dark:text-slate-600 dark:text-slate-400">
                  {String(idx + 1).padStart(2, '0')}
                </td>
                <td className="py-3.5 px-3 font-medium text-slate-900">
                  {item.description}
                </td>
                <td className="py-3.5 px-3 text-center text-slate-600">
                  {item.unit}
                </td>
                <td className="py-3.5 px-3 text-right text-slate-800">
                  {item.quantity}
                </td>
                <td className="py-3.5 px-3 text-right text-slate-800 whitespace-nowrap">
                  {formatCurrency(item.unit_price)}
                </td>
                <td className="py-3.5 pl-3 text-right font-bold text-slate-900 whitespace-nowrap">
                  {formatCurrency(item.total_price)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Condições Comerciais & Resumo Financeiro */}
        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-12 gap-6">
          <div className="col-span-7 space-y-2 text-xs text-slate-700">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-900">
              Condições Comerciais
            </p>
            {quote.payment_terms && (
              <p>
                <strong>Pagamento:</strong> {quote.payment_terms}
              </p>
            )}
            {quote.delivery_time && (
              <p>
                <strong>Prazo de Entrega / Execução:</strong>{' '}
                {quote.delivery_time}
              </p>
            )}
            {quote.notes && (
              <div className="pt-2">
                <p className="font-bold text-slate-900">Observações:</p>
                <p className="text-slate-600 whitespace-pre-line mt-0.5">
                  {quote.notes}
                </p>
              </div>
            )}
          </div>

          <div className="col-span-5 bg-slate-50 rounded-xl p-5 border border-slate-200 space-y-2.5">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(quote.subtotal)}</span>
            </div>

            {Number(quote.discount_amount) > 0 && (
              <div className="flex justify-between text-xs text-emerald-700 font-medium">
                <span>Desconto Comercial</span>
                <span>- {formatCurrency(quote.discount_amount)}</span>
              </div>
            )}

            <div className="pt-2.5 border-t border-slate-300 flex justify-between items-baseline">
              <span className="text-xs font-bold uppercase text-slate-900">
                Total Geral
              </span>
              <span className="text-xl font-extrabold text-slate-900">
                {formatCurrency(quote.total_amount)}
              </span>
            </div>
          </div>
        </div>

        {/* Assinatura / Rodapé */}
        <div className="mt-14 pt-6 border-t border-slate-200 flex items-center justify-between gap-4 text-[11px] text-slate-600 dark:text-slate-600 dark:text-slate-400">
          <p>
            FILTRAMAX • Documento gerado eletronicamente via MIDYX CRM
          </p>
          <p>
            De acordo: ________________________________________
          </p>
        </div>
      </div>
    </>
  )
}
