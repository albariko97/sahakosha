import { FundPageClient } from '@/app/groups/[groupId]/savings/[fundId]/page.client'
import { getTranslations } from 'next-intl/server'

export async function generateMetadata() {
  const t = await getTranslations('Savings')

  return {
    title: t('title'),
  }
}

export default async function FundPage({
  params,
}: {
  params: Promise<{ groupId: string; fundId: string }>
}) {
  const { fundId } = await params
  return <FundPageClient fundId={fundId} />
}
