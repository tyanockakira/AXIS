import {
  clientStatuses, projectStatuses, transactionCategories, transactionKinds,
  type Client, type Invoice, type Project, type Transaction, type BusinessData,
} from '../../types/business.ts'
import { isDate } from './dates.ts'
import { invoiceTotal, isAmount, lineTotal, maxQuantity, cashTotals } from './money.ts'

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function text(value: unknown, max: number, required = false): value is string {
  return typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0)
}

function id(value: unknown): value is string {
  return text(value, 100, true)
}

function localized(value: unknown, max = 160) {
  return text(value, max, true) ||
    (object(value) && typeof value.key === 'string' && /^demo\.[a-z]+\.[a-z]+$/.test(value.key))
}

function choice(value: unknown, options: readonly string[]) {
  return typeof value === 'string' && options.includes(value)
}

function amount(value: unknown, minimum?: number) {
  return typeof value === 'number' && isAmount(value, minimum)
}

export function validClient(value: unknown): value is Client {
  return object(value) && id(value.id) && localized(value.name) && text(value.contact, 160) &&
    text(value.email, 254) && (!value.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) &&
    text(value.phone, 64) && text(value.notes, 2000) && choice(value.status, clientStatuses)
}

export function validProject(value: unknown): value is Project {
  return object(value) && id(value.id) && localized(value.title) && text(value.description, 2000) &&
    id(value.clientId) && amount(value.budget) && isDate(value.startDate) &&
    isDate(value.dueDate) && value.startDate <= value.dueDate &&
    Array.isArray(value.history) && value.history.length > 0 &&
    value.history.every((update: unknown) =>
      object(update) && isDate(update.date) && typeof update.percent === 'number' &&
      Number.isInteger(update.percent) && update.percent >= 0 && update.percent <= 100 &&
      choice(update.status, projectStatuses) && (update.status === 'completed') === (update.percent === 100)) &&
    value.history.every((update, index, history) => index === 0 || history[index - 1].date < update.date)
}

export function validInvoice(value: unknown): value is Invoice {
  if (!object(value) || typeof value.id !== 'string' || !/^INV-[1-9]\d{3}-[0-9]{4}$/.test(value.id) ||
    value.id.endsWith('-0000') || !id(value.clientId) || (value.projectId !== undefined && !id(value.projectId)) ||
    !isDate(value.issueDate) || value.id.slice(4, 8) !== value.issueDate.slice(0, 4) ||
    !isDate(value.dueDate) || value.dueDate < value.issueDate ||
    (value.sentOn !== undefined && (!isDate(value.sentOn) || value.sentOn < value.issueDate)) ||
    (value.cancelledOn !== undefined && (!isDate(value.cancelledOn) || (value.sentOn && value.cancelledOn < value.sentOn))) ||
    !Array.isArray(value.items) || !value.items.length || value.items.length > 100) return false

  return value.items.every((item: unknown) => object(item) && localized(item.title) &&
    typeof item.quantity === 'number' && Number.isInteger(item.quantity) &&
    item.quantity > 0 && item.quantity <= maxQuantity && amount(item.unitPrice, 1)) &&
    value.items.every((item) => isAmount(lineTotal(item), 1)) && isAmount(invoiceTotal({ items: value.items }), 1)
}

export function validTransaction(value: unknown): value is Transaction {
  return object(value) && id(value.id) && isDate(value.date) && localized(value.title) &&
    (value.counterparty === undefined || localized(value.counterparty)) &&
    choice(value.kind, transactionKinds) && choice(value.category, transactionCategories) && amount(value.amount, 1) &&
    (value.clientId === undefined || id(value.clientId)) && (value.projectId === undefined || id(value.projectId)) &&
    (value.invoiceId === undefined || id(value.invoiceId))
}

function indexById<T extends { id: string }>(items: T[]) {
  return new Map(items.map((item) => [item.id, item]))
}

export function validRelations(data: BusinessData) {
  const clients = indexById(data.clients)
  const projects = indexById(data.projects)
  const invoices = indexById(data.invoices)
  if (clients.size !== data.clients.length || projects.size !== data.projects.length ||
    invoices.size !== data.invoices.length || indexById(data.transactions).size !== data.transactions.length) return false

  const matches = ({ clientId, projectId }: { clientId?: string; projectId?: string }) =>
    (!clientId || clients.has(clientId)) && (!projectId || projects.get(projectId)?.clientId === clientId) &&
    (!projectId || Boolean(clientId))

  if (!data.projects.every((project) => clients.has(project.clientId)) || !data.invoices.every(matches)) return false

  const paid = new Set<string>()
  for (const entry of data.transactions) {
    if (!matches(entry)) return false
    if (!entry.invoiceId) continue
    const invoice = invoices.get(entry.invoiceId)
    if (!invoice?.sentOn || invoice.cancelledOn || entry.date < invoice.sentOn || paid.has(invoice.id) ||
      entry.kind !== 'income' || entry.category !== 'client' || entry.amount !== invoiceTotal(invoice) ||
      entry.clientId !== invoice.clientId || entry.projectId !== invoice.projectId) return false
    paid.add(invoice.id)
  }
  return true
}

export function validTotals(data: BusinessData) {
  const { income, expenses } = cashTotals(data.transactions)
  return Number.isSafeInteger(income) && Number.isSafeInteger(expenses) &&
    Number.isSafeInteger(data.invoices.reduce((total, invoice) => total + invoiceTotal(invoice), 0))
}

export function validData(value: unknown): value is BusinessData {
  if (!object(value) || !Array.isArray(value.clients) || !value.clients.every(validClient) ||
    !Array.isArray(value.projects) || !value.projects.every(validProject) ||
    !Array.isArray(value.invoices) || !value.invoices.every(validInvoice) ||
    !Array.isArray(value.transactions) || !value.transactions.every(validTransaction) ||
    !object(value.invoiceSequences) || !Object.entries(value.invoiceSequences).every(([year, number]) =>
      /^[1-9]\d{3}$/.test(year) && typeof number === 'number' && Number.isInteger(number) && number >= 1 && number <= 9999)) return false

  const data = value as unknown as BusinessData
  return data.invoices.every((invoice) =>
    Number(invoice.id.slice(-4)) <= (data.invoiceSequences[invoice.id.slice(4, 8)] ?? 0)) &&
    validRelations(data) && validTotals(data)
}
