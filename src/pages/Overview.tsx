import { useState } from 'react'
import { ArrowDownRight, ArrowUpRight, CalendarDays, ChevronDown, Minus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getOverview, getPeriods, type PeriodId } from '../features/demo/ledger'
import { useBusiness } from '../features/business/store'
import { CashFlow } from '../features/overview/CashFlow'
import { ActiveProjects, RecentTransactions, UnpaidInvoices } from '../features/overview/OverviewLists'
import { formatMoney, formatNumber } from '../lib/format'
import '../features/overview/overview.css'

const metricOrder = ['profit', 'income', 'expenses', 'outstanding'] as const

export function Overview() {
  const { t, i18n } = useTranslation()
  const { data: business, date, recovered } = useBusiness()
  const [selectedPeriod, setPeriod] = useState<PeriodId>()
  const periodOptions = getPeriods(business, date)
  const period = selectedPeriod && periodOptions.includes(selectedPeriod) ? selectedPeriod : periodOptions[0]
  const data = getOverview(business, period, date)
  const { language } = i18n
  const range = new Intl.DateTimeFormat(language, {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  }).formatRange(new Date(data.start), new Date(data.end))

  return (
    <div className="overview">
      <header className="overview-heading">
        <div>
          <h1>{t('overview.title')}</h1>
          <p>{range}</p>
        </div>
        <label className="ov-period">
          <CalendarDays size={16} aria-hidden="true" />
          <span className="sr-only">{t('overview.period')}</span>
          <select value={period} onChange={(event) => {
            const next = periodOptions.find((option) => option === event.target.value)
            if (next) setPeriod(next)
          }}>
            {periodOptions.map((option) => (
              <option key={option} value={option}>{t(`overview.periods.${option.slice(-2)}`, { year: option.slice(0, 4) })}</option>
            ))}
          </select>
          <ChevronDown size={14} aria-hidden="true" />
        </label>
      </header>

      {recovered && <p role="status" className="biz-notice">{t('business.restored')}</p>}

      <dl className="ov-metrics">
        {metricOrder.map((key) => {
          const { amount, change } = data.metrics[key]
          const directionalChange = key === 'expenses' || key === 'outstanding' ? -(change ?? 0) : change ?? 0
          const TrendIcon = change === null || change === 0 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight
          return (
            <div key={key} className={`ov-metric${key === 'profit' ? ' ov-metric-primary' : ''}`}>
              {key === 'profit' && (
                <svg className="ov-engraving" viewBox="0 0 100 68" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, index) => (
                    <path key={index} d={`M${index * 9 - 30} 70l49-74`} />
                  ))}
                </svg>
              )}
              <dt>{t(`overview.metrics.${key}`)}</dt>
              <dd className="ov-value">{formatMoney(amount, data.currency, language)}</dd>
              <dd className="ov-comparison">
                {change !== null ? (
                  <>
                    <span className="ov-change" data-direction={Math.sign(directionalChange)}>
                      <TrendIcon size={14} strokeWidth={2} aria-hidden="true" />
                      {formatNumber(change, language, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })}
                    </span>
                    <span>{t('overview.prior')}</span>
                  </>
                ) : t('overview.noPrior')}
              </dd>
            </div>
          )
        })}
      </dl>

      <div className="ov-panels">
        <CashFlow chart={data.chart} currency={data.currency} key={period} />
        <ActiveProjects projects={data.projects} />
        <RecentTransactions transactions={data.transactions} currency={data.currency} />
        <UnpaidInvoices invoices={data.invoices} currency={data.currency} />
      </div>
    </div>
  )
}
