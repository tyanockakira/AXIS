import { useMemo, useState, type FormEvent } from 'react'
import { CalendarDays, Download } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Field } from '@/features/business/ui'
import { useBusiness } from '@/features/business/store'
import { formatMoney, formatNumber } from '@/lib/format'
import { BreakdownCharts, TrendCharts } from '@/features/analytics/Charts'
import { InvoiceReport, ProjectReport } from '@/features/analytics/ReportTables'
import { downloadReport } from '@/features/analytics/exportReport'
import { presets, resolvePeriod, validRange, type DateRange, type Preset } from '@/features/analytics/period'
import { dateRange, percent } from '@/features/analytics/presentation'
import { buildReport, moneyChange, type FinancialReport } from '@/features/analytics/report'
import { demoAccount } from '@/features/demo/records'
import '@/features/analytics/analytics.css'

const cashMetrics = ['income', 'expenses', 'profit'] as const

export default function Analytics() {
  const { t, i18n: { language } } = useTranslation()
  const { data, date, recovered } = useBusiness()
  const [preset, setPreset] = useState<Preset>('month')
  const [custom, setCustom] = useState<DateRange | null>(null)
  const fallback = { start: date.slice(0, 7) + '-01', end: date }
  const effectiveCustom = custom && validRange(custom.start, custom.end, date) ? custom : fallback
  const { current, previous } = useMemo(() => resolvePeriod(data, preset, date, {
    start: effectiveCustom.start, end: effectiveCustom.end,
  }), [data, preset, date, effectiveCustom.start, effectiveCustom.end])
  const report = useMemo(() => buildReport(data, current, previous), [data, current, previous])

  return <div className="analytics">
    <header className="biz-heading analytics-heading">
      <h1>{t('shell.routes.analytics')}</h1>
      <Button variant="outline" onClick={() => downloadReport(data, report, current, t, language)}>
        <Download size={16} aria-hidden="true" />{t('analytics.export')}
      </Button>
    </header>
    {recovered && <p className="biz-notice" role="status">{t('business.restored')}</p>}
    <div className="analytics-period">
      <Field label={t('analytics.period')}>
        <select value={preset} onChange={(event) => {
          const next = presets.find((option) => option === event.target.value)
          if (next) setPreset(next)
        }}>
          {presets.map((option) => <option value={option} key={option}>{t(`analytics.periods.${option}`)}</option>)}
        </select>
      </Field>
      <div className="analytics-date-summary" role="status">
        <CalendarDays size={16} aria-hidden="true" />
        <div><strong>{dateRange(current, language)}</strong>
          <p>{previous ? t('analytics.previous', { range: dateRange(previous, language, true) }) : t('analytics.noPrevious')}</p>
        </div>
      </div>
      {preset === 'custom' && <CustomRange date={date} initial={effectiveCustom} onApply={setCustom} />}
    </div>
    <FinancialMetrics report={report} />
    <TrendCharts report={report} />
    <BreakdownCharts report={report} />
    <InvoiceReport invoices={report.invoices} end={current.end} />
    <ProjectReport data={data} rows={report.projects} />
  </div>
}

function CustomRange({ date, initial, onApply }: { date: string; initial: DateRange; onApply: (range: DateRange) => void }) {
  const { t } = useTranslation()
  const [range, setRange] = useState(initial)
  const [error, setError] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!validRange(range.start, range.end, date)) {
      setError(true)
      return
    }
    setError(false)
    onApply(range)
  }

  return <form className="analytics-custom" onSubmit={submit} noValidate>
    <Field label={t('business.from')}><input type="date" min="1000-01-01" max={date} required value={range.start}
      aria-invalid={error || undefined} onChange={(event) => setRange({ ...range, start: event.target.value })} /></Field>
    <Field label={t('business.to')}><input type="date" min="1000-01-01" max={date} required value={range.end}
      aria-invalid={error || undefined} onChange={(event) => setRange({ ...range, end: event.target.value })} /></Field>
    <Button type="submit">{t('analytics.apply')}</Button>
    {error && <p role="alert">{t('analytics.customError')}</p>}
  </form>
}

function FinancialMetrics({ report }: { report: FinancialReport }) {
  const { t, i18n: { language } } = useTranslation()
  const { totals, prior, margin, priorMargin } = report
  const signedPercent = (value: number, style: 'percent' | 'decimal') => formatNumber(value, language, {
    style, maximumFractionDigits: 1, signDisplay: 'exceptZero',
  })
  const money = (amount: number) => formatMoney(amount, demoAccount.currency, language)
  const marginChange = margin !== null && priorMargin !== null ? margin - priorMargin : null
  return <dl className="analytics-metrics">
    {cashMetrics.map((key) => {
      const delta = prior ? moneyChange(totals[key], prior[key]) : null
      const direction = delta ? Math.sign(delta.value) * (key === 'expenses' ? -1 : 1) : 0
      return <div key={key}>
        <dt>{t(`analytics.metrics.${key}`)}</dt>
        <dd className="analytics-value">{money(totals[key])}</dd>
        <dd className="analytics-delta" data-direction={direction}>
          {delta ? delta.kind === 'percent' ? signedPercent(delta.value, 'percent')
            : (delta.value > 0 ? '+' : '') + money(delta.value)
            : t('analytics.noComparison')}
        </dd>
      </div>
    })}
    <div>
      <dt>{t('analytics.metrics.margin')}</dt>
      <dd className="analytics-value">{margin === null ? '—' : percent(margin, language)}</dd>
      <dd className="analytics-delta" data-direction={marginChange === null ? 0 : Math.sign(marginChange)}>
        {marginChange === null
          ? t(margin === null ? 'analytics.undefinedMargin' : 'analytics.noComparison')
          : t('analytics.points', { value: signedPercent(marginChange * 100, 'decimal') })}
      </dd>
    </div>
  </dl>
}
