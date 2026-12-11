'use client'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/use-toast'
import { groupPasswordProblem } from '@/lib/group-password-rules'
import { useActiveUser } from '@/lib/hooks'
import { trpc } from '@/trpc/client'
import { Loader2, Lock, LockOpen } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { FormEvent, useState } from 'react'
import { usePasswordErrorMessage } from './use-password-error-message'

type Mode = 'add' | 'change' | 'remove'

const emptyFields = { current: '', next: '', confirm: '' }

export function GroupPasswordSettingsCard({
  groupId,
  hasPassword,
}: {
  groupId: string
  hasPassword: boolean
}) {
  const t = useTranslations('GroupPassword')
  const { toast } = useToast()
  const errorMessage = usePasswordErrorMessage()
  const activeUserId = useActiveUser(groupId)
  const utils = trpc.useUtils()

  const [mode, setMode] = useState<Mode | null>(null)
  const [fields, setFields] = useState(emptyFields)
  const [problem, setProblem] = useState<string | null>(null)

  const close = () => {
    setMode(null)
    setFields(emptyFields)
    setProblem(null)
    setPassword.reset()
    removePassword.reset()
  }

  const onSuccess = async (message: string) => {
    toast({ description: message })
    close()
    await utils.groups.invalidate()
  }

  const setPassword = trpc.groups.password.set.useMutation({
    onSuccess: () =>
      onSuccess(t(mode === 'add' ? 'Settings.added' : 'Settings.changed')),
  })
  const removePassword = trpc.groups.password.remove.useMutation({
    onSuccess: () => onSuccess(t('Settings.removed')),
  })
  const mutationError = setPassword.error ?? removePassword.error
  const isPending = setPassword.isPending || removePassword.isPending
  const participantId = activeUserId ?? undefined

  const submit = (event: FormEvent) => {
    event.preventDefault()
    // The dialog is portalled, but React still bubbles its submit event up to
    // the group form this card sits in: keep it from saving that form too.
    event.stopPropagation()

    if (mode === 'remove') {
      removePassword.mutate({
        groupId,
        currentPassword: fields.current,
        participantId,
      })
      return
    }

    const newProblem =
      groupPasswordProblem(fields.next) ??
      (fields.next !== fields.confirm ? 'mismatch' : null)
    setProblem(newProblem)
    if (newProblem) return

    setPassword.mutate({
      groupId,
      currentPassword: mode === 'change' ? fields.current : undefined,
      newPassword: fields.next,
      participantId,
    })
  }

  const field = (
    key: keyof typeof emptyFields,
    label: string,
    autoComplete: string,
  ) => (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`group-password-${key}`}>{label}</Label>
      <Input
        id={`group-password-${key}`}
        type="password"
        autoComplete={autoComplete}
        value={fields[key]}
        onChange={(event) =>
          setFields((previous) => ({ ...previous, [key]: event.target.value }))
        }
      />
    </div>
  )

  return (
    <Card className="mt-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {hasPassword ? (
            <Lock className="w-5 h-5" />
          ) : (
            <LockOpen className="w-5 h-5" />
          )}
          {t('Settings.title')}
        </CardTitle>
        <CardDescription>
          {t(
            hasPassword ? 'Settings.descriptionOn' : 'Settings.descriptionOff',
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        {hasPassword ? (
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setMode('change')}
            >
              {t('Settings.change')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="text-destructive"
              onClick={() => setMode('remove')}
            >
              {t('Settings.remove')}
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="secondary"
            onClick={() => setMode('add')}
          >
            {t('Settings.add')}
          </Button>
        )}
      </CardContent>

      <Dialog open={mode !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>{mode && t(`Settings.${mode}`)}</DialogTitle>
              {mode === 'remove' && (
                <DialogDescription>
                  {t('Settings.removeDescription')}
                </DialogDescription>
              )}
              {mode === 'change' && (
                <DialogDescription>
                  {t('Settings.changeDescription')}
                </DialogDescription>
              )}
            </DialogHeader>

            {mode !== 'add' &&
              field(
                'current',
                t('Settings.currentPassword'),
                'current-password',
              )}
            {mode !== 'remove' && (
              <>
                {field('next', t('Settings.newPassword'), 'new-password')}
                {field(
                  'confirm',
                  t('Settings.confirmPassword'),
                  'new-password',
                )}
              </>
            )}

            {(problem || mutationError) && (
              <p role="alert" className="text-sm text-destructive">
                {problem
                  ? t(problem as 'mismatch')
                  : errorMessage(mutationError!)}
              </p>
            )}

            <DialogFooter className="gap-2">
              <Button type="button" variant="ghost" onClick={close}>
                {t('Settings.cancel')}
              </Button>
              <Button
                type="submit"
                variant={mode === 'remove' ? 'destructive' : 'default'}
                disabled={isPending}
              >
                {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {mode === 'remove' ? t('Settings.remove') : t('Settings.save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
