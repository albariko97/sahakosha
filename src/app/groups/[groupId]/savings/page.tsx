import { SavingsPageClient } from '@/app/groups/[groupId]/savings/page.client'
import { getTranslations } from 'next-intl/server'

export async function generateMetadata() {
  const t = await getTranslations('Savings')

  return {
    title: t('title'),
  }
}

export default async function SavingsPage() {
  return <SavingsPageClient />
}
