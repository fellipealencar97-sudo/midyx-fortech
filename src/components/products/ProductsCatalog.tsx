'use client'

import { useState, useMemo } from 'react'
import {
  Package,
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  Loader2,
  Check,
  Tag,
  AlertTriangle,
} from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { formatCurrency } from '@/lib/utils/format'
import { formatCurrencyInput, parseCurrencyInput } from '@/lib/utils/masks'
import {
  PRODUCT_CATEGORIES,
  PRODUCT_UNITS,
  type ProductRecord,
} from '@/types/commercial'
import type { UserProfile } from '@/types/database'

interface ProductsCatalogProps {
  initialProducts: ProductRecord[]
  currentUser: UserProfile
}

export function ProductsCatalog({
  initialProducts,
  currentUser,
}: ProductsCatalogProps) {
  const [products, setProducts] = useState<ProductRecord[]>(initialProducts)
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('todas')
  const [feedbackError, setFeedbackError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const canManage = currentUser.role !== 'vendedor'
  const isAdmin = currentUser.role === 'admin'

  // Modal de criação / edição
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    sku: '',
    name: '',
    category: PRODUCT_CATEGORIES[0],
    unit: 'UN',
    base_price: '',
    description: '',
    active: true,
  })

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase()
    return products.filter((p) => {
      const matchesCat =
        categoryFilter === 'todas' || p.category === categoryFilter
      if (!matchesCat) return false
      if (!term) return true

      return (
        p.name.toLowerCase().includes(term) ||
        (p.sku && p.sku.toLowerCase().includes(term)) ||
        (p.description && p.description.toLowerCase().includes(term))
      )
    })
  }, [products, search, categoryFilter])

  function openNewModal() {
    setFeedbackError(null)
    setEditingProduct(null)
    setForm({
      sku: '',
      name: '',
      category: PRODUCT_CATEGORIES[0],
      unit: 'UN',
      base_price: '',
      description: '',
      active: true,
    })
    setIsModalOpen(true)
  }

  function openEditModal(product: ProductRecord) {
    setFeedbackError(null)
    setEditingProduct(product)
    setForm({
      sku: product.sku ?? '',
      name: product.name,
      category: product.category,
      unit: product.unit,
      base_price: Number(product.base_price).toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
      description: product.description ?? '',
      active: product.active,
    })
    setIsModalOpen(true)
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) return
    setSaving(true)
    setFeedbackError(null)

    const supabase = createClient()
    const numericPrice = parseCurrencyInput(form.base_price)

    const payload = {
      sku: form.sku.trim().toUpperCase() || null,
      name: form.name.trim(),
      category: form.category,
      unit: form.unit,
      base_price: numericPrice,
      description: form.description.trim() || null,
      active: form.active,
    }

    if (editingProduct) {
      const { data, error } = await supabase
        .from('products')
        .update(payload)
        .eq('id', editingProduct.id)
        .select('*')
        .single()

      if (error) {
        setFeedbackError('Não foi possível atualizar o item. Verifique o código SKU.')
      } else if (data) {
        setProducts((prev) =>
          prev.map((item) =>
            item.id === editingProduct.id ? (data as ProductRecord) : item
          )
        )
        setIsModalOpen(false)
      }
    } else {
      const { data, error } = await supabase
        .from('products')
        .insert(payload)
        .select('*')
        .single()

      if (error) {
        setFeedbackError('Não foi possível cadastrar o item. Verifique se o SKU já existe.')
      } else if (data) {
        setProducts((prev) => [data as ProductRecord, ...prev])
        setIsModalOpen(false)
      }
    }

    setSaving(false)
  }

  async function handleDeleteProduct(product: ProductRecord) {
    if (!isAdmin) return

    const confirmed = window.confirm(
      `Deseja excluir definitivamente "${product.name}" do catálogo?\n\nAtenção: itens já utilizados em propostas ou pedidos não podem ser excluídos para preservar o histórico comercial.`
    )
    if (!confirmed) return

    setDeletingId(product.id)
    setFeedbackError(null)

    const supabase = createClient()
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', product.id)

    if (error) {
      setFeedbackError(
        `O item "${product.name}" já está vinculado a propostas ou pedidos e não pode ser excluído. Para ocultá-lo de novos orçamentos, clique em "Editar" e altere o status para Inativo.`
      )
    } else {
      setProducts((prev) => prev.filter((item) => item.id !== product.id))
    }

    setDeletingId(null)
  }

  const isServiceItem = (product: ProductRecord) =>
    product.unit === 'SV' ||
    product.unit === 'HR' ||
    product.category.toLowerCase().includes('serviço') ||
    product.category.toLowerCase().includes('instalação') ||
    product.category.toLowerCase().includes('laudo')

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Catálogo de Produtos e Serviços
          </h1>
          <p className="text-sm text-[#94A3B8] mt-0.5">
            Linha técnica e serviços FILTRAMAX • {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'item listado' : 'itens listados'}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openNewModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] hover:from-[#6D28D9] hover:to-[#4F46E5] text-sm font-medium text-white shadow-lg shadow-[#7C3AED]/25 transition cursor-pointer"
          >
            <Plus className="transition-colors w-4 h-4" />
            <span>Novo Item</span>
          </button>
        )}
      </div>

      {/* Alerta de Proteção Referencial / Erro */}
      {feedbackError && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-200 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <span>{feedbackError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackError(null)}
            className="transition-colors text-amber-700 dark:text-amber-300 hover:text-white cursor-pointer"
          >
            <X className="transition-colors w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 bg-white dark:bg-[#13121D] border border-[#1E1C2E] p-3.5 rounded-2xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código SKU, filtro, manta ou serviço técnico..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#7C3AED]"
          />
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white focus:outline-none focus:border-[#7C3AED]"
        >
          <option value="todas">Todas as Categorias</option>
          {PRODUCT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Tabela de Produtos e Serviços */}
      <div className="rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E1C2E] text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8] bg-[#0F0E17]">
                <th className="py-3.5 px-5">SKU</th>
                <th className="py-3.5 px-4">Item / Especificação</th>
                <th className="py-3.5 px-4">Categoria</th>
                <th className="py-3.5 px-4">Unid.</th>
                <th className="py-3.5 px-4 text-right">Preço Base</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                {canManage && <th className="py-3.5 px-5 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1C2E] text-sm">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="py-12 text-center text-sm text-[#94A3B8]"
                  >
                    Nenhum produto ou serviço encontrado no catálogo.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => {
                  const serviceBadge = isServiceItem(product)
                  return (
                    <tr
                      key={product.id}
                      className="hover:bg-[#1A1829]/60 transition"
                    >
                      <td className="py-3.5 px-5 font-mono text-xs text-[#A855F7] whitespace-nowrap">
                        {product.sku || '—'}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-white">{product.name}</p>
                          <span
                            className={`text-[10px] font-medium px-2 py-0.5 rounded border ${ serviceBadge ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' : 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' }`}
                          >
                            {serviceBadge ? 'Serviço' : 'Produto'}
                          </span>
                        </div>
                        {product.description && (
                          <p className="text-xs text-[#94A3B8] mt-0.5 line-clamp-1">
                            {product.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-md bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-slate-300">
                          <Tag className="w-3 h-3 text-[#7C3AED]" />
                          {product.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#94A3B8]">
                        {product.unit}
                      </td>
                      <td className="py-3.5 px-4 text-right font-semibold text-white whitespace-nowrap">
                        {formatCurrency(product.base_price)}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${ product.active ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' : 'bg-slate-500/15 text-slate-400 border-slate-500/30' }`}
                        >
                          {product.active ? 'Ativo' : 'Inativo'}
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => openEditModal(product)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#A855F7] hover:text-white transition cursor-pointer"
                            >
                              <Pencil className="transition-colors w-3.5 h-3.5" />
                              <span>Editar</span>
                            </button>

                            {isAdmin && (
                              <button
                                type="button"
                                disabled={deletingId === product.id}
                                onClick={() => handleDeleteProduct(product)}
                                title="Excluir item (restrito a Administrador)"
                                className="inline-flex items-center gap-1 text-xs font-medium text-red-400 hover:text-red-600 dark:text-red-300 disabled:opacity-50 transition cursor-pointer"
                              >
                                {deletingId === product.id ? (
                                  <Loader2 className="transition-colors w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="transition-colors w-3.5 h-3.5" />
                                )}
                                <span>Excluir</span>
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Novo / Editar Item */}
      {isModalOpen && canManage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#13121D] border border-[#1E1C2E] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#1E1C2E]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#7C3AED]/15 border border-[#7C3AED]/30 flex items-center justify-center text-[#A855F7]">
                  <Package className="w-4 h-4" />
                </div>
                <h2 className="text-base font-semibold text-white">
                  {editingProduct ? 'Editar Item do Catálogo' : 'Cadastrar Produto ou Serviço'}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="transition-colors w-8 h-8 rounded-lg bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-[#94A3B8] hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="transition-colors w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Código SKU
                  </label>
                  <input
                    type="text"
                    placeholder="FMX-001"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white uppercase"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Nome do Produto ou Serviço *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Manta Filtrante G3 ou Troca de Filtros"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Categoria
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Unidade
                  </label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white"
                  >
                    {PRODUCT_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Preço Base *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-[#94A3B8]">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      placeholder="0,00"
                      value={form.base_price}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          base_price: formatCurrencyInput(e.target.value),
                        })
                      }
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#94A3B8] mb-1">
                    Status no Catálogo
                  </label>
                  <select
                    value={form.active ? 'true' : 'false'}
                    onChange={(e) =>
                      setForm({ ...form, active: e.target.value === 'true' })
                    }
                    className="w-full h-10 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white"
                  >
                    <option value="true">Ativo (Disponível)</option>
                    <option value="false">Inativo (Oculto)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#94A3B8] mb-1">
                  Especificação Técnica / Escopo do Serviço
                </label>
                <textarea
                  rows={2}
                  placeholder="Classe de filtragem, dimensões, vazão ou escopo da mão de obra..."
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className="w-full p-3 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#1E1C2E]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="transition-colors px-4 py-2 rounded-xl bg-slate-50 dark:bg-[#0B0A10] border border-[#1E1C2E] text-xs font-medium text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="transition-colors hover:bg-slate-100 dark:hover:bg-[#1A1829] px-4 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6366F1] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="transition-colors w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="transition-colors w-3.5 h-3.5" />
                  )}
                  <span>Salvar Item</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}