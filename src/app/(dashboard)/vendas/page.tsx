import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { SalesListClient, type SaleRow } from '@/components/sales/SalesListClient'

export const dynamic = 'force-dynamic'

export default async function SalesPage() {
  const profile = await requireUserProfile()
  const supabase = await createClient()

  let query = supabase
    .from('sales')
    .select(
      `
      id,
      sale_number,
      quote_id,
      client_id,
      owner_id,
      status,
      total_amount,
      payment_terms,
      delivery_time,
      invoice_number,
      notes,
      closed_at,
      clients (
        id,
        company_name,
        cnpj,
        city,
        state
      ),
      quotes (
        id,
        quote_number
      )
    `
    )
    .order('closed_at', { ascending: false })

  if (profile.role === 'vendedor') {
    query = query.eq('owner_id', profile.id)
  }

  const { data: salesData } = await query

  const sales: SaleRow[] = (salesData ?? []).map((row: any) => ({
    id: row.id,
    sale_number: row.sale_number,
    quote_id: row.quote_id,
    client_id: row.client_id,
    status: row.status || 'faturamento_pendente',
    total_amount: Number(row.total_amount) || 0,
    payment_terms: row.payment_terms ?? null,
    delivery_time: row.delivery_time ?? null,
    invoice_number: row.invoice_number ?? null,
    notes: row.notes ?? null,
    closed_at: row.closed_at,
    client: Array.isArray(row.clients) ? row.clients[0] ?? null : row.clients ?? null,
    quote: Array.isArray(row.quotes) ? row.quotes[0] ?? null : row.quotes ?? null,
  }))

  return <SalesListClient initialSales={sales} />
}