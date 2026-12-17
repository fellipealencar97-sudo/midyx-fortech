export type UserRole = 'vendedor' | 'gerente' | 'admin'

export type KanbanStage =
  | 'prospeccao'
  | 'reativacao'
  | 'contato_mensal'
  | 'contato_trimestral'
  | 'contato_semestral'

export type ClientSegment =
  | 'metalurgicas'
  | 'hospitais'
  | 'funilarias'
  | 'industrias'
  | 'outros'

export interface UserProfile {
  id: string
  full_name: string
  email: string
  role: UserRole
  job_title: string
  phone?: string | null
  avatar_url: string | null
  commission_rate: number
  default_monthly_goal: number
  active: boolean
}

export interface NotificationItem {
  id: string
  user_id: string
  title: string
  message: string
  link: string | null
  is_read: boolean
  created_at: string
}
