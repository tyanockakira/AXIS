import type { BusinessData } from '../../types/business.ts'
import { demoAccount } from './records.ts'
import { invoicePayments, invoiceStatus, isOutstanding, projectProgress } from '../business/queries.ts'
import { cashTotals, invoiceTotal } from '../business/money.ts'

export type PeriodId = `${number}-H${1 | 2}`

export function periodFor(date: string): PeriodId {
  return `${Number(date.slice(0, 4))}-H${Number(date.slice(5, 7)) <= 6 ? 1 : 2}`
}

export function getPeriods(data: BusinessData, date: string) {
  const periods = new Set<PeriodId>([periodFor(date), '2026-H2', '2026-H1', '2025-H2'])
  for (const entry of data.transactions) periods.add(periodFor(entry.date))
  for (const invoice of data.invoices) if (invoice.sentOn) periods.add(periodFor(invoice.sentOn))
  return [...periods].filter((period) => period <= periodFor(date)).sort((a, b) => b.localeCompare(a))
}

function summarizeHalf(data: BusinessData, year: number, firstMonth: number, date: string) {
  const monthDate = (offset: number, day: number) =>
    new Date(Date.UTC(year, firstMonth + offset, day)).toISOString().slice(0, 10)
  const start = monthDate(0, 1)
  const end = [monthDate(6, 0), date].sort()[0]
  const entries = data.transactions.filter((entry) => entry.date >= start && entry.date <= end)
  const chart = Array.from({ length: 6 }, (_, index) => ({
    date: monthDate(index, 1), income: 0, expenses: 0,
  })).filter((month) => month.date <= end)
  for (const entry of entries) {
    const monthIndex = (Number(entry.date.slice(5, 7)) - 1) % 6
    chart[monthIndex][entry.kind === 'income' ? 'income' : 'expenses'] += entry.amount
  }

  const clients = new Map(data.clients.map((client) => [client.id, client.name]))
  const payments = invoicePayments(data)
  const openInvoices = data.invoices.flatMap((invoice) => {
    const status = invoiceStatus(invoice, payments.get(invoice.id), end)
    return isOutstanding(status) ? [{
      id: invoice.id, clientName: clients.get(invoice.clientId), dueDate: invoice.dueDate,
      amount: invoiceTotal(invoice), overdue: status === 'overdue',
    }] : []
  }).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const outstanding = openInvoices.reduce((sum, invoice) => sum + invoice.amount, 0)
  return { start, end, entries, chart, ...cashTotals(entries), outstanding, openInvoices, clients }
}

function metric(amount: number, previous: number) {
  return { amount, previous, change: previous === 0 ? null : (amount - previous) / Math.abs(previous) }
}

export function getOverview(data: BusinessData, period: PeriodId, date: string) {
  const year = Number(period.slice(0, 4))
  const firstMonth = period.endsWith('H1') ? 0 : 6
  const current = summarizeHalf(data, year, firstMonth, date)
  const previous = summarizeHalf(data, year, firstMonth - 6, date)
  const activeProjects = data.projects
    .filter((project) => project.startDate <= current.end)
    .flatMap((project) => {
      const progress = projectProgress(project, current.end)
      return progress.status === 'inProgress' || progress.status === 'onHold' ? [{
        id: project.id, title: project.title, clientName: current.clients.get(project.clientId),
        dueDate: project.dueDate, progress: progress.percent,
      }] : []
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return {
    start: current.start,
    end: current.end,
    previousStart: previous.start,
    previousEnd: previous.end,
    currency: demoAccount.currency,
    metrics: {
      income: metric(current.income, previous.income),
      expenses: metric(current.expenses, previous.expenses),
      profit: metric(current.profit, previous.profit),
      outstanding: metric(current.outstanding, previous.outstanding),
    },
    chart: current.chart,
    transactions: current.entries
      .toReversed()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)
      .map((entry) => ({
        ...entry, counterparty: entry.clientId ? current.clients.get(entry.clientId) : entry.counterparty,
      })),
    projects: activeProjects,
    invoices: current.openInvoices,
  }
}
