import type { TFunction } from 'i18next'
import type { BusinessData, MinorUnits } from '@/types/business'
import { displayText } from '@/lib/businessText'
import { demoAccount } from '../demo/records'
import { encodeCsv } from './csv'
import type { DateRange } from './period'
import type { FinancialReport } from './report'

export function downloadReport(data: BusinessData, report: FinancialReport, range: DateRange, t: TFunction, language: string) {
  const currency = demoAccount.currency
  const clients = new Map(data.clients.map((client) => [client.id, displayText(client.name, t)]))
  const projects = new Map(data.projects.map((project) => [project.id, displayText(project.title, t)]))
  const money = (minor: MinorUnits) => ({ minor })
  const percent = (ratio: number | null) => ratio === null ? '' : Number((ratio * 100).toFixed(2))
  const metricColumns = [t('analytics.metrics.income'), t('analytics.metrics.expenses'), t('analytics.metrics.profit'), t('analytics.metrics.margin') + ' (%)']
  const totals = ({ income, expenses, profit }: FinancialReport['totals'], margin: number | null) =>
    [money(income), money(expenses), money(profit), percent(margin)]
  const invoices = report.invoices

  const csv = encodeCsv([
    [t('analytics.report'), range.start, range.end, currency],
    [],
    metricColumns,
    totals(report.totals, report.margin),
    [],
    [t('analytics.expenseMix')],
    [t('business.category'), t('business.amount'), t('analytics.share') + ' (%)'],
    ...report.expenses.map(({ category, amount, share }) => [t(`business.categories.${category}`), money(amount), percent(share)]),
    [],
    [t('analytics.clientIncome')],
    [t('business.client'), t('analytics.metrics.income')],
    ...report.clients.map(({ name, amount }) => [displayText(name, t), money(amount)]),
    [],
    [t('analytics.projects')],
    [t('business.project'), t('business.client'), t('business.budget'), ...metricColumns],
    ...report.projects.map((row) => [
      displayText(row.project.title, t), clients.get(row.project.clientId) ?? '', money(row.project.budget), ...totals(row, row.margin),
    ]),
    [],
    [t('analytics.bills')],
    [t('analytics.paid'), t('analytics.unpaid'), t('analytics.overdue'), t('analytics.outstanding'), t('analytics.overdueAmount'), t('analytics.balanceDate', { date: range.end })],
    [invoices.paid, invoices.unpaid, invoices.overdue, money(invoices.outstanding), money(invoices.overdueAmount)],
    [],
    [t('analytics.transactions')],
    [t('business.date'), t('business.description'), t('business.kind'), t('business.category'), t('business.client'), t('business.project'), t('business.amount'), t('business.number')],
    ...report.entries.map((entry) => [
      entry.date, displayText(entry.title, t), t(`business.kinds.${entry.kind}`), t(`business.categories.${entry.category}`),
      (entry.clientId && clients.get(entry.clientId)) ?? '', (entry.projectId && projects.get(entry.projectId)) ?? '',
      money(entry.kind === 'income' ? entry.amount : -entry.amount), entry.invoiceId ?? '',
    ]),
  ], language)

  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${t('analytics.file')}-${range.start}-${range.end}.csv`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
