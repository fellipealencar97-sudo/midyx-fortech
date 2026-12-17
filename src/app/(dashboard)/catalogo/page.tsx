import { requireUserProfile } from '@/lib/auth/session'
import { createClient } from '@/lib/supabase/server'
import { ProductsCatalog } from '@/components/products/ProductsCatalog'
import type { ProductRecord } from '@/types/commercial'

export default async function ProdutosPage() {
  const profile = await requireUserProfile()
  const supabase = await createClient()

  const { data: products } = await supabase
    .from('products')
    .select('*')
    .order('category', { ascending: true })
    .order('name', { ascending: true })

  return (
    <ProductsCatalog
      initialProducts={(products ?? []) as ProductRecord[]}
      currentUser={profile}
    />
  )
}