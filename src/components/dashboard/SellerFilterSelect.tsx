'use client'

import { useRouter } from 'next/navigation'

type SellerFilterSelectProps = {
  sellers: { id: string; full_name: string }[]
  selectedSeller: string
}

export function SellerFilterSelect({ sellers, selectedSeller }: SellerFilterSelectProps) {
  const router = useRouter()

  return (
    <>
      <label htmlFor="seller-filter" className="sr-only">Filtrar vendedor</label>
      <select
        id="seller-filter"
        name="vendedor"
        value={selectedSeller}
        onChange={(event) => router.push(`/?vendedor=${encodeURIComponent(event.currentTarget.value)}`)}
        className="h-10 rounded-xl border border-[#1E1C2E] bg-slate-50 dark:bg-[#0B0A10] px-3 text-sm text-white"
      >
        <option value="todos">Toda a equipe</option>
        {sellers.map((seller) => (
          <option key={seller.id} value={seller.id}>{seller.full_name}</option>
        ))}
      </select>
    </>
  )
}
