import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import {
  SettingsClient,
  type CompanySettingsRow,
  type TeamMemberRow,
} from '@/components/settings/SettingsClient'

export const dynamic = 'force-dynamic'

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const profile = await requireUserProfile()
  const supabase = await createClient()
  const canManageTeam = ['admin', 'gerente'].includes(profile.role)

  const params = await searchParams
  const initialTab = params.tab === 'perfil' ? 'perfil' : undefined
  const [{ data: companyData }, { data: teamData }] = await Promise.all([
    canManageTeam ? supabase.from('company_settings').select('*').limit(1).maybeSingle() : Promise.resolve({ data: null }),
    canManageTeam
      ? supabase
          .from('profiles')
          .select('id, full_name, email, role, commission_rate, default_monthly_goal')
          .order('full_name', { ascending: true })
      : Promise.resolve({ data: null }),
  ])

  const initialCompanySettings: CompanySettingsRow = {
    id: companyData?.id ?? null,
    company_name: companyData?.company_name ?? 'FILTRAMAX',
    legal_name: companyData?.legal_name ?? '',
    cnpj: companyData?.cnpj ?? '',
    state_registration: companyData?.state_registration ?? '',
    phone: companyData?.phone ?? '',
    email: companyData?.email ?? '',
    website: companyData?.website ?? '',
    address: companyData?.address ?? '',
    city: companyData?.city ?? 'Curitiba',
    state: companyData?.state ?? 'PR',
    zip_code: companyData?.zip_code ?? '',
    default_quote_validity_days: Number(
      companyData?.default_quote_validity_days ?? 15
    ),
    default_payment_terms:
      companyData?.default_payment_terms ??
      '28 DDL via boleto bancário (sujeito à análise de crédito).',
    default_delivery_terms:
      companyData?.default_delivery_terms ??
      'A combinar conforme disponibilidade de estoque.',
    default_quote_notes:
      companyData?.default_quote_notes ??
      '1. Impostos inclusos conforme legislação vigente.\n2. Frete FOB (por conta do destinatário), salvo condição negociada.\n3. Produtos fabricados sob medida não são passíveis de devolução.',
  }

  const initialTeam: TeamMemberRow[] = canManageTeam
    ? (teamData ?? []).map((member: any) => ({
        id: member.id,
        full_name: member.full_name ?? '',
        email: member.email ?? '',
        role: member.role ?? 'vendedor',
        commission_rate: Number(member.commission_rate ?? 5),
        default_monthly_goal: Number(member.default_monthly_goal ?? 50000),
      }))
    : [
        {
          id: profile.id,
          full_name: profile.full_name,
          email: profile.email ?? '',
          role: profile.role,
          commission_rate: Number(profile.commission_rate ?? 5),
          default_monthly_goal: Number(profile.default_monthly_goal ?? 50000),
        },
      ]

  return (
    <SettingsClient
      currentUser={{
        id: profile.id,
        full_name: profile.full_name,
        email: profile.email ?? '',
        role: profile.role,
        job_title: profile.job_title,
        phone: profile.phone,
        avatar_url: profile.avatar_url,
      }}
      initialCompanySettings={initialCompanySettings}
      initialTeam={initialTeam}
      initialTab={initialTab}
    />
  )
}
