import { TripsPageClient } from '@/app/groups/[groupId]/trips/page.client'
import { getTranslations } from 'next-intl/server'

export async function generateMetadata() {
  const t = await getTranslations('Trips')

  return {
    title: t('title'),
  }
}

export default async function TripsPage() {
  return <TripsPageClient />
}
