export type QuoteStatus =
  | 'rascunho'
  | 'enviada'
  | 'aprovada'
  | 'recusada'
  | 'expirada'

export interface ProductRecord {
  id: string
  sku: string | null
  name: string
  category: string
  unit: string
  base_price: number
  description: string | null
  active: boolean
  omie_code: string | null
  created_at: string
}

export interface QuoteListItem {
  id: string
  quote_number: number
  client_id: string
  owner_id: string
  status: QuoteStatus
  subtotal: number
  discount_amount: number
  total_amount: number
  payment_terms: string | null
  delivery_time: string | null
  valid_until: string | null
  created_at: string
  clients?: { company_name: string; city: string | null; state: string | null } | { company_name: string; city: string | null; state: string | null }[] | null
  profiles?: { full_name: string } | { full_name: string }[] | null
}

export const QUOTE_STATUS_META: Record<
  QuoteStatus,
  { label: string; badgeClass: string }
> = {
  rascunho: {
    label: 'Rascunho',
    badgeClass: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
  enviada: {
    label: 'Enviada',
    badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  aprovada: {
    label: 'Aprovada',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  recusada: {
    label: 'Recusada',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/30',
  },
  expirada: {
    label: 'Expirada',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
}

export const PRODUCT_CATEGORIES = [
  'Cabines de Pintura',
  'Filtros Industriais',
  'Ar Condicionado & HVAC',
  'Filtragem Hospitalar & Limpa',
  'Coleta de Pó & Exaustão',
  'Controle de Odores & Gases',
  'Acessórios & Molduras',
  'Serviços Técnicos & Manutenção',
  'Instalação & Montagem',
  'Laudos & Testes Técnicos',
]

export const PRODUCT_UNITS = ['UN', 'M2', 'RL', 'CX', 'PC', 'JG', 'SV', 'HR']