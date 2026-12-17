'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Circle, Clock3, ListTodo, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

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

const channelLabels: Record<string, string> = { follow_up: 'Follow-up', whatsapp: 'WhatsApp', ligacao: 'Ligação', email: 'E-mail', reuniao: 'Reunião' }
const priorityClasses: Record<string, string> = { alta: 'border-red-500/30 bg-red-500/10 text-red-300', media: 'border-amber-500/30 bg-amber-500/10 text-amber-300', baixa: 'border-slate-500/30 bg-slate-500/10 text-slate-300' }

export function DailyTasksChecklist({ initialTasks, currentUserId }: { initialTasks: DailyTaskRow[]; currentUserId: string }) {
  const [tasks, setTasks] = useState(initialTasks)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const router = useRouter()
  const orderedTasks = useMemo(() => [...tasks].sort((a, b) => new Date(a.due_date).getTime() - new Date(b.due_date).getTime()), [tasks])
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

  return <section className="rounded-2xl border border-[#1E1C2E] bg-[#13121D] p-5 sm:p-6" aria-labelledby="daily-tasks-heading">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><div className="flex items-center gap-2"><ListTodo className="h-5 w-5 text-[#A78BFA]" /><h2 id="daily-tasks-heading" className="text-base font-semibold text-white">Tarefas do Dia</h2><span className="rounded-full border border-[#7C3AED]/30 bg-[#7C3AED]/15 px-2 py-0.5 text-xs font-semibold text-[#C4B5FD]">{completed}/{tasks.length} concluídas</span></div><p className="mt-1 text-xs text-[#94A3B8]">Agenda de hoje, organizada por horário</p></div>
      <Link href="/tarefas" className="text-xs font-medium text-[#C4B5FD] hover:text-white">Ver agenda completa →</Link>
    </div>
    {orderedTasks.length === 0 ? <div className="rounded-xl border border-[#1E1C2E] bg-[#0B0A10]/60 px-4 py-6 text-center text-sm text-[#94A3B8]">Nenhuma tarefa agendada para hoje.</div> : <div className="space-y-2">{orderedTasks.map((task) => {
      const done = task.status === 'concluida'
      return <article key={task.id} className={`flex items-center gap-3 rounded-xl border border-[#1E1C2E] bg-[#0B0A10]/65 p-3 transition ${done ? 'opacity-70' : ''}`}>
        <button type="button" disabled={updatingId !== null} onClick={() => void toggle(task)} aria-label={done ? `Reabrir ${task.title}` : `Concluir ${task.title}`} className="shrink-0 text-[#A78BFA] disabled:opacity-50">{updatingId === task.id ? <Loader2 className="h-5 w-5 animate-spin" /> : done ? <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white"><Check className="h-3.5 w-3.5" /></span> : <Circle className="h-5 w-5" />}</button>
        <Link href={task.client_id ? `/clientes/${task.client_id}` : '/tarefas'} className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className={`truncate text-sm font-medium text-white ${done ? 'line-through' : ''}`}>{task.title}</span><span className={`rounded-md border px-1.5 py-0.5 text-[10px] capitalize ${priorityClasses[task.priority] ?? priorityClasses.media}`}>{task.priority}</span></div><div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#94A3B8]"><span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" />{new Date(task.due_date).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><span>{channelLabels[task.task_type] ?? task.task_type}</span><span className="truncate">{task.client_name ?? 'Atividade interna'}</span>{task.assignee_name && <span className="truncate">{task.assignee_name}</span>}</div></Link>
      </article>
    })}</div>}
  </section>
}
