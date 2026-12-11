'use client'

import { saveRecentGroup } from '@/app/groups/recent-groups-helpers'
import { GroupForm } from '@/components/group-form'
import {
  emptyNewGroupPassword,
  NewGroupPasswordFields,
  newGroupPasswordProblem,
} from '@/components/group-password/new-group-password-fields'
import { usePasswordErrorMessage } from '@/components/group-password/use-password-error-message'
import { useToast } from '@/components/ui/use-toast'
import { trpc } from '@/trpc/client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export const CreateGroup = ({
  defaultCurrencyCode,
}: {
  defaultCurrencyCode: string
}) => {
  const { mutateAsync } = trpc.groups.create.useMutation()
  const utils = trpc.useUtils()
  const router = useRouter()
  const { toast } = useToast()
  const errorMessage = usePasswordErrorMessage()
  const [password, setPassword] = useState(emptyNewGroupPassword)
  const [showPasswordErrors, setShowPasswordErrors] = useState(false)

  return (
    <GroupForm
      defaultCurrencyCode={defaultCurrencyCode}
      beforeSubmit={
        <NewGroupPasswordFields
          value={password}
          onChange={setPassword}
          showErrors={showPasswordErrors}
        />
      }
      onSubmit={async (groupFormValues) => {
        if (newGroupPasswordProblem(password)) {
          setShowPasswordErrors(true)
          return
        }
        let groupId: string
        try {
          ;({ groupId } = await mutateAsync({
            groupFormValues,
            password: password.enabled ? password.password : undefined,
          }))
        } catch (error) {
          toast({
            description: errorMessage(error as { message: string }),
            variant: 'destructive',
          })
          return
        }
        // Saved here rather than only once the group page has loaded it, so the
        // group is not lost if the user leaves before that.
        saveRecentGroup({ id: groupId, name: groupFormValues.name })
        await utils.groups.invalidate()
        router.push(`/groups/${groupId}`)
      }}
    />
  )
}
