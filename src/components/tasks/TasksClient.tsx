'use client'

import { useState, useMemo, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  CalendarCheck2,
  Plus,
  CheckCircle2,
  Circle,
  Phone,
  MessageSquare,
  Mail,
  Users,
  Clock,
  AlertTriangle,
  Trash2,
  Pencil,
  Building2,
  Loader2,
  X,
  Search,
  Check,
  UserCheck,
  User,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { TaskDateTimePicker } from '@/components/tasks/TaskDateTimePicker'

export interface TaskClientOption {
  id: string
  company_name: string
  cnpj?: string | null
  city: string | null
  state: string | null
}

export interface TeamMemberOption {
  id: string
  full_name: string
  role: string
}

export interface TaskItemRow {
  id: string
  client_id: string | null
  assigned_to?: string
  title: string
  task_type: string
  due_date: string
  priority: string
  status: string
  notes: string | null
  completed_at: string | null
  created_at?: string | null
  assignee_name?: string | null
  client: TaskClientOption | null
}

const TASK_TYPE_MAP: Record<string, { label: string; icon: typeof Phone }> = {
  follow_up: { label: 'Follow-up Proposta', icon: Clock },
  ligacao: { label: 'Ligação Telefônica', icon: Phone },
  whatsapp: { label: 'Mensagem WhatsApp', icon: MessageSquare },
  email: { label: 'E-mail Técnico', icon: Mail },
  reuniao: { label: 'Reunião / Visita', icon: Users },
}

const PRIORITY_BADGE: Record<string, string> = {
  alta: 'bg-red-100/80 text-red-700 border-red-300 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30',
  media: 'bg-amber-100/80 text-amber-800 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30',
  baixa: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30',
}

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  gerente: 'Gerente',
  vendedor: 'Vendedor',
}

function getDefaultDueDateInput() {
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const yyyy = tomorrow.getFullYear()
  const mm = String(tomorrow.getMonth() + 1).padStart(2, '0')
  const dd = String(tomorrow.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}T10:00`
}

function toLocalDateTimeInput(isoDate: string) {
  const d = new Date(isoDate)
  if (Number.isNaN(d.getTime())) return getDefaultDueDateInput()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const hh = String(d.getHours()).padStart(2, '0')
  const min = String(d.getMinutes()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`
}

export function TasksClient({
  initialTasks,
  clients,
  currentUserId,
  currentUserRole = 'vendedor',
  teamMembers = [],
}: {
  initialTasks: TaskItemRow[]
  clients: TaskClientOption[]
  currentUserId: string
  currentUserRole?: string
  teamMembers?: TeamMemberOption[]
}) {
  const router = useRouter()
  const canAssignOthers =
    currentUserRole === 'admin' || currentUserRole === 'gerente'

  const [tasks, setTasks] = useState<TaskItemRow[]>(initialTasks)
  const [selectedTask, setSelectedTask] = useState<TaskItemRow | null>(null)
  const [tab, setTab] = useState<
    'todas_pendentes' | 'atrasadas' | 'hoje' | 'concluidas'
  >('todas_pendentes')

  // Filtro de visualização por responsável (Admin / Gerente): 'mine' | 'all' | userId
  const [assigneeFilter, setAssigneeFilter] = useState<string>('mine')

  // Formulário de criação / edição de tarefa
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [assignedTo, setAssignedTo] = useState(currentUserId)
  const [clientId, setClientId] = useState('')
  const [clientSearch, setClientSearch] = useState('')
  const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false)
  const clientBoxRef = useRef<HTMLDivElement>(null)

  const [taskType, setTaskType] = useState('follow_up')
  const [priority, setPriority] = useState('media')
  const [dueDate, setDueDate] = useState(getDefaultDueDateInput)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [delegationFeedback, setDelegationFeedback] = useState<string | null>(
    null
  )

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        clientBoxRef.current &&
        !clientBoxRef.current.contains(event.target as Node)
      ) {
        setIsClientDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (!selectedTask) return
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setSelectedTask(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [selectedTask])

  const memberNameMap = useMemo(() => {
    const map = new Map<string, TeamMemberOption>()
    for (const m of teamMembers) {
      map.set(m.id, m)
    }
    return map
  }, [teamMembers])

  const filteredClientOptions = useMemo(() => {
    const term = clientSearch.trim().toLowerCase()
    if (!term) return []

    const numericTerm = term.replace(/\D/g, '')

    return clients
      .filter((c) => {
        const matchName = c.company_name.toLowerCase().includes(term)
        const matchCity = Boolean(c.city) && c.city!.toLowerCase().includes(term)
        const matchCnpj =
          Boolean(c.cnpj) &&
          (c.cnpj!.toLowerCase().includes(term) ||
            (numericTerm.length > 0 &&
              c.cnpj!.replace(/\D/g, '').includes(numericTerm)))

        return matchName || matchCity || matchCnpj
      })
      .slice(0, 8)
  }, [clients, clientSearch])

  const selectedClientObj = useMemo(
    () => clients.find((c) => c.id === clientId) ?? null,
    [clients, clientId]
  )

  // Tarefas filtradas pelo responsável selecionado (para Admin/Gerente)
  const scopedTasks = useMemo(() => {
    if (!canAssignOthers) {
      return tasks.filter((t) => (t.assigned_to || currentUserId) === currentUserId)
    }
    if (assigneeFilter === 'all') {
      return tasks
    }
    if (assigneeFilter === 'mine') {
      return tasks.filter((t) => (t.assigned_to || currentUserId) === currentUserId)
    }
    return tasks.filter((t) => t.assigned_to === assigneeFilter)
  }, [tasks, canAssignOthers, assigneeFilter, currentUserId])

  const now = new Date()
  const todayStr = now.toISOString().slice(0, 10)

  const counts = useMemo(() => {
    const pending = scopedTasks.filter((t) => t.status !== 'concluida')
    const overdue = pending.filter((t) => new Date(t.due_date) < now)
    const today = pending.filter((t) => t.due_date.slice(0, 10) === todayStr)
    const completed = scopedTasks.filter((t) => t.status === 'concluida')

    return {
      pending: pending.length,
      overdue: overdue.length,
      today: today.length,
      completed: completed.length,
    }
  }, [scopedTasks, todayStr])

  const filteredTasks = useMemo(() => {
    return scopedTasks.filter((t) => {
      const isDone = t.status === 'concluida'
      if (tab === 'concluidas') return isDone
      if (isDone) return false

      if (tab === 'atrasadas') {
        return new Date(t.due_date) < new Date()
      }
      if (tab === 'hoje') {
        return t.due_date.slice(0, 10) === todayStr
      }
      return true
    })
  }, [scopedTasks, tab, todayStr])

  function resetForm() {
    setEditingTaskId(null)
    setTitle('')
    // Se estiver filtrando um vendedor específico na gestão, já pré-seleciona ele ao criar nova tarefa
    const defaultAssignee =
      canAssignOthers &&
      assigneeFilter !== 'mine' &&
      assigneeFilter !== 'all'
        ? assigneeFilter
        : currentUserId
    setAssignedTo(defaultAssignee)
    setClientId('')
    setClientSearch('')
    setTaskType('follow_up')
    setPriority('media')
    setDueDate(getDefaultDueDateInput())
    setNotes('')
    setFormError(null)
    setIsClientDropdownOpen(false)
  }

  function handleToggleForm() {
    setDelegationFeedback(null)
    if (isFormOpen) {
      setIsFormOpen(false)
      resetForm()
    } else {
      resetForm()
      setIsFormOpen(true)
    }
  }

  function handleStartEdit(task: TaskItemRow) {
    setDelegationFeedback(null)
    setEditingTaskId(task.id)
    setTitle(task.title)
    setAssignedTo(task.assigned_to || currentUserId)
    setClientId(task.client_id ?? '')
    setClientSearch(task.client?.company_name ?? '')
    setTaskType(task.task_type || 'follow_up')
    setPriority(task.priority || 'media')
    setDueDate(toLocalDateTimeInput(task.due_date))
    setNotes(task.notes ?? '')
    setFormError(null)
    setIsClientDropdownOpen(false)
    setIsFormOpen(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function handleSelectClient(client: TaskClientOption) {
    setClientId(client.id)
    setClientSearch(client.company_name)
    setIsClientDropdownOpen(false)
  }

  function handleClearClient() {
    setClientId('')
    setClientSearch('')
    setIsClientDropdownOpen(false)
  }

  async function handleSubmitTask(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() || !dueDate) return

    setSaving(true)
    setFormError(null)
    setDelegationFeedback(null)

    const supabase = createClient()
    const isoDue = new Date(dueDate).toISOString()
    const selectedClient = clients.find((c) => c.id === clientId) ?? null
    const targetAssignee = canAssignOthers ? assignedTo : currentUserId
    const isAssignedToAnother = targetAssignee !== currentUserId
    const targetMember = teamMembers.find((m) => m.id === targetAssignee)

    if (editingTaskId) {
      const { error } = await supabase
        .from('tasks')
        .update({
          client_id: clientId || null,
          assigned_to: targetAssignee,
          title: title.trim(),
          task_type: taskType,
          priority,
          due_date: isoDue,
          notes: notes.trim() || null,
        })
        .eq('id', editingTaskId)

      if (error) {
        setFormError(`Erro ao atualizar tarefa: ${error.message}`)
        setSaving(false)
        return
      }

      setTasks((prev) =>
        prev
          .map((t) =>
            t.id === editingTaskId
              ? {
                  ...t,
                  client_id: clientId || null,
                  assigned_to: targetAssignee,
                  title: title.trim(),
                  task_type: taskType,
                  priority,
                  due_date: isoDue,
                  notes: notes.trim() || null,
                  client: selectedClient,
                }
              : t
          )
          .sort(
            (a, b) =>
              new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
          )
      )

      if (isAssignedToAnother) {
        setDelegationFeedback(
          `Tarefa atualizada e atribuída a ${targetMember?.full_name || 'outro usuário'}.`
        )
      }

      setIsFormOpen(false)
      resetForm()
      router.refresh()
      setSaving(false)
      return
    }

    const { data, error } = await supabase
      .from('tasks')
      .insert({
        client_id: clientId || null,
        assigned_to: targetAssignee,
        title: title.trim(),
        task_type: taskType,
        priority,
        due_date: isoDue,
        status: 'pendente',
        notes: notes.trim() || null,
      })
      .select('id')
      .single()

    if (error) {
      setFormError(`Erro ao salvar tarefa: ${error.message}`)
      setSaving(false)
      return
    }

    if (data) {
      const newTask: TaskItemRow = {
        id: data.id,
        client_id: clientId || null,
        assigned_to: targetAssignee,
        title: title.trim(),
        task_type: taskType,
        due_date: isoDue,
        priority,
        status: 'pendente',
        notes: notes.trim() || null,
        completed_at: null,
        client: selectedClient,
      }

      setTasks((prev) =>
        [...prev, newTask].sort(
          (a, b) =>
            new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
        )
      )

      if (isAssignedToAnother) {
        setDelegationFeedback(
          `Tarefa adicionada à agenda de ${targetMember?.full_name || 'vendedor'}. Use o filtro "Responsável" abaixo para acompanhar ou editar.`
        )
      }

      setIsFormOpen(false)
      resetForm()
      router.refresh()
    }

    setSaving(false)
  }

  async function handleToggleComplete(task: TaskItemRow): Promise<boolean> {
    const nextStatus = task.status === 'concluida' ? 'pendente' : 'concluida'
    const completedAt =
      nextStatus === 'concluida' ? new Date().toISOString() : null

    const supabase = createClient()
    const { error } = await supabase
      .from('tasks')
      .update({
        status: nextStatus,
        completed_at: completedAt,
      })
      .eq('id', task.id)

    if (!error) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? { ...t, status: nextStatus, completed_at: completedAt }
            : t
        )
      )

      if (nextStatus === 'concluida' && task.client_id) {
        await supabase.from('client_timeline').insert({
          client_id: task.client_id,
          user_id: currentUserId,
          event_type: 'tarefa',
          description: `Follow-up concluído: ${task.title}`,
        })
      }

      router.refresh()
      return true
    }
    return false
  }

  async function handleDeleteTask(taskId: string) {
    const supabase = createClient()
    const { error } = await supabase.from('tasks').delete().eq('id', taskId)
    if (!error) {
      if (editingTaskId === taskId) {
        setIsFormOpen(false)
        resetForm()
      }
      setTasks((prev) => prev.filter((t) => t.id !== taskId))
      router.refresh()
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            {canAssignOthers
              ? 'Agenda de Follow-ups & Gestão da Equipe'
              : 'Minha Agenda de Follow-ups & Tarefas'}
          </h1>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            {canAssignOthers
              ? 'Acompanhe seus compromissos e gerencie as tarefas atribuídas aos vendedores'
              : 'Controle individual de retornos comerciais, ligações e visitas técnicas'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleForm}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-xs font-medium text-slate-900 dark:text-white shadow-lg shadow-[#7C3AED]/25 transition cursor-pointer"
        >
          {isFormOpen ? (
            <>
              <X className="w-4 h-4" />
              <span>Fechar Formulário</span>
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              <span>Novo Follow-up / Tarefa</span>
            </>
          )}
        </button>
      </div>

      {/* Feedback de Atribuição para Outro Usuário */}
      {delegationFeedback && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{delegationFeedback}</span>
          </div>
          <button
            type="button"
            onClick={() => setDelegationFeedback(null)}
            className="text-emerald-400 hover:text-slate-900 dark:hover:text-white dark:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Formulário Rápido de Criação / Edição */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmitTask}
          className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#7C3AED]/40 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {editingTaskId
                ? 'Editar Compromisso Comercial'
                : 'Agendar Novo Compromisso Comercial'}
            </h2>
            {editingTaskId && (
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-md bg-[#7C3AED]/20 text-[#A855F7] border border-[#7C3AED]/30">
                Modo de Edição
              </span>
            )}
          </div>

          {formError && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className={canAssignOthers ? 'md:col-span-8' : 'md:col-span-6'}>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Descrição da Tarefa / Follow-up *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Cobrar retorno da proposta de mantas filtrantes..."
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            {canAssignOthers && (
              <div className="md:col-span-4">
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Responsável pela Tarefa *
                </label>
                <select
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
                >
                  <option value={currentUserId}>Minha Agenda (Eu)</option>
                  {teamMembers
                    .filter((m) => m.id !== currentUserId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.full_name} ({ROLE_LABELS[m.role] || m.role})
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Busca de Cliente com Sugestões em Tempo Real */}
            <div
              ref={clientBoxRef}
              className={
                canAssignOthers ? 'md:col-span-12 relative' : 'md:col-span-6 relative'
              }
            >
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs text-[#94A3B8]">
                  Cliente Vinculado (Opcional)
                </label>
                {selectedClientObj && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                    <Check className="w-3 h-3" />
                    Vinculado
                  </span>
                )}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={clientSearch}
                  onFocus={() => {
                    if (clientSearch.trim().length > 0 && !clientId) {
                      setIsClientDropdownOpen(true)
                    }
                  }}
                  onChange={(e) => {
                    const val = e.target.value
                    setClientSearch(val)
                    if (clientId) setClientId('')
                    setIsClientDropdownOpen(val.trim().length > 0)
                  }}
                  placeholder="Buscar por razão social, CNPJ ou cidade..."
                  className={`w-full h-10 pl-10 pr-9 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border text-sm text-slate-900 dark:text-white placeholder:text-slate-600 focus:outline-none transition ${ clientId ? 'border-emerald-500/50 focus:border-emerald-500' : 'border-[#1E1C2E] focus:border-[#7C3AED]' }`}
                />
                {(clientSearch || clientId) && (
                  <button
                    type="button"
                    onClick={handleClearClient}
                    title="Limpar cliente (deixar tarefa interna)"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Dropdown de Sugestões de Clientes */}
              {isClientDropdownOpen && clientSearch.trim().length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl max-h-64 overflow-y-auto divide-y divide-[#1E1C2E]">
                  {filteredClientOptions.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-[#94A3B8]">
                      Nenhum cliente encontrado para &ldquo;{clientSearch}&rdquo;.
                    </div>
                  ) : (
                    filteredClientOptions.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectClient(c)}
                        className="w-full text-left px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#1A1829] flex items-center gap-3 transition cursor-pointer"
                      >
                        <Building2 className="w-4 h-4 text-[#A855F7] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-slate-900 dark:text-white truncate">
                            {c.company_name}
                          </p>
                          <p className="text-[11px] text-[#94A3B8] truncate">
                            {[
                              c.cnpj,
                              c.city ? `${c.city}/${c.state ?? ''}` : null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || 'Cliente cadastrado'}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs text-[#94A3B8] mb-1">
                Canal / Tipo de Ação
              </label>
              <select
                value={taskType}
                onChange={(e) => setTaskType(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              >
                <option value="follow_up">Follow-up Proposta</option>
                <option value="whatsapp">Mensagem WhatsApp</option>
                <option value="ligacao">Ligação Telefônica</option>
                <option value="email">E-mail Técnico</option>
                <option value="reuniao">Reunião / Visita</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs text-[#94A3B8] mb-1">
                Data e Hora *
              </label>
              <TaskDateTimePicker value={dueDate} onChange={setDueDate} disabled={saving} />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs text-[#94A3B8] mb-1">
                Prioridade
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              >
                <option value="alta">Alta (Urgente)</option>
                <option value="media">Média (Normal)</option>
                <option value="baixa">Baixa</option>
              </select>
            </div>

            <div className="md:col-span-12">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observações adicionais para o atendimento (opcional)..."
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsFormOpen(false)
                resetForm()
              }}
              className="px-4 h-9 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-xs text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 h-9 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-xs font-medium text-slate-900 dark:text-white inline-flex items-center gap-2 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {editingTaskId ? 'Salvar Alterações' : 'Salvar na Agenda'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* Barra de Gestão por Responsável (Apenas Admin e Gerente) */}
      {canAssignOthers && (
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <Users className="w-4 h-4 text-[#A855F7] shrink-0" />
            <span>Visualizar agenda de:</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAssigneeFilter('mine')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${ assigneeFilter === 'mine' ? 'bg-[#7C3AED] border-[#7C3AED] text-white' : 'bg-slate-50 dark:bg-[#0B0A10] border-[#1E1C2E] text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white' }`}
            >
              Minha Agenda (Eu)
            </button>

            <button
              type="button"
              onClick={() => setAssigneeFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${ assigneeFilter === 'all' ? 'bg-[#7C3AED] border-[#7C3AED] text-white' : 'bg-slate-50 dark:bg-[#0B0A10] border-[#1E1C2E] text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white' }`}
            >
              Toda a Equipe ({tasks.length})
            </button>

            <select
              value={
                assigneeFilter !== 'mine' && assigneeFilter !== 'all'
                  ? assigneeFilter
                  : ''
              }
              onChange={(e) => {
                if (e.target.value) setAssigneeFilter(e.target.value)
              }}
              className={`h-8 px-3 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED] ${ assigneeFilter !== 'mine' && assigneeFilter !== 'all' ? 'border-[#7C3AED] text-[#A855F7]' : 'border-[#1E1C2E]' }`}
            >
              <option value="">Filtrar por usuário específico...</option>
              {teamMembers
                .filter((m) => m.id !== currentUserId)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name} ({ROLE_LABELS[m.role] || m.role})
                  </option>
                ))}
            </select>
          </div>
        </div>
      )}

      {/* Abas de Filtro */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('todas_pendentes')}
          className={`px-4 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${ tab === 'todas_pendentes' ? 'bg-[#7C3AED]/20 border-[#7C3AED] text-white' : 'bg-white dark:bg-[#13121D] border-[#1E1C2E] text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white' }`}
        >
          Pendentes ({counts.pending})
        </button>

        <button
          type="button"
          onClick={() => setTab('atrasadas')}
          className={`px-4 py-2 rounded-xl text-xs font-medium border transition inline-flex items-center gap-1.5 cursor-pointer ${ tab === 'atrasadas' ? 'bg-red-500/20 border-red-500 text-red-200' : 'bg-white dark:bg-[#13121D] border-[#1E1C2E] text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white dark:text-white' }`}
        >
          {counts.overdue > 0 && <AlertTriangle className="w-3.5 h-3.5 text-red-400" />}
          <span>Atrasadas ({counts.overdue})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('hoje')}
          className={`px-4 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${ tab === 'hoje' ? 'bg-amber-500/20 border-amber-500 text-amber-200' : 'bg-white dark:bg-[#13121D] border-[#1E1C2E] text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white dark:text-white' }`}
        >
          Para Hoje ({counts.today})
        </button>

        <button
          type="button"
          onClick={() => setTab('concluidas')}
          className={`px-4 py-2 rounded-xl text-xs font-medium border transition cursor-pointer ${ tab === 'concluidas' ? 'bg-emerald-500/20 border-emerald-500 text-emerald-200' : 'bg-white dark:bg-[#13121D] border-[#1E1C2E] text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white dark:text-white' }`}
        >
          Concluídas ({counts.completed})
        </button>
      </div>

      {/* Lista de Tarefas */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-12 text-center space-y-3">
          <CalendarCheck2 className="w-10 h-10 text-[#94A3B8] mx-auto opacity-50" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Nenhum compromisso nesta visualização
          </h3>
          <p className="text-xs text-[#94A3B8] max-w-md mx-auto">
            Clique em <strong className="text-slate-900 dark:text-white">Novo Follow-up / Tarefa</strong>{' '}
            acima para agendar um retorno ou altere o filtro de responsável.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const isDone = task.status === 'concluida'
            const dueObj = new Date(task.due_date)
            const isOverdue = !isDone && dueObj < new Date()
            const typeInfo =
              TASK_TYPE_MAP[task.task_type] ?? TASK_TYPE_MAP.follow_up
            const TypeIcon = typeInfo.icon
            const isBeingEdited = editingTaskId === task.id
            const ownerMember = task.assigned_to
              ? memberNameMap.get(task.assigned_to)
              : null

            return (
              <div
                key={task.id}
                className={`p-4 rounded-2xl bg-white dark:bg-[#13121D] border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${ isBeingEdited ? 'border-[#7C3AED] ring-1 ring-[#7C3AED]/40' : isOverdue ? 'border-red-500/40' : isDone ? 'border-[#1E1C2E] opacity-70' : 'border-[#1E1C2E] hover:border-[#7C3AED]/40' }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handleToggleComplete(task)}
                    title={isDone ? 'Reabrir tarefa' : 'Marcar como concluída'}
                    className="mt-0.5 text-[#94A3B8] hover:text-emerald-400 transition shrink-0 cursor-pointer"
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => setSelectedTask(task)}
                        className={`text-sm font-semibold hover:text-[#A855F7] transition cursor-pointer ${ isDone ? 'line-through text-[#94A3B8]' : 'text-slate-900 dark:text-white dark:text-white' }`}
                      >
                        {task.title}
                      </button>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-violet-50 text-violet-700 border border-violet-200 dark:bg-[#0B0A10] dark:text-[#A855F7] dark:border-[#1E1C2E] text-[11px]">
                        <TypeIcon className="w-3 h-3" />
                        {typeInfo.label}
                      </span>

                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold uppercase ${ PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.media }`}
                      >
                        {task.priority}
                      </span>

                      {canAssignOthers && task.assigned_to && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] ${ task.assigned_to === currentUserId ? 'bg-slate-500/10 border-slate-500/30 text-slate-700 dark:text-slate-300' : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300' }`}
                        >
                          <User className="w-3 h-3" />
                          {task.assigned_to === currentUserId
                            ? 'Minha Agenda'
                            : ownerMember?.full_name || 'Vendedor'}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                      {task.client && (
                        <Link
                          href={`/clientes/${task.client.id}`}
                          className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300 hover:text-[#A855F7] transition"
                        >
                          <Building2 className="w-3.5 h-3.5 text-[#94A3B8]" />
                          <span>{task.client.company_name}</span>
                        </Link>
                      )}

                      <span
                        className={
                          isOverdue ? 'text-red-400 font-medium' : 'text-[#94A3B8]'
                        }
                      >
                        {dueObj.toLocaleDateString('pt-BR')} às{' '}
                        {dueObj.toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                        {isOverdue ? ' (Atrasada)' : ''}
                      </span>
                    </div>

                    {task.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 pt-0.5">
                        {task.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(task)}
                    title="Editar tarefa"
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-400 hover:text-[#A855F7] hover:bg-[#7C3AED]/10 transition cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteTask(task.id)}
                    title="Excluir tarefa"
                    className="p-2 rounded-lg text-slate-600 dark:text-slate-600 dark:text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
      {selectedTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedTask(null) }}>
          <section role="dialog" aria-modal="true" aria-labelledby="task-dialog-title" className="w-full max-w-xl rounded-2xl border border-[#2A2740] bg-white dark:bg-[#13121D] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4"><div><h2 id="task-dialog-title" className="text-lg font-semibold text-slate-900 dark:text-white">{selectedTask.title}</h2><p className="mt-1 text-sm text-[#94A3B8]">{TASK_TYPE_MAP[selectedTask.task_type]?.label ?? selectedTask.task_type} · Prioridade {selectedTask.priority} · {selectedTask.status}</p></div><button type="button" aria-label="Fechar detalhes" onClick={() => setSelectedTask(null)} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:bg-[#1A1829] dark:hover:text-white transition-colors cursor-pointer"><X className="h-5 w-5" /></button></div>
            <dl className="mt-5 space-y-3 text-sm"><div><dt className="text-slate-500 dark:text-[#94A3B8]">Agendada</dt><dd className="text-slate-900 dark:text-white">{new Date(selectedTask.due_date).toLocaleString('pt-BR')}</dd></div><div><dt className="text-slate-500 dark:text-[#94A3B8]">Responsável</dt><dd className="text-slate-900 dark:text-white">{selectedTask.assignee_name ?? memberNameMap.get(selectedTask.assigned_to ?? '')?.full_name ?? 'Não informado'}</dd></div><div><dt className="text-slate-500 dark:text-[#94A3B8]">Cliente</dt><dd>{selectedTask.client ? <Link href={`/clientes/${selectedTask.client.id}`} onClick={() => setSelectedTask(null)} className="text-violet-700 hover:text-violet-950 hover:underline dark:text-[#C4B5FD] dark:hover:text-white dark:text-white cursor-pointer">{selectedTask.client.company_name}</Link> : <span className="text-slate-900 dark:text-white">Sem cliente vinculado</span>}</dd></div><div><dt className="text-slate-500 dark:text-[#94A3B8]">Observações</dt><dd className="whitespace-pre-wrap text-slate-900 dark:text-white">{selectedTask.notes || 'Sem observações.'}</dd></div><div><dt className="text-slate-500 dark:text-[#94A3B8]">Criada em</dt><dd className="text-slate-900 dark:text-white">{selectedTask.created_at ? new Date(selectedTask.created_at).toLocaleString('pt-BR') : 'Não informado'}</dd></div></dl>
            <div className="mt-6 flex flex-wrap justify-end gap-2"><button type="button" onClick={async () => { const previousStatus = selectedTask.status; const success = await handleToggleComplete(selectedTask); if (success) setSelectedTask((prev) => prev ? { ...prev, status: previousStatus === 'concluida' ? 'pendente' : 'concluida', completed_at: previousStatus === 'concluida' ? null : new Date().toISOString() } : null) }} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:hover:bg-emerald-500 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors cursor-pointer">{selectedTask.status === 'concluida' ? 'Reabrir tarefa' : 'Concluir tarefa'}</button><button type="button" onClick={() => { handleStartEdit(selectedTask); setSelectedTask(null) }} className="rounded-xl border border-slate-300 dark:border-[#37334D] bg-slate-50 hover:bg-slate-200/80 dark:bg-transparent dark:hover:bg-[#1A1829] px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer">Editar tarefa</button><button type="button" onClick={async () => { await handleDeleteTask(selectedTask.id); setSelectedTask(null) }} className="rounded-xl border border-red-300 dark:border-red-500/30 bg-red-50 hover:bg-red-100 hover:border-red-400 dark:bg-red-500/10 dark:hover:bg-red-500/20 px-4 py-2 text-sm font-semibold text-red-700 dark:text-red-300 transition-colors cursor-pointer">Excluir tarefa</button></div>
          </section>
        </div>
      )}
    </div>
  )
}
