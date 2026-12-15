import { LoansPageClient } from '@/app/groups/[groupId]/loans/page.client'
import { getTranslations } from 'next-intl/server'

export async function generateMetadata() {
  const t = await getTranslations('Loans')

  return {
    title: t('title'),
  }
}

export default async function LoansPage() {
  return <LoansPageClient />
}
