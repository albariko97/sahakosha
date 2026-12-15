'use client'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Activity,
  BarChart3,
  Check,
  HandCoins,
  Info,
  Landmark,
  Luggage,
  MoreHorizontal,
  PiggyBank,
  Receipt,
  Scale,
  Settings,
} from 'lucide-react'
import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'
import { ComponentType, useEffect, useRef } from 'react'
import { useCurrentGroup } from './current-group-context'

type Props = {
  groupId: string
}

type Tab = { value: string; label: string; Icon: ComponentType<any> }

export function GroupTabs({ groupId }: Props) {
  const t = useTranslations()
  const pathname = usePathname()
  const value =
    pathname.replace(/\/groups\/[^\/]+\/([^/]+).*/, '$1') || 'expenses'
  const router = useRouter()
  const { group } = useCurrentGroup()
  const scroller = useRef<HTMLDivElement>(null)

  // What is used day to day stays in sight; the rest goes in the "More" menu,
  // so that the bar fits without scrolling.
  const tabs: Tab[] = [
    { value: 'expenses', label: t('Expenses.title'), Icon: Receipt },
    { value: 'balances', label: t('Balances.title'), Icon: Scale },
    // Personal loans, savings and trips are not offered in trip groups.
    ...(group?.kind === 'TRIP'
      ? []
      : [
          { value: 'loans', label: t('Loans.title'), Icon: HandCoins },
          { value: 'savings', label: t('Savings.title'), Icon: Landmark },
          { value: 'trips', label: t('Trips.title'), Icon: Luggage },
        ]),
    { value: 'budget', label: t('Budget.title'), Icon: PiggyBank },
  ]
  const moreTabs: Tab[] = [
    { value: 'stats', label: t('Stats.title'), Icon: BarChart3 },
    { value: 'activity', label: t('Activity.title'), Icon: Activity },
    { value: 'information', label: t('Information.title'), Icon: Info },
    { value: 'edit', label: t('Settings.title'), Icon: Settings },
  ]

  // The menu button stands for the open page when that page is inside it.
  const current = moreTabs.find((tab) => tab.value === value)
  const MoreIcon = current?.Icon ?? MoreHorizontal
  const moreLabel = current?.label ?? t('Groups.more')

  const open = (tab: string) => router.push(`/groups/${groupId}/${tab}`)

  // Only matters if long translations make the bar scroll after all.
  useEffect(() => {
    scroller.current
      ?.querySelector('[data-active="true"], [data-state="active"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [value])

  return (
    <Tabs
      ref={scroller}
      value={value}
      className="[&>*]:border flex-1 min-w-0 overflow-x-auto [scrollbar-width:thin]"
      onValueChange={open}
    >
      <TabsList>
        {tabs.map(({ value, label, Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            title={label}
            aria-label={label}
            className="gap-1.5 px-2.5"
          >
            <Icon className="w-4 h-4" />
            <span className="hidden sm:inline">{label}</span>
          </TabsTrigger>
        ))}
        <DropdownMenu>
          <DropdownMenuTrigger
            title={moreLabel}
            aria-label={moreLabel}
            data-active={!!current}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-sm px-2.5 py-1.5 text-sm font-medium cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[active=true]:bg-background data-[active=true]:text-foreground data-[active=true]:shadow-sm"
          >
            <MoreIcon className="w-4 h-4" />
            <span className="hidden sm:inline">{moreLabel}</span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {moreTabs.map(({ value: tab, label, Icon }) => (
              <DropdownMenuItem
                key={tab}
                className="gap-2"
                aria-current={tab === value ? 'page' : undefined}
                onSelect={() => open(tab)}
              >
                <Icon className="w-4 h-4" />
                {label}
                {tab === value && <Check className="ml-auto w-4 h-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </TabsList>
    </Tabs>
  )
}
