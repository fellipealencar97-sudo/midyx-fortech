'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  Building2,
  MapPin,
  Phone,
  Mail,
  Calendar,
  FileText,
  ShoppingBag,
  Users,
  Plus,
  Send,
  Edit3,
  Check,
  X,
  Trash2,
  Clock,
  MessageSquare,
  PhoneCall,
  Briefcase,
  Loader2,
  Pencil,
  Mail as MailIcon,
  Video,
  StickyNote,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency, formatShortDate } from '@/lib/utils/format'
import { formatCNPJ, formatPhone } from '@/lib/utils/masks'
import { TaskDateTimePicker } from '@/components/tasks/TaskDateTimePicker'
import {
  KANBAN_STAGES,
  SEGMENT_LABELS,
  type ClientRecord,
} from '@/types/client'
import type { ClientSegment, KanbanStage, UserProfile } from '@/types/database'

export interface ContactItem {
  id: string
  client_id: string
  name: string
  role: string | null
  phone: string | null
  email: string | null
  is_primary: boolean
}

export interface TimelineItem {
  id: string
  client_id: string
  event_type: string
  description: string
  created_at: string
  profiles?: { full_name: string } | { full_name: string }[] | null
}

export interface ClientQuoteSummary {
  id: string
  quote_number: number
  status: string
  total_amount: number
  created_at: string
}

export interface ClientSaleSummary {
  id: string
  sale_number: number
  status: string
  total_amount: number
  closed_at: string
}

interface ClientProfile360Props {
  initialClient: ClientRecord
  initialContacts: ContactItem[]
  initialTimeline: TimelineItem[]
  quotes: ClientQuoteSummary[]
  sales: ClientSaleSummary[]
  currentUser: UserProfile
  teamMembers: { id: string; full_name: string; role: string }[]
}

const EVENT_TYPE_META: Record<
  string,
  { label: string; icon: typeof MessageSquare; badgeClass: string }
> = {
  nota: {
    label: 'Anotação',
    icon: MessageSquare,
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
  },
  ligacao: {
    label: 'Ligação',
    icon: PhoneCall,
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  visita: {
    label: 'Visita Técnica',
    icon: Briefcase,
    badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
  },
  mudanca_etapa: {
    label: 'Cadência',
    icon: Clock,
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
  criacao: {
    label: 'Cadastro',
    icon: Building2,
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  venda_fechada: {
    label: 'Venda Fechada',
    icon: ShoppingBag,
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
}

export function ClientProfile360({
  initialClient,
  initialContacts,
  initialTimeline,
  quotes,
  sales,
  currentUser,
  teamMembers,
}: ClientProfile360Props) {
  const [client, setClient] = useState<ClientRecord>(initialClient)
  const [contacts, setContacts] = useState<ContactItem[]>(initialContacts)
  const [timeline, setTimeline] = useState<TimelineItem[]>(initialTimeline)

  // Estado de edição dos dados da empresa
  const [isEditing, setIsEditing] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editForm, setEditForm] = useState({
    company_name: initialClient.company_name,
    trade_name: initialClient.trade_name ?? '',
    cnpj: initialClient.cnpj ?? '',
    segment: initialClient.segment,
    phone: initialClient.phone ?? '',
    email: initialClient.email ?? '',
    city: initialClient.city ?? '',
    state: initialClient.state ?? '',
    next_follow_up: initialClient.next_follow_up
      ? initialClient.next_follow_up.slice(0, 10)
      : '',
    notes: initialClient.notes ?? '',
  })

  // Estado para novo registro na timeline
  const [eventType, setEventType] = useState<'nota' | 'ligacao' | 'visita' | 'whatsapp' | 'email' | 'reuniao'>(
    'ligacao'
  )
  const [eventDescription, setEventDescription] = useState('')
  const [postingEvent, setPostingEvent] = useState(false)
  const [activityMode, setActivityMode] = useState<'nota' | 'tarefa'>('nota')
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDueDate, setTaskDueDate] = useState(() => {
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1); tomorrow.setHours(10, 0, 0, 0)
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T10:00`
  })
  const [taskType, setTaskType] = useState('follow_up')
  const [taskPriority, setTaskPriority] = useState('media')
  const [taskAssignee, setTaskAssignee] = useState(initialClient.owner_id || currentUser.id)
  const [taskNotes, setTaskNotes] = useState('')
  const [taskError, setTaskError] = useState('')
  const canAssignTasks = currentUser.role === 'admin' || currentUser.role === 'gerente'

  // Estado para novo contato decisor
  const [showNewContact, setShowNewContact] = useState(false)
  const [newContact, setNewContact] = useState({
    name: '',
    role: '',
    phone: '',
    email: '',
  })
  const [savingContact, setSavingContact] = useState(false)

  // Estado para edição de contato decisor existente
  const [editingContactId, setEditingContactId] = useState<string | null>(null)
  const [editContactForm, setEditContactForm] = useState({
    name: '',
    role: '',
    phone: '',
    email: '',
  })
  const [updatingContact, setUpdatingContact] = useState(false)

  const totalPurchased = sales
    .filter((s) => s.status !== 'cancelado')
    .reduce((acc, s) => acc + Number(s.total_amount ?? 0), 0)

  async function handleStageChange(newStage: KanbanStage) {
    if (currentUser.role === 'vendedor' && client.owner_id !== currentUser.id) return
    if (newStage === client.kanban_stage) return
    const previous = client.kanban_stage
    setClient((prev) => ({ ...prev, kanban_stage: newStage }))

    const supabase = createClient()
    const { error } = await supabase
      .from('clients')
      .update({ kanban_stage: newStage })
      .eq('id', client.id)

    if (error) {
      setClient((prev) => ({ ...prev, kanban_stage: previous }))
      return
    }

    const previousLabel =
      KANBAN_STAGES.find((st) => st.key === previous)?.label ?? previous
    const nextLabel =
      KANBAN_STAGES.find((st) => st.key === newStage)?.label ?? newStage

    await supabase.from('client_timeline').insert({
      client_id: client.id,
      user_id: currentUser.id,
      event_type: 'mudanca_etapa',
      description: `Cadência alterada de "${previousLabel}" para "${nextLabel}".`,
    })

    const { data: updatedTimeline } = await supabase
      .from('client_timeline')
      .select('*, profiles:user_id(full_name)')
      .eq('client_id', client.id)
      .order('created_at', { ascending: false })

    if (updatedTimeline) setTimeline(updatedTimeline as TimelineItem[])
  }

  async function handleSaveClientEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!editForm.company_name.trim()) return
    setSavingEdit(true)

    const supabase = createClient()
    const payload = {
      company_name: editForm.company_name.trim(),
      trade_name: editForm.trade_name.trim() || null,
      cnpj: editForm.cnpj.trim() || null,
      segment: editForm.segment,
      phone: editForm.phone.trim() || null,
      email: editForm.email.trim() || null,
      city: editForm.city.trim() || null,
      state: editForm.state.trim().toUpperCase() || null,
      next_follow_up: editForm.next_follow_up
        ? new Date(`${editForm.next_follow_up}T12:00:00`).toISOString()
        : null,
      notes: editForm.notes.trim() || null,
    }

    const { data, error } = await supabase
      .from('clients')
      .update(payload)
      .eq('id', client.id)
      .select('*, profiles:owner_id(full_name)')
      .single()

    if (!error && data) {
      setClient(data as ClientRecord)
      setIsEditing(false)
    }
    setSavingEdit(false)
  }

  async function handleAddTimelineEvent(e: React.FormEvent) {
    e.preventDefault()
    if (activityMode === 'tarefa') {
      if (!taskTitle.trim()) { setTaskError('Informe o título da tarefa.'); return }
      setPostingEvent(true); setTaskError('')
      const supabase = createClient()
      const dueDateISO = new Date(taskDueDate).toISOString()
      const assignedTo = canAssignTasks ? taskAssignee : currentUser.id
      const { data: task, error } = await supabase.from('tasks').insert({
        client_id: client.id, assigned_to: assignedTo, title: taskTitle.trim(), task_type: taskType,
        due_date: dueDateISO, priority: taskPriority, status: 'pendente', notes: taskNotes.trim() || null,
      }).select('id').single()
      if (error || !task) { setTaskError('Não foi possível agendar a tarefa.'); setPostingEvent(false); return }
      const scheduled = new Date(dueDateISO).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
      const { data: timelineItem, error: timelineError } = await supabase.from('client_timeline').insert({
        client_id: client.id, user_id: currentUser.id, event_type: 'tarefa',
        description: `Tarefa agendada: ${taskTitle.trim()} — ${scheduled}`,
      }).select('*, profiles:user_id(full_name)').single()
      if (timelineError) {
        setTaskError('A tarefa foi criada, mas não foi possível registrar na timeline.')
      } else if (timelineItem) {
        setTimeline((prev) => [timelineItem as TimelineItem, ...prev])
        setTaskTitle(''); setTaskNotes(''); setActivityMode('nota')
      }
      setPostingEvent(false)
      return
    }
    if (!eventDescription.trim()) return
    setPostingEvent(true)

    const supabase = createClient()
    const { data, error } = await supabase
      .from('client_timeline')
      .insert({
        client_id: client.id,
        user_id: currentUser.id,
        event_type: eventType,
        description: eventDescription.trim(),
      })
      .select('*, profiles:user_id(full_name)')
      .single()

    if (!error && data) {
      setTimeline((prev) => [data as TimelineItem, ...prev])
      setEventDescription('')
    }
    setPostingEvent(false)
  }

  async function handleAddContact(e: React.FormEvent) {
    e.preventDefault()
    if (!newContact.name.trim()) return
    setSavingContact(true)

    const supabase = createClient()
    const { data, error } = await supabase
      .from('client_contacts')
      .insert({
        client_id: client.id,
        name: newContact.name.trim(),
        role: newContact.role.trim() || null,
        phone: newContact.phone.trim() || null,
        email: newContact.email.trim() || null,
        is_primary: contacts.length === 0,
      })
      .select('*')
      .single()

    if (!error && data) {
      setContacts((prev) => [...prev, data as ContactItem])
      setNewContact({ name: '', role: '', phone: '', email: '' })
      setShowNewContact(false)
    }
    setSavingContact(false)
  }

  function startEditingContact(contact: ContactItem) {
    setEditingContactId(contact.id)
    setEditContactForm({
      name: contact.name,
      role: contact.role ?? '',
      phone: contact.phone ?? '',
      email: contact.email ?? '',
    })
  }

  async function handleUpdateContact(e: React.FormEvent) {
    e.preventDefault()
    if (!editingContactId || !editContactForm.name.trim()) return
    setUpdatingContact(true)

    const supabase = createClient()
    const { data, error } = await supabase
      .from('client_contacts')
      .update({
        name: editContactForm.name.trim(),
        role: editContactForm.role.trim() || null,
        phone: editContactForm.phone.trim() || null,
        email: editContactForm.email.trim() || null,
      })
      .eq('id', editingContactId)
      .select('*')
      .single()

    if (!error && data) {
      setContacts((prev) =>
        prev.map((c) => (c.id === editingContactId ? (data as ContactItem) : c))
      )
      setEditingContactId(null)
    }
    setUpdatingContact(false)
  }

  async function handleDeleteContact(contactId: string) {
    const supabase = createClient()
    const { error } = await supabase
      .from('client_contacts')
      .delete()
      .eq('id', contactId)

    if (!error) {
      setContacts((prev) => prev.filter((c) => c.id !== contactId))
      if (editingContactId === contactId) setEditingContactId(null)
    }
  }

  const ownerObj = Array.isArray(client.profiles)
    ? client.profiles[0]
    : client.profiles

  return (
    <div className="space-y-6">
      {/* Navegação Superior */}
      <div className="flex items-center justify-between">
        <Link
          href="/clientes"
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para Clientes</span>
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] hover:border-[#7C3AED]/50 text-xs font-medium text-slate-900 dark:text-white transition cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#A855F7]" />
            <span>{isEditing ? 'Cancelar Edição' : 'Editar Cadastro'}</span>
          </button>

          <Link
            href={`/propostas/nova?cliente=${client.id}`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-xs font-medium text-slate-900 dark:text-white shadow-lg shadow-[#7C3AED]/25 transition"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Proposta</span>
          </Link>
        </div>
      </div>

      {/* Cabeçalho Principal da Empresa */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-[#7C3AED]/15 text-[#A855F7] border border-[#7C3AED]/30">
                {SEGMENT_LABELS[client.segment] || client.segment}
              </span>
              {client.cnpj && (
                <span className="text-xs text-[#94A3B8]">CNPJ: {client.cnpj}</span>
              )}
              {ownerObj?.full_name && (
                <span className="text-xs text-[#94A3B8]">
                  • Consultor:{' '}
                  <strong className="text-slate-200">{ownerObj.full_name}</strong>
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{client.company_name}</h1>
            {client.trade_name && (
              <p className="text-sm text-[#94A3B8]">{client.trade_name}</p>
            )}

            <div className="pt-2 flex flex-wrap items-center gap-5 text-xs text-[#94A3B8]">
              {client.city && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#7C3AED]" />
                  {client.city}
                  {client.state ? `/${client.state}` : ''}
                </span>
              )}
              {client.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#7C3AED]" />
                  {client.phone}
                </span>
              )}
              {client.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#7C3AED]" />
                  {client.email}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#7C3AED]" />
                Follow-up: {formatShortDate(client.next_follow_up)}
              </span>
            </div>
          </div>

          {/* Seletor de Cadência + Resumo Financeiro */}
          <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
            <div>
              <label className="block text-[11px] font-medium text-[#94A3B8] mb-1 lg:text-right">
                Cadência Comercial (Kanban)
              </label>
              <select
                value={client.kanban_stage}
                disabled={currentUser.role === 'vendedor' && client.owner_id !== currentUser.id}
                onChange={(e) => handleStageChange(e.target.value as KanbanStage)}
                className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-[#7C3AED]"
              >
                {KANBAN_STAGES.map((st) => (
                  <option key={st.key} value={st.key}>
                    {st.label}
                  </option>
                ))}
              </select>
              {currentUser.role === 'vendedor' && client.owner_id !== currentUser.id && <p className="mt-1 text-[10px] text-[#94A3B8]">Apenas o responsável pode alterar a cadência.</p>}
            </div>

            <div className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-right">
              <p className="text-[11px] text-[#94A3B8]">Total Comprado (Histórico)</p>
              <p className="text-base font-bold text-emerald-400">
                {formatCurrency(totalPurchased)}
              </p>
            </div>
          </div>
        </div>

        {/* Formulário de Edição Inline da Empresa */}
        {isEditing && (
          <form
            onSubmit={handleSaveClientEdit}
            className="mt-6 pt-6 border-t border-[#1E1C2E] grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <div className="md:col-span-2">
              <label className="block text-xs text-[#94A3B8] mb-1">Razão Social *</label>
              <input
                type="text"
                required
                value={editForm.company_name}
                onChange={(e) =>
                  setEditForm({ ...editForm, company_name: e.target.value })
                }
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">CNPJ</label>
              <input
                type="text"
                placeholder="00.000.000/0001-00"
                value={editForm.cnpj}
                onChange={(e) =>
                  setEditForm({ ...editForm, cnpj: formatCNPJ(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Segmento</label>
              <select
                value={editForm.segment}
                onChange={(e) =>
                  setEditForm({
                    ...editForm,
                    segment: e.target.value as ClientSegment,
                  })
                }
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              >
                {(Object.keys(SEGMENT_LABELS) as ClientSegment[]).map((seg) => (
                  <option key={seg} value={seg}>
                    {SEGMENT_LABELS[seg]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Telefone</label>
              <input
                type="text"
                placeholder="(41) 99999-0000"
                value={editForm.phone}
                onChange={(e) =>
                  setEditForm({ ...editForm, phone: formatPhone(e.target.value) })
                }
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">E-mail</label>
              <input
                type="email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Cidade</label>
              <input
                type="text"
                value={editForm.city}
                onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">UF</label>
              <input
                type="text"
                maxLength={2}
                value={editForm.state}
                onChange={(e) => setEditForm({ ...editForm, state: e.target.value })}
                className="w-full h-10 px-3 uppercase rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">
                Próximo Follow-up
              </label>
              <input
                type="date"
                value={editForm.next_follow_up}
                onChange={(e) =>
                  setEditForm({ ...editForm, next_follow_up: e.target.value })
                }
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs text-[#94A3B8] mb-1">
                Observações Técnicas (Cabines, Filtros, Periodicidade)
              </label>
              <textarea
                rows={2}
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="px-4 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-xl bg-[#7C3AED] text-xs font-medium text-slate-900 dark:text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savingEdit ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>Salvar Alterações</span>
              </button>
            </div>
          </form>
        )}

        {/* Observações Técnicas */}
        {!isEditing && client.notes && (
          <div className="mt-5 pt-4 border-t border-[#1E1C2E]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] mb-1">
              Perfil Técnico / Equipamentos
            </p>
            <p className="text-sm text-slate-200">{client.notes}</p>
          </div>
        )}
      </div>

      {/* Grid Inferior: Timeline (7 cols) + Contatos e Propostas/Vendas (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Coluna Esquerda: Timeline de Relacionamento */}
        <div className="xl:col-span-7 space-y-5">
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Registrar Interação na Timeline
            </h2>

            <form onSubmit={handleAddTimelineEvent} className="space-y-3">
              <div className="flex items-center gap-2 rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] p-1">
                {([{ key: 'nota', label: 'Registrar Interação' }, { key: 'tarefa', label: 'Agendar Tarefa' }] as const).map((mode) => <button key={mode.key} type="button" onClick={() => setActivityMode(mode.key)} className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium border transition ${activityMode === mode.key ? 'bg-[#7C3AED] text-white border-[#7C3AED]' : 'bg-slate-50 dark:bg-[#0B0A10] text-[#94A3B8] border-[#1E1C2E]'}`}>{mode.label}</button>)}
              </div>
              {activityMode === 'nota' ? <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { key: 'ligacao', label: 'Ligação', icon: PhoneCall },
                  { key: 'whatsapp', label: 'WhatsApp', icon: MessageSquare },
                  { key: 'email', label: 'E-mail', icon: MailIcon },
                  { key: 'reuniao', label: 'Reunião', icon: Video },
                  { key: 'nota', label: 'Anotação', icon: StickyNote },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() =>
                      setEventType(opt.key as 'nota' | 'ligacao' | 'visita' | 'whatsapp' | 'email' | 'reuniao')
                    }
                    className={`inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2 text-xs font-medium border transition cursor-pointer ${ eventType === opt.key ? 'bg-[#7C3AED] text-white border-[#7C3AED]' : 'bg-slate-50 dark:bg-[#0B0A10] text-[#94A3B8] border-[#1E1C2E] hover:text-slate-900 dark:hover:text-white dark:text-white' }`}
                  >
                    <opt.icon className="h-3.5 w-3.5 shrink-0" />{opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={eventDescription}
                  onChange={(e) => setEventDescription(e.target.value)}
                  placeholder="Descreva o contato realizado, necessidade de filtros ou próximo passo..."
                  className="flex-1 h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-slate-900 dark:text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
                />
                <button
                  type="submit"
                  disabled={postingEvent || !eventDescription.trim()}
                  className="px-4 h-10 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-xs font-medium text-slate-900 dark:text-white inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Registrar</span>
                </button>
              </div>
              </> : <div className="space-y-3 rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/60 p-4">
                <input required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Descrição / título da tarefa" className="h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-600" />
                <div><label className="mb-1 block text-xs text-[#94A3B8]">Data e hora</label><TaskDateTimePicker value={taskDueDate} onChange={setTaskDueDate} disabled={postingEvent} /></div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><label className="text-xs text-[#94A3B8]">Canal / Tipo<select value={taskType} onChange={(e) => setTaskType(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-sm text-slate-900 dark:text-white">{[['follow_up','Follow-up'],['whatsapp','WhatsApp'],['ligacao','Ligação'],['email','E-mail'],['reuniao','Reunião']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label><label className="text-xs text-[#94A3B8]">Prioridade<select value={taskPriority} onChange={(e) => setTaskPriority(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-sm text-slate-900 dark:text-white"><option value="alta">Alta</option><option value="media">Média</option><option value="baixa">Baixa</option></select></label>{canAssignTasks && <label className="block text-xs text-[#94A3B8]">Responsável<select value={taskAssignee} onChange={(e) => setTaskAssignee(e.target.value)} className="mt-1 h-10 w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-sm text-slate-900 dark:text-white">{teamMembers.map((member) => <option key={member.id} value={member.id}>{member.full_name} · {member.role}</option>)}</select></label>}</div>
                <textarea value={taskNotes} onChange={(e) => setTaskNotes(e.target.value)} rows={2} placeholder="Observações opcionais" className="w-full rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3.5 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-600" />
                {taskError && <p role="alert" className="text-xs text-red-600 dark:text-red-300">{taskError}</p>}
                <div className="flex justify-end border-t border-[#1E1C2E] pt-3"><button type="submit" disabled={postingEvent || !taskTitle.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] px-4 text-xs font-medium text-slate-900 dark:text-white disabled:opacity-50"><Calendar className="h-3.5 w-3.5" />Agendar tarefa</button></div>
              </div>}
            </form>

            {/* Histórico Cronológico */}
            <div className="mt-6 pt-6 border-t border-[#1E1C2E] space-y-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                Histórico Completo ({timeline.length})
              </h3>

              {timeline.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-4">
                  Nenhum evento registrado ainda.
                </p>
              ) : (
                <div className="space-y-3">
                  {timeline.map((item) => {
                    const meta =
                      EVENT_TYPE_META[item.event_type] || EVENT_TYPE_META.nota
                    const Icon = meta.icon
                    const authorObj = Array.isArray(item.profiles)
                      ? item.profiles[0]
                      : item.profiles

                    return (
                      <div
                        key={item.id}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] flex items-start gap-3"
                      >
                        <div className="w-8 h-8 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] flex items-center justify-center text-[#A855F7] shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-medium px-2 py-0.5 rounded-md border ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </span>
                            <span className="text-[11px] text-[#94A3B8]">
                              {formatShortDate(item.created_at)}
                              {authorObj?.full_name ? ` • ${authorObj.full_name}` : ''}
                            </span>
                          </div>
                          <p className="text-sm text-slate-200 mt-1.5">
                            {item.description}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Coluna Direita: Contatos Decisores + Propostas + Vendas */}
        <div className="xl:col-span-5 space-y-6">
          {/* Card Contatos Decisores */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#A855F7]" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Contatos Decisores ({contacts.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowNewContact(!showNewContact)}
                className="text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer inline-flex items-center gap-1"
              >
                {showNewContact ? (
                  <X className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{showNewContact ? 'Fechar' : 'Adicionar'}</span>
              </button>
            </div>

            {/* Formulário de Novo Contato */}
            {showNewContact && (
              <form
                onSubmit={handleAddContact}
                className="mb-4 p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] space-y-2.5"
              >
                <input
                  type="text"
                  required
                  placeholder="Nome completo *"
                  value={newContact.name}
                  onChange={(e) =>
                    setNewContact({ ...newContact, name: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Cargo (Ex: Comprador)"
                    value={newContact.role}
                    onChange={(e) =>
                      setNewContact({ ...newContact, role: e.target.value })
                    }
                    className="h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    placeholder="(41) 99999-0000"
                    value={newContact.phone}
                    onChange={(e) =>
                      setNewContact({
                        ...newContact,
                        phone: formatPhone(e.target.value),
                      })
                    }
                    className="h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <input
                  type="email"
                  placeholder="E-mail direto"
                  value={newContact.email}
                  onChange={(e) =>
                    setNewContact({ ...newContact, email: e.target.value })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={savingContact}
                  className="w-full h-9 rounded-lg bg-[#7C3AED] text-xs font-medium text-slate-900 dark:text-white cursor-pointer"
                >
                  {savingContact ? 'Salvando...' : 'Salvar Contato'}
                </button>
              </form>
            )}

            {/* Lista de Contatos (com Edição Inline) */}
            {contacts.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Nenhum comprador ou contato cadastrado ainda.
              </p>
            ) : (
              <div className="space-y-2.5">
                {contacts.map((c) =>
                  editingContactId === c.id ? (
                    <form
                      key={c.id}
                      onSubmit={handleUpdateContact}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#7C3AED]/60 space-y-2.5"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Nome completo *"
                        value={editContactForm.name}
                        onChange={(e) =>
                          setEditContactForm({
                            ...editContactForm,
                            name: e.target.value,
                          })
                        }
                        className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Cargo"
                          value={editContactForm.role}
                          onChange={(e) =>
                            setEditContactForm({
                              ...editContactForm,
                              role: e.target.value,
                            })
                          }
                          className="h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          placeholder="(41) 99999-0000"
                          value={editContactForm.phone}
                          onChange={(e) =>
                            setEditContactForm({
                              ...editContactForm,
                              phone: formatPhone(e.target.value),
                            })
                          }
                          className="h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                        />
                      </div>
                      <input
                        type="email"
                        placeholder="E-mail direto"
                        value={editContactForm.email}
                        onChange={(e) =>
                          setEditContactForm({
                            ...editContactForm,
                            email: e.target.value,
                          })
                        }
                        className="w-full h-9 px-3 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-900 dark:text-white"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingContactId(null)}
                          className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#13121D] border border-[#1E1C2E] text-xs text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white dark:text-white cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="submit"
                          disabled={updatingContact}
                          className="px-3 py-1.5 rounded-lg bg-[#7C3AED] text-xs font-medium text-slate-900 dark:text-white inline-flex items-center gap-1 cursor-pointer"
                        >
                          {updatingContact ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Check className="w-3 h-3" />
                          )}
                          <span>Salvar</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      key={c.id}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {c.name}{' '}
                          {c.role && (
                            <span className="text-xs font-normal text-[#94A3B8]">
                              • {c.role}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#94A3B8] truncate mt-0.5">
                          {[c.phone, c.email].filter(Boolean).join(' • ') ||
                            'Sem telefone/e-mail'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditingContact(c)}
                          title="Editar contato"
                          className="text-slate-600 dark:text-slate-400 hover:text-[#A855F7] transition cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteContact(c.id)}
                          title="Remover contato"
                          className="text-slate-600 dark:text-slate-600 dark:text-slate-400 hover:text-red-400 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          {/* Card Propostas do Cliente */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#A855F7]" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Propostas ({quotes.length})
                </h2>
              </div>
              <Link
                href={`/propostas/nova?cliente=${client.id}`}
                className="text-xs font-medium text-violet-700 hover:text-violet-950 hover:underline dark:text-[#A855F7] dark:hover:text-white dark:text-white cursor-pointer"
              >
                + Nova
              </Link>
            </div>

            {quotes.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Nenhuma proposta emitida para este cliente.
              </p>
            ) : (
              <div className="space-y-2.5">
                {quotes.map((q) => (
                  <Link
                    key={q.id}
                    href={`/propostas/${q.id}`}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] hover:border-[#7C3AED]/50 flex items-center justify-between transition"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        Proposta #{q.quote_number}
                      </p>
                      <p className="text-[11px] text-[#94A3B8] uppercase">
                        {q.status} • {formatShortDate(q.created_at)}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {formatCurrency(q.total_amount)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Card Vendas Fechadas */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
            <div className="flex items-center gap-2 mb-4">
              <ShoppingBag className="w-4 h-4 text-emerald-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Pedidos Fechados ({sales.length})
              </h2>
            </div>

            {sales.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Nenhuma venda convertida ainda.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sales.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] flex items-center justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        Pedido #{s.sale_number}
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        {formatShortDate(s.closed_at)}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-emerald-400">
                      {formatCurrency(s.total_amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
