import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import {
  TasksClient,
  type TaskItemRow,
  type TaskClientOption,
  type TeamMemberOption,
} from '@/components/tasks/TasksClient'

export const dynamic = 'force-dynamic'

export default async function TasksPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profileData } = await supabase
    .from('profiles')
    .select('id, full_name, role')
    .eq('id', user.id)
    .single()

  const currentRole = profileData?.role || 'vendedor'
  const canAssignOthers = currentRole === 'admin' || currentRole === 'gerente'

  let tasksQuery = supabase
    .from('tasks')
    .select(
      `
      id,
      client_id,
      assigned_to,
      title,
      task_type,
      due_date,
      priority,
      status,
      notes,
      completed_at,
      created_at,
      profiles:assigned_to(full_name),
      clients (
        id,
        company_name,
        cnpj,
        city,
        state
      )
    `
    )
    .order('due_date', { ascending: true })

  // Vendedor visualiza apenas as próprias tarefas; Admin e Gerente gerenciam toda a equipe
  if (!canAssignOthers) {
    tasksQuery = tasksQuery.eq('assigned_to', user.id)
  }

  const [{ data: tasksData }, { data: clientsData }, { data: profilesData }] =
    await Promise.all([
      tasksQuery,
      supabase
        .from('clients')
        .select('id, company_name, cnpj, city, state')
        .order('company_name', { ascending: true }),
      canAssignOthers
        ? supabase
            .from('profiles')
            .select('id, full_name, role')
            .order('full_name', { ascending: true })
        : Promise.resolve({ data: [] }),
    ])

  const tasks: TaskItemRow[] = (tasksData ?? []).map((t: any) => ({
    id: t.id,
    client_id: t.client_id ?? null,
    assigned_to: t.assigned_to ?? user.id,
    title: t.title,
    task_type: t.task_type || 'follow_up',
    due_date: t.due_date,
    priority: t.priority || 'media',
    status: t.status || 'pendente',
    notes: t.notes ?? null,
    completed_at: t.completed_at ?? null,
    created_at: t.created_at ?? null,
    assignee_name: Array.isArray(t.profiles) ? t.profiles[0]?.full_name ?? null : t.profiles?.full_name ?? null,
    client: Array.isArray(t.clients) ? t.clients[0] ?? null : t.clients ?? null,
  }))

  const clients: TaskClientOption[] = (clientsData ?? []).map((c: any) => ({
    id: c.id,
    company_name: c.company_name,
    cnpj: c.cnpj ?? null,
    city: c.city ?? null,
    state: c.state ?? null,
  }))

  const teamMembers: TeamMemberOption[] = (profilesData ?? []).map((p: any) => ({
    id: p.id,
    full_name: p.full_name || 'Usuário sem nome',
    role: p.role || 'vendedor',
  }))

  return (
    <TasksClient
      initialTasks={tasks}
      clients={clients}
      currentUserId={user.id}
      currentUserRole={currentRole}
      teamMembers={teamMembers}
    />
  )
}
