'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  Building2,
  User,
  Users,
  Save,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Lock,
  Loader2,
  Shield,
  X,
  Pencil,
  Trash2,
  Camera,
  Phone,
  Briefcase,
  Target,
  Award,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils/format'
import { formatCurrencyInput, parseCurrencyInput } from '@/lib/utils/masks'

export interface CompanySettingsRow {
  id: string | null
  company_name: string
  legal_name: string
  cnpj: string
  state_registration: string
  phone: string
  email: string
  website: string
  address: string
  city: string
  state: string
  zip_code: string
  default_quote_validity_days: number
  default_payment_terms: string
  default_delivery_terms: string
  default_quote_notes: string
}

export interface TeamMemberRow {
  id: string
  full_name: string
  email: string
  role: string
  job_title?: string | null
  phone?: string | null
  avatar_url?: string | null
  commission_rate: number
  default_monthly_goal: number
}

interface SettingsClientProps {
  currentUser: {
    id: string
    full_name: string
    email: string
    role: string
    job_title?: string | null
    phone?: string | null
    avatar_url?: string | null
  }
  initialCompanySettings: CompanySettingsRow
  initialTeam: TeamMemberRow[]
  initialTab?: TabKey
}

type TabKey = 'empresa' | 'perfil' | 'equipe'

const VALIDITY_DAYS_OPTIONS = [
  { value: 5, label: '5 dias corridos' },
  { value: 7, label: '7 dias corridos' },
  { value: 10, label: '10 dias corridos' },
  { value: 15, label: '15 dias corridos' },
  { value: 20, label: '20 dias corridos' },
  { value: 30, label: '30 dias corridos' },
  { value: 45, label: '45 dias corridos' },
  { value: 60, label: '60 dias corridos' },
]

const PAYMENT_TERMS_OPTIONS = [
  'À Vista (PIX / Transferência)',
  '7 dias DDL (Boleto)',
  '14 dias DDL (Boleto)',
  '21 dias DDL (Boleto)',
  '28 dias DDL (Boleto)',
  '30 / 60 dias DDL (Boleto)',
  '30 / 60 / 90 dias DDL (Boleto)',
  '50% Entrada + 50% na Entrega',
  '30% Entrada + 70% na Entrega',
]

const DELIVERY_TIME_OPTIONS = [
  'Pronta Entrega (Imediato)',
  '1 a 3 dias úteis',
  '3 a 5 dias úteis',
  '5 a 7 dias úteis',
  '7 a 10 dias úteis',
  '10 a 15 dias úteis',
  '15 a 20 dias úteis',
  'Conforme cronograma técnico',
]

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  gerente: 'Gerente',
  vendedor: 'Vendedor',
}

function formatCNPJMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 14)
  return digits
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}

function formatPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11)
  if (digits.length <= 2) return digits.length ? `(${digits}` : ''
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
}

function numberToCurrencyMask(value: number): string {
  const cents = Math.round((Number(value) || 0) * 100)
  return formatCurrencyInput(String(cents))
}

function formatPercentMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 5)
  if (!digits) return ''
  const numeric = Math.min(Number(digits) / 100, 100)
  return numeric.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function numberToPercentMask(value: number): string {
  const clamped = Math.min(Math.max(Number(value) || 0, 0), 100)
  return clamped.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

function parsePercentMask(value: string): number {
  const parsed = parseCurrencyInput(value)
  return Math.min(Math.max(parsed, 0), 100)
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'U'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

async function compressAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const size = 180
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(String(reader.result))
          return
        }

        const minSide = Math.min(img.width, img.height)
        const sx = (img.width - minSide) / 2
        const sy = (img.height - minSide) / 2

        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size)
        resolve(canvas.toDataURL('image/jpeg', 0.85))
      }
      img.onerror = () => reject(new Error('Não foi possível processar a imagem.'))
      img.src = String(reader.result)
    }
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo selecionado.'))
    reader.readAsDataURL(file)
  })
}

export function SettingsClient({
  currentUser,
  initialCompanySettings,
  initialTeam,
  initialTab,
}: SettingsClientProps) {
  const router = useRouter()
  const supabase = createClient()

  const isAdmin = currentUser.role === 'admin'
  const canManageGoals = ['admin', 'gerente'].includes(currentUser.role)
  const canEditCompany = ['admin', 'gerente'].includes(currentUser.role)

  const [activeTab, setActiveTab] = useState<TabKey>(currentUser.role === 'vendedor' ? 'perfil' : initialTab ?? (canEditCompany ? 'empresa' : 'perfil'))

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('tab')
    if (currentUser.role === 'vendedor') { setActiveTab('perfil'); return }
    if (requested === 'empresa' || requested === 'perfil' || requested === 'equipe') setActiveTab(requested)
  }, [currentUser.role])

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  // Estado: Empresa & Propostas
  const [company, setCompany] = useState<CompanySettingsRow>({
    ...initialCompanySettings,
    cnpj: formatCNPJMask(initialCompanySettings.cnpj || ''),
    phone: formatPhoneMask(initialCompanySettings.phone || ''),
  })
  const [savingCompany, setSavingCompany] = useState(false)

  // Estado: Meu Perfil (Personalização completa para Vendedor, Gerente e Admin)
  const [profileName, setProfileName] = useState(currentUser.full_name)
  const [profileEmail, setProfileEmail] = useState(currentUser.email)
  const [profileJobTitle, setProfileJobTitle] = useState(
    currentUser.job_title ?? 'Consultor Comercial'
  )
  const [profilePhone, setProfilePhone] = useState(
    formatPhoneMask(currentUser.phone ?? '')
  )
  const [profileAvatarUrl, setProfileAvatarUrl] = useState<string | null>(
    currentUser.avatar_url ?? null
  )
  const [profileMetrics, setProfileMetrics] = useState<{
    commission_rate: number
    default_monthly_goal: number
  }>(() => {
    const selfInTeam = initialTeam.find((m) => m.id === currentUser.id)
    return {
      commission_rate: selfInTeam?.commission_rate ?? 5,
      default_monthly_goal: selfInTeam?.default_monthly_goal ?? 50000,
    }
  })
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  const [savingProfile, setSavingProfile] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  // Carrega os campos completos do próprio perfil no Supabase
  useEffect(() => {
    let cancelled = false
    async function loadOwnProfileDetails() {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', currentUser.id)
        .single()

      if (cancelled || !data) return

      if (data.full_name) setProfileName(data.full_name)
      if (data.email) setProfileEmail(data.email)
      if (data.job_title) setProfileJobTitle(data.job_title)
      if ('phone' in data) setProfilePhone(formatPhoneMask(String(data.phone ?? '')))
      if ('avatar_url' in data) {
        setProfileAvatarUrl(data.avatar_url ?? null)
      }
      setProfileMetrics({
        commission_rate: Number(data.commission_rate ?? 5),
        default_monthly_goal: Number(data.default_monthly_goal ?? 50000),
      })
    }

    loadOwnProfileDetails()
    return () => {
      cancelled = true
    }
  }, [currentUser.id, supabase])

  // Estado: Equipe & Metas
  const [team, setTeam] = useState<TeamMemberRow[]>(initialTeam)
  const [teamInputs, setTeamInputs] = useState<
    Record<string, { commission: string; goal: string }>
  >(() =>
    Object.fromEntries(
      initialTeam.map((m) => [
        m.id,
        {
          commission: numberToPercentMask(m.commission_rate),
          goal: numberToCurrencyMask(m.default_monthly_goal),
        },
      ])
    )
  )
  const [savingMemberId, setSavingMemberId] = useState<string | null>(null)
  const [deletingMemberId, setDeletingMemberId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  // Estado: Formulário de Novo Usuário (Exclusivo Admin)
  const [showNewUserForm, setShowNewUserForm] = useState(false)
  const [creatingUser, setCreatingUser] = useState(false)
  const [newUserForm, setNewUserForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'vendedor',
    job_title: 'Consultor Comercial',
    phone: '',
    commission_rate: '5,00',
    default_monthly_goal: '50.000,00',
  })

  // Estado: Edição Completa de Usuário (Exclusivo Admin)
  const [editingMember, setEditingMember] = useState<{
    id: string
    full_name: string
    email: string
    password: string
    role: string
    job_title: string
    phone: string
    commission_rate: string
    default_monthly_goal: string
  } | null>(null)
  const [updatingUser, setUpdatingUser] = useState(false)

  function showNotification(type: 'success' | 'error', message: string) {
    setFeedback({ type, message })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleAvatarFileChange(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      showNotification(
        'error',
        'Selecione um arquivo de imagem válido (JPG, PNG ou WebP).'
      )
      return
    }

    if (file.size > 4 * 1024 * 1024) {
      showNotification('error', 'A imagem deve ter no máximo 4 MB.')
      return
    }

    setUploadingAvatar(true)
    setFeedback(null)

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
      const filePath = `${currentUser.id}/avatar-${Date.now()}.${ext}`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true })

      if (!uploadError) {
        const { data: publicUrlData } = supabase.storage
          .from('avatars')
          .getPublicUrl(filePath)

        if (publicUrlData?.publicUrl) {
          setProfileAvatarUrl(publicUrlData.publicUrl)
          setUploadingAvatar(false)
          return
        }
      }

      // Fallback automático caso o bucket 'avatars' ainda não tenha sido criado no Storage
      const compressedDataUrl = await compressAvatarToDataUrl(file)
      setProfileAvatarUrl(compressedDataUrl)
    } catch {
      showNotification(
        'error',
        'Não foi possível carregar a foto selecionada.'
      )
    } finally {
      setUploadingAvatar(false)
      if (avatarInputRef.current) {
        avatarInputRef.current.value = ''
      }
    }
  }

  async function handleSaveCompany(e: React.FormEvent) {
    e.preventDefault()
    if (!canEditCompany) return

    setSavingCompany(true)
    setFeedback(null)

    const payload = {
      company_name: company.company_name.trim() || 'FILTRAMAX',
      legal_name: company.legal_name.trim() || null,
      cnpj: company.cnpj.trim() || null,
      state_registration: company.state_registration.trim() || null,
      phone: company.phone.trim() || null,
      email: company.email.trim() || null,
      website: company.website.trim() || null,
      address: company.address.trim() || null,
      city: company.city.trim() || 'Curitiba',
      state: company.state.trim() || 'PR',
      zip_code: company.zip_code.trim() || null,
      default_quote_validity_days:
        Number(company.default_quote_validity_days) || 15,
      default_payment_terms: company.default_payment_terms.trim() || null,
      default_delivery_terms: company.default_delivery_terms.trim() || null,
      default_quote_notes: company.default_quote_notes.trim() || null,
      updated_at: new Date().toISOString(),
    }

    let error = null

    if (company.id) {
      const res = await supabase
        .from('company_settings')
        .update(payload)
        .eq('id', company.id)
      error = res.error
    } else {
      const res = await supabase
        .from('company_settings')
        .insert(payload)
        .select('id')
        .single()
      error = res.error
      if (res.data?.id) {
        setCompany((prev) => ({ ...prev, id: res.data.id }))
      }
    }

    setSavingCompany(false)

    if (error) {
      showNotification(
        'error',
        `Erro ao salvar dados da empresa: ${error.message}`
      )
      return
    }

    showNotification(
      'success',
      'Dados da empresa e padrões comerciais salvos com sucesso!'
    )
    router.refresh()
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    const cleanName = profileName.trim()
    const cleanEmail = profileEmail.trim().toLowerCase()
    const cleanJobTitle = profileJobTitle.trim() || 'Consultor Comercial'
    const cleanPhone = profilePhone.trim() || null

    if (!cleanName) {
      showNotification('error', 'Informe um nome válido.')
      return
    }

    if (!cleanEmail || !cleanEmail.includes('@')) {
      showNotification('error', 'Informe um e-mail de acesso válido.')
      return
    }

    setSavingProfile(true)
    setFeedback(null)

    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: currentUser.id,
          full_name: cleanName,
          email: cleanEmail,
          job_title: cleanJobTitle,
          phone: cleanPhone,
          avatar_url: profileAvatarUrl,
          role: currentUser.role,
          commission_rate: profileMetrics.commission_rate,
          default_monthly_goal: profileMetrics.default_monthly_goal,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        showNotification(
          'error',
          data.error || 'Não foi possível atualizar seu perfil.'
        )
        setSavingProfile(false)
        return
      }

      setTeam((prev) =>
        prev.map((m) =>
          m.id === currentUser.id
            ? {
                ...m,
                full_name: cleanName,
                email: cleanEmail,
                job_title: cleanJobTitle,
                phone: cleanPhone,
                avatar_url: profileAvatarUrl,
              }
            : m
        )
      )

      showNotification(
        'success',
        'Perfil atualizado com sucesso! Suas informações já estão ativas no sistema.'
      )
      router.refresh()
    } catch {
      showNotification(
        'error',
        'Falha de comunicação com o servidor ao salvar perfil.'
      )
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword.length < 6) {
      showNotification(
        'error',
        'A nova senha deve ter pelo menos 6 caracteres.'
      )
      return
    }
    if (newPassword !== confirmPassword) {
      showNotification('error', 'A confirmação da senha não confere.')
      return
    }

    setSavingPassword(true)
    setFeedback(null)

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    })

    setSavingPassword(false)

    if (error) {
      showNotification('error', `Erro ao alterar senha: ${error.message}`)
      return
    }

    setNewPassword('')
    setConfirmPassword('')
    showNotification('success', 'Sua senha foi alterada com sucesso!')
  }

  async function handleQuickSaveTeamMember(member: TeamMemberRow) {
    if (!canManageGoals) return

    const rowInputs = teamInputs[member.id]
    const parsedCommission = rowInputs
      ? parsePercentMask(rowInputs.commission)
      : Number(member.commission_rate) || 0
    const parsedGoal = rowInputs
      ? parseCurrencyInput(rowInputs.goal)
      : Number(member.default_monthly_goal) || 0

    setSavingMemberId(member.id)
    setFeedback(null)

    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: member.id,
          full_name: member.full_name,
          email: member.email,
          role: member.role,
          commission_rate: parsedCommission,
          default_monthly_goal: parsedGoal,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        showNotification(
          'error',
          data.error || `Erro ao atualizar ${member.full_name}.`
        )
        setSavingMemberId(null)
        return
      }

      setTeam((prev) =>
        prev.map((m) =>
          m.id === member.id
            ? {
                ...m,
                commission_rate: parsedCommission,
                default_monthly_goal: parsedGoal,
              }
            : m
        )
      )
      setTeamInputs((prev) => ({
        ...prev,
        [member.id]: {
          commission: numberToPercentMask(parsedCommission),
          goal: numberToCurrencyMask(parsedGoal),
        },
      }))

      if (member.id === currentUser.id) {
        setProfileMetrics({
          commission_rate: parsedCommission,
          default_monthly_goal: parsedGoal,
        })
      }

      showNotification(
        'success',
        `Metas e comissão de ${member.full_name} atualizadas!`
      )
      router.refresh()
    } catch {
      showNotification(
        'error',
        'Falha de comunicação ao salvar metas do colaborador.'
      )
    } finally {
      setSavingMemberId(null)
    }
  }

  async function handleCreateNewUser(e: React.FormEvent) {
    e.preventDefault()
    if (!isAdmin) return

    setCreatingUser(true)
    setFeedback(null)

    const commissionRate = parsePercentMask(newUserForm.commission_rate)
    const monthlyGoal = parseCurrencyInput(newUserForm.default_monthly_goal)

    try {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: newUserForm.full_name,
          email: newUserForm.email,
          password: newUserForm.password,
          role: newUserForm.role,
          job_title: newUserForm.job_title,
          phone: newUserForm.phone,
          commission_rate: commissionRate,
          default_monthly_goal: monthlyGoal,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        showNotification(
          'error',
          data.error || 'Não foi possível cadastrar o novo usuário.'
        )
        setCreatingUser(false)
        return
      }

      if (data.user) {
        setTeam((prev) =>
          [...prev, data.user].sort((a, b) =>
            a.full_name.localeCompare(b.full_name)
          )
        )
        setTeamInputs((prev) => ({
          ...prev,
          [data.user.id]: {
            commission: numberToPercentMask(data.user.commission_rate),
            goal: numberToCurrencyMask(data.user.default_monthly_goal),
          },
        }))
      }

      setNewUserForm({
        full_name: '',
        email: '',
        password: '',
        role: 'vendedor',
        job_title: 'Consultor Comercial',
        phone: '',
        commission_rate: '5,00',
        default_monthly_goal: '50.000,00',
      })
      setShowNewUserForm(false)
      showNotification(
        'success',
        `Usuário ${data.user?.full_name || ''} cadastrado e liberado para login!`
      )
      router.refresh()
    } catch {
      showNotification(
        'error',
        'Falha de comunicação com o servidor ao criar usuário.'
      )
    } finally {
      setCreatingUser(false)
    }
  }

  function openEditMember(member: TeamMemberRow) {
    if (!isAdmin) return
    const rowInputs = teamInputs[member.id]
    setShowNewUserForm(false)
    setConfirmDeleteId(null)
    setEditingMember({
      id: member.id,
      full_name: member.full_name,
      email: member.email,
      password: '',
      role: member.role,
      job_title: member.job_title ?? 'Consultor Comercial',
      phone: formatPhoneMask(member.phone ?? ''),
      commission_rate:
        rowInputs?.commission ?? numberToPercentMask(member.commission_rate),
      default_monthly_goal:
        rowInputs?.goal ?? numberToCurrencyMask(member.default_monthly_goal),
    })
  }

  async function handleSaveEditedUser(e: React.FormEvent) {
    e.preventDefault()
    if (!editingMember || !isAdmin) return

    setUpdatingUser(true)
    setFeedback(null)

    const commissionRate = parsePercentMask(editingMember.commission_rate)
    const monthlyGoal = parseCurrencyInput(editingMember.default_monthly_goal)

    try {
      const response = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingMember.id,
          full_name: editingMember.full_name,
          email: editingMember.email,
          password: editingMember.password,
          role: editingMember.role,
          job_title: editingMember.job_title,
          phone: editingMember.phone.trim() || null,
          commission_rate: commissionRate,
          default_monthly_goal: monthlyGoal,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        showNotification(
          'error',
          data.error || 'Não foi possível atualizar os dados do usuário.'
        )
        setUpdatingUser(false)
        return
      }

      if (data.user) {
        setTeam((prev) =>
          prev
            .map((m) => (m.id === data.user.id ? data.user : m))
            .sort((a, b) => a.full_name.localeCompare(b.full_name))
        )
        setTeamInputs((prev) => ({
          ...prev,
          [data.user.id]: {
            commission: numberToPercentMask(data.user.commission_rate),
            goal: numberToCurrencyMask(data.user.default_monthly_goal),
          },
        }))

        if (data.user.id === currentUser.id) {
          setProfileName(data.user.full_name)
          setProfileEmail(data.user.email)
          if (data.user.job_title) setProfileJobTitle(data.user.job_title)
          if (data.user.phone) setProfilePhone(formatPhoneMask(data.user.phone))
          setProfileMetrics({
            commission_rate: Number(data.user.commission_rate ?? 5),
            default_monthly_goal: Number(
              data.user.default_monthly_goal ?? 50000
            ),
          })
        }
      }

      setEditingMember(null)
      showNotification(
        'success',
        `Cadastro de ${data.user?.full_name || 'usuário'} atualizado com sucesso!`
      )
      router.refresh()
    } catch {
      showNotification(
        'error',
        'Falha de comunicação com o servidor ao editar usuário.'
      )
    } finally {
      setUpdatingUser(false)
    }
  }

  async function handleDeleteUser(member: TeamMemberRow) {
    if (!isAdmin) return
    setDeletingMemberId(member.id)
    setFeedback(null)

    try {
      const response = await fetch(
        `/api/admin/users?id=${encodeURIComponent(member.id)}`,
        { method: 'DELETE' }
      )
      const data = await response.json()

      if (!response.ok) {
        showNotification(
          'error',
          data.error || 'Não foi possível excluir o usuário.'
        )
        setDeletingMemberId(null)
        setConfirmDeleteId(null)
        return
      }

      setTeam((prev) => prev.filter((m) => m.id !== member.id))
      setConfirmDeleteId(null)
      if (editingMember?.id === member.id) {
        setEditingMember(null)
      }
      showNotification('success', `Usuário ${member.full_name} excluído.`)
      router.refresh()
    } catch {
      showNotification(
        'error',
        'Falha de comunicação com o servidor ao excluir usuário.'
      )
    } finally {
      setDeletingMemberId(null)
    }
  }

  const hasCustomValidity =
    company.default_quote_validity_days > 0 &&
    !VALIDITY_DAYS_OPTIONS.some(
      (opt) => opt.value === company.default_quote_validity_days
    )

  const hasCustomPayment =
    Boolean(company.default_payment_terms) &&
    !PAYMENT_TERMS_OPTIONS.includes(company.default_payment_terms)

  const hasCustomDelivery =
    Boolean(company.default_delivery_terms) &&
    !DELIVERY_TIME_OPTIONS.includes(company.default_delivery_terms)

  return (
    <div className="space-y-6">
      {/* Cabeçalho da Página */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
        <div className="border-l-4 border-[#7C3AED] pl-4">
          <h1 className="text-2xl font-bold text-white">Configurações</h1>
          <p className="text-sm text-[#94A3B8] mt-1">
            Parâmetros institucionais da FILTRAMAX, padrões de propostas, perfil
            e gestão da equipe comercial.
          </p>
        </div>

        {/* Navegação em Abas */}
        <div className="flex flex-wrap items-center gap-2 mt-6 pt-5 border-t border-[#1E1C2E]">
          {canEditCompany && <button
            type="button"
            onClick={() => {
              setActiveTab('empresa')
              setFeedback(null)
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${ activeTab === 'empresa' ? 'bg-[#7C3AED] text-white shadow-lg shadow-[#7C3AED]/20' : 'bg-slate-50 dark:bg-[#0B0A10] text-[#94A3B8] hover:text-white border border-[#1E1C2E]' }`}
          >
            <Building2 className="transition-colors w-4 h-4" />
            <span>Empresa & Propostas</span>
          </button>}

          <button
            type="button"
            onClick={() => {
              setActiveTab('perfil')
              setFeedback(null)
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${ activeTab === 'perfil' ? 'bg-[#7C3AED] text-white shadow-lg shadow-[#7C3AED]/20' : 'bg-slate-50 dark:bg-[#0B0A10] text-[#94A3B8] hover:text-white border border-[#1E1C2E]' }`}
          >
            <User className="transition-colors w-4 h-4" />
            <span>Meu Perfil</span>
          </button>

          {canManageGoals && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('equipe')
                setFeedback(null)
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition cursor-pointer ${ activeTab === 'equipe' ? 'bg-[#7C3AED] text-white shadow-lg shadow-[#7C3AED]/20' : 'bg-slate-50 dark:bg-[#0B0A10] text-[#94A3B8] hover:text-white border border-[#1E1C2E]' }`}
            >
              <Users className="transition-colors w-4 h-4" />
              <span>{isAdmin ? 'Equipe & Metas' : 'Metas da Equipe'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerta de Feedback */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${ feedback.type === 'success' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300' : 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-300' }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="transition-colors text-xs opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="transition-colors w-4 h-4" />
          </button>
        </div>
      )}

      {/* ABA 1: EMPRESA & PROPOSTAS */}
      {activeTab === 'empresa' && (
        <form onSubmit={handleSaveCompany} className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Dados Institucionais da Empresa
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Informações exibidas no cabeçalho e rodapé das propostas
                  comerciais geradas.
                </p>
              </div>
              {!canEditCompany && (
                <span className="text-xs px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-[#94A3B8]">
                  Somente leitura
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Nome Fantasia
                </label>
                <input
                  type="text"
                  disabled={!canEditCompany}
                  value={company.company_name}
                  onChange={(e) =>
                    setCompany({ ...company, company_name: e.target.value })
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Razão Social
                </label>
                <input
                  type="text"
                  disabled={!canEditCompany}
                  value={company.legal_name}
                  onChange={(e) =>
                    setCompany({ ...company, legal_name: e.target.value })
                  }
                  placeholder="Ex: Filtramax Filtros Industriais Ltda"
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  CNPJ
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={18}
                  disabled={!canEditCompany}
                  value={company.cnpj}
                  onChange={(e) =>
                    setCompany({
                      ...company,
                      cnpj: formatCNPJMask(e.target.value),
                    })
                  }
                  placeholder="00.000.000/0001-00"
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Inscrição Estadual
                </label>
                <input
                  type="text"
                  disabled={!canEditCompany}
                  value={company.state_registration}
                  onChange={(e) =>
                    setCompany({
                      ...company,
                      state_registration: e.target.value,
                    })
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Telefone / WhatsApp Comercial
                </label>
                <input
                  type="text"
                  inputMode="tel"
                  maxLength={15}
                  disabled={!canEditCompany}
                  value={company.phone}
                  onChange={(e) =>
                    setCompany({
                      ...company,
                      phone: formatPhoneMask(e.target.value),
                    })
                  }
                  placeholder="(41) 99999-9999"
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  E-mail Comercial
                </label>
                <input
                  type="email"
                  disabled={!canEditCompany}
                  value={company.email}
                  onChange={(e) =>
                    setCompany({ ...company, email: e.target.value })
                  }
                  placeholder="comercial@filtramax.com.br"
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Endereço Completo
                </label>
                <input
                  type="text"
                  disabled={!canEditCompany}
                  value={company.address}
                  onChange={(e) =>
                    setCompany({ ...company, address: e.target.value })
                  }
                  placeholder="Rua, número, bairro"
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    Cidade
                  </label>
                  <input
                    type="text"
                    disabled={!canEditCompany}
                    value={company.city}
                    onChange={(e) =>
                      setCompany({ ...company, city: e.target.value })
                    }
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                    UF
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    disabled={!canEditCompany}
                    value={company.state}
                    onChange={(e) =>
                      setCompany({
                        ...company,
                        state: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Padrões de Propostas Comerciais */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-white">
                Padrões de Propostas Comerciais
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Valores e cláusulas sugeridos automaticamente ao abrir um novo
                orçamento.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Validade Padrão (dias)
                </label>
                <select
                  disabled={!canEditCompany}
                  value={company.default_quote_validity_days}
                  onChange={(e) =>
                    setCompany({
                      ...company,
                      default_quote_validity_days: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                >
                  {hasCustomValidity && (
                    <option value={company.default_quote_validity_days}>
                      {company.default_quote_validity_days} dias (atual)
                    </option>
                  )}
                  {VALIDITY_DAYS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Condição de Pagamento Padrão
                </label>
                <select
                  disabled={!canEditCompany}
                  value={company.default_payment_terms}
                  onChange={(e) =>
                    setCompany({
                      ...company,
                      default_payment_terms: e.target.value,
                    })
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                >
                  {hasCustomPayment && (
                    <option value={company.default_payment_terms}>
                      {company.default_payment_terms}
                    </option>
                  )}
                  {PAYMENT_TERMS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Prazo de Entrega Padrão
                </label>
                <select
                  disabled={!canEditCompany}
                  value={company.default_delivery_terms}
                  onChange={(e) =>
                    setCompany({
                      ...company,
                      default_delivery_terms: e.target.value,
                    })
                  }
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
                >
                  {hasCustomDelivery && (
                    <option value={company.default_delivery_terms}>
                      {company.default_delivery_terms}
                    </option>
                  )}
                  {DELIVERY_TIME_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Observações e Cláusulas Padrão da Proposta
              </label>
              <textarea
                rows={4}
                disabled={!canEditCompany}
                value={company.default_quote_notes}
                onChange={(e) =>
                  setCompany({
                    ...company,
                    default_quote_notes: e.target.value,
                  })
                }
                className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED] disabled:opacity-60"
              />
            </div>

            {canEditCompany && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingCompany}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-white shadow-lg shadow-[#7C3AED]/25 transition disabled:opacity-50 cursor-pointer"
                >
                  {savingCompany ? (
                    <Loader2 className="transition-colors w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="transition-colors w-4 h-4" />
                  )}
                  <span>Salvar Configurações da Empresa</span>
                </button>
              </div>
            )}
          </div>
        </form>
      )}

      {/* ABA 2: MEU PERFIL (Personalização Completa) */}
      {activeTab === 'perfil' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-6"
          >
            <div>
              <h2 className="text-base font-semibold text-white">
                Personalização do Perfil Profissional
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Configure sua foto, nome de exibição, cargo comercial, celular e
                e-mail de acesso.
              </p>
            </div>

            {/* Upload e Preview da Foto de Perfil */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
              <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-[#7C3AED] to-[#6366F1] flex items-center justify-center text-white text-xl font-bold overflow-hidden shrink-0 border border-[#7C3AED]/40">
                {profileAvatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profileAvatarUrl}
                    alt={profileName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{getInitials(profileName)}</span>
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-white" />
                  </div>
                )}
              </div>

              <div className="space-y-2 flex-1">
                <div>
                  <p className="text-sm font-medium text-white">
                    Foto de Perfil
                  </p>
                  <p className="text-xs text-[#94A3B8]">
                    JPG, PNG ou WebP (máx. 4 MB). Clique em &ldquo;Salvar Dados
                    do Perfil&rdquo; para confirmar.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => avatarInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#13121D] hover:bg-[#1E1C2E] border border-[#1E1C2E] text-xs font-medium text-white transition cursor-pointer"
                  >
                    <Camera className="transition-colors w-3.5 h-3.5 text-[#A855F7]" />
                    <span>
                      {profileAvatarUrl ? 'Alterar Foto' : 'Enviar Foto'}
                    </span>
                  </button>

                  {profileAvatarUrl && (
                    <button
                      type="button"
                      onClick={() => setProfileAvatarUrl(null)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-xs font-medium text-red-600 dark:text-red-300 transition cursor-pointer"
                    >
                      <X className="transition-colors w-3.5 h-3.5" />
                      <span>Remover</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Campos do Perfil */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Cargo / Função Comercial
                </label>
                <div className="relative">
                  <Briefcase className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={profileJobTitle}
                    onChange={(e) => setProfileJobTitle(e.target.value)}
                    placeholder="Ex: Consultor Técnico Comercial"
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Celular / WhatsApp Direto
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    inputMode="tel"
                    maxLength={15}
                    value={profilePhone}
                    onChange={(e) =>
                      setProfilePhone(formatPhoneMask(e.target.value))
                    }
                    placeholder="(41) 99999-9999"
                    className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  E-mail de Acesso *
                </label>
                <input
                  type="email"
                  required
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
            </div>

            {/* Resumo de Perfil, Meta e Comissão */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                <span className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                  <Shield className="w-3 h-3 text-[#A855F7]" />
                  Nível de Acesso
                </span>
                <p className="text-xs font-semibold text-white uppercase mt-1">
                  {ROLE_LABELS[currentUser.role] || currentUser.role}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                <span className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                  <Award className="w-3 h-3 text-emerald-400" />
                  Comissão Vigente
                </span>
                <p className="text-xs font-semibold text-emerald-400 mt-1">
                  {numberToPercentMask(profileMetrics.commission_rate)}%
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E]">
                <span className="text-[11px] text-[#94A3B8] flex items-center gap-1">
                  <Target className="w-3 h-3 text-[#A855F7]" />
                  Meta Mensal Padrão
                </span>
                <p className="text-xs font-semibold text-white mt-1">
                  {formatCurrency(profileMetrics.default_monthly_goal)}
                </p>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-white shadow-lg shadow-[#7C3AED]/25 transition disabled:opacity-50 cursor-pointer"
              >
                {savingProfile ? (
                  <Loader2 className="transition-colors w-4 h-4 animate-spin" />
                ) : (
                  <Save className="transition-colors w-4 h-4" />
                )}
                <span>Salvar Dados do Perfil</span>
              </button>
            </div>
          </form>

          {/* Card de Alteração de Senha */}
          <form
            onSubmit={handleUpdatePassword}
            className="lg:col-span-5 rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6 space-y-5 self-start"
          >
            <div>
              <h2 className="text-base font-semibold text-white">
                Segurança e Senha
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Defina uma nova senha de acesso ao MIDYX.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Nova Senha (mínimo 6 caracteres)
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Confirmar Nova Senha
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#1A1829] hover:bg-[#232036] border border-[#1E1C2E] text-sm font-medium text-white transition disabled:opacity-50 cursor-pointer"
              >
                {savingPassword ? (
                  <Loader2 className="transition-colors w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="transition-colors w-4 h-4 text-[#A855F7]" />
                )}
                <span>Alterar Senha</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ABA 3: EQUIPE & METAS */}
      {activeTab === 'equipe' && canManageGoals && (
        <div className="space-y-6">
          {/* Cabeçalho da Equipe + Botão Novo Usuário (Exclusivo Admin) */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-white">
                  {isAdmin
                    ? 'Usuários, Cargos e Metas Individuais'
                    : 'Gestão de Metas e Comissões da Equipe'}
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  {isAdmin
                    ? 'Cadastre, edite dados de acesso, defina metas ou remova membros da equipe comercial.'
                    : 'Ajuste as metas mensais e percentuais de comissão de cada membro da equipe.'}
                </p>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMember(null)
                    setShowNewUserForm((prev) => !prev)
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-white shadow-lg shadow-[#7C3AED]/25 transition self-start sm:self-auto cursor-pointer"
                >
                  {showNewUserForm ? (
                    <>
                      <X className="transition-colors w-4 h-4" />
                      <span>Fechar Formulário</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="transition-colors w-4 h-4" />
                      <span>Novo Usuário</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Formulário de Criação de Novo Usuário (Somente Admin) */}
            {isAdmin && showNewUserForm && (
              <form
                onSubmit={handleCreateNewUser}
                className="mt-6 pt-6 border-t border-[#1E1C2E] space-y-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <UserPlus className="w-4 h-4 text-[#A855F7]" />
                  <span>Cadastrar Novo Membro da Equipe</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={newUserForm.full_name}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          full_name: e.target.value,
                        })
                      }
                      placeholder="Ex: Carlos Andrade"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      E-mail de Login *
                    </label>
                    <input
                      type="email"
                      required
                      value={newUserForm.email}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          email: e.target.value,
                        })
                      }
                      placeholder="carlos@filtramax.com.br"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Senha Inicial (mín. 6 caracteres) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newUserForm.password}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          password: e.target.value,
                        })
                      }
                      placeholder="••••••••"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Cargo / Permissão
                    </label>
                    <select
                      value={newUserForm.role}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, role: e.target.value })
                      }
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    >
                      <option value="vendedor">Vendedor</option>
                      <option value="gerente">Gerente</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Função Comercial
                    </label>
                    <input
                      type="text"
                      value={newUserForm.job_title}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          job_title: e.target.value,
                        })
                      }
                      placeholder="Consultor Comercial"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Celular / WhatsApp
                    </label>
                    <input
                      type="text"
                      inputMode="tel"
                      maxLength={15}
                      value={newUserForm.phone}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          phone: formatPhoneMask(e.target.value),
                        })
                      }
                      placeholder="(41) 99999-9999"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Comissão (%)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={newUserForm.commission_rate}
                        onChange={(e) =>
                          setNewUserForm({
                            ...newUserForm,
                            commission_rate: formatPercentMask(e.target.value),
                          })
                        }
                        placeholder="5,00"
                        className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-3.5 pr-8 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#94A3B8] pointer-events-none">
                        %
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Meta Mensal Padrão (R$)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#94A3B8] pointer-events-none">
                        R$
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={newUserForm.default_monthly_goal}
                        onChange={(e) =>
                          setNewUserForm({
                            ...newUserForm,
                            default_monthly_goal: formatCurrencyInput(
                              e.target.value
                            ),
                          })
                        }
                        placeholder="50.000,00"
                        className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewUserForm(false)}
                    className="px-4 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-[#94A3B8] hover:text-white transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-sm font-medium text-white transition disabled:opacity-50 cursor-pointer"
                  >
                    {creatingUser ? (
                      <Loader2 className="transition-colors w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="transition-colors w-4 h-4" />
                    )}
                    <span>Criar Conta de Acesso</span>
                  </button>
                </div>
              </form>
            )}

            {/* Formulário de Edição Completa de Usuário (Somente Admin) */}
            {isAdmin && editingMember && (
              <form
                onSubmit={handleSaveEditedUser}
                className="mt-6 pt-6 border-t border-[#1E1C2E] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Pencil className="w-4 h-4 text-[#A855F7]" />
                    <span>Editando Usuário: {editingMember.full_name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingMember(null)}
                    className="transition-colors text-xs text-[#94A3B8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <X className="transition-colors w-4 h-4" />
                    <span>Fechar</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Nome Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={editingMember.full_name}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          full_name: e.target.value,
                        })
                      }
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      E-mail de Login *
                    </label>
                    <input
                      type="email"
                      required
                      value={editingMember.email}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          email: e.target.value,
                        })
                      }
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Nova Senha (deixe em branco para manter)
                    </label>
                    <input
                      type="password"
                      minLength={6}
                      value={editingMember.password}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          password: e.target.value,
                        })
                      }
                      placeholder="••••••••"
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Cargo / Permissão
                    </label>
                    <select
                      value={editingMember.role}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          role: e.target.value,
                        })
                      }
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    >
                      <option value="vendedor">Vendedor</option>
                      <option value="gerente">Gerente</option>
                      <option value="admin">Administrador</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Função Comercial
                    </label>
                    <input
                      type="text"
                      value={editingMember.job_title}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          job_title: e.target.value,
                        })
                      }
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Celular / WhatsApp
                    </label>
                    <input
                      type="text"
                      inputMode="tel"
                      maxLength={15}
                      value={editingMember.phone}
                      onChange={(e) =>
                        setEditingMember({
                          ...editingMember,
                          phone: formatPhoneMask(e.target.value),
                        })
                      }
                      className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Comissão (%)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editingMember.commission_rate}
                        onChange={(e) =>
                          setEditingMember({
                            ...editingMember,
                            commission_rate: formatPercentMask(e.target.value),
                          })
                        }
                        className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-3.5 pr-8 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                      />
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#94A3B8] pointer-events-none">
                        %
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                      Meta Mensal Padrão (R$)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#94A3B8] pointer-events-none">
                        R$
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editingMember.default_monthly_goal}
                        onChange={(e) =>
                          setEditingMember({
                            ...editingMember,
                            default_monthly_goal: formatCurrencyInput(
                              e.target.value
                            ),
                          })
                        }
                        className="w-full rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingMember(null)}
                    className="px-4 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-[#94A3B8] hover:text-white transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={updatingUser}
                    className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-white transition disabled:opacity-50 cursor-pointer"
                  >
                    {updatingUser ? (
                      <Loader2 className="transition-colors w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="transition-colors w-4 h-4" />
                    )}
                    <span>Salvar Alterações</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Lista de Membros da Equipe */}
          <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10]/60 text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    <th className="py-3.5 px-5">Usuário</th>
                    <th className="py-3.5 px-4">Cargo</th>
                    <th className="py-3.5 px-4">Comissão (%)</th>
                    <th className="py-3.5 px-4">Meta Mensal (R$)</th>
                    <th className="py-3.5 px-5 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1C2E] text-sm">
                  {team.map((member) => {
                    const isSelf = member.id === currentUser.id
                    const isConfirmingDelete = confirmDeleteId === member.id
                    const rowInput = teamInputs[member.id] ?? {
                      commission: numberToPercentMask(member.commission_rate),
                      goal: numberToCurrencyMask(member.default_monthly_goal),
                    }

                    return (
                      <tr key={member.id} className="hover:bg-[#161522]/60">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-[#7C3AED]/20 border border-[#7C3AED]/30 flex items-center justify-center text-xs font-bold text-[#A855F7] overflow-hidden shrink-0">
                              {member.avatar_url ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={member.avatar_url}
                                  alt={member.full_name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                getInitials(member.full_name)
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-white">
                                {member.full_name}
                                {isSelf && (
                                  <span className="ml-2 text-[10px] px-2 py-0.5 rounded bg-[#7C3AED]/20 text-[#A855F7]">
                                    Você
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#94A3B8]">
                                {member.email}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          {isAdmin ? (
                            <select
                              value={member.role}
                              onChange={(e) =>
                                setTeam((prev) =>
                                  prev.map((m) =>
                                    m.id === member.id
                                      ? { ...m, role: e.target.value }
                                      : m
                                  )
                                )
                              }
                              className="rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#7C3AED]"
                            >
                              <option value="vendedor">Vendedor</option>
                              <option value="gerente">Gerente</option>
                              <option value="admin">Admin</option>
                            </select>
                          ) : (
                            <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-xs font-medium text-slate-300">
                              {ROLE_LABELS[member.role] || member.role}
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="relative w-28">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={rowInput.commission}
                              onChange={(e) => {
                                const formatted = formatPercentMask(
                                  e.target.value
                                )
                                setTeamInputs((prev) => ({
                                  ...prev,
                                  [member.id]: {
                                    ...rowInput,
                                    commission: formatted,
                                  },
                                }))
                                setTeam((prev) =>
                                  prev.map((m) =>
                                    m.id === member.id
                                      ? {
                                          ...m,
                                          commission_rate:
                                            parsePercentMask(formatted),
                                        }
                                      : m
                                  )
                                )
                              }}
                              className="w-full rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-2.5 pr-6 py-1.5 text-xs text-white text-right focus:outline-none focus:border-[#7C3AED]"
                            />
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#94A3B8] pointer-events-none">
                              %
                            </span>
                          </div>
                        </td>

                        <td className="py-3.5 px-4">
                          <div className="relative w-40">
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#94A3B8] pointer-events-none">
                              R$
                            </span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={rowInput.goal}
                              onChange={(e) => {
                                const formatted = formatCurrencyInput(
                                  e.target.value
                                )
                                setTeamInputs((prev) => ({
                                  ...prev,
                                  [member.id]: {
                                    ...rowInput,
                                    goal: formatted,
                                  },
                                }))
                                setTeam((prev) =>
                                  prev.map((m) =>
                                    m.id === member.id
                                      ? {
                                          ...m,
                                          default_monthly_goal:
                                            parseCurrencyInput(formatted),
                                        }
                                      : m
                                  )
                                )
                              }}
                              className="w-full rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] pl-8 pr-2.5 py-1.5 text-xs text-white text-right focus:outline-none focus:border-[#7C3AED]"
                            />
                          </div>
                        </td>

                        <td className="py-3.5 px-5 text-right">
                          {isAdmin && isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingMemberId === member.id}
                                onClick={() => handleDeleteUser(member)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-medium text-white transition disabled:opacity-50 cursor-pointer"
                              >
                                {deletingMemberId === member.id ? (
                                  <Loader2 className="transition-colors w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <span>Confirmar</span>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="transition-colors px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingMemberId === member.id}
                                onClick={() => handleQuickSaveTeamMember(member)}
                                title="Salvar comissão e meta"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A1829] hover:bg-emerald-600 border border-[#1E1C2E] text-xs font-medium text-white transition disabled:opacity-50 cursor-pointer"
                              >
                                {savingMemberId === member.id ? (
                                  <Loader2 className="transition-colors w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Save className="transition-colors w-3.5 h-3.5" />
                                )}
                                <span>Salvar Metas</span>
                              </button>

                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => openEditMember(member)}
                                  title="Editar nome, e-mail, cargo ou senha"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A1829] hover:bg-[#7C3AED] border border-[#1E1C2E] text-xs font-medium text-white transition cursor-pointer"
                                >
                                  <Pencil className="transition-colors w-3.5 h-3.5" />
                                  <span>Editar</span>
                                </button>
                              )}

                              {isAdmin && !isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(member.id)}
                                  title="Excluir usuário"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1A1829] hover:bg-red-600 border border-[#1E1C2E] text-xs font-medium text-red-600 dark:text-red-300 hover:text-white transition cursor-pointer"
                                >
                                  <Trash2 className="transition-colors w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
