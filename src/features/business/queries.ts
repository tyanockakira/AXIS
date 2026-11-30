import type { BusinessData, Invoice, InvoiceStatus, Project, Transaction } from '../../types/business.ts'
import { cashTotals, invoiceTotal } from './money.ts'

export function projectProgress(project: Project, date: string) {
  return project.history.findLast((update) => update.date <= date) ?? { percent: 0, status: 'planned' as const }
}

export function invoicePayments(data: BusinessData) {
  const payments = new Map<string, Transaction>()
  for (const entry of data.transactions) {
    if (entry.invoiceId) payments.set(entry.invoiceId, entry)
  }
  return payments
}

export function invoiceStatus(invoice: Invoice, payment: Transaction | undefined, date: string): InvoiceStatus {
  if (payment && payment.date <= date) return 'paid'
  if (invoice.cancelledOn && invoice.cancelledOn <= date) return 'cancelled'
  if (!invoice.sentOn || invoice.sentOn > date) return 'draft'
  return invoice.dueDate < date ? 'overdue' : 'sent'
}

export function isOutstanding(status: InvoiceStatus) {
  return status === 'sent' || status === 'overdue'
}

export function accountActivity(data: BusinessData, key: 'clientId' | 'projectId', id: string, date: string) {
  const invoices = data.invoices.filter((invoice) => invoice[key] === id)
  const entries = data.transactions.filter((entry) => entry[key] === id && entry.date <= date)
    .sort((a, b) => b.date.localeCompare(a.date))
  const payments = invoicePayments(data)
  let paid = 0
  let outstanding = 0
  for (const invoice of invoices) {
    const status = invoiceStatus(invoice, payments.get(invoice.id), date)
    if (status === 'paid') paid += invoiceTotal(invoice)
    if (isOutstanding(status)) outstanding += invoiceTotal(invoice)
  }
  return { invoices, entries, paid, outstanding, ...cashTotals(entries) }
}
