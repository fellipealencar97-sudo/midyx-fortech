import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { QuotesBoard } from '@/components/quotes/QuotesBoard'
import type { QuoteListItem } from '@/types/commercial'

export default async function PropostasPage() {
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

  const { data: quotes } = await query

  return (
    <QuotesBoard
      initialQuotes={(quotes ?? []) as QuoteListItem[]}
      currentUser={profile}
    />
  )
}