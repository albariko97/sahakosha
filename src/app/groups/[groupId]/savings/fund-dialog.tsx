'use client'

import { trpc } from '@/trpc/client'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Field, FormDialog } from './fields'
import { useSavings } from './use-savings'

/** Creates a fund, or renames one when `fund` is given. */
export function FundDialog({
  fund,
  onClose,
}: {
  fund?: { id: string; name: string; description: string | null }
  onClose: () => void
}) {
  const t = useTranslations('Savings.FundForm')
  const router = useRouter()
  const { groupId, mutationOptions } = useSavings()
  const [name, setName] = useState(fund?.name ?? '')
  const [description, setDescription] = useState(fund?.description ?? '')
  const [problem, setProblem] = useState<string | null>(null)
  const create = trpc.groups.savings.createFund.useMutation(mutationOptions)
  const update = trpc.groups.savings.updateFund.useMutation(mutationOptions)

  const submit = () => {
    if (name.trim().length < 2) return setProblem(t('nameRequired'))
    const fields = {
      groupId,
      name: name.trim(),
      description: description.trim() || undefined,
    }
    if (fund) {
      update.mutate({ ...fields, fundId: fund.id }, { onSuccess: onClose })
    } else {
      create.mutate(fields, {
        onSuccess: ({ fundId }) =>
          router.push(`/groups/${groupId}/savings/${fundId}`),
      })
    }
  }

  return (
    <FormDialog
      title={fund ? t('editTitle') : t('newTitle')}
      pending={create.isPending || update.isPending}
      problem={problem}
      onClose={onClose}
      onSubmit={submit}
    >
      <Field
        label={t('name')}
        value={name}
        onChange={setName}
        placeholder={t('namePlaceholder')}
        maxLength={80}
        autoFocus
      />
      <Field
        label={t('descriptionLabel')}
        value={description}
        onChange={setDescription}
        maxLength={500}
      />
    </FormDialog>
  )
}
