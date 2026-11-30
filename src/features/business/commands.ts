import type { BusinessData, Client, Invoice, Project, ProjectStatus, Transaction } from '../../types/business.ts'
import { invoiceTotal } from './money.ts'
import { invoiceStatus, isOutstanding, projectProgress } from './queries.ts'
import { validClient, validInvoice, validProject, validRelations, validTotals, validTransaction } from './validation.ts'

type ClientInput = Omit<Client, 'id'>
type ProjectInput = Omit<Project, 'id' | 'history'> & { percent: number; status: ProjectStatus }
type InvoiceInput = Omit<Invoice, 'id' | 'sentOn' | 'cancelledOn'>
type TransactionInput = Omit<Transaction, 'id' | 'invoiceId'>

export type Command =
  | { type: 'saveClient'; id?: string; value: ClientInput }
  | { type: 'saveProject'; id?: string; value: ProjectInput }
  | { type: 'moveProject'; id: string; status: ProjectStatus }
  | { type: 'saveInvoice'; id?: string; value: InvoiceInput }
  | { type: 'saveTransaction'; id?: string; value: TransactionInput }
  | { type: 'archiveClient' | 'deleteClient' | 'deleteProject' | 'deleteInvoice' | 'deleteTransaction'; id: string }
  | { type: 'sendInvoice' | 'payInvoice' | 'cancelInvoice'; id: string }

export type BusinessErrorCode =
  | 'invalid' | 'missing' | 'clientLinked' | 'projectLinked' | 'linkedPayment' | 'invoiceLocked'
  | 'invoiceYear' | 'futureTransaction' | 'futureIssue' | 'invoiceLimit' | 'invalidLink' | 'totalLimit' | 'storage' | 'backend'

export class BusinessError extends Error {
  readonly code: BusinessErrorCode

  constructor(code: BusinessErrorCode) {
    super(code)
    this.code = code
  }
}

function existing<T extends { id: string }>(items: T[], id: string) {
  const record = items.find((item) => item.id === id)
  if (!record) throw new BusinessError('missing')
  return record
}

function replace<T extends { id: string }>(items: T[], item: T) {
  return items.some(({ id }) => id === item.id)
    ? items.map((current) => current.id === item.id ? item : current)
    : [...items, item]
}

function remove<T extends { id: string }>(items: T[], id: string) {
  return items.filter((item) => item.id !== id)
}

export function percentForStatus(percent: number, status: ProjectStatus) {
  return status === 'completed' ? 100 : Math.min(percent, 99)
}

function progressHistory(project: Project | undefined, date: string, percent: number, status: ProjectStatus) {
  const previous = project && projectProgress(project, date)
  if (project && previous?.status === status && previous.percent === percent) return project.history
  return [...(project?.history.filter((entry) => entry.date !== date) ?? []), { date, percent, status }]
    .sort((a, b) => a.date.localeCompare(b.date))
}

function update(data: BusinessData, command: Command, date: string, newId: string): BusinessData {
  const { id } = command
  switch (command.type) {
    case 'saveClient': {
      if (id) existing(data.clients, id)
      const record = { ...command.value, id: id ?? newId }
      if (!validClient(record)) throw new BusinessError('invalid')
      return { ...data, clients: replace(data.clients, record) }
    }
    case 'archiveClient': {
      const client = existing(data.clients, command.id)
      return { ...data, clients: replace(data.clients, { ...client, status: 'archived' }) }
    }
    case 'deleteClient': {
      existing(data.clients, command.id)
      if ([...data.projects, ...data.invoices, ...data.transactions].some((item) => item.clientId === id)) {
        throw new BusinessError('clientLinked')
      }
      return { ...data, clients: remove(data.clients, command.id) }
    }
    case 'saveProject': {
      const project = id ? existing(data.projects, id) : undefined
      const { percent, status, ...value } = command.value
      if (project && project.clientId !== value.clientId &&
        [...data.invoices, ...data.transactions].some((item) => item.projectId === id)) {
        throw new BusinessError('projectLinked')
      }
      const record = { ...value, id: id ?? newId, history: progressHistory(project, date, percent, status) }
      if (!validProject(record)) throw new BusinessError('invalid')
      return { ...data, projects: replace(data.projects, record) }
    }
    case 'moveProject': {
      const project = existing(data.projects, command.id)
      const current = projectProgress(project, date)
      if (current.status === command.status) return data
      const percent = percentForStatus(current.percent, command.status)
      const record = { ...project, history: progressHistory(project, date, percent, command.status) }
      if (!validProject(record)) throw new BusinessError('invalid')
      return { ...data, projects: replace(data.projects, record) }
    }
    case 'deleteProject': {
      existing(data.projects, command.id)
      if ([...data.invoices, ...data.transactions].some((item) => item.projectId === id)) {
        throw new BusinessError('projectLinked')
      }
      return { ...data, projects: remove(data.projects, command.id) }
    }
    case 'saveTransaction': {
      const previous = id ? existing(data.transactions, id) : undefined
      if (previous?.invoiceId) throw new BusinessError('linkedPayment')
      const record = { ...command.value, id: id ?? newId }
      if (!validTransaction(record)) throw new BusinessError('invalid')
      if (record.date > date) throw new BusinessError('futureTransaction')
      return { ...data, transactions: replace(data.transactions, record) }
    }
    case 'deleteTransaction': {
      const entry = existing(data.transactions, command.id)
      if (entry.invoiceId) throw new BusinessError('linkedPayment')
      return { ...data, transactions: remove(data.transactions, command.id) }
    }
    case 'saveInvoice': {
      const previous = id ? existing(data.invoices, id) : undefined
      if (previous && (previous.sentOn || previous.cancelledOn)) throw new BusinessError('invoiceLocked')
      const year = command.value.issueDate.slice(0, 4)
      if (previous && previous.id.slice(4, 8) !== year) throw new BusinessError('invoiceYear')
      const number = (data.invoiceSequences[year] ?? 0) + 1
      if (!id && number > 9999) throw new BusinessError('invoiceLimit')
      const record = { ...command.value, id: id ?? `INV-${year}-${String(number).padStart(4, '0')}` }
      if (!validInvoice(record)) throw new BusinessError('invalid')
      return {
        ...data, invoices: replace(data.invoices, record),
        invoiceSequences: id ? data.invoiceSequences : { ...data.invoiceSequences, [year]: number },
      }
    }
    case 'deleteInvoice': {
      const invoice = existing(data.invoices, command.id)
      if (invoice.sentOn || invoice.cancelledOn) throw new BusinessError('invoiceLocked')
      return { ...data, invoices: remove(data.invoices, command.id) }
    }
    case 'sendInvoice':
    case 'payInvoice':
    case 'cancelInvoice': {
      const invoice = existing(data.invoices, command.id)
      const payment = data.transactions.find((entry) => entry.invoiceId === id)
      const status = invoiceStatus(invoice, payment, date)
      if (command.type === 'payInvoice') {
        if (payment) return data
        if (!isOutstanding(status)) throw new BusinessError('invoiceLocked')
        const entry: Transaction = {
          id: `payment-${invoice.id}`, invoiceId: invoice.id, date,
          title: invoice.items[0].title, amount: invoiceTotal(invoice),
          kind: 'income', category: 'client', clientId: invoice.clientId, projectId: invoice.projectId,
        }
        return { ...data, transactions: [...data.transactions, entry] }
      }
      if (command.type === 'sendInvoice') {
        if (invoice.sentOn || invoice.cancelledOn) throw new BusinessError('invoiceLocked')
        if (invoice.issueDate > date) throw new BusinessError('futureIssue')
        return { ...data, invoices: replace(data.invoices, { ...invoice, sentOn: date }) }
      }
      if (payment || invoice.cancelledOn || !isOutstanding(status)) throw new BusinessError('invoiceLocked')
      return { ...data, invoices: replace(data.invoices, { ...invoice, cancelledOn: date }) }
    }
  }
}

export function applyCommand(data: BusinessData, command: Command, date: string, newId: string) {
  const next = update(data, command, date, newId)
  if (!validRelations(next)) throw new BusinessError('invalidLink')
  if (!validTotals(next)) throw new BusinessError('totalLimit')
  return next
}
