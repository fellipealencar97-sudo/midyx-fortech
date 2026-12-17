'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Plus,
  Trash2,
  Package,
  FileText,
  Save,
  Send,
  Loader2,
  Building2,
  Search,
  X,
  Check,
  CalendarClock,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils/format'
import { formatCurrencyInput, parseCurrencyInput } from '@/lib/utils/masks'
import {
  PRODUCT_UNITS,
  type ProductRecord,
  type QuoteStatus,
} from '@/types/commercial'
import type { KanbanStage, UserProfile } from '@/types/database'

export interface ClientSelectOption {
  id: string
  company_name: string
  cnpj: string | null
  city: string | null
  state: string | null
  kanban_stage?: KanbanStage
}

export interface EditableQuoteItem {
  id?: string
  product_id: string | null
  description: string
  unit: string
  quantity: number
  unit_price: number
}

export interface EditableQuoteData {
  id: string
  quote_number: number
  client_id: string
  status: QuoteStatus
  discount_amount: number
  payment_terms: string | null
  delivery_time: string | null
  valid_until: string | null
  notes: string | null
  items: EditableQuoteItem[]
}

interface QuoteDraftItem {
  tempId: string
  product_id: string | null
  description: string
  unit: string
  quantity: number
  unit_price_input: string
}

interface NewQuoteFormProps {
  clients: ClientSelectOption[]
  products: ProductRecord[]
  defaultClientId?: string
  currentUser: UserProfile
  initialQuote?: EditableQuoteData
}

type PostQuoteCadence =
  | 'contato_mensal'
  | 'contato_trimestral'
  | 'contato_semestral'

const POST_QUOTE_CADENCE_OPTIONS: {
  key: PostQuoteCadence
  label: string
  hint: string
}[] = [
  {
    key: 'contato_mensal',
    label: 'Contato Mensal',
    hint: 'Ciclo de 30 dias',
  },
  {
    key: 'contato_trimestral',
    label: 'Contato Trimestral',
    hint: 'Ciclo de 90 dias',
  },
  {
    key: 'contato_semestral',
    label: 'Contato Semestral',
    hint: 'Ciclo de 180 dias',
  },
]

const PAYMENT_TERMS_OPTIONS = [
  'À Vista (PIX / Transferência)',
  '7 dias DDL (Boleto)',
  '14 dias DDL (Boleto)',
  '21 dias DDL (Boleto)',
  '28 dias DDL (Boleto)',
  '30 / 60 dias DDL (Boleto)',
  '30 / 60 / 90 dias DDL (Boleto)',
  '50% Entrada + 50% na Entrega',
  '30% Entrada + 70% na Entrega',
  'OUTRO',
]

const DELIVERY_TIME_OPTIONS = [
  'Pronta Entrega (Imediato)',
  '1 a 3 dias úteis',
  '3 a 5 dias úteis',
  '5 a 7 dias úteis',
  '7 a 10 dias úteis',
  '10 a 15 dias úteis',
  '15 a 20 dias úteis',
  'Conforme cronograma técnico',
  'OUTRO',
]

function formatNumberToBrlInput(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function NewQuoteForm({
  clients,
  products,
  defaultClientId,
  currentUser,
  initialQuote,
}: NewQuoteFormProps) {
  const router = useRouter()
  const isEditing = Boolean(initialQuote)

  const resolvedClientId = initialQuote?.client_id ?? defaultClientId ?? ''

  const initialClient = useMemo(
    () =>
      resolvedClientId
        ? clients.find((c) => c.id === resolvedClientId) ?? null
        : null,
    [clients, resolvedClientId]
  )

  // Busca em tempo real: Cliente
  const [clientId, setClientId] = useState<string>(initialClient?.id ?? '')
  const [clientSearch, setClientSearch] = useState<string>(
    initialClient ? initialClient.company_name : ''
  )
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false)
  const clientBoxRef = useRef<HTMLDivElement>(null)

  // Etapa atual do cliente no Kanban e cadência escolhida quando estiver em Prospecção
  const [clientKanbanStage, setClientKanbanStage] =
    useState<KanbanStage | null>(initialClient?.kanban_stage ?? null)
  const [loadingClientStage, setLoadingClientStage] = useState(false)
  const [selectedCadence, setSelectedCadence] = useState<PostQuoteCadence | ''>(
    ''
  )

  // Busca em tempo real: Produtos e Serviços do Catálogo
  const [productSearch, setProductSearch] = useState('')
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false)
  const productBoxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        clientBoxRef.current &&
        !clientBoxRef.current.contains(event.target as Node)
      ) {
        setIsClientDropdownOpen(false)
      }
      if (
        productBoxRef.current &&
        !productBoxRef.current.contains(event.target as Node)
      ) {
        setIsProductDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Consulta a etapa atual do cliente no Kanban sempre que um cliente for selecionado
  useEffect(() => {
    if (!clientId) {
      setClientKanbanStage(null)
      setSelectedCadence('')
      return
    }

    const fromProp = clients.find((c) => c.id === clientId)?.kanban_stage
    if (fromProp) {
      setClientKanbanStage(fromProp)
      if (fromProp !== 'prospeccao') {
        setSelectedCadence('')
      }
      return
    }

    let isCancelled = false
    async function fetchClientStage() {
      setLoadingClientStage(true)
      const supabase = createClient()
      const { data } = await supabase
        .from('clients')
        .select('kanban_stage')
        .eq('id', clientId)
        .single()

      if (!isCancelled) {
        const stage = (data?.kanban_stage as KanbanStage | undefined) ?? null
        setClientKanbanStage(stage)
        if (stage !== 'prospeccao') {
          setSelectedCadence('')
        }
        setLoadingClientStage(false)
      }
    }

    fetchClientStage()
    return () => {
      isCancelled = true
    }
  }, [clientId, clients])

  const filteredClients = useMemo(() => {
    const term = clientSearch.trim().toLowerCase()
    if (!term) return []

    const digitsTerm = term.replace(/\D/g, '')

    return clients
      .filter((c) => {
        const matchName = c.company_name.toLowerCase().includes(term)
        const matchCity = c.city ? c.city.toLowerCase().includes(term) : false
        const matchCnpj =
          digitsTerm.length > 0 && c.cnpj
            ? c.cnpj.replace(/\D/g, '').includes(digitsTerm)
            : c.cnpj
              ? c.cnpj.toLowerCase().includes(term)
              : false

        return matchName || matchCity || matchCnpj
      })
      .slice(0, 12)
  }, [clients, clientSearch])

  const filteredProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase()
    if (!term) return []

    return products
      .filter((p) => {
        const matchName = p.name.toLowerCase().includes(term)
        const matchSku = p.sku ? p.sku.toLowerCase().includes(term) : false
        const matchCategory = p.category.toLowerCase().includes(term)
        return matchName || matchSku || matchCategory
      })
      .slice(0, 12)
  }, [products, productSearch])

  const selectedClientObj = useMemo(
    () => clients.find((c) => c.id === clientId) ?? null,
    [clients, clientId]
  )

  function handleSelectClient(client: ClientSelectOption) {
    setClientId(client.id)
    setClientSearch(client.company_name)
    setSelectedCadence('')
    setIsClientDropdownOpen(false)
  }

  function handleClearClient() {
    setClientId('')
    setClientSearch('')
    setClientKanbanStage(null)
    setSelectedCadence('')
    setIsClientDropdownOpen(false)
  }

  // Itens iniciais (vazio na criação ou pré-carregado na edição)
  const [items, setItems] = useState<QuoteDraftItem[]>(() => {
    if (!initialQuote?.items?.length) return []
    return initialQuote.items.map((item) => ({
      tempId: item.id || crypto.randomUUID(),
      product_id: item.product_id ?? null,
      description: item.description,
      unit: item.unit || 'UN',
      quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
      unit_price_input: formatNumberToBrlInput(item.unit_price),
    }))
  })

  const [discountInput, setDiscountInput] = useState<string>(() =>
    initialQuote && Number(initialQuote.discount_amount) > 0
      ? formatNumberToBrlInput(initialQuote.discount_amount)
      : ''
  )

  // Condição de pagamento padronizada + suporte a personalizado
  const [paymentTermsOption, setPaymentTermsOption] = useState<string>(() => {
    if (!initialQuote) return '28 dias DDL (Boleto)'
    const existing = initialQuote.payment_terms ?? ''
    if (!existing) return '28 dias DDL (Boleto)'
    return PAYMENT_TERMS_OPTIONS.includes(existing) ? existing : 'OUTRO'
  })
  const [customPaymentTerms, setCustomPaymentTerms] = useState<string>(() => {
    const existing = initialQuote?.payment_terms ?? ''
    return existing && !PAYMENT_TERMS_OPTIONS.includes(existing)
      ? existing
      : ''
  })

  // Prazo de entrega padronizado + suporte a personalizado
  const [deliveryTimeOption, setDeliveryTimeOption] = useState<string>(() => {
    if (!initialQuote) return '5 a 7 dias úteis'
    const existing = initialQuote.delivery_time ?? ''
    if (!existing) return '5 a 7 dias úteis'
    return DELIVERY_TIME_OPTIONS.includes(existing) ? existing : 'OUTRO'
  })
  const [customDeliveryTime, setCustomDeliveryTime] = useState<string>(() => {
    const existing = initialQuote?.delivery_time ?? ''
    return existing && !DELIVERY_TIME_OPTIONS.includes(existing)
      ? existing
      : ''
  })

  const [validUntil, setValidUntil] = useState<string>(() => {
    if (initialQuote) {
      return initialQuote.valid_until
        ? initialQuote.valid_until.slice(0, 10)
        : ''
    }
    const date = new Date()
    date.setDate(date.getDate() + 15)
    return date.toISOString().slice(0, 10)
  })

  const [notes, setNotes] = useState<string>(initialQuote?.notes ?? '')

  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  function handleSelectProductFromCatalog(product: ProductRecord) {
    const formattedPrice = formatNumberToBrlInput(Number(product.base_price))

    setItems((prev) => [
      ...prev,
      {
        tempId: crypto.randomUUID(),
        product_id: product.id,
        description: product.sku
          ? `[${product.sku}] ${product.name}`
          : product.name,
        unit: product.unit,
        quantity: 1,
        unit_price_input: formattedPrice,
      },
    ])

    setProductSearch('')
    setIsProductDropdownOpen(false)
  }

  function handleAddCustomItem() {
    setItems((prev) => [
      ...prev,
      {
        tempId: crypto.randomUUID(),
        product_id: null,
        description: '',
        unit: 'UN',
        quantity: 1,
        unit_price_input: '0,00',
      },
    ])
  }

  function updateItem(tempId: string, patch: Partial<QuoteDraftItem>) {
    setItems((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    )
  }

  function removeItem(tempId: string) {
    setItems((prev) => prev.filter((item) => item.tempId !== tempId))
  }

  const subtotal = items.reduce((acc, item) => {
    const unitPrice = parseCurrencyInput(item.unit_price_input)
    const qty = Number(item.quantity) || 0
    return acc + unitPrice * qty
  }, 0)

  const discountAmount = Math.min(parseCurrencyInput(discountInput), subtotal)
  const totalAmount = Math.max(subtotal - discountAmount, 0)

  const requiresCadenceSelection = clientKanbanStage === 'prospeccao'

  async function syncClientStageAndTimeline(
    supabase: ReturnType<typeof createClient>,
    quoteNumber: number
  ): Promise<boolean> {
    const clientUpdate: Record<string, string> = {}
    const supabaseClient = createClient()
    const { data: currentClient, error: clientReadError } = await supabaseClient
      .from('clients').select('owner_id').eq('id', clientId).single()
    if (clientReadError || !currentClient) {
      setErrorMsg(`Não foi possível validar o responsável do cliente: ${clientReadError?.message ?? 'cliente não encontrado'}`)
      return false
    }
    if (currentUser.role === 'vendedor' && currentClient.owner_id && currentClient.owner_id !== currentUser.id) return true

    if (currentUser.role === 'vendedor') {
      clientUpdate.owner_id = currentUser.id
    }

    if (requiresCadenceSelection && selectedCadence) {
      clientUpdate.kanban_stage = selectedCadence
    }

    if (Object.keys(clientUpdate).length > 0) {
      const { error } = await supabase.from('clients').update(clientUpdate).eq('id', clientId)
      if (error) {
        setErrorMsg(`Não foi possível atualizar o cliente: ${error.message}`)
        return false
      }
    }

    if (requiresCadenceSelection && selectedCadence) {
      const cadenceLabel =
        POST_QUOTE_CADENCE_OPTIONS.find((opt) => opt.key === selectedCadence)
          ?.label ?? selectedCadence

      await supabase.from('client_timeline').insert({
        client_id: clientId,
        user_id: currentUser.id,
        event_type: 'mudanca_etapa',
        description: `Cliente movido automaticamente de Prospecção para ${cadenceLabel} ao receber a proposta #ORC-${String(quoteNumber).padStart(4, '0')}.`,
      })
    }
    return true
  }

  async function handleSubmit(targetStatus?: QuoteStatus) {
    setErrorMsg(null)

    if (!clientId) {
      setErrorMsg(
        'Busque e selecione um cliente na lista antes de salvar a proposta.'
      )
      return
    }
    if (requiresCadenceSelection && !selectedCadence) {
      setErrorMsg(
        'Este cliente está em Prospecção. Selecione a cadência de contato (Mensal, Trimestral ou Semestral) para movê-lo no Kanban.'
      )
      return
    }
    if (items.length === 0) {
      setErrorMsg('Adicione pelo menos um produto ou serviço na proposta.')
      return
    }
    if (items.some((i) => !i.description.trim() || i.quantity <= 0)) {
      setErrorMsg(
        'Preencha a descrição e a quantidade válida de todos os itens.'
      )
      return
    }

    const finalPaymentTerms =
      paymentTermsOption === 'OUTRO'
        ? customPaymentTerms.trim()
        : paymentTermsOption

    const finalDeliveryTime =
      deliveryTimeOption === 'OUTRO'
        ? customDeliveryTime.trim()
        : deliveryTimeOption

    setSaving(true)
    const supabase = createClient()

    // =====================================================================
    // FLUXO DE EDIÇÃO DE PROPOSTA EXISTENTE
    // =====================================================================
    if (isEditing && initialQuote) {
      const nextStatus = targetStatus ?? initialQuote.status

      const { error: updateError } = await supabase
        .from('quotes')
        .update({
          client_id: clientId,
          status: nextStatus,
          subtotal,
          discount_amount: discountAmount,
          total_amount: totalAmount,
          payment_terms: finalPaymentTerms || null,
          delivery_time: finalDeliveryTime || null,
          valid_until: validUntil || null,
          notes: notes.trim() || null,
        })
        .eq('id', initialQuote.id)

      if (updateError) {
        setErrorMsg(`Erro ao atualizar a proposta: ${updateError.message}`)
        setSaving(false)
        return
      }

      const { error: deleteItemsError } = await supabase
        .from('quote_items')
        .delete()
        .eq('quote_id', initialQuote.id)

      if (deleteItemsError) {
        setErrorMsg(
          `Erro ao atualizar os itens da proposta: ${deleteItemsError.message}`
        )
        setSaving(false)
        return
      }

      const itemsPayload = items.map((item) => {
        const unitPrice = parseCurrencyInput(item.unit_price_input)
        const qty = Math.max(1, Math.round(Number(item.quantity) || 1))
        return {
          quote_id: initialQuote.id,
          product_id: item.product_id,
          description: item.description.trim(),
          unit: item.unit,
          quantity: qty,
          unit_price: unitPrice,
          total_price: Number((unitPrice * qty).toFixed(2)),
        }
      })

      const { error: insertItemsError } = await supabase
        .from('quote_items')
        .insert(itemsPayload)

      if (insertItemsError) {
        setErrorMsg(
          `Cabeçalho salvo, mas houve erro ao gravar os itens atualizados: ${insertItemsError.message}`
        )
        setSaving(false)
        return
      }

      if (!(await syncClientStageAndTimeline(supabase, initialQuote.quote_number))) {
        setSaving(false)
        return
      }

      await supabase.from('client_timeline').insert({
        client_id: clientId,
        user_id: currentUser.id,
        event_type: 'nota',
        description: `Proposta Comercial #ORC-${String(initialQuote.quote_number).padStart(4, '0')} editada (${formatCurrency(totalAmount)}).`,
      })

      router.push(`/propostas/${initialQuote.id}`)
      router.refresh()
      return
    }

    // =====================================================================
    // FLUXO DE CRIAÇÃO DE NOVA PROPOSTA
    // =====================================================================
    const newStatus: QuoteStatus = targetStatus ?? 'rascunho'

    const { data: quoteData, error: quoteError } = await supabase
      .from('quotes')
      .insert({
        client_id: clientId,
        owner_id: currentUser.id,
        status: newStatus,
        subtotal,
        discount_amount: discountAmount,
        total_amount: totalAmount,
        payment_terms: finalPaymentTerms || null,
        delivery_time: finalDeliveryTime || null,
        valid_until: validUntil || null,
        notes: notes.trim() || null,
      })
      .select('id, quote_number')
      .single()

    if (quoteError || !quoteData) {
      setErrorMsg(
        `Erro ao salvar a proposta: ${quoteError?.message || 'Verifique os dados e tente novamente.'}`
      )
      setSaving(false)
      return
    }

    const itemsPayload = items.map((item) => {
      const unitPrice = parseCurrencyInput(item.unit_price_input)
      const qty = Math.max(1, Math.round(Number(item.quantity) || 1))
      return {
        quote_id: quoteData.id,
        product_id: item.product_id,
        description: item.description.trim(),
        unit: item.unit,
        quantity: qty,
        unit_price: unitPrice,
        total_price: Number((unitPrice * qty).toFixed(2)),
      }
    })

    const { error: itemsError } = await supabase
      .from('quote_items')
      .insert(itemsPayload)

    if (itemsError) {
      setErrorMsg(
        `A proposta foi criada, mas houve erro ao salvar os itens: ${itemsError.message}`
      )
      setSaving(false)
      return
    }

    if (!(await syncClientStageAndTimeline(supabase, quoteData.quote_number))) {
      setSaving(false)
      return
    }

    await supabase.from('client_timeline').insert({
      client_id: clientId,
      user_id: currentUser.id,
      event_type: 'nota',
      description: `Proposta Comercial #ORC-${String(quoteData.quote_number).padStart(4, '0')} criada (${formatCurrency(totalAmount)}).`,
    })

    router.push(`/propostas/${quoteData.id}`)
    router.refresh()
  }

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Navegação Superior */}
      <div className="flex items-center justify-between">
        <Link
          href={
            isEditing && initialQuote
              ? `/propostas/${initialQuote.id}`
              : '/propostas'
          }
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>
            {isEditing
              ? 'Cancelar e Voltar à Proposta'
              : 'Voltar para Propostas'}
          </span>
        </Link>

        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {isEditing && initialQuote
            ? `Editar Proposta #ORC-${String(initialQuote.quote_number).padStart(4, '0')}`
            : 'Nova Proposta Comercial'}
        </h1>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Bloco 1: Cliente e Condições */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#A855F7]" />
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            1. Cliente e Condições Comerciais
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Busca com Autocomplete em Tempo Real */}
          <div className="md:col-span-2 relative" ref={clientBoxRef}>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs text-[#94A3B8]">
                Cliente Destinatário *
              </label>
              {selectedClientObj && (
                <span className="text-[11px] text-emerald-400 inline-flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  Cliente selecionado
                  {selectedClientObj.cnpj
                    ? ` • CNPJ: ${selectedClientObj.cnpj}`
                    : ''}
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={clientSearch}
                onFocus={() => {
                  if (clientSearch.trim().length > 0 && !selectedClientObj) {
                    setIsClientDropdownOpen(true)
                  }
                }}
                onChange={(e) => {
                  const val = e.target.value
                  setClientSearch(val)
                  setIsClientDropdownOpen(val.trim().length > 0)
                  if (
                    selectedClientObj &&
                    val !== selectedClientObj.company_name
                  ) {
                    setClientId('')
                    setClientKanbanStage(null)
                    setSelectedCadence('')
                  }
                }}
                placeholder="Digite o nome da empresa, CNPJ ou cidade para buscar..."
                className={`w-full h-10 pl-10 pr-10 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border text-sm text-slate-900 dark:text-white placeholder:text-slate-600 focus:outline-none transition ${ selectedClientObj ? 'border-emerald-500/40 focus:border-[#7C3AED]' : 'border-[#1E1C2E] focus:border-[#7C3AED]' }`}
              />

              {clientSearch && (
                <button
                  type="button"
                  onClick={handleClearClient}
                  title="Limpar busca"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Lista Suspensa de Sugestões de Clientes */}
            {isClientDropdownOpen && clientSearch.trim().length > 0 && (
              <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl max-h-64 overflow-y-auto divide-y divide-[#1E1C2E]">
                {filteredClients.length === 0 ? (
                  <div className="px-4 py-3.5 text-xs text-[#94A3B8] flex items-center justify-between">
                    <span>
                      Nenhum cliente encontrado para &ldquo;{clientSearch}&rdquo;.
                    </span>
                    <Link
                      href="/clientes"
                      className="text-[#A855F7] hover:underline font-medium"
                    >
                      Cadastrar cliente →
                    </Link>
                  </div>
                ) : (
                  filteredClients.map((c) => {
                    const isSelected = c.id === clientId
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectClient(c)}
                        className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition cursor-pointer ${ isSelected ? 'bg-[#7C3AED]/15 text-slate-900 dark:text-white' : 'hover:bg-slate-100 dark:hover:bg-[#1A1829] text-slate-200' }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">
                            {c.company_name}
                          </p>
                          <p className="text-[11px] text-[#94A3B8] truncate">
                            {[
                              c.cnpj ? `CNPJ: ${c.cnpj}` : null,
                              c.city
                                ? `${c.city}${c.state ? `/${c.state}` : ''}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || 'Sem CNPJ/Cidade informados'}
                          </p>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 text-[#A855F7] shrink-0" />
                        )}
                      </button>
                    )
                  })
                )}
              </div>
            )}
          </div>

          {/* Seletor Condicional de Cadência quando o cliente está em Prospecção */}
          {clientId && !loadingClientStage && requiresCadenceSelection && (
            <div className="md:col-span-2 rounded-xl bg-[#7C3AED]/10 border border-[#7C3AED]/40 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <CalendarClock className="w-4 h-4 text-[#A855F7] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Cliente em Prospecção — Definir Cadência de Contato *
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Escolha a periodicidade de acompanhamento para mover este
                    cliente automaticamente no Kanban ao salvar a proposta:
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {POST_QUOTE_CADENCE_OPTIONS.map((option) => {
                  const isChosen = selectedCadence === option.key
                  return (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => setSelectedCadence(option.key)}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${ isChosen ? 'bg-[#7C3AED] border-[#A855F7] text-slate-900 dark:text-white shadow-md shadow-[#7C3AED]/25' : 'bg-slate-50 dark:bg-[#0B0A10] border-[#1E1C2E] hover:border-[#7C3AED]/50 text-slate-200' }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold">
                          {option.label}
                        </span>
                        {isChosen && <Check className="w-3.5 h-3.5 text-slate-900 dark:text-white" />}
                      </div>
                      <p
                        className={`text-[11px] mt-0.5 ${ isChosen ? 'text-purple-100' : 'text-[#94A3B8]' }`}
                      >
                        {option.hint}
                      </p>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Condição de Pagamento */}
          <div className="space-y-2">
            <label className="block text-xs text-[#94A3B8]">
              Condição de Pagamento
            </label>
            <select
              value={paymentTermsOption}
              onChange={(e) => setPaymentTermsOption(e.target.value)}
              className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
            >
              {PAYMENT_TERMS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'OUTRO' ? 'Outra condição (personalizar)...' : opt}
                </option>
              ))}
            </select>

            {paymentTermsOption === 'OUTRO' && (
              <input
                type="text"
                value={customPaymentTerms}
                onChange={(e) => setCustomPaymentTerms(e.target.value)}
                placeholder="Digite a condição de pagamento personalizada..."
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#7C3AED]/60 text-sm text-slate-900 dark:text-white"
              />
            )}
          </div>

          {/* Prazo de Entrega e Validade */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="block text-xs text-[#94A3B8]">
                Prazo de Entrega / Execução
              </label>
              <select
                value={deliveryTimeOption}
                onChange={(e) => setDeliveryTimeOption(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
              >
                {DELIVERY_TIME_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt === 'OUTRO' ? 'Outro prazo...' : opt}
                  </option>
                ))}
              </select>

              {deliveryTimeOption === 'OUTRO' && (
                <input
                  type="text"
                  value={customDeliveryTime}
                  onChange={(e) => setCustomDeliveryTime(e.target.value)}
                  placeholder="Ex: 25 dias corridos"
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#7C3AED]/60 text-sm text-slate-900 dark:text-white"
                />
              )}
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-2">
                Validade da Proposta
              </label>
              <input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bloco 2: Itens da Proposta */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-[#A855F7]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              2. Produtos e Serviços da Proposta
            </h2>
          </div>

          <button
            type="button"
            onClick={handleAddCustomItem}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar Item Avulso</span>
          </button>
        </div>

        {/* Busca Inteligente de Produtos e Serviços do Catálogo */}
        <div className="relative" ref={productBoxRef}>
          <div className="relative">
            <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={productSearch}
              onFocus={() => {
                if (productSearch.trim().length > 0) {
                  setIsProductDropdownOpen(true)
                }
              }}
              onChange={(e) => {
                const val = e.target.value
                setProductSearch(val)
                setIsProductDropdownOpen(val.trim().length > 0)
              }}
              placeholder="Digite o SKU, nome do produto ou serviço do catálogo para adicionar..."
              className="w-full h-10 pl-10 pr-10 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED] transition"
            />

            {productSearch && (
              <button
                type="button"
                onClick={() => {
                  setProductSearch('')
                  setIsProductDropdownOpen(false)
                }}
                title="Limpar busca"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Lista Suspensa de Sugestões de Produtos/Serviços */}
          {isProductDropdownOpen && productSearch.trim().length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl max-h-64 overflow-y-auto divide-y divide-[#1E1C2E]">
              {filteredProducts.length === 0 ? (
                <div className="px-4 py-3.5 text-xs text-[#94A3B8] flex items-center justify-between">
                  <span>
                    Nenhum produto ou serviço encontrado para &ldquo;{productSearch}&rdquo;.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsProductDropdownOpen(false)
                      handleAddCustomItem()
                    }}
                    className="text-[#A855F7] hover:underline font-medium cursor-pointer"
                  >
                    + Inserir como item avulso
                  </button>
                </div>
              ) : (
                filteredProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectProductFromCatalog(p)}
                    className="w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-slate-100 dark:hover:bg-[#1A1829] text-slate-200 transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {p.sku && (
                          <span className="font-mono text-xs text-[#A855F7] mr-1.5">
                            [{p.sku}]
                          </span>
                        )}
                        {p.name}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] truncate">
                        {p.category} • Unidade: {p.unit}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-semibold text-emerald-400">
                        {formatCurrency(p.base_price)}
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded bg-[#7C3AED]/20 text-[#A855F7] font-medium">
                        + Adicionar
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Lista de Itens Adicionados */}
        {items.length === 0 ? (
          <div className="py-10 text-center rounded-xl border border-dashed border-[#1E1C2E] text-xs text-[#94A3B8]">
            Digite no campo acima para buscar um produto ou serviço do catálogo, ou clique em{' '}
            <strong className="text-slate-900 dark:text-white">Adicionar Item Avulso</strong>.
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((item, idx) => {
              const unitVal = parseCurrencyInput(item.unit_price_input)
              const lineTotal = unitVal * (Number(item.quantity) || 0)

              return (
                <div
                  key={item.tempId}
                  className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-5">
                    <label className="block text-[11px] text-[#94A3B8] mb-1">
                      Item #{idx + 1} — Descrição *
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        updateItem(item.tempId, { description: e.target.value })
                      }
                      placeholder="Descrição do produto ou serviço..."
                      className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="md:col-span-1">
                    <label className="block text-[11px] text-[#94A3B8] mb-1">
                      Unid.
                    </label>
                    <select
                      value={item.unit}
                      onChange={(e) =>
                        updateItem(item.tempId, { unit: e.target.value })
                      }
                      className="w-full h-9 px-1.5 text-center rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                    >
                      {PRODUCT_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[#94A3B8] mb-1">
                      Qtd.
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => {
                        const parsed = Math.max(
                          1,
                          Math.floor(Number(e.target.value) || 1)
                        )
                        updateItem(item.tempId, { quantity: parsed })
                      }}
                      className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] text-[#94A3B8] mb-1">
                      Valor Unit. (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={item.unit_price_input}
                      onChange={(e) =>
                        updateItem(item.tempId, {
                          unit_price_input: formatCurrencyInput(e.target.value),
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-3 h-9">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {formatCurrency(lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeItem(item.tempId)}
                      title="Remover item"
                      className="text-slate-600 dark:text-slate-600 dark:text-slate-400 hover:text-red-400 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Bloco 3: Observações e Totais */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <div className="md:col-span-7 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-4 h-4 text-[#A855F7]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              3. Observações Técnicas / Garantia
            </h2>
          </div>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex: Frete FOB Curitiba. Certificados de eficiência NBR 16101 / EN 1822 acompanham o fornecimento..."
            className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
          />
        </div>

        <div className="md:col-span-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#94A3B8]">Subtotal dos Itens</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {formatCurrency(subtotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-[#94A3B8]">Desconto (R$)</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="0,00"
                value={discountInput}
                onChange={(e) =>
                  setDiscountInput(formatCurrencyInput(e.target.value))
                }
                className="w-32 h-9 px-3 text-right rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="pt-3 border-t border-[#1E1C2E] flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900 dark:text-white">
                Valor Total Líquido
              </span>
              <span className="text-xl font-bold text-emerald-400">
                {formatCurrency(totalAmount)}
              </span>
            </div>
          </div>

          {isEditing ? (
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Link
                href={`/propostas/${initialQuote?.id}`}
                className="h-10 px-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white inline-flex items-center justify-center transition"
              >
                Cancelar
              </Link>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit()}
                className="flex-1 h-10 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-xs font-semibold text-slate-900 dark:text-white inline-flex items-center justify-center gap-1.5 shadow-lg shadow-[#7C3AED]/25 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span>Salvar Alterações</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit('rascunho')}
                className="flex-1 h-10 px-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-xs font-medium text-slate-900 dark:text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5 text-[#A855F7]" />
                <span>Salvar Rascunho</span>
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => handleSubmit('enviada')}
                className="flex-1 h-10 px-4 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-xs font-medium text-slate-900 dark:text-white inline-flex items-center justify-center gap-1.5 shadow-lg shadow-[#7C3AED]/25 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Emitir Proposta</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
