import { clients, demoAccount, invoices, projects, transactions } from './records.ts'

export const periodOptions = ['2026-H2', '2026-H1', '2025-H2'] as const
export type PeriodId = (typeof periodOptions)[number]
export const defaultPeriod: PeriodId = '2026-H2'

function openInvoicesAt(end: string) {
  const payments = new Map<string, number>()
  for (const entry of transactions) {
    if (entry.invoiceId && entry.kind === 'income' && entry.date <= end) {
      payments.set(entry.invoiceId, (payments.get(entry.invoiceId) ?? 0) + entry.amount)
    }
  }
  return invoices
    .filter((invoice) => invoice.issueDate <= end)
    .map((invoice) => ({
      id: invoice.id,
      clientKey: clients[invoice.clientId].name,
      dueDate: invoice.dueDate,
      amount: invoice.amount - (payments.get(invoice.id) ?? 0),
      overdue: invoice.dueDate < end,
    }))
    .filter((invoice) => invoice.amount > 0)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
}

function summarizeHalf(year: number, firstMonth: number) {
  const monthDate = (offset: number, day: number) =>
    new Date(Date.UTC(year, firstMonth + offset, day)).toISOString().slice(0, 10)
  const start = monthDate(0, 1)
  const end = monthDate(6, 0)
  const entries = transactions.filter((entry) => entry.date >= start && entry.date <= end)
  const chart = Array.from({ length: 6 }, (_, index) => ({
    date: monthDate(index, 1), income: 0, expenses: 0,
  }))
  let income = 0
  let expenses = 0
  for (const entry of entries) {
    const monthIndex = (Number(entry.date.slice(5, 7)) - 1) % 6
    if (entry.kind === 'income') {
      chart[monthIndex].income += entry.amount
      income += entry.amount
    } else {
      chart[monthIndex].expenses += entry.amount
      expenses += entry.amount
    }
  }
  const openInvoices = openInvoicesAt(end)
  const outstanding = openInvoices.reduce((sum, invoice) => sum + invoice.amount, 0)
  return { start, end, entries, chart, income, expenses, profit: income - expenses, outstanding, openInvoices }
}

function metric(amount: number, previous: number) {
  return { amount, previous, change: previous === 0 ? null : (amount - previous) / Math.abs(previous) }
}

export function getOverview(period: PeriodId) {
  const year = Number(period.slice(0, 4))
  const firstMonth = period.endsWith('H1') ? 0 : 6
  const current = summarizeHalf(year, firstMonth)
  const previous = summarizeHalf(year, firstMonth - 6)
  const activeProjects = projects
    .filter((project) => project.startDate <= current.end)
    .map((project) => ({
      id: project.id,
      titleKey: project.title,
      clientKey: clients[project.clientId].name,
      dueDate: project.dueDate,
      progress: project.progressUpdates.findLast((update) => update.date <= current.end)?.percent ?? 0,
    }))
    .filter((project) => project.progress < 100)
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
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5)
      .map((entry) => ({
        id: entry.id,
        date: entry.date,
        titleKey: entry.title,
        counterpartyKey: entry.counterparty,
        clientKey: entry.kind === 'income' ? entry.counterparty : undefined,
        category: entry.category,
        kind: entry.kind,
        amount: entry.amount,
      })),
    projects: activeProjects,
    invoices: current.openInvoices,
  }
}
