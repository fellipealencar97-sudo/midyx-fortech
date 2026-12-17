import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { ClientsBoard } from '@/components/clients/ClientsBoard'
import type { ClientRecord } from '@/types/client'

interface ClientesPageProps {
  searchParams: Promise<{ q?: string; novo?: string }>
}

export default async function ClientesPage({ searchParams }: ClientesPageProps) {
  const profile = await requireUserProfile()
  const supabase = await createClient()
  const params = await searchParams

  const clientsQuery = supabase
    .from('clients')
    .select('*, profiles:owner_id(full_name)')
    .eq('status', 'ativo')
    .order('updated_at', { ascending: false })

  const openQuotesQuery = supabase
    .from('quotes')
    .select('client_id')
    .in('status', ['rascunho', 'enviada'])

  const [
    { data: clientsData },
    { data: openQuotesData },
    { data: sellersData },
  ] = await Promise.all([
    clientsQuery,
    openQuotesQuery,
    profile.role !== 'vendedor'
      ? supabase
          .from('profiles')
          .select('id, full_name, role')
          .eq('active', true)
          .order('full_name')
      : Promise.resolve({ data: [] }),
  ])

  const openQuotesMap = new Map<string, number>()
  for (const quote of openQuotesData ?? []) {
    if (!quote.client_id) continue
    openQuotesMap.set(
      quote.client_id,
      (openQuotesMap.get(quote.client_id) ?? 0) + 1
    )
  }

  const enrichedClients: ClientRecord[] = ((clientsData ?? []) as ClientRecord[]).map(
    (client) => ({
      ...client,
      open_quotes_count: openQuotesMap.get(client.id) ?? 0,
    })
  )

  return (
    <ClientsBoard
      initialClients={enrichedClients}
      currentUser={profile}
      sellers={sellersData ?? []}
      initialSearch={params.q ?? ''}
      openNewOnMount={params.novo === '1'}
    />
  )
}
