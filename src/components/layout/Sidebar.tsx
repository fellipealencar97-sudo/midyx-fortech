'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Home,
  Users,
  ShoppingBag,
  FileText,
  CheckSquare,
  BarChart3,
  Settings,
  LogOut,
  Package,
  X,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { MidyxLogo } from '@/components/brand/MidyxLogo'
import type { UserProfile } from '@/types/database'

interface SidebarProps {
  profile: UserProfile
  isOpen: boolean
  onClose: () => void
}

const ROLE_LABELS: Record<UserProfile['role'], string> = {
  vendedor: 'Vendedor(a)',
  gerente: 'Gerente Comercial',
  admin: 'Administrador(a)',
}

export function Sidebar({ profile, isOpen, onClose }: SidebarProps) {
  const pathname = usePathname()
  const router = useRouter()

  const navItems = [
    { label: 'Início', href: '/', icon: Home, roles: ['vendedor', 'gerente', 'admin'] },
    { label: 'Clientes', href: '/clientes', icon: Users, roles: ['vendedor', 'gerente', 'admin'] },
    { label: 'Propostas', href: '/propostas', icon: FileText, roles: ['vendedor', 'gerente', 'admin'] },
    { label: 'Vendas', href: '/vendas', icon: ShoppingBag, roles: ['vendedor', 'gerente', 'admin'] },
    { label: 'Catálogo', href: '/catalogo', icon: Package, roles: ['vendedor', 'gerente', 'admin'] },
    { label: 'Tarefas', href: '/tarefas', icon: CheckSquare, roles: ['vendedor', 'gerente', 'admin'] },
    { label: 'Relatórios', href: '/relatorios', icon: BarChart3, roles: ['vendedor', 'gerente', 'admin'] },
    { label: 'Configurações', href: '/configuracoes', icon: Settings, roles: ['gerente', 'admin'] },
  ].filter((item) => item.roles.includes(profile.role))

  async function handleSignOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initials = profile.full_name
    .split(' ')
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()

  return (
    <>
    {isOpen && <button type="button" aria-label="Fechar menu" onClick={onClose} className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-200 lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:translate-x-0 bg-white dark:bg-[#13121D] border-r border-[#1E1C2E] flex flex-col justify-between select-none ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}>
      {/* Topo: Logo + Menu */}
      <div>
        <div className="h-20 px-6 flex items-center justify-between border-b border-[#1E1C2E]/70">
          <Link
            href="/"
            title="Ir para o Início"
            className="hover:opacity-90 transition cursor-pointer"
          >
            <MidyxLogo size="md" />
          </Link>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#7C3AED]/15 text-[#A855F7] border border-[#7C3AED]/30">
            Filtramax
          </span>
          <button type="button" onClick={onClose} aria-label="Fechar menu" className="p-2 rounded-lg text-[#94A3B8] hover:bg-[#1A1829] lg:hidden"><X className="w-5 h-5" /></button>
        </div>

        <nav className="p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${ isActive ? 'bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-white shadow-lg shadow-[#7C3AED]/25' : 'text-slate-600 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#1A1829]' }`}
              >
                <Icon className={`w-[18px] h-[18px] ${isActive ? 'text-white' : 'text-[#94A3B8]'}`} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
      </div>

      {/* Rodapé: Perfil + Sair */}
      <div className="p-4 border-t border-[#1E1C2E] bg-[#0F0E17]/60">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#6366F1] flex items-center justify-center text-xs font-bold text-white shrink-0 overflow-hidden">
            {profile.avatar_url ? <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" /> : initials}
          </div>
          <div className="min-w-0 flex-1">
            <Link href="/configuracoes?tab=perfil" className="text-sm font-medium text-white truncate hover:text-violet-700 dark:text-[#C4B5FD]">{profile.full_name}</Link>
            <p className="text-xs text-[#94A3B8] truncate">{ROLE_LABELS[profile.role]}</p>
            <Link href="/configuracoes?tab=perfil" className="text-[11px] text-[#A78BFA] hover:text-slate-900 dark:hover:text-white">Editar Perfil</Link>
          </div>
        </div>

        <button
          onClick={handleSignOut}
          className="mt-2 w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-[#94A3B8] hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sair</span>
        </button>
      </div>
    </aside>
    </>
  )
}
