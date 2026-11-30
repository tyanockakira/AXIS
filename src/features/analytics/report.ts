import { transactionCategories, type BusinessData, type Transaction } from '../../types/business.ts'
import { cashTotals, invoiceTotal } from '../business/money.ts'
import { invoicePayments, invoiceStatus, isOutstanding } from '../business/queries.ts'
import { inRange, periodBuckets, type DateRange } from './period.ts'

export function profitMargin(income: number, profit: number) {
  return income === 0 ? null : profit / income
}

export function moneyChange(amount: number, previous: number) {
  if (previous > 0 && amount >= 0) return { kind: 'percent' as const, value: (amount - previous) / previous }
  return { kind: 'money' as const, value: amount - previous }
}

function invoiceSummary(data: BusinessData, range: DateRange) {
  const payments = invoicePayments(data)
  let paid = 0
  let unpaid = 0
  let overdue = 0
  let outstanding = 0
  let overdueAmount = 0
  for (const invoice of data.invoices) {
    const payment = payments.get(invoice.id)
    const status = invoiceStatus(invoice, payment, range.end)
    if (status === 'paid' && payment && inRange(payment.date, range)) paid++
    if (isOutstanding(status)) {
      const amount = invoiceTotal(invoice)
      unpaid++
      outstanding += amount
      if (status === 'overdue') {
        overdue++
        overdueAmount += amount
      }
    }
  }
  return { paid, unpaid, overdue, outstanding, overdueAmount }
}

export function buildReport(data: BusinessData, current: DateRange, previous: DateRange | null) {
  const entries = data.transactions.filter(({ date }) => inRange(date, current))
    .sort((a, b) => a.date.localeCompare(b.date))
  const earlier = previous && data.transactions.filter(({ date }) => inRange(date, previous))
  const totals = cashTotals(entries)
  const prior = earlier?.length ? cashTotals(earlier) : null
  const projectEntries = new Map<string, Transaction[]>()
  const categories = new Map<Transaction['category'], number>()
  const clientIncome = new Map<string, number>()
  for (const entry of entries) {
    if (entry.projectId) {
      const related = projectEntries.get(entry.projectId) ?? []
      related.push(entry)
      projectEntries.set(entry.projectId, related)
    }
    if (entry.kind === 'expense') categories.set(entry.category, (categories.get(entry.category) ?? 0) + entry.amount)
    if (entry.kind === 'income' && entry.clientId) {
      clientIncome.set(entry.clientId, (clientIncome.get(entry.clientId) ?? 0) + entry.amount)
    }
  }

  let cursor = 0
  const trend = periodBuckets(current).map((bucket) => {
    const first = cursor
    while (cursor < entries.length && entries[cursor].date <= bucket.end) cursor++
    return { ...bucket, ...cashTotals(entries.slice(first, cursor)) }
  })

  const expenses = transactionCategories.map((category) => {
    const amount = categories.get(category) ?? 0
    return { category, amount, share: totals.expenses ? amount / totals.expenses : 0 }
  }).filter(({ amount }) => amount > 0).sort((a, b) => b.amount - a.amount)

  const clients = data.clients.flatMap(({ id, name }) => {
    const amount = clientIncome.get(id)
    return amount ? [{ id, name, amount }] : []
  }).sort((a, b) => b.amount - a.amount || a.id.localeCompare(b.id))

  const projects = data.projects
    .filter((project) => project.startDate <= current.end || projectEntries.has(project.id))
    .map((project) => {
      const amounts = cashTotals(projectEntries.get(project.id) ?? [])
      return { project, ...amounts, margin: profitMargin(amounts.income, amounts.profit) }
    })

  return {
    entries, totals, prior, trend, expenses, clients, projects,
    margin: profitMargin(totals.income, totals.profit),
    priorMargin: prior ? profitMargin(prior.income, prior.profit) : null,
    invoices: invoiceSummary(data, current),
  }
}

export type FinancialReport = ReturnType<typeof buildReport>
