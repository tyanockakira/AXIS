import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CartesianGrid, ResponsiveContainer, ComposedChart, LineChart, Line, Bar, BarChart,
  PieChart, Pie, ReferenceLine, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Button } from '@/components/ui/button'
import { Money } from '@/features/business/ui'
import { displayText } from '@/lib/businessText'
import { formatMoney, formatNumber } from '@/lib/format'
import { demoAccount } from '../demo/records'
import { bucketLabel, dateRange, percent } from './presentation'
import type { FinancialReport } from './report'

const grid = 'var(--border)'
const ink = 'var(--foreground)'
const axisColor = 'var(--muted-foreground)'
const cursor = { fill: 'var(--muted)', stroke: 'var(--secondary)', strokeWidth: 1 }
const tick = { fill: axisColor, fontSize: 11 }
const chartMargin = { top: 8, right: 18, bottom: 0, left: 0 }
const tooltipStyle = { background: 'var(--surface)', color: ink, border: '1px solid var(--border)', borderRadius: '6px' }
const tooltipItem = { color: ink, padding: '2px 0' }

function axisAmount(value: number, language: string) {
  return formatNumber(value / 100, language, { notation: 'compact', maximumFractionDigits: 1 })
}

function fullAmount(value: unknown, language: string) {
  return typeof value === 'number' ? formatMoney(value, demoAccount.currency, language) : '—'
}

function Panel({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  const id = useId()
  return <section className="analytics-panel" aria-labelledby={id}>
    <header className="analytics-panel-head">
      <div><h2 id={id}>{title}</h2>{hint && <p>{hint}</p>}</div>
      {action}
    </header>
    {children}
  </section>
}

function ChartArea({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`analytics-chart ${className}`}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      {children}
    </ResponsiveContainer>
  </div>
}

function ChartEmpty({ children }: { children: ReactNode }) {
  return <p className="analytics-empty">{children}</p>
}

export function TrendCharts({ report }: { report: FinancialReport }) {
  const { t, i18n: { language } } = useTranslation()
  const [showProfit, setShowProfit] = useState(false)
  const hatch = useId()
  const { trend, entries } = report
  const lookup = new Map(trend.map((bucket) => [bucket.start, bucket]))
  const label = (start: string, full = false) => {
    const bucket = lookup.get(start)
    return bucket ? full ? dateRange(bucket, language, true) : bucketLabel(bucket, language) : ''
  }
  const income = t('analytics.metrics.income')
  const expenses = t('analytics.metrics.expenses')
  const profit = t('analytics.metrics.profit')
  const cashTitle = t('analytics.cashFlow')
  const netTitle = t('analytics.netTrend')
  const tooltip = () => <Tooltip cursor={cursor} formatter={(value) => fullAmount(value, language)}
    labelFormatter={(value) => label(String(value), true)} contentStyle={tooltipStyle} itemStyle={tooltipItem}
    isAnimationActive={false} />
  const horizontalAxis = () => <XAxis dataKey="start" tick={tick} tickLine={false} axisLine={{ stroke: grid }}
    tickMargin={8} minTickGap={21} tickFormatter={(value: string) => label(value)} padding={{ left: 6, right: 6 }} />
  const verticalAxis = () => <YAxis tick={tick} tickLine={false} axisLine={false} width={63} tickCount={5}
    tickFormatter={(value: number) => axisAmount(value, language)} />

  return <div className="analytics-trends">
    <Panel title={cashTitle} hint={t('analytics.currency')} action={entries.length > 0 && (
      <Button variant="outline" size="sm" aria-pressed={showProfit} onClick={() => setShowProfit((value) => !value)}>
        {t('analytics.showProfit')}
      </Button>
    )}>
      {entries.length ? <>
        <div className="analytics-legend">
          <span><i className="analytics-swatch" />{income}</span>
          <span><i className="analytics-swatch analytics-swatch-expenses" />{expenses}</span>
          {showProfit && <span><i className="analytics-swatch analytics-swatch-profit" />{profit}</span>}
        </div>
        <ChartArea>
          <ComposedChart data={trend} margin={chartMargin} barGap={2} title={cashTitle} accessibilityLayer>
            <defs>
              <pattern id={hatch} width="5" height="5" patternUnits="userSpaceOnUse">
                <rect width="5" height="5" fill="var(--muted)" />
                <path d="M-1 1l2-2M0 5l5-5m-1 6 2-2" stroke="var(--secondary)" strokeWidth="1" />
              </pattern>
            </defs>
            <CartesianGrid vertical={false} stroke={grid} />
            {horizontalAxis()}{verticalAxis()}{tooltip()}
            <ReferenceLine y={0} stroke={axisColor} />
            <Bar dataKey="income" name={income} fill={ink} maxBarSize={28} isAnimationActive={false} />
            <Bar dataKey="expenses" name={expenses} fill={`url(#${hatch})`} maxBarSize={28} isAnimationActive={false} />
            {showProfit && <Line dataKey="profit" name={profit} stroke={ink} strokeWidth={1.5} strokeDasharray="5 4"
              dot={{ r: 1.5, fill: 'var(--surface)' }} activeDot={{ r: 3 }} isAnimationActive={false} />}
          </ComposedChart>
        </ChartArea>
        <details className="analytics-chart-data">
          <summary>{t('analytics.chartData')}</summary>
          <div className="analytics-chart-table">
            <table><thead><tr>{[t('analytics.bucket'), income, expenses, profit].map((item) => <th key={item} scope="col">{item}</th>)}</tr></thead>
              <tbody>{trend.map((bucket) => <tr key={bucket.start}>
                <th scope="row">{dateRange(bucket, language, true)}</th>
                <td><Money amount={bucket.income} /></td><td><Money amount={bucket.expenses} /></td><td><Money amount={bucket.profit} sign /></td>
              </tr>)}</tbody>
            </table>
          </div>
        </details>
      </> : <ChartEmpty>{t('analytics.emptyTransactions')}</ChartEmpty>}
    </Panel>
    <Panel title={netTitle} hint={t('analytics.currency')}>
      {entries.length ? <ChartArea className="analytics-chart-net">
        <LineChart data={trend} margin={chartMargin} title={netTitle} accessibilityLayer>
          <CartesianGrid vertical={false} stroke={grid} />
          {horizontalAxis()}{verticalAxis()}{tooltip()}
          <ReferenceLine y={0} stroke={axisColor} strokeDasharray="4 3" />
          <Line dataKey="profit" name={profit} stroke={ink} strokeWidth={2}
            dot={{ r: 2, fill: 'var(--surface)', strokeWidth: 1.5 }} activeDot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>
      </ChartArea> : <ChartEmpty>{t('analytics.emptyTransactions')}</ChartEmpty>}
    </Panel>
  </div>
}

export function BreakdownCharts({ report }: { report: FinancialReport }) {
  const { t, i18n: { language } } = useTranslation()
  const expenses = report.expenses.map((item, index) => ({
    ...item, name: t(`business.categories.${item.category}`), fill: `var(--analytics-slice-${index + 1})`,
  }))
  const clients = report.clients.slice(0, 6).map((item) => ({ ...item, label: displayText(item.name, t) }))
  const labels = new Map(clients.map(({ id, label }) => [id, label]))
  const expenseTitle = t('analytics.expenseMix')
  const clientsTitle = t('analytics.clientIncome')
  const tooltip = (formatter: (value: unknown, name: unknown) => string) =>
    <Tooltip formatter={formatter} contentStyle={tooltipStyle} itemStyle={tooltipItem} isAnimationActive={false} />

  return <div className="analytics-breakdowns">
    <Panel title={expenseTitle}>
      {expenses.length ? <div className="analytics-expense-body">
        <ChartArea className="analytics-chart-ring">
          <PieChart title={expenseTitle} accessibilityLayer>
            <Pie data={expenses} dataKey="amount" nameKey="name" innerRadius="61%" outerRadius="90%"
              stroke="var(--surface)" strokeWidth={2} paddingAngle={expenses.length > 1 ? 2 : 0} isAnimationActive={false} />
            {tooltip((value, name) => {
              const slice = expenses.find((item) => item.name === name)
              const amount = fullAmount(value, language)
              return slice ? `${amount} · ${percent(slice.share, language)}` : amount
            })}
          </PieChart>
        </ChartArea>
        <ul className="analytics-expense-list">
          {expenses.map(({ category, name, fill, amount, share }) => <li key={category}>
            <i style={{ background: fill }} aria-hidden="true" />
            <span>{name}</span><Money amount={amount} /><span className="analytics-share">{percent(share, language)}</span>
          </li>)}
        </ul>
      </div> : <ChartEmpty>{t('analytics.emptyExpenses')}</ChartEmpty>}
    </Panel>
    <Panel title={clientsTitle} hint={t('analytics.clientHint')}>
      {clients.length ? <>
        <ChartArea className="analytics-chart-clients">
          <BarChart layout="vertical" data={clients} margin={{ top: 5, right: 19, bottom: 0, left: 0 }}
            title={clientsTitle} accessibilityLayer>
            <CartesianGrid horizontal={false} stroke={grid} />
            <XAxis type="number" tick={tick} tickLine={false} axisLine={{ stroke: grid }}
              tickFormatter={(value: number) => axisAmount(value, language)} tickCount={4} minTickGap={11} />
            <YAxis type="category" dataKey="id" width={132} tick={tick} axisLine={false} tickLine={false}
              tickFormatter={(value: string) => {
                const full = labels.get(value) ?? ''
                return full.length > 22 ? full.slice(0, 21) + '…' : full
              }} />
            <Tooltip cursor={cursor} formatter={(value) => fullAmount(value, language)}
              labelFormatter={(id) => labels.get(String(id)) ?? ''} contentStyle={tooltipStyle} itemStyle={tooltipItem} isAnimationActive={false} />
            <Bar dataKey="amount" name={t('analytics.metrics.income')} fill={ink} maxBarSize={18} isAnimationActive={false} />
          </BarChart>
        </ChartArea>
        <details className="analytics-chart-data">
          <summary>{t('analytics.chartData')}</summary>
          <ul className="analytics-client-list">
            {clients.map(({ id, label, amount }) => <li key={id}><span>{label}</span><Money amount={amount} /></li>)}
          </ul>
        </details>
      </> : <ChartEmpty>{t('analytics.emptyClients')}</ChartEmpty>}
    </Panel>
  </div>
}
