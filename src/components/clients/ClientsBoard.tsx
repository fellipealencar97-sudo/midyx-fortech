'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  LayoutGrid,
  List,
  Plus,
  Search,
  MapPin,
  Phone,
  Calendar,
  ArrowRight,
  GripVertical,
  UserPlus,
  UserMinus,
  Loader2,
  FileText,
  UserCheck,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatShortDate } from '@/lib/utils/format'
import {
  KANBAN_STAGES,
  SEGMENT_LABELS,
  type ClientRecord,
} from '@/types/client'
import type {
  ClientSegment,
  KanbanStage,
  UserProfile,
  UserRole,
} from '@/types/database'
import { NewClientModal } from './NewClientModal'

interface SellerOption {
  id: string
  full_name: string
  role?: UserRole
}

interface ClientsBoardProps {
  initialClients: ClientRecord[]
  currentUser: UserProfile
  sellers: SellerOption[]
  initialSearch?: string
  openNewOnMount?: boolean
  pendingTaskClientIds: string[]
}

const ROLE_SHORT_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  gerente: 'Gerente',
  vendedor: 'Vendedor',
}

export function ClientsBoard({
  initialClients,
  currentUser,
  sellers,
  initialSearch = '',
  openNewOnMount = false,
  pendingTaskClientIds,
}: ClientsBoardProps) {
  const router = useRouter()
  const [clients, setClients] = useState<ClientRecord[]>(initialClients)
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>('kanban')
  const [search, setSearch] = useState(initialSearch)
  const [segmentFilter, setSegmentFilter] = useState<string>('todos')
  const [ownerFilter, setOwnerFilter] = useState<string>('todos')
  const [withoutScheduledTask, setWithoutScheduledTask] = useState(false)
  const [isNewModalOpen, setIsNewModalOpen] = useState(openNewOnMount)
  const [draggedClientId, setDraggedClientId] = useState<string | null>(null)
  const [dragOverStage, setDragOverStage] = useState<KanbanStage | null>(null)
  const [updatingOwnerId, setUpdatingOwnerId] = useState<string | null>(null)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [exportSegment, setExportSegment] = useState<string>('todos')
  const [applyScreenFilters, setApplyScreenFilters] = useState(false)
  const [exportIssuedAt, setExportIssuedAt] = useState('')

  const canManagePortfolio =
    currentUser.role === 'admin' || currentUser.role === 'gerente'

  const filteredClients = useMemo(() => {
    const term = search.trim().toLowerCase()
    return clients.filter((c) => {
      const matchesSegment =
        segmentFilter === 'todos' || c.segment === segmentFilter
      if (!matchesSegment) return false
      if (withoutScheduledTask && pendingTaskClientIds.includes(c.id)) return false

      if (canManagePortfolio && ownerFilter !== 'todos') {
        if (ownerFilter === 'sem_responsavel') {
          if (c.owner_id !== null && c.owner_id !== '') return false
        } else if (c.owner_id !== ownerFilter) {
          return false
        }
      }

      if (!term) return true

      return (
        c.company_name.toLowerCase().includes(term) ||
        (c.trade_name && c.trade_name.toLowerCase().includes(term)) ||
        (c.cnpj && c.cnpj.toLowerCase().includes(term)) ||
        (c.city && c.city.toLowerCase().includes(term))
      )
    })
  }, [clients, search, segmentFilter, canManagePortfolio, ownerFilter, withoutScheduledTask, pendingTaskClientIds])

  const exportClients = useMemo(() => {
    const base = exportSegment === 'tela'
      ? filteredClients
      : clients.filter((client) => exportSegment === 'todos' || client.segment === exportSegment)
    if (!applyScreenFilters || exportSegment === 'tela') return base
    return base.filter((client) => {
      if (canManagePortfolio && ownerFilter === 'sem_responsavel' && client.owner_id) return false
      if (canManagePortfolio && ownerFilter !== 'todos' && ownerFilter !== 'sem_responsavel' && client.owner_id !== ownerFilter) return false
      if (withoutScheduledTask && pendingTaskClientIds.includes(client.id)) return false
      const term = search.trim().toLowerCase()
      return !term || client.company_name.toLowerCase().includes(term) || Boolean(client.trade_name?.toLowerCase().includes(term)) || Boolean(client.cnpj?.toLowerCase().includes(term)) || Boolean(client.city?.toLowerCase().includes(term))
    })
  }, [clients, filteredClients, exportSegment, applyScreenFilters, canManagePortfolio, ownerFilter, withoutScheduledTask, pendingTaskClientIds, search])

  function handlePrintClients() {
    setExportIssuedAt(new Date().toLocaleString('pt-BR'))
    setIsExportModalOpen(false)
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()))
  }

  // No Kanban:
  // - Se gerente/admin selecionou um responsável no filtro, mostra o Kanban daquele responsável
  // - Se houver busca digitada, pesquisa na base geral para permitir puxar para o Kanban
  // - Caso contrário, exibe os clientes do usuário logado
  const kanbanClients = useMemo(() => {
    if (canManagePortfolio) {
      return filteredClients
    }
    if (search.trim().length > 0) {
      return filteredClients
    }
    return filteredClients.filter((c) => c.owner_id === currentUser.id)
  }, [filteredClients, currentUser.id, search, canManagePortfolio, ownerFilter])

  const displayedCount =
    viewMode === 'kanban' ? kanbanClients.length : filteredClients.length

  function resolveOwnerName(client: ClientRecord): string | null {
    const ownerObj = Array.isArray(client.profiles)
      ? client.profiles[0]
      : client.profiles

    if (ownerObj?.full_name) return ownerObj.full_name
    if (!client.owner_id) return null
    if (client.owner_id === currentUser.id) return currentUser.full_name

    const matchedSeller = sellers.find((s) => s.id === client.owner_id)
    return matchedSeller?.full_name ?? null
  }

  async function handleAssignOwner(
    clientId: string,
    nextOwnerId: string | null
  ) {
    const target = clients.find((c) => c.id === clientId)
    if (!canManagePortfolio || !target || target.owner_id === nextOwnerId) return

    setUpdatingOwnerId(clientId)
    const supabase = createClient()

    const { error } = await supabase
      .from('clients')
      .update({ owner_id: nextOwnerId })
      .eq('id', clientId)

    setUpdatingOwnerId(null)

    if (error) {
      window.alert(`Não foi possível atualizar o responsável: ${error.message}`)
      return
    }

    const matchedSeller = nextOwnerId
      ? sellers.find((s) => s.id === nextOwnerId) ??
        (nextOwnerId === currentUser.id
          ? { id: currentUser.id, full_name: currentUser.full_name }
          : null)
      : null

    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? ({
              ...c,
              owner_id: nextOwnerId,
              profiles: matchedSeller
                ? { full_name: matchedSeller.full_name }
                : null,
            } as ClientRecord)
          : c
      )
    )
    router.refresh()
  }

  async function handleClaimClientToKanban(clientId: string) {
    const target = clients.find((c) => c.id === clientId)
    if (!target || (currentUser.role === 'vendedor' && target.owner_id)) return
    setUpdatingOwnerId(clientId)
    const supabase = createClient()

    const { error } = await supabase
      .from('clients')
      .update({ owner_id: currentUser.id })
      .eq('id', clientId)

    setUpdatingOwnerId(null)

    if (error) {
      window.alert(`Não foi possível adicionar ao Kanban: ${error.message}`)
      return
    }

    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? ({
              ...c,
              owner_id: currentUser.id,
              profiles: { full_name: currentUser.full_name },
            } as ClientRecord)
          : c
      )
    )
    setSearch('')
    router.refresh()
  }

  async function handleRemoveClientFromKanban(clientId: string) {
    if (!canManagePortfolio) return
    setUpdatingOwnerId(clientId)
    const supabase = createClient()

    const fallbackSeller = sellers.find((s) => s.id !== currentUser.id) ?? null

    let { error } = await supabase
      .from('clients')
      .update({ owner_id: null })
      .eq('id', clientId)

    let finalOwnerId: string | null = null
    let finalProfiles: { full_name: string } | null = null

    if (error && fallbackSeller) {
      const retry = await supabase
        .from('clients')
        .update({ owner_id: fallbackSeller.id })
        .eq('id', clientId)
      error = retry.error
      finalOwnerId = fallbackSeller.id
      finalProfiles = { full_name: fallbackSeller.full_name }
    }

    setUpdatingOwnerId(null)

    if (error) {
      window.alert(`Não foi possível remover do Kanban: ${error.message}`)
      return
    }

    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? ({
              ...c,
              owner_id: finalOwnerId,
              profiles: finalProfiles,
            } as ClientRecord)
          : c
      )
    )
    router.refresh()
  }

  async function handleStageChange(clientId: string, newStage: KanbanStage) {
    const target = clients.find((c) => c.id === clientId)
    if (!target || target.kanban_stage === newStage) return
    if (!canManagePortfolio && target.owner_id !== currentUser.id) return

    const previousStage = target.kanban_stage
    const previousOwner = target.owner_id
    // Preserva o responsável atual caso admin/gerente mova um card da equipe;
    // atribui ao usuário atual apenas se estiver sem responsável ou se for vendedor
    const nextOwner = target.owner_id

    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? ({ ...c, kanban_stage: newStage, owner_id: nextOwner } as ClientRecord)
          : c
      )
    )

    const supabase = createClient()
    const { error } = await supabase
      .from('clients')
      .update({ kanban_stage: newStage, owner_id: nextOwner })
      .eq('id', clientId)

    if (error) {
      setClients((prev) =>
        prev.map((c) =>
          c.id === clientId
            ? ({
                ...c,
                kanban_stage: previousStage,
                owner_id: previousOwner,
              } as ClientRecord)
            : c
        )
      )
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Página */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Carteira de Clientes</h1>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            Gestão por cadência comercial • {displayedCount}{' '}
            {displayedCount === 1 ? 'empresa exibida' : 'empresas exibidas'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Alternador Kanban / Lista */}
          <div className="inline-flex rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-1">
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${ viewMode === 'kanban' ? 'bg-[#7C3AED] text-white shadow' : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white' }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${ viewMode === 'list' ? 'bg-[#7C3AED] text-white shadow' : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white' }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-slate-900 dark:text-white shadow-lg shadow-[#7C3AED]/25 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Cliente</span>
          </button>
          {currentUser.role === 'admin' && <button type="button" onClick={() => setIsExportModalOpen(true)} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#13121D] text-sm font-medium text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-[#1A1829] transition-colors cursor-pointer">Exportar PDF</button>}
        </div>
      </div>

      {isExportModalOpen && currentUser.role === 'admin' && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"><div role="dialog" aria-modal="true" aria-labelledby="export-clients-title" className="w-full max-w-lg space-y-4 rounded-2xl border border-[#1E1C2E] bg-white dark:bg-[#13121D] p-6 shadow-2xl"><h2 id="export-clients-title" className="text-lg font-semibold text-slate-900 dark:text-white">Exportar carteira em PDF</h2><label className="block text-sm text-slate-700 dark:text-[#94A3B8]">Categoria / Segmento<select value={exportSegment} onChange={(event) => setExportSegment(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-slate-900 dark:text-white"><option value="todos">Todas as Categorias</option><option value="tela">Usar filtro atual da tela</option>{(Object.keys(SEGMENT_LABELS) as ClientSegment[]).map((segment) => <option key={segment} value={segment}>{SEGMENT_LABELS[segment]}</option>)}</select></label><label className="flex gap-2 text-sm text-slate-700 dark:text-[#94A3B8]"><input type="checkbox" checked={applyScreenFilters} onChange={(event) => setApplyScreenFilters(event.target.checked)} />Aplicar também os demais filtros ativos na tela (busca, responsável e sem tarefa)</label><p className="text-sm text-slate-700 dark:text-[#94A3B8]">Serão exportados <strong className="text-slate-900 dark:text-white">{exportClients.length}</strong> clientes.</p><div className="flex justify-end gap-2"><button type="button" onClick={() => setIsExportModalOpen(false)} className="rounded-xl border border-[#1E1C2E] px-4 py-2 text-sm text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#1A1829] transition-colors cursor-pointer">Cancelar</button><button type="button" onClick={handlePrintClients} disabled={exportClients.length === 0} className="rounded-xl bg-[#7C3AED] px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 transition-colors cursor-pointer disabled:opacity-50">Gerar PDF</button></div></div></div>}

      <div id="printable-clients" className="hidden print:block bg-white text-slate-900 p-6">
        <header className="mb-5 border-b border-slate-300 pb-4"><div className="text-sm font-semibold">MIDYX — Gestão Inteligente | FILTRAMAX</div><h1 className="mt-2 text-xl font-bold">Relatório de Carteira de Clientes</h1><div className="mt-2 grid grid-cols-2 gap-1 text-xs"><span>Emitido em: {exportIssuedAt}</span><span>Emitido por: {currentUser.full_name}</span><span>Categoria: {exportSegment === 'todos' ? 'Todas as Categorias' : exportSegment === 'tela' ? `Filtro atual (${SEGMENT_LABELS[segmentFilter as ClientSegment] ?? 'todas'})` : SEGMENT_LABELS[exportSegment as ClientSegment]}</span><span>Total de clientes: {exportClients.length}</span></div></header>
        <table className="w-full border-collapse text-[10px]"><thead><tr className="bg-slate-100"><th className="border border-slate-300 p-2 text-left">Empresa</th><th className="border border-slate-300 p-2 text-left">CNPJ</th><th className="border border-slate-300 p-2 text-left">Categoria</th><th className="border border-slate-300 p-2 text-left">Cidade / UF</th><th className="border border-slate-300 p-2 text-left">Etapa Kanban</th><th className="border border-slate-300 p-2 text-left">Responsável</th><th className="border border-slate-300 p-2 text-left">Propostas</th></tr></thead><tbody>{exportClients.map((client) => { const stage = KANBAN_STAGES.find((item) => item.key === client.kanban_stage); return <tr key={client.id}><td className="border border-slate-300 p-2">{client.company_name}{client.trade_name && <div className="text-slate-600">{client.trade_name}</div>}</td><td className="border border-slate-300 p-2">{client.cnpj || '—'}</td><td className="border border-slate-300 p-2">{SEGMENT_LABELS[client.segment]}</td><td className="border border-slate-300 p-2">{[client.city, client.state].filter(Boolean).join(' / ') || '—'}</td><td className="border border-slate-300 p-2">{stage?.label ?? client.kanban_stage}</td><td className="border border-slate-300 p-2">{resolveOwnerName(client) ?? 'Sem responsável'}</td><td className="border border-slate-300 p-2">{client.open_quotes_count ?? 0}</td></tr>})}</tbody></table>
      </div>

      {/* Barra de Filtros */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-3.5 rounded-2xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              viewMode === 'kanban'
                ? 'Buscar empresa na base geral para adicionar ao seu Kanban...'
                : 'Filtrar por razão social, nome fantasia, CNPJ ou cidade...'
            }
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
          />
        </div>

        <select
          value={segmentFilter}
          onChange={(e) => setSegmentFilter(e.target.value)}
          className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
        >
          <option value="todos">Todos os Segmentos</option>
          {(Object.keys(SEGMENT_LABELS) as ClientSegment[]).map((seg) => (
            <option key={seg} value={seg}>
              {SEGMENT_LABELS[seg]}
            </option>
          ))}
        </select>

        {canManagePortfolio && (
          <select
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
          >
            <option value="todos">Todos os Responsáveis</option>
            <option value="sem_responsavel">Sem Responsável</option>
            {sellers.map((seller) => (
              <option key={seller.id} value={seller.id}>
                {seller.full_name}
                {seller.role ? ` (${ROLE_SHORT_LABELS[seller.role]})` : ''}
              </option>
            ))}
          </select>
        )}
        <button type="button" aria-pressed={withoutScheduledTask} onClick={() => setWithoutScheduledTask((value) => !value)} className={`h-10 rounded-xl border px-3.5 text-sm transition-colors cursor-pointer ${withoutScheduledTask ? 'border-[#7C3AED] bg-[#7C3AED]/20 hover:bg-[#7C3AED]/30 hover:border-[#6D28D9] text-slate-900 dark:text-white' : 'border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] text-slate-600 hover:bg-slate-100 dark:hover:bg-[#1A1829] hover:border-slate-300 dark:hover:border-[#2E2B44] hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white'}`}>Sem tarefa agendada</button>
      </div>

      {/* VISÃO KANBAN (5 COLUNAS AJUSTADAS À TELA) */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3 pb-4 items-start">
          {KANBAN_STAGES.map((stage) => {
            const stageClients = kanbanClients.filter(
              (c) => c.kanban_stage === stage.key
            )
            const isDragTarget = dragOverStage === stage.key

            return (
              <div
                key={stage.key}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (dragOverStage !== stage.key) setDragOverStage(stage.key)
                }}
                onDragLeave={() => setDragOverStage(null)}
                onDrop={(e) => {
                  e.preventDefault()
                  setDragOverStage(null)
                  if (draggedClientId) {
                    handleStageChange(draggedClientId, stage.key)
                    setDraggedClientId(null)
                  }
                }}
                className={`min-w-0 w-full rounded-2xl bg-white dark:bg-[#13121D] border transition-colors flex flex-col max-h-[calc(100vh-260px)] ${ isDragTarget ? 'border-[#7C3AED] bg-[#1A1829]' : 'border-[#1E1C2E]' }`}
              >
                {/* Cabeçalho da Coluna */}
                <div className="p-4 border-b border-[#1E1C2E] flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${stage.dotClass}`} />
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{stage.label}</h2>
                    </div>
                    <p className="text-[11px] text-[#94A3B8] mt-0.5">{stage.cadenceHint}</p>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-slate-700 dark:text-slate-300">
                    {stageClients.length}
                  </span>
                </div>

                {/* Lista de Cards da Coluna */}
                <div className="p-3 space-y-3 overflow-y-auto flex-1">
                  {stageClients.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#1E1C2E] p-6 text-center text-xs text-[#94A3B8]">
                      Arraste um cliente para cá
                    </div>
                  ) : (
                    stageClients.map((client) => {
                      const ownerName = resolveOwnerName(client)
                      const isMine = client.owner_id === currentUser.id
                      const isUpdating = updatingOwnerId === client.id
                      const openQuotesCount = client.open_quotes_count ?? 0

                      return (
                        <div
                          key={client.id}
                          draggable={canManagePortfolio || client.owner_id === currentUser.id}
                          onDragStart={() => setDraggedClientId(client.id)}
                          onDragEnd={() => {
                            setDraggedClientId(null)
                            setDragOverStage(null)
                          }}
                          className="group rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED]/60 p-3.5 transition shadow-sm cursor-grab active:cursor-grabbing"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={`/clientes/${client.id}`}
                              className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-[#A855F7] transition line-clamp-2"
                            >
                              {client.company_name}
                            </Link>

                            <div className="flex items-center gap-1 shrink-0">
                              {isMine && (
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() =>
                                    handleRemoveClientFromKanban(client.id)
                                  }
                                  title="Tirar do meu Kanban"
                                  className="p-1 rounded-md text-slate-600 dark:text-slate-600 dark:text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                                >
                                  {isUpdating ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <UserMinus className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                              <GripVertical className="w-4 h-4 text-slate-600 mt-0.5" />
                            </div>
                          </div>

                          {/* Badge de Propostas Abertas */}
                          {openQuotesCount > 0 && (
                            <div className="mt-2">
                              <Link
                                href={`/propostas?cliente=${client.id}`}
                                onClick={(event) => event.stopPropagation()}
                                className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#7C3AED]/15 border border-[#7C3AED]/35 text-purple-700 dark:text-[#C084FC] hover:bg-[#7C3AED]/25 transition"
                              >
                                <FileText className="w-3 h-3 shrink-0" />
                                <span>
                                  {openQuotesCount}{' '}
                                  {openQuotesCount === 1
                                    ? 'proposta aberta'
                                    : 'propostas abertas'}
                                </span>
                              </Link>
                            </div>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-[#94A3B8]">
                              {SEGMENT_LABELS[client.segment] || client.segment}
                            </span>
                            {client.city && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8]">
                                <MapPin className="w-3 h-3 text-[#7C3AED]" />
                                {client.city}
                                {client.state ? `/${client.state}` : ''}
                              </span>
                            )}
                          </div>

                          {client.phone && (
                            <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                              <Phone className="w-3 h-3 text-[#94A3B8]" />
                              <span>{client.phone}</span>
                            </div>
                          )}

                          {!isMine && !client.owner_id && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleClaimClientToKanban(client.id)}
                              className="mt-3 w-full py-1.5 px-2.5 rounded-lg bg-[#7C3AED]/20 hover:bg-[#7C3AED] border border-[#7C3AED]/40 text-[11px] font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer inline-flex items-center justify-center gap-1.5 transition"
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <UserPlus className="w-3.5 h-3.5" />
                              )}
                              <span>Puxar para meu Kanban</span>
                            </button>
                          )}
                          {!isMine && Boolean(client.owner_id) && !canManagePortfolio && (
                            <span className="mt-3 block w-full py-1.5 px-2.5 rounded-lg border border-[#1E1C2E] text-center text-[11px] text-[#94A3B8] cursor-not-allowed">Carteira de {ownerName ?? 'outro vendedor'}</span>
                          )}

                          <div className="mt-3 pt-2.5 border-t border-[#1E1C2E] flex items-center justify-between text-[11px] text-[#94A3B8]">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-[#7C3AED]" />
                              {client.next_follow_up
                                ? formatShortDate(client.next_follow_up)
                                : 'Sem data'}
                            </span>

                            <Link
                              href={`/clientes/${client.id}`}
                              className="inline-flex items-center gap-1 font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
                            >
                              <span>Abrir</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>

                          {canManagePortfolio && !isMine && (
                            <p className="mt-1.5 text-[10px] text-slate-600 dark:text-slate-600 dark:text-slate-400 truncate">
                              Resp.: {ownerName ?? 'Sem responsável'}
                            </p>
                          )}
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* VISÃO EM LISTA */
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1E1C2E] text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] bg-[#0F0E17]">
                  <th className="py-3.5 px-5">Empresa</th>
                  <th className="py-3.5 px-4">Segmento</th>
                  <th className="py-3.5 px-4">Cidade / UF</th>
                  <th className="py-3.5 px-4">Responsável</th>
                  <th className="py-3.5 px-4">Cadência (Kanban)</th>
                  <th className="py-3.5 px-4">Meu Kanban</th>
                  <th className="py-3.5 px-4">Próximo Contato</th>
                  <th className="py-3.5 px-5 text-right">Prontuário</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E1C2E] text-sm">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-10 text-center text-sm text-[#94A3B8]"
                    >
                      Nenhum cliente encontrado com os filtros atuais.
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((client) => {
                    const isMine = client.owner_id === currentUser.id
                    const isUpdating = updatingOwnerId === client.id
                    const ownerName = resolveOwnerName(client)
                    const openQuotesCount = client.open_quotes_count ?? 0

                    return (
                      <tr
                        key={client.id}
                        className="hover:bg-slate-50 dark:hover:bg-[#1A1829] dark:hover:bg-[#1A1829]/60 transition"
                      >
                        <td className="py-3.5 px-5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/clientes/${client.id}`}
                              className="font-semibold text-slate-900 dark:text-white hover:text-[#A855F7] transition"
                            >
                              {client.company_name}
                            </Link>
                            {openQuotesCount > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-md bg-[#7C3AED]/15 border border-[#7C3AED]/35 text-purple-700 dark:text-[#C084FC]">
                                <FileText className="w-2.5 h-2.5" />
                                {openQuotesCount}{' '}
                                {openQuotesCount === 1 ? 'proposta' : 'propostas'}
                              </span>
                            )}
                          </div>
                          {client.cnpj && (
                            <p className="text-xs text-[#94A3B8] mt-0.5">{client.cnpj}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300">
                          {SEGMENT_LABELS[client.segment] || client.segment}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#94A3B8]">
                          {client.city ? `${client.city}/${client.state || ''}` : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          {canManagePortfolio ? (
                            <div className="flex items-center gap-1.5">
                              <select
                                value={client.owner_id ?? ''}
                                disabled={isUpdating}
                                onChange={(e) =>
                                  handleAssignOwner(
                                    client.id,
                                    e.target.value || null
                                  )
                                }
                                aria-label={`Responsável por ${client.company_name}`}
                                className="h-8 max-w-[190px] px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                              >
                                <option value="">Sem responsável</option>
                                {sellers.map((seller) => (
                                  <option key={seller.id} value={seller.id}>
                                    {seller.full_name}
                                  </option>
                                ))}
                              </select>
                              {isUpdating && (
                                <Loader2 className="w-3.5 h-3.5 text-[#A855F7] animate-spin shrink-0" />
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                              <UserCheck className="w-3.5 h-3.5 text-[#7C3AED]" />
                              {ownerName ?? 'Sem responsável'}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={client.kanban_stage}
                            disabled={!canManagePortfolio && !isMine}
                            onChange={(e) =>
                              handleStageChange(client.id, e.target.value as KanbanStage)
                            }
                            className="h-8 px-2.5 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {KANBAN_STAGES.map((st) => (
                              <option key={st.key} value={st.key}>
                                {st.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3.5 px-4">
                          {canManagePortfolio ? (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() =>
                                handleRemoveClientFromKanban(client.id)
                              }
                              title="Remover do meu Kanban"
                              className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-red-500/15 border border-emerald-500/30 hover:border-red-500/40 text-emerald-400 hover:text-red-600 dark:text-red-300 transition cursor-pointer"
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <UserMinus className="w-3 h-3" />
                              )}
                              <span>Tirar do Kanban</span>
                            </button>
                          ) : !client.owner_id ? (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleClaimClientToKanban(client.id)}
                              className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-lg bg-[#7C3AED]/15 hover:bg-[#7C3AED] border border-[#7C3AED]/40 text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
                            >
                              {isUpdating ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <UserPlus className="w-3 h-3" />
                              )}
                              <span>+ Adicionar ao Kanban</span>
                            </button>
                          ) : <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 text-[#94A3B8]">Carteira de {ownerName ?? 'outro vendedor'}</span>}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#94A3B8]">
                          {formatShortDate(client.next_follow_up)}
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          <Link
                            href={`/clientes/${client.id}`}
                            className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
                          >
                            <span>Abrir 360°</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal de Cadastro */}
      <NewClientModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        currentUser={currentUser}
        sellers={sellers}
        onClientCreated={(newClient) =>
          setClients((prev) => [{ ...newClient, open_quotes_count: 0 }, ...prev])
        }
      />
    </div>
  )
}
