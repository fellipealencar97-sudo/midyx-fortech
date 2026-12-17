import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Mail,
  MessageSquare,
  Phone,
  User,
  Users,
  ExternalLink,
  AlertTriangle,
  FileText,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

interface TaskDetailPageProps {
  params: Promise<{ id: string }>
}

const TASK_TYPE_MAP: Record<string, { label: string; icon: typeof Phone }> = {
  follow_up: { label: 'Follow-up Proposta', icon: Clock },
  ligacao: { label: 'Ligação Telefônica', icon: Phone },
  whatsapp: { label: 'Mensagem WhatsApp', icon: MessageSquare },
  email: { label: 'E-mail Técnico', icon: Mail },
  reuniao: { label: 'Reunião / Visita', icon: Users },
}

const PRIORITY_META: Record<string, { label: string; badgeClass: string }> = {
  alta: {
    label: 'Alta (Urgente)',
    badgeClass: 'bg-red-500/15 text-red-600 dark:text-red-300 border-red-500/30',
  },
  media: {
    label: 'Média (Normal)',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  baixa: {
    label: 'Baixa',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
}

export default async function TaskDetailPage({ params }: TaskDetailPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, role, active')
    .eq('id', user.id)
    .single()

  if (profileError || !profileData || profileData.active !== true) {
    await supabase.auth.signOut()
    redirect('/login?reason=inactive')
  }

  const currentRole = profileData.role
  const canManageTeam = currentRole === 'admin' || currentRole === 'gerente'

  let query = supabase
    .from('tasks')
    .select(
      `
      *,
      clients (
        id,
        company_name,
        cnpj,
        phone,
        email,
        city,
        state
      ),
      profiles:assigned_to (
        id,
        full_name,
        role
      )
    `
    )
    .eq('id', id)

  if (!canManageTeam) {
    query = query.eq('assigned_to', user.id)
  }

  const { data: task, error } = await query.single()

  if (error || !task) {
    notFound()
  }

  const clientObj = Array.isArray(task.clients)
    ? task.clients[0]
    : task.clients
  const assigneeObj = Array.isArray(task.profiles)
    ? task.profiles[0]
    : task.profiles

  const isDone = task.status === 'concluida'
  const dueObj = new Date(task.due_date)
  const isOverdue = !isDone && dueObj < new Date()

  const typeInfo = TASK_TYPE_MAP[task.task_type] ?? TASK_TYPE_MAP.follow_up
  const TypeIcon = typeInfo.icon
  const priorityInfo = PRIORITY_META[task.priority] ?? PRIORITY_META.media

  async function toggleTaskStatus() {
    'use server'
    const serverSupabase = await createClient()
    const {
      data: { user: actionUser },
    } = await serverSupabase.auth.getUser()

    if (!actionUser) return
    const { data: actionProfile, error: actionProfileError } = await serverSupabase
      .from('profiles')
      .select('id, role, active')
      .eq('id', actionUser.id)
      .single()

    if (actionProfileError || !actionProfile || actionProfile.active !== true) return

    const canManage = actionProfile.role === 'admin' || actionProfile.role === 'gerente'
    const { data: currentTask, error: taskError } = await serverSupabase
      .from('tasks')
      .select('id, status, assigned_to, client_id, title')
      .eq('id', id)
      .single()

    if (taskError || !currentTask || (!canManage && currentTask.assigned_to !== actionUser.id)) return

    const nextStatus = currentTask.status === 'concluida' ? 'pendente' : 'concluida'
    const completedAt =
      nextStatus === 'concluida' ? new Date().toISOString() : null

    let updateQuery = serverSupabase
      .from('tasks')
      .update({
        status: nextStatus,
        completed_at: completedAt,
      })
      .eq('id', currentTask.id)

    if (!canManage) {
      updateQuery = updateQuery.eq('assigned_to', actionUser.id)
    }

    const { error: updateError } = await updateQuery
    if (updateError) throw new Error(`Não foi possível atualizar a tarefa: ${updateError.message}`)

    if (nextStatus === 'concluida' && currentTask.client_id) {
      const { error: timelineError } = await serverSupabase.from('client_timeline').insert({
        client_id: currentTask.client_id,
        user_id: actionUser.id,
        event_type: 'tarefa',
        description: `Follow-up concluído: ${currentTask.title}`,
      })
      if (timelineError) throw new Error(`Tarefa atualizada, mas não foi possível registrar na timeline: ${timelineError.message}`)
    }

    revalidatePath(`/tarefas/${id}`)
    revalidatePath('/tarefas')
  }

  return (
    <div className="space-y-6">
      {/* Barra Superior */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            href="/tarefas"
            className="mt-0.5 inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white transition shrink-0"
            title="Voltar para Agenda de Tarefas"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs font-medium text-[#A855F7]">
                <TypeIcon className="w-3.5 h-3.5" />
                {typeInfo.label}
              </span>

              <span
                className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${priorityInfo.badgeClass}`}
              >
                Prioridade {priorityInfo.label}
              </span>

              {isDone ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Concluída
                </span>
              ) : isOverdue ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/15 border border-red-500/30 text-xs font-medium text-red-600 dark:text-red-300">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Atrasada
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs font-medium text-amber-700 dark:text-amber-300">
                  <Clock className="w-3.5 h-3.5" />
                  Pendente
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-2">
              {task.title}
            </h1>
          </div>
        </div>

        <form action={toggleTaskStatus}>
          <button
            type="submit"
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium transition cursor-pointer ${ isDone ? 'bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-slate-200' : 'bg-emerald-600 hover:bg-emerald-500 text-slate-900 dark:text-white shadow-lg shadow-emerald-600/20' }`}
          >
            {isDone ? (
              <>
                <Circle className="w-4 h-4" />
                <span>Reabrir Tarefa</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>Marcar como Concluída</span>
              </>
            )}
          </button>
        </form>
      </div>

      {/* Cards de Detalhes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Detalhes do Agendamento e Observações */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#A855F7]" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Detalhes do Compromisso
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
              <p className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#A855F7]" />
                Data e Hora Agendada
              </p>
              <p
                className={`font-semibold mt-1 ${ isOverdue ? 'text-red-400' : 'text-slate-900 dark:text-white' }`}
              >
                {dueObj.toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: 'long',
                  year: 'numeric',
                })}{' '}
                às{' '}
                {dueObj.toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
              <p className="text-xs text-[#94A3B8] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#A855F7]" />
                Responsável
              </p>
              <p className="font-semibold text-slate-900 dark:text-white mt-1">
                {assigneeObj?.full_name || 'Usuário atribuído'}
              </p>
            </div>
          </div>

          {isDone && task.completed_at && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-700 dark:text-emerald-300">
              Concluída em{' '}
              {new Date(task.completed_at).toLocaleDateString('pt-BR')} às{' '}
              {new Date(task.completed_at).toLocaleTimeString('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
              .
            </div>
          )}

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-2">
              Observações / Roteiro de Atendimento
            </p>
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {task.notes?.trim()
                ? task.notes
                : 'Nenhuma observação adicional registrada para esta tarefa.'}
            </div>
          </div>
        </div>

        {/* Coluna Direita: Cliente Vinculado */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#A855F7]" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Cliente Vinculado
              </h2>
            </div>

            {clientObj && (
              <Link
                href={`/clientes/${clientObj.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer transition"
              >
                <span>Ver cadastro</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          {clientObj ? (
            <div className="space-y-3 pt-1 text-sm">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                <p className="text-xs text-[#94A3B8]">Razão Social</p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {clientObj.company_name}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                  <p className="text-xs text-[#94A3B8]">CNPJ</p>
                  <p className="font-medium text-slate-200 mt-0.5">
                    {clientObj.cnpj || 'Não informado'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                  <p className="text-xs text-[#94A3B8]">Cidade / UF</p>
                  <p className="font-medium text-slate-200 mt-0.5">
                    {clientObj.city
                      ? `${clientObj.city}${clientObj.state ? ` / ${clientObj.state}` : ''}`
                      : 'Não informado'}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                <p className="text-xs text-[#94A3B8]">Contato Direto</p>
                <p className="font-medium text-slate-200 mt-0.5">
                  {[clientObj.phone, clientObj.email]
                    .filter(Boolean)
                    .join(' • ') || 'Não informado'}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-center">
              <p className="text-xs text-[#94A3B8]">
                Esta é uma tarefa interna sem cliente vinculado.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
