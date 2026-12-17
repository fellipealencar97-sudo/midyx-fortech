import { notFound } from 'next/navigation'
import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import {
  SaleDetailView,
  type SaleDetailData,
} from '@/components/sales/SaleDetailView'

interface SaleDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function SaleDetailPage({ params }: SaleDetailPageProps) {
  const { id } = await params
  const profile = await requireUserProfile()
  const supabase = await createClient()

  let query = supabase
    .from('sales')
    .select(
      `
      *,
      clients (
        id,
        company_name,
        trade_name,
        cnpj,
        phone,
        email,
        city,
        state
      ),
      quotes (
        id,
        quote_number
      ),
      profiles:owner_id (
        full_name,
        commission_rate
      )
    `
    )
    .eq('id', id)

  if (profile.role === 'vendedor') {
    query = query.eq('owner_id', profile.id)
  }

  const { data: sale, error } = await query.single()

  if (error || !sale) {
    notFound()
  }

  const clientObj = Array.isArray(sale.clients)
    ? sale.clients[0]
    : sale.clients
  const quoteObj = Array.isArray(sale.quotes) ? sale.quotes[0] : sale.quotes
  const ownerObj = Array.isArray(sale.profiles)
    ? sale.profiles[0]
    : sale.profiles

  let quoteItems: any[] = []
  if (sale.quote_id) {
    const { data: itemsData } = await supabase
      .from('quote_items')
      .select('*')
      .eq('quote_id', sale.quote_id)
      .order('id', { ascending: true })

    quoteItems = itemsData ?? []
  }

  const formattedSale: SaleDetailData = {
    id: sale.id,
    sale_number: sale.sale_number,
    quote_id: sale.quote_id,
    status: sale.status,
    total_amount: Number(sale.total_amount ?? 0),
    commission_amount:
      sale.commission_amount !== null && sale.commission_amount !== undefined
        ? Number(sale.commission_amount)
        : null,
    payment_terms: sale.payment_terms,
    delivery_time: sale.delivery_time,
    invoice_number: sale.invoice_number,
    notes: sale.notes,
    closed_at: sale.closed_at,
    client: clientObj ?? null,
    quote: quoteObj ?? null,
    owner: ownerObj ?? null,
  }

  return <SaleDetailView initialSale={formattedSale} quoteItems={quoteItems} />
}