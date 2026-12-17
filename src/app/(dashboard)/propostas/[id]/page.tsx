import { notFound } from 'next/navigation'
import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import {
  QuoteDetailView,
  type QuoteFullDetail,
  type QuoteItemDetail,
} from '@/components/quotes/QuoteDetailView'

interface QuoteDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function QuoteDetailPage({
  params,
}: QuoteDetailPageProps) {
  const { id } = await params
  await requireUserProfile()
  const supabase = await createClient()

  const [{ data: quoteData, error }, { data: itemsData }] = await Promise.all([
    supabase
      .from('quotes')
      .select(
        '*, clients(company_name, trade_name, cnpj, phone, email, city, state), profiles:owner_id(full_name)'
      )
      .eq('id', id)
      .single(),
    supabase
      .from('quote_items')
      .select('*')
      .eq('quote_id', id)
      .order('id', { ascending: true }),
  ])

  if (error || !quoteData) {
    notFound()
  }

  return (
    <QuoteDetailView
      initialQuote={quoteData as unknown as QuoteFullDetail}
      items={(itemsData ?? []) as QuoteItemDetail[]}
    />
  )
}