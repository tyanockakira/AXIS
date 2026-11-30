import type { Invoice, InvoiceItem, Transaction } from '../../types/business.ts'

export const maxAmount = 99_999_999_999
export const maxQuantity = 999_999

export function isAmount(value: number, minimum = 0) {
  return Number.isSafeInteger(value) && value >= minimum && value <= maxAmount
}

export function parseMoney(input: string) {
  const match = /^(\d{1,9})(?:[.,](\d{1,2}))?$/.exec(input.trim())
  if (!match) return null
  const value = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  return isAmount(value) ? value : null
}

export function moneyInput(amount: number, language: string) {
  return new Intl.NumberFormat(language, { useGrouping: false, maximumFractionDigits: 2 }).format(amount / 100)
}

export function lineTotal(item: InvoiceItem) {
  return item.quantity * item.unitPrice
}

export function invoiceTotal(invoice: Pick<Invoice, 'items'>) {
  return invoice.items.reduce((total, item) => total + lineTotal(item), 0)
}

export function cashTotals(entries: readonly Transaction[]) {
  let income = 0
  let expenses = 0
  for (const entry of entries) {
    if (entry.kind === 'income') income += entry.amount
    else expenses += entry.amount
  }
  return { income, expenses, profit: income - expenses }
}
