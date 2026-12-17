import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import {
  NewQuoteForm,
  type ClientSelectOption,
} from '@/components/quotes/NewQuoteForm'
import type { ProductRecord } from '@/types/commercial'

interface NovaPropostaPageProps {
  searchParams: Promise<{ cliente?: string }>
}

export default async function NovaPropostaPage({
  searchParams,
}: NovaPropostaPageProps) {
  const { cliente } = await searchParams
  const profile = await requireUserProfile()
  const supabase = await createClient()

  const clientsQuery = supabase
    .from('clients')
    .select('id, company_name, cnpj, city, state')
    .order('company_name', { ascending: true })

  const [{ data: clients }, { data: products }] = await Promise.all([
    clientsQuery,
    supabase
      .from('products')
      .select('*')
      .eq('active', true)
      .order('category', { ascending: true })
      .order('name', { ascending: true }),
  ])

  return (
    <NewQuoteForm
      clients={(clients ?? []) as ClientSelectOption[]}
      products={(products ?? []) as ProductRecord[]}
      defaultClientId={cliente}
      currentUser={profile}
    />
  )
}