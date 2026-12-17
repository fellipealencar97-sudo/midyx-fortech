import type { ClientSegment, KanbanStage } from './database'

export interface ClientRecord {
  id: string
  company_name: string
  trade_name: string | null
  cnpj: string | null
  segment: ClientSegment
  kanban_stage: KanbanStage
  status: string
  city: string | null
  state: string | null
  phone: string | null
  email: string | null
  notes: string | null
  next_follow_up: string | null
  owner_id: string | null
  created_at: string
  updated_at: string
  profiles?: { full_name: string } | { full_name: string }[] | null
  open_quotes_count?: number
}

export const KANBAN_STAGES: {
  key: KanbanStage
  label: string
  cadenceHint: string
  badgeClass: string
  dotClass: string
}[] = [
  {
    key: 'prospeccao',
    label: 'Prospecção',
    cadenceHint: 'Leads e primeiro contato',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30',
    dotClass: 'bg-slate-400',
  },
  {
    key: 'reativacao',
    label: 'Reativação',
    cadenceHint: 'Clientes inativos / retorno',
    badgeClass: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    dotClass: 'bg-amber-400',
  },
  {
    key: 'contato_mensal',
    label: 'Contato Mensal',
    cadenceHint: 'Ciclo de 30 dias',
    badgeClass: 'bg-purple-500/15 text-purple-800 dark:text-purple-300 border-purple-500/30',
    dotClass: 'bg-purple-400',
  },
  {
    key: 'contato_trimestral',
    label: 'Contato Trimestral',
    cadenceHint: 'Ciclo de 90 dias',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-300 border-violet-500/30',
    dotClass: 'bg-violet-500',
  },
  {
    key: 'contato_semestral',
    label: 'Contato Semestral',
    cadenceHint: 'Ciclo de 180 dias',
    badgeClass: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30',
    dotClass: 'bg-emerald-400',
  },
]

export const SEGMENT_LABELS: Record<ClientSegment, string> = {
  metalurgicas: 'Metalúrgicas',
  hospitais: 'Hospitais & Saúde',
  funilarias: 'Funilarias & Pintura',
  industrias: 'Indústrias Gerais',
  outros: 'Outros Segmentos',
}
