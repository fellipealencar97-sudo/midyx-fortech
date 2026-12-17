import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { QuotesBoard } from '@/components/quotes/QuotesBoard'
import type { QuoteListItem } from '@/types/commercial'

export default async function PropostasPage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const profile = await requireUserProfile()
  const supabase = await createClient()

  let query = supabase
    .from('quotes')
    .select(
      '*, clients(company_name, city, state), profiles:owner_id(full_name)'
    )
    .order('created_at', { ascending: false })

  if (profile.role === 'vendedor') {
    query = query.eq('owner_id', profile.id)
  }

  const params = await searchParams
  const { data: quotes } = await query
  const clientId = params.cliente
  const { data: initialClient } = clientId ? await supabase.from('clients').select('id, company_name').eq('id', clientId).maybeSingle() : { data: null }

  return (
    <QuotesBoard
      initialQuotes={(quotes ?? []) as QuoteListItem[]}
      currentUser={profile}
      initialClientId={clientId ?? null}
      initialClient={initialClient}
    />
  )
}
