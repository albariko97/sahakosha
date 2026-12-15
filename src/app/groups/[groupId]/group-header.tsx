'use client'

import { GroupTabs } from '@/app/groups/[groupId]/group-tabs'
import { ShareButton } from '@/app/groups/[groupId]/share-button'
import { Skeleton } from '@/components/ui/skeleton'
import Link from 'next/link'
import { useCurrentGroup } from './current-group-context'

export const GroupHeader = () => {
  const { isLoading, groupId, group } = useCurrentGroup()

  return (
    <div className="flex flex-col justify-between gap-3">
      {/* Share sits by the name so that the tabs get the whole width. */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="font-bold text-2xl min-w-0 break-words">
          <Link href={`/groups/${groupId}`}>
            {isLoading ? (
              <Skeleton className="mt-1.5 mb-1.5 h-5 w-32" />
            ) : (
              <div className="flex">{group.name}</div>
            )}
          </Link>
        </h1>
        {group && <ShareButton group={group} />}
      </div>

      <div className="flex">
        <GroupTabs groupId={groupId} />
      </div>
    </div>
  )
}
