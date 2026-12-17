'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  TrendingUp,
  Receipt,
  Percent,
  Award,
  Download,
  Filter,
  Users,
  Calendar,
  BarChart3,
  Trophy,
  ArrowUpRight,
  X,
  UserCheck,
  Target,
  ShoppingBag,
  FileCheck2,
  ChevronRight,
} from 'lucide-react'
import { formatCurrency, formatShortDate } from '@/lib/utils/format'
import {
  SalesComparisonChart,
  type MonthlySalesPoint,
} from '@/components/dashboard/SalesComparisonChart'

export interface ReportSaleItem {
  id: string
  total_amount: number
  commission_amount: number | null
  closed_at: string
  owner_id: string
  client_name: string
}

export interface ReportQuoteItem {
  id: string
  total_amount: number
  status: string
  owner_id: string
  created_at: string
}

export interface ReportTeamMember {
  id: string
  full_name: string
  role: string
  commission_rate: number
  default_monthly_goal: number
}

export interface ReportGoalItem {
  user_id: string
  target_amount: number
  reference_month: string
}

interface ReportsClientProps {
  currentUser: {
    id: string
    full_name: string
    role: string
    commission_rate: number
    default_monthly_goal: number
  }
  sales: ReportSaleItem[]
  quotes: ReportQuoteItem[]
  team: ReportTeamMember[]
  goals: ReportGoalItem[]
}

type PeriodFilter =
  | 'current_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'current_year'
  | 'all'

const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: 'current_month', label: 'Mês Atual' },
  { value: 'last_month', label: 'Mês Anterior' },
  { value: 'last_3_months', label: 'Últimos 3 Meses' },
  { value: 'last_6_months', label: 'Últimos 6 Meses' },
  { value: 'current_year', label: 'Ano Atual' },
  { value: 'all', label: 'Todo o Período' },
]

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  gerente: 'Gerente Comercial',
  vendedor: 'Vendedor / Consultor',
}

export function ReportsClient({
  currentUser,
  sales,
  quotes,
  team,
  goals,
}: ReportsClientProps) {
  const router = useRouter()
  const isManagerOrAdmin =
    currentUser.role === 'admin' || currentUser.role === 'gerente'
  const [period, setPeriod] = useState<PeriodFilter>('current_month')
  // 'all' | 'only_vendedores' | userId
  const [selectedOwner, setSelectedOwner] = useState<string>('all')
  // ID do membro selecionado no ranking para abrir a janela suspensa
  const [modalMemberId, setModalMemberId] = useState<string | null>(null)

  useEffect(() => {
    if (!modalMemberId) return
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setModalMemberId(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [modalMemberId])

  const teamMap = useMemo(() => {
    const map = new Map<string, ReportTeamMember>()
    team.forEach((member) => map.set(member.id, member))
    return map
  }, [team])

  const vendedorIds = useMemo(() => {
    return new Set(
      team.filter((member) => member.role === 'vendedor').map((m) => m.id)
    )
  }, [team])

  function matchesOwnerFilter(ownerId: string) {
    if (!isManagerOrAdmin || selectedOwner === 'all') return true
    if (selectedOwner === 'only_vendedores') {
      return vendedorIds.has(ownerId)
    }
    return ownerId === selectedOwner
  }

  // Intervalo de datas conforme o filtro selecionado
  const dateRange = useMemo(() => {
    const now = new Date()
    const year = now.getFullYear()
    const month = now.getMonth()

    switch (period) {
      case 'current_month':
        return {
          start: new Date(year, month, 1, 0, 0, 0),
          end: new Date(year, month + 1, 0, 23, 59, 59),
          monthsCount: 1,
        }
      case 'last_month':
        return {
          start: new Date(year, month - 1, 1, 0, 0, 0),
          end: new Date(year, month, 0, 23, 59, 59),
          monthsCount: 1,
        }
      case 'last_3_months':
        return {
          start: new Date(year, month - 2, 1, 0, 0, 0),
          end: new Date(year, month + 1, 0, 23, 59, 59),
          monthsCount: 3,
        }
      case 'last_6_months':
        return {
          start: new Date(year, month - 5, 1, 0, 0, 0),
          end: new Date(year, month + 1, 0, 23, 59, 59),
          monthsCount: 6,
        }
      case 'current_year':
        return {
          start: new Date(year, 0, 1, 0, 0, 0),
          end: new Date(year, 11, 31, 23, 59, 59),
          monthsCount: month + 1,
        }
      case 'all':
      default:
        return {
          start: null,
          end: null,
          monthsCount: 6,
        }
    }
  }, [period])

  // Vendas filtradas por responsável e período
  const filteredSales = useMemo(() => {
    return sales.filter((sale) => {
      if (!matchesOwnerFilter(sale.owner_id)) return false
      if (!dateRange.start || !dateRange.end) return true
      const closedDate = new Date(sale.closed_at)
      return closedDate >= dateRange.start && closedDate <= dateRange.end
    })
  }, [sales, isManagerOrAdmin, selectedOwner, vendedorIds, dateRange])

  // Propostas filtradas por responsável e período
  const filteredQuotes = useMemo(() => {
    return quotes.filter((quote) => {
      if (!matchesOwnerFilter(quote.owner_id)) return false
      if (!dateRange.start || !dateRange.end) return true
      const createdDate = new Date(quote.created_at)
      return createdDate >= dateRange.start && createdDate <= dateRange.end
    })
  }, [quotes, isManagerOrAdmin, selectedOwner, vendedorIds, dateRange])

  // Cálculo dos 4 KPIs principais
  const kpis = useMemo(() => {
    const totalRevenue = filteredSales.reduce(
      (acc, item) => acc + Number(item.total_amount ?? 0),
      0
    )
    const ordersCount = filteredSales.length
    const averageTicket = ordersCount > 0 ? totalRevenue / ordersCount : 0

    const totalCommission = filteredSales.reduce((acc, item) => {
      if (
        item.commission_amount !== null &&
        item.commission_amount !== undefined
      ) {
        return acc + Number(item.commission_amount)
      }
      const ownerRate =
        teamMap.get(item.owner_id)?.commission_rate ??
        currentUser.commission_rate ??
        5
      return acc + (Number(item.total_amount ?? 0) * Number(ownerRate)) / 100
    }, 0)

    const validQuotes = filteredQuotes.filter((q) => q.status !== 'rascunho')
    const approvedQuotes = validQuotes.filter((q) => q.status === 'aprovada')
    const conversionRate =
      validQuotes.length > 0
        ? Math.round((approvedQuotes.length / validQuotes.length) * 100)
        : 0

    return {
      totalRevenue,
      ordersCount,
      averageTicket,
      totalCommission,
      conversionRate,
      approvedQuotesCount: approvedQuotes.length,
      validQuotesCount: validQuotes.length,
    }
  }, [filteredSales, filteredQuotes, teamMap, currentUser.commission_rate])

  // Série mensal de 6 meses para o gráfico comparativo
  const chartSeries: MonthlySalesPoint[] = useMemo(() => {
    const now = new Date()
    const currentYear = now.getFullYear()
    const currentMonth = now.getMonth()

    const relevantMembers = !isManagerOrAdmin
      ? team.filter((m) => m.id === currentUser.id)
      : selectedOwner === 'all'
        ? team
        : selectedOwner === 'only_vendedores'
          ? team.filter((m) => m.role === 'vendedor')
          : team.filter((m) => m.id === selectedOwner)

    const defaultCombinedGoal =
      relevantMembers.length > 0
        ? relevantMembers.reduce(
            (acc, m) => acc + Number(m.default_monthly_goal || 50000),
            0
          )
        : Number(currentUser.default_monthly_goal || 50000)

    const points: MonthlySalesPoint[] = []
    for (let i = 5; i >= 0; i--) {
      const refDate = new Date(currentYear, currentMonth - i, 1)
      const y = refDate.getFullYear()
      const m = refDate.getMonth()
      const refMonthStr = `${y}-${String(m + 1).padStart(2, '0')}-01`

      const label = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
        .format(refDate)
        .replace('.', '')
      const capitalizedLabel = label.charAt(0).toUpperCase() + label.slice(1)

      const monthSum = sales
        .filter((s) => {
          if (!matchesOwnerFilter(s.owner_id)) return false
          const d = new Date(s.closed_at)
          return d.getFullYear() === y && d.getMonth() === m
        })
        .reduce((acc, s) => acc + Number(s.total_amount ?? 0), 0)

      const configuredMonthGoals = goals.filter((g) => {
        if (g.reference_month !== refMonthStr) return false
        return matchesOwnerFilter(g.user_id)
      })

      const monthGoal =
        configuredMonthGoals.length > 0
          ? configuredMonthGoals.reduce(
              (acc, g) => acc + Number(g.target_amount ?? 0),
              0
            )
          : defaultCombinedGoal

      points.push({
        monthLabel: capitalizedLabel,
        realizado: monthSum,
        meta: monthGoal,
      })
    }

    return points
  }, [
    sales,
    goals,
    team,
    isManagerOrAdmin,
    selectedOwner,
    vendedorIds,
    currentUser,
  ])

  // Ranking da equipe (apenas para admin/gerente)
  const teamRanking = useMemo(() => {
    if (!isManagerOrAdmin) return []

    const periodSales = sales.filter((sale) => {
      if (!dateRange.start || !dateRange.end) return true
      const closedDate = new Date(sale.closed_at)
      return closedDate >= dateRange.start && closedDate <= dateRange.end
    })

    const visibleMembers =
      selectedOwner === 'only_vendedores'
        ? team.filter((m) => m.role === 'vendedor')
        : team

    return visibleMembers
      .map((member) => {
        const memberSales = periodSales.filter((s) => s.owner_id === member.id)
        const revenue = memberSales.reduce(
          (acc, s) => acc + Number(s.total_amount ?? 0),
          0
        )
        const count = memberSales.length
        const ticket = count > 0 ? revenue / count : 0
        const commission = memberSales.reduce((acc, s) => {
          if (s.commission_amount !== null && s.commission_amount !== undefined) {
            return acc + Number(s.commission_amount)
          }
          return (
            acc +
            (Number(s.total_amount ?? 0) *
              Number(member.commission_rate ?? 5)) /
              100
          )
        }, 0)

        const periodGoal =
          Number(member.default_monthly_goal || 50000) * dateRange.monthsCount
        const goalPercent =
          periodGoal > 0 ? Math.round((revenue / periodGoal) * 100) : 0

        return {
          ...member,
          revenue,
          count,
          ticket,
          commission,
          periodGoal,
          goalPercent,
        }
      })
      .sort((a, b) => b.revenue - a.revenue)
  }, [isManagerOrAdmin, sales, team, selectedOwner, dateRange])

  // Dados detalhados do usuário clicado no Ranking para a página suspensa
  const modalMemberDetail = useMemo(() => {
    if (!modalMemberId) return null
    const rankIndex = teamRanking.findIndex((m) => m.id === modalMemberId)
    const memberInfo =
      rankIndex >= 0 ? teamRanking[rankIndex] : teamMap.get(modalMemberId)

    if (!memberInfo) return null

    const memberSales = sales
      .filter((sale) => {
        if (sale.owner_id !== modalMemberId) return false
        if (!dateRange.start || !dateRange.end) return true
        const closedDate = new Date(sale.closed_at)
        return closedDate >= dateRange.start && closedDate <= dateRange.end
      })
      .sort(
        (a, b) =>
          new Date(b.closed_at).getTime() - new Date(a.closed_at).getTime()
      )

    const memberQuotes = quotes.filter((quote) => {
      if (quote.owner_id !== modalMemberId) return false
      if (!dateRange.start || !dateRange.end) return true
      const createdDate = new Date(quote.created_at)
      return createdDate >= dateRange.start && createdDate <= dateRange.end
    })

    const revenue = memberSales.reduce(
      (acc, s) => acc + Number(s.total_amount ?? 0),
      0
    )
    const count = memberSales.length
    const ticket = count > 0 ? revenue / count : 0
    const commission = memberSales.reduce((acc, s) => {
      if (s.commission_amount !== null && s.commission_amount !== undefined) {
        return acc + Number(s.commission_amount)
      }
      return (
        acc +
        (Number(s.total_amount ?? 0) * Number(memberInfo.commission_rate ?? 5)) /
          100
      )
    }, 0)

    const validQuotes = memberQuotes.filter((q) => q.status !== 'rascunho')
    const approvedQuotes = validQuotes.filter((q) => q.status === 'aprovada')
    const conversionRate =
      validQuotes.length > 0
        ? Math.round((approvedQuotes.length / validQuotes.length) * 100)
        : 0

    const periodGoal =
      Number(memberInfo.default_monthly_goal || 50000) * dateRange.monthsCount
    const goalPercent =
      periodGoal > 0 ? Math.round((revenue / periodGoal) * 100) : 0

    return {
      member: memberInfo,
      rankPosition: rankIndex >= 0 ? rankIndex + 1 : null,
      revenue,
      count,
      ticket,
      commission,
      periodGoal,
      goalPercent,
      totalQuotes: memberQuotes.length,
      validQuotesCount: validQuotes.length,
      approvedQuotesCount: approvedQuotes.length,
      conversionRate,
      salesList: memberSales,
    }
  }, [modalMemberId, teamRanking, teamMap, sales, quotes, dateRange])

  const activePeriodLabel =
    PERIOD_OPTIONS.find((p) => p.value === period)?.label || 'Período'

  // Exportação CSV compatível com Excel em PT-BR
  function handleExportCSV() {
    const headers = [
      'Data Fechamento',
      'Cliente',
      'Responsável',
      'Valor Pedido (R$)',
      'Comissão (R$)',
    ]

    const rows = filteredSales.map((sale) => {
      const ownerName =
        teamMap.get(sale.owner_id)?.full_name || currentUser.full_name
      const commissionVal =
        sale.commission_amount !== null && sale.commission_amount !== undefined
          ? Number(sale.commission_amount)
          : (Number(sale.total_amount ?? 0) *
              Number(
                teamMap.get(sale.owner_id)?.commission_rate ??
                  currentUser.commission_rate ??
                  5
              )) /
            100

      return [
        formatShortDate(sale.closed_at),
        `"${(sale.client_name || 'Cliente não identificado').replace(/"/g, '""')}"`,
        `"${ownerName.replace(/"/g, '""')}"`,
        Number(sale.total_amount ?? 0)
          .toFixed(2)
          .replace('.', ','),
        commissionVal.toFixed(2).replace('.', ','),
      ].join(';')
    })

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)

    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `relatorio-vendas-filtramax-${period}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Filtros + Exportação */}
      <div className="relative overflow-hidden rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-7 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-6">
        <div className="pointer-events-none absolute -right-24 -top-24 w-96 h-96 rounded-full bg-[#7C3AED]/15 blur-3xl" />

        <div className="relative z-10 border-l-4 border-[#7C3AED] pl-4">
          <div className="flex items-center gap-2 text-xs font-medium text-[#A855F7] uppercase tracking-wider mb-1">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Inteligência Comercial</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Relatórios & Performance
          </h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            {isManagerOrAdmin
              ? 'Análise consolidada de faturamento, conversão de propostas e ranking da equipe FILTRAMAX.'
              : 'Acompanhe seus resultados, ticket médio, taxa de conversão e comissões por período.'}
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3">
          {/* Filtro de Período */}
          <div className="flex items-center gap-2 bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] rounded-xl px-3 py-2">
            <Calendar className="w-4 h-4 text-[#A855F7]" />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodFilter)}
              className="bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none cursor-pointer"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-white dark:bg-[#13121D] text-slate-900 dark:text-white"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro de Vendedor / Equipe (apenas Gestor / Admin) */}
          {isManagerOrAdmin && (
            <div className="flex items-center gap-2 bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] rounded-xl px-3 py-2">
              <Filter className="w-4 h-4 text-[#A855F7]" />
              <select
                value={selectedOwner}
                onChange={(e) => setSelectedOwner(e.target.value)}
                className="bg-transparent text-sm text-slate-900 dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="all" className="bg-white dark:bg-[#13121D] text-slate-900 dark:text-white">
                  Toda a Equipe
                </option>
                <option
                  value="only_vendedores"
                  className="bg-white dark:bg-[#13121D] text-slate-900 dark:text-white"
                >
                  Somente Vendedores
                </option>
                {team.map((member) => (
                  <option
                    key={member.id}
                    value={member.id}
                    className="bg-white dark:bg-[#13121D] text-slate-900 dark:text-white"
                  >
                    {member.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Botão Exportar CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredSales.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium text-slate-900 dark:text-white shadow-lg shadow-[#7C3AED]/25 transition cursor-pointer"
          >
            <Download className="transition-colors w-4 h-4" />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Cards de KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Faturamento no Período
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3">
            {formatCurrency(kpis.totalRevenue)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            {kpis.ordersCount}{' '}
            {kpis.ordersCount === 1 ? 'pedido fechado' : 'pedidos fechados'}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Ticket Médio
            </span>
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3">
            {formatCurrency(kpis.averageTicket)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            Valor médio por venda concluída
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Conversão de Propostas
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#A855F7]">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-900 dark:text-white mt-3">
            {kpis.conversionRate}%
          </p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            {kpis.approvedQuotesCount} aprovadas de {kpis.validQuotesCount}{' '}
            enviadas
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#94A3B8] uppercase tracking-wider">
              Comissão Acumulada
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-400 mt-3">
            {formatCurrency(kpis.totalCommission)}
          </p>
          <p className="text-xs text-[#94A3B8] mt-1.5">
            Calculada sobre vendas fechadas
          </p>
        </div>
      </div>

      {/* Gráfico Comparativo + Ranking da Equipe */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div
          className={`${ isManagerOrAdmin ? 'xl:col-span-7' : 'xl:col-span-12' } rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6`}
        >
          <div className="mb-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Evolução Mensal — Últimos 6 Meses
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Faturamento realizado versus meta comercial configurada
            </p>
          </div>
          <SalesComparisonChart data={chartSeries} />
        </div>

        {isManagerOrAdmin && (
          <div className="xl:col-span-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 flex flex-col">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  {selectedOwner === 'only_vendedores'
                    ? 'Ranking dos Vendedores'
                    : 'Ranking da Equipe'}
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Clique em um membro para ver o desempenho detalhado
                </p>
              </div>
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
                <Trophy className="w-4 h-4" />
              </div>
            </div>

            {teamRanking.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 rounded-xl bg-slate-50 dark:bg-[#0B0A10]/70 border border-[#1E1C2E]">
                <Users className="w-8 h-8 text-[#94A3B8] mb-2 opacity-60" />
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Nenhum membro encontrado para este filtro
                </p>
              </div>
            ) : (
              <div className="space-y-3 overflow-y-auto max-h-[320px] pr-1">
                {teamRanking.map((member, index) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => setModalMemberId(member.id)}
                    className="w-full text-left p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10]/80 border border-[#1E1C2E] hover:border-[#7C3AED]/60 hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#1A1829]/80 flex items-center justify-between gap-3 transition cursor-pointer group"
                  >
                    <div className="transition-colors flex items-center gap-3 min-w-0">
                      <span
                        className={`transition-colors w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${ index === 0 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-white dark:bg-[#13121D] text-[#94A3B8] border-[#1E1C2E]' }`}
                      >
                        #{index + 1}
                      </span>
                      <div className="transition-colors min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white group-hover:text-[#A855F7] transition truncate">
                          {member.full_name}
                        </p>
                        <p className="transition-colors text-xs text-[#94A3B8]">
                          {member.count}{' '}
                          {member.count === 1 ? 'venda' : 'vendas'} · Ticket{' '}
                          {formatCurrency(member.ticket)}
                        </p>
                      </div>
                    </div>

                    <div className="transition-colors flex items-center gap-2.5 shrink-0">
                      <div className="transition-colors text-right">
                        <p className="transition-colors text-sm font-bold text-slate-900 dark:text-white">
                          {formatCurrency(member.revenue)}
                        </p>
                        <p className="transition-colors text-[11px] text-emerald-400">
                          {member.goalPercent}% da meta
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-slate-900 dark:hover:text-white dark:text-white group-hover:translate-x-0.5 transition" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabela Detalhada de Vendas no Período (Clicável para /vendas/[id]) */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden">
        <div className="p-6 border-b border-[#1E1C2E] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Detalhamento de Vendas Fechadas
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Clique em uma venda para visualizar os detalhes completos do pedido
            </p>
          </div>
          <span className="text-xs text-[#94A3B8] bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3 py-1.5 rounded-lg">
            {filteredSales.length}{' '}
            {filteredSales.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {filteredSales.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Nenhuma venda encontrada para os filtros selecionados
            </p>
            <p className="text-xs text-[#94A3B8] mt-1">
              Tente ampliar o período ou alterar o filtro de equipe.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/60 text-[11px] font-semibold text-[#94A3B8] uppercase tracking-wider">
                  <th className="py-3.5 px-6">Data</th>
                  <th className="py-3.5 px-6">Cliente</th>
                  <th className="py-3.5 px-6">Responsável</th>
                  <th className="py-3.5 px-6 text-right">Valor Pedido</th>
                  <th className="py-3.5 px-6 text-right">Comissão</th>
                  <th className="py-3.5 px-6 text-right">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1C2E] text-sm">
                {filteredSales.map((sale) => {
                  const owner = teamMap.get(sale.owner_id)
                  const commissionVal =
                    sale.commission_amount !== null &&
                    sale.commission_amount !== undefined
                      ? Number(sale.commission_amount)
                      : (Number(sale.total_amount ?? 0) *
                          Number(
                            owner?.commission_rate ??
                              currentUser.commission_rate ??
                              5
                          )) /
                        100

                  return (
                    <tr
                      key={sale.id}
                      onClick={() => router.push(`/vendas/${sale.id}`)}
                      className="hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#1A1829]/80 transition cursor-pointer group"
                    >
                      <td className="py-3.5 px-6 text-[#94A3B8] whitespace-nowrap">
                        {formatShortDate(sale.closed_at)}
                      </td>
                      <td className="py-3.5 px-6 font-medium text-slate-900 dark:text-white group-hover:text-[#A855F7] transition">
                        {sale.client_name || 'Cliente não identificado'}
                      </td>
                      <td className="py-3.5 px-6 text-slate-700 dark:text-slate-300">
                        {owner?.full_name || currentUser.full_name}
                      </td>
                      <td className="py-3.5 px-6 text-right font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(Number(sale.total_amount ?? 0))}
                      </td>
                      <td className="py-3.5 px-6 text-right font-medium text-emerald-400 whitespace-nowrap">
                        {formatCurrency(commissionVal)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <Link
                          href={`/vendas/${sale.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#A855F7] group-hover:text-slate-900 dark:hover:text-white dark:text-white transition"
                        >
                          <span>Abrir</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Página Suspensa (Modal) de Desempenho Individual do Membro da Equipe */}
      {modalMemberDetail && (
        <div
          onClick={() => setModalMemberId(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl overflow-hidden my-8"
          >
            {/* Cabeçalho do Modal */}
            <div className="p-6 border-b border-[#1E1C2E] bg-[#0F0E17] flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#A855F7] shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {modalMemberDetail.member.full_name}
                    </h3>
                    {modalMemberDetail.rankPosition !== null && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                        #{modalMemberDetail.rankPosition} no Ranking
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#94A3B8] mt-1">
                    {ROLE_LABELS[modalMemberDetail.member.role] ||
                      modalMemberDetail.member.role}{' '}
                    • Comissão base:{' '}
                    <span className="text-slate-900 dark:text-white font-medium">
                      {modalMemberDetail.member.commission_rate ?? 5}%
                    </span>{' '}
                    • Filtro:{' '}
                    <span className="text-[#A855F7] font-medium">
                      {activePeriodLabel}
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setModalMemberId(null)}
                title="Fechar (Esc)"
                className="p-2 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white transition cursor-pointer"
              >
                <X className="transition-colors w-4 h-4" />
              </button>
            </div>

            {/* Conteúdo do Modal */}
            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Indicadores Individuais */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                    Faturado
                  </p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white mt-1.5">
                    {formatCurrency(modalMemberDetail.revenue)}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    {modalMemberDetail.count}{' '}
                    {modalMemberDetail.count === 1
                      ? 'pedido fechado'
                      : 'pedidos fechados'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-[#A855F7]" />
                    Meta no Período
                  </p>
                  <p className="text-lg font-bold text-emerald-400 mt-1.5">
                    {modalMemberDetail.goalPercent}%
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Alvo: {formatCurrency(modalMemberDetail.periodGoal)}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-indigo-400" />
                    Conversão
                  </p>
                  <p className="text-lg font-bold text-slate-900 dark:text-white mt-1.5">
                    {modalMemberDetail.conversionRate}%
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    {modalMemberDetail.approvedQuotesCount} de{' '}
                    {modalMemberDetail.validQuotesCount} propostas
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                  <p className="text-[11px] text-[#94A3B8] uppercase tracking-wider flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 text-amber-400" />
                    Comissão
                  </p>
                  <p className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-1.5">
                    {formatCurrency(modalMemberDetail.commission)}
                  </p>
                  <p className="text-[11px] text-[#94A3B8] mt-0.5">
                    Ticket: {formatCurrency(modalMemberDetail.ticket)}
                  </p>
                </div>
              </div>

              {/* Lista de Vendas Fechadas pelo Usuário no Período */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#A855F7]" />
                    <span>
                      Vendas Fechadas no Período ({modalMemberDetail.count})
                    </span>
                  </h4>
                  <span className="text-xs text-[#94A3B8]">
                    Total de propostas geradas: {modalMemberDetail.totalQuotes}
                  </span>
                </div>

                {modalMemberDetail.salesList.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-center text-xs text-[#94A3B8]">
                    Nenhuma venda fechada por este usuário no período selecionado.
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#1E1C2E] text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                          <th className="py-2.5 px-4">Data</th>
                          <th className="py-2.5 px-4">Cliente</th>
                          <th className="py-2.5 px-4 text-right">Valor</th>
                          <th className="py-2.5 px-4 text-right">Pedido</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1E1C2E] text-xs">
                        {modalMemberDetail.salesList.map((sale) => (
                          <tr
                            key={sale.id}
                            onClick={() => {
                              setModalMemberId(null)
                              router.push(`/vendas/${sale.id}`)
                            }}
                            className="hover:bg-white dark:bg-[#13121D] transition cursor-pointer group"
                          >
                            <td className="py-2.5 px-4 text-[#94A3B8] whitespace-nowrap">
                              {formatShortDate(sale.closed_at)}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-white group-hover:text-[#A855F7] transition">
                              {sale.client_name || 'Cliente não identificado'}
                            </td>
                            <td className="py-2.5 px-4 text-right font-semibold text-emerald-400 whitespace-nowrap">
                              {formatCurrency(Number(sale.total_amount ?? 0))}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 text-[#A855F7] group-hover:text-slate-900 dark:hover:text-white dark:text-white font-medium">
                                <span>Ver</span>
                                <ArrowUpRight className="w-3.5 h-3.5" />
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Rodapé do Modal */}
            <div className="p-4 border-t border-[#1E1C2E] bg-[#0F0E17] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedOwner(modalMemberDetail.member.id)
                  setModalMemberId(null)
                }}
                className="px-4 py-2 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/40 hover:bg-[#7C3AED]/25 text-xs font-medium text-[#A855F7] hover:text-slate-900 dark:hover:text-white dark:text-white transition cursor-pointer"
              >
                Filtrar relatório inteiro por este usuário
              </button>

              <button
                type="button"
                onClick={() => setModalMemberId(null)}
                className="px-4 py-2 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white dark:text-white transition cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}