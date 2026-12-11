'use client'

import { usePasswordErrorMessage } from '@/components/group-password/use-password-error-message'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { trpc } from '@/trpc/client'
import { Loader2, Lock } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

/**
 * Shown instead of a protected group until the password is entered. The server
 * refuses every group query until then, so this is the only thing rendered.
 */
export function GroupPasswordGate({ groupId }: { groupId: string }) {
  const t = useTranslations('GroupPassword')
  const errorMessage = usePasswordErrorMessage()
  const utils = trpc.useUtils()
  const [password, setPassword] = useState('')
  const unlock = trpc.groups.password.unlock.useMutation({
    onSuccess: async () => {
      setPassword('')
      // The session cookie is set now: refetch everything about the group.
      await utils.groups.invalidate()
    },
  })

  return (
    <Card className="max-w-md mx-auto w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="w-5 h-5" />
          {t('title')}
        </CardTitle>
        <CardDescription>{t('description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (password) unlock.mutate({ groupId, password })
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="group-password">{t('passwordLabel')}</Label>
            <Input
              id="group-password"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          {unlock.error && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage(unlock.error)}
            </p>
          )}
          <Button type="submit" disabled={!password || unlock.isPending}>
            {unlock.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {t('unlocking')}
              </>
            ) : (
              t('unlock')
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
