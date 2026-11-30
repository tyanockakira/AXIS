export type Currency = 'UAH' | 'USD' | 'EUR'

/** An integer in the account currency's smallest unit. */
export type MinorUnits = number
export type LocalizedText = string | { key: string }

export interface Account {
  id: string
  currency: Currency
}

export const clientStatuses = ['active', 'lead', 'archived'] as const
export type ClientStatus = (typeof clientStatuses)[number]

export interface Client {
  id: string
  name: LocalizedText
  contact: string
  email: string
  phone: string
  notes: string
  status: ClientStatus
}

export const projectStatuses = ['planned', 'inProgress', 'onHold', 'completed'] as const
export type ProjectStatus = (typeof projectStatuses)[number]

export interface Project {
  id: string
  title: LocalizedText
  description: string
  clientId: string
  budget: MinorUnits
  startDate: string
  dueDate: string
  history: ReadonlyArray<{ date: string; percent: number; status: ProjectStatus }>
}

export interface InvoiceItem {
  title: LocalizedText
  quantity: number
  unitPrice: MinorUnits
}

export interface Invoice {
  id: string
  clientId: string
  projectId?: string
  issueDate: string
  dueDate: string
  items: InvoiceItem[]
  sentOn?: string
  cancelledOn?: string
}

export const invoiceStatuses = ['draft', 'sent', 'paid', 'overdue', 'cancelled'] as const
export type InvoiceStatus = (typeof invoiceStatuses)[number]

export const transactionCategories = ['client', 'software', 'services', 'operations'] as const
export type TransactionCategory = (typeof transactionCategories)[number]
export const transactionKinds = ['income', 'expense'] as const

export interface Transaction {
  id: string
  date: string
  title: LocalizedText
  counterparty?: LocalizedText
  category: TransactionCategory
  kind: (typeof transactionKinds)[number]
  amount: MinorUnits
  clientId?: string
  projectId?: string
  invoiceId?: string
}

export interface BusinessData {
  clients: Client[]
  projects: Project[]
  invoices: Invoice[]
  transactions: Transaction[]
  invoiceSequences: Record<string, number>
}
