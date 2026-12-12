import { BudgetStatus } from '@/lib/budget'
import { cn } from '@/lib/utils'

const barColor: Record<BudgetStatus, string> = {
  ok: 'bg-emerald-600',
  warning: 'bg-amber-500',
  over: 'bg-red-600',
  unbudgeted: 'bg-muted-foreground/40',
}

/** Progress of spending against a budget; the bar is capped at 100%. */
export function BudgetBar({
  ratio,
  status,
}: {
  ratio: number | null
  status: BudgetStatus
}) {
  const width = Math.min(Math.max(ratio ?? 0, 0), 1) * 100
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(width)}
    >
      <div
        className={cn('h-full rounded-full transition-all', barColor[status])}
        style={{ width: `${width}%` }}
      />
    </div>
  )
}

export const statusTextColor: Record<BudgetStatus, string> = {
  ok: 'text-emerald-700',
  warning: 'text-amber-600',
  over: 'text-red-600',
  unbudgeted: 'text-muted-foreground',
}
