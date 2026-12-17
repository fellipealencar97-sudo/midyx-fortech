'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Circle, Clock3, ListTodo, Loader2, Plus, Users, Calendar } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { TaskDateTimePicker } from '@/components/tasks/TaskDateTimePicker'

export interface DailyTaskRow {
  id: string
  title: string
  due_date: string
  task_type: string
  priority: string
  status: string
  completed_at: string | null
  client_id: string | null
  assigned_to: string | null
  client_name: string | null
  assignee_name: string | null
}

interface ClientWithoutTaskRow { id: string; company_name: string; kanban_stage: string; owner_id: string | null; owner_name: string | null }

const channelLabels: Record<string, string> = { follow_up: 'Follow-up', whatsapp: 'WhatsApp', ligacao: 'Ligação', email: 'E-mail', reuniao: 'Reunião' }
const priorityClasses: Record<string, string> = { alta: 'border-red-300 bg-red-100/80 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300', media: 'border-amber-300 bg-amber-100/80 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300', baixa: 'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-500/30 dark:bg-slate-500/10 dark:text-slate-300' }

export function DailyTasksChecklist({ initialTasks, currentUserId, clientsWithoutTasks = [], canViewTeam = false }: { initialTasks: DailyTaskRow[]; currentUserId: string; clientsWithoutTasks?: ClientWithoutTaskRow[]; canViewTeam?: boolean }) {
  const [tasks, setTasks] = useState(initialTasks)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'tasks' | 'clients'>('tasks')
  const [taskPeriod, setTaskPeriod] = useState<'all' | 'today' | 'upcoming'>('all')
  const [hideOverdue, setHideOverdue] = useState(false)
  const [schedulingClient, setSchedulingClient] = useState<ClientWithoutTaskRow | null>(null)
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDueDate, setTaskDueDate] = useState(() => { const date = new Date(); date.setDate(date.getDate() + 1); date.setHours(10, 0, 0, 0); const pad = (n: number) => String(n).padStart(2, '0'); return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}` })
  const [taskType, setTaskType] = useState('follow_up')
  const [taskPriority, setTaskPriority] = useState('media')
  const [taskNotes, setTaskNotes] = useState('')
  const [savingTask, setSavingTask] = useState(false)
  const [scheduleError, setScheduleError] = useState('')
  const router = useRouter()
  useEffect(() => { setTasks(initialTasks) }, [initialTasks])
  const todayStart = useMemo(() => { const date = new Date(); date.setHours(0, 0, 0, 0); return date.getTime() }, [])
  const tomorrowStart = useMemo(() => { const date = new Date(todayStart); date.setDate(date.getDate() + 1); return date.getTime() }, [todayStart])
  const overdueTasks = tasks.filter((task) => task.status === 'pendente' && new Date(task.due_date).getTime() < todayStart).sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime())
  const periodTasks = tasks.filter((task) => {
    const dueDate = new Date(task.due_date).getTime()
    if (taskPeriod === 'upcoming') return task.status === 'pendente' && dueDate >= tomorrowStart
    if (taskPeriod === 'today') return (task.status === 'pendente' && dueDate < todayStart) || (dueDate >= todayStart && dueDate < tomorrowStart)
    return true
  })
  const orderedTasks = useMemo(() => [...periodTasks].filter((task) => taskPeriod === 'upcoming' || !hideOverdue || !(task.status === 'pendente' && new Date(task.due_date).getTime() < todayStart)).sort((a, b) => {
    const overdueA = a.status === 'pendente' && new Date(a.due_date).getTime() < todayStart
    const overdueB = b.status === 'pendente' && new Date(b.due_date).getTime() < todayStart
    return Number(overdueB) - Number(overdueA) || new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
  }), [periodTasks, hideOverdue, todayStart, taskPeriod])
  const completed = tasks.filter((task) => task.status === 'concluida').length

  async function toggle(task: DailyTaskRow) {
    if (updatingId) return
    const complete = task.status !== 'concluida'
    const completedAt = complete ? new Date().toISOString() : null
    setUpdatingId(task.id)
    setTasks((items) => items.map((item) => item.id === task.id ? { ...item, status: complete ? 'concluida' : 'pendente', completed_at: completedAt } : item))
    const supabase = createClient()
    const { error } = await supabase.from('tasks').update({ status: complete ? 'concluida' : 'pendente', completed_at: completedAt }).eq('id', task.id)
    if (error) {
      setTasks((items) => items.map((item) => item.id === task.id ? task : item))
      setUpdatingId(null)
      return
    }
    if (complete && task.client_id) {
      await supabase.from('client_timeline').insert({ client_id: task.client_id, user_id: currentUserId, event_type: 'tarefa', description: `Follow-up concluído: ${task.title}` })
    }
    setUpdatingId(null)
    router.refresh()
  }

  async function saveQuickTask(event: React.FormEvent) {
    event.preventDefault()
    if (!schedulingClient || !taskTitle.trim()) return
    setSavingTask(true); setScheduleError('')
    const supabase = createClient()
    const dueDate = new Date(taskDueDate).toISOString()
    const assignedTo = schedulingClient.owner_id || currentUserId
    const { error } = await supabase.from('tasks').insert({ client_id: schedulingClient.id, assigned_to: assignedTo, title: taskTitle.trim(), due_date: dueDate, task_type: taskType, priority: taskPriority, status: 'pendente', notes: taskNotes.trim() || null })
    if (error) { setScheduleError('Não foi possível agendar a tarefa.'); setSavingTask(false); return }
    const scheduled = new Date(dueDate).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
    const { error: timelineError } = await supabase.from('client_timeline').insert({ client_id: schedulingClient.id, user_id: currentUserId, event_type: 'tarefa', description: `Tarefa agendada: ${taskTitle.trim()} — ${scheduled}` })
    if (timelineError) { setScheduleError('A tarefa foi criada, mas não foi possível registrar na timeline.'); setSavingTask(false); router.refresh(); return }
    setSavingTask(false); setSchedulingClient(null); setTaskTitle(''); setTaskNotes(''); setActiveTab('tasks'); router.refresh()
  }

  function openSchedule(client: ClientWithoutTaskRow) {
    setSchedulingClient(client); setTaskTitle(`Follow-up: ${client.company_name}`); setScheduleError('')
    const date = new Date(); date.setDate(date.getDate() + 1); date.setHours(10, 0, 0, 0); const pad = (n: number) => String(n).padStart(2, '0'); setTaskDueDate(`${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`)
  }

  return <section className="rounded-2xl border border-[#1E1C2E] bg-white dark:bg-[#13121D] p-5 sm:p-6" aria-labelledby="daily-tasks-heading">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0 flex-1 rounded-md"><div className="flex flex-wrap items-center gap-2"><ListTodo className="h-5 w-5 text-[#A78BFA]" /><div className="inline-flex rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] p-1"><button type="button" onClick={() => setActiveTab('tasks')} className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${activeTab === 'tasks' ? 'bg-[#7C3AED] text-white hover:bg-violet-700' : 'text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#1A1829]'}`}>Tarefas do Dia &amp; Próximas</button><button type="button" onClick={() => setActiveTab('clients')} className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${activeTab === 'clients' ? 'bg-[#7C3AED] text-white hover:bg-violet-700' : 'text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#1A1829]'}`}>Clientes sem Tarefa ({clientsWithoutTasks.length})</button></div>{activeTab === 'tasks' && <span className="rounded-full border border-[#7C3AED]/30 bg-[#7C3AED]/15 px-2 py-0.5 text-xs font-semibold text-violet-700 dark:text-[#C4B5FD]">{completed}/{tasks.length} concluídas</span>}</div><p className="mt-1 text-xs text-[#94A3B8]">{activeTab === 'tasks' ? 'Agenda de hoje, atrasadas e próximas' : 'Clientes ativos sem atividade pendente'}</p></div>
      <Link href="/tarefas" className="text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#C4B5FD] dark:hover:text-white dark:text-white cursor-pointer">Ver agenda completa →</Link>
    </div>
    {activeTab === 'tasks' && <div className="mb-3 flex flex-wrap gap-2">{([['all', 'Todas'], ['today', 'Hoje e Atrasadas'], ['upcoming', 'Próximas']] as const).map(([key, label]) => <button key={key} type="button" onClick={() => setTaskPeriod(key)} className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${taskPeriod === key ? 'border-[#7C3AED] bg-[#7C3AED] text-white hover:bg-violet-700' : 'border-[#1E1C2E] bg-slate-50 text-slate-700 hover:bg-slate-100 dark:bg-[#0B0A10] dark:text-[#94A3B8] dark:hover:bg-[#1A1829]'}`}>{label}</button>)}</div>}
    {activeTab === 'clients' ? clientsWithoutTasks.length === 0 ? <div className="rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/60 px-4 py-6 text-center text-sm text-[#94A3B8]">Todos os clientes ativos têm uma tarefa pendente.</div> : <div className="max-h-[28rem] space-y-2 overflow-y-auto">{clientsWithoutTasks.map((client) => <article key={client.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/65 p-3"><Users className="h-4 w-4 shrink-0 text-[#A78BFA]" /><Link href={`/clientes/${client.id}`} className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-900 dark:text-white">{client.company_name}</span><span className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]"><span className="rounded-md border border-[#7C3AED]/30 bg-[#7C3AED]/10 px-1.5 py-0.5 text-violet-700 dark:text-[#C4B5FD]">{client.kanban_stage.replaceAll('_', ' ')}</span>{canViewTeam && <span>{client.owner_name ?? (!client.owner_id ? 'Sem responsável' : null)}</span>}</span></Link><button type="button" onClick={() => openSchedule(client)} className="inline-flex h-9 items-center gap-1 rounded-lg bg-[#7C3AED] px-3 text-xs font-medium text-white hover:bg-violet-700 dark:hover:bg-violet-500 transition-colors cursor-pointer"><Plus className="h-3.5 w-3.5" />Agendar</button></article>)}</div> : <>{taskPeriod !== 'upcoming' && overdueTasks.length > 0 && <button type="button" onClick={() => setHideOverdue((value) => !value)} className="mb-3 text-xs font-medium text-red-600 hover:text-red-700 dark:text-red-300 dark:hover:text-red-200 transition-colors cursor-pointer">{hideOverdue ? 'Mostrar' : 'Ocultar'} atrasadas ({overdueTasks.length})</button>}{orderedTasks.length === 0 ? <div className="rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/60 px-4 py-6 text-center text-sm text-[#94A3B8]">{hideOverdue && overdueTasks.length > 0 ? 'As tarefas atrasadas estão ocultas.' : taskPeriod === 'upcoming' ? 'Nenhuma tarefa próxima agendada.' : 'Nenhuma tarefa agendada para este período.'}</div> : <div className="space-y-2">{orderedTasks.map((task) => {
      const done = task.status === 'concluida'
      return <article key={task.id} className={`flex items-center gap-3 rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/65 p-3 transition ${done ? 'opacity-70' : ''}`}>
        <button type="button" disabled={updatingId !== null} onClick={() => void toggle(task)} aria-label={done ? `Reabrir ${task.title}` : `Concluir ${task.title}`} className="shrink-0 rounded-md p-1 text-violet-700 hover:bg-violet-100 hover:text-violet-900 dark:text-[#A78BFA] dark:hover:bg-[#1A1829] dark:hover:text-white disabled:opacity-50 transition-colors cursor-pointer">{updatingId === task.id ? <Loader2 className="h-5 w-5 animate-spin" /> : done ? <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-slate-900 dark:text-white"><Check className="h-3.5 w-3.5" /></span> : <Circle className="h-5 w-5" />}</button>
        <Link href={task.client_id ? `/clientes/${task.client_id}` : '/tarefas'} className="min-w-0 flex-1 rounded-md hover:bg-slate-100 dark:hover:bg-[#1A1829] transition-colors cursor-pointer"><div className="flex flex-wrap items-center gap-2"><span className={`truncate text-sm font-medium text-slate-900 dark:text-white ${done ? 'line-through' : ''}`}>{task.title}</span><span className={`rounded-md border px-1.5 py-0.5 text-[10px] capitalize ${priorityClasses[task.priority] ?? priorityClasses.media}`}>{task.priority}</span>{(() => { const dueDate = new Date(task.due_date).getTime(); const overdue = task.status === 'pendente' && dueDate < todayStart; const today = dueDate >= todayStart && dueDate < tomorrowStart; const upcoming = dueDate >= tomorrowStart; const period = overdue ? 'Atrasada' : today ? 'Hoje' : 'Próxima'; const badgeClass = overdue ? 'bg-red-50 text-red-700 border-red-200 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30' : today ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30' : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'; const when = today ? `Hoje às ${new Date(task.due_date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : `${new Date(task.due_date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${new Date(task.due_date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; return <><span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${badgeClass}`}>{period}</span><span className="text-xs font-medium text-slate-700 dark:text-slate-200">{when}</span></> })()}</div><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300"><span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />{new Date(task.due_date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><span>{channelLabels[task.task_type] ?? task.task_type}</span><span className="truncate">{task.client_name ?? 'Atividade interna'}</span>{task.assignee_name && <span className="truncate">{task.assignee_name}</span>}</div></Link>
      </article>
    })}</div>}</>}
    {schedulingClient && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="presentation"><form onSubmit={(event) => void saveQuickTask(event)} role="dialog" aria-modal="true" aria-labelledby="quick-task-title" className="w-full max-w-xl space-y-4 rounded-2xl border border-[#1E1C2E] bg-white dark:bg-[#13121D] p-6 shadow-2xl"><div><h3 id="quick-task-title" className="text-lg font-semibold text-slate-900 dark:text-white">Agendar tarefa</h3><p className="mt-1 text-sm text-[#94A3B8]">{schedulingClient.company_name}</p></div><label className="block text-xs text-[#94A3B8]">Título<input required value={taskTitle} onChange={(event) => setTaskTitle(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-sm text-slate-900 dark:text-white" /></label><div><label className="mb-1 block text-xs text-[#94A3B8]">Data e hora</label><TaskDateTimePicker value={taskDueDate} onChange={setTaskDueDate} disabled={savingTask} /></div><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs text-[#94A3B8]">Canal / Tipo<select value={taskType} onChange={(event) => setTaskType(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-sm text-slate-900 dark:text-white">{[['follow_up','Follow-up'],['whatsapp','WhatsApp'],['ligacao','Ligação'],['email','E-mail'],['reuniao','Reunião']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-xs text-[#94A3B8]">Prioridade<select value={taskPriority} onChange={(event) => setTaskPriority(event.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-sm text-slate-900 dark:text-white"><option value="alta">Alta</option><option value="media">Média</option><option value="baixa">Baixa</option></select></label></div><label className="block text-xs text-[#94A3B8]">Observações<textarea value={taskNotes} onChange={(event) => setTaskNotes(event.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 py-2 text-sm text-slate-900 dark:text-white" /></label>{scheduleError && <p role="alert" className="text-xs text-red-600 dark:text-red-300">{scheduleError}</p>}<div className="flex justify-end gap-2"><button type="button" onClick={() => setSchedulingClient(null)} disabled={savingTask} className="h-10 rounded-xl border border-slate-300 dark:border-[#1E1C2E] px-4 text-sm text-slate-700 dark:text-[#94A3B8] hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-[#1A1829] dark:hover:text-white transition-colors cursor-pointer disabled:cursor-not-allowed">Cancelar</button><button type="submit" disabled={savingTask || !taskTitle.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#7C3AED] px-4 text-sm font-medium text-white hover:bg-violet-700 dark:hover:bg-violet-500 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"><Calendar className="h-4 w-4" />{savingTask ? 'Salvando...' : 'Salvar tarefa'}</button></div></form></div>}
  </section>
}
