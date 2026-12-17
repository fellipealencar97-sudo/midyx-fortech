import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { ClientsBoard } from '@/components/clients/ClientsBoard'
import type { ClientRecord } from '@/types/client'

interface ClientesPageProps {
  searchParams: Promise<{ q?: string; novo?: string; vendedor?: string }>
}

export default async function ClientesPage({ searchParams }: ClientesPageProps) {
  const profile = await requireUserProfile()
  const supabase = await createClient()
  const params = await searchParams
  const canViewTeam = profile.role === 'admin' || profile.role === 'gerente'
  const selectedSellerId = canViewTeam && params.vendedor && params.vendedor !== 'todos' ? params.vendedor : null

  const clientsQuery = supabase
    .from('clients')
    .select('*, profiles:owner_id(full_name)')
    .eq('status', 'ativo')
    .order('updated_at', { ascending: false })

  const openQuotesQuery = supabase
    .from('quotes')
    .select('client_id')
    .in('status', ['rascunho', 'enviada'])

  let pendingTasksQuery = supabase.from('tasks').select('client_id').eq('status', 'pendente').not('client_id', 'is', null)
  if (profile.role === 'vendedor') pendingTasksQuery = pendingTasksQuery.eq('assigned_to', profile.id)
  else if (selectedSellerId) pendingTasksQuery = pendingTasksQuery.eq('assigned_to', selectedSellerId)

  if (profile.role === 'vendedor') clientsQuery.eq('owner_id', profile.id)
  else if (selectedSellerId) clientsQuery.eq('owner_id', selectedSellerId)

  const [
    { data: clientsData },
    { data: openQuotesData },
    { data: pendingTasksData },
    { data: sellersData },
  ] = await Promise.all([
    clientsQuery,
    openQuotesQuery,
    pendingTasksQuery,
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
      pendingTaskClientIds={(pendingTasksData ?? []).map((task) => task.client_id).filter((id): id is string => Boolean(id))}
    />
  )
}
