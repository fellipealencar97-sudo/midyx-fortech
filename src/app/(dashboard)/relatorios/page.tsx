import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import {
  ReportsClient,
  type ReportSaleItem,
  type ReportQuoteItem,
  type ReportTeamMember,
  type ReportGoalItem,
} from '@/components/reports/ReportsClient'

export default async function RelatoriosPage() {
  const profile = await requireUserProfile()
  const supabase = await createClient()
  const isVendedor = profile.role === 'vendedor'

  let salesQuery = supabase
    .from('sales')
    .select('id, total_amount, commission_amount, closed_at, owner_id, clients(company_name)')
    .order('closed_at', { ascending: false })

  let quotesQuery = supabase
    .from('quotes')
    .select('id, total_amount, status, owner_id, created_at')

  let goalsQuery = supabase
    .from('sales_goals')
    .select('user_id, target_amount, reference_month')

  let teamQuery = supabase
    .from('profiles')
    .select('id, full_name, role, commission_rate, default_monthly_goal')
    .order('full_name', { ascending: true })

  if (isVendedor) {
    salesQuery = salesQuery.eq('owner_id', profile.id)
    quotesQuery = quotesQuery.eq('owner_id', profile.id)
    goalsQuery = goalsQuery.eq('user_id', profile.id)
    teamQuery = teamQuery.eq('id', profile.id)
  }

  const [
    { data: salesData },
    { data: quotesData },
    { data: goalsData },
    { data: teamData },
  ] = await Promise.all([salesQuery, quotesQuery, goalsQuery, teamQuery])

  const formattedSales: ReportSaleItem[] = (salesData ?? []).map((sale) => {
    const clientObj = Array.isArray(sale.clients) ? sale.clients[0] : sale.clients
    return {
      id: sale.id,
      total_amount: Number(sale.total_amount ?? 0),
      commission_amount:
        sale.commission_amount !== null && sale.commission_amount !== undefined
          ? Number(sale.commission_amount)
          : null,
      closed_at: sale.closed_at,
      owner_id: sale.owner_id,
      client_name: clientObj?.company_name || 'Cliente não identificado',
    }
  })

  const formattedQuotes: ReportQuoteItem[] = (quotesData ?? []).map((q) => ({
    id: q.id,
    total_amount: Number(q.total_amount ?? 0),
    status: q.status,
    owner_id: q.owner_id,
    created_at: q.created_at,
  }))

  const formattedGoals: ReportGoalItem[] = (goalsData ?? []).map((g) => ({
    user_id: g.user_id,
    target_amount: Number(g.target_amount ?? 0),
    reference_month: g.reference_month,
  }))

  const formattedTeam: ReportTeamMember[] = (teamData ?? []).map((m) => ({
    id: m.id,
    full_name: m.full_name,
    role: m.role,
    commission_rate: Number(m.commission_rate ?? 5),
    default_monthly_goal: Number(m.default_monthly_goal ?? 50000),
  }))

  return (
    <ReportsClient
      currentUser={{
        id: profile.id,
        full_name: profile.full_name,
        role: profile.role,
        commission_rate: Number(profile.commission_rate ?? 5),
        default_monthly_goal: Number(profile.default_monthly_goal ?? 50000),
      }}
      sales={formattedSales}
      quotes={formattedQuotes}
      team={formattedTeam}
      goals={formattedGoals}
    />
  )
}