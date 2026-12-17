import Link from 'next/link'
import {
  TrendingUp,
  FileText,
  Users,
  CheckCircle2,
  Plus,
  ArrowUpRight,
  Target,
  Clock,
  AlertTriangle,
  Award,
} from 'lucide-react'
import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency, formatShortDate } from '@/lib/utils/format'
import {
  SalesComparisonChart,
  type MonthlySalesPoint,
} from '@/components/dashboard/SalesComparisonChart'
import { SellerFilterSelect } from '@/components/dashboard/SellerFilterSelect'
import { DailyTasksChecklist, type DailyTaskRow } from '@/components/dashboard/DailyTasksChecklist'
import type { KanbanStage } from '@/types/database'

const KANBAN_STAGE_META: { key: KanbanStage; label: string; color: string }[] = [
  { key: 'prospeccao', label: 'Prospecção', color: 'bg-slate-400' },
  { key: 'reativacao', label: 'Reativação', color: 'bg-amber-400' },
  { key: 'contato_mensal', label: 'Contato Mensal', color: 'bg-purple-400' },
  { key: 'contato_trimestral', label: 'Contato Trimestral', color: 'bg-violet-500' },
  { key: 'contato_semestral', label: 'Contato Semestral', color: 'bg-emerald-400' },
]

export default async function DashboardHomePage({ searchParams }: { searchParams: Promise<{ vendedor?: string }> }) {
  const profile = await requireUserProfile()
  const supabase = await createClient()
  const isVendedor = profile.role === 'vendedor'
  const canViewTeam = profile.role === 'admin' || profile.role === 'gerente'
  const params = await searchParams
  const selectedSellerParam = params.vendedor && params.vendedor !== 'todos' ? params.vendedor : null
  const { data: profileData } = canViewTeam ? await supabase.from('profiles').select('id, full_name, role, commission_rate, default_monthly_goal').eq('active', true).order('full_name') : { data: [] }
  const allowedProfiles = (profileData ?? []).filter((item) => profile.role === 'admin' || item.role === 'gerente' || item.role === 'vendedor')
  const sellers = allowedProfiles
  const selectedSellerId = selectedSellerParam && sellers.some((item) => item.id === selectedSellerParam) ? selectedSellerParam : null

  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() // 0-indexed
  const startOfMonthISO = new Date(currentYear, currentMonth, 1).toISOString()
  const sixMonthsAgoISO = new Date(currentYear, currentMonth - 5, 1).toISOString()

  // Queries paralelas respeitando RBAC
  let salesQuery = supabase
    .from('sales')
    .select('id, total_amount, commission_amount, closed_at, owner_id')
    .gte('closed_at', sixMonthsAgoISO)

  let quotesQuery = supabase
    .from('quotes')
    .select('id, total_amount, status, owner_id')
    .in('status', ['rascunho', 'enviada'])

  let clientsQuery = supabase
    .from('clients')
    .select('id, kanban_stage, status, owner_id')
    .eq('status', 'ativo')

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const tomorrowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  const todayStartISO = todayStart.toISOString()
  const tomorrowStartISO = tomorrowStart.toISOString()
  let tasksQuery = supabase
    .from('tasks')
    .select('id, title, due_date, task_type, priority, status, completed_at, client_id, assigned_to, profiles:assigned_to(full_name, role), clients(company_name)')
    .or(`and(status.eq.pendente,due_date.gte.${todayStartISO},due_date.lt.${tomorrowStartISO}),and(status.eq.concluida,completed_at.gte.${todayStartISO},completed_at.lt.${tomorrowStartISO}),and(status.eq.pendente,due_date.lt.${todayStartISO}),and(status.eq.pendente,due_date.gte.${tomorrowStartISO})`)
    .order('due_date', { ascending: true })
    .limit(100)

  let pendingTaskClientIdsQuery = supabase.from('tasks').select('client_id').eq('status', 'pendente').not('client_id', 'is', null)
  if (canViewTeam && selectedSellerId) pendingTaskClientIdsQuery = pendingTaskClientIdsQuery.eq('assigned_to', selectedSellerId)
  else if (profile.role === 'gerente' || profile.role === 'admin') pendingTaskClientIdsQuery = pendingTaskClientIdsQuery.in('assigned_to', allowedProfiles.map((item) => item.id))
  if (isVendedor) pendingTaskClientIdsQuery = pendingTaskClientIdsQuery.eq('assigned_to', profile.id)

  let clientsWithoutTasksQuery = supabase
    .from('clients')
    .select('id, company_name, kanban_stage, owner_id, profiles:owner_id(full_name, role)')
    .eq('status', 'ativo')
    .order('company_name')
  if (isVendedor) clientsWithoutTasksQuery = clientsWithoutTasksQuery.eq('owner_id', profile.id)
  if (canViewTeam && selectedSellerId) clientsWithoutTasksQuery = clientsWithoutTasksQuery.eq('owner_id', selectedSellerId)
  else if (profile.role === 'gerente') {
    const allowedOwnerIds = allowedProfiles.map((item) => item.id)
    clientsWithoutTasksQuery = allowedOwnerIds.length > 0
      ? clientsWithoutTasksQuery.or(`owner_id.in.(${allowedOwnerIds.join(',')}),owner_id.is.null`)
      : clientsWithoutTasksQuery.is('owner_id', null)
  }
  else if (profile.role === 'admin') clientsWithoutTasksQuery = clientsWithoutTasksQuery.or(`owner_id.in.(${allowedProfiles.map((item) => item.id).join(',')}),owner_id.is.null`)

  let goalsQuery = supabase
    .from('sales_goals')
    .select('target_amount, user_id, reference_month')
    .gte('reference_month', `${new Date(currentYear, currentMonth - 5, 1).toISOString().slice(0, 10)}`)
    .lte('reference_month', `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`)

  if (canViewTeam && selectedSellerId) {
    salesQuery = salesQuery.eq('owner_id', selectedSellerId)
    quotesQuery = quotesQuery.eq('owner_id', selectedSellerId)
    clientsQuery = clientsQuery.eq('owner_id', selectedSellerId)
    tasksQuery = tasksQuery.eq('assigned_to', selectedSellerId)
    goalsQuery = goalsQuery.eq('user_id', selectedSellerId)
  }
  if (!selectedSellerId && profile.role === 'gerente') {
    tasksQuery = tasksQuery.in('assigned_to', allowedProfiles.map((item) => item.id))
    clientsQuery = clientsQuery.in('owner_id', allowedProfiles.map((item) => item.id))
    goalsQuery = goalsQuery.in('user_id', allowedProfiles.map((item) => item.id))
  }

  if (isVendedor) {
    salesQuery = salesQuery.eq('owner_id', profile.id)
    quotesQuery = quotesQuery.eq('owner_id', profile.id)
    clientsQuery = clientsQuery.eq('owner_id', profile.id)
    tasksQuery = tasksQuery.eq('assigned_to', profile.id)
    goalsQuery = goalsQuery.eq('user_id', profile.id)
  }

  const [
    salesResult,
    openQuotesResult,
    activeClientsResult,
    pendingTasksResult,
    goalsResult,
    pendingTaskClientIdsResult,
    clientsWithoutTasksResult,
  ] = await Promise.all([salesQuery, quotesQuery, clientsQuery, tasksQuery, goalsQuery, pendingTaskClientIdsQuery, clientsWithoutTasksQuery])

  const { data: salesData } = salesResult
  const { data: openQuotesData } = openQuotesResult
  const { data: activeClientsData } = activeClientsResult
  const { data: pendingTasksData } = pendingTasksResult
  const { data: goalsData } = goalsResult
  const { data: pendingTaskClientIdsData } = pendingTaskClientIdsResult
  const { data: clientsWithoutTasksData } = clientsWithoutTasksResult

  const queryErrors = [
    salesResult.error,
    openQuotesResult.error,
    activeClientsResult.error,
    pendingTasksResult.error,
    goalsResult.error,
    pendingTaskClientIdsResult.error,
    clientsWithoutTasksResult.error,
  ].filter(Boolean)
  if (queryErrors.length > 0) {
    console.error('[Dashboard query error]', ...queryErrors)
  }

  const sales = salesData ?? []
  const openQuotes = openQuotesData ?? []
  const activeClients = activeClientsData ?? []
  const pendingTasks = pendingTasksData ?? []
  const dailyTasks: DailyTaskRow[] = pendingTasks.map((task: any) => {
    const client = Array.isArray(task.clients) ? task.clients[0] : task.clients
    const assignee = Array.isArray(task.profiles) ? task.profiles[0] : task.profiles
    return { id: task.id, title: task.title, due_date: task.due_date, task_type: task.task_type ?? 'follow_up', priority: task.priority ?? 'media', status: task.status ?? 'pendente', completed_at: task.completed_at ?? null, client_id: task.client_id ?? null, assigned_to: task.assigned_to ?? null, client_name: client?.company_name ?? null, assignee_name: canViewTeam ? assignee?.full_name ?? null : null }
  })
  const pendingClientIds = new Set((pendingTaskClientIdsData ?? []).map((task) => task.client_id).filter((id): id is string => Boolean(id)))
  const clientsWithoutTasks = (clientsWithoutTasksData ?? []).filter((client) => !pendingClientIds.has(client.id)).map((client: any) => {
    const owner = Array.isArray(client.profiles) ? client.profiles[0] : client.profiles
    return { id: client.id, company_name: client.company_name, kanban_stage: client.kanban_stage, owner_id: client.owner_id, owner_name: canViewTeam ? owner?.full_name ?? null : null }
  })

  // Métricas do mês atual
  const currentMonthSales = sales.filter((s) => s.closed_at >= startOfMonthISO)
  const monthlyRevenue = currentMonthSales.reduce(
    (acc, item) => acc + Number(item.total_amount ?? 0),
    0
  )
  const monthlyCommission = currentMonthSales.reduce(
    (acc, item) =>
      acc +
      Number(
        item.commission_amount ??
          (Number(item.total_amount ?? 0) * Number(profile.commission_rate ?? 5)) / 100
      ),
    0
  )

  const openQuotesTotal = openQuotes.reduce(
    (acc, q) => acc + Number(q.total_amount ?? 0),
    0
  )

  // Meta mensal consolidada (ou fallback para meta padrão do perfil)
  const currentReferenceMonth = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`
  const currentGoals = (goalsData ?? []).filter((g) => g.reference_month === currentReferenceMonth)
  const configuredGoal = currentGoals.reduce(
    (acc, g) => acc + Number(g.target_amount ?? 0),
    0
  )
  const monthlyGoalTarget =
    configuredGoal > 0 ? configuredGoal : canViewTeam ? sellers.filter((s) => !selectedSellerId || s.id === selectedSellerId).reduce((sum, s) => sum + Number(s.default_monthly_goal ?? 50000), 0) : Number(profile.default_monthly_goal || 50000)
  const goalProgressPercent =
    monthlyGoalTarget > 0 ? Math.min(Math.round((monthlyRevenue / monthlyGoalTarget) * 100), 100) : 0

  // Série dos últimos 6 meses para o Recharts
  const chartSeries: MonthlySalesPoint[] = []
  for (let i = 5; i >= 0; i--) {
    const refDate = new Date(currentYear, currentMonth - i, 1)
    const y = refDate.getFullYear()
    const m = refDate.getMonth()
    const label = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
      .format(refDate)
      .replace('.', '')
    const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1)

    const monthSum = sales
      .filter((s) => {
        const d = new Date(s.closed_at)
        return d.getFullYear() === y && d.getMonth() === m
      })
      .reduce((acc, s) => acc + Number(s.total_amount ?? 0), 0)

    chartSeries.push({
      monthLabel: capitalizedLabel,
      realizado: monthSum,
      meta: (() => {
        const ref = `${y}-${String(m + 1).padStart(2, '0')}-01`
        const monthGoals = (goalsData ?? []).filter((g) => g.reference_month === ref && (!selectedSellerId || g.user_id === selectedSellerId))
        const recorded = monthGoals.reduce((sum, g) => sum + Number(g.target_amount ?? 0), 0)
        return recorded || (canViewTeam ? sellers.filter((s) => !selectedSellerId || s.id === selectedSellerId).reduce((sum, s) => sum + Number(s.default_monthly_goal ?? 50000), 0) : Number(profile.default_monthly_goal || 50000))
      })(),
    })
  }

  // Distribuição do funil de cadência
  const totalClientsCount = activeClients.length
  const funnelDistribution = KANBAN_STAGE_META.map((stage) => {
    const count = activeClients.filter((c) => c.kanban_stage === stage.key).length
    const percent = totalClientsCount > 0 ? Math.round((count / totalClientsCount) * 100) : 0
    return { ...stage, count, percent }
  })

  return (
    <div className="space-y-6">
      {/* Banner Executivo + Ações Rápidas */}
      <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="pointer-events-none absolute -right-24 -top-24 w-96 h-96 rounded-full bg-[#7C3AED]/15 blur-3xl" />

        <div className="relative z-10 border-l-4 border-[#7C3AED] pl-4">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Olá, {profile.full_name.split(' ')[0]}!
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            {isVendedor
              ? 'Acompanhe sua carteira comercial, cadências de contato e metas do mês.'
              : 'Visão consolidada da operação comercial FILTRAMAX em tempo real.'}
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          {canViewTeam && <SellerFilterSelect sellers={sellers.map(({ id, full_name }) => ({ id, full_name }))} selectedSeller={selectedSellerId ?? 'todos'} />}
          <Link
            href="/clientes?novo=1"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1A1829] hover:bg-[#232036] border border-[#1E1C2E] text-sm font-medium text-slate-900 dark:text-white transition"
          >
            <Plus className="w-4 h-4 text-[#A855F7]" />
            <span>Novo Cliente</span>
          </Link>

          <Link
            href="/propostas/nova"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-slate-900 dark:text-white shadow-lg shadow-[#7C3AED]/25 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Proposta</span>
          </Link>
        </div>
      </div>

      <DailyTasksChecklist initialTasks={dailyTasks} currentUserId={profile.id} clientsWithoutTasks={clientsWithoutTasks} canViewTeam={canViewTeam} />

      {canViewTeam && (
        <section className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
          <div className="mb-5"><h2 className="text-base font-semibold text-slate-900 dark:text-white">Desempenho e Metas da Equipe</h2><p className="mt-1 text-xs text-[#94A3B8]">Resultados do mês atual por vendedor</p></div>
          <div className="space-y-4">
            {sellers.filter((seller) => !selectedSellerId || seller.id === selectedSellerId).map((seller) => {
              const sellerRevenue = currentMonthSales.filter((sale) => sale.owner_id === seller.id).reduce((sum, sale) => sum + Number(sale.total_amount ?? 0), 0)
              const goal = Number(currentGoals.find((item) => item.user_id === seller.id)?.target_amount ?? seller.default_monthly_goal ?? 50000)
              const percent = goal ? Math.min(Math.round(sellerRevenue / goal * 100), 100) : 0
              const sellerQuotes = openQuotes.filter((quote) => quote.owner_id === seller.id)
              const commission = currentMonthSales.filter((sale) => sale.owner_id === seller.id).reduce((sum, sale) => sum + Number(sale.commission_amount ?? (Number(sale.total_amount ?? 0) * Number(seller.commission_rate ?? 5) / 100)), 0)
              return <article key={seller.id} className="rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-medium text-slate-900 dark:text-white">{seller.full_name}</h3><p className="text-xs text-[#94A3B8]">Vendedor</p></div><div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-4"><span className="text-[#94A3B8]">Meta <b className="text-slate-900 dark:text-white">{formatCurrency(goal)}</b></span><span className="text-[#94A3B8]">Realizado <b className="text-slate-900 dark:text-white">{formatCurrency(sellerRevenue)}</b></span><span className="text-[#94A3B8]">Propostas <b className="text-slate-900 dark:text-white">{sellerQuotes.length}</b></span><span className="text-[#94A3B8]">Comissão estimada <b className="text-emerald-700 dark:text-emerald-300">{formatCurrency(commission)}</b></span></div></div><div className="mt-3 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-[#242137]"><div className="h-full rounded-full bg-[#7C3AED]" style={{ width: `${percent}%` }} /></div><span className="w-12 text-right text-xs text-slate-900 dark:text-white">{percent}%</span></div></article>
            })}
          </div>
        </section>
      )}

      {/* Linha 1: 4 Cards de KPIs Clicáveis */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <Link
          href="/vendas"
          className="block rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5 hover:border-[#7C3AED]/50 hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#161522] transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Faturamento (Mês)
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3">{formatCurrency(monthlyRevenue)}</p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            {currentMonthSales.length}{' '}
            {currentMonthSales.length === 1 ? 'pedido fechado' : 'pedidos fechados'} no mês
          </p>
        </Link>

        <Link
          href="/propostas"
          className="block rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5 hover:border-[#7C3AED]/50 hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#161522] transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Propostas em Aberto
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#A855F7]">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3">{formatCurrency(openQuotesTotal)}</p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            {openQuotes.length}{' '}
            {openQuotes.length === 1 ? 'proposta aguardando retorno' : 'propostas em negociação'}
          </p>
        </Link>

        <Link
          href="/clientes"
          className="block rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5 hover:border-[#7C3AED]/50 hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#161522] transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Carteira Ativa
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3">{totalClientsCount}</p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            Empresas distribuídas nas cadências
          </p>
        </Link>

        <Link
          href="/tarefas"
          className="block rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5 hover:border-[#7C3AED]/50 hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#161522] transition"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Tarefas Pendentes
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3">{pendingTasks.length}</p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            Follow-ups e retornos programados
          </p>
        </Link>
      </div>

      {/* Linha 2: Gráfico de 6 Meses (8 cols) + Meta Mensal e Comissão (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-8 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Desempenho Comercial — Últimos 6 Meses
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Comparativo entre faturamento fechado e meta mensal estipulada
              </p>
            </div>
            <Link
              href="/relatorios"
              className="text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer inline-flex items-center gap-1 transition"
            >
              <span>Ver relatórios</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <SalesComparisonChart data={chartSeries} />
        </div>

        {/* Card de Meta Mensal & Comissão */}
        <div className="xl:col-span-4 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Meta do Mês</h2>
              <div className="w-9 h-9 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#A855F7]">
                <Target className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xs text-[#94A3B8] mt-1">
              Progresso acumulado em relação ao objetivo comercial
            </p>

            <div className="mt-6">
              <div className="flex items-end justify-between mb-2">
                <span className="text-3xl font-bold text-slate-900 dark:text-white">{goalProgressPercent}%</span>
                <span className="text-xs text-[#94A3B8]">
                  Alvo: <strong className="text-slate-200">{formatCurrency(monthlyGoalTarget)}</strong>
                </span>
              </div>

              <div className="w-full h-3 rounded-full bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#6366F1] to-[#7C3AED] transition-all duration-500"
                  style={{ width: `${goalProgressPercent}%` }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-[#94A3B8]">
                <span>Realizado: {formatCurrency(monthlyRevenue)}</span>
                <span>
                  Faltam:{' '}
                  {formatCurrency(Math.max(monthlyGoalTarget - monthlyRevenue, 0))}
                </span>
              </div>
            </div>
          </div>

          {/* Bloco de Comissão Estimada */}
          <div className="mt-6 pt-5 border-t border-[#1E1C2E] flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-[#94A3B8]">Comissão Estimada ({profile.commission_rate}%)</p>
                <p className="text-base font-bold text-emerald-400">
                  {formatCurrency(monthlyCommission)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Linha 3: Funil de Cadência (6 cols) + Próximas Atividades (6 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Funil de Cadência */}
        <div className="xl:col-span-6 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Funil de Cadência Comercial
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Distribuição dos clientes ativos nos estágios do Kanban
              </p>
            </div>
            <Link
              href="/clientes"
              className="text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer inline-flex items-center gap-1 transition"
            >
              <span>Abrir Kanban</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3.5">
            {funnelDistribution.map((stage) => (
              <div key={stage.key}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${stage.color}`} />
                    <span className="font-medium text-slate-200">{stage.label}</span>
                  </div>
                  <span className="text-[#94A3B8]">
                    <strong className="text-slate-900 dark:text-white">{stage.count}</strong> ({stage.percent}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-50 dark:bg-[#0B0A10] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${stage.color}`}
                    style={{ width: `${Math.max(stage.percent, stage.count > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Próximas Atividades / Tarefas */}
        <div className="xl:col-span-6 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Próximas Atividades</h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Follow-ups prioritários e retornos agendados
                </p>
              </div>
              <Link
                href="/tarefas"
                className="text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer inline-flex items-center gap-1 transition"
              >
                <span>Ver todas</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {pendingTasks.length === 0 ? (
              <div className="rounded-xl bg-slate-50 dark:bg-[#0B0A10]/70 border border-[#1E1C2E] p-8 text-center">
                <Clock className="w-8 h-8 text-[#94A3B8] mx-auto mb-2 opacity-60" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Nenhuma tarefa pendente</p>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Novos follow-ups aparecerão aqui conforme você avançar os clientes no Kanban.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTasks.map((task) => {
                  const isOverdue =
                    task.due_date && new Date(task.due_date).getTime() < now.getTime()
                  const clientObj = Array.isArray(task.clients)
                    ? task.clients[0]
                    : task.clients

                  return (
                    <Link
                      key={task.id}
                      href="/tarefas"
                      className="flex items-center justify-between gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10]/80 border border-[#1E1C2E] hover:border-[#7C3AED]/40 transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">{task.title}</p>
                        <p className="text-xs text-[#94A3B8] truncate mt-0.5">
                          {clientObj?.company_name || 'Atividade interna'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isOverdue && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-500/10 border border-red-500/30 text-[11px] font-medium text-red-400">
                            <AlertTriangle className="w-3 h-3" />
                            Atrasada
                          </span>
                        )}
                        <span className="text-xs text-[#94A3B8] bg-white dark:bg-[#13121D] border border-[#1E1C2E] px-2.5 py-1 rounded-lg">
                          {formatShortDate(task.due_date)}
                        </span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
