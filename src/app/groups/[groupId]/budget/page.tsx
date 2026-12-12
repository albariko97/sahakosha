import { BudgetPageClient } from '@/app/groups/[groupId]/budget/page.client'
import { getTranslations } from 'next-intl/server'

export async function generateMetadata() {
  const t = await getTranslations('Budget')

  return {
    title: t('title'),
  }
}

export default async function BudgetPage() {
  return <BudgetPageClient />
}
