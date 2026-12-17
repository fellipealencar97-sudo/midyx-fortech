import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/Sidebar'
import { Topbar } from '@/components/layout/Topbar'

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
    <div className="min-h-screen bg-[#0B0A10] text-[#F8FAFC] flex">
      <Sidebar profile={profile} />
      <div className="flex-1 pl-64 flex flex-col min-w-0">
        <Topbar profile={profile} unreadNotificationsCount={count ?? 0} />
        <main className="flex-1 p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
