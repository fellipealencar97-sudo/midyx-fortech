import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import type { UserProfile } from '@/types/database'

export async function requireUserProfile(): Promise<UserProfile> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single()

  if (error || !profile) {
    // Fallback seguro caso o perfil ainda esteja sendo sincronizado
    return {
      id: user.id,
      full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Usuário MIDYX',
      email: user.email || '',
      role: 'vendedor',
      job_title: 'Consultor(a) Comercial',
      avatar_url: null,
      commission_rate: 5,
      default_monthly_goal: 50000,
      active: true,
    }
  }

  if (!profile.active) {
    await supabase.auth.signOut()
    redirect('/login?error=conta_inativa')
  }

  return profile as UserProfile
}