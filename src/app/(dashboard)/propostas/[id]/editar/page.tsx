import { notFound, redirect } from 'next/navigation'
import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import {
  NewQuoteForm,
  type ClientSelectOption,
  type EditableQuoteData,
} from '@/components/quotes/NewQuoteForm'
import type { ProductRecord, QuoteStatus } from '@/types/commercial'

interface EditQuotePageProps {
  params: Promise<{ id: string }>
}

export default async function EditQuotePage({ params }: EditQuotePageProps) {
  const { id } = await params
  const profile = await requireUserProfile()
  const supabase = await createClient()

  let quoteQuery = supabase.from('quotes').select('*').eq('id', id)

  if (profile.role === 'vendedor') {
    quoteQuery = quoteQuery.eq('owner_id', profile.id)
  }

  const { data: quote, error } = await quoteQuery.single()

  if (error || !quote) {
    notFound()
  }

  // Propostas já aprovadas e convertidas em venda não podem ser editadas
  if (quote.status === 'aprovada') {
    redirect(`/propostas/${quote.id}`)
  }

  const [{ data: quoteItems }, { data: clients }, { data: products }] =
    await Promise.all([
      supabase
        .from('quote_items')
        .select('*')
        .eq('quote_id', quote.id)
        .order('id', { ascending: true }),
      supabase
        .from('clients')
        .select('id, company_name, cnpj, city, state')
        .order('company_name', { ascending: true }),
      supabase
        .from('products')
        .select('*')
        .eq('active', true)
        .order('category', { ascending: true })
        .order('name', { ascending: true }),
    ])

  const editableQuote: EditableQuoteData = {
    id: quote.id,
    quote_number: quote.quote_number,
    client_id: quote.client_id,
    status: quote.status as QuoteStatus,
    discount_amount: Number(quote.discount_amount ?? 0),
    payment_terms: quote.payment_terms,
    delivery_time: quote.delivery_time,
    valid_until: quote.valid_until,
    notes: quote.notes,
    items: (quoteItems ?? []).map((item) => ({
      id: item.id,
      product_id: item.product_id ?? null,
      description: item.description,
      unit: item.unit || 'UN',
      quantity: Number(item.quantity ?? 1),
      unit_price: Number(item.unit_price ?? 0),
    })),
  }

  return (
    <NewQuoteForm
      clients={(clients ?? []) as ClientSelectOption[]}
      products={(products ?? []) as ProductRecord[]}
      currentUser={profile}
      initialQuote={editableQuote}
    />
  )
}