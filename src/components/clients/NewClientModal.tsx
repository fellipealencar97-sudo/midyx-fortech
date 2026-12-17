'use client'

import { useState } from 'react'
import { formatCNPJ, formatPhone } from '@/lib/utils/masks'
import { X, Building2, User, Loader2, AlertCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { KANBAN_STAGES, SEGMENT_LABELS, type ClientRecord } from '@/types/client'
import type { ClientSegment, KanbanStage, UserProfile } from '@/types/database'

interface NewClientModalProps {
  isOpen: boolean
  onClose: () => void
  currentUser: UserProfile
  sellers: { id: string; full_name: string }[]
  onClientCreated: (client: ClientRecord) => void
}

export function NewClientModal({
  isOpen,
  onClose,
  currentUser,
  sellers,
  onClientCreated,
}: NewClientModalProps) {
  const [companyName, setCompanyName] = useState('')
  const [tradeName, setTradeName] = useState('')
  const [cnpj, setCnpj] = useState('')
  const [segment, setSegment] = useState<ClientSegment>('industrias')
  const [kanbanStage, setKanbanStage] = useState<KanbanStage>('prospeccao')
  const [ownerId, setOwnerId] = useState<string>(currentUser.id)
  const [city, setCity] = useState('')
  const [stateUf, setStateUf] = useState('PR')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [nextFollowUp, setNextFollowUp] = useState('')
  const [notes, setNotes] = useState('')

  // Contato decisor principal (opcional no cadastro rápido)
  const [contactName, setContactName] = useState('')
  const [contactRole, setContactRole] = useState('')
  const [contactPhone, setContactPhone] = useState('')

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!isOpen) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!companyName.trim()) {
      setError('A Razão Social ou Nome da Empresa é obrigatório.')
      return
    }

    setSaving(true)
    setError(null)
    const supabase = createClient()

    const { data: insertedClient, error: insertError } = await supabase
      .from('clients')
      .insert({
        company_name: companyName.trim(),
        trade_name: tradeName.trim() || null,
        cnpj: cnpj.trim() || null,
        segment,
        kanban_stage: kanbanStage,
        status: 'ativo',
        city: city.trim() || null,
        state: stateUf.trim().toUpperCase() || null,
        phone: phone.trim() || null,
        email: email.trim() || null,
        next_follow_up: nextFollowUp ? new Date(`${nextFollowUp}T12:00:00`).toISOString() : null,
        notes: notes.trim() || null,
        owner_id: ownerId || currentUser.id,
      })
      .select('*, profiles:owner_id(full_name)')
      .single()

    if (insertError || !insertedClient) {
      setError(insertError?.message || 'Erro ao cadastrar cliente. Verifique os dados.')
      setSaving(false)
      return
    }

    // Se informou contato decisor, salva na tabela client_contacts
    if (contactName.trim()) {
      await supabase.from('client_contacts').insert({
        client_id: insertedClient.id,
        name: contactName.trim(),
        role: contactRole.trim() || 'Comprador / Decisor',
        phone: contactPhone.trim() || phone.trim() || null,
        is_primary: true,
      })
    }

    // Limpa formulário e devolve o novo registro para atualizar a tela na hora
    setCompanyName('')
    setTradeName('')
    setCnpj('')
    setCity('')
    setPhone('')
    setEmail('')
    setNotes('')
    setContactName('')
    setContactRole('')
    setContactPhone('')
    setSaving(false)

    onClientCreated(insertedClient as ClientRecord)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl">
        {/* Cabeçalho */}
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-white dark:bg-[#13121D] border-b border-[#1E1C2E]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#A855F7]">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Cadastrar Novo Cliente</h2>
              <p className="text-xs text-[#94A3B8]">
                Adicione uma empresa à carteira comercial FILTRAMAX
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-[#94A3B8] hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-600 dark:text-red-300">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Dados da Empresa */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Razão Social / Empresa *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Metalúrgica Sul Industrial Ltda"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Nome Fantasia
              </label>
              <input
                type="text"
                placeholder="Ex: MetalSul"
                value={tradeName}
                onChange={(e) => setTradeName(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">CNPJ</label>
              <input
  type="text"
  placeholder="00.000.000/0001-00"
  value={cnpj}
  onChange={(e) => setCnpj(formatCNPJ(e.target.value))}
  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
/>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Segmento Industrial
              </label>
              <select
                value={segment}
                onChange={(e) => setSegment(e.target.value as ClientSegment)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              >
                {(Object.keys(SEGMENT_LABELS) as ClientSegment[]).map((segKey) => (
                  <option key={segKey} value={segKey}>
                    {SEGMENT_LABELS[segKey]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Coluna Inicial (Cadência)
              </label>
              <select
                value={kanbanStage}
                onChange={(e) => setKanbanStage(e.target.value as KanbanStage)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              >
                {KANBAN_STAGES.map((st) => (
                  <option key={st.key} value={st.key}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Telefone / WhatsApp Geral
              </label>
              <input
  type="text"
  placeholder="(41) 99999-0000"
  value={phone}
  onChange={(e) => setPhone(formatPhone(e.target.value))}
  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
/>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                E-mail Comercial
              </label>
              <input
                type="email"
                placeholder="compras@empresa.com.br"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">Cidade</label>
                <input
                  type="text"
                  placeholder="Curitiba"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">UF</label>
                <input
                  type="text"
                  maxLength={2}
                  placeholder="PR"
                  value={stateUf}
                  onChange={(e) => setStateUf(e.target.value)}
                  className="w-full h-10 px-3 text-center uppercase rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                Próximo Follow-up
              </label>
              <input
                type="date"
                value={nextFollowUp}
                onChange={(e) => setNextFollowUp(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white focus:outline-none focus:border-[#7C3AED]"
              />
            </div>

            {currentUser.role !== 'vendedor' && sellers.length > 0 && (
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                  Vendedor Responsável
                </label>
                <select
                  value={ownerId}
                  onChange={(e) => setOwnerId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white focus:outline-none focus:border-[#7C3AED]"
                >
                  {sellers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Contato Decisor Principal */}
          <div className="pt-4 border-t border-[#1E1C2E]">
            <div className="flex items-center gap-2 mb-3">
              <User className="w-4 h-4 text-[#A855F7]" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Contato Decisor / Comprador (Opcional)
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Nome do contato"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
              />
              <input
                type="text"
                placeholder="Cargo (Ex: Comprador)"
                value={contactRole}
                onChange={(e) => setContactRole(e.target.value)}
                className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
              />
              <input
  type="text"
  placeholder="(41) 99999-0000"
  value={contactPhone}
  onChange={(e) => setContactPhone(formatPhone(e.target.value))}
  className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
/>
            </div>
          </div>

          {/* Observações */}
          <div>
            <label className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Observações Técnicas (Equipamentos, Cabines, Filtros usados)
            </label>
            <textarea
              rows={2}
              placeholder="Ex: Possui 2 cabines de pintura líquida; troca trimestral de manta G3 e filtro absoluto..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
            />
          </div>

          {/* Rodapé */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1E1C2E]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm font-medium text-[#94A3B8] hover:text-white transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-white shadow-lg shadow-[#7C3AED]/25 inline-flex items-center gap-2 transition disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Salvar Cliente</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}