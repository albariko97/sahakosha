'use client'

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { groupPasswordProblem } from '@/lib/group-password-rules'
import { useTranslations } from 'next-intl'

export type NewGroupPasswordState = {
  enabled: boolean
  password: string
  confirm: string
}

export const emptyNewGroupPassword: NewGroupPasswordState = {
  enabled: false,
  password: '',
  confirm: '',
}

/** Translation key under `GroupPassword` for what is wrong, if anything. */
export function newGroupPasswordProblem(state: NewGroupPasswordState) {
  if (!state.enabled) return null
  return (
    groupPasswordProblem(state.password) ??
    (state.password !== state.confirm ? 'mismatch' : null)
  )
}

export function NewGroupPasswordFields({
  value,
  onChange,
  showErrors,
}: {
  value: NewGroupPasswordState
  onChange: (value: NewGroupPasswordState) => void
  showErrors: boolean
}) {
  const t = useTranslations('GroupPassword')
  const problem = showErrors ? newGroupPasswordProblem(value) : null

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>{t('Create.title')}</CardTitle>
        <CardDescription>{t('Create.description')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Checkbox
            id="new-group-password-enabled"
            checked={value.enabled}
            onCheckedChange={(checked) =>
              onChange({ ...value, enabled: checked === true })
            }
          />
          <Label htmlFor="new-group-password-enabled">
            {t('Create.enable')}
          </Label>
        </div>
        {value.enabled && (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-group-password">{t('Create.password')}</Label>
              <Input
                id="new-group-password"
                type="password"
                autoComplete="new-password"
                value={value.password}
                onChange={(event) =>
                  onChange({ ...value, password: event.target.value })
                }
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-group-password-confirm">
                {t('Create.confirm')}
              </Label>
              <Input
                id="new-group-password-confirm"
                type="password"
                autoComplete="new-password"
                value={value.confirm}
                onChange={(event) =>
                  onChange({ ...value, confirm: event.target.value })
                }
              />
            </div>
          </div>
        )}
        {problem && (
          <p role="alert" className="text-sm text-destructive">
            {t(problem)}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
