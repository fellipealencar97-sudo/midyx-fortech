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
    await supabase.auth.signOut()
    redirect('/login?error=perfil_indisponivel')
  }

  if (!profile.active) {
    await supabase.auth.signOut()
    redirect('/login?error=conta_inativa')
  }

  return profile as UserProfile
}
