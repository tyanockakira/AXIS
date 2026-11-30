import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { getOverview } from '../demo/ledger'
import { formatDate, formatMoney, formatNumber } from '../../lib/format'

type CashFlowProps = Pick<ReturnType<typeof getOverview>, 'chart' | 'currency'>

function axisStep(maximum: number) {
  const roughStep = Math.max(1, maximum / 4)
  const magnitude = 10 ** Math.floor(Math.log10(roughStep))
  return ([1, 2, 2.5, 3, 4, 5, 7.5, 10].find((unit) => unit * magnitude >= roughStep) ?? 10) * magnitude
}

export function CashFlow({ chart, currency }: CashFlowProps) {
  const { t, i18n: { language } } = useTranslation()
  const hatch = useId()
  const help = useId()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const [active, setActive] = useState<number | null>(null)
  const [tabStop, setTabStop] = useState(0)
  const step = axisStep(Math.max(...chart.map((item) => Math.max(item.income, item.expenses))))
  const selected = active === null ? null : chart[active]

  function onChartKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index
    if (event.key === 'ArrowRight') next = Math.min(index + 1, chart.length - 1)
    else if (event.key === 'ArrowLeft') next = Math.max(index - 1, 0)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = chart.length - 1
    else if (event.key === 'Escape') setActive(null)
    else return
    event.preventDefault()
    if (next !== index) buttons.current[next]?.focus()
  }

  return (
    <section className="ov-panel ov-cash-flow" aria-labelledby="ov-cash-title">
      <svg width="0" height="0" className="ov-chart-defs" aria-hidden="true">
        <defs>
          <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse">
            <rect width="5" height="5" fill="var(--muted)" />
            <path d="M-1 1l2-2M0 5l5-5m-1 6 2-2" stroke="var(--muted-foreground)" strokeWidth="1" />
          </pattern>
        </defs>
      </svg>
      <header className="ov-panel-heading ov-chart-heading">
        <h2 id="ov-cash-title">{t('overview.cashFlow')}</h2>
        <div className="ov-legend">
          <span><i aria-hidden="true" />{t('overview.metrics.income')}</span>
          <span>
            <svg width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="1" fill={`url(#${hatch})`} /></svg>
            {t('overview.metrics.expenses')}
          </span>
        </div>
      </header>
      <div className="ov-chart">
        <span className="ov-axis-unit">{t('overview.chartUnit')}</span>
        <span className="sr-only" id={help}>{t('overview.chartHelp')}</span>
        <div className="ov-chart-area">
          <div className="ov-axis-values" aria-hidden="true">
            {[4, 3, 2, 1, 0].map((tick) => (
              <span key={tick} style={{ top: `${(4 - tick) * 25}%` }}>
                {formatNumber(tick * step / 100_000, language)}
              </span>
            ))}
          </div>
          <div className="ov-plot" onPointerLeave={() => setActive(null)}>
            <div className="ov-gridlines" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((tick) => <i key={tick} style={{ top: `${tick * 25}%` }} />)}
            </div>
            {chart.map((month, index) => (
              <button
                key={month.date}
                type="button"
                ref={(node) => { buttons.current[index] = node }}
                className="ov-bar-group"
                tabIndex={tabStop === index ? 0 : -1}
                aria-describedby={help}
                aria-label={t('overview.chartMonth', {
                  month: formatDate(month.date, language, { month: 'long', year: 'numeric' }),
                  income: formatMoney(month.income, currency, language),
                  expenses: formatMoney(month.expenses, currency, language),
                })}
                onFocus={() => { setTabStop(index); setActive(index) }}
                onBlur={() => setActive(null)}
                onPointerEnter={() => setActive(index)}
                onClick={() => setActive(index)}
                onKeyDown={(event) => onChartKey(event, index)}
              >
                <span className="ov-bar ov-bar-income" style={{ height: `${month.income / (step * 4) * 100}%` }} />
                <svg className="ov-bar" style={{ height: `${month.expenses / (step * 4) * 100}%` }} aria-hidden="true">
                  <rect width="100%" height="100%" fill={`url(#${hatch})`} />
                </svg>
              </button>
            ))}
            {selected && active !== null && (
              <div role="tooltip" className="ov-tooltip"
                style={{ left: `clamp(0px, calc(${(active + 0.5) / chart.length * 100}% - var(--tip-width) / 2), calc(100% - var(--tip-width)))` }}>
                <strong>{formatDate(selected.date, language, { month: 'long', year: 'numeric' })}</strong>
                {(['income', 'expenses'] as const).map((kind) => (
                  <span key={kind}>{t(`overview.metrics.${kind}`)} <b>{formatMoney(selected[kind], currency, language)}</b></span>
                ))}
              </div>
            )}
          </div>
          <div className="ov-x-axis" aria-hidden="true">
            {chart.map(({ date }) => <span key={date}>{formatDate(date, language, { month: 'short' })}</span>)}
          </div>
        </div>
      </div>
    </section>
  )
}
