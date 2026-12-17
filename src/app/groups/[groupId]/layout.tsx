import { cached } from '@/app/cached-functions'
import { canAccessGroup } from '@/lib/group-access'
import { Metadata } from 'next'
import { cookies } from 'next/headers'
import { PropsWithChildren } from 'react'
import { GroupLayoutClient } from './layout.client'

type Props = {
  params: Promise<{
    groupId: string
  }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { groupId } = await params
  // Never put a protected group's name in the page title for a browser that
  // has not unlocked it: the HTML is served before any tRPC check runs.
  const cookieStore = await cookies()
  const accessible = await canAccessGroup(
    groupId,
    (name) => cookieStore.get(name)?.value,
  )
  if (!accessible) return { title: { absolute: 'Spliithome' } }

  const group = await cached.getGroup(groupId)

  return {
    title: {
      default: group?.name ?? '',
      template: `%s · ${group?.name} · Spliithome`,
    },
  }
}

export default async function GroupLayout({
  children,
  params,
}: PropsWithChildren<Props>) {
  const { groupId } = await params
  return <GroupLayoutClient groupId={groupId}>{children}</GroupLayoutClient>
}
