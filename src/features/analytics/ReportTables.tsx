import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Field, Money, RecordLink } from '@/features/business/ui'
import { displayText } from '@/lib/businessText'
import { formatDate, formatNumber } from '@/lib/format'
import type { BusinessData } from '@/types/business'
import { percent } from './presentation'
import type { FinancialReport } from './report'

const sorts = ['profit', 'income', 'expenses', 'budget', 'margin'] as const
type Sort = (typeof sorts)[number]

export function ProjectReport({ data, rows }: { data: BusinessData; rows: FinancialReport['projects'] }) {
  const { t, i18n: { language } } = useTranslation()
  const [sort, setSort] = useState<Sort>('profit')
  const names = new Map(data.clients.map(({ id, name }) => [id, displayText(name, t)]))
  const columns = [
    t('business.project'), t('business.client'), t('business.budget'), t('analytics.metrics.income'),
    t('analytics.metrics.expenses'), t('analytics.metrics.profit'), t('analytics.metrics.margin'),
  ]
  const sorted = rows.toSorted((a, b) => {
    const left = sort === 'budget' ? a.project.budget : a[sort]
    const right = sort === 'budget' ? b.project.budget : b[sort]
    if (left === null) return right === null ? 0 : 1
    if (right === null) return -1
    return right - left || displayText(a.project.title, t).localeCompare(displayText(b.project.title, t), language)
  })
  return <section className="analytics-panel analytics-projects" aria-labelledby="analytics-projects-title">
    <header className="analytics-panel-head">
      <div><h2 id="analytics-projects-title">{t('analytics.projects')}</h2><p>{t('analytics.projectsHint')}</p></div>
      {rows.length > 0 && <Field label={t('analytics.sortLabel')}>
        <select value={sort} onChange={(event) => {
          const next = sorts.find((value) => value === event.target.value)
          if (next) setSort(next)
        }}>
          {sorts.map((value) => <option key={value} value={value}>{t(`analytics.sort.${value}`)}</option>)}
        </select>
      </Field>}
    </header>
    {sorted.length ? <table role="table" className="analytics-project-table" aria-labelledby="analytics-projects-title">
      <thead role="rowgroup"><tr role="row">
        {columns.map((column, index) => <th key={column} scope="col" role="columnheader" data-numeric={index >= 2}
          aria-sort={index >= 2 && ['budget', 'income', 'expenses', 'profit', 'margin'][index - 2] === sort ? 'descending' : undefined}>
          {column}
        </th>)}
      </tr></thead>
      <tbody role="rowgroup">{sorted.map((row) => {
        const values = [
          names.get(row.project.clientId), <Money key="budget" amount={row.project.budget} />, <Money key="income" amount={row.income} />,
          <Money key="expenses" amount={row.expenses} />, <Money key="profit" amount={row.profit} sign />,
          row.margin === null ? <span key="margin" title={t('analytics.undefinedMargin')}>—</span> : percent(row.margin, language),
        ]
        return <tr key={row.project.id} role="row">
          <th scope="row" role="rowheader"><RecordLink module="projects" id={row.project.id}>{displayText(row.project.title, t)}</RecordLink></th>
          {values.map((value, index) => <td key={columns[index + 1]} role="cell" data-numeric={index >= 1}>
            <span className="analytics-mobile-label" aria-hidden="true">{columns[index + 1]}</span>{value}
          </td>)}
        </tr>
      })}</tbody>
    </table> : <p className="analytics-empty">{t('analytics.emptyProjects')}</p>}
  </section>
}

export function InvoiceReport({ invoices, end }: { invoices: FinancialReport['invoices']; end: string }) {
  const { t, i18n: { language } } = useTranslation()
  return <section className="analytics-panel" aria-labelledby="analytics-invoices-title">
    <header className="analytics-panel-head"><h2 id="analytics-invoices-title">{t('analytics.bills')}</h2></header>
    <div className="analytics-invoice-groups">
      <dl className="analytics-invoice-paid">
        <dt>{t('analytics.paid')}</dt><dd>{formatNumber(invoices.paid, language)}</dd>
      </dl>
      <div className="analytics-invoice-snapshot">
        <p>{t('analytics.balanceDate', { date: formatDate(end, language, { dateStyle: 'medium' }) })}</p>
        <dl>
          <div><dt>{t('analytics.unpaid')}</dt><dd>{formatNumber(invoices.unpaid, language)}</dd></div>
          <div><dt>{t('analytics.overdue')}</dt><dd data-overdue={invoices.overdue > 0}>{formatNumber(invoices.overdue, language)}</dd></div>
          <div><dt>{t('analytics.outstanding')}</dt><dd><Money amount={invoices.outstanding} /></dd></div>
          <div><dt>{t('analytics.overdueAmount')}</dt><dd data-overdue={invoices.overdueAmount > 0}><Money amount={invoices.overdueAmount} /></dd></div>
        </dl>
      </div>
    </div>
  </section>
}
