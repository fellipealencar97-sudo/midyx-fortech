import { notFound } from 'next/navigation'
import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import {
  ClientProfile360,
  type ContactItem,
  type TimelineItem,
  type ClientQuoteSummary,
  type ClientSaleSummary,
} from '@/components/clients/ClientProfile360'
import type { ClientRecord } from '@/types/client'

interface ClientDetailPageProps {
  params: Promise<{ id: string }>
}

export default async function ClientDetailPage({ params }: ClientDetailPageProps) {
  const { id } = await params
  const profile = await requireUserProfile()
  const supabase = await createClient()
  const canAssignTasks = profile.role === 'admin' || profile.role === 'gerente'

  const [
    { data: clientData, error: clientError },
    { data: contactsData },
    { data: timelineData },
    { data: quotesData },
    { data: salesData },
    { data: teamData },
  ] = await Promise.all([
    supabase
      .from('clients')
      .select('*, profiles:owner_id(full_name)')
      .eq('id', id)
      .single(),
    supabase
      .from('client_contacts')
      .select('*')
      .eq('client_id', id)
      .order('is_primary', { ascending: false }),
    supabase
      .from('client_timeline')
      .select('*, profiles:user_id(full_name)')
      .eq('client_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('quotes')
      .select('id, quote_number, status, total_amount, created_at')
      .eq('client_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('sales')
      .select('id, sale_number, status, total_amount, closed_at')
      .eq('client_id', id)
      .order('closed_at', { ascending: false }),
    canAssignTasks
      ? supabase.from('profiles').select('id, full_name, role').eq('active', true).order('full_name')
      : Promise.resolve({ data: [] }),
  ])

  if (clientError || !clientData) {
    notFound()
  }

  return (
    <ClientProfile360
      initialClient={clientData as ClientRecord}
      initialContacts={(contactsData ?? []) as ContactItem[]}
      initialTimeline={(timelineData ?? []) as TimelineItem[]}
      quotes={(quotesData ?? []) as ClientQuoteSummary[]}
      sales={(salesData ?? []) as ClientSaleSummary[]}
      currentUser={profile}
      teamMembers={(teamData ?? []) as { id: string; full_name: string; role: string }[]}
    />
  )
}
