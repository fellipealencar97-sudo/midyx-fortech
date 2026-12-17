import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { InactivityGuard } from '@/components/auth/InactivityGuard'
import { DashboardShell } from '@/components/layout/DashboardShell'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const profile = await requireUserProfile()
  const supabase = await createClient()

  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', profile.id)
    .eq('is_read', false)

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0A10] text-[#F8FAFC] flex">
      <InactivityGuard />
      <DashboardShell profile={profile} unreadNotificationsCount={count ?? 0}>{children}</DashboardShell>
    </div>
  )
}
